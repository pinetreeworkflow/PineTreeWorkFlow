import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { db } from '../../lib/supabase';
import { authRedirectUrl } from '../../lib/authRedirects';
import { friendlyAuthError } from '../../auth/errors';
import { Field, Notice } from '../../components/ui';
import { AuthLayout } from './AuthLayout';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const passed = (useLocation().state as { email?: string; message?: string } | null) ?? {};
  const [email, setEmail] = useState(passed.email ?? '');
  const [error, setError] = useState(passed.message ?? '');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    const clean = email.trim().toLowerCase();
    const { error } = await db().auth.resetPasswordForEmail(clean, { redirectTo: authRedirectUrl('reset-password') });
    setBusy(false);
    if (error) return setError(friendlyAuthError(error));
    navigate('/check-email', { state: { email: clean, purpose: 'reset' } });
  }

  return (
    <AuthLayout
      title="Reset your password"
      lead="Enter your email and we’ll send you a link to choose a new password. Open the link on this device."
      footer={<Link to="/sign-in" state={{ email }}>Back to sign in</Link>}
    >
      <form onSubmit={submit} noValidate>
        <Field label="Email" type="email" inputMode="email" autoComplete="username" autoCapitalize="off" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Notice kind="error">{error}</Notice>
        <button className="btn" type="submit" disabled={busy || !email.trim()}>
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
    </AuthLayout>
  );
}
