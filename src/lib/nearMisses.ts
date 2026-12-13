// Near misses: report one (with pictures), add pictures later, delete.

import { enqueueDelete, enqueueUpsert } from './offline/outbox';
import { queuePhotos, type PhotoToSave } from './reports';

export async function createNearMiss(input: {
  userId: string;
  userName: string;
  projectId: string;
  date: string;
  title: string;
  details: string;
  photos: PhotoToSave[];
}): Promise<string> {
  const title = input.title.trim();
  if (!title) throw new Error('Give it a short title.');
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await enqueueUpsert(input.userId, 'near_misses', {
    id,
    project_id: input.projectId,
    user_id: input.userId,
    occurred_on: input.date,
    title,
    details: input.details.trim(),
    client_created_at: now,
  });
  await addNearMissPhotos({ ...input, nearMissId: id, now });
  return id;
}

/** Anyone on the team can add pictures to a near miss. */
export async function addNearMissPhotos(input: {
  userId: string;
  userName: string;
  projectId: string;
  date: string;
  nearMissId: string;
  photos: PhotoToSave[];
  now?: string;
}): Promise<void> {
  if (!input.photos.length) return;
  await queuePhotos({
    userId: input.userId,
    nameForFiles: `NearMiss-${input.userName}`,
    projectId: input.projectId,
    date: input.date,
    reportId: null,
    nearMissId: input.nearMissId,
    photos: input.photos,
    now: input.now,
  });
}

/**
 * Delete a near miss. Its notes and photo records go with it (the database
 * cascades); the picture files the deleter is allowed to remove are removed first.
 */
export async function deleteNearMiss(userId: string, nearMissId: string, photos: Array<{ id: string; storage_path: string }>): Promise<void> {
  for (const p of photos) await enqueueDelete(userId, 'photos', p.id, p.storage_path);
  await enqueueDelete(userId, 'near_misses', nearMissId);
}
