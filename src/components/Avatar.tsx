import { personColor } from '../lib/colors';
import { initials } from './ui';

export function Avatar({ name, id, size = 36 }: { name: string; id?: string; size?: number }) {
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42), background: personColor(id ?? name) }}
    >
      {initials(name)}
    </span>
  );
}
