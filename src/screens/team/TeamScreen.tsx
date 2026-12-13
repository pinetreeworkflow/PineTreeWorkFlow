import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useProfile } from '../../auth/AuthProvider';
import { ROLE_LABELS } from '../../config';
import type { AppRole, Invitation } from '../../lib/database.types';
import { canManage, useTeamAdmin } from '../../lib/data/team';
import { Avatar } from '../../components/Avatar';
import { Notice, useOnline } from '../../components/ui';
import { AddPersonSheet, InviteReadySheet } from './AddPerson';
import { StatusBadge, entryEmail, entryId, entryName, entryRole, type TeamEntry } from './teamEntry';

const TABS: Array<[AppRole, string]> = [['owner', 'Account owners'], ['admin', 'Admins'], ['user', 'Users']];
const PLURAL: Record<AppRole, string> = { owner: 'account owners', admin: 'admins', user: 'users' };
import { PersonSheet } from './PersonSheet';

/** Team (owners and admins): everyone by role, invitations, and the changes each role may make. */
export default function TeamScreen() {
  const me = useProfile();
  const online = useOnline();
  const team = useTeamAdmin(me.id);
  const [tab, setTab] = useState<AppRole>('user');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<{ kind: TeamEntry['kind']; id: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [ready, setReady] = useState<Invitation | null>(null);

  const all = useMemo<TeamEntry[]>(
    () => [
      ...(team.data?.people ?? []).map((person) => ({ kind: 'member' as const, person })),
      ...(team.data?.invitations ?? []).map((invitation) => ({ kind: 'invite' as const, invitation })),
    ],
    [team.data],
  );
  const search = q.trim().toLowerCase();
  const shown = all
    .filter((e) => (search ? `${entryName(e)} ${entryEmail(e)}`.toLowerCase().includes(search) : entryRole(e) === tab))
    // Active first, then invited, then removed; alphabetical within each.
    .sort((a, b) => rank(a) - rank(b) || entryName(a).localeCompare(entryName(b)));
  const count = (r: AppRole) => all.filter((e) => entryRole(e) === r && !(e.kind === 'member' && !e.person.active)).length;
  const canAddHere = me.role === 'owner' || (me.role === 'admin' && tab === 'user');
  const selected = open && all.find((e) => e.kind === open.kind && entryId(e) === open.id);

  return (
    <main className="page">
      <div className="bar">
        <div className="bar-side"><Link to="/" className="linkbtn">‹ Projects</Link></div>
        <b className="bar-title">Team</b>
        <div className="bar-side" />
      </div>

      {!online && <Notice kind="warn">You’re offline. You can look through the team, but changes need a connection.</Notice>}
      {team.stale && online && <Notice kind="warn">Couldn’t refresh the team list. Showing the last saved copy.</Notice>}

      <input className="input" type="search" placeholder="Search people" aria-label="Search people" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="tabs" role="tablist" aria-label="Roles">
        {TABS.map(([r, label]) => (
          <button key={r} type="button" role="tab" aria-selected={r === tab && !search} className={`tab${r === tab && !search ? ' on' : ''}`} onClick={() => { setTab(r); setQ(''); }}>
            {label} ({count(r)})
          </button>
        ))}
      </div>

      {team.data === null && !team.stale && <div className="empty">Loading…</div>}
      {team.data && !shown.length && <div className="empty">{search ? `No one matches “${q.trim()}”.` : `No ${PLURAL[tab]} yet.`}</div>}
      {shown.map((e) => (
        <button key={`${e.kind}:${entryId(e)}`} type="button" className={`row task${e.kind === 'member' && !e.person.active ? ' dimmed' : ''}`} onClick={() => setOpen({ kind: e.kind, id: entryId(e) })}>
          <Avatar name={entryName(e)} id={e.kind === 'member' ? e.person.id : undefined} path={e.kind === 'member' ? e.person.avatar_path : null} size={38} />
          <span className="row-main">
            <b>{entryName(e)}{e.kind === 'member' && e.person.id === me.id ? ' (you)' : ''}</b>
            <small>{search ? ROLE_LABELS[entryRole(e)] : entryEmail(e)}</small>
          </span>
          <StatusBadge entry={e} />
          <span className="chev" aria-hidden="true">›</span>
        </button>
      ))}

      {!search &&
        (canAddHere ? (
          <button type="button" className="btn alt" disabled={!online} onClick={() => setAdding(true)}>
            + Add to {TABS.find(([r]) => r === tab)![1]}
          </button>
        ) : (
          <p className="hint center">Only account owners can add {PLURAL[tab]}.</p>
        ))}

      {adding && (
        <AddPersonSheet
          me={me}
          role={tab}
          onClose={() => setAdding(false)}
          onAdded={(inv) => {
            setAdding(false);
            setReady(inv);
            void team.reload();
          }}
        />
      )}
      {ready && <InviteReadySheet invitation={ready} onClose={() => setReady(null)} />}
      {selected && (
        <PersonSheet
          entry={selected}
          me={me}
          canChange={canManage(me, { role: entryRole(selected) })}
          online={online}
          onChanged={() => void team.reload()}
          onShare={(inv) => setReady(inv)}
          onClose={() => setOpen(null)}
        />
      )}
    </main>
  );
}

function rank(e: TeamEntry): number {
  if (e.kind === 'invite') return 1;
  return e.person.active ? 0 : 2;
}
