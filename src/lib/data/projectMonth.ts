import { useEffect, useMemo, useState } from 'react';
import type { NearMiss, Photo, Report } from '../database.types';
import { db } from '../supabase';
import { monthRange } from '../dates';
import { listOutbox, onOutboxChange, type OutboxItem } from '../offline/outbox';
import { must, useCached } from './useCached';

/** A report as shown in the app; `pending` = saved on this device, not uploaded yet. */
export type ReportView = Report & { pending?: boolean };
export type PhotoView = Photo & { pending?: boolean; localBlobKey?: string };

type MonthData = { reports: Report[]; photos: Photo[]; nearMisses: NearMiss[]; adminNoteDays?: string[] };

/** Apply this person's unsent saves, edits and deletions on top of the server's copy. */
export function overlayOutbox(server: MonthData, items: OutboxItem[], projectId: string, from: string, to: string) {
  const nearMisses = new Map<string, NearMiss & { pending?: boolean }>(server.nearMisses.map((n) => [n.id, n]));
  const reports = new Map<string, ReportView>(server.reports.map((r) => [r.id, r]));
  const photos = new Map<string, PhotoView>(server.photos.map((p) => [p.id, p]));
  const inRange = (d: unknown) => typeof d === 'string' && d >= from && d <= to;
  const now = new Date().toISOString();

  for (const { op } of items) {
    if (op.type === 'upsert' && op.table === 'reports') {
      const row = op.row as unknown as Report;
      if (row.project_id !== projectId) continue;
      if (inRange(row.report_date)) {
        const defaults = { created_at: now, updated_at: now, updated_by: null, client_created_at: null };
        reports.set(row.id, { ...defaults, ...reports.get(row.id), ...row, pending: true } as ReportView);
      } else reports.delete(row.id);
    } else if (op.type === 'update' && op.table === 'reports') {
      const cur = reports.get(op.id);
      if (!cur) continue;
      const next = { ...cur, ...(op.patch as Partial<Report>), pending: true };
      if (inRange(next.report_date)) reports.set(op.id, next);
      else reports.delete(op.id); // moved to another month
    } else if (op.type === 'update' && op.table === 'photos') {
      const cur = photos.get(op.id);
      if (cur) photos.set(op.id, { ...cur, ...(op.patch as Partial<Photo>), pending: true });
    } else if (op.type === 'upsert' && op.table === 'near_misses') {
      const row = op.row as unknown as NearMiss;
      if (row.project_id === projectId && inRange(row.occurred_on)) nearMisses.set(row.id, { ...row, pending: true });
    } else if (op.type === 'delete') {
      if (op.table === 'near_misses') nearMisses.delete(op.id);
      if (op.table === 'reports') reports.delete(op.id);
      if (op.table === 'photos') photos.delete(op.id);
    } else if (op.type === 'photo') {
      const row = op.row;
      if (row.project_id !== projectId || !inRange(row.taken_on) || row.near_miss_id) continue;
      const defaults = {
        report_id: null,
        near_miss_id: null,
        note: '',
        lat: null,
        lng: null,
        location_source: null,
        client_created_at: null,
        created_at: now,
        updated_at: now,
        user_id: '',
      };
      photos.set(row.id, { ...defaults, ...row, pending: true, localBlobKey: op.blobKey } as PhotoView);
    }
  }
  return { reports: [...reports.values()], photos: [...photos.values()], nearMisses: [...nearMisses.values()] };
}

/**
 * Everything the calendar needs for one month of one project. Works offline
 * from the last saved copy, and shows unsent work immediately.
 */
export function useProjectMonth(projectId: string, month: Date, userId: string, isAdmin = false) {
  const { from, to, key } = monthRange(month);
  const server = useCached<MonthData>(`month:${projectId}:${key}`, userId, async () => {
    const [reports, photos, nearMisses, adminNotes] = await Promise.all([
      db().from('reports').select('*').eq('project_id', projectId).gte('report_date', from).lte('report_date', to),
      db().from('photos').select('*').eq('project_id', projectId).is('near_miss_id', null).gte('taken_on', from).lte('taken_on', to),
      db().from('near_misses').select('*').eq('project_id', projectId).gte('occurred_on', from).lte('occurred_on', to),
      // Days with admin-only notes are tinted blue for admins, as in the prototype.
      isAdmin
        ? db()
            .from('admin_notes')
            .select('report_id, reports!inner(project_id, report_date)')
            .eq('reports.project_id', projectId)
            .gte('reports.report_date', from)
            .lte('reports.report_date', to)
        : Promise.resolve({ data: [], error: null }),
    ]);
    const noteRows = must(adminNotes as { data: unknown; error: { message: string } | null }) as Array<{ reports: { report_date: string } | null }>;
    return {
      reports: must(reports),
      photos: must(photos),
      nearMisses: must(nearMisses),
      adminNoteDays: [...new Set(noteRows.map((n) => n.reports?.report_date).filter((d): d is string => !!d))],
    };
  });

  // Unsent work on this device.
  const [queued, setQueued] = useState<OutboxItem[]>([]);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => void listOutbox(userId).then((items) => alive && setQueued(items));
    refresh();
    const off = onOutboxChange(() => {
      refresh();
      // Something may just have uploaded: fetch the server's copy shortly after.
      clearTimeout(timer);
      timer = setTimeout(() => void server.reload(), 800);
    });
    return () => {
      alive = false;
      clearTimeout(timer);
      off();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, server.reload]);

  // Live updates when teammates file reports or add photos.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const later = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void server.reload(), 500);
    };
    const filter = `project_id=eq.${projectId}`;
    const channel = db()
      .channel(`project:${projectId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reports', filter }, later)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'photos', filter }, later)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'near_misses', filter }, later)
      .subscribe();
    return () => {
      clearTimeout(timer);
      void db().removeChannel(channel);
    };
  }, [projectId, server.reload]);

  const merged = useMemo(() => {
    const base = server.data ?? { reports: [], photos: [], nearMisses: [] };
    return { ...overlayOutbox(base, queued, projectId, from, to), adminNoteDays: new Set(base.adminNoteDays ?? []) };
  }, [server.data, queued, projectId, from, to]);

  return { ...merged, loading: server.data === null && !server.stale, stale: server.stale, reload: server.reload };
}
