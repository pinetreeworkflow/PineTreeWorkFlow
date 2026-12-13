import { describe, expect, it } from 'vitest';
import type { AppRole, Profile } from '../database.types';
import { assignableRoles, canManage, inviteMessage, teamErrorMessage } from './team';

const as = (role: AppRole) => ({ role }) as Profile;

describe('who can change whom (mirrors the database rules)', () => {
  it('owners manage everyone; admins only Users; Users nobody', () => {
    expect(['owner', 'admin', 'user'].map((r) => canManage(as('owner'), { role: r as AppRole }))).toEqual([true, true, true]);
    expect(['owner', 'admin', 'user'].map((r) => canManage(as('admin'), { role: r as AppRole }))).toEqual([false, false, true]);
    expect(['owner', 'admin', 'user'].map((r) => canManage(as('user'), { role: r as AppRole }))).toEqual([false, false, false]);
  });
  it('roles each can hand out', () => {
    expect(assignableRoles(as('owner'))).toEqual(['user', 'admin', 'owner']);
    expect(assignableRoles(as('admin'))).toEqual(['user']);
    expect(assignableRoles(as('user'))).toEqual([]);
  });
});

describe('invitation message', () => {
  it('names the role and the exact email to sign up with', () => {
    const m = inviteMessage({ full_name: 'Uma Q. User', email: 'uma@example.com', role: 'owner' });
    expect(m).toMatch(/^Hi Uma, /);
    expect(m).toContain('as an Account owner');
    expect(m).toContain('uma@example.com');
    expect(m).toContain('Create your account');
    expect(inviteMessage({ full_name: 'Bo', email: 'b@x.co', role: 'user' })).toContain('as a User');
  });
});

describe('team error messages', () => {
  it('explains the server’s refusals in plain words', () => {
    expect(teamErrorMessage({ message: 'uma@x.com already has an account.' }, 'uma@x.com')).toMatch(/Restore/);
    expect(teamErrorMessage({ message: 'duplicate key value violates unique constraint "invitations_one_pending_per_email"' }, 'a@b.co')).toMatch(/already has an invitation/);
    expect(teamErrorMessage({ message: 'new row violates row-level security policy for table "invitations"' })).toMatch(/permission/);
    expect(teamErrorMessage({ message: 'TypeError: Failed to fetch' })).toMatch(/No connection/);
    expect(teamErrorMessage({ message: 'There must always be at least one account owner.' })).toBe('There must always be at least one account owner.');
  });
});
