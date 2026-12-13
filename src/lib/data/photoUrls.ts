import { useEffect, useState } from 'react';
import { db } from '../supabase';
import { PHOTO_BUCKET, getQueuedBlob } from '../offline/outbox';

// Photos are private, so the app asks Supabase for short-lived links.
// Requests from one screen are combined into a single call.
const TTL_SECONDS = 60 * 60;
export const AVATAR_BUCKET = 'avatars';
type Bucket = typeof PHOTO_BUCKET | typeof AVATAR_BUCKET;
const cache = new Map<string, { url: string; expires: number }>();
const waiting = new Map<Bucket, Map<string, Array<(url: string | null) => void>>>();
const timers = new Map<Bucket, ReturnType<typeof setTimeout>>();

async function flush(bucket: Bucket) {
  timers.delete(bucket);
  const batch = waiting.get(bucket) ?? new Map();
  waiting.delete(bucket);
  const paths = [...batch.keys()];
  try {
    const { data, error } = await db().storage.from(bucket).createSignedUrls(paths, TTL_SECONDS);
    if (error) throw error;
    const expires = Date.now() + (TTL_SECONDS - 120) * 1000;
    for (const item of data ?? []) {
      if (item.path && item.signedUrl) cache.set(`${bucket}/${item.path}`, { url: item.signedUrl, expires });
    }
  } catch {
    /* offline: leave uncached so the next view tries again */
  }
  for (const [path, cbs] of batch) cbs.forEach((cb: (u: string | null) => void) => cb(cache.get(`${bucket}/${path}`)?.url ?? null));
}

export function signedPhotoUrl(path: string, bucket: Bucket = PHOTO_BUCKET): Promise<string | null> {
  const hit = cache.get(`${bucket}/${path}`);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.url);
  return new Promise((resolve) => {
    const m = waiting.get(bucket) ?? new Map();
    waiting.set(bucket, m);
    m.set(path, [...(m.get(path) ?? []), resolve]);
    if (!timers.has(bucket)) timers.set(bucket, setTimeout(() => void flush(bucket), 30));
  });
}

/** A signed link for a profile picture (null while loading, offline, or none). */
export function useAvatarUrl(path: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    if (path) void signedPhotoUrl(path, AVATAR_BUCKET).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [path]);
  return url;
}

/** An address to show a photo: from the device if it hasn't uploaded, else a signed link. */
export function usePhotoUrl(photo: { storage_path: string; localBlobKey?: string } | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  const path = photo?.storage_path;
  const local = photo?.localBlobKey;
  useEffect(() => {
    let alive = true;
    let objectUrl: string | null = null;
    setUrl(null);
    if (!path) return;
    (async () => {
      if (local) {
        const blob = await getQueuedBlob(local);
        if (blob && alive) {
          objectUrl = URL.createObjectURL(blob);
          setUrl(objectUrl);
          return;
        }
      }
      const u = await signedPhotoUrl(path);
      if (alive) setUrl(u);
    })();
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, local]);
  return url;
}
