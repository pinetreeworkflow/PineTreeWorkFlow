import { useEffect, useState } from 'react';
import type { Note, NearMiss, NearMissNote, Photo } from '../database.types';
import type { NoteKind } from '../notes';
import { NOTE_TABLE } from '../notes';
import { db } from '../supabase';
import { listOutbox, onOutboxChange, type OutboxItem } from '../offline/outbox';
import { must, useCached } from './useCached';
import type { PhotoView } from './projectMonth';

/** This person's unsent work, kept up to date. */
export function useOutboxItems(userId: string): OutboxItem[] {
  const [items, setItems] = useState<OutboxItem[]>([]);
  useEffect(() => {
    let alive = true;
    const refresh = () => void listOutbox(userId).then((x) => alive && setItems(x));
    refresh();
    const off = onOutboxChange(refresh);
    return () => {
      alive = false;
      off();
    };
  }, [userId]);
  return items;
}

/**
 * Lay unsent work over rows from the server: queued new rows (that `belongs`
 * accepts) are added with `pending`, queued deletions are removed.
 */
export function applyQueue<T extends { id: string }>(
  rows: T[],
  items: OutboxItem[],
  table: string,
  belongs: (row: Record<string, unknown>) => boolean,
): Array<T & { pending?: boolean; localBlobKey?: string }> {
  const out = new Map<string, T & { pending?: boolean; localBlobKey?: string }>(rows.map((r) => [r.id, r]));
  const now = new Date().toISOString();
  for (const { op } of items) {
    if ((op.type === 'insert' || op.type === 'upsert') && op.table === table && belongs(op.row)) {
      out.set(op.row.id, { created_at: now, ...out.get(op.row.id), ...(op.row as unknown as T), pending: true });
    } else if (op.type === 'photo' && table === 'photos' && belongs(op.row as Record<string, unknown>)) {
      out.set(op.row.id, { created_at: now, note: '', lat: null, lng: null, ...(op.row as unknown as T), pending: true, localBlobKey: op.blobKey });
    } else if (op.type === 'update' && op.table === table && out.has(op.id)) {
      out.set(op.id, { ...out.get(op.id)!, ...(op.patch as Partial<T>), pending: true });
    } else if (op.type === 'delete' && op.table === table) {
      out.delete(op.id);
    }
  }
  return [...out.values()];
}

type AnyNote = (Note | NearMissNote) & { pending?: boolean };

/** Notes on a report or near miss, oldest first. */
export function useNotes(kind: NoteKind, parentId: string, userId: string, enabled = true): AnyNote[] {
  const table = NOTE_TABLE[kind];
  const col = kind === 'nearMiss' ? 'near_miss_id' : 'report_id';
  const q = useCached<AnyNote[]>(enabled ? `notes:${table}:${parentId}` : null, userId, async () =>
    must(await db().from(table).select('*').eq(col as never, parentId as never).order('created_at')) as AnyNote[],
  );
  const items = useOutboxItems(userId);
  return applyQueue(q.data ?? [], items, table, (r) => r[col] === parentId).sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/** One near miss with its pictures (works offline from the last copy, shows unsent changes). */
export function useNearMiss(id: string, userId: string, fallback?: NearMiss) {
  const q = useCached<{ nearMiss: NearMiss | null; photos: Photo[] }>(`nm:${id}`, userId, async () => {
    const [nm, photos] = await Promise.all([
      db().from('near_misses').select('*').eq('id', id).maybeSingle(),
      db().from('photos').select('*').eq('near_miss_id', id).order('created_at'),
    ]);
    return { nearMiss: must(nm), photos: must(photos) };
  });
  const items = useOutboxItems(userId);
  const base = q.data?.nearMiss ?? fallback ?? null;
  const [nearMiss] = applyQueue(base ? [base] : [], items, 'near_misses', (r) => r.id === id);
  const deleted = items.some((i) => i.op.type === 'delete' && i.op.table === 'near_misses' && i.op.id === id);
  const photos = applyQueue(q.data?.photos ?? [], items, 'photos', (r) => r.near_miss_id === id) as PhotoView[];
  return { nearMiss: deleted ? null : nearMiss ?? null, photos, loading: q.data === null && !q.stale && !fallback, stale: q.stale };
}
