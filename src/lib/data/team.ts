// Team management: invitations, renaming, roles, removing people.
// These need a connection (they change who can get in), so they call the
// server directly instead of going through the offline queue. Every rule is
// also enforced by the database; the checks here only decide what to show.

import { APP_NAME, ROLE_LABELS } from '../../config';
import type { AppRole, Invitation, Profile } from '../database.types';
import { db } from '../supabase';
import { isNative } from '../platform';
import { must, useCached } from './useCached';

export type TeamData = { people: Profile[]; invitations: Invitation[] };

/** Everyone, including removed people, plus invitations not yet used. */
export function useTeamAdmin(userId: string) {
  return useCached<TeamData>('team-admin', userId, async () => {
    const [people, invitations] = await Promise.all([
      db().from('profiles').select('*').order('full_name'),
      db().from('invitations').select('*').is('accepted_at', null).order('full_name'),
    ]);
    return { people: must(people), invitations: must(invitations) };
  });
}

/** Can `me` change this person or invitation? Owners: anyone. Admins: Users only. */
export function canManage(me: Profile, target: { role: AppRole }): boolean {
  return me.role === 'owner' || (me.role === 'admin' && target.role === 'user');
}

/** Roles `me` may give out. */
export function assignableRoles(me: Profile): AppRole[] {
  return me.role === 'owner' ? ['user', 'admin', 'owner'] : me.role === 'admin' ? ['user'] : [];
}

export function teamErrorMessage(err: { message?: string; code?: string } | null | undefined, email?: string): string {
  const msg = err?.message ?? '';
  if (/failed to fetch|network|load failed/i.test(msg)) return 'No connection. Changes to the team need signal or Wi-Fi.';
  if (/already has an account/i.test(msg)) {
    return `${email ?? 'This email'} already has an account. If they were removed from the team, find them in the list and tap Restore.`;
  }
  if (/invitations_one_pending_per_email|duplicate key/i.test(msg)) return `${email ?? 'This email'} already has an invitation waiting. Find it in the list.`;
  if (/row-level security|permission denied/i.test(msg)) return 'You don’t have permission to make that change.';
  if (/invitations_email_check|check constraint/i.test(msg)) return 'Check the email address.';
  return msg || 'Something went wrong. Try again.';
}

function fail(error: { message?: string; code?: string } | null, email?: string): void {
  if (error) throw new Error(teamErrorMessage(error, email));
}

export async function invite(input: { full_name: string; email: string; role: AppRole }): Promise<Invitation> {
  const email = input.email.trim().toLowerCase();
  const full_name = input.full_name.trim().replace(/\s+/g, ' ');
  if (!full_name) throw new Error('Enter their name.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Enter a valid email address.');
  const { data, error } = await db().from('invitations').insert({ full_name, email, role: input.role }).select().single();
  fail(error, email);
  return data!;
}

export async function updateInvitation(id: string, patch: { full_name: string; email: string; role: AppRole }): Promise<void> {
  const email = patch.email.trim().toLowerCase();
  const { data, error } = await db()
    .from('invitations')
    .update({ full_name: patch.full_name.trim(), email, role: patch.role })
    .eq('id', id)
    .select('id');
  fail(error, email);
  if (!data?.length) throw new Error('This invitation was already used or removed.');
}

export async function revokeInvitation(id: string): Promise<void> {
  const { error } = await db().from('invitations').delete().eq('id', id);
  fail(error);
}

export async function renameMember(target: string, name: string): Promise<void> {
  const { error } = await db().rpc('update_member_name', { target, new_name: name.trim() });
  fail(error);
}

export async function setMemberRole(target: string, role: AppRole): Promise<void> {
  const { error } = await db().rpc('set_member_role', { target, new_role: role });
  fail(error);
}

export async function setMemberActive(target: string, active: boolean): Promise<void> {
  const { error } = await db().rpc('set_member_active', { target, make_active: active });
  fail(error);
}

/** How many reports and photos someone has filed (null if offline). */
export async function activityCounts(userId: string): Promise<{ reports: number; photos: number } | null> {
  const [r, p] = await Promise.all([
    db().from('reports').select('id', { count: 'exact', head: true }).eq('user_id', userId),
    db().from('photos').select('id', { count: 'exact', head: true }).eq('user_id', userId),
  ]);
  if (r.error || p.error) return null;
  return { reports: r.count ?? 0, photos: p.count ?? 0 };
}

/** Where invited people open the app. Set VITE_PUBLIC_APP_URL once the web app is hosted. */
export function appUrl(): string {
  const configured = (import.meta.env.VITE_PUBLIC_APP_URL ?? '').trim().replace(/\/$/, '');
  if (configured) return configured;
  return isNative || typeof window === 'undefined' ? '' : window.location.origin;
}

/** The message an owner or admin sends the new person themselves (text, email, …). */
export function inviteMessage(inv: { full_name: string; email: string; role: AppRole }): string {
  const first = inv.full_name.trim().split(/\s+/)[0];
  const url = appUrl();
  const where = url ? `Open ${url} (or the Crew Reports app)` : 'Open the Crew Reports app';
  return (
    `Hi ${first}, you’ve been added to ${APP_NAME} as ${inv.role === 'user' ? 'a' : 'an'} ${ROLE_LABELS[inv.role]}. ` +
    `${where}, tap “First time here? Create your account”, and sign up with this email address: ${inv.email}`
  );
}
