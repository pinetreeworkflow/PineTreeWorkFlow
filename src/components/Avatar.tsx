import { useState } from 'react';
import { personColor } from '../lib/colors';
import { useAvatarUrl } from '../lib/data/photoUrls';
import { initials } from './ui';

/** A person's picture, or their initials on their color while there is none (or offline). */
export function Avatar({ name, id, size = 36, path }: { name: string; id?: string; size?: number; path?: string | null }) {
  const url = useAvatarUrl(path);
  const [broken, setBroken] = useState<string | null>(null);
  const show = url && broken !== url;
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42), background: show ? 'var(--card)' : personColor(id ?? name) }}
    >
      {show ? <img src={url} alt="" onError={() => setBroken(url)} /> : initials(name)}
    </span>
  );
}
