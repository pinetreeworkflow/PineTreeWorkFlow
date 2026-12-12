import { useEffect, useState } from 'react';
import type { Client } from '../supabase';
import { flushOutbox, onOutboxChange, onQueued, outboxCounts } from './outbox';

export type SyncState = { online: boolean; pending: number; failed: number };

/**
 * Keeps the upload queue moving for the signed-in user: right away, when the
 * connection comes back, when the app returns to the foreground, after every
 * save, and once a minute as a fallback.
 */
export function startAutoSync(client: Client, userId: string): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const kick = () => {
    if (stopped || !navigator.onLine) return;
    clearTimeout(timer);
    timer = setTimeout(() => void flushOutbox(client, userId).catch(() => {}), 300);
  };
  const onVisible = () => document.visibilityState === 'visible' && kick();
  window.addEventListener('online', kick);
  document.addEventListener('visibilitychange', onVisible);
  // Something new was saved: send it now (debounced so a whole report goes in one pass).
  const offQueued = onQueued(kick);
  const interval = setInterval(kick, 60_000);
  kick();
  return () => {
    stopped = true;
    clearTimeout(timer);
    clearInterval(interval);
    window.removeEventListener('online', kick);
    document.removeEventListener('visibilitychange', onVisible);
    offQueued();
  };
}

/** Live counts for the "3 waiting to upload" indicator. */
export function useSyncState(userId: string | undefined): SyncState {
  const [state, set] = useState<SyncState>({ online: navigator.onLine, pending: 0, failed: 0 });
  useEffect(() => {
    if (!userId) return;
    let alive = true;
    const refresh = () =>
      void outboxCounts(userId).then((c) => alive && set((s) => ({ ...s, ...c, online: navigator.onLine })));
    const net = () => set((s) => ({ ...s, online: navigator.onLine }));
    refresh();
    const off = onOutboxChange(refresh);
    window.addEventListener('online', net);
    window.addEventListener('offline', net);
    return () => {
      alive = false;
      off();
      window.removeEventListener('online', net);
      window.removeEventListener('offline', net);
    };
  }, [userId]);
  return state;
}
