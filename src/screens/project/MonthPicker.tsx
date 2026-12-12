import { useState } from 'react';
import { MONTHS } from '../../lib/dates';
import { Sheet, TopBar } from '../../components/Sheet';

/** Jump to any month and year. */
export function MonthPicker({ value, onPick, onClose }: { value: Date; onPick: (d: Date) => void; onClose: () => void }) {
  const [year, setYear] = useState(value.getFullYear());
  return (
    <Sheet label="Pick month and year" onClose={onClose}>
      <TopBar left={<button type="button" className="linkbtn" onClick={onClose}>Cancel</button>} title="Go to month" />
      <div className="yearnav">
        <button type="button" className="btn small alt" aria-label="Previous year" onClick={() => setYear((y) => y - 1)}>‹</button>
        <b>{year}</b>
        <button type="button" className="btn small alt" aria-label="Next year" onClick={() => setYear((y) => y + 1)}>›</button>
      </div>
      <div className="months">
        {MONTHS.map((m, i) => {
          const on = i === value.getMonth() && year === value.getFullYear();
          return (
            <button key={m} type="button" className={`mbtn${on ? ' on' : ''}`} onClick={() => onPick(new Date(year, i, 1))}>
              {m.slice(0, 3)}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
