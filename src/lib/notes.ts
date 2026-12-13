// Notes on reports (everyone sees them), admin-only notes, and near-miss notes.
// Saved offline-first like everything else; notes can be added and deleted, not edited.

import { enqueueDelete, enqueueInsert, type NoteTable } from './offline/outbox';

export type NoteKind = 'shared' | 'admin' | 'nearMiss';
export const NOTE_TABLE: Record<NoteKind, NoteTable> = { shared: 'report_notes', admin: 'admin_notes', nearMiss: 'near_miss_notes' };
const PARENT: Record<NoteKind, 'report_id' | 'near_miss_id'> = { shared: 'report_id', admin: 'report_id', nearMiss: 'near_miss_id' };

export async function addNote(userId: string, kind: NoteKind, parentId: string, body: string): Promise<string> {
  const text = body.trim();
  if (!text) throw new Error('Type a note first.');
  const id = crypto.randomUUID();
  await enqueueInsert(userId, NOTE_TABLE[kind], { id, [PARENT[kind]]: parentId, user_id: userId, body: text, created_at: new Date().toISOString() });
  return id;
}

export async function deleteNote(userId: string, kind: NoteKind, noteId: string): Promise<void> {
  await enqueueDelete(userId, NOTE_TABLE[kind], noteId);
}
