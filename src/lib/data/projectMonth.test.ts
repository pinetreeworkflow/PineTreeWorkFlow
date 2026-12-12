import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Report } from '../database.types';
import type { Client } from '../supabase';
import { _resetLocalDbForTests } from '../offline/db';
import { flushOutbox, listOutbox } from '../offline/outbox';
import { deletePhoto, deleteReport, saveDailyReport, updateReport } from '../reports';
import { overlayOutbox } from './projectMonth';

const UMA = '33333333-3333-3333-3333-333333333333';
const ADMIN = '22222222-2222-2222-2222-222222222222';
const P = 'aaaaaaaa-0000-0000-0000-000000000001';
const empty = { reports: [], photos: [], nearMisses: [] };

const serverReport = (over: Partial<Report> = {}): Report => ({
  id: 'r-server', project_id: P, user_id: UMA, report_date: '2026-12-10', work_types: ['Control'], tasks: 'Set points', notes: '',
  client_created_at: null, created_at: '', updated_at: '', updated_by: null, ...over,
});

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  _resetLocalDbForTests();
});

describe('calendar shows unsent work', () => {
  it('a report saved offline appears right away, marked as waiting', async () => {
    await saveDailyReport({ userId: UMA, userName: 'Uma', projectId: P, date: '2026-12-11', entries: [{ workTypes: ['Staking'], tasks: 'Lot 4', notes: '' }], photos: [{ file: new Blob(['x']) }] });
    const view = overlayOutbox(empty, await listOutbox(UMA), P, '2026-12-01', '2026-12-31');
    expect(view.reports).toHaveLength(1);
    expect(view.reports[0]).toMatchObject({ report_date: '2026-12-11', work_types: ['Staking'], pending: true });
    expect(view.photos[0]).toMatchObject({ pending: true, report_id: view.reports[0].id, taken_on: '2026-12-11' });
    expect(view.photos[0].localBlobKey).toBe(view.photos[0].id);
  });

  it('ignores other projects and other months', async () => {
    await saveDailyReport({ userId: UMA, userName: 'Uma', projectId: 'other', date: '2026-12-11', entries: [{ workTypes: ['Control'], tasks: 'x', notes: '' }], photos: [] });
    await saveDailyReport({ userId: UMA, userName: 'Uma', projectId: P, date: '2027-01-02', entries: [{ workTypes: ['Control'], tasks: 'x', notes: '' }], photos: [] });
    expect(overlayOutbox(empty, await listOutbox(UMA), P, '2026-12-01', '2026-12-31').reports).toHaveLength(0);
  });

  it('an unsent edit shows the new text; moving it to another month takes it off this one', async () => {
    await updateReport(ADMIN, 'r-server', { work_types: ['Grading'], tasks: 'Fixed', notes: 'by admin' });
    let view = overlayOutbox({ ...empty, reports: [serverReport()] }, await listOutbox(ADMIN), P, '2026-12-01', '2026-12-31');
    expect(view.reports[0]).toMatchObject({ tasks: 'Fixed', work_types: ['Grading'], user_id: UMA, pending: true });

    await updateReport(ADMIN, 'r-server', { work_types: ['Grading'], tasks: 'Fixed', notes: '', report_date: '2027-01-05' });
    view = overlayOutbox({ ...empty, reports: [serverReport()] }, await listOutbox(ADMIN), P, '2026-12-01', '2026-12-31');
    expect(view.reports).toHaveLength(0);
  });

  it('an unsent delete hides the report', async () => {
    await deleteReport(UMA, 'r-server');
    expect(overlayOutbox({ ...empty, reports: [serverReport()] }, await listOutbox(UMA), P, '2026-12-01', '2026-12-31').reports).toHaveLength(0);
  });
});

describe('edits and deletes in the queue', () => {
  it('deleting a report that never uploaded just drops it from the device', async () => {
    const { reportIds } = await saveDailyReport({ userId: UMA, userName: 'Uma', projectId: P, date: '2026-12-11', entries: [{ workTypes: ['Control'], tasks: 'x', notes: '' }], photos: [] });
    await deleteReport(UMA, reportIds[0]);
    expect(await listOutbox(UMA)).toHaveLength(0);
  });

  it('deleting an uploaded photo removes the file and the row', async () => {
    await deletePhoto(UMA, { id: 'p1', storage_path: `${UMA}/p1.jpg` });
    const calls: string[] = [];
    const client = {
      from: (t: string) => ({ delete: () => ({ eq: async (_c: string, id: string) => (calls.push(`delete ${t} ${id}`), { error: null, status: 204 }) }) }),
      storage: { from: () => ({ remove: async (paths: string[]) => (calls.push(`remove ${paths[0]}`), { data: [], error: null }) }) },
    } as unknown as Client;
    await flushOutbox(client, UMA);
    expect(calls).toEqual([`remove ${UMA}/p1.jpg`, 'delete photos p1']);
  });

  it('an edit the server silently ignores (no longer allowed) is set aside, not lost', async () => {
    await updateReport(UMA, 'r-server', { work_types: ['Control'], tasks: 'x', notes: '' });
    const client = {
      from: () => ({ update: () => ({ eq: () => ({ select: async () => ({ data: [], error: null, status: 200 }) }) }) }),
    } as unknown as Client;
    const r = await flushOutbox(client, UMA);
    expect(r.failed).toBe(1);
    const [item] = await listOutbox(UMA);
    expect(item).toMatchObject({ failed: true });
    expect(item.lastError).toMatch(/no longer allowed/);
  });
});
