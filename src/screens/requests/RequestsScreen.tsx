import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useProfile } from '../../auth/AuthProvider';
import { ROLE_LABELS } from '../../config';
import type { Profile, Suggestion, SuggestionStatus } from '../../lib/database.types';
import { personName, useTeam } from '../../lib/data/reference';
import { SUGGESTION_TABS, deleteSuggestion, setSuggestionStatus, useSuggestions } from '../../lib/data/suggestions';
import { Sheet, TopBar } from '../../components/Sheet';
import { ConfirmButton } from '../../components/ConfirmButton';
import { Notice, useOnline } from '../../components/ui';

const day = (t: string | null) => (t ? new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '');

/** Account owners' inbox of suggestions: New, Saved for later, Completed, Trash. */
export default function RequestsScreen() {
  const me = useProfile();
  const online = useOnline();
  const { data, stale, reload } = useSuggestions(me.id);
  const { byId } = useTeam(me.id);
  const [tab, setTab] = useState<SuggestionStatus>('new');
  const [completing, setCompleting] = useState<Suggestion | null>(null);
  const [error, setError] = useState('');

  const all = data ?? [];
  const list = all
    .filter((s) => s.status === tab)
    .sort((a, b) => (b.status_changed_at ?? b.created_at).localeCompare(a.status_changed_at ?? a.created_at));

  async function move(s: Suggestion, status: SuggestionStatus) {
    setError('');
    try {
      await setSuggestionStatus(s.id, status);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <main className="page">
      <div className="bar">
        <div className="bar-side"><Link to="/" className="linkbtn">‹ Projects</Link></div>
        <b className="bar-title">Requests</b>
        <div className="bar-side right" />
      </div>
      {(stale || !online) && <Notice kind="warn">Showing the last saved copy. Changes need a connection.</Notice>}
      <div className="tabs scroll" role="tablist">
        {SUGGESTION_TABS.map((t) => {
          const n = all.filter((s) => s.status === t.status).length;
          return (
            <button key={t.status} type="button" role="tab" aria-selected={tab === t.status} className={`tab${tab === t.status ? ' on' : ''}`} onClick={() => setTab(t.status)}>
              {t.label}{n ? ` (${n})` : ''}
            </button>
          );
        })}
      </div>
      <Notice kind="error">{error}</Notice>
      <div>
        {data === null && <div className="empty">Loading…</div>}
        {data && !list.length && <div className="empty">{SUGGESTION_TABS.find((t) => t.status === tab)!.empty}</div>}
        {list.map((s) => (
          <article className="card sug" key={s.id}>
            <div className="sug-body">{s.body}</div>
            <small>From {fromLine(byId, s.user_id)} · {day(s.created_at)}</small>
            {s.status === 'saved' && <small>Saved by {personName(byId, s.status_changed_by ?? '')} on {day(s.status_changed_at)}</small>}
            {s.status === 'done' && (
              <>
                <small className="ok-text">Changed by {personName(byId, s.status_changed_by ?? '')} on {day(s.status_changed_at)}</small>
                {s.completion_note && <small className="pre">{s.completion_note}</small>}
              </>
            )}
            {s.status === 'dismissed' && <small className="warn-text">Dismissed by {personName(byId, s.status_changed_by ?? '')} on {day(s.status_changed_at)}</small>}
            <div className="sug-actions">
              {(s.status === 'new' || s.status === 'saved') && (
                <>
                  <button type="button" className="btn small alt" disabled={!online} onClick={() => void move(s, 'dismissed')}>Dismiss</button>
                  {s.status === 'new' && <button type="button" className="btn small alt" disabled={!online} onClick={() => void move(s, 'saved')}>Save for later</button>}
                  <button type="button" className="btn small" disabled={!online} onClick={() => setCompleting(s)}>Mark completed</button>
                </>
              )}
              {s.status === 'dismissed' && (
                <>
                  <button type="button" className="btn small alt" disabled={!online} onClick={() => void move(s, s.previous_status && s.previous_status !== 'dismissed' ? s.previous_status : 'new')}>Undelete</button>
                  <ConfirmButton className="btn small alt danger" confirmText="Tap again" onConfirm={() => void deleteSuggestion(s.id).then(reload, (e: Error) => setError(e.message))}>
                    Delete forever
                  </ConfirmButton>
                </>
              )}
            </div>
          </article>
        ))}
      </div>
      {completing && <CompleteSheet s={completing} byId={byId} onClose={() => setCompleting(null)} onDone={() => { setCompleting(null); void reload(); }} />}
    </main>
  );
}

function fromLine(byId: Map<string, Profile>, id: string): string {
  const p = byId.get(id);
  return p ? `${p.full_name} (${ROLE_LABELS[p.role]})` : personName(byId, id);
}

function CompleteSheet({ s, byId, onClose, onDone }: { s: Suggestion; byId: Map<string, Profile>; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function done() {
    setBusy(true);
    setError('');
    try {
      await setSuggestionStatus(s.id, 'done', note);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }
  return (
    <Sheet label="Mark completed" onClose={onClose}>
      <TopBar left={<button type="button" className="linkbtn" onClick={onClose}>Cancel</button>} title="Mark Completed" />
      <div className="kv">
        <div><small>Suggestion from {personName(byId, s.user_id)}</small><span className="pre">{s.body}</span></div>
      </div>
      <div className="field">
        <label htmlFor="cnote">What was changed? (optional)</label>
        <textarea id="cnote" className="input" rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <Notice kind="error">{error}</Notice>
      <button type="button" className="btn" disabled={busy} onClick={() => void done()}>{busy ? 'Saving…' : 'Mark completed'}</button>
    </Sheet>
  );
}
