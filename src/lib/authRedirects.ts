import { NATIVE_URL_SCHEME } from '../config';
import { isNative } from './platform';

/**
 * Where links in Supabase's emails send people back to. Every URL this returns
 * must be listed in Supabase → Authentication → URL Configuration → Redirect URLs.
 *   web:    https://your-app-domain/sign-in   and   /reset-password
 *   phones: com.pinetreeworkflow.crewreports://sign-in   and   ://reset-password
 */
export function authRedirectUrl(path: 'sign-in' | 'reset-password'): string {
  return isNative ? `${NATIVE_URL_SCHEME}://${path}` : `${window.location.origin}/${path}`;
}
