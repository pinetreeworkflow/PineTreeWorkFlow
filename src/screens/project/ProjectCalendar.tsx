import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useProfile } from '../../auth/AuthProvider';
import { personColor } from '../../lib/colors';
import { addMonths, calendarDays, dayKey, isDayKey, longDate, monthStart, MONTHS, parseDay } from '../../lib/dates';
import { useProjectMonth, type PhotoView, type ReportView } from '../../lib/data/projectMonth';
import { personName, useProjects, useTeam, useWorkTypes } from '../../lib/data/reference';
import { useSyncState } from '../../lib/offline/sync';
import { Avatar } from '../../components/Avatar';
import { MonthPicker } from './MonthPicker';
import { PhotoThumbs } from './PhotoThumbs';
import { ReportSheet } from './ReportSheet';
import { PhotoSheet } from './PhotoSheet';

/** A project's month calendar and the reports for the chosen day (the prototype's main screen). */
export default function ProjectCalendar() {
  const { projectId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const me = useProfile();
  const sync = useSyncState(me.id);
  const { byId } = useTeam(me.id);
  const workTypes = useWorkTypes(me.id);
  const projects = useProjects(me.id);
  const project = projects.data?.find((p) => p.id === projectId);

  const selected = isDayKey(params.get('date')) ? params.get('date')! : dayKey(new Date());
  const [view, setView] = useState(() => monthStart(parseDay(selected)));
  const [picking, setPicking] = useState(false);
  const [filter, setFilter] = useState<Set<string>>(new Set());

  const month = useProjectMonth(projectId, view, me.id);

  const matches = (r: ReportView) => !filter.size || r.work_types.some((t) => filter.has(t));
  const reportsByDay = useMemo(() => {
    const m = new Map<string, ReportView[]>();
    for (const r of month.reports) if (matches(r)) m.set(r.report_date, [...(m.get(r.report_date) ?? []), r]);
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month.reports, filter]);
  const nearMissDays = useMemo(() => new Set(month.nearMisses.map((n) => n.occurred_on)), [month.nearMisses]);
  const typeCounts = useMemo(() => {
    const c = new Map<string, number>();
    for (const r of month.reports) for (const t of r.work_types) c.set(t, (c.get(t) ?? 0) + 1);
    return c;
  }, [month.reports]);

  // Search params drive the selected day and open sheets, so the phone's Back button closes them.
  const setParam = (changes: Record<string, string | null>, push = false) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p);
        for (const [k, v] of Object.entries(changes)) {
          if (v === null) n.delete(k);
          else n.set(k, v);
        }
        return n;
      },
      { replace: !push },
    );
  const selectDay = (d: Date) => {
    setParam({ date: dayKey(d) });
    if (d.getMonth() !== view.getMonth() || d.getFullYear() !== view.getFullYear()) setView(monthStart(d));
    requestAnimationFrame(() => document.getElementById('daylist')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const closeSheet = () => (window.history.state?.idx > 0 ? navigate(-1) : setParam({ report: null, photo: null }));

  const todayKey = dayKey(new Date());
  const dayReports = [...(reportsByDay.get(selected) ?? [])].sort((a, b) => personName(byId, a.user_id).localeCompare(personName(byId, b.user_id)));
  const dayNearMisses = month.nearMisses.filter((n) => n.occurred_on === selected);
  const shownIds = new Set(dayReports.map((r) => r.id));
  const shownPeople = new Set(dayReports.map((r) => r.user_id));
  const dayPhotos = month.photos
    .filter((p) => p.taken_on === selected)
    .filter((p) => !filter.size || (p.report_id ? shownIds.has(p.report_id) : shownPeople.has(p.user_id)))
    .sort((a, b) => a.filename.localeCompare(b.filename, undefined, { numeric: true }));
  const inView = parseDay(selected).getMonth() === view.getMonth() && parseDay(selected).getFullYear() === view.getFullYear();

  const openReport = month.reports.find((r) => r.id === params.get('report'));
  const openPhoto = month.photos.find((p) => p.id === params.get('photo'));

  return (
    <main>
      <div className="projbar">
        <Link to="/" className="linkbtn">‹ Projects</Link>
        <div className="addwrap">
          <button
            type="button"
            className="addbtn"
            aria-label="Add daily report"
            onClick={() => navigate(`/projects/${projectId}/new?date=${selected}`)}
          >
            +
          </button>
          <span>Add daily</span>
        </div>
      </div>

      <div className="calhead">
        <div>
          {project && <div className="projname">{project.name}</div>}
          <button type="button" className="monthbtn" onClick={() => setPicking(true)} aria-label="Pick month and year">
            <h1><span className="accent">{MONTHS[view.getMonth()]}</span> {view.getFullYear()}</h1>
            <span className="accent">▾</span>
          </button>
        </div>
        <div className="calnav">
          <button type="button" aria-label="Previous month" onClick={() => setView((v) => addMonths(v, -1))}>‹</button>
          <button type="button" className="today" onClick={() => selectDay(new Date())}>Today</button>
          <button type="button" aria-label="Next month" onClick={() => setView((v) => addMonths(v, 1))}>›</button>
        </div>
      </div>

      {(month.stale || !sync.online) && (
        <div className="sync offline">Offline: showing what was saved on this device{month.loading ? '' : '. New reports still save.'}</div>
      )}
      {sync.pending > 0 && <div className="sync pending">{sync.pending} item{sync.pending === 1 ? '' : 's'} waiting to upload</div>}
      {sync.failed > 0 && <div className="sync failed">{sync.failed} item{sync.failed === 1 ? '' : 's'} couldn’t upload</div>}

      <div className="dow" aria-hidden="true">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <div key={i}>{d}</div>)}
      </div>
      <div className="grid" role="grid" aria-label={`${MONTHS[view.getMonth()]} ${view.getFullYear()}`}>
        {calendarDays(view).map((d) => {
          const k = dayKey(d);
          const out = d.getMonth() !== view.getMonth();
          const items = out ? [] : reportsByDay.get(k) ?? [];
          const people = [...new Set(items.map((r) => r.user_id))];
          const nm = !out && nearMissDays.has(k);
          const cls = ['cell', out && 'out', k === todayKey && 'today', k === selected && 'sel', nm && 'nm'].filter(Boolean).join(' ');
          const label = `${longDate(k)}${items.length ? `, ${items.length} task${items.length > 1 ? 's' : ''}` : ''}${nm ? ', near miss' : ''}`;
          return (
            <button key={k} type="button" className={cls} onClick={() => selectDay(d)} aria-label={label} aria-pressed={k === selected}>
              <span className="num">{d.getDate()}</span>
              <span className="dots">
                {people.slice(0, 4).map((id) => <i key={id} style={{ background: personColor(id) }} />)}
              </span>
              {items.length > 0 && <span className="cnt">{items.length} {items.length > 1 ? 'tasks' : 'task'}</span>}
            </button>
          );
        })}
      </div>

      <div className="chips" role="group" aria-label="Filter by work type">
        <button type="button" className={`fchip${filter.size ? '' : ' on'}`} onClick={() => setFilter(new Set())}>All</button>
        {workTypes.map((t) => (
          <button
            key={t}
            type="button"
            className={`fchip${filter.has(t) ? ' on' : ''}`}
            aria-pressed={filter.has(t)}
            onClick={() =>
              setFilter((f) => {
                const n = new Set(f);
                if (n.has(t)) n.delete(t);
                else n.add(t);
                return n;
              })
            }
          >
            {t} · {typeCounts.get(t) ?? 0}
          </button>
        ))}
      </div>

      <section className="list" id="daylist" aria-live="polite">
        {!inView ? (
          <div className="empty">Tap a day to see its reports.</div>
        ) : (
          <>
            <h2 className="dayhead">{longDate(selected)}</h2>
            {month.loading && <div className="empty">Loading…</div>}
            {dayNearMisses.map((n) => (
              <div key={n.id} className="row nmrow">
                <div>
                  <b>Near miss: {n.title}</b>
                  <small>{personName(byId, n.user_id)}</small>
                </div>
              </div>
            ))}
            {!month.loading && !dayReports.length && (
              <div className="empty">{filter.size ? 'No entries match this filter on this day.' : 'No tasks reported for this day.'}</div>
            )}
            {dayReports.map((r) => (
              <ReportRow key={r.id} report={r} name={personName(byId, r.user_id)} onOpen={() => setParam({ report: r.id }, true)} />
            ))}
            {dayPhotos.length > 0 && (
              <>
                <h2 className="dayhead">Photos</h2>
                <PhotoThumbs photos={dayPhotos} onPick={(p: PhotoView) => setParam({ photo: p.id }, true)} />
              </>
            )}
          </>
        )}
      </section>

      {picking && (
        <MonthPicker
          value={view}
          onClose={() => setPicking(false)}
          onPick={(d) => {
            setView(d);
            setPicking(false);
          }}
        />
      )}
      {openReport && (
        <ReportSheet
          report={openReport}
          photos={month.photos.filter((p) => p.report_id === openReport.id)}
          me={me}
          byId={byId}
          onClose={closeSheet}
          onPhoto={(p) => setParam({ report: null, photo: p.id })}
        />
      )}
      {openPhoto && <PhotoSheet photo={openPhoto} me={me} byId={byId} onClose={closeSheet} />}
    </main>
  );
}

function ReportRow({ report, name, onOpen }: { report: ReportView; name: string; onOpen: () => void }) {
  const title = report.work_types.length ? report.work_types.join(', ') : report.tasks || 'Entry';
  const snippet = report.work_types.length && report.tasks ? ` · ${report.tasks.slice(0, 60)}` : '';
  return (
    <button type="button" className="row task" onClick={onOpen}>
      <span className="bar" style={{ background: personColor(report.user_id) }} />
      <Avatar name={name} id={report.user_id} />
      <span className="row-main">
        <b>{title}</b>
        <small>{name}{snippet}</small>
      </span>
      {report.pending && <span className="tag pending-tag">Waiting</span>}
    </button>
  );
}
