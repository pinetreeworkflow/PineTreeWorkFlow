import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { env, envProblems } from './env';
import { authStorage } from './authStorage';
import { isNative } from './platform';

export type Client = SupabaseClient<Database>;

/** null when .env.local isn't filled in yet; the app then shows setup instructions. */
export const supabase: Client | null =
  envProblems().length === 0
    ? createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
        auth: {
          storage: authStorage,
          persistSession: true,
          autoRefreshToken: true,
          // PKCE: email links come back as ?code=…, which works with app routes and deep links.
          flowType: 'pkce',
          // In the phone apps, links arrive as deep links (src/lib/deepLinks.ts) instead.
          detectSessionInUrl: !isNative,
        },
      })
    : null;

/** For code that only runs after the setup check in App.tsx. */
export function db(): Client {
  if (!supabase) throw new Error('Supabase is not configured. Fill in .env.local (see .env.example).');
  return supabase;
}
