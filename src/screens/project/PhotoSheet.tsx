import { lazy, Suspense, useState } from 'react';
import type { Profile } from '../../lib/database.types';
import { longDate } from '../../lib/dates';
import type { PhotoView } from '../../lib/data/projectMonth';
import { usePhotoUrl } from '../../lib/data/photoUrls';
import { personName } from '../../lib/data/reference';
import { deletePhoto, updatePhotoNote } from '../../lib/reports';
import { Sheet, TopBar } from '../../components/Sheet';
import { ScreenLoadBoundary } from '../../components/ScreenLoadBoundary';
import { ConfirmButton } from '../../components/ConfirmButton';

// The map library is only downloaded when a photo is opened.
const PhotoLocation = lazy(() => import('../../components/map/PhotoLocation'));

export function PhotoSheet({ photo, me, byId, onClose }: { photo: PhotoView; me: Profile; byId: Map<string, Profile>; onClose: () => void }) {
  const url = usePhotoUrl(photo);
  const canEdit = photo.user_id === me.id || me.role !== 'user';
  const [note, setNote] = useState(photo.note);
  const [editing, setEditing] = useState(false);

  async function share() {
    if (!url) return;
    try {
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], photo.filename, { type: blob.type || 'image/jpeg' });
      if (navigator.canShare?.({ files: [file] })) return void (await navigator.share({ files: [file] }));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = photo.filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } catch {
      /* cancelled or offline */
    }
  }

  return (
    <Sheet label="Photo" onClose={onClose} full>
      <TopBar left={<button type="button" className="linkbtn" onClick={onClose}>Close</button>} title={photo.filename} />
      <div className="photo-big">{url ? <img src={url} alt={photo.filename} /> : <span>Photo not available offline</span>}</div>
      {photo.pending && <div className="sync pending inline">Waiting to upload</div>}
      <div className="kv">
        <div><small>Taken by</small>{personName(byId, photo.user_id || me.id)}</div>
        <div><small>Date</small>{longDate(photo.taken_on)}</div>
        {!editing && photo.note && <div><small>Note</small>{photo.note}</div>}
      </div>
      <ScreenLoadBoundary fallback={<div className="loc-card"><div className="loc-text">The map needs a connection the first time.</div></div>}>
      <Suspense fallback={<div className="loc-card"><div className="loc-text">Loading map…</div></div>}>
        <PhotoLocation key={photo.id} photo={photo} editorId={me.id} canEdit={canEdit && !!photo.id} />
      </Suspense>
      </ScreenLoadBoundary>
      {editing ? (
        <div className="field">
          <label htmlFor="pnote">Photo note</label>
          <textarea id="pnote" className="input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="button" className="btn" onClick={() => void updatePhotoNote(me.id, photo.id, note).then(() => setEditing(false))}>Save note</button>
        </div>
      ) : (
        canEdit && <button type="button" className="btn alt" onClick={() => setEditing(true)}>{photo.note ? 'Edit note' : 'Add note'}</button>
      )}
      <button type="button" className="btn" disabled={!url} onClick={() => void share()}>Save to Camera Roll</button>
      {canEdit && (
        <ConfirmButton confirmText="Tap again to delete" onConfirm={() => void deletePhoto(me.id, photo).then(onClose)}>
          Delete photo
        </ConfirmButton>
      )}
    </Sheet>
  );
}
