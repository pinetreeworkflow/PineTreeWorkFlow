import { Link, useLocation } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';

export default function CheckEmail() {
  const { email, purpose } = (useLocation().state as { email?: string; purpose?: 'confirm' | 'reset' } | null) ?? {};
  const reset = purpose === 'reset';
  return (
    <AuthLayout
      title="Check your email"
      lead={
        <>
          {reset ? 'If an account exists for ' : 'We sent a link to '}
          <b>{email || 'your email address'}</b>
          {reset ? ', we sent it a link to choose a new password.' : '. Tap it to confirm your email, then sign in.'}
        </>
      }
      footer={<Link to="/sign-in" state={{ email }}>Back to sign in</Link>}
    >
      <p className="hint">
        Open the link on this device. It can take a minute to arrive; check your spam or junk folder if you don’t see it.
      </p>
    </AuthLayout>
  );
}
