import { useCallback, useEffect, useRef, useState } from 'react';
import { currentPosition, readExifGps, shrinkImage } from '../lib/images';
import type { PhotoToSave } from '../lib/reports';

type Prepared = { file: Blob; location: PhotoToSave['location'] };
type Pick = { key: string; preview: string; note: string; status: string; prepared: Promise<Prepared> };

const LOC_TEXT = {
  photo: 'Location found in the photo',
  device: 'Location: where you are now',
  none: 'No location available. Allow location access, or set it later.',
};

/** Photos chosen for a report, each resized and located in the background. */
export function usePhotoPicks() {
  const [picks, setPicks] = useState<Pick[]>([]);
  const ref = useRef(picks);
  ref.current = picks;

  useEffect(() => () => ref.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  const setStatus = (key: string, status: string) => setPicks((ps) => ps.map((p) => (p.key === key ? { ...p, status } : p)));

  const add = useCallback((files: FileList | File[]) => {
    const fresh = [...files].map((f): Pick => {
      const key = crypto.randomUUID();
      const prepared = (async (): Promise<Prepared> => {
        // Read GPS from the original: resizing removes it.
        const gps = await readExifGps(f);
        const location = gps
          ? { ...gps, source: 'photo' as const }
          : await currentPosition().then((d) => (d ? { ...d, source: 'device' as const } : null));
        setStatus(key, location ? LOC_TEXT[location.source as 'photo' | 'device'] : LOC_TEXT.none);
        let file: Blob = f;
        try {
          file = await shrinkImage(f);
        } catch {
          /* unusual format: upload as-is */
        }
        return { file, location };
      })();
      return { key, preview: URL.createObjectURL(f), note: '', status: 'Finding location…', prepared };
    });
    setPicks((ps) => [...ps, ...fresh]);
  }, []);

  const remove = useCallback((key: string) => {
    setPicks((ps) => {
      const gone = ps.find((p) => p.key === key);
      if (gone) URL.revokeObjectURL(gone.preview);
      return ps.filter((p) => p.key !== key);
    });
  }, []);

  const setNote = useCallback((key: string, note: string) => setPicks((ps) => ps.map((p) => (p.key === key ? { ...p, note } : p))), []);

  /** Wait for resizing/locating to finish and return what to save. */
  const collect = useCallback(async (): Promise<PhotoToSave[]> => {
    const ps = ref.current;
    const ready = await Promise.all(ps.map((p) => p.prepared));
    return ps.map((p, i) => ({ file: ready[i].file, location: ready[i].location, note: p.note }));
  }, []);

  const clear = useCallback(() => {
    ref.current.forEach((p) => URL.revokeObjectURL(p.preview));
    setPicks([]);
  }, []);

  return { picks, add, remove, setNote, collect, clear };
}

export function PhotoPicker({ state, label = 'Photos' }: { state: ReturnType<typeof usePhotoPicks>; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="field">
      <label>{label}</label>
      <button type="button" className="btn alt" style={{ marginTop: 0 }} onClick={() => input.current?.click()}>
        📷 Add {label.toLowerCase().replace(/^add /, '')}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) state.add(e.target.files);
          e.target.value = '';
        }}
      />
      {state.picks.map((p) => (
        <div className="pick" key={p.key}>
          <img src={p.preview} alt="" />
          <div className="pick-body">
            <textarea
              className="input"
              rows={2}
              placeholder="Add a note to this photo (optional)"
              value={p.note}
              onChange={(e) => state.setNote(p.key, e.target.value)}
            />
            <small>{p.status}</small>
          </div>
          <button type="button" className="btn small alt" aria-label="Remove photo" onClick={() => state.remove(p.key)}>
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
