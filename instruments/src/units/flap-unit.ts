/** Flap computer on the overhead (version II, with 16-character display) and the round FLAP indicator, drawn from the running aircraft
 *. */
import type { Sim } from '../sim';
import { circle, poly, rad, text, type Ctx } from '../draw';
import { RULES, flapBit } from './overhead-sys';

export const LIME = '#a4ff1f', DOT_GREEN = '#3cf04a';
/** 5 x 7 dot letters, one number per row, bit 4 = left column. Only what the messages need. */
const G: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 14], I: [14, 4, 4, 4, 4, 4, 14], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], Y: [17, 17, 10, 4, 4, 4, 4], "'": [4, 4, 8, 0, 0, 0, 0],
};
/** What the display says; two messages at once take turns. indicator = the round indicator has power. */
export function flapMessage(s: Sim, indicator: boolean): string {
  const bit = flapBit(s); if (bit) return bit === 2 ? 'END OF BIT' : '';
  const on = (id: 'FLP_ASY' | 'FLP_CTL' | 'FLP_DIS'): boolean => Boolean(RULES[id][2]?.(s)), l: string[] = [];
  if (on('FLP_CTL')) l.push('CONTROL FAULT'); if (on('FLP_DIS')) l.push('DISAGREEMENT', "DON'T OVRD"); if (on('FLP_ASY')) l.push('ASYMMETRY'); if (!indicator) l.push('INVALID ANLG IND');
  return l.length ? l[Math.floor(s.now() / 2000) % l.length] : '';
}
/** The 16 characters of the display, in dots. */
export function dotText(c: Ctx, t: string, w: number, h: number, lum: number): void {
  c.fillStyle = '#050605'; c.fillRect(0, 0, w, h); if (!t) return;
  const p = w / 98, q = Math.min(p * 1.12, h / 8), y0 = (h - q * 7) / 2; c.globalAlpha = lum; c.fillStyle = DOT_GREEN;
  [...t].forEach((ch, i) => (G[ch] ?? []).forEach((row, y) => { for (let x = 0; x < 5; x++) if (row & (16 >> x)) c.fillRect((1 + i * 6 + x) * p + 0.25, y0 + y * q + 0.25, p - 0.5, q - 0.5); }));
  c.globalAlpha = 1;
}
/** One light bar: two columns of round dots, n rows lit from the bottom; the cell is squeezed on the panel, so the dots are flat here. */
export function dotBar(c: Ctx, x: number, y: number, w: number, h: number, rows: number, n: number, unlit: string, back: string, lum: number): void {
  const sh = h / rows; c.globalAlpha = 1; c.fillStyle = n ? '#0b0d06' : back; c.fillRect(x, y, w, h);
  for (let k = 0; k < rows; k++) for (const a of [0.27, 0.73]) { const lit = k < n; c.globalAlpha = lit ? lum : 1; c.fillStyle = lit ? LIME : unlit; c.save(); c.translate(x + a * w, y + h - (k + 0.5) * sh); c.scale(w * 0.205, sh * 0.44); c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2); c.fill(); c.restore(); }
  c.globalAlpha = 1;
}
/** Face of the FLAP indicator: the pointer turns about a point left of the centre, 2 deg of dial for one of flap, UP at three o'clock. deg < 0 = off the scale. */
export function flapDial(c: Ctx, m: number, deg: number, white: string, off: boolean): void {
  const r = m * 0.98, hx = m - 0.265 * r, hy = m - 0.17 * r, at = (d: number, k: number): [number, number] => { const a = rad(90 + 2 * d); return [hx + Math.sin(a) * k * r, hy - Math.cos(a) * k * r]; };
  /** A block along the ray of d: [distance, half width] from the inside out. */
  const wedge = (d: number, q: [number, number][]): void => { const n = rad(90 + 2 * d), side = (k: number) => ([a, w]: [number, number]): number[] => { const [x, y] = at(d, a); return [x + k * Math.cos(n) * r * w, y + k * Math.sin(n) * r * w]; }; poly(c, [...q.map(side(-1)), ...q.map(side(1)).reverse()], white, true); };
  for (const [d, a, b] of [[0, 0.76, 1.05], [15, 0.76, 1.09], [25, 0.76, 1.06], [45, 0.72, 0.99]]) wedge(d, [[a, 0.035], [a + 0.05, 0.075], [b, 0.075]]);
  for (const [d, k] of [[5, 1.03], [10, 1.03], [20, 1.02], [30, 1.0], [35, 0.98], [40, 0.98]]) { const [x, y] = at(d, k); circle(c, x, y, r * 0.022, white, true); }
  text(c, 'FLAP', m - 0.03 * r, m - 0.71 * r, white, r * 0.20, 'center'); text(c, 'DEG', m - 0.03 * r, m - 0.54 * r, white, r * 0.12, 'center'); text(c, 'DOWN', m - 0.53 * r, m + 0.42 * r, white, r * 0.13, 'center');
  text(c, 'UP', m + 0.62 * r, m - 0.36 * r, white, r * 0.12, 'center'); text(c, '15', m + 0.77 * r, m + 0.40 * r, white, r * 0.12, 'center'); text(c, '25', m + 0.52 * r, m + 0.70 * r, white, r * 0.12, 'center'); text(c, '45', m - 0.23 * r, m + 0.91 * r, white, r * 0.12, 'center');
  if (off) deg = -9;
  circle(c, hx, hy, r * 0.25, '#0b0b0c', true); wedge(deg, [[0.26, 0.055], [0.60, 0.045], [0.93, 0.006]]);
}
