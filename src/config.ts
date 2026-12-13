// App-wide constants. The app id and names come from app.config.json.
import app from '../app.config.json';

/** Shown in the app and in emails' link text. */
export const APP_NAME = app.fullName;

/**
 * The URL scheme the phone apps open for sign-up confirmation and password
 * reset links, e.g. com.pinetreeworkflow.crewreports://reset-password.
 * It is the app id from app.config.json; both "<scheme>://sign-in" and
 * "<scheme>://reset-password" must be listed under Supabase → Authentication →
 * URL Configuration → Redirect URLs.
 */
export const NATIVE_URL_SCHEME = app.appId;

/** Supabase's default minimum is 6; set it to this in Authentication → Providers → Email too. */
export const MIN_PASSWORD_LENGTH = 8;

export const ROLE_LABELS = { owner: 'Account owner', admin: 'Admin', user: 'User' } as const;
