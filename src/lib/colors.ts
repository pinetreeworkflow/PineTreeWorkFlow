// Each person keeps the same color everywhere (calendar dots, report bars), as in the prototype.
const PALETTE = ['#8b3dff', '#a855f7', '#6d28d9', '#c084fc', '#7c3aed', '#d946ef', '#9333ea', '#a78bfa'];

export function personColor(seed: string): string {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % PALETTE.length;
  return PALETTE[h];
}
