import { useEffect, type ReactNode } from 'react';

/** Slide-up panel (as in the prototype). Closes on the backdrop or Escape. */
export function Sheet({ onClose, children, label, full = false }: { onClose: () => void; children: ReactNode; label: string; full?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="dim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`sheet${full ? ' full' : ''}`} role="dialog" aria-modal="true" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

/** Cancel · Title · Action row used at the top of forms and sheets. */
export function TopBar({ left, title, right }: { left?: ReactNode; title: ReactNode; right?: ReactNode }) {
  return (
    <div className="bar">
      <div className="bar-side">{left}</div>
      <b className="bar-title">{title}</b>
      <div className="bar-side right">{right}</div>
    </div>
  );
}
