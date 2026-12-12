import { useEffect, useState } from 'react';
import { useAuth, useProfile } from '../auth/AuthProvider';
import { ROLE_LABELS } from '../config';
import type { Project } from '../lib/database.types';
import { db } from '../lib/supabase';
import { cacheGet, cachePut } from '../lib/offline/db';
import { outboxCounts } from '../lib/offline/outbox';
import { useSyncState } from '../lib/offline/sync';
import { initials } from '../components/ui';

/** First screen after sign-in: the project list (works offline from the last copy). */
export default function Home() {
  const profile = useProfile();
  const { signOut } = useAuth();
  const sync = useSyncState(profile.id);
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [stale, setStale] = useState(false);
  const [q, setQ] = useState('');
  const [confirmOut, setConfirmOut] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const cached = await cacheGet<Project[]>('projects', profile.id);
      if (cached && alive) setProjects(cached.data);
      const { data, error } = await db().from('projects').select('*').eq('archived', false).order('name');
      if (!alive) return;
      if (error) {
        setStale(true);
        if (!cached) setProjects([]);
        return;
      }
      setStale(false);
      setProjects(data);
      void cachePut('projects', profile.id, data);
    })();
    return () => {
      alive = false;
    };
  }, [profile.id, sync.online]);

  async function askSignOut() {
    const { pending, failed } = await outboxCounts(profile.id);
    if (pending + failed > 0) setConfirmOut(pending + failed);
    else void signOut();
  }

  const shown = (projects ?? []).filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <main>
      <header className="topbar">
        <h1>Projects</h1>
        <button className="chip" type="button" onClick={() => void askSignOut()} aria-label={`Signed in as ${profile.full_name}. Sign out`}>
          <span className="avatar">{initials(profile.full_name)}</span>
          <span>
            {profile.full_name.split(' ')[0]} <span className="role">· {ROLE_LABELS[profile.role]}</span>
          </span>
          <span className="role">Sign out</span>
        </button>
      </header>

      <SyncBadge {...sync} />
      {stale && <div className="sync offline">Showing the last saved list. It will refresh when you’re back online.</div>}

      <input className="input search" type="search" placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search projects" />
      <div className="list">
        {projects === null && <div className="empty">Loading…</div>}
        {projects && !shown.length && (
          <div className="empty">{projects.length ? 'No projects match your search.' : 'No projects yet.'}</div>
        )}
        {shown.map((p) => (
          <div className="row" key={p.id}>
            <div>
              <b>{p.name}</b>
            </div>
          </div>
        ))}
      </div>

      {confirmOut !== null && (
        <div className="dim" onClick={(e) => e.target === e.currentTarget && setConfirmOut(null)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="so-title">
            <h3 id="so-title">Sign out with unsent work?</h3>
            <p>
              {confirmOut} saved item{confirmOut === 1 ? ' hasn’t' : 's haven’t'} uploaded yet. They stay on this device and upload the next time you sign in here, but no one else can see them until then.
            </p>
            <button className="btn alt" type="button" onClick={() => setConfirmOut(null)}>
              Stay signed in
            </button>
            <button className="btn" type="button" onClick={() => void signOut()}>
              Sign out anyway
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

function SyncBadge({ online, pending, failed }: { online: boolean; pending: number; failed: number }) {
  if (failed) return <div className="sync failed">{failed} item{failed === 1 ? '' : 's'} couldn’t upload and need attention.</div>;
  if (pending) return <div className="sync pending">{pending} item{pending === 1 ? '' : 's'} waiting to upload{online ? '…' : ' (offline)'}</div>;
  if (!online) return <div className="sync offline">Offline. Reports you save will upload when you’re back in signal.</div>;
  return <div className="sync ok">All changes uploaded</div>;
}
