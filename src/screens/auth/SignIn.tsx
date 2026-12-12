import { useState, type FormEvent } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { db } from '../../lib/supabase';
import { friendlyAuthError } from '../../auth/errors';
import { Field, Notice, PasswordField } from '../../components/ui';
import { AuthLayout } from './AuthLayout';

export default function SignIn() {
  const [params] = useSearchParams();
  const location = useLocation();
  const passed = (location.state as { message?: string; email?: string } | null) ?? {};
  const [email, setEmail] = useState(passed.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(passed.message ?? '');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const { error } = await db().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (error) setError(friendlyAuthError(error));
    // On success the auth listener moves the app to the home screen.
  }

  return (
    <AuthLayout
      title="Sign in"
      footer={
        <>
          <Link to="/forgot-password" state={{ email }}>Forgot password?</Link>
          <Link to="/create-account" state={{ email }}>First time here? Create your account</Link>
        </>
      }
    >
      {params.get('confirmed') && !error && <Notice kind="ok">Your email is confirmed. Sign in to continue.</Notice>}
      {params.get('reset') && !error && <Notice kind="ok">Your password was changed. Sign in with the new one.</Notice>}
      <form onSubmit={submit} noValidate>
        <Field label="Email" type="email" inputMode="email" autoComplete="username" autoCapitalize="off" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <PasswordField label="Password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <Notice kind="error">{error}</Notice>
        <button className="btn" type="submit" disabled={busy || !email.trim() || !password}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthLayout>
  );
}
