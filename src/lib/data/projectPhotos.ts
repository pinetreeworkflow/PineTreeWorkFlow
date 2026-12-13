import type { Photo } from '../database.types';
import { db } from '../supabase';
import { applyQueue, useOutboxItems } from './queued';
import type { PhotoView } from './projectMonth';
import { must, useCached } from './useCached';

/**
 * Photos in a project (all of them, or one month), with unsent photos and
 * edits from this device laid over the server's copy.
 */
export function useProjectPhotos(projectId: string, userId: string, range?: { from: string; to: string; key: string }) {
  const q = useCached<Photo[]>(`photos:${projectId}:${range?.key ?? 'all'}`, userId, async () => {
    let query = db().from('photos').select('*').eq('project_id', projectId);
    if (range) query = query.gte('taken_on', range.from).lte('taken_on', range.to);
    return must(await query.order('created_at'));
  });
  const items = useOutboxItems(userId);
  const photos = applyQueue(q.data ?? [], items, 'photos', (r) =>
    r.project_id === projectId && (!range || (String(r.taken_on) >= range.from && String(r.taken_on) <= range.to)),
  ) as PhotoView[];
  return { photos, loading: q.data === null && !q.stale, stale: q.stale };
}
