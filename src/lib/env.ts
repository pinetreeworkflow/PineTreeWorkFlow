// Reads the Supabase settings from .env.local (see .env.example) and checks them.

export const env = {
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL ?? '').trim(),
  supabaseAnonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim(),
};

/** Decodes the payload of a legacy JWT-style Supabase key, if it is one. */
function jwtRole(key: string): string | null {
  const parts = key.split('.');
  if (parts.length !== 3) return null;
  try {
    const json = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
    return (JSON.parse(json) as { role?: string }).role ?? null;
  } catch {
    return null;
  }
}

/** Problems that stop the app from starting; empty when the settings look right. */
export function envProblems(e = env): string[] {
  const problems: string[] = [];
  if (!e.supabaseUrl) {
    problems.push('VITE_SUPABASE_URL is empty.');
  } else if (!/^https:\/\/[^/]+$/.test(e.supabaseUrl.replace(/\/$/, '')) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(e.supabaseUrl)) {
    problems.push('VITE_SUPABASE_URL should look like https://abcdefghijkl.supabase.co');
  }
  if (!e.supabaseAnonKey) {
    problems.push('VITE_SUPABASE_ANON_KEY is empty.');
  } else if (e.supabaseAnonKey.startsWith('sb_secret_') || jwtRole(e.supabaseAnonKey) === 'service_role') {
    problems.push(
      'VITE_SUPABASE_ANON_KEY holds a SECRET (service_role) key. Replace it with the anon / publishable key, ' +
        'and since it may have been exposed, rotate the secret key in the Supabase dashboard.',
    );
  }
  return problems;
}
