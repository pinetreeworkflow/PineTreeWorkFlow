// Turns Supabase Auth errors into messages a crew member can act on.

type AuthErrorLike = { message?: string; code?: string; status?: number; name?: string } | null | undefined;

export function friendlyAuthError(err: AuthErrorLike): string {
  if (!err) return 'Something went wrong. Please try again.';
  const code = err.code ?? '';
  const msg = err.message ?? '';

  if (err.name === 'AuthRetryableFetchError' || /failed to fetch|network|load failed/i.test(msg) || err.status === 0) {
    return 'No connection. Check your signal or Wi-Fi and try again.';
  }
  // Our sign-up trigger rejects emails without an invitation; Auth reports it as a database error.
  if (code === 'unexpected_failure' || /not_invited|database error saving new user/i.test(msg)) {
    return 'This email address hasn’t been invited yet. Ask an admin to add you on the Team screen, then try again with the same email.';
  }
  switch (code) {
    case 'invalid_credentials':
      return 'Wrong email or password.';
    case 'email_not_confirmed':
      return 'Please confirm your email first. Check your inbox (and spam folder) for the link we sent.';
    case 'user_already_exists':
    case 'email_exists':
      return 'An account with this email already exists. Sign in, or use “Forgot password?”.';
    case 'weak_password':
      return msg || 'Choose a stronger password.';
    case 'same_password':
      return 'Your new password must be different from the old one.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Wait a minute, then try again.';
    case 'user_banned':
      return 'This account has been blocked. Contact an account owner.';
    case 'otp_expired':
    case 'flow_state_expired':
    case 'flow_state_not_found':
    case 'bad_code_verifier':
      return 'This link has expired or was opened on a different device. Request a new one.';
  }
  if (/invalid login credentials/i.test(msg)) return 'Wrong email or password.';
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email first. Check your inbox for the link we sent.';
  if (/rate limit/i.test(msg) || err.status === 429) return 'Too many attempts. Wait a minute, then try again.';
  return msg || 'Something went wrong. Please try again.';
}
