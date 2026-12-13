import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useProfile } from '../../auth/AuthProvider';
import { useProjectPhotos } from '../../lib/data/projectPhotos';
import { usePhotoUrl } from '../../lib/data/photoUrls';
import { personName, useProjects, useTeam } from '../../lib/data/reference';
import type { PhotoView } from '../../lib/data/projectMonth';
import { longDate } from '../../lib/dates';
import { MapView } from '../../components/map/MapView';
import { useOnline } from '../../components/ui';
import { PhotoSheet } from './PhotoSheet';

/** Every located photo in a project on one map (grouped where they overlap). */
export default function ProjectMap() {
  const { projectId = '' } = useParams();
  const me = useProfile();
  const online = useOnline();
  const project = useProjects(me.id).data?.find((p) => p.id === projectId);
  const { byId } = useTeam(me.id);
  const { photos, loading } = useProjectPhotos(projectId, me.id);
  const located = photos.filter((p) => p.lat != null && p.lng != null);
  const [picked, setPicked] = useState<string | null>(null);
  const [open, setOpen] = useState<PhotoView | null>(null);
  const card = located.find((p) => p.id === picked) ?? null;

  return (
    <div className="fullmap" style={{ position: 'fixed' }}>
      <div className="bar">
        <div className="bar-side"><Link to={`/projects/${projectId}`} className="linkbtn">‹ Calendar</Link></div>
        <b className="bar-title">{project?.name ?? 'Project'} Map</b>
        <div className="bar-side right" />
      </div>
      <div className="hint" style={{ padding: '0 16px 8px' }}>
        {loading ? 'Loading photos…' : `${located.length} of ${photos.length} ${photos.length === 1 ? 'photo has' : 'photos have'} a location`}
        {!online && ' · the map needs a connection to show streets'}
      </div>
      <div className="map-area">
        <MapView label={`Map of photos in ${project?.name ?? 'this project'}`} cluster markers={located.map((p) => ({ id: p.id, lat: p.lat!, lng: p.lng! }))} onMarker={setPicked} />
      </div>
      {card && <MapCard photo={card} name={personName(byId, card.user_id)} onView={() => setOpen(card)} />}
      {open && <PhotoSheet photo={open} me={me} byId={byId} onClose={() => setOpen(null)} />}
    </div>
  );
}

function MapCard({ photo, name, onView }: { photo: PhotoView; name: string; onView: () => void }) {
  const url = usePhotoUrl(photo);
  return (
    <div className="map-foot">
      <div className="map-card">
        {url ? <img src={url} alt="" /> : <span className="ph" />}
        <div className="row-main">
          <b>{photo.filename}</b>
          <small>{name} · {longDate(photo.taken_on)}</small>
          {photo.note && <small>{photo.note.slice(0, 80)}</small>}
        </div>
        <button type="button" className="btn small" onClick={onView}>View</button>
      </div>
    </div>
  );
}
