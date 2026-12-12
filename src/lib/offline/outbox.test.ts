import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Client } from '../supabase';
import { _resetLocalDbForTests, localDb } from './db';
import { flushOutbox, listOutbox, outboxCounts, retryFailed } from './outbox';
import { saveDailyReport } from '../reports';

const UMA = '33333333-3333-3333-3333-333333333333';
const ULF = '44444444-4444-4444-4444-444444444444';
const PROJECT = 'aaaaaaaa-0000-0000-0000-000000000001';

type Call = { kind: 'upsert'; table: string; row: Record<string, unknown> } | { kind: 'upload'; bucket: string; path: string; upsert: boolean };

/** A stand-in for supabase-js that records calls; `fail` decides each call's outcome. */
function fakeClient(fail: (c: Call) => 'network' | 'refused' | null = () => null) {
  const calls: Call[] = [];
  const respond = (c: Call) => {
    calls.push(c);
    const f = fail(c);
    if (f === 'network') return { error: { message: 'TypeError: Failed to fetch', code: '' }, status: 0 };
    if (f === 'refused') return { error: { message: 'new row violates row-level security policy', code: '42501' }, status: 403 };
    return { error: null, status: 201 };
  };
  const client = {
    from: (table: string) => ({
      upsert: async (row: Record<string, unknown>) => respond({ kind: 'upsert', table, row }),
    }),
    storage: {
      from: (bucket: string) => ({
        upload: async (path: string, _blob: Blob, opts: { upsert: boolean }) => {
          const r = respond({ kind: 'upload', bucket, path, upsert: opts.upsert });
          return r.error ? { data: null, error: { ...r.error, statusCode: String(r.status || '') } } : { data: { path }, error: null };
        },
      }),
    },
  };
  return { client: client as unknown as Client, calls };
}

const photo = () => new Blob([new Uint8Array([0xff, 0xd8, 1, 2, 3])], { type: 'image/jpeg' });

async function saveOne(userId = UMA, photos = 1) {
  return saveDailyReport({
    userId,
    userName: 'Uma User',
    projectId: PROJECT,
    date: '2026-12-10',
    entries: [{ workTypes: ['Control'], tasks: 'Set control', notes: '' }],
    photos: Array.from({ length: photos }, () => ({ file: photo(), location: { lat: 44.9, lng: -93.2, source: 'photo' as const } })),
  });
}

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  _resetLocalDbForTests();
});

describe('offline queue', () => {
  it('keeps a report and its photos on the device until uploaded', async () => {
    await saveOne(UMA, 2);
    expect(await outboxCounts(UMA)).toEqual({ pending: 3, failed: 0 });
    expect(await (await localDb()).count('blobs')).toBe(2);
  });

  it('uploads in save order: report, then each file followed by its photo row', async () => {
    const { reportIds, photoIds } = await saveOne(UMA, 1);
    const { client, calls } = fakeClient();
    const r = await flushOutbox(client, UMA);

    expect(r).toEqual({ sent: 2, failed: 0, remaining: 0, offline: false });
    expect(calls.map((c) => (c.kind === 'upsert' ? `row:${c.table}` : `file:${c.bucket}`))).toEqual(['row:reports', 'file:photos', 'row:photos']);
    expect(calls[0]).toMatchObject({ row: { id: reportIds[0], user_id: UMA, report_date: '2026-12-10' } });
    expect(calls[1]).toMatchObject({ path: `${UMA}/${photoIds[0]}.jpg`, upsert: true });
    expect(calls[2]).toMatchObject({ row: { id: photoIds[0], report_id: reportIds[0], lat: 44.9, location_source: 'photo' } });
    expect(String((calls[2] as unknown as { row: { filename: string } }).row.filename)).toMatch(/^Uma_User-261210-\d{6}-01\.jpg$/);
    expect(await outboxCounts(UMA)).toEqual({ pending: 0, failed: 0 });
    expect(await (await localDb()).count('blobs')).toBe(0);
  });

  it('stops at the first connection problem and keeps everything for later', async () => {
    await saveOne(UMA, 1);
    const { client, calls } = fakeClient(() => 'network');
    const r = await flushOutbox(client, UMA);

    expect(r.offline).toBe(true);
    expect(r.remaining).toBe(2);
    expect(calls).toHaveLength(1); // didn't hammer the server with the photo too
    const items = await listOutbox(UMA);
    expect(items).toHaveLength(2);
    expect(items[0].attempts).toBe(1);
    expect(items[0].failed).toBeFalsy();
    expect(await (await localDb()).count('blobs')).toBe(1);
  });

  it('a retry after a dropped upload sends the same ids again (so the server updates, not duplicates)', async () => {
    await saveOne(UMA, 1);
    let first = true;
    const flaky = fakeClient((c) => (c.kind === 'upload' && first ? ((first = false), 'network') : null));
    await flushOutbox(flaky.client, UMA);
    await flushOutbox(flaky.client, UMA);

    const uploads = flaky.calls.filter((c) => c.kind === 'upload');
    expect(uploads).toHaveLength(2);
    expect(uploads[0]).toEqual(uploads[1]);
    expect(await outboxCounts(UMA)).toEqual({ pending: 0, failed: 0 });
  });

  it('marks items the server refuses as failed and carries on with the rest', async () => {
    await saveOne(UMA, 0);
    await saveOne(UMA, 0);
    let n = 0;
    const { client } = fakeClient(() => (n++ === 0 ? 'refused' : null));
    const r = await flushOutbox(client, UMA);

    expect(r).toMatchObject({ sent: 1, failed: 1 });
    expect(await outboxCounts(UMA)).toEqual({ pending: 0, failed: 1 });
    const [item] = await listOutbox(UMA);
    expect(item.lastError).toMatch(/row-level security/);

    await retryFailed(UMA);
    expect(await outboxCounts(UMA)).toEqual({ pending: 1, failed: 0 });
  });

  it('only uploads the signed-in person\'s items', async () => {
    await saveOne(UMA, 0);
    await saveOne(ULF, 0);
    const { client, calls } = fakeClient();
    await flushOutbox(client, ULF);

    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ row: { user_id: ULF } });
    expect(await outboxCounts(UMA)).toEqual({ pending: 1, failed: 0 });
  });

  it('refuses to save an empty report', async () => {
    await expect(
      saveDailyReport({ userId: UMA, userName: 'Uma', projectId: PROJECT, date: '2026-12-10', entries: [{ workTypes: [], tasks: '  ', notes: '' }], photos: [] }),
    ).rejects.toThrow('Add a task or a photo.');
  });
});
