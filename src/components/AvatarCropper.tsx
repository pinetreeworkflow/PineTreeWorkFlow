import { useEffect, useRef, useState } from 'react';

const OUT = 480;

/**
 * Crop a picture to a circle (as in the prototype): drag to move, pinch, wheel
 * or slider to zoom. Calls onSave with a 480×480 JPEG.
 */
export function AvatarCropper({ file, onCancel, onSave }: { file: Blob; onCancel: () => void; onSave: (jpeg: Blob) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [bmp, setBmp] = useState<ImageBitmap | null>(null);
  const [failed, setFailed] = useState(false);
  const size = Math.min(420, (typeof window !== 'undefined' ? window.innerWidth : 420) - 32);
  const ring = size - 28;
  const view = useRef({ zoom: 1, minZoom: 1, tx: 0, ty: 0 });
  const [zoom, setZoomState] = useState(1);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        let b: ImageBitmap;
        try {
          b = await createImageBitmap(file, { imageOrientation: 'from-image' });
        } catch {
          b = await createImageBitmap(file);
        }
        if (!alive) return;
        // Start with the picture filling the ring.
        const base = ring / Math.min(b.width, b.height);
        view.current = { zoom: 1, minZoom: Math.min(1, size / Math.max(b.width, b.height) / base), tx: 0, ty: 0 };
        setZoomState(1);
        setBmp(b);
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [file, ring, size]);

  const geometry = () => {
    const b = bmp!;
    const v = view.current;
    const scale = (ring / Math.min(b.width, b.height)) * v.zoom;
    const mx = Math.max(0, (b.width * scale) / 2 - ring / 2);
    const my = Math.max(0, (b.height * scale) / 2 - ring / 2);
    v.tx = Math.max(-mx, Math.min(mx, v.tx));
    v.ty = Math.max(-my, Math.min(my, v.ty));
    return { scale, x: size / 2 + v.tx - (b.width * scale) / 2, y: size / 2 + v.ty - (b.height * scale) / 2 };
  };

  const draw = () => {
    const c = canvas.current;
    if (!c || !bmp) return;
    const ctx = c.getContext('2d')!;
    const { scale, x, y } = geometry();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(bmp, x, y, bmp.width * scale, bmp.height * scale);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.beginPath();
    ctx.rect(0, 0, size, size);
    ctx.arc(size / 2, size / 2, ring / 2, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.restore();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, ring / 2, 0, Math.PI * 2);
    ctx.stroke();
  };
  useEffect(draw);

  const setZoom = (z: number) => {
    view.current.zoom = Math.max(view.current.minZoom, Math.min(4, z));
    setZoomState(view.current.zoom);
  };

  // Drag with one finger, pinch with two.
  const pointers = useRef(new Map<number, [number, number]>());
  const lastDist = useRef(0);
  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    lastDist.current = 0;
  };
  const onMove = (e: React.PointerEvent) => {
    const p = pointers.current.get(e.pointerId);
    if (!p) return;
    if (pointers.current.size === 1) {
      view.current.tx += e.clientX - p[0];
      view.current.ty += e.clientY - p[1];
      pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
      draw();
    } else {
      pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (lastDist.current) setZoom((view.current.zoom * d) / lastDist.current);
      lastDist.current = d;
    }
  };
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    lastDist.current = 0;
  };

  const save = () => {
    if (!bmp) return;
    const { scale, x, y } = geometry();
    const k = OUT / ring;
    const off = (size - ring) / 2;
    const out = document.createElement('canvas');
    out.width = out.height = OUT;
    const ctx = out.getContext('2d')!;
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, OUT, OUT);
    ctx.drawImage(bmp, (x - off) * k, (y - off) * k, bmp.width * scale * k, bmp.height * scale * k);
    out.toBlob((b) => b && onSave(b), 'image/jpeg', 0.9);
  };

  return (
    <div className="dim" style={{ zIndex: 70 }}>
      <div className="sheet full cropper" role="dialog" aria-modal="true" aria-label="Crop photo">
        <div className="bar">
          <div className="bar-side"><button type="button" className="linkbtn" onClick={onCancel}>Cancel</button></div>
          <b className="bar-title">Crop Photo</b>
          <div className="bar-side right"><button type="button" className="linkbtn strong" disabled={!bmp} onClick={save}>Save</button></div>
        </div>
        {failed ? (
          <p className="hint center">That picture couldn’t be opened. Try a JPEG or PNG.</p>
        ) : (
          <>
            <p className="hint center">Drag to move. Pinch or use the slider to zoom. The ring shows your profile photo.</p>
            <canvas
              ref={canvas}
              width={size}
              height={size}
              style={{ width: size, height: size, touchAction: 'none', borderRadius: 12, display: 'block', margin: '0 auto', cursor: 'grab' }}
              onPointerDown={onDown}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onUp}
              onWheel={(e) => setZoom(view.current.zoom * (e.deltaY < 0 ? 1.06 : 0.94))}
            />
            <input
              type="range"
              aria-label="Zoom"
              className="zoom"
              min={view.current.minZoom}
              max={4}
              step={0.01}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
          </>
        )}
      </div>
    </div>
  );
}
