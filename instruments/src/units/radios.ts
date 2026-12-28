import { cb } from '../breakers';
import { Ctx, Unit, text } from '../draw';
import { night } from '../lamp';
import { powered } from '../nav';
import { Sim } from '../sim';
import { AudioPanels } from './audio';
import { FIRST, radioMode } from '../radio-mode';

const SEG: Record<string, string> = { '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd', '-': 'g' };
const RED = '#ff5426', RED_NIGHT = '#eb4c20';

/** Seven-segment text, right aligned at x; a '.' takes no cell. */
function seg7(ctx: Ctx, s: string, x: number, y: number, h: number, col = RED): void {
  const w = h * 0.52, gap = h * 0.24, t = h * 0.13; let cx = x - w;
  ctx.strokeStyle = col; ctx.lineWidth = t; ctx.lineCap = 'round';
  for (const c of [...s].reverse()) {
    if (c === '.') { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx + w + gap * 0.5, y + h, t * 0.75, 0, 7); ctx.fill(); continue; }
    const m = h / 2, k: Record<string, number[]> = { a: [0, 0, w, 0], b: [w, 0, w, m], c: [w, m, w, h], d: [0, h, w, h], e: [0, m, 0, h], f: [0, 0, 0, m], g: [0, m, w, m] };
    for (const q of SEG[c] ?? '') { const [a, b, d, e] = k[q], i = t * 0.65, hz = b === e; ctx.beginPath(); ctx.moveTo(cx + a - (b - y) * 0 + (hz ? i : 0), y + b + (hz ? 0 : i)); ctx.lineTo(cx + d - (hz ? i : 0), y + e - (hz ? 0 : i)); ctx.stroke(); }
    cx -= w + gap;
  }
  ctx.lineCap = 'butt';
}

export type Head = 0 | 1 | 2 | 3 | 4 | 5;   // COM 1, COM 2, NAV 1, NAV 2, ADF, ATC
interface Kind { act: string; stby: string; unit: string; lo: number; hi: number; big: number; small: number; mem: number; dec: number; setAct: string; setStby: string; swap: string }
const com = (n: 1 | 2): Kind => ({ act: `COM ACTIVE FREQUENCY:${n}`, stby: `COM STANDBY FREQUENCY:${n}`, unit: 'MHz', lo: 118000, hi: 136975, big: 1000, small: 25, mem: 6, dec: 3, setAct: `COM${n === 1 ? '' : 2}_RADIO_SET_HZ`, setStby: `COM${n === 1 ? '' : 2}_STBY_RADIO_SET_HZ`, swap: n === 1 ? 'COM_STBY_RADIO_SWAP' : 'COM2_RADIO_SWAP' });
const vor = (n: 1 | 2): Kind => ({ act: `NAV ACTIVE FREQUENCY:${n}`, stby: `NAV STANDBY FREQUENCY:${n}`, unit: 'MHz', lo: 108000, hi: 117950, big: 1000, small: 50, mem: 4, dec: 2, setAct: `NAV${n}_RADIO_SET_HZ`, setStby: `NAV${n}_STBY_SET_HZ`, swap: `NAV${n}_RADIO_SWAP` });
/** Frequencies in kHz. Tuning range and steps of the CTL-22, 32 and 62. */
export const KINDS: Kind[] = [com(1), com(2), vor(1), vor(2), { act: 'ADF ACTIVE FREQUENCY:1', stby: 'ADF STANDBY FREQUENCY:1', unit: 'KHz', lo: 190, hi: 1799, big: 10, small: 1, mem: 4, dec: 1, setAct: 'ADF_ACTIVE_SET', setStby: 'ADF_STBY_SET', swap: 'ADF1_RADIO_SWAP' }];
const bcd = (n: number): number => parseInt(String(Math.round(n)), 16);
/** Power of the six heads: ADF 1 and TDR 1 on the Radio Master Emergency bus, VHF 2 and VOR 2 on the side of DC bus 2. */
export function radioPower(s: Sim): boolean[] {
  const L = (n: string): boolean => s.get(`L:EMB120_SW_${n}`, 'number') > 0, emg1 = powered(s, 'emerg1') && !cb(s, 'H20'), rme = emg1 && L('RME'), rad = powered(s, 'dc2') && !cb(s, 'H19') && L('RMN');
  return [emg1 && !cb(s, 'H11'), rad && !cb(s, 'H12'), emg1 && !cb(s, 'J27', 'J29'), rad && !cb(s, 'J28', 'J30'), rme && !cb(s, 'H21'), rme && !cb(s, 'H25')];
}
const HOLD = 1200, STO = 5000, TEST = 3000;

/**
 * The six Collins control heads: CTL-22 (COM), CTL-32 (NAV), CTL-62 (ADF) and CTL-92 (ATC), their red windows on one 512 x 336 page (2 columns x 3 rows). The upper line is the
 * frequency in use, the lower one the preset. XFR changes their places, MEM goes through the stored ones, STO keeps the preset (push, choose the channel, push again within
 * 5 seconds), ACT lets the knobs tune the line in use, TEST lights every segment. Memories last until the flight is closed.
 */
export class Radios implements Unit {
  private readonly audio: AudioPanels;
  private readonly want = new Map<string, { v: number; t: number }>();   // what was just asked for, until the sim gives it back
  private readonly direct = [false, false, false, false, false];
  private readonly chan = [0, 0, 0, 0, 0];   // memory shown in the lower line, 0 = none
  private readonly sto = KINDS.map(() => ({ t: -1e9, n: 1 }));
  private readonly tst = [0, 0, 0, 0, 0, 0].map(() => -1e9);
  private pre = 2000;
  constructor(private readonly sim: Sim) { this.audio = new AudioPanels(sim); }

  private value(name: string, read: () => number): number { const w = this.want.get(name); if (w && this.sim.now() - w.t < HOLD) return w.v; return read(); }
  private khz(i: number, act: boolean): number { const k = KINDS[i], n = act ? k.act : k.stby; return this.value(n, () => Math.round(this.sim.get(n, k.unit) * (k.unit === 'MHz' ? 1000 : 1))); }
  private tune(i: number, act: boolean, v: number): void {
    const k = KINDS[i]; this.want.set(act ? k.act : k.stby, { v, t: this.sim.now() });
    this.sim.key(act ? k.setAct : k.setStby, i === 4 ? bcd(v * 10000) : v * 1000);
  }
  private get code(): number { return this.value('XPDR', () => Math.round(this.sim.get('TRANSPONDER CODE:1', 'number'))); }
  private squawk(c: number): void { this.want.set('XPDR', { v: c, t: this.sim.now() }); this.sim.key('XPNDR_SET', parseInt(String(c).padStart(4, '0'), 16)); }
  private get atcMode(): number { return this.value('XMODE', () => { const m = Math.round(this.sim.get('TRANSPONDER STATE:1', 'number')); return m >= 4 ? 3 : m === 3 ? 2 : m > 0 ? 1 : 0; }); }
  private on(i: number): boolean { return radioPower(this.sim)[i] && (i === 5 ? this.atcMode : radioMode(this.sim, i)) > 0; }

  /** <head><control>: MU MD MC mode, BU BD large knob, SU SD small knob, STO TST ACT, XU XD the spring switch; ATC: IDT ident, PRE preset code. */
  key(id: string): void {
    const m = /^([0-5])([A-Z]+)$/.exec(id); if (!m) return;
    const s = this.sim, i = Number(m[1]), k = m[2], now = s.now();
    if (k[0] === 'M' && k.length === 2) {   // the switch turns with or without power
      if (i === 5) { const p = this.atcMode, n = k === 'MU' ? Math.min(3, p + 1) : k === 'MD' ? Math.max(0, p - 1) : (p + 1) % 4; this.want.set('XMODE', { v: n, t: now }); s.setA?.('TRANSPONDER STATE:1', 'enum', [0, 1, 3, 4][n]); return; }
      const top = i === 4 ? 3 : 2, p = radioMode(s, i), n = k === 'MU' ? Math.min(top, p + 1) : k === 'MD' ? Math.max(0, p - 1) : (p + 1) % (top + 1); s.setL(`EMB120_RAD${i}_MD`, n - FIRST[i]); return;
    }
    if (!this.on(i)) return;
    if (k === 'TST') { this.tst[i] = now; return; }
    const step = /^([BS])([UD])$/.exec(k), d = step?.[2] === 'D' ? -1 : 1;
    if (i === 5) {
      const c = String(this.code).padStart(4, '0'), hi = parseInt(c.slice(0, 2), 8), lo = parseInt(c.slice(2), 8), oct = (n: number): string => ((n + 64) % 64).toString(8).padStart(2, '0');
      if (step) this.squawk(Number(step[1] === 'B' ? oct(hi + d) + oct(lo) : oct(hi) + oct(lo + d)));
      else if (k === 'IDT') s.key('XPNDR_IDENT_ON');
      else if (k === 'PRE') { const was = this.code; this.squawk(this.pre); this.pre = was; }
      else if (k === 'XU' || k === 'XD') s.setL('EMB120_XPDR_SEL', k === 'XD' ? 1 : 0);
      return;
    }
    const q = KINDS[i], st = this.sto[i], storing = now - st.t < STO, mem = (n: number): string => `EMB120_RAD${i}_M${n}`;
    if (step) {
      if (storing) { st.n = (st.n - 1 + d + q.mem) % q.mem + 1; st.t = now; return; }
      const act = this.direct[i], v = this.khz(i, act), span = i === 4 ? q.hi - q.lo + 1 : 0; let n: number;
      if (i === 4) n = q.lo + (v - q.lo + d * (step[1] === 'B' ? q.big : q.small) + span) % span;
      else { const mhz = Math.floor(v / 1000), f = Math.round((v % 1000) / q.small) * q.small, a = q.lo / 1000, b = Math.floor(q.hi / 1000) - a + 1; n = step[1] === 'B' ? (a + (mhz - a + d + b) % b) * 1000 + f % 1000 : mhz * 1000 + (f + d * q.small + 1000) % 1000; }
      this.chan[i] = 0; this.tune(i, act, n);
    } else if (k === 'ACT') { this.direct[i] = !this.direct[i]; this.chan[i] = 0; }
    else if (k === 'STO') { if (storing) { s.setL(mem(st.n), this.khz(i, false)); this.chan[i] = st.n; st.t = -1e9; } else { st.t = now; st.n = this.chan[i] || 1; this.direct[i] = false; } }
    else if (k === 'XU') { if (this.direct[i]) { this.direct[i] = false; return; } const a = this.khz(i, true), b = this.khz(i, false); this.want.set(q.act, { v: b, t: now }); this.want.set(q.stby, { v: a, t: now }); this.chan[i] = 0; s.key(q.swap); }
    else if (k === 'XD') { this.direct[i] = false; st.t = -1e9; for (let n = 1; n <= q.mem; n++) { const c = (this.chan[i] + n - 1) % q.mem + 1, v = s.get(`L:${mem(c)}`, 'number'); if (v > 0) { this.chan[i] = c; this.tune(i, false, v); return; } } }
  }

  draw(ctx: Ctx, w: number, h: number): void {
    const s = this.sim, ng = night(s) > 0.5, col = ng ? RED_NIGHT : RED, now = s.now(), pw = radioPower(s); this.audio.step(pw);
    ctx.fillStyle = ng ? '#050303' : '#080505'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const x = (i % 2) * 256, y = Math.floor(i / 2) * 112, lbl = (t: string, a: number, b: number, z = 14, c = col): void => text(ctx, t, x + a, y + b, c, z);
      if (i < 5) { lbl('XFR', 217, 12, 14, '#a8402c'); lbl('MEM', 215, 101, 14, '#a8402c'); } else { lbl('1', 232, 12, 15, '#a8402c'); lbl('2', 232, 101, 15, '#a8402c'); }   // printed on the window, beside the spring switch
      if (!this.on(i)) continue;
      const test = now - this.tst[i] < TEST, blink = now % 600 < 350, X = x + 204;
      if (i === 5) {
        seg7(ctx, test ? '8888' : String(this.code).padStart(4, '0'), X, y + 40, 40, col); lbl(test ? 'TEST' : ['', 'STBY', 'ON', 'ALT'][this.atcMode], 12, 28, 17); if (s.get('L:EMB120_XPDR_SEL', 'number') > 0) lbl('ATC 2', 12, 92, 15); else lbl('ATC 1', 12, 92, 15);
        if (s.get('TRANSPONDER IDENT:1', 'bool')) lbl('ID', 12, 60, 17); continue;
      }
      const k = KINDS[i], f = (v: number): string => (i === 4 ? v : v / 1000).toFixed(k.dec), st = this.sto[i], storing = now - st.t < STO, all = i === 4 ? '1888.8' : i > 1 ? '188.88' : '188.888';
      seg7(ctx, test ? all : f(this.khz(i, true)), X, y + 13, 34, col); lbl('ACT', 6, 30, 13); if (this.direct[i] && blink) lbl('>', 32, 30, 15);
      if (test || !this.direct[i]) seg7(ctx, test ? all : f(this.khz(i, false)), X, y + 64, 34, col); else seg7(ctx, '-----', X, y + 64, 34, col);
      if (storing) { if (blink) lbl(`CH ${st.n}`, 4, 80, 14); } else if (this.chan[i]) lbl(`M ${this.chan[i]}`, 6, 80, 14); else if (!this.direct[i]) lbl('PRE', 6, 80, 13);
      if (i > 1 && i < 4 && radioMode(s, i) === 2) lbl('HLD', 6, 55, 13); if (i < 2 && radioMode(s, i) === 2) lbl('SQ', 6, 55, 13); if (i === 4 && radioMode(s, i) !== 2) lbl(radioMode(s, i) === 1 ? 'ANT' : 'BFO', 6, 55, 13);
    }
  }
}
