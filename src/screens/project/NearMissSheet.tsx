import { useState } from 'react';
import type { NearMiss, Profile } from '../../lib/database.types';
import { longDate } from '../../lib/dates';
import type { PhotoView } from '../../lib/data/projectMonth';
import { useNearMiss } from '../../lib/data/queued';
import { personName } from '../../lib/data/reference';
import { addNearMissPhotos, deleteNearMiss } from '../../lib/nearMisses';
import { Sheet, TopBar } from '../../components/Sheet';
import { Avatar } from '../../components/Avatar';
import { ConfirmButton } from '../../components/ConfirmButton';
import { NotesSection } from '../../components/NotesSection';
import { PhotoPicker, usePhotoPicks } from '../../components/PhotoPicker';
import { Notice } from '../../components/ui';
import { PhotoThumbs } from './PhotoThumbs';

/** A near miss: details, pictures (anyone can add), notes (anyone can add), delete. */
export function NearMissSheet({ id, fallback, me, byId, onClose, onPhoto }: {
  id: string;
  fallback?: NearMiss;
  me: Profile;
  byId: Map<string, Profile>;
  onClose: () => void;
  onPhoto: (p: PhotoView) => void;
}) {
  const { nearMiss, photos, loading } = useNearMiss(id, me.id, fallback);
  const picks = usePhotoPicks();
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  if (!nearMiss) {
    return (
      <Sheet label="Near miss" onClose={onClose}>
        <TopBar left={<button type="button" className="linkbtn" onClick={onClose}>Close</button>} title="Near Miss" />
        <p className="empty">{loading ? 'Loading…' : 'This near miss was deleted.'}</p>
      </Sheet>
    );
  }

  const name = personName(byId, nearMiss.user_id);
  const canDelete = nearMiss.user_id === me.id || me.role !== 'user';

  async function savePictures() {
    setError('');
    try {
      await addNearMissPhotos({ userId: me.id, userName: me.full_name, projectId: nearMiss!.project_id, date: nearMiss!.occurred_on, nearMissId: nearMiss!.id, photos: await picks.collect() });
      picks.clear();
      setAdding(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Sheet label="Near miss" onClose={onClose} full>
      <TopBar left={<button type="button" className="linkbtn" onClick={onClose}>Close</button>} title="Near Miss" />
      <h2 className="sheet-title">{nearMiss.title}</h2>
      {(nearMiss as { pending?: boolean }).pending && <div className="sync pending inline">Saved on this device. Waiting to upload.</div>}
      <div className="kv nmkv">
        <div>
          <small>Reported by</small>
          <span className="who"><Avatar name={name} id={nearMiss.user_id} path={byId.get(nearMiss.user_id)?.avatar_path} size={32} />{name}</span>
        </div>
        <div><small>Date</small>{longDate(nearMiss.occurred_on)}</div>
        {nearMiss.details && <div><small>Details</small>{nearMiss.details}</div>}
      </div>

      <h3 className="sub">Pictures ({photos.length})</h3>
      {photos.length ? <PhotoThumbs photos={photos} onPick={onPhoto} /> : <p className="hint">No pictures yet.</p>}
      {adding ? (
        <>
          <PhotoPicker state={picks} label="Add pictures" />
          <Notice kind="error">{error}</Notice>
          <div className="row-btns">
            <button type="button" className="btn alt" onClick={() => { picks.clear(); setAdding(false); }}>Cancel</button>
            <button type="button" className="btn" disabled={!picks.picks.length} onClick={() => void savePictures()}>Save pictures</button>
          </div>
        </>
      ) : (
        <button type="button" className="btn alt" onClick={() => setAdding(true)}>+ Add pictures</button>
      )}

      <NotesSection kind="nearMiss" parentId={nearMiss.id} me={me} byId={byId} title="Notes" subtitle="Anyone on the team can add notes" />

      {canDelete && (
        <ConfirmButton
          confirmText="Tap again to delete (removes its pictures and notes)"
          onConfirm={() =>
            void deleteNearMiss(
              me.id,
              nearMiss.id,
              photos.filter((p) => p.user_id === me.id || me.role !== 'user'),
            ).then(onClose)
          }
        >
          Delete near miss
        </ConfirmButton>
      )}
    </Sheet>
  );
}
