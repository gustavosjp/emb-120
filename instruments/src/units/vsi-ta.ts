import { cb } from '../breakers';
import { Ctx, Unit, rad } from '../draw';
import { night } from '../lamp';
import { powered } from '../nav';
import { Sim } from '../sim';
import { Advisory, Target, tcasOf } from '../tcas';

const WHITE = '#f4f4f0', CYAN = '#48c8ff', AMBER = '#ffb020', FLAG = '#ff6848', RED = '#ff2a20', GREEN = '#20d048', BG = '#07080c';
const FONT = '"Roboto Condensed", "Arial Narrow", Arial, sans-serif';
export const TCAS_RANGES = [5, 10, 20];   // NM ahead of the aircraft, to the top of the scale; the dashed ring is 2 NM away
/** Degrees from zero (nine o'clock) for a rate in thousands of ft/min: the same way up and down, 6 at three o'clock. */
const SCALE: [number, number][] = [[0, 0], [0.5, 34], [1, 66], [1.5, 87], [2, 109], [4, 150], [6, 178]];
export function sweep(fpm: number): number {
  const v = Math.min(6, Math.abs(fpm) / 1000), i = Math.max(1, SCALE.findIndex(([x]) => x >= v)), [a, p] = SCALE[i - 1], [b, q] = SCALE[i]; return Math.sign(fpm) * (p + ((q - p) * (v - a)) / (b - a));
}

/** Vertical speed indicator with traffic (VSI/TA): the scale round the edge, our aircraft and the traffic inside, green and red arcs for a resolution advisory. */
export class VsiTa implements Unit {
  private shown = NaN; private at = 0;
  constructor(private readonly sim: Sim, private readonly side = 1) {}

  draw(c: Ctx, w: number, h: number): void {
    const s = this.sim, tc = tcasOf(s); tc.step(); c.fillStyle = '#020203'; c.fillRect(0, 0, w, h);
    if (cb(s, this.side === 2 ? 'H28' : 'H22') || !powered(s, 'emerg1')) { this.shown = NaN; return; }
    const now = s.now(), v = s.get('VERTICAL SPEED', 'feet per minute'); this.shown = Number.isNaN(this.shown) ? v : this.shown + (v - this.shown) * Math.min(1, (now - this.at) / 400); this.at = now;
    const cx = w / 2, cy = h / 2, R = w * 0.352, k = w / 360, page = s.get('L:EMB120_TCAS_PG', 'number') > 0 && !tc.ra && !tc.targets.some((t) => t.lvl > 1) && tc.state !== 'TEST';
    c.save(); c.globalAlpha = 1 - 0.45 * night(s); c.fillStyle = BG; c.fillRect(0, 0, w, h);
    const T = (t: string, x: number, y: number, col: string, size: number, al: CanvasTextAlign = 'center'): void => { c.font = `bold ${size * k}px ${FONT}`; c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, x, y); };
    const P = (fpm: number, r: number): [number, number] => { const a = rad(sweep(fpm) - 90); return [cx + Math.sin(a) * r, cy - Math.cos(a) * r]; };
    if (tc.ra) this.arcs(c, cx, cy, R, k, tc.ra, v);
    c.strokeStyle = WHITE; c.lineCap = 'butt';
    const tick = (fpm: number, l: number, wd: number): void => { const [a, b] = P(fpm, R), [d, e] = P(fpm, R + l * k); c.lineWidth = wd * k; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); };
    for (const q of [1, -1]) {
      for (let i = 1; i <= 10; i++) tick(q * i * 100, i % 5 ? 8 : 15, i % 5 ? 2 : 3);
      for (const f of [1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500]) tick(q * f, f % 2000 ? 9 : 15, f % 2000 ? 2 : 3);
      for (const [f, t] of [[500, '.5'], [1000, '1'], [2000, '2'], [4000, '4']] as [number, string][]) { const [x, y] = P(q * f, R + 29 * k); T(t, x, y, WHITE, 23); }
    }
    tick(0, 15, 3); tick(6000, 15, 3); T('0', cx - R - 27 * k, cy, WHITE, 23); T('6', cx + R + 27 * k, cy, WHITE, 23);
    if (page) { c.lineWidth = 2.5 * k; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke(); T('VERTICAL', cx, cy - 52 * k, CYAN, 21); T('SPEED', cx, cy - 30 * k, CYAN, 21); T('1000 FPM', cx, cy + 38 * k, CYAN, 17); }
    else this.traffic(c, cx, cy, R, k, tc.targets);
    // pointer from the middle, its head on the scale
    const a = rad(sweep(this.shown) - 90); c.save(); c.translate(cx, cy); c.rotate(a); c.fillStyle = WHITE; c.strokeStyle = BG; c.lineWidth = 1.5 * k; c.beginPath();
    for (const [x, y] of [[-3, 0], [-3, -R + 34 * k], [-9 * k, -R + 34 * k], [0, -R + 2 * k], [9 * k, -R + 34 * k], [3, -R + 34 * k], [3, 0]]) c.lineTo(x, y);
    c.closePath(); c.stroke(); c.fill(); c.restore();
    const box = (a1: string, b1: string, col: string): void => { const x = w - 78 * k, y = 9 * k; c.fillStyle = BG; c.fillRect(x, y, 66 * k, 46 * k); c.strokeStyle = col; c.lineWidth = 2 * k; c.strokeRect(x, y, 66 * k, 46 * k); T(a1, x + 33 * k, y + 14 * k, col, 19); T(b1, x + 33 * k, y + 33 * k, col, 19); };
    if (tc.state === 'OFF') box('TCAS', 'OFF', FLAG); else if (tc.state === 'FAIL') box('TCAS', 'FAIL', FLAG);
    const L = tc.state === 'TA ONLY' ? ['TA', 'ONLY'] : tc.state === 'STBY' ? ['TCAS', 'STBY'] : tc.state === 'TEST' ? ['TCAS', 'TEST'] : null; if (L) { T(L[0], 20 * k, h - 48 * k, CYAN, 20, 'left'); T(L[1], 20 * k, h - 27 * k, CYAN, 20, 'left'); }
    if (!page && tc.state !== 'OFF' && tc.state !== 'FAIL') { T(`${this.range()} NM`, w - 24 * k, h - 27 * k, CYAN, 18, 'right'); const ab = s.get('L:EMB120_TCAS_AB', 'number'); if (ab > 0) T(ab === 1 ? 'ABV' : 'BLW', w - 24 * k, h - 48 * k, CYAN, 18, 'right'); }
    c.restore();
  }

  private range(): number { return TCAS_RANGES[Math.max(0, Math.min(2, Math.round(this.sim.get('L:EMB120_TCAS_RNG', 'number'))))]; }

  private arcs(c: Ctx, cx: number, cy: number, R: number, k: number, ra: Advisory, vs: number): void {
    const arc = (a: number, b: number, col: string, wd: number): void => { const p = rad(sweep(a) - 180), q = rad(sweep(b) - 180); c.strokeStyle = col; c.lineWidth = wd * k; c.beginPath(); c.arc(cx, cy, R + (wd / 2) * k, Math.min(p, q), Math.max(p, q)); c.stroke(); }, q = ra.sense;
    if (ra.rate > 0) { arc(-6000 * q, ra.rate * q, RED, 9); arc(ra.rate * q, (ra.keep ? Math.min(4400, Math.max(2000, Math.abs(vs) + 300)) : ra.rate + 500) * q, GREEN, 18); }
    else { arc(-6000 * q, 0, RED, 9); if (ra.fix) arc(0, 300 * q, GREEN, 18); }
  }

  private traffic(c: Ctx, cx: number, cy: number, R: number, k: number, list: Target[]): void {
    const oy = cy + 0.45 * R, px = (1.45 * R) / this.range();
    c.strokeStyle = WHITE; c.lineWidth = 3 * k; for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, d = Math.min(0.13, 11 / (2 * px)); c.beginPath(); c.arc(cx, oy, 2 * px, a - d, a + d); c.stroke(); }   // whole, also where it leaves the scale
    c.save(); c.beginPath(); c.arc(cx, cy, R - 1, 0, 7); c.clip();
    c.fillStyle = WHITE; c.beginPath(); for (const [x, y] of [[0, -11], [3, -4], [11, 1], [11, 4], [3, 3], [2.5, 8], [6, 11], [-6, 11], [-2.5, 8], [-3, 3], [-11, 4], [-11, 1], [-3, -4]]) c.lineTo(cx + x * k, oy + y * k); c.fill();
    for (const t of list) {
      let x = cx + t.x * px, y = oy - t.y * px; const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), out = d > R - 12 * k;
      if (out) {   // off the scale: only advisories stay, half drawn at the edge, on their bearing from our aircraft
        if (t.lvl < 2) continue; const ux = t.x / (Math.hypot(t.x, t.y) || 1), uy = -t.y / (Math.hypot(t.x, t.y) || 1), b = uy * (oy - cy), e = -b + Math.sqrt(b * b + R * R - (oy - cy) ** 2); x = cx + ux * e; y = oy + uy * e;
      }
      const col = t.lvl === 3 ? RED : t.lvl === 2 ? AMBER : CYAN, z = 9 * k; c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 2 * k; c.beginPath();
      if (t.lvl === 3) c.rect(x - z, y - z, 2 * z, 2 * z); else if (t.lvl === 2) c.arc(x, y, z, 0, 7); else { c.moveTo(x, y - z); c.lineTo(x + z, y); c.lineTo(x, y + z); c.lineTo(x - z, y); c.closePath(); }
      if (t.lvl) c.fill(); else c.stroke();
      const n = Math.round(t.rel / 100), up = t.rel >= 0, tag = n === 0 ? '00' : `${up ? '+' : '-'}${String(Math.min(99, Math.abs(n))).padStart(2, '0')}`, ty = y + (up ? -18 : 19) * k;
      c.font = `bold ${17 * k}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(tag, x, ty);
      if (Math.abs(t.vs) >= 500) { const q = t.vs > 0 ? 1 : -1, ax = x + 16 * k; c.beginPath(); c.moveTo(ax, y + 8 * k * q); c.lineTo(ax, y - 6 * k * q); c.stroke(); c.beginPath(); c.moveTo(ax - 4 * k, y - 4 * k * q); c.lineTo(ax, y - 11 * k * q); c.lineTo(ax + 4 * k, y - 4 * k * q); c.closePath(); c.fill(); }
    }
    c.restore();
  }
}
