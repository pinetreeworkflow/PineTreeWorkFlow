import type { PhotoView } from '../../lib/data/projectMonth';
import { usePhotoUrl } from '../../lib/data/photoUrls';

export function PhotoThumbs({ photos, onPick }: { photos: PhotoView[]; onPick: (p: PhotoView) => void }) {
  return (
    <div className="thumbs">
      {photos.map((p) => (
        <Thumb key={p.id} photo={p} onPick={onPick} />
      ))}
    </div>
  );
}

function Thumb({ photo, onPick }: { photo: PhotoView; onPick: (p: PhotoView) => void }) {
  const url = usePhotoUrl(photo);
  return (
    <button type="button" className="thumb" onClick={() => onPick(photo)} aria-label={`Photo ${photo.filename}`}>
      {url ? <img src={url} alt="" loading="lazy" /> : <span className="thumb-ph">📷</span>}
      {photo.pending && <span className="tag pending-tag">Waiting</span>}
    </button>
  );
}
