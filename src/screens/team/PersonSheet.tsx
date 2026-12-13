import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { ROLE_LABELS } from '../../config';
import type { AppRole, Invitation, Profile } from '../../lib/database.types';
import {
  activityCounts,
  assignableRoles,
  renameMember,
  revokeInvitation,
  setMemberActive,
  setMemberRole,
  updateInvitation,
} from '../../lib/data/team';
import { Sheet, TopBar } from '../../components/Sheet';
import { Avatar } from '../../components/Avatar';
import { ConfirmButton } from '../../components/ConfirmButton';
import { Field, Notice } from '../../components/ui';
import { StatusBadge, entryEmail, entryName, entryRole, type TeamEntry } from './teamEntry';

const fmt = (t: string | null) => (t ? new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '');

/** One person (or invitation): details, and the changes `me` is allowed to make. */
export function PersonSheet({ entry, me, canChange, online, onChanged, onShare, onClose }: {
  entry: TeamEntry;
  me: Profile;
  canChange: boolean;
  online: boolean;
  onChanged: () => void;
  onShare: (inv: Invitation) => void;
  onClose: () => void;
}) {
  const { reloadProfile } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(entryName(entry));
  const [email, setEmail] = useState(entryEmail(entry));
  const [role, setRole] = useState<AppRole>(entryRole(entry));
  const [activity, setActivity] = useState<{ reports: number; photos: number } | null>(null);
  const isMe = entry.kind === 'member' && entry.person.id === me.id;
  const roles = assignableRoles(me);

  useEffect(() => {
    if (entry.kind === 'member') void activityCounts(entry.person.id).then(setActivity);
  }, [entry]);

  async function run(action: () => Promise<void>, after?: () => void) {
    setError('');
    setBusy(true);
    try {
      await action();
      onChanged();
      if (isMe) reloadProfile();
      after?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  const saveEdits = () =>
    run(async () => {
      if (!name.trim()) throw new Error('Enter a name.');
      if (entry.kind === 'invite') {
        await updateInvitation(entry.invitation.id, { full_name: name, email, role });
        return;
      }
      if (name.trim() !== entry.person.full_name) await renameMember(entry.person.id, name);
      if (role !== entry.person.role) await setMemberRole(entry.person.id, role);
    }, () => setEditing(false));

  const status =
    entry.kind === 'invite'
      ? 'Invited: hasn’t created an account yet'
      : entry.person.active
        ? `Active since ${fmt(entry.person.created_at)}`
        : `Removed ${fmt(entry.person.deactivated_at)}`;

  return (
    <Sheet label={`${entryName(entry)} profile`} onClose={onClose} full>
      <TopBar left={<button type="button" className="linkbtn" onClick={onClose}>‹ Team</button>} title={entry.kind === 'invite' ? 'Invitation' : 'Profile'} />
      <div className="profile-head">
        <Avatar name={entryName(entry)} id={entry.kind === 'member' ? entry.person.id : undefined} path={entry.kind === 'member' ? entry.person.avatar_path : null} size={84} />
        <h2>{entryName(entry)}{isMe ? ' (you)' : ''}</h2>
        <StatusBadge entry={entry} />
      </div>

      {editing ? (
        <div>
          <Field label="Name (used on reports and photo file names)" value={name} onChange={(e) => setName(e.target.value)} />
          {entry.kind === 'invite' && <Field label="Email" type="email" inputMode="email" autoCapitalize="off" value={email} onChange={(e) => setEmail(e.target.value)} />}
          {roles.length > 1 && (
            <div className="field">
              <label htmlFor="prole">Role</label>
              <select id="prole" className="input" value={role} onChange={(e) => setRole(e.target.value as AppRole)}>
                {roles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
              {isMe && role !== 'owner' && <p className="hint">You’ll lose account-owner access as soon as you save.</p>}
            </div>
          )}
          <Notice kind="error">{error}</Notice>
          <button type="button" className="btn" disabled={busy} onClick={() => void saveEdits()}>{busy ? 'Saving…' : 'Save'}</button>
          <button type="button" className="btn alt" disabled={busy} onClick={() => { setEditing(false); setError(''); setName(entryName(entry)); setEmail(entryEmail(entry)); setRole(entryRole(entry)); }}>Cancel</button>
        </div>
      ) : (
        <>
          <div className="kv">
            <div><small>Role</small>{ROLE_LABELS[entryRole(entry)]}</div>
            <div><small>Email</small>{entryEmail(entry)}</div>
            <div><small>Status</small>{status}</div>
            {entry.kind === 'invite' && <div><small>Invited</small>{fmt(entry.invitation.created_at)}</div>}
            {entry.kind === 'member' && (
              <div>
                <small>Activity</small>
                {activity ? `${activity.reports} ${activity.reports === 1 ? 'entry' : 'entries'} · ${activity.photos} ${activity.photos === 1 ? 'photo' : 'photos'}` : '—'}
              </div>
            )}
          </div>
          <Notice kind="error">{error}</Notice>

          {!canChange ? (
            <p className="hint center">
              {entry.kind === 'member' && entry.person.role === 'admin' ? 'Only an account owner can change admins.' : 'Only an account owner can change this person.'}
            </p>
          ) : !online ? (
            <p className="hint center">Changes to the team need a connection.</p>
          ) : entry.kind === 'invite' ? (
            <>
              <button type="button" className="btn" onClick={() => onShare(entry.invitation)}>Send invitation message</button>
              <button type="button" className="btn alt" onClick={() => setEditing(true)}>Edit invitation</button>
              <ConfirmButton confirmText="Tap again to cancel the invitation" onConfirm={() => void run(() => revokeInvitation(entry.invitation.id), onClose)}>
                Cancel invitation
              </ConfirmButton>
            </>
          ) : (
            <>
              {entry.person.active && <button type="button" className="btn" onClick={() => setEditing(true)}>{roles.length > 1 ? 'Edit name or role' : 'Edit name'}</button>}
              {!isMe &&
                (entry.person.active ? (
                  <ConfirmButton confirmText={`Tap again to remove ${entry.person.full_name.split(' ')[0]}`} onConfirm={() => void run(() => setMemberActive(entry.person.id, false))}>
                    Remove from team
                  </ConfirmButton>
                ) : (
                  <button type="button" className="btn" disabled={busy} onClick={() => void run(() => setMemberActive(entry.person.id, true))}>
                    Restore to team
                  </button>
                ))}
              {entry.person.active && !isMe && (
                <p className="hint center">Removing someone signs them out of everything at once. Their reports and photos stay.</p>
              )}
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
