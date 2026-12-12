// Photo helpers carried over from the prototype.

/** Resize to at most `max` pixels on the long side and re-encode as JPEG (keeps uploads small on site). */
export async function shrinkImage(file: Blob, max = 1600, quality = 0.85): Promise<Blob> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    bmp = await createImageBitmap(file);
  }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process the photo.'))), 'image/jpeg', quality),
  );
}

/** GPS position stored in a JPEG's EXIF data, if the camera recorded one. */
export async function readExifGps(file: Blob): Promise<{ lat: number; lng: number } | null> {
  try {
    const v = new DataView(await file.slice(0, 262144).arrayBuffer());
    if (v.getUint16(0) !== 0xffd8) return null;
    let o = 2;
    while (o < v.byteLength - 4) {
      const marker = v.getUint16(o);
      const len = v.getUint16(o + 2);
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) break;
      if (marker === 0xffe1 && v.getUint32(o + 4) === 0x45786966) {
        const t = o + 10;
        const le = v.getUint16(t) === 0x4949;
        const g16 = (p: number) => v.getUint16(t + p, le);
        const g32 = (p: number) => v.getUint32(t + p, le);
        const ifd0 = g32(4);
        let gps = 0;
        for (let i = 0; i < g16(ifd0); i++) {
          const e = ifd0 + 2 + i * 12;
          if (g16(e) === 0x8825) gps = g32(e + 8);
        }
        if (!gps) return null;
        const tags: Record<number, string | number> = {};
        for (let i = 0; i < g16(gps); i++) {
          const e = gps + 2 + i * 12;
          const tag = g16(e);
          if (tag === 1 || tag === 3) tags[tag] = String.fromCharCode(v.getUint8(t + e + 8));
          else if (tag === 2 || tag === 4) {
            const off = g32(e + 8);
            const r = (k: number) => g32(off + k * 8) / g32(off + k * 8 + 4);
            tags[tag] = r(0) + r(1) / 60 + r(2) / 3600;
          }
        }
        if (tags[2] == null || tags[4] == null) return null;
        let lat = tags[2] as number;
        let lng = tags[4] as number;
        if (tags[1] === 'S') lat = -lat;
        if (tags[3] === 'W') lng = -lng;
        if (!isFinite(lat) || !isFinite(lng) || (lat === 0 && lng === 0)) return null;
        return { lat, lng };
      }
      o += 2 + len;
    }
  } catch {
    /* not a readable JPEG */
  }
  return null;
}

/** The device's current position, or null if unavailable/denied within ~9 s. */
export function currentPosition(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    const timer = setTimeout(() => resolve(null), 9000);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        clearTimeout(timer);
        resolve({ lat: p.coords.latitude, lng: p.coords.longitude });
      },
      () => {
        clearTimeout(timer);
        resolve(null);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 },
    );
  });
}
