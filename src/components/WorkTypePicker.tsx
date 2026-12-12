import { useState } from 'react';
import { Sheet, TopBar } from './Sheet';

/** Field that opens a checklist of work types (Control, Boundary, …). */
export function WorkTypeField({ value, options, onChange }: { value: string[]; options: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={`fld${value.length ? '' : ' ph'}`} onClick={() => setOpen(true)}>
        {value.length ? value.join(', ') : 'Select work types ▾'}
      </button>
      {open && <WorkTypeSheet initial={value} options={options} onDone={(v) => { onChange(v); setOpen(false); }} onCancel={() => setOpen(false)} />}
    </>
  );
}

function WorkTypeSheet({ initial, options, onDone, onCancel }: { initial: string[]; options: string[]; onDone: (v: string[]) => void; onCancel: () => void }) {
  const [chosen, setChosen] = useState(() => new Set(initial));
  // Keep types from older reports visible even if an owner has since retired them.
  const all = [...options, ...initial.filter((t) => !options.includes(t))];
  const toggle = (t: string) =>
    setChosen((s) => {
      const n = new Set(s);
      if (n.has(t)) n.delete(t);
      else n.add(t);
      return n;
    });
  return (
    <Sheet label="Work type" onClose={onCancel}>
      <TopBar
        left={<button type="button" className="linkbtn" onClick={onCancel}>Cancel</button>}
        title="Work Type"
        right={<button type="button" className="linkbtn strong" onClick={() => onDone(all.filter((t) => chosen.has(t)))}>Done</button>}
      />
      <div role="group" aria-label="Work types">
        {all.map((t) => (
          <label key={t} className="check">
            <span>{t}</span>
            <input type="checkbox" checked={chosen.has(t)} onChange={() => toggle(t)} />
            <span className="tick" aria-hidden="true">{chosen.has(t) ? '✓' : ''}</span>
          </label>
        ))}
      </div>
    </Sheet>
  );
}
