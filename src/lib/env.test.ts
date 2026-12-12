import { describe, expect, it } from 'vitest';
import { envProblems } from './env';

const fakeJwt = (role: string) => `x.${btoa(JSON.stringify({ role })).replace(/=+$/, '')}.y`;
const URL_OK = 'https://abcdefghijkl.supabase.co';

describe('environment check', () => {
  it('accepts a project URL with an anon or publishable key', () => {
    expect(envProblems({ supabaseUrl: URL_OK, supabaseAnonKey: fakeJwt('anon') })).toEqual([]);
    expect(envProblems({ supabaseUrl: URL_OK, supabaseAnonKey: 'sb_publishable_abc123' })).toEqual([]);
    expect(envProblems({ supabaseUrl: 'http://localhost:54321', supabaseAnonKey: 'k' })).toEqual([]);
  });

  it('reports missing values', () => {
    expect(envProblems({ supabaseUrl: '', supabaseAnonKey: '' })).toHaveLength(2);
  });

  it('refuses a secret key, which would give every phone full database access', () => {
    expect(envProblems({ supabaseUrl: URL_OK, supabaseAnonKey: fakeJwt('service_role') })[0]).toMatch(/SECRET/);
    expect(envProblems({ supabaseUrl: URL_OK, supabaseAnonKey: 'sb_secret_abc123' })[0]).toMatch(/SECRET/);
  });

  it('catches a dashboard URL pasted by mistake', () => {
    expect(envProblems({ supabaseUrl: 'https://supabase.com/dashboard/project/abc', supabaseAnonKey: 'k' })).toHaveLength(1);
  });
});
