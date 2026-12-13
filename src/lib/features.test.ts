import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import { _resetLocalDbForTests, cacheGet, cachePut } from './offline/db';
import { enqueueInsert, forgetUser, listOutbox } from './offline/outbox';
import { sortProjects } from './projects';
import { sendSuggestion } from './data/suggestions';
import { setPhotoLocation } from './reports';

const A = 'aaaaaaaa-0000-0000-0000-00000000000a';
const B = 'bbbbbbbb-0000-0000-0000-00000000000b';

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  _resetLocalDbForTests();
});

describe('project list', () => {
  it('puts favorites first, then sorts by name with numbers in order', () => {
    const ps = [{ id: '1', name: 'Lot 10' }, { id: '2', name: 'Lot 9' }, { id: '3', name: 'Alder' }, { id: '4', name: 'Zeta' }];
    expect(sortProjects(ps, ['4']).map((p) => p.name)).toEqual(['Zeta', 'Alder', 'Lot 9', 'Lot 10']);
  });
});

describe('suggestions', () => {
  it('queue on the device as insert-or-skip, always starting as New', async () => {
    await sendSuggestion(A, '  Add a fuel log  ');
    const [item] = await listOutbox(A);
    expect(item.op).toMatchObject({ type: 'insert', table: 'suggestions', row: { body: 'Add a fuel log', status: 'new', user_id: A } });
  });
  it('refuse an empty one', async () => {
    await expect(sendSuggestion(A, ' ')).rejects.toThrow('Please type a suggestion.');
  });
});

describe('photo location', () => {
  it('is saved as set by hand', async () => {
    await setPhotoLocation(A, 'p1', 44.97, -93.26);
    const [item] = await listOutbox(A);
    expect(item.op).toEqual({ type: 'update', table: 'photos', id: 'p1', patch: { lat: 44.97, lng: -93.26, location_source: 'manual' } });
  });
  it('rejects a point off the map', async () => {
    await expect(setPhotoLocation(A, 'p1', 120, 0)).rejects.toThrow();
  });
});

describe('deleting your account', () => {
  it('removes only your own unsent work and saved copies from the device', async () => {
    await enqueueInsert(A, 'report_notes', { id: 'n1', report_id: 'r', body: 'x' });
    await enqueueInsert(B, 'report_notes', { id: 'n2', report_id: 'r', body: 'y' });
    await cachePut('projects', A, [1]);
    await cachePut('projects', B, [2]);
    await forgetUser(A);
    expect(await listOutbox(A)).toHaveLength(0);
    expect(await listOutbox(B)).toHaveLength(1);
    expect(await cacheGet('projects', A)).toBeNull();
    expect((await cacheGet('projects', B))?.data).toEqual([2]);
  });
});
