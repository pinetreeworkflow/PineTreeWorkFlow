// Where a photo was taken: a small map, a full-screen map, and a picker to set it by hand.
import { useState } from 'react';
import { currentPosition } from '../../lib/images';
import { setPhotoLocation } from '../../lib/reports';
import { Notice, useOnline } from '../ui';
import { MapView } from './MapView';

type Located = { id: string; filename: string; lat: number | null; lng: number | null; location_source: 'photo' | 'device' | 'manual' | null };

const SOURCE = { photo: 'From the photo’s location data', device: 'Where the photo was added', manual: 'Location set by hand' };
const mapsLink = (lat: number, lng: number) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;

/** The location part of the photo viewer. */
export default function PhotoLocation({ photo, editorId, canEdit }: { photo: Located; editorId: string; canEdit: boolean }) {
  // Show a change right away, before it uploads.
  const [loc, setLoc] = useState(() => ({ lat: photo.lat, lng: photo.lng, source: photo.location_source }));
  const [view, setView] = useState<'card' | 'full' | 'pick'>('card');
  const online = useOnline();
  const has = loc.lat != null && loc.lng != null;

  const save = async (lat: number, lng: number) => {
    await setPhotoLocation(editorId, photo.id, lat, lng);
    setLoc({ lat, lng, source: 'manual' });
    setView('card');
  };

  return (
    <>
      <div className="loc-card">
        {has ? (
          <>
            <div className="mini" onClick={() => setView('full')}>
              {online ? (
                <MapView label="Where the photo was taken" interactive={false} center={{ lat: loc.lat!, lng: loc.lng! }} zoom={16} pin={{ lat: loc.lat!, lng: loc.lng! }} onTap={() => setView('full')} />
              ) : (
                <div className="hint center" style={{ padding: 60 }}>Map needs a connection</div>
              )}
            </div>
            <div className="loc-text">
              <b>{loc.lat!.toFixed(5)}, {loc.lng!.toFixed(5)}</b> · tap the map to enlarge
              {loc.source && <div>{SOURCE[loc.source]}</div>}
            </div>
          </>
        ) : (
          <div className="loc-text">
            <small>Location</small>
            <div><b>No location recorded</b></div>
            {canEdit && <button type="button" className="btn small alt" onClick={() => setView('pick')}>Set location</button>}
          </div>
        )}
      </div>

      {view === 'full' && has && (
        <div className="fullmap" role="dialog" aria-modal="true" aria-label="Photo location">
          <div className="bar">
            <div className="bar-side"><button type="button" className="linkbtn" onClick={() => setView('card')}>Close</button></div>
            <b className="bar-title">Photo Location</b>
            <div className="bar-side right" />
          </div>
          <div className="map-area">
            <MapView label="Photo location" center={{ lat: loc.lat!, lng: loc.lng! }} zoom={17} pin={{ lat: loc.lat!, lng: loc.lng! }} />
          </div>
          <div className="map-foot">
            <b>{photo.filename}</b>
            <div className="hint">{loc.lat!.toFixed(5)}, {loc.lng!.toFixed(5)}</div>
            <a className="btn" href={mapsLink(loc.lat!, loc.lng!)} target="_blank" rel="noopener noreferrer">Open in Maps</a>
            {canEdit && <button type="button" className="btn alt" onClick={() => setView('pick')}>Change location</button>}
          </div>
        </div>
      )}

      {view === 'pick' && (
        <LocationPicker start={has ? { lat: loc.lat!, lng: loc.lng! } : null} onCancel={() => setView(has ? 'full' : 'card')} onSave={save} />
      )}
    </>
  );
}

/** Tap the map to drop a pin, then save. */
export function LocationPicker({ start, onCancel, onSave }: {
  start: { lat: number; lng: number } | null;
  onCancel: () => void;
  onSave: (lat: number, lng: number) => Promise<void>;
}) {
  const [pick, setPick] = useState(start);
  const [center, setCenter] = useState(start);
  const [error, setError] = useState('');
  const [locating, setLocating] = useState(false);
  const online = useOnline();

  async function here() {
    setLocating(true);
    setError('');
    const p = await currentPosition();
    setLocating(false);
    if (!p) return setError('Couldn’t get your position. Check that location access is allowed for this app.');
    setPick(p);
    setCenter(p);
  }

  return (
    <div className="fullmap" role="dialog" aria-modal="true" aria-label="Set location">
      <div className="bar">
        <div className="bar-side"><button type="button" className="linkbtn" onClick={onCancel}>Cancel</button></div>
        <b className="bar-title">Set Location</b>
        <div className="bar-side right" />
      </div>
      <div className="map-area">
        <MapView label="Tap to place the pin" center={center} zoom={start ? 17 : undefined} pin={pick} onPick={(lat, lng) => { setPick({ lat, lng }); setError(''); }} />
        <div className="map-note">{pick ? 'Pin placed. Tap elsewhere to move it.' : 'Tap the map to place the pin.'}</div>
      </div>
      <div className="map-foot">
        {!online && <Notice kind="warn">The map needs a connection to show streets. You can still use your current position.</Notice>}
        <Notice kind="error">{error}</Notice>
        {pick && <div className="hint">{pick.lat.toFixed(5)}, {pick.lng.toFixed(5)}</div>}
        <button type="button" className="btn alt" disabled={locating} onClick={() => void here()}>{locating ? 'Finding you…' : '📍 Use my current position'}</button>
        <button
          type="button"
          className="btn"
          disabled={!pick}
          onClick={() => pick && void onSave(pick.lat, pick.lng).catch((e: Error) => setError(e.message))}
        >
          Save location
        </button>
      </div>
    </div>
  );
}
