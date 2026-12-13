import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, useProfile } from '../../auth/AuthProvider';
import { APP_NAME, ROLE_LABELS } from '../../config';
import { outboxCounts } from '../../lib/offline/outbox';
import { useSyncState } from '../../lib/offline/sync';
import { appUrl } from '../../lib/data/team';
import { changePassword, deleteMyAccount, removeAvatar, setAvatar } from '../../lib/profile';
import { Avatar } from '../../components/Avatar';
import { AvatarCropper } from '../../components/AvatarCropper';
import { Sheet, TopBar } from '../../components/Sheet';
import { Notice, PasswordField, useOnline } from '../../components/ui';

/** Your profile: picture, entries, uploads, password, sign out, delete account. */
export default function ProfileScreen() {
  const me = useProfile();
  const { reloadProfile, signOut } = useAuth();
  const online = useOnline();
  const sync = useSyncState(me.id);
  const pick = useRef<HTMLInputElement>(null);
  const [cropping, setCropping] = useState<Blob | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState<'password' | 'delete' | 'signout' | null>(null);
  const [unsent, setUnsent] = useState(0);

  async function savePicture(jpeg: Blob) {
    setCropping(null);
    setError('');
    setBusy('Saving picture…');
    try {
      await setAvatar(me.id, jpeg, me.avatar_path);
      reloadProfile();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  }

  async function dropPicture() {
    if (!me.avatar_path) return;
    setError('');
    setBusy('Removing picture…');
    try {
      await removeAvatar(me.id, me.avatar_path);
      reloadProfile();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy('');
    }
  }

  async function askSignOut() {
    const { pending, failed } = await outboxCounts(me.id);
    setUnsent(pending + failed);
    if (pending + failed > 0) setSheet('signout');
    else void signOut();
  }

  async function openDelete() {
    const { pending, failed } = await outboxCounts(me.id);
    setUnsent(pending + failed);
    setSheet('delete');
  }

  const waiting = sync.pending + sync.failed;

  return (
    <main className="page">
      <div className="bar">
        <div className="bar-side"><Link to="/" className="linkbtn">‹ Projects</Link></div>
        <b className="bar-title">Profile</b>
        <div className="bar-side right" />
      </div>

      <div className="profile-head">
        <button type="button" className="avatar-edit" onClick={() => pick.current?.click()} aria-label="Change your profile photo" disabled={!online}>
          <Avatar name={me.full_name} id={me.id} path={me.avatar_path} size={110} />
          <span className="pen" aria-hidden="true">✎</span>
        </button>
        <h2>{me.full_name}</h2>
        <div className="hint">{ROLE_LABELS[me.role]} · {me.email}</div>
      </div>
      <input
        ref={pick}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) setCropping(f);
        }}
      />
      {busy && <Notice kind="info">{busy}</Notice>}
      <Notice kind="error">{error}</Notice>
      {!online && <Notice kind="warn">You’re offline. Changing your photo or password needs a connection.</Notice>}

      <button type="button" className="btn" disabled={!online || !!busy} onClick={() => pick.current?.click()}>
        {me.avatar_path ? 'Change photo' : 'Add a photo'}
      </button>
      {me.avatar_path && (
        <button type="button" className="btn alt" disabled={!online || !!busy} onClick={() => void dropPicture()}>Remove photo</button>
      )}
      <Link className="btn alt" to="/profile/entries">My entries</Link>
      <Link className="btn alt" to="/profile/uploads">
        Uploads{waiting ? ` (${waiting} waiting${sync.failed ? `, ${sync.failed} need attention` : ''})` : ' · all sent'}
      </Link>
      <button type="button" className="btn alt" disabled={!online} onClick={() => setSheet('password')}>Change password</button>
      <button type="button" className="btn alt" onClick={() => void askSignOut()}>Sign out</button>

      <p className="hint center">Your name is set by an account owner or admin. Ask them if it needs to change.</p>
      <button type="button" className="linkbtn small-danger delete-account" onClick={() => void openDelete()}>Delete my account…</button>
      {appUrl() && (
        <p className="hint center">
          <a href={`${appUrl()}/privacy.html`} target="_blank" rel="noopener noreferrer">Privacy policy</a>
        </p>
      )}

      {cropping && <AvatarCropper file={cropping} onCancel={() => setCropping(null)} onSave={(b) => void savePicture(b)} />}
      {sheet === 'password' && <PasswordSheet onClose={() => setSheet(null)} />}
      {sheet === 'signout' && (
        <Sheet label="Sign out" onClose={() => setSheet(null)}>
          <h3>Sign out with unsent work?</h3>
          <p>
            {unsent} saved item{unsent === 1 ? ' hasn’t' : 's haven’t'} uploaded yet. They stay on this device and upload the next time you sign in here, but no one else can see them until then.
          </p>
          <button className="btn alt" type="button" onClick={() => setSheet(null)}>Stay signed in</button>
          <button className="btn" type="button" onClick={() => void signOut()}>Sign out anyway</button>
        </Sheet>
      )}
      {sheet === 'delete' && <DeleteAccountSheet unsent={unsent} onClose={() => setSheet(null)} />}
    </main>
  );
}

function PasswordSheet({ onClose }: { onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  async function save() {
    setError('');
    setBusy(true);
    try {
      await changePassword(pw, again);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet label="Change password" onClose={onClose}>
      <TopBar
        left={<button type="button" className="linkbtn" onClick={onClose}>{done ? 'Close' : 'Cancel'}</button>}
        title="Change Password"
        right={!done && <button type="button" className="linkbtn strong" disabled={busy || !pw || !again} onClick={() => void save()}>Save</button>}
      />
      {done ? (
        <Notice kind="ok">Your password was changed. Use it the next time you sign in.</Notice>
      ) : (
        <>
          <PasswordField label="New password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <PasswordField label="New password again" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          <Notice kind="error">{error}</Notice>
        </>
      )}
    </Sheet>
  );
}

function DeleteAccountSheet({ unsent, onClose }: { unsent: number; onClose: () => void }) {
  const me = useProfile();
  const online = useOnline();
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function go() {
    setError('');
    setBusy(true);
    try {
      await deleteMyAccount(me.id, me.avatar_path);
      // Signed out: the app returns to the sign-in screen by itself.
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }
  return (
    <Sheet label="Delete account" onClose={onClose}>
      <TopBar left={<button type="button" className="linkbtn" onClick={onClose}>Cancel</button>} title="Delete Account" />
      <p>This permanently deletes your {APP_NAME} account:</p>
      <ul className="plain">
        <li>Your sign-in, name, email and profile photo are deleted, and you’re signed out.</li>
        <li>Daily reports, photos and notes you filed stay with the company as work records, shown as “Former team member”.</li>
        <li>To use the app again you would need a new invitation.</li>
      </ul>
      {unsent > 0 && (
        <Notice kind="warn">
          {unsent} item{unsent === 1 ? '' : 's'} on this phone {unsent === 1 ? 'hasn’t' : 'haven’t'} uploaded and will be lost. Go back and let {unsent === 1 ? 'it' : 'them'} upload first if you need {unsent === 1 ? 'it' : 'them'}.
        </Notice>
      )}
      <div className="field">
        <label htmlFor="deltype">Type DELETE to confirm</label>
        <input id="deltype" autoCapitalize="characters" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
      </div>
      {!online && <Notice kind="warn">You’re offline. Deleting your account needs a connection.</Notice>}
      <Notice kind="error">{error}</Notice>
      <button type="button" className="btn danger-solid" disabled={busy || !online || typed.trim().toUpperCase() !== 'DELETE'} onClick={() => void go()}>
        {busy ? 'Deleting…' : 'Delete my account'}
      </button>
    </Sheet>
  );
}
