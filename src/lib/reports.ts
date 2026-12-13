// Saving a daily report. Always goes through the offline queue, so saving works
// the same with or without signal; the queue uploads it as soon as it can.

import type { LocationSource } from './database.types';
import { enqueueDelete, enqueuePhoto, enqueueUpdate, enqueueUpsert } from './offline/outbox';

export type ReportEntry = { workTypes: string[]; tasks: string; notes: string };
export type PhotoToSave = {
  file: Blob; // already resized (see shrinkImage)
  note?: string;
  location?: { lat: number; lng: number; source: LocationSource } | null;
};

/** "Uma User", "2026-12-10" → "Uma_User-261210" (the prototype's file naming). */
export function photoBaseName(fullName: string, isoDate: string): string {
  const name = fullName.trim().replace(/\s+/g, '_').replace(/[^\w.-]/g, '') || 'Crew';
  return `${name}-${isoDate.slice(2).replace(/-/g, '')}`;
}

export async function saveDailyReport(input: {
  userId: string;
  userName: string;
  projectId: string;
  date: string; // YYYY-MM-DD
  entries: ReportEntry[];
  photos: PhotoToSave[];
}): Promise<{ reportIds: string[]; photoIds: string[] }> {
  const now = new Date().toISOString();
  const entries = input.entries.filter((e) => e.workTypes.length > 0 || e.tasks.trim());
  if (!entries.length && !input.photos.length) throw new Error('Add a task or a photo.');

  const reportIds: string[] = [];
  for (const e of entries) {
    const id = crypto.randomUUID();
    reportIds.push(id);
    await enqueueUpsert(input.userId, 'reports', {
      id,
      project_id: input.projectId,
      user_id: input.userId,
      report_date: input.date,
      work_types: e.workTypes,
      tasks: e.tasks.trim(),
      notes: e.notes.trim(),
      client_created_at: now,
    });
  }

  const photoIds = await queuePhotos({
    userId: input.userId,
    nameForFiles: input.userName,
    projectId: input.projectId,
    date: input.date,
    reportId: reportIds[0] ?? null,
    photos: input.photos,
    now,
  });
  return { reportIds, photoIds };
}

/**
 * Queue photos for upload. They're stored under the uploader's own folder
 * (required by the storage rules); the file name uses the report author's name.
 */
export async function queuePhotos(input: {
  userId: string;
  nameForFiles: string;
  projectId: string;
  date: string;
  reportId: string | null;
  nearMissId?: string | null;
  photos: PhotoToSave[];
  now?: string;
}): Promise<string[]> {
  const now = input.now ?? new Date().toISOString();
  // Time in the name keeps files from two saves on the same day apart without asking the server.
  const stamp = now.slice(11, 19).replace(/:/g, '');
  const base = photoBaseName(input.nameForFiles, input.date);
  const ids: string[] = [];
  for (const [i, p] of input.photos.entries()) {
    const id = crypto.randomUUID();
    ids.push(id);
    await enqueuePhoto(
      input.userId,
      {
        id,
        project_id: input.projectId,
        report_id: input.reportId,
        near_miss_id: input.nearMissId ?? null,
        user_id: input.userId,
        taken_on: input.date,
        storage_path: `${input.userId}/${id}.jpg`,
        filename: `${base}-${stamp}-${String(i + 1).padStart(2, '0')}.jpg`,
        note: (p.note ?? '').trim(),
        lat: p.location?.lat ?? null,
        lng: p.location?.lng ?? null,
        location_source: p.location?.source ?? null,
        client_created_at: now,
      },
      p.file,
    );
  }
  return ids;
}

/** Edit a report (yours, or anyone's if you're an admin). Saved offline-first. */
export async function updateReport(
  editorId: string,
  reportId: string,
  patch: { work_types: string[]; tasks: string; notes: string; report_date?: string },
): Promise<void> {
  if (!patch.work_types.length && !patch.tasks.trim()) throw new Error('Add a work type or a task.');
  await enqueueUpdate(editorId, 'reports', reportId, { ...patch, tasks: patch.tasks.trim(), notes: patch.notes.trim() });
}

export async function deleteReport(editorId: string, reportId: string): Promise<void> {
  await enqueueDelete(editorId, 'reports', reportId);
}

export async function updatePhotoNote(editorId: string, photoId: string, note: string): Promise<void> {
  await enqueueUpdate(editorId, 'photos', photoId, { note: note.trim() });
}

export async function deletePhoto(editorId: string, photo: { id: string; storage_path: string }): Promise<void> {
  await enqueueDelete(editorId, 'photos', photo.id, photo.storage_path);
}

/** Put a photo on the map by hand (saved on the device first, like other edits). */
export async function setPhotoLocation(editorId: string, photoId: string, lat: number, lng: number): Promise<void> {
  if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) throw new Error('That location is off the map.');
  await enqueueUpdate(editorId, 'photos', photoId, { lat, lng, location_source: 'manual' });
}
