import { computer, fgcOk, pressAlt, pressAltSel, pressClimb, pressDescent, pressIas, pressNav, pressVs, wheel } from '../autoflight';
import { C, Ctx, HitMap, Unit, circle, clamp, line, rad, text } from '../draw';
import { night, panelLevel } from '../lamp';
import { BRG_SRC, apModes, dcpOk, heading, nav, powered, receiver } from '../nav';
import { LV, RANGES, Sim, WX_RANGES } from '../sim';

const bool = (s: Sim, n: string): boolean => s.get(n, 'bool') > 0;

interface PanelTheme {
  k: number; q: number; plate: string; plateDark: string; keyFill: string; keyBorder: string;
  apFrame: string; lampOff: string; legend: string; knobFill: string; knobRim: string; knobCap: string;
  arrow: string; pushTxt: string; wheelSlot: [string, string];
}

function panelTheme(s: Sim, side: 1 | 2 = 1): PanelTheme {
  const k = night(s), q = panelLevel(s, side);
  const mix = (a: number, b: number): number => Math.round(a * (1 - k) + b * k);
  const bg = (day: [number, number, number], ngt: [number, number, number]): string => `rgb(${day.map((c, i) => mix(c, ngt[i])).join(',')})`;
  const bl = (r: number, g: number, b: number, base = 232): string =>
    `rgb(${mix(base, Math.round(24 + r * q))},${mix(base, Math.round(20 + g * q))},${mix(base, Math.round(16 + b * q))})`;
  return {
    k, q,
    plate: bg([58, 61, 66], [5, 5, 6]),
    plateDark: bg([38, 40, 44], [4, 4, 5]),
    keyFill: bg([25, 25, 25], [8, 8, 10]),
    keyBorder: bg([85, 85, 85], [Math.round(18 + 68 * q), Math.round(15 + 46 * q), Math.round(11 + 22 * q)]),
    apFrame: bg([201, 200, 194], [Math.round(22 + 102 * q), Math.round(18 + 70 * q), Math.round(13 + 34 * q)]),
    lampOff: bg([44, 44, 44], [12, 12, 13]),
    legend: bl(230, 174, 92, 232),
    knobFill: bg([16, 16, 16], [6, 6, 7]),
    knobRim: bg([102, 102, 102], [Math.round(18 + 74 * q), Math.round(15 + 50 * q), Math.round(11 + 24 * q)]),
    knobCap: bg([42, 42, 42], [13, 13, 15]),
    arrow: bl(200, 150, 78, 187),
    pushTxt: bl(220, 166, 88, 221),
    wheelSlot: [bg([42, 42, 42], [13, 13, 14]), bg([58, 58, 58], [21, 19, 17])],
  };
}

function panelKey(ctx: Ctx, t: PanelTheme, x: number, y: number, w: number, h: number, legend: string, lit: boolean, litColor = C.green, size = 16): void {
  ctx.fillStyle = t.keyFill; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = t.keyBorder; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = lit ? litColor : t.lampOff; ctx.fillRect(x + w * 0.2, y + 5, w * 0.6, 5);
  text(ctx, legend, x + w / 2, y + h / 2 + 5, t.legend, size, 'center');
}

/** Knob seen from the front, its pointer at `deg` from the top (null = none). */
function dial(ctx: Ctx, t: PanelTheme, cx: number, cy: number, r: number, deg: number | null, cap = 0.62): void {
  circle(ctx, cx, cy, r, t.knobFill, true); circle(ctx, cx, cy, r, t.knobRim, false, 2); circle(ctx, cx, cy, r * cap, t.knobCap, true); circle(ctx, cx, cy, r * cap, t.knobRim, false, 1.5);
  if (deg !== null) { const a = rad(deg); line(ctx, cx + Math.sin(a) * r * 0.25, cy - Math.cos(a) * r * 0.25, cx + Math.sin(a) * r * 0.98, cy - Math.cos(a) * r * 0.98, t.legend, 3.5); }
}
/** Push button with one or two lines; down = latched in. */
function push(ctx: Ctx, t: PanelTheme, cx: number, cy: number, w: number, h: number, legend: string, size: number, down = false): void {
  ctx.fillStyle = down ? t.knobCap : t.keyFill; ctx.fillRect(cx - w / 2, cy - h / 2, w, h); ctx.strokeStyle = down ? t.legend : t.keyBorder; ctx.lineWidth = 2.5; ctx.strokeRect(cx - w / 2 + 1, cy - h / 2 + 1, w - 2, h - 2);
  const q = legend.split('|'); q.forEach((l, i) => text(ctx, l, cx, cy + (i - (q.length - 1) / 2) * size * 1.1 + 1, t.legend, size, 'center'));
}
function screw(ctx: Ctx, t: PanelTheme, x: number, y: number, r = 10): void { circle(ctx, x, y, r, t.plateDark, true); circle(ctx, x, y, r, t.keyBorder, false, 1.5); line(ctx, x - r * 0.6, y + r * 0.5, x + r * 0.6, y - r * 0.5, t.keyBorder, 2.5); }

/** x of the annunciators of the flight control panel, in pixels: [legend, x, colour]. */
const A1: [string, number, string][] = [['TRIM', 30, C.white], ['TRIM', 72, C.red], ['HDG', 115, C.green], ['NAV', 152, C.green], ['ARM', 188, C.white], ['DR', 224, C.green], ['APPR', 264, C.green], ['ARM', 303, C.white], ['B/C', 340, C.green], ['SR', 373, C.green], ['1/2φ', 409, C.green], ['AP', 487, C.red]];
const A2: [string, number, string][] = [['YAW', 29, C.green], ['DIS', 65, C.amber], ['ALT', 101, C.green], ['ALT', 156, C.green], ['ARM', 192, C.white], ['VS', 227, C.green], ['GS', 259, C.green], ['ARM', 294, C.white], ['IAS', 330, C.green], ['GA', 362, C.green], ['DSC', 395, C.green], ['CLM', 429, C.green], ['AP', 460, C.green], ['DIS', 488, C.amber]];

/**
 * Flight control panel of the glareshield (512 x 192), one per pilot: two lines of annunciators, ten mode keys and the TEST button. The servos, half bank, soft ride, the turn knob and the
 * vertical trim switch are on the autopilot panel of the aft pedestal; as a shortcut the mouse wheel over this panel is that switch. Both panels show the computer in use.
 */
export class ApPanel implements Unit {
  private readonly hits = new HitMap();
  private readonly keys: { x: number; y: number; label: string; act: () => void }[];
  private trim = NaN; private trimAt = -1e9;

  constructor(private readonly sim: Sim) {
    const s = sim, F: [string, () => void][] = [
      ['HDG', () => s.key('AP_PANEL_HEADING_HOLD')], ['NAV', () => pressNav(s, 'AP_NAV1_HOLD')], ['APPR', () => pressNav(s, 'AP_APR_HOLD')], ['B/C', () => s.key('AP_BC_HOLD')], ['CLIMB', () => pressClimb(s)],
      ['ALT', () => pressAlt(s)], ['ALT SEL', () => pressAltSel(s)], ['VS', () => pressVs(s)], ['IAS', () => pressIas(s)], ['DSC', () => pressDescent(s)],
    ];
    this.keys = F.map(([label, act], i) => ({ x: 44 + (i % 5) * 78, y: i < 5 ? 68 : 130, label, act: () => { if (this.alive()) act(); } }));
    for (const b of this.keys) this.hits.add(b.x, b.y, 64, 50, () => b.act());
    // on the ground a push starts the test and another ends it; in the air it lasts while the button is held, here 3 s
    this.hits.add(430, 62, 50, 52, () => { const latch = bool(s, 'SIM ON GROUND') && !bool(s, 'L:EMB120_FCP_TEST'); s.setL('EMB120_FCP_TEST', latch ? 1 : 0); s.setL('EMB120_FCP_TEST_T', bool(s, 'SIM ON GROUND') && !latch ? 0 : s.get('E:SIMULATION TIME', 'second')); });
  }
  private alive(): boolean { return powered(this.sim, 'dc2') && fgcOk(this.sim, computer(this.sim)); }

  click(x: number, y: number): void { this.hits.hit(x, y); }
  wheel(_x: number, _y: number, dir: number): void { wheel(this.sim, dir); }
  /** The solid keys of both panels: K0 to K9 in the order of the drawing, TST. */
  key(id: string): void { if (id === 'TST') this.hits.hit(455, 88); else this.keys[Number(id.slice(1))]?.act(); }

  /** Which lights are on: the names of the first line, then of the second, in the order of A1 and A2. */
  lit(): boolean[] {
    const s = this.sim, m = apModes(s), slow = s.now() % 800 < 500, t0 = s.get('L:EMB120_FCP_TEST_T', 'number'), dt = t0 > 0 ? s.get('E:SIMULATION TIME', 'second') - t0 : 1e9, k = computer(s);
    const trimPct = s.get('ELEVATOR TRIM PCT', 'percent'); if (Math.abs(trimPct - this.trim) > 0.02) this.trimAt = s.now(); this.trim = trimPct;
    const nose = m.ap && s.now() - this.trimAt < 700 && s.now() > 1000, trimBad = bool(s, 'L:EMB120_TRIM_FAIL'), apBad = bool(s, 'L:EMB120_AP_FAIL'), latch = bool(s, 'L:EMB120_FCP_TEST');
    if (dt < 3) return [...A1, ...A2].map(() => true);
    if (latch) return [false, trimBad, ...A1.slice(3).map(() => false), apBad, ...A2.map(([n]) => n === 'GA')];   // the test holds GA alone: no fault
    const nav1 = m.lat === 'VOR' || m.lat === 'LNAV', navArm = m.latArm === 'VOR' || m.latArm === 'LNAV', bc = m.lat === 'BC', loc = m.lat === 'LOC', ok = nav(s, k).valid, air = s.get('L:EMB120_ADC_FAIL', 'bool') <= 0, att = s.get('L:EMB120_AHRS_FAIL', 'bool') <= 0;
    const f = (v: boolean, good: boolean): boolean => v && (good || slow), pup = bool(s, 'L:EMB120_AP_PUP'), alts = m.altArm && f(true, !m.altMiss && att), sync = bool(s, 'L:EMB120_AP_SYNC');
    return [
      nose, trimBad, f(m.lat === 'HDG', att), f(nav1 || navArm, ok && att), navArm, nav1 && m.lat === 'VOR' && ok && !nav(s, k).toFrom, f(loc || bc, ok && att), m.latArm === 'LOC', bc, m.sr, m.halfBank, apBad,
      m.yd || (pup && slow), (bool(s, 'L:EMB120_YD_DISC_ALERT') && slow) || (sync && m.yd) || (pup && slow), f(m.vert === 'ALT', air && att), alts, alts, f(m.vert === 'VS', air && att), f(m.vert === 'GS', nav(s, k).gs && att), m.vertArm === 'GS',
      f(m.vert === 'IAS', air && att), f(m.vert === 'GA', att), m.vert === 'DSC', m.vert === 'CLM', (m.ap && !sync) || (pup && slow), (bool(s, 'L:EMB120_AP_DISC_ALERT') && (slow || sync)) || (pup && slow)];
  }

  draw(ctx: Ctx, w: number, h: number): void {
    const s = this.sim, t = panelTheme(s, 1); ctx.fillStyle = t.plate; ctx.fillRect(0, 0, w, h);
    const on = this.alive(), L = this.lit(); ctx.fillStyle = '#060708'; ctx.fillRect(6, 6, 500, 50);
    [...A1, ...A2].forEach(([n, x, col], i) => text(ctx, n, x, i < A1.length ? 20 : 43, on && L[i] ? col : '#26282a', 14.5, 'center'));
    for (const b of this.keys) {
      for (const x of b.x < 50 ? [b.x - 10, b.x + 71] : [b.x + 71]) { ctx.fillStyle = t.keyFill; ctx.fillRect(x - 3, b.y - 2, 6, 54); ctx.strokeStyle = t.keyBorder; ctx.lineWidth = 1.5; ctx.strokeRect(x - 3, b.y - 2, 6, 54); }
      ctx.fillStyle = t.keyFill; ctx.fillRect(b.x, b.y, 64, 50); ctx.strokeStyle = t.apFrame; ctx.lineWidth = t.k > 0.3 ? 2 : 3; ctx.strokeRect(b.x + 1.5, b.y + 1.5, 61, 47); ctx.strokeStyle = t.keyBorder; ctx.lineWidth = 1.5; ctx.strokeRect(b.x + 7, b.y + 8, 50, 34);
      text(ctx, b.label, b.x + 32, b.y + 26, t.legend, b.label.length > 5 ? 11.5 : b.label.length > 4 ? 15 : 18, 'center');
    }
    circle(ctx, 455, 80, 9, t.keyFill, true); circle(ctx, 455, 80, 9, t.legend, false, 2.5); text(ctx, 'TEST', 455, 101, t.legend, 13, 'center'); screw(ctx, t, 17, 100, 13); screw(ctx, t, 495, 100, 13);
  }
}

/** Places of the DCP-85E, pixels. */
const DP = { dh: [82, 65, 26], rdr: [142, 65], fmt: [232, 66, 27], act: [314, 65], sel: [376, 65, 26], ra: [82, 142], dim: [152, 142, 26], xfr: [279, 152], pre: [345, 142], brg: [408, 142] } as const;
/**
 * Display control panel DCP-85E (480 x 192), one per pilot: DH SET (pushed at its centre it is pulled out or in: the DH shows at any height), RDR, format switch, SEL/RNG, the CRS ACT, CRS PRE
 * and BRG menus, CRS XFR, RA TST and the two DIM knobs (outer EADI, inner EHSI). The keys of the course heading panel CHP-85D on the pedestal come here too, as H:EMB120_DCP_<key>.
 */
export class Dcp implements Unit {
  private readonly hits = new HitMap();
  private preLast = 1; private brgLast = 1; private from = 0;   // last preselected source and bearing source; what the menu opened with
  constructor(private readonly sim: Sim, private readonly side: number) {
    const s = sim, h = this.hits, on = (f: () => void) => (): void => { if (dcpOk(s, side)) f(); }, step = (f: (d: number) => void) => (d: number): void => { if (dcpOk(s, side)) f(d); };
    const box = (p: readonly [number, number], w: number, k: number, f: () => void): void => h.add(p[0] - w / 2, p[1] - k / 2, w, k, on(f));
    h.knob(DP.dh[0], DP.dh[1], DP.dh[2], step((d) => s.setL(LV.dh(side), clamp(this.L(LV.dh(side)) + d * 10, 0, 990))), on(() => s.setL(LV.dhPull(side), this.L(LV.dhPull(side)) ? 0 : 1)));
    box(DP.rdr, 38, 40, () => s.setL(LV.ehsiRdr(side), this.L(LV.ehsiRdr(side)) ? 0 : 1));
    h.add(172, 26, 34, 30, on(() => s.setL(LV.ehsiFormat(side), 0))); h.add(212, 8, 40, 28, on(() => s.setL(LV.ehsiFormat(side), 1))); h.add(260, 26, 34, 30, on(() => s.setL(LV.ehsiFormat(side), 2)));
    h.knob(DP.fmt[0], DP.fmt[1], DP.fmt[2], step((d) => s.setL(LV.ehsiFormat(side), clamp(this.L(LV.ehsiFormat(side)) + d, 0, 2))));
    box(DP.act, 38, 44, () => this.menu(1)); box(DP.pre, 38, 44, () => this.menu(2)); box(DP.brg, 44, 40, () => this.menu(3)); box(DP.xfr, 40, 26, () => this.transfer());
    h.knob(DP.sel[0], DP.sel[1], DP.sel[2], step((d) => this.select(d)));
    box(DP.ra, 44, 42, () => s.setL(LV.raTest(side), s.get('E:SIMULATION TIME', 'second')));
    const dim = (k: string): ((d: number) => void) => step((d) => s.setL(k, clamp(Math.round((this.L(k) - d * 0.1) * 10) / 10, 0, 1)));
    h.knob(DP.dim[0], DP.dim[1], 12, dim(LV.dimH(side))); h.knob(DP.dim[0], DP.dim[1], DP.dim[2], dim(LV.dimA(side)));
  }
  private L(n: string): number { return this.sim.get(`L:${n}`, 'number'); }
  private get pre(): number { const v = this.L(LV.crsPre(this.side)) - 1; return v >= 0 && v !== this.L(LV.navSource(this.side)) ? v : -1; }

  /** CRS ACT, CRS PRE and BRG: the first push opens the menu, SEL moves the box, the second takes the choice; PRE and BRG pushed again without a new choice take the source off, or bring the last one back. */
  private menu(m: 1 | 2 | 3): void {
    const s = this.sim, side = this.side, open = this.L(LV.menu(side)), sel = this.L(LV.menuSel(side)), brg = this.L(LV.brg(side)) - 1;
    if (open !== m) { this.from = m === 1 ? this.L(LV.navSource(side)) : m === 2 ? (this.pre >= 0 ? this.pre : this.preLast) : brg >= 0 ? brg : this.brgLast - 1; s.setL(LV.menuSel(side), this.from); s.setL(LV.menu(side), m); return; }
    s.setL(LV.menu(side), 0);
    if (m === 1) { s.setL(LV.navSource(side), sel); return; }
    const same = sel === this.from;
    if (m === 2) { const off = same && this.pre >= 0; s.setL(LV.crsPre(side), off ? 0 : sel + 1); this.preLast = sel; if (off) s.setL(LV.crsCtl(side), 0); } else { s.setL(LV.brg(side), same && brg >= 0 ? 0 : sel + 1); this.brgLast = sel + 1; }
  }
  /** CRS XFR: the preselected course becomes the active one; the one that was active goes off the screen and waits under CRS PRE. */
  private transfer(): void {
    const s = this.sim, side = this.side, p = this.pre; if (p < 0) return;
    this.preLast = this.L(LV.navSource(side)); s.setL(LV.navSource(side), p); s.setL(LV.crsPre(side), 0); s.setL(LV.crsCtl(side), 0);
  }
  /** SEL/RNG: the box of an open menu, else the range of ARC and MAP while they show no weather. */
  private select(d: number): void {
    const s = this.sim, side = this.side, m = this.L(LV.menu(side));
    if (m > 0) { const n = m === 3 ? BRG_SRC.length : 3; s.setL(LV.menuSel(side), (this.L(LV.menuSel(side)) + d + n) % n); return; }
    if (this.L(LV.ehsiFormat(side)) > 0 && !this.L(LV.ehsiRdr(side))) s.setL(LV.ehsiRange(side), clamp(this.L(LV.ehsiRange(side)) + d, 0, RANGES.length - 1));
  }

  private press(k: string): void {
    const s = this.sim, side = this.side, fmt = this.L(LV.ehsiFormat(side)), dim = (n: string, d: number): void => s.setL(n, clamp(Math.round((this.L(n) + d * 0.1) * 10) / 10, 0, 1));
    const DO: Record<string, () => void> = {
      DHU: () => s.setL(LV.dh(side), clamp(this.L(LV.dh(side)) + 10, 0, 990)), DHD: () => s.setL(LV.dh(side), clamp(this.L(LV.dh(side)) - 10, 0, 990)), DHP: () => s.setL(LV.dhPull(side), this.L(LV.dhPull(side)) ? 0 : 1),
      RDR: () => s.setL(LV.ehsiRdr(side), this.L(LV.ehsiRdr(side)) ? 0 : 1), FMTU: () => s.setL(LV.ehsiFormat(side), clamp(fmt + 1, 0, 2)), FMTD: () => s.setL(LV.ehsiFormat(side), clamp(fmt - 1, 0, 2)), FMTC: () => s.setL(LV.ehsiFormat(side), (fmt + 1) % 3),
      ACT: () => this.menu(1), PRE: () => this.menu(2), BRG: () => this.menu(3), XFR: () => this.transfer(), SELU: () => this.select(1), SELD: () => this.select(-1), RA: () => s.setL(LV.raTest(side), s.get('E:SIMULATION TIME', 'second')),
      AU: () => dim(LV.dimA(side), -1), AD: () => dim(LV.dimA(side), 1), HU: () => dim(LV.dimH(side), -1), HD: () => dim(LV.dimH(side), 1),
    };
    DO[k]?.();
  }

  /** Course heading panel: CRS1U CRS1D CRS1P (push: direct to), CTL1, NAV1, ET1, the same with 2, and HDGU HDGD HDGP (push: sync). */
  key(id: string): void {
    const s = this.sim, side = this.side; if (!dcpOk(s, side)) return;
    const own = /^([12])([A-Z]+)$/.exec(id); if (own) { if (Number(own[1]) === side) this.press(own[2]); return; }   // the keys and knobs of the display control panel itself
    if (id.startsWith('HDG')) { if (side === (dcpOk(s, 1) ? 1 : 2)) { if (id === 'HDGP') s.key('HEADING_BUG_SET', Math.round(heading(s)) || 360); else s.key(id === 'HDGU' ? 'HEADING_BUG_INC' : 'HEADING_BUG_DEC'); } return; }
    const m = /^(CRS|CTL|NAV|ET)([12])([UDP]?)$/.exec(id); if (!m || Number(m[2]) !== side) return;
    if (m[1] === 'CTL') s.setL(LV.crsCtl(side), this.pre >= 0 && !this.L(LV.crsCtl(side)) ? 1 : 0);
    else if (m[1] === 'NAV') s.setL(LV.navData(side), (this.L(LV.navData(side)) + 1) % 4);
    else if (m[1] === 'ET') { const st = this.L(LV.etState(side)), t = s.get('E:SIMULATION TIME', 'second'); s.setL(LV.etTime(side), st === 0 ? t : st === 1 ? t - this.L(LV.etTime(side)) : 0); s.setL(LV.etState(side), (st + 1) % 3); }
    else {
      const src = this.L(LV.crsCtl(side)) > 0 && this.pre >= 0 ? this.pre : this.L(LV.navSource(side)), rx = receiver(side, src); if (!rx) return;   // the long range navigation gives its own course
      if (m[3] === 'P') { const n = nav(s, side, src); if (n.valid && !n.loc) s.key(`VOR${rx}_SET`, (Math.round(s.get(`NAV RADIAL:${rx}`, 'degrees') + 180) % 360 + 360) % 360); } else s.key(`VOR${rx}_OBI_${m[3] === 'U' ? 'INC' : 'DEC'}`);
    }
  }

  click(x: number, y: number): void { this.hits.hit(x, y); }
  wheel(x: number, y: number, dir: number): void { this.hits.wheel(x, y, dir); }

  /** The panel is solid since 0.8.41 (tools/finish/kit42.py); nothing of it is drawn here. */
  draw(ctx: Ctx, w: number, h: number): void { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); }
}

/** Marks of the rotary switches of the WXP-85: [legend, x, y] around the knob. */
const WM: [string, number, number][] = [['OFF', 28, 82], ['STBY', 30, 62], ['TEST', 56, 44], ['NORM', 116, 44], ['WX', 137, 61], ['MAP', 144, 82]], WR: [string, number, number][] = [['10', 630, 82], ['25', 637, 61], ['50', 664, 44], ['100', 712, 44], ['200', 739, 61], ['300', 746, 82]];
/**
 * Weather radar panel WXP-85 (768 x 160), under the MFD: MODE, TGT, GAIN (five positions), HLD, TILT (+-15 deg), STB (pushed in = stabilization off) and RANGE. What they do is in radar.ts.
 */
export class Wxp implements Unit {
  private readonly hits = new HitMap();
  constructor(private readonly sim: Sim) {
    const s = sim, L = (n: string): number => s.get(`L:${n}`, 'number'), flip = (n: string) => (): void => s.setL(n, L(n) > 0 ? 0 : 1), turn = (n: string, lo: number, hi: number, k = 1) => (d: number): void => s.setL(n, clamp(L(n) + d * k, lo, hi));
    WM.forEach(([, x, y], i) => this.hits.add(x - 20, y - 9, 40, 18, () => s.setL(LV.wxMode, i))); WR.forEach(([, x, y], i) => this.hits.add(x - 18, y - 9, 36, 18, () => s.setL(LV.wxRange, i)));
    this.hits.knob(86, 100, 38, turn(LV.wxMode, 0, 5)); this.hits.knob(286, 100, 38, turn(LV.wxGain, 0, 4, -1)); this.hits.knob(490, 100, 38, turn(LV.wxTilt, -15, 15)); this.hits.knob(688, 100, 38, turn(LV.wxRange, 0, WX_RANGES.length - 1));
    this.hits.add(162, 62, 48, 46, flip(LV.wxTgt)); this.hits.add(362, 62, 48, 46, flip(LV.wxHold)); this.hits.add(562, 62, 48, 46, flip(LV.wxStab));
  }
  click(x: number, y: number): void { this.hits.hit(x, y); }
  wheel(x: number, y: number, dir: number): void { this.hits.wheel(x, y, dir); }

  /** Solid since 0.8.41 (tools/finish/kit42.py): its knobs write the same variables. */
  draw(ctx: Ctx, w: number, h: number): void { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); }
}
