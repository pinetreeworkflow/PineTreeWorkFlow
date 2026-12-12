import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { OutboxItem } from './outbox';

/** On-device database (IndexedDB): the upload queue, photo files waiting to upload, and cached lists. */
interface CrewDB extends DBSchema {
  outbox: { key: number; value: OutboxItem; indexes: { byUser: string } };
  blobs: { key: string; value: Blob };
  cache: { key: string; value: { key: string; userId: string; savedAt: number; data: unknown } };
}

let dbp: Promise<IDBPDatabase<CrewDB>> | null = null;

export function localDb(): Promise<IDBPDatabase<CrewDB>> {
  dbp ??= openDB<CrewDB>('crew-daily-reports', 1, {
    upgrade(d) {
      const outbox = d.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true });
      outbox.createIndex('byUser', 'userId');
      d.createObjectStore('blobs');
      d.createObjectStore('cache', { keyPath: 'key' });
    },
  });
  return dbp;
}

/** Remember a list (e.g. projects) so it can be shown without a connection. */
export async function cachePut(key: string, userId: string, data: unknown): Promise<void> {
  await (await localDb()).put('cache', { key: `${userId}:${key}`, userId, savedAt: Date.now(), data });
}

export async function cacheGet<T>(key: string, userId: string): Promise<{ data: T; savedAt: number } | null> {
  const row = await (await localDb()).get('cache', `${userId}:${key}`);
  return row ? { data: row.data as T, savedAt: row.savedAt } : null;
}

/** For tests: forget the open connection. */
export function _resetLocalDbForTests(): void {
  dbp = null;
}
