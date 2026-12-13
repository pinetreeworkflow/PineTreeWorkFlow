import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useProfile } from '../../auth/AuthProvider';
import { useProjectPhotos } from '../../lib/data/projectPhotos';
import { usePhotoUrl } from '../../lib/data/photoUrls';
import { useProjects, useTeam } from '../../lib/data/reference';
import type { PhotoView } from '../../lib/data/projectMonth';
import { MONTHS, addMonths, monthRange, monthStart } from '../../lib/dates';
import { Notice } from '../../components/ui';
import { MonthPicker } from './MonthPicker';
import { PhotoSheet } from './PhotoSheet';

type SortBy = 'name' | 'added';

/** A project's photos for one month as a file list, sortable by name or date added. */
export default function PhotosFolder() {
  const { projectId = '' } = useParams();
  const me = useProfile();
  const [params, setParams] = useSearchParams();
  const m = /^(\d{4})-(\d{2})$/.exec(params.get('month') ?? '');
  const month = m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : monthStart(new Date());
  const range = monthRange(month);
  const project = useProjects(me.id).data?.find((p) => p.id === projectId);
  const { byId } = useTeam(me.id);
  const { photos, loading, stale } = useProjectPhotos(projectId, me.id, range);
  const [sort, setSort] = useState<{ by: SortBy; dir: 1 | -1 }>({ by: 'added', dir: -1 });
  const [picking, setPicking] = useState(false);
  const [open, setOpen] = useState<PhotoView | null>(null);

  const go = (d: Date) => setParams({ month: monthRange(d).key }, { replace: true });
  const sorted = [...photos].sort(
    (a, b) =>
      (sort.by === 'name'
        ? a.filename.localeCompare(b.filename, undefined, { numeric: true })
        : (a.created_at ?? '').localeCompare(b.created_at ?? '')) * sort.dir,
  );
  const col = (label: string, by: SortBy) => (
    <button
      type="button"
      className="colhead"
      aria-sort={sort.by === by ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
      onClick={() => setSort((s) => (s.by === by ? { by, dir: s.dir === 1 ? -1 : 1 } : { by, dir: by === 'name' ? 1 : -1 }))}
    >
      {label}{sort.by === by ? (sort.dir === 1 ? ' ▲' : ' ▼') : ''}
    </button>
  );
  const label = `${MONTHS[month.getMonth()]} ${month.getFullYear()}`;

  return (
    <main className="page">
      <div className="bar">
        <div className="bar-side"><Link to={`/projects/${projectId}`} className="linkbtn">‹ Calendar</Link></div>
        <b className="bar-title">{project?.name ?? 'Project'} Photos</b>
        <div className="bar-side right" />
      </div>
      <div className="folder-nav">
        <button type="button" className="btn small alt" aria-label="Previous month" onClick={() => go(addMonths(month, -1))}>‹</button>
        <button type="button" className="btn small alt" onClick={() => setPicking(true)}>{label} ▾</button>
        <button type="button" className="btn small alt" aria-label="Next month" onClick={() => go(addMonths(month, 1))}>›</button>
      </div>
      {stale && <Notice kind="warn">Offline: showing what was saved on this device.</Notice>}
      <div className="folder-head">{col('Name', 'name')}{col('Date added', 'added')}</div>
      {loading && <div className="empty">Loading…</div>}
      {!loading && !sorted.length && <div className="empty">No photos in {label}.</div>}
      {sorted.map((p) => (
        <FolderRow key={p.id} photo={p} onOpen={() => setOpen(p)} />
      ))}
      {picking && <MonthPicker value={month} onClose={() => setPicking(false)} onPick={(d) => { setPicking(false); go(d); }} />}
      {open && <PhotoSheet photo={open} me={me} byId={byId} onClose={() => setOpen(null)} />}
    </main>
  );
}

function FolderRow({ photo, onOpen }: { photo: PhotoView; onOpen: () => void }) {
  const url = usePhotoUrl(photo);
  const added = photo.created_at
    ? new Date(photo.created_at).toLocaleString(undefined, { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' })
    : '';
  return (
    <button type="button" className="folder-row" onClick={onOpen}>
      <span className="folder-name">
        {url ? <img src={url} alt="" loading="lazy" /> : <span className="ph" />}
        <span>{photo.filename}</span>
      </span>
      <span className="folder-date">{photo.pending ? 'Waiting to upload' : added}</span>
    </button>
  );
}
