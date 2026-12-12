import { useAuth } from '../../auth/AuthProvider';
import { AuthLayout } from './AuthLayout';

/** Signed in, but removed from the team (or the account has no profile). */
export default function NoAccess({ reason }: { reason: 'inactive' | 'noProfile' }) {
  const { session, signOut, reloadProfile } = useAuth();
  return (
    <AuthLayout
      title="No access"
      lead={
        reason === 'inactive'
          ? 'Your account has been removed from the team. If you think this is a mistake, ask an account owner or admin to restore it.'
          : 'This account isn’t set up for the team yet. Ask an account owner or admin to invite your email address.'
      }
      footer={
        <button className="linkbtn" type="button" onClick={reloadProfile}>
          Check again
        </button>
      }
    >
      <p className="hint">Signed in as {session?.user.email}</p>
      <button className="btn alt" type="button" onClick={() => void signOut()}>
        Sign out
      </button>
    </AuthLayout>
  );
}
