import { useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useProfile } from '../../auth/AuthProvider';
import { dayKey, isDayKey } from '../../lib/dates';
import { useProjects } from '../../lib/data/reference';
import { createNearMiss } from '../../lib/nearMisses';
import { Notice } from '../../components/ui';
import { TopBar } from '../../components/Sheet';
import { PhotoPicker, usePhotoPicks } from '../../components/PhotoPicker';

/** "Report Near Miss" (/projects/:id/near-misses/new?date=…). */
export default function NearMissForm() {
  const { projectId = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const me = useProfile();
  const project = useProjects(me.id).data?.find((p) => p.id === projectId);
  const [date, setDate] = useState(() => (isDayKey(params.get('date')) ? params.get('date')! : dayKey(new Date())));
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const photos = usePhotoPicks();

  const back = () => navigate(`/projects/${projectId}?date=${date}`, { replace: true });
  const cancel = () => {
    const dirty = title.trim() || details.trim() || photos.picks.length;
    if (!dirty || window.confirm('Discard this near miss report?')) back();
  };

  async function save(e?: FormEvent) {
    e?.preventDefault();
    if (saving) return;
    setError('');
    if (!isDayKey(date)) return setError('Pick a date.');
    if (!title.trim()) return setError('Give it a short title.');
    setSaving(true);
    try {
      const id = await createNearMiss({ userId: me.id, userName: me.full_name, projectId, date, title, details, photos: await photos.collect() });
      navigate(`/projects/${projectId}?date=${date}&nm=${id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t save. Try again.');
      setSaving(false);
    }
  }

  return (
    <main className="page">
      <TopBar
        left={<button type="button" className="linkbtn" onClick={cancel}>Cancel</button>}
        title="Report Near Miss"
        right={<button type="button" className="linkbtn strong" disabled={saving} onClick={() => void save()}>Save</button>}
      />
      {project && <p className="hint">{project.name}</p>}
      <form onSubmit={save} noValidate>
        <div className="field">
          <label htmlFor="nmdate">Date</label>
          <input id="nmdate" type="date" value={date} max={dayKey(new Date(Date.now() + 86400000))} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="nmtitle">Title</label>
          <input id="nmtitle" placeholder="Short title (what happened?)" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="nmdetails">Details</label>
          <textarea id="nmdetails" className="input" rows={6} placeholder="Describe what happened, where, and who was involved" value={details} onChange={(e) => setDetails(e.target.value)} />
        </div>
        <PhotoPicker state={photos} label="Pictures" />
        <p className="hint">Anyone on the team can add more notes and pictures to this near miss afterward.</p>
        <Notice kind="error">{error}</Notice>
        <button className="btn nm" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save near miss'}</button>
      </form>
    </main>
  );
}
