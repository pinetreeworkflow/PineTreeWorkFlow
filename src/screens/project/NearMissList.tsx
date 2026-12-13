import { Link, useNavigate, useParams } from 'react-router-dom';
import { useProfile } from '../../auth/AuthProvider';
import type { NearMiss } from '../../lib/database.types';
import { parseDay } from '../../lib/dates';
import { applyQueue, useOutboxItems } from '../../lib/data/queued';
import { must, useCached } from '../../lib/data/useCached';
import { personName, useProjects, useTeam } from '../../lib/data/reference';
import { db } from '../../lib/supabase';

/** All near misses on a project, newest first (/projects/:id/near-misses). */
export default function NearMissList() {
  const { projectId = '' } = useParams();
  const navigate = useNavigate();
  const me = useProfile();
  const { byId } = useTeam(me.id);
  const project = useProjects(me.id).data?.find((p) => p.id === projectId);
  const q = useCached<NearMiss[]>(`nm-list:${projectId}`, me.id, async () =>
    must(await db().from('near_misses').select('*').eq('project_id', projectId).order('occurred_on', { ascending: false })),
  );
  const items = useOutboxItems(me.id);
  const list = applyQueue(q.data ?? [], items, 'near_misses', (r) => r.project_id === projectId).sort(
    (a, b) => b.occurred_on.localeCompare(a.occurred_on) || b.created_at.localeCompare(a.created_at),
  );

  return (
    <main className="page">
      <div className="bar">
        <div className="bar-side"><Link to={`/projects/${projectId}`} className="linkbtn">‹ Calendar</Link></div>
        <b className="bar-title">Near Misses</b>
        <div className="bar-side right"><Link to={`/projects/${projectId}/near-misses/new`} className="linkbtn strong">+ New</Link></div>
      </div>
      <p className="hint">{project?.name ? `${project.name} · ` : ''}days with a near miss are yellow on the calendar</p>
      {q.data === null && !q.stale && <div className="empty">Loading…</div>}
      {(q.data || q.stale) && !list.length && <div className="empty">No near misses reported.</div>}
      {list.map((n) => (
        <button
          key={n.id}
          type="button"
          className="row task nmrow"
          onClick={() => navigate(`/projects/${projectId}?date=${n.occurred_on}&nm=${n.id}`)}
        >
          <span className="row-main">
            <b>{n.title}</b>
            <small>
              {parseDay(n.occurred_on).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} · {personName(byId, n.user_id)}
            </small>
          </span>
          {n.pending && <span className="tag pending-tag">Waiting</span>}
          <span className="chev" aria-hidden="true">›</span>
        </button>
      ))}
    </main>
  );
}
