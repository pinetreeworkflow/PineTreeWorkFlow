// The upload queue. Everything a crew member saves (reports, near misses, notes,
// photos) is written here first and uploaded when there is a connection, in the
// order it was saved. Rows carry ids made on the device, so uploading the same
// item twice (e.g. the signal dropped mid-upload) updates instead of duplicating.

import type { Client } from '../supabase';
import type { Database } from '../database.types';
import { localDb } from './db';

type Tables = Database['public']['Tables'];
export type QueueableTable = 'reports' | 'near_misses';
export type NoteTable = 'report_notes' | 'admin_notes' | 'near_miss_notes';
/** Tables written once and never edited: sent as insert-or-skip. */
export type InsertTable = NoteTable | 'suggestions';
export type EditableTable = 'reports' | 'near_misses' | 'photos';
export type DeletableTable = EditableTable | NoteTable;

/**
 * - upsert: create a row (retries update the same row). Only for your own rows:
 *   Postgres checks the "insert" rule on every upsert, so it can't edit others' rows.
 * - insert: create a row that can never be edited (notes); a retry is skipped.
 * - update: change an existing row (how admins edit someone else's report).
 * - delete: remove a row, and for photos its file too.
 * - photo:  upload a file, then create its row.
 */
export type OutboxOp =
  | { type: 'upsert'; table: QueueableTable; row: { id: string } & Record<string, unknown> }
  | { type: 'insert'; table: InsertTable; row: { id: string } & Record<string, unknown> }
  | { type: 'update'; table: EditableTable; id: string; patch: Record<string, unknown> }
  | { type: 'delete'; table: DeletableTable; id: string; storagePath?: string }
  | { type: 'photo'; blobKey: string; row: Tables['photos']['Insert'] & { id: string; storage_path: string } };

export type OutboxItem = {
  seq?: number;
  userId: string; // only this person's session uploads it
  queuedAt: number;
  attempts: number;
  lastError?: string;
  /** Set when the server refused it for a reason a retry won't fix. Shown to the user. */
  failed?: boolean;
  op: OutboxOp;
};

export const PHOTO_BUCKET = 'photos';

// ---------------------------------------------------------------------------
// Change notifications for the UI
// ---------------------------------------------------------------------------
const events = new EventTarget();
export function onOutboxChange(fn: () => void): () => void {
  events.addEventListener('change', fn);
  return () => events.removeEventListener('change', fn);
}
/** Fires only when something new is saved, so the uploader can start right away. */
export function onQueued(fn: () => void): () => void {
  events.addEventListener('queued', fn);
  return () => events.removeEventListener('queued', fn);
}
function changed(queued = false) {
  events.dispatchEvent(new Event('change'));
  if (queued) events.dispatchEvent(new Event('queued'));
}

// ---------------------------------------------------------------------------
// Adding to the queue
// ---------------------------------------------------------------------------
export async function enqueueUpsert(userId: string, table: QueueableTable, row: { id: string } & Record<string, unknown>): Promise<void> {
  await (await localDb()).add('outbox', { userId, queuedAt: Date.now(), attempts: 0, op: { type: 'upsert', table, row } });
  changed(true);
}

export async function enqueueInsert(userId: string, table: InsertTable, row: { id: string } & Record<string, unknown>): Promise<void> {
  await (await localDb()).add('outbox', { userId, queuedAt: Date.now(), attempts: 0, op: { type: 'insert', table, row } });
  changed(true);
}

export async function enqueueUpdate(userId: string, table: EditableTable, id: string, patch: Record<string, unknown>): Promise<void> {
  await (await localDb()).add('outbox', { userId, queuedAt: Date.now(), attempts: 0, op: { type: 'update', table, id, patch } });
  changed(true);
}

export async function enqueueDelete(userId: string, table: DeletableTable, id: string, storagePath?: string): Promise<void> {
  const d = await localDb();
  // Deleting something that never left the device: just drop it from the queue.
  for (const item of await listOutbox(userId)) {
    const op = item.op;
    const sameRow =
      ((op.type === 'upsert' || op.type === 'insert') && op.table === table && op.row.id === id) ||
      (op.type === 'photo' && table === 'photos' && op.row.id === id) ||
      (op.type === 'update' && op.table === table && op.id === id);
    if (sameRow && !item.failed && item.attempts === 0) {
      if (op.type === 'photo') await d.delete('blobs', op.blobKey);
      await d.delete('outbox', item.seq!);
      if (op.type !== 'update') {
        changed();
        return; // the row was never on the server
      }
    }
  }
  await d.add('outbox', { userId, queuedAt: Date.now(), attempts: 0, op: { type: 'delete', table, id, storagePath } });
  changed(true);
}

/** A photo still waiting to upload, for showing it before it reaches the server. */
export async function getQueuedBlob(key: string): Promise<Blob | undefined> {
  return (await localDb()).get('blobs', key);
}

/** Keeps the photo file on the device until it has uploaded. */
export async function enqueuePhoto(userId: string, row: Extract<OutboxOp, { type: 'photo' }>['row'], file: Blob): Promise<void> {
  const d = await localDb();
  const tx = d.transaction(['outbox', 'blobs'], 'readwrite');
  await tx.objectStore('blobs').put(file, row.id);
  await tx.objectStore('outbox').add({ userId, queuedAt: Date.now(), attempts: 0, op: { type: 'photo', blobKey: row.id, row } });
  await tx.done;
  changed(true);
}

export async function listOutbox(userId: string): Promise<OutboxItem[]> {
  const items = await (await localDb()).getAllFromIndex('outbox', 'byUser', userId);
  return items.sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
}

export async function outboxCounts(userId: string): Promise<{ pending: number; failed: number }> {
  const items = await listOutbox(userId);
  const failed = items.filter((i) => i.failed).length;
  return { pending: items.length - failed, failed };
}

/** Put refused items back in line (e.g. after an admin fixed a permission). */
export async function retryFailed(userId: string): Promise<void> {
  const d = await localDb();
  for (const item of await listOutbox(userId)) {
    if (item.failed) await d.put('outbox', { ...item, failed: false });
  }
  changed();
}

/** Throw away one item the user chose to discard. */
export async function discardItem(seq: number): Promise<void> {
  const d = await localDb();
  const item = await d.get('outbox', seq);
  if (item?.op.type === 'photo') await d.delete('blobs', item.op.blobKey);
  await d.delete('outbox', seq);
  changed();
}

// ---------------------------------------------------------------------------
// Uploading
// ---------------------------------------------------------------------------
type ErrorLike = { message?: string; status?: number; statusCode?: string | number; code?: string; name?: string };

/** No signal, server hiccup, expired session, rate limit: try again later. */
export function isRetryable(err: ErrorLike, status?: number): boolean {
  const s = Number(status ?? err.status ?? err.statusCode ?? 0);
  if (!s) return true; // no HTTP status at all means the request never got an answer
  return s === 401 || s === 408 || s === 425 || s === 429 || s >= 500;
}

class Retry extends Error {}

async function send(client: Client, item: OutboxItem): Promise<void> {
  const op = item.op;
  if (op.type === 'upsert') {
    // Inserts on first try, updates on retries: same id → same row.
    const { error, status } = await client.from(op.table).upsert(op.row as never, { onConflict: 'id' });
    if (error) throw isRetryable(error, status) ? new Retry(error.message) : new Error(error.message);
    return;
  }
  if (op.type === 'insert') {
    // ON CONFLICT DO NOTHING: needs no edit rights, and a retry after a dropped connection is harmless.
    const { error, status } = await client.from(op.table).upsert(op.row as never, { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw isRetryable(error, status) ? new Retry(error.message) : new Error(error.message);
    return;
  }
  if (op.type === 'update') {
    const { data, error, status } = await client.from(op.table).update(op.patch as never).eq('id', op.id).select('id');
    if (error) throw isRetryable(error, status) ? new Retry(error.message) : new Error(error.message);
    if (!data?.length) throw new Error('This record was deleted, or you’re no longer allowed to change it.');
    return;
  }
  if (op.type === 'delete') {
    if (op.storagePath) {
      const rm = await client.storage.from(PHOTO_BUCKET).remove([op.storagePath]);
      if (rm.error && isRetryable(rm.error as ErrorLike)) throw new Retry(rm.error.message);
    }
    const { error, status } = await client.from(op.table).delete().eq('id', op.id);
    if (error) throw isRetryable(error, status) ? new Retry(error.message) : new Error(error.message);
    return; // nothing deleted = already gone, which is fine
  }
  const d = await localDb();
  const blob = await d.get('blobs', op.blobKey);
  if (!blob) throw new Error('The photo file is missing from this device.');
  const up = await client.storage.from(PHOTO_BUCKET).upload(op.row.storage_path, blob, {
    upsert: true,
    contentType: blob.type || 'image/jpeg',
    cacheControl: '31536000',
  });
  if (up.error) throw isRetryable(up.error as ErrorLike) ? new Retry(up.error.message) : new Error(up.error.message);
  const { error, status } = await client.from('photos').upsert(op.row, { onConflict: 'id' });
  if (error) throw isRetryable(error, status) ? new Retry(error.message) : new Error(error.message);
  await d.delete('blobs', op.blobKey);
}

export type FlushResult = { sent: number; failed: number; remaining: number; offline: boolean };

let running: Promise<FlushResult> | null = null;

/**
 * Upload everything waiting for this user, oldest first. Stops at the first
 * connection problem (the rest waits for the next try); items the server
 * refuses are marked failed and skipped so they don't block the queue.
 */
export function flushOutbox(client: Client, userId: string): Promise<FlushResult> {
  running ??= withLock(() => doFlush(client, userId)).finally(() => {
    running = null;
  });
  return running;
}

async function withLock<T>(fn: () => Promise<T>): Promise<T> {
  // One uploader at a time, even with the app open in two tabs.
  const locks = (globalThis.navigator as Navigator | undefined)?.locks;
  return locks ? locks.request('crew-outbox', fn) : fn();
}

async function doFlush(client: Client, userId: string): Promise<FlushResult> {
  const d = await localDb();
  const result: FlushResult = { sent: 0, failed: 0, remaining: 0, offline: false };
  const items = (await listOutbox(userId)).filter((i) => !i.failed);
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    try {
      await send(client, item);
      await d.delete('outbox', item.seq!);
      result.sent++;
      changed();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      if (e instanceof Retry || isNetworkError(e)) {
        await d.put('outbox', { ...item, attempts: item.attempts + 1, lastError: message });
        result.offline = true;
        result.remaining = items.length - i;
        changed();
        return result;
      }
      await d.put('outbox', { ...item, attempts: item.attempts + 1, lastError: message, failed: true });
      result.failed++;
      changed();
    }
  }
  return result;
}

function isNetworkError(e: unknown): boolean {
  return e instanceof TypeError || (e instanceof Error && /fetch|network|load failed/i.test(e.message));
}

/** Remove everything this person left on the device (after deleting their account). */
export async function forgetUser(userId: string): Promise<void> {
  const d = await localDb();
  for (const item of await listOutbox(userId)) {
    if (item.op.type === 'photo') await d.delete('blobs', item.op.blobKey);
    if (item.seq !== undefined) await d.delete('outbox', item.seq);
  }
  for (const key of await d.getAllKeys('cache')) {
    if (String(key).startsWith(`${userId}:`)) await d.delete('cache', key);
  }
  changed();
}
