// Dates are handled as local calendar days ("YYYY-MM-DD"), never as UTC instants,
// so a report filed at 11 pm stays on the day the crew worked.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isDayKey(s: string | null | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parseDay(s).getTime());
}

export function monthStart(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}

/** First and last day of the month, as keys. */
export function monthRange(month: Date): { from: string; to: string; key: string } {
  const from = monthStart(month);
  const to = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  return { from: dayKey(from), to: dayKey(to), key: dayKey(from).slice(0, 7) };
}

/** The 5 or 6 weeks (Sunday first) that show a month. */
export function calendarDays(month: Date): Date[] {
  const first = monthStart(month);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    if (i >= 35 && d.getMonth() !== month.getMonth()) break;
    days.push(d);
  }
  return days;
}

export const longDate = (key: string) =>
  parseDay(key).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
