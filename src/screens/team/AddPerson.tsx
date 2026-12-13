import { useState, type FormEvent } from 'react';
import { ROLE_LABELS } from '../../config';
import type { AppRole, Invitation, Profile } from '../../lib/database.types';
import { assignableRoles, invite, inviteMessage } from '../../lib/data/team';
import { Sheet, TopBar } from '../../components/Sheet';
import { Field, Notice } from '../../components/ui';

/** Name, email and role for a new person. Creates an invitation tied to that email. */
export function AddPersonSheet({ me, role, onClose, onAdded }: { me: Profile; role: AppRole; onClose: () => void; onAdded: (inv: Invitation) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [chosen, setChosen] = useState<AppRole>(role);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const roles = assignableRoles(me);

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    setError('');
    setBusy(true);
    try {
      onAdded(await invite({ full_name: name, email, role: chosen }));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <Sheet label="Add a person" onClose={onClose}>
      <TopBar
        left={<button type="button" className="linkbtn" onClick={onClose}>Cancel</button>}
        title="Add a person"
        right={<button type="button" className="linkbtn strong" disabled={busy} onClick={() => void submit()}>Add</button>}
      />
      <form onSubmit={submit} noValidate>
        <Field label="Full name (shown on reports and photo file names)" autoComplete="off" autoCapitalize="words" value={name} onChange={(e) => setName(e.target.value)} />
        <Field label="Email (they’ll sign up with this)" type="email" inputMode="email" autoCapitalize="off" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        {roles.length > 1 && (
          <div className="field">
            <label htmlFor="newrole">Role</label>
            <select id="newrole" className="input" value={chosen} onChange={(e) => setChosen(e.target.value as AppRole)}>
              {roles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
            </select>
          </div>
        )}
        <Notice kind="error">{error}</Notice>
        <button className="btn" type="submit" disabled={busy || !name.trim() || !email.trim()}>
          {busy ? 'Adding…' : `Add ${ROLE_LABELS[chosen]}`}
        </button>
      </form>
    </Sheet>
  );
}

/** After adding someone: the message to send them, with Copy and Share. */
export function InviteReadySheet({ invitation, onClose }: { invitation: Invitation; onClose: () => void }) {
  const text = inviteMessage(invitation);
  const [copied, setCopied] = useState('');
  const canShare = typeof navigator.share === 'function';
  return (
    <Sheet label={`Invitation for ${invitation.full_name}`} onClose={onClose}>
      <TopBar left={<button type="button" className="linkbtn" onClick={onClose}>Done</button>} title={`Invite ${invitation.full_name.split(' ')[0]}`} />
      <p className="lead">
        {invitation.full_name} can now create an account with <b>{invitation.email}</b>. Send them this message yourself, by text or email:
      </p>
      <div className="kv"><div className="msg">{text}</div></div>
      <button
        type="button"
        className="btn"
        onClick={() =>
          void navigator.clipboard.writeText(text).then(
            () => setCopied('Copied ✓'),
            () => setCopied('Couldn’t copy. Select the text above instead.'),
          )
        }
      >
        {copied || 'Copy message'}
      </button>
      {canShare && (
        <button type="button" className="btn alt" onClick={() => void navigator.share({ text }).catch(() => {})}>
          Share…
        </button>
      )}
      <p className="hint">The invitation stays open until they sign up. Only that email address can use it.</p>
    </Sheet>
  );
}
