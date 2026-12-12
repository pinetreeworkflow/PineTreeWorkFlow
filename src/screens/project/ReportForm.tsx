import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useProfile } from '../../auth/AuthProvider';
import type { Report } from '../../lib/database.types';
import { dayKey, isDayKey } from '../../lib/dates';
import { personName, useProjects, useTeam, useWorkTypes } from '../../lib/data/reference';
import { queuePhotos, saveDailyReport, updateReport, type ReportEntry } from '../../lib/reports';
import { db } from '../../lib/supabase';
import { Notice, Splash } from '../../components/ui';
import { TopBar } from '../../components/Sheet';
import { WorkTypeField } from '../../components/WorkTypePicker';
import { PhotoPicker, usePhotoPicks } from '../../components/PhotoPicker';

const blankEntry = (): ReportEntry => ({ workTypes: [], tasks: '', notes: '' });

/** "Daily Report": new (/projects/:id/new?date=…) or edit (/projects/:id/reports/:reportId/edit). */
export default function ReportForm() {
  const { projectId = '', reportId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const passed = (useLocation().state as { report?: Report } | null)?.report;
  const me = useProfile();
  const workTypes = useWorkTypes(me.id);
  const { byId } = useTeam(me.id);
  const project = useProjects(me.id).data?.find((p) => p.id === projectId);
  const editing = !!reportId;

  const [existing, setExisting] = useState<Report | null>(passed?.id === reportId ? passed! : null);
  const [loadError, setLoadError] = useState('');
  const [date, setDate] = useState(() => (isDayKey(params.get('date')) ? params.get('date')! : dayKey(new Date())));
  const [entries, setEntries] = useState<ReportEntry[]>([blankEntry()]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const photos = usePhotoPicks();

  // Editing: use the report passed from the calendar, or fetch it (e.g. after a page reload).
  useEffect(() => {
    if (!editing || existing) return;
    void db()
      .from('reports')
      .select('*')
      .eq('id', reportId!)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) setLoadError('Couldn’t load this report. Check your connection and try again.');
        else if (!data) setLoadError('This report no longer exists.');
        else setExisting(data);
      });
  }, [editing, existing, reportId]);

  useEffect(() => {
    if (!existing) return;
    setDate(existing.report_date);
    setEntries([{ workTypes: existing.work_types, tasks: existing.tasks, notes: existing.notes }]);
  }, [existing]);

  const back = () => navigate(`/projects/${projectId}?date=${date}`, { replace: true });
  const dirty = editing
    ? !!existing && (entries[0].tasks !== existing.tasks || entries[0].notes !== existing.notes || entries[0].workTypes.join() !== existing.work_types.join() || date !== existing.report_date || photos.picks.length > 0)
    : entries.some((e) => e.tasks.trim() || e.notes.trim() || e.workTypes.length) || photos.picks.length > 0;
  const cancel = () => {
    if (!dirty || window.confirm('Discard this report? What you entered will be lost.')) back();
  };

  if (editing && !existing) {
    return loadError ? (
      <main className="page">
        <TopBar left={<button type="button" className="linkbtn" onClick={back}>‹ Back</button>} title="Edit Entry" />
        <Notice kind="error">{loadError}</Notice>
      </main>
    ) : (
      <Splash />
    );
  }

  const author = existing ? personName(byId, existing.user_id) : me.full_name;
  const canEdit = !existing || existing.user_id === me.id || me.role !== 'user';

  async function save(e?: FormEvent) {
    e?.preventDefault();
    if (saving) return;
    setError('');
    if (!isDayKey(date)) return setError('Pick a date.');
    const filled = entries.filter((x) => x.workTypes.length || x.tasks.trim());
    if (editing && !filled.length) return setError('Add a work type or a task.');
    if (!editing && !filled.length && !photos.picks.length) return setError('Add a task or a photo.');
    setSaving(true);
    try {
      const pics = await photos.collect();
      if (editing && existing) {
        const x = entries[0];
        await updateReport(me.id, existing.id, { work_types: x.workTypes, tasks: x.tasks, notes: x.notes, report_date: date });
        if (pics.length) await queuePhotos({ userId: me.id, nameForFiles: author, projectId, date, reportId: existing.id, photos: pics });
      } else {
        await saveDailyReport({ userId: me.id, userName: me.full_name, projectId, date, entries: filled, photos: pics });
      }
      back();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t save. Try again.');
      setSaving(false);
    }
  }

  const setEntry = (i: number, patch: Partial<ReportEntry>) => setEntries((es) => es.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <main className="page">
      <TopBar
        left={<button type="button" className="linkbtn" onClick={cancel}>Cancel</button>}
        title={editing ? 'Edit Entry' : 'Daily Report'}
        right={canEdit && <button type="button" className="linkbtn strong" disabled={saving} onClick={() => void save()}>Save</button>}
      />
      {!canEdit ? (
        <Notice kind="error">Only the person who filed this report, or an admin, can change it.</Notice>
      ) : (
        <form onSubmit={save} noValidate>
          <div className="kv">
            <div>
              <small>{editing ? 'Entry by' : 'Name'}</small>
              {author}
            </div>
            {project && (
              <div>
                <small>Project</small>
                {project.name}
              </div>
            )}
          </div>

          <div className="field">
            <label htmlFor="rdate">Date</label>
            <input id="rdate" type="date" value={date} max={dayKey(new Date(Date.now() + 86400000))} onChange={(e) => setDate(e.target.value)} />
          </div>

          {entries.map((x, i) => (
            <fieldset className="tcard" key={i}>
              {entries.length > 1 && (
                <legend className="tcard-head">
                  <span>Entry {i + 1}</span>
                  <button type="button" className="linkbtn" onClick={() => setEntries((es) => es.filter((_, j) => j !== i))}>Remove</button>
                </legend>
              )}
              <div className="field">
                <label>Work type</label>
                <WorkTypeField value={x.workTypes} options={workTypes} onChange={(v) => setEntry(i, { workTypes: v })} />
              </div>
              <div className="field">
                <label htmlFor={`tasks${i}`}>Tasks completed</label>
                <textarea id={`tasks${i}`} className="input" rows={4} placeholder="What did you get done today?" value={x.tasks} onChange={(e) => setEntry(i, { tasks: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor={`notes${i}`}>Notes</label>
                <textarea id={`notes${i}`} className="input" rows={2} placeholder="Weather, equipment, issues… (optional)" value={x.notes} onChange={(e) => setEntry(i, { notes: e.target.value })} />
              </div>
            </fieldset>
          ))}
          {!editing && (
            <button type="button" className="btn alt" onClick={() => setEntries((es) => [...es, blankEntry()])}>
              + Add another entry
            </button>
          )}

          <PhotoPicker state={photos} />

          <Notice kind="error">{error}</Notice>
          <button className="btn" type="submit" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Save Daily Report'}
          </button>
          <p className="hint center">Saves on this phone right away and uploads when there’s signal.</p>
        </form>
      )}
    </main>
  );
}
