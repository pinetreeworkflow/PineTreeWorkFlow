import type { Invitation, Profile } from '../../lib/database.types';

export type TeamEntry = { kind: 'member'; person: Profile } | { kind: 'invite'; invitation: Invitation };

export const entryName = (e: TeamEntry) => (e.kind === 'member' ? e.person.full_name : e.invitation.full_name);
export const entryRole = (e: TeamEntry) => (e.kind === 'member' ? e.person.role : e.invitation.role);
export const entryEmail = (e: TeamEntry) => (e.kind === 'member' ? e.person.email : e.invitation.email);
export const entryId = (e: TeamEntry) => (e.kind === 'member' ? e.person.id : e.invitation.id);

export function StatusBadge({ entry }: { entry: TeamEntry }) {
  if (entry.kind === 'invite') return <span className="status pending">◌ Invited</span>;
  if (!entry.person.active) return <span className="status removed">Removed</span>;
  return <span className="status active">● Active</span>;
}

