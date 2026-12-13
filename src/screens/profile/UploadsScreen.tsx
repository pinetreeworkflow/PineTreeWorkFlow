import { Link } from 'react-router-dom';
import { useProfile } from '../../auth/AuthProvider';
import { discardItem, flushOutbox, retryFailed, type OutboxItem } from '../../lib/offline/outbox';
import { useOutboxItems } from '../../lib/data/queued';
import { db } from '../../lib/supabase';
import { ConfirmButton } from '../../components/ConfirmButton';
import { Notice, useOnline } from '../../components/ui';

const TABLE_LABEL: Record<string, string> = {
  reports: 'Daily report',
  near_misses: 'Near miss',
  photos: 'Photo',
  report_notes: 'Note',
  admin_notes: 'Admin note',
  near_miss_notes: 'Near-miss note',
  suggestions: 'Suggestion',
};

export function describeItem(item: OutboxItem): string {
  const { op } = item;
  if (op.type === 'photo') return `Photo ${op.row.filename}`;
  const what = TABLE_LABEL[op.table] ?? op.table;
  if (op.type === 'delete') return `Delete ${what.toLowerCase()}`;
  if (op.type === 'update') return `Change to ${what.toLowerCase()}`;
  const row = op.row as Record<string, unknown>;
  const detail = String(row.report_date ?? row.occurred_on ?? row.title ?? row.body ?? '').slice(0, 60);
  return detail ? `${what}: ${detail}` : what;
}

/** Everything saved on this phone that hasn't reached the server yet. */
export default function UploadsScreen() {
  const me = useProfile();
  const online = useOnline();
  const items = useOutboxItems(me.id);
  const failed = items.filter((i) => i.failed);

  return (
    <main className="page">
      <div className="bar">
        <div className="bar-side"><Link to="/profile" className="linkbtn">‹ Profile</Link></div>
        <b className="bar-title">Uploads</b>
        <div className="bar-side right" />
      </div>
      {!items.length && <Notice kind="ok">Everything you saved on this device has uploaded.</Notice>}
      {items.length > 0 && !online && <Notice kind="warn">You’re offline. These upload by themselves when you’re back in signal.</Notice>}
      {items.length > 0 && online && (
        <button type="button" className="btn" onClick={() => void retryFailed(me.id).then(() => flushOutbox(db(), me.id))}>
          Upload now{failed.length ? ' (and retry the ones that failed)' : ''}
        </button>
      )}
      {failed.length > 0 && (
        <p className="hint">
          Items marked “Needs attention” were refused by the server, usually because someone changed or deleted the same thing, or your role changed. Retry once; if it fails again, discard it.
        </p>
      )}
      {items.map((i) => (
        <div className={`card upload${i.failed ? ' failed' : ''}`} key={i.seq}>
          <b>{describeItem(i)}</b>
          <small>Saved {new Date(i.queuedAt).toLocaleString()}{i.attempts ? ` · ${i.attempts} attempt${i.attempts === 1 ? '' : 's'}` : ''}</small>
          {i.failed && <small className="err-text">Needs attention: {i.lastError}</small>}
          {i.failed && i.seq !== undefined && (
            <ConfirmButton className="linkbtn small-danger" confirmText="Tap again to discard it" onConfirm={() => void discardItem(i.seq!)}>
              Discard
            </ConfirmButton>
          )}
        </div>
      ))}
    </main>
  );
}
