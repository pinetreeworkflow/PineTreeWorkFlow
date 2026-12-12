import { useAuth } from '../auth/AuthProvider';
import { AuthLayout } from './auth/AuthLayout';

export default function ErrorScreen({ message }: { message: string }) {
  const { reloadProfile, signOut } = useAuth();
  return (
    <AuthLayout title="Can’t load your account" lead={message}>
      <button className="btn" type="button" onClick={reloadProfile}>
        Try again
      </button>
      <button className="btn alt" type="button" onClick={() => void signOut()}>
        Sign out
      </button>
    </AuthLayout>
  );
}
