import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { db } from '../../lib/supabase';
import { useAuth } from '../../auth/AuthProvider';
import { friendlyAuthError } from '../../auth/errors';
import { MIN_PASSWORD_LENGTH } from '../../config';
import { Notice, PasswordField, Splash } from '../../components/ui';
import { AuthLayout } from './AuthLayout';

/** Opened from the password-reset email; the link has already signed the person in. */
export default function ResetPassword() {
  const { state, session, clearRecovery, signOut } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (state.status === 'loading') return <Splash />;
  if (!session) {
    return (
      <AuthLayout title="Link expired" lead="This reset link has expired, was already used, or was opened on a different device than the one that asked for it.">
        <Link className="btn" to="/forgot-password">Send a new link</Link>
        <div className="links">
          <Link to="/sign-in">Back to sign in</Link>
        </div>
      </AuthLayout>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < MIN_PASSWORD_LENGTH) return setError(`Use at least ${MIN_PASSWORD_LENGTH} characters.`);
    if (password !== confirm) return setError('The two passwords don’t match.');
    setBusy(true);
    const { error } = await db().auth.updateUser({ password });
    setBusy(false);
    if (error) return setError(friendlyAuthError(error));
    clearRecovery();
    navigate('/', { replace: true });
  }

  return (
    <AuthLayout
      title="Choose a new password"
      lead={<>For <b>{session.user.email}</b></>}
      footer={
        <button className="linkbtn" type="button" onClick={() => void signOut().then(() => navigate('/sign-in'))}>
          Cancel and sign out
        </button>
      }
    >
      <form onSubmit={submit} noValidate>
        <PasswordField label="New password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} hint={`At least ${MIN_PASSWORD_LENGTH} characters.`} />
        <PasswordField label="Type it again" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <Notice kind="error">{error}</Notice>
        <button className="btn" type="submit" disabled={busy || !password || !confirm}>
          {busy ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    </AuthLayout>
  );
}
