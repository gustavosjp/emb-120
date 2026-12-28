import { C, Ctx, dash, line, poly, rad, text } from './draw';
import { Caution, Flag, ahrsOk, attSource, hdgSource, tube } from './nav';
import { LV, Sim } from './sim';

/** What the EADI and the EHSI of one side share: power and failures of the tube, transfer of its sources, comparators, flags. */
const L = (s: Sim, n: string): number => s.get(`L:${n}`, 'number');

/** Letters in a box: red = flag, yellow = comparator or cross-side data. */
export function boxed(c: Ctx, t: string, x: number, y: number, col: string, size = 16): void {
  const w = t.length * size * 0.62 + 8; c.fillStyle = C.black; c.fillRect(x - w / 2, y - size * 0.68, w, size * 1.3); c.strokeStyle = col; c.lineWidth = 2; c.strokeRect(x - w / 2, y - size * 0.68, w, size * 1.3); text(c, t, x, y + 1, col, size, 'center');
}
/** Letters one under the other, as the sources stand at the left of the EHSI. */
export function column(c: Ctx, t: string, x: number, y: number, col: string, size = 16, box = false): void {
  if (box) { c.strokeStyle = col; c.lineWidth = 2; c.strokeRect(x - size * 0.55, y - size * 0.7, size * 1.1, t.length * size * 1.02 + size * 0.35); }
  for (let i = 0; i < t.length; i++) text(c, t[i], x, y + i * size * 1.02, col, size, 'center');
}

/** Flags of one screen by name: each flashes for 10 s, then stays. */
export class Flags {
  private readonly all: Record<string, Flag> = {};
  constructor(private readonly s: Sim) {}
  show(name: string, bad: boolean): boolean { return (this.all[name] ?? (this.all[name] = new Flag())).show(this.s, bad); }
  /** Draws it where it is due; true while the fault lasts, so the caller leaves the data out also in the dark half of the flash. */
  put(c: Ctx, name: string, bad: boolean, x: number, y: number, size = 16): boolean { if (this.show(name, bad)) boxed(c, name, x, y, C.red, size); return bad; }
}

/**
 * Whether the screen draws, and its brightness. Without power it is black. With its display processor dead the last picture stays under the words DPU FAIL (or MPU FAIL when transferred), and
 * after 5 s only the words are left.
 */
export class Tube {
  private failed = 0; private lit = false;
  constructor(private readonly s: Sim, private readonly side: number, private readonly which: 'EADI' | 'EHSI') {}
  begin(c: Ctx, w: number, h: number): boolean {
    const t = tube(this.s, this.side, this.which), now = this.s.now(), black = (): void => { c.globalAlpha = 1; c.fillStyle = C.black; c.fillRect(0, 0, w, h); };
    if (t === 'off') { black(); this.failed = 0; this.lit = false; return false; }
    if (t !== 'ok') { if (!this.failed) this.failed = now; if (!this.lit || now - this.failed > 5000) black(); text(c, `${t} FAIL`, w / 2, h / 2 + 30, C.red, 30, 'center'); return false; }
    black(); this.failed = 0; this.lit = true; c.globalAlpha = this.level(); return true;
  }
  level(): number { return Math.max(0.05, 1 - L(this.s, (this.which === 'EADI' ? LV.dimA : LV.dimH)(this.side))); }
}

/** Sides that take their attitude (or heading) from different, valid AHRS can be compared; the difference itself comes from the failure variables. */
const comparable = (s: Sim, src: (s: Sim, side: number) => number): boolean => src(s, 1) !== src(s, 2) && ahrsOk(s, 1) && ahrsOk(s, 2);
/** Comparators of both sides: 1 = pitch, 2 = roll, 3 = both; heading. */
export const attMismatch = (s: Sim): number => (comparable(s, attSource) ? L(s, 'EMB120_ADI_COMP_MISCOMPARE') : 0);
export const hdgMismatch = (s: Sim): boolean => comparable(s, hdgSource) && L(s, 'EMB120_HDG_COMP_MISCOMPARE') > 0;
export { Caution };
/** The source is named only when one side has gone over to the other AHRS; then in yellow on both sides. */
export const attNote = (s: Sim, side: number): string => (attSource(s, 1) === attSource(s, 2) ? `ATT${attSource(s, side)}` : '');
export const hdgNote = (s: Sim, side: number): string => (hdgSource(s, 1) === hdgSource(s, 2) ? `HDG${hdgSource(s, side)}` : '');

/** Radio altimeter of the EADI: feet, null without it; RA TST shows 50 ft for 3 s. */
export function radioAlt(s: Sim, side: number, off: boolean): number | null {
  if (off) return null; const t0 = L(s, LV.raTest(side)), t = s.get('E:SIMULATION TIME', 'second'); return t0 > 0 && t >= t0 && t - t0 < 3 ? 50 : s.get('RADIO HEIGHT', 'feet');
}
export const cat = (s: Sim, what: string, side: number): boolean => L(s, `EMB120_CAT2_${what}_${side}`) > 0;

/** Course arrow along its rotated axis: head at -r1, shaft to -r0, tail between r0 and r1. */
export function courseArrow(c: Ctx, r0: number, r1: number, col: string, pre: boolean, tail = true): void {
  if (pre) { dash(c, [9, 6]); for (const x of [-4, 4]) { line(c, x, -r1 + 16, x, -r0, col, 2); if (tail) line(c, x, r0, x, r1, col, 2); } dash(c, []); } else { line(c, 0, -r1 + 16, 0, -r0, col, 4); if (tail) line(c, 0, r0, 0, r1, col, 4); }
  poly(c, [[0, -r1], [-10, -r1 + 17], [10, -r1 + 17]], col, !pre);
}
export const turned = (c: Ctx, x: number, y: number, deg: number, f: () => void): void => { c.save(); c.translate(x, y); c.rotate(rad(deg)); f(); c.restore(); };
