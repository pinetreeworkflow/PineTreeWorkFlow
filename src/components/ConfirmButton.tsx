import { useEffect, useState, type ReactNode } from 'react';

/** Destructive button that needs a second tap, like the prototype's "Tap again to delete". */
export function ConfirmButton({ children, confirmText, onConfirm, className = 'btn alt danger' }: { children: ReactNode; confirmText: string; onConfirm: () => void; className?: string }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button type="button" className={className} onClick={() => (armed ? onConfirm() : setArmed(true))}>
      {armed ? confirmText : children}
    </button>
  );
}
