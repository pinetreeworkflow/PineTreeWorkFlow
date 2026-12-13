import { useNavigate } from 'react-router-dom';
import type { Profile } from '../../lib/database.types';
import { longDate } from '../../lib/dates';
import type { PhotoView, ReportView } from '../../lib/data/projectMonth';
import { personName } from '../../lib/data/reference';
import { deleteReport } from '../../lib/reports';
import { Sheet, TopBar } from '../../components/Sheet';
import { Avatar } from '../../components/Avatar';
import { ConfirmButton } from '../../components/ConfirmButton';
import { PhotoThumbs } from './PhotoThumbs';
import { NotesSection } from '../../components/NotesSection';

/** "Task Details": one report, with Edit and Delete for its author and admins. */
export function ReportSheet({ report, photos, me, byId, onClose, onPhoto }: {
  report: ReportView;
  photos: PhotoView[];
  me: Profile;
  byId: Map<string, Profile>;
  onClose: () => void;
  onPhoto: (p: PhotoView) => void;
}) {
  const navigate = useNavigate();
  const name = personName(byId, report.user_id);
  const canEdit = report.user_id === me.id || me.role !== 'user';
  const editor = report.updated_by && report.updated_by !== report.user_id ? personName(byId, report.updated_by) : null;

  return (
    <Sheet label="Task details" onClose={onClose}>
      <TopBar left={<button type="button" className="linkbtn" onClick={onClose}>Close</button>} title="Task Details" />
      <h2 className="sheet-title">{report.work_types.length ? report.work_types.join(', ') : 'Task'}</h2>
      {report.pending && <div className="sync pending inline">Saved on this device. Waiting to upload.</div>}
      <div className="kv">
        <div>
          <small>Completed by</small>
          <span className="who"><Avatar name={name} id={report.user_id} path={byId.get(report.user_id)?.avatar_path} size={32} />{name}</span>
        </div>
        {report.work_types.length > 0 && <div><small>Work type</small>{report.work_types.join(', ')}</div>}
        {report.tasks && <div><small>Tasks completed</small>{report.tasks}</div>}
        <div><small>Date</small>{longDate(report.report_date)}</div>
        {report.notes && <div><small>Report notes</small>{report.notes}</div>}
        {editor && <div><small>Last edited by</small>{editor}</div>}
      </div>
      {photos.length > 0 && (
        <>
          <h3 className="sub">Photos</h3>
          <PhotoThumbs photos={photos} onPick={onPhoto} />
        </>
      )}
      {canEdit && (
        <button
          type="button"
          className="btn"
          onClick={() => navigate(`/projects/${report.project_id}/reports/${report.id}/edit`, { state: { report } })}
        >
          Edit entry
        </button>
      )}
      <NotesSection kind="shared" parentId={report.id} me={me} byId={byId} title="Notes" subtitle="Everyone on the team can see these notes" />
      {me.role !== 'user' && (
        <NotesSection kind="admin" parentId={report.id} me={me} byId={byId} title="Admin notes" subtitle="Only account owners and admins can see these" />
      )}
      {canEdit && (
        <>
          <ConfirmButton confirmText="Tap again to delete" onConfirm={() => void deleteReport(me.id, report.id).then(onClose)}>
            Delete task
          </ConfirmButton>
        </>
      )}
    </Sheet>
  );
}
