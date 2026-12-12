import { useCallback, useEffect, useRef, useState } from 'react';
import { cacheGet, cachePut } from '../offline/db';

/**
 * Show the copy saved on the device right away, then replace it with fresh data
 * from the server when there's a connection. `stale` is true while showing the saved copy.
 */
export function useCached<T>(cacheKey: string | null, userId: string, fetcher: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!cacheKey) return;
    const mine = ++seq.current;
    try {
      const fresh = await fetchRef.current();
      if (mine !== seq.current) return;
      setData(fresh);
      setStale(false);
      setError(null);
      void cachePut(cacheKey, userId, fresh);
    } catch (e) {
      if (mine !== seq.current) return;
      setStale(true);
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [cacheKey, userId]);

  useEffect(() => {
    if (!cacheKey) return;
    let alive = true;
    setData(null);
    void cacheGet<T>(cacheKey, userId).then((c) => {
      if (alive && c) setData((cur) => cur ?? c.data);
    });
    void load();
    const again = () => void load();
    window.addEventListener('online', again);
    return () => {
      alive = false;
      window.removeEventListener('online', again);
    };
  }, [cacheKey, userId, load]);

  return { data, stale, error, reload: load };
}

/** Throws a Supabase error so useCached keeps the saved copy. */
export function must<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}
