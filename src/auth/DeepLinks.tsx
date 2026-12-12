import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { App as CapApp } from '@capacitor/app';
import { isNative } from '../lib/platform';
import { db } from '../lib/supabase';
import { friendlyAuthError } from './errors';
import { useAuth } from './AuthProvider';

/**
 * Phone apps: email links (confirm sign-up, reset password) open the app as
 * com.pinetreeworkflow.crewreports://sign-in?code=… or ://reset-password?code=….
 * Here the code is traded for a session and the right screen is opened.
 * In browsers supabase-js does this by itself (detectSessionInUrl).
 */
export function DeepLinkHandler() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!isNative) return;
    const sub = CapApp.addListener('appUrlOpen', async ({ url }) => {
      let u: URL;
      try {
        u = new URL(url);
      } catch {
        return;
      }
      const target = (u.host || u.pathname.replace(/^\/+/, '')).split('/')[0];
      const code = u.searchParams.get('code');
      const linkError = u.searchParams.get('error_description') ?? new URLSearchParams(u.hash.slice(1)).get('error_description');
      if (linkError) {
        navigate(target === 'reset-password' ? '/forgot-password' : '/sign-in', { state: { message: linkError } });
        return;
      }
      if (code) {
        const { error } = await db().auth.exchangeCodeForSession(code);
        if (error) {
          navigate(target === 'reset-password' ? '/forgot-password' : '/sign-in?confirmed=1', {
            state: { message: friendlyAuthError(error) },
          });
          return;
        }
      }
      navigate(target === 'reset-password' ? '/reset-password' : '/');
    });
    return () => {
      void sub.then((s) => s.remove());
    };
  }, [navigate]);
  return null;
}

/** After a password-reset link signs someone in, take them straight to "Choose a new password". */
export function RecoveryRedirect() {
  const { recovery } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    if (recovery && pathname !== '/reset-password') navigate('/reset-password', { replace: true });
  }, [recovery, pathname, navigate]);
  return null;
}

/** Android's Back button: go back a screen (closing any open sheet), or leave the app from the home screen. */
export function AndroidBackButton() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!isNative) return;
    const sub = CapApp.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack) navigate(-1);
      else void CapApp.exitApp();
    });
    return () => {
      void sub.then((s) => s.remove());
    };
  }, [navigate]);
  return null;
}
