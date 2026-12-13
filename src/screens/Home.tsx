import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useProfile } from '../auth/AuthProvider';
import { ROLE_LABELS } from '../config';
import { useProjects } from '../lib/data/reference';
import { useNewSuggestionCount } from '../lib/data/suggestions';
import { useSyncState } from '../lib/offline/sync';
import { loadFavorites, saveFavorites, sortProjects } from '../lib/projects';
import type { Project } from '../lib/database.types';
import { Avatar } from '../components/Avatar';
import { ProjectSheet } from './ProjectSheet';
import { SuggestSheet } from './requests/SuggestSheet';

/** First screen after sign-in: the project list (works offline from the last copy). */
export default function Home() {
  const me = useProfile();
  const navigate = useNavigate();
  const sync = useSyncState(me.id);
  const { data: projects, stale, reload } = useProjects(me.id);
  const newRequests = useNewSuggestionCount(me);
  const [q, setQ] = useState('');
  const [favorites, setFavorites] = useState(() => loadFavorites(me.id));
  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState<Project | 'new' | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [suggest, setSuggest] = useState(false);
  const isAdmin = me.role !== 'user';

  const toggleFavorite = (id: string) => {
    const next = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id];
    setFavorites(next);
    saveFavorites(me.id, next);
  };

  const term = q.trim().toLowerCase();
  const all = projects ?? [];
  const matches = (p: Project) => p.name.toLowerCase().includes(term);
  const active = sortProjects(all.filter((p) => !p.archived && matches(p)), favorites);
  const archived = sortProjects(all.filter((p) => p.archived && matches(p)), []);

  const row = (p: Project) => {
    const fav = favorites.includes(p.id);
    return (
      <div className={`row${p.archived ? ' dimmed' : ''}`} key={p.id}>
        <button
          type="button"
          className="row-main rowlink"
          onClick={() => (editing ? setSheet(p) : navigate(`/projects/${p.id}`))}
        >
          <b>{p.name}</b>
          {editing && <small>Tap to edit</small>}
        </button>
        {!p.archived && !editing && (
          <button type="button" className={`star${fav ? ' on' : ''}`} aria-pressed={fav} aria-label={`${fav ? 'Remove' : 'Add'} ${p.name} ${fav ? 'from' : 'to'} favorites`} onClick={() => toggleFavorite(p.id)}>
            {fav ? '★' : '☆'}
          </button>
        )}
        {editing ? <span className="chev" aria-hidden="true">✎</span> : <span className="chev" aria-hidden="true">›</span>}
      </div>
    );
  };

  return (
    <main>
      <header className="topbar">
        <h1>Projects</h1>
        <Link className="chip" to="/profile" aria-label={`Your profile: ${me.full_name}, ${ROLE_LABELS[me.role]}`}>
          <Avatar name={me.full_name} id={me.id} path={me.avatar_path} size={28} />
          <span>
            {me.full_name.split(' ')[0]} <span className="role">· {ROLE_LABELS[me.role]}</span>
          </span>
        </Link>
      </header>
      <nav className="toolbar">
        {isAdmin && <Link className="btn small alt" to="/team">👥 Team</Link>}
        {me.role === 'owner' && (
          <Link className="btn small alt badge-host" to="/requests">
            📥 Requests{newRequests > 0 && <span className="badge" aria-label={`${newRequests} new`}>{newRequests > 99 ? '99+' : newRequests}</span>}
          </Link>
        )}
        <button type="button" className="btn small alt" onClick={() => setSuggest(true)}>💡 Suggest</button>
        {isAdmin && (
          <>
            <button type="button" className="btn small alt" onClick={() => setEditing((v) => !v)} aria-pressed={editing}>
              {editing ? 'Done' : '✎ Edit projects'}
            </button>
            <button type="button" className="btn small" onClick={() => setSheet('new')}>+ New project</button>
          </>
        )}
      </nav>

      <SyncBadge {...sync} />
      {stale && <div className="sync offline">Showing the last saved list. It will refresh when you’re back online.</div>}

      <input className="input search" type="search" placeholder="Search projects" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search projects" />
      <div className="list">
        {editing && <p className="hint">Tap a project to rename, archive{me.role === 'owner' ? ' or delete' : ''} it.</p>}
        {projects === null && <div className="empty">Loading…</div>}
        {projects && !active.length && (
          <div className="empty">
            {all.some((p) => !p.archived) ? 'No projects match your search.' : isAdmin ? 'No projects yet. Tap “+ New project” to make one.' : 'No projects yet.'}
          </div>
        )}
        {active.map(row)}

        {archived.length > 0 && (
          <>
            <button type="button" className="linkbtn archived-toggle" onClick={() => setShowArchived((v) => !v)} aria-expanded={showArchived}>
              {showArchived ? '▾' : '▸'} Archived projects ({archived.length})
            </button>
            {showArchived && archived.map(row)}
          </>
        )}
      </div>

      {sheet && (
        <ProjectSheet
          project={sheet === 'new' ? null : sheet}
          me={me}
          onClose={() => setSheet(null)}
          onDone={(created) => {
            setSheet(null);
            void reload();
            if (created) navigate(`/projects/${created.id}`);
          }}
        />
      )}
      {suggest && <SuggestSheet onClose={() => setSuggest(false)} />}
    </main>
  );
}

function SyncBadge({ online, pending, failed }: { online: boolean; pending: number; failed: number }) {
  if (failed) {
    return (
      <Link className="sync failed" to="/profile/uploads">
        {failed} item{failed === 1 ? '' : 's'} couldn’t upload and need attention. Tap to see.
      </Link>
    );
  }
  if (pending) return <div className="sync pending">{pending} item{pending === 1 ? '' : 's'} waiting to upload{online ? '…' : ' (offline)'}</div>;
  if (!online) return <div className="sync offline">Offline. Reports you save will upload when you’re back in signal.</div>;
  return <div className="sync ok">All changes uploaded</div>;
}
