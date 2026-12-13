import { Link, useSearchParams } from 'react-router-dom';
import { useProfile } from '../../auth/AuthProvider';
import type { Report } from '../../lib/database.types';
import { useProjects } from '../../lib/data/reference';
import { must, useCached } from '../../lib/data/useCached';
import { longDate } from '../../lib/dates';
import { db } from '../../lib/supabase';
import { Notice } from '../../components/ui';

type Mine = { reports: Array<Pick<Report, 'id' | 'project_id' | 'report_date' | 'work_types' | 'tasks'>>; photoCounts: Record<string, number> };

/** Your own daily reports, grouped by project (as "My entries" in the prototype). */
export default function MyEntries() {
  const me = useProfile();
  const [params, setParams] = useSearchParams();
  const projectId = params.get('project');
  const projects = useProjects(me.id).data ?? [];
  const nameOf = (id: string) => projects.find((p) => p.id === id)?.name ?? 'Unknown project';

  const q = useCached<Mine>('my-entries', me.id, async () => {
    const [reports, photos] = await Promise.all([
      db().from('reports').select('id, project_id, report_date, work_types, tasks').eq('user_id', me.id).order('report_date', { ascending: false }),
      db().from('photos').select('project_id').eq('user_id', me.id),
    ]);
    const photoCounts: Record<string, number> = {};
    for (const p of must(photos)) photoCounts[p.project_id] = (photoCounts[p.project_id] ?? 0) + 1;
    return { reports: must(reports), photoCounts };
  });
  const reports = q.data?.reports ?? [];

  const jobs = [...new Set(reports.map((r) => r.project_id))].map((id) => {
    const rs = reports.filter((r) => r.project_id === id);
    return { id, n: rs.length, photos: q.data?.photoCounts[id] ?? 0, last: rs[0]?.report_date ?? '' };
  });

  const list = projectId ? reports.filter((r) => r.project_id === projectId) : [];

  return (
    <main className="page">
      <div className="bar">
        <div className="bar-side">
          {projectId ? (
            <button type="button" className="linkbtn" onClick={() => setParams({}, { replace: true })}>‹ My entries</button>
          ) : (
            <Link to="/profile" className="linkbtn">‹ Profile</Link>
          )}
        </div>
        <b className="bar-title">{projectId ? nameOf(projectId) : 'My Entries'}</b>
        <div className="bar-side right" />
      </div>
      {q.stale && <Notice kind="warn">Showing the last saved copy.</Notice>}
      {q.data === null && <div className="empty">Loading…</div>}

      {!projectId && (
        <>
          <h3 className="sub">Jobs</h3>
          {q.data && !jobs.length && <div className="empty">You haven’t added any entries yet.</div>}
          {jobs.map((j) => (
            <button type="button" className="row task" key={j.id} onClick={() => setParams({ project: j.id })}>
              <span className="row-main">
                <b>{nameOf(j.id)}</b>
                <small>
                  {j.n} {j.n === 1 ? 'entry' : 'entries'} · {j.photos} {j.photos === 1 ? 'photo' : 'photos'} · last {j.last && longDate(j.last)}
                </small>
              </span>
              <span className="chev" aria-hidden="true">›</span>
            </button>
          ))}
        </>
      )}

      {projectId &&
        list.map((r) => (
          <Link className="row task" key={r.id} to={`/projects/${r.project_id}?date=${r.report_date}&report=${r.id}`}>
            <span className="row-main">
              <b>{longDate(r.report_date)}</b>
              <small>{[r.work_types.join(', '), r.tasks].filter(Boolean).join(' · ') || 'Entry'}</small>
            </span>
            <span className="chev" aria-hidden="true">›</span>
          </Link>
        ))}
    </main>
  );
}
