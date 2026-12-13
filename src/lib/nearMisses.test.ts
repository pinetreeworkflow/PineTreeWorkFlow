import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Client } from './supabase';
import { _resetLocalDbForTests } from './offline/db';
import { flushOutbox, listOutbox } from './offline/outbox';
import { applyQueue } from './data/queued';
import { overlayOutbox } from './data/projectMonth';
import { addNote, deleteNote } from './notes';
import { createNearMiss, deleteNearMiss } from './nearMisses';

const UMA = '33333333-3333-3333-3333-333333333333';
const P = 'aaaaaaaa-0000-0000-0000-000000000001';

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  _resetLocalDbForTests();
});

function recorder() {
  const calls: Array<{ table: string; method: string; opts?: unknown; row?: Record<string, unknown> }> = [];
  const ok = { error: null, status: 201 };
  const client = {
    from: (table: string) => ({
      upsert: async (row: Record<string, unknown>, opts: unknown) => (calls.push({ table, method: 'upsert', opts, row }), ok),
      delete: () => ({ eq: async () => (calls.push({ table, method: 'delete' }), ok) }),
    }),
    storage: {
      from: () => ({
        upload: async () => (calls.push({ table: 'storage', method: 'upload' }), { data: {}, error: null }),
        remove: async () => (calls.push({ table: 'storage', method: 'remove' }), { data: [], error: null }),
      }),
    },
  } as unknown as Client;
  return { client, calls };
}

describe('near misses', () => {
  it('a near miss with a picture uploads the near miss first, then the file and its photo record', async () => {
    const id = await createNearMiss({ userId: UMA, userName: 'Uma User', projectId: P, date: '2026-12-11', title: ' Truck backed toward tripod ', details: '', photos: [{ file: new Blob(['x']) }] });
    const { client, calls } = recorder();
    await flushOutbox(client, UMA);
    expect(calls.map((c) => `${c.method} ${c.table}`)).toEqual(['upsert near_misses', 'upload storage', 'upsert photos']);
    expect(calls[0].row).toMatchObject({ id, title: 'Truck backed toward tripod', occurred_on: '2026-12-11', user_id: UMA });
    expect(calls[2].row).toMatchObject({ near_miss_id: id, report_id: null });
    expect(String(calls[2].row!.filename)).toMatch(/^NearMiss-Uma_User-261211-/);
  });

  it('shows on the calendar right away (yellow day) while waiting to upload', async () => {
    await createNearMiss({ userId: UMA, userName: 'Uma', projectId: P, date: '2026-12-11', title: 'Slip on ice', details: '', photos: [] });
    const view = overlayOutbox({ reports: [], photos: [], nearMisses: [] }, await listOutbox(UMA), P, '2026-12-01', '2026-12-31');
    expect(view.nearMisses).toHaveLength(1);
    expect(view.nearMisses[0]).toMatchObject({ title: 'Slip on ice', pending: true });
    expect(view.photos).toHaveLength(0); // near-miss pictures stay out of the day's report photos
  });

  it('deleting removes the deleter’s picture files, then the near miss', async () => {
    await deleteNearMiss(UMA, 'nm1', [{ id: 'p1', storage_path: `${UMA}/p1.jpg` }]);
    const { client, calls } = recorder();
    await flushOutbox(client, UMA);
    expect(calls.map((c) => `${c.method} ${c.table}`)).toEqual(['remove storage', 'delete photos', 'delete near_misses']);
  });
});

describe('notes', () => {
  it('are sent as insert-or-skip, so a retry never needs edit rights or makes a duplicate', async () => {
    await addNote(UMA, 'shared', 'r1', '  Rain after 2pm ');
    const { client, calls } = recorder();
    await flushOutbox(client, UMA);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ table: 'report_notes', method: 'upsert', opts: { onConflict: 'id', ignoreDuplicates: true }, row: { report_id: 'r1', body: 'Rain after 2pm' } });
  });

  it('admin and near-miss notes go to their own tables', async () => {
    await addNote(UMA, 'admin', 'r1', 'overtime');
    await addNote(UMA, 'nearMiss', 'nm1', 'saw it too');
    const items = await listOutbox(UMA);
    expect(items.map((i) => (i.op.type === 'insert' ? `${i.op.table}:${Object.keys(i.op.row).includes('near_miss_id') ? 'nm' : 'report'}` : ''))).toEqual(['admin_notes:report', 'near_miss_notes:nm']);
  });

  it('an unsent note shows at once; deleting it before upload just drops it', async () => {
    const id = await addNote(UMA, 'shared', 'r1', 'hello');
    expect(applyQueue([], await listOutbox(UMA), 'report_notes', (r) => r.report_id === 'r1')).toMatchObject([{ id, body: 'hello', pending: true }]);
    await deleteNote(UMA, 'shared', id);
    expect(await listOutbox(UMA)).toHaveLength(0);
  });

  it('refuses an empty note', async () => {
    await expect(addNote(UMA, 'shared', 'r1', '   ')).rejects.toThrow('Type a note first.');
  });
});
