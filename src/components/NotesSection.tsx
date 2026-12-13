import { useState } from 'react';
import type { Profile } from '../lib/database.types';
import { useNotes } from '../lib/data/queued';
import { personName } from '../lib/data/reference';
import { addNote, deleteNote, type NoteKind } from '../lib/notes';
import { ConfirmButton } from './ConfirmButton';
import { Notice } from './ui';

const when = (t: string) => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/**
 * A list of notes with "+ Add note".
 *  shared   on a report, everyone sees them; authors and admins delete
 *  admin    on a report, only owners/admins see them; authors and owners delete
 *  nearMiss on a near miss, everyone; authors and admins delete
 */
export function NotesSection({ kind, parentId, me, byId, title, subtitle }: {
  kind: NoteKind;
  parentId: string;
  me: Profile;
  byId: Map<string, Profile>;
  title: string;
  subtitle: string;
}) {
  const notes = useNotes(kind, parentId, me.id);
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const canDelete = (authorId: string) =>
    kind === 'admin' ? me.role === 'owner' || authorId === me.id : authorId === me.id || me.role !== 'user';

  async function save() {
    setError('');
    try {
      await addNote(me.id, kind, parentId, text);
      setText('');
      setAdding(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <section className={`notes notes-${kind}`} aria-label={title}>
      <h3 className="sub">{title} ({notes.length})</h3>
      <small className="notes-sub">{subtitle}</small>
      {!notes.length && <p className="hint">No notes yet.</p>}
      {notes.map((n) => (
        <div className="note" key={n.id}>
          <small>
            {personName(byId, n.user_id)} · {when(n.created_at)}
            {n.pending && <span className="tag pending-tag">Waiting</span>}
          </small>
          <div className="note-body">{n.body}</div>
          {canDelete(n.user_id) && (
            <ConfirmButton className="linkbtn small-danger" confirmText="Tap again to delete" onConfirm={() => void deleteNote(me.id, kind, n.id)}>
              Delete note
            </ConfirmButton>
          )}
        </div>
      ))}
      {adding ? (
        <div className="field">
          <textarea className="input" rows={3} autoFocus aria-label={`New ${title.toLowerCase()}`} value={text} onChange={(e) => setText(e.target.value)} />
          <Notice kind="error">{error}</Notice>
          <div className="row-btns">
            <button type="button" className="btn alt" onClick={() => { setAdding(false); setText(''); setError(''); }}>Cancel</button>
            <button type="button" className="btn" disabled={!text.trim()} onClick={() => void save()}>Save note</button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn alt" onClick={() => setAdding(true)}>+ Add note</button>
      )}
    </section>
  );
}
