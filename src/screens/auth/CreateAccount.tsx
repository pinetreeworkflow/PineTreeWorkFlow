import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { db } from '../../lib/supabase';
import { authRedirectUrl } from '../../lib/authRedirects';
import { friendlyAuthError } from '../../auth/errors';
import { MIN_PASSWORD_LENGTH } from '../../config';
import { Field, Notice, PasswordField } from '../../components/ui';
import { AuthLayout } from './AuthLayout';

/** For people an owner or admin has invited. The server rejects any other email. */
export default function CreateAccount() {
  const navigate = useNavigate();
  const passed = (useLocation().state as { email?: string } | null) ?? {};
  const [email, setEmail] = useState(passed.email ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const tooShort = password.length > 0 && password.length < MIN_PASSWORD_LENGTH;
  const mismatch = confirm.length > 0 && confirm !== password;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (password.length < MIN_PASSWORD_LENGTH) return setError(`Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`);
    if (password !== confirm) return setError('The two passwords don’t match.');
    setBusy(true);
    const clean = email.trim().toLowerCase();
    const { data, error } = await db().auth.signUp({
      email: clean,
      password,
      options: { emailRedirectTo: `${authRedirectUrl('sign-in')}?confirmed=1` },
    });
    setBusy(false);
    if (error) return setError(friendlyAuthError(error));
    // With email confirmation on, Supabase hides whether an address is taken by
    // returning a user with no identities.
    if (data.user && data.user.identities?.length === 0) {
      return setError('An account with this email already exists. Sign in, or use “Forgot password?”.');
    }
    if (!data.session) navigate('/check-email', { state: { email: clean, purpose: 'confirm' } });
    // With a session (email confirmation off) the auth listener opens the app.
  }

  return (
    <AuthLayout
      title="Create your account"
      lead="Use the email address your account owner or admin invited. Your name and role come from the invitation."
      footer={<Link to="/sign-in" state={{ email }}>Already have an account? Sign in</Link>}
    >
      <form onSubmit={submit} noValidate>
        <Field label="Email" type="email" inputMode="email" autoComplete="username" autoCapitalize="off" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField
          label="Choose a password"
          autoComplete="new-password"
          required
          value={password}
          aria-invalid={tooShort || undefined}
          onChange={(e) => setPassword(e.target.value)}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
        />
        <PasswordField label="Type it again" autoComplete="new-password" required value={confirm} aria-invalid={mismatch || undefined} onChange={(e) => setConfirm(e.target.value)} />
        <Notice kind="error">{error}</Notice>
        <button className="btn" type="submit" disabled={busy || !email.trim() || !password || !confirm}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
