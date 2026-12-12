import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { Profile } from '../lib/database.types';
import { db } from '../lib/supabase';
import { startAutoSync } from '../lib/offline/sync';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'error'; session: Session; message: string }
  | { status: 'noAccess'; session: Session; reason: 'inactive' | 'noProfile' }
  | { status: 'ready'; session: Session; profile: Profile; offline: boolean };

type AuthContextValue = {
  state: AuthState;
  /** A session exists (even without team access), e.g. to set a new password. */
  session: Session | null;
  /** True right after opening a password-reset link. */
  recovery: boolean;
  clearRecovery: () => void;
  reloadProfile: () => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const PROFILE_CACHE = 'crew.profile';

function cachedProfile(userId: string): Profile | null {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_CACHE) ?? 'null') as Profile | null;
    return p && p.id === userId ? p : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [recovery, setRecovery] = useState(false);
  const [profileState, setProfileState] = useState<AuthState>({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);

  // Session changes. Keep this callback synchronous: awaiting Supabase calls in
  // here can deadlock the auth client, so profile loading happens in an effect.
  useEffect(() => {
    const { data } = db().auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;

  useEffect(() => {
    if (session === undefined) return;
    if (!session) {
      setProfileState({ status: 'signedOut' });
      return;
    }
    let cancelled = false;
    setProfileState((prev) => (prev.status === 'ready' && prev.session.user.id === session.user.id ? prev : { status: 'loading' }));
    (async () => {
      const { data, error } = await db().from('profiles').select('*').eq('id', session.user.id).maybeSingle();
      if (cancelled) return;
      if (error) {
        // Most likely no signal: open with the profile saved last time.
        const cached = cachedProfile(session.user.id);
        if (cached?.active) setProfileState({ status: 'ready', session, profile: cached, offline: true });
        else setProfileState({ status: 'error', session, message: 'Couldn’t reach the server. Check your connection and try again.' });
        return;
      }
      if (!data) return setProfileState({ status: 'noAccess', session, reason: 'noProfile' });
      localStorage.setItem(PROFILE_CACHE, JSON.stringify(data));
      if (!data.active) return setProfileState({ status: 'noAccess', session, reason: 'inactive' });
      setProfileState({ status: 'ready', session, profile: data, offline: false });
    })();
    return () => {
      cancelled = true;
    };
    // Only refetch when the person changes, not on every token refresh.
  }, [userId, session === null, reloadKey]);

  // Upload queued reports and photos in the background while someone with access is signed in.
  const readyUser = profileState.status === 'ready' ? profileState.session.user.id : null;
  useEffect(() => (readyUser ? startAutoSync(db(), readyUser) : undefined), [readyUser]);

  const signOut = useCallback(async () => {
    localStorage.removeItem(PROFILE_CACHE);
    setRecovery(false);
    // "local" signs out this device only, and works without a connection.
    await db().auth.signOut({ scope: 'local' });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      state: profileState,
      session: session ?? null,
      recovery,
      clearRecovery: () => setRecovery(false),
      reloadProfile: () => setReloadKey((k) => k + 1),
      signOut,
    }),
    [profileState, session, recovery, signOut],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** For screens that only render once access is confirmed. */
export function useProfile(): Profile {
  const { state } = useAuth();
  if (state.status !== 'ready') throw new Error('useProfile used before sign-in finished');
  return state.profile;
}
