import { useEffect, useState } from 'react';
import { db } from '../supabase';
import { PHOTO_BUCKET, getQueuedBlob } from '../offline/outbox';

// Photos are private, so the app asks Supabase for short-lived links.
// Requests from one screen are combined into a single call.
const TTL_SECONDS = 60 * 60;
const cache = new Map<string, { url: string; expires: number }>();
let waiting = new Map<string, Array<(url: string | null) => void>>();
let timer: ReturnType<typeof setTimeout> | null = null;

async function flush() {
  timer = null;
  const batch = waiting;
  waiting = new Map();
  const paths = [...batch.keys()];
  try {
    const { data, error } = await db().storage.from(PHOTO_BUCKET).createSignedUrls(paths, TTL_SECONDS);
    if (error) throw error;
    const expires = Date.now() + (TTL_SECONDS - 120) * 1000;
    for (const item of data ?? []) {
      if (item.path && item.signedUrl) cache.set(item.path, { url: item.signedUrl, expires });
    }
  } catch {
    /* offline: leave uncached so the next view tries again */
  }
  for (const [path, cbs] of batch) cbs.forEach((cb) => cb(cache.get(path)?.url ?? null));
}

export function signedPhotoUrl(path: string): Promise<string | null> {
  const hit = cache.get(path);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.url);
  return new Promise((resolve) => {
    waiting.set(path, [...(waiting.get(path) ?? []), resolve]);
    timer ??= setTimeout(() => void flush(), 30);
  });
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
