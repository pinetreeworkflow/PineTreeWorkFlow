import { isNative } from './platform';

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/**
 * Save or send a photo. Phone apps open the system share sheet (Save Image,
 * Photos, Messages…); browsers share where they can, otherwise download it.
 */
export async function sharePhoto(url: string, filename: string): Promise<void> {
  const blob = await (await fetch(url)).blob();
  if (isNative) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const written = await Filesystem.writeFile({ path: filename, data: await toBase64(blob), directory: Directory.Cache });
    await Share.share({ title: filename, files: [written.uri] });
    return;
  }
  const file = new File([blob], filename, { type: blob.type || 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) return void (await navigator.share({ files: [file] }));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
