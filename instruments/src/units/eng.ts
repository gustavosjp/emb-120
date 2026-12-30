import { cb } from '../breakers';
import { C, Ctx, Unit, band, circle, clamp, dialAngle, line, needle, rad, text } from '../draw';
import { LAMPS, Lamp, paintDialFace, withLamp } from '../lamp';
import { powered } from '../nav';
import { Sim } from '../sim';

/** One kind of round engine dial (left engine in the left column). */
interface Row {
  label: string;
  unit: string;
  min: number;
  max: number;
  major: number;
  scale?: number;
  read: (s: Sim, i: number) => number;
  fmt: (v: number) => string;
  bands: [number, number, string][];
  redMin?: number;      // lower redline tick (e.g. oil pressure 40 psi)
  redline?: number;
  warnLow?: number;
  startPeak?: number;   // transient start limit dot (e.g. T6 925 C)
  direct?: boolean;
  emerg?: boolean;      // on the emergency buses (T6, torque); the others on DC bus 1 (left) and 2 (right)
  brk?: [string, string];   // breakers, engine 1 and 2
  lamp?: Lamp;          // bulbs at night; default LAMPS.engine
  extra?: (ctx: Ctx, s: Sim, i: number, cx: number, cy: number, r: number, v: number) => void;
}

/** Oil temperature colour: red < -40 or > 115 C, amber -40..45 and 100..115 C, normal 45..100 C. */
export function oilTempColor(temp: number): string {
  if (temp < -40 || temp > 115) return C.red;
  if (temp < 45 || temp > 100) return C.amber;
  return '#d8d4c8';
}

/** Digital readout colour state for an engine/fuel dial against its redlines and amber bands (green wins at shared boundaries like 100 % torque). */
export function dialState(row: Row, v: number, running: boolean): 'red' | 'amber' | 'normal' {
  if (row.redline !== undefined && v > row.redline) return 'red';
  if (row.redMin !== undefined && running && v < row.redMin) return 'red';
  if (row.warnLow !== undefined && v < row.warnLow && (!row.direct || running)) return 'amber';
  if (row.bands.some(([a, b, col]) => col === C.green && v >= a && v <= b)) return 'normal';
  if ((!row.direct || running) && row.bands.some(([a, b, col]) => col === C.amber && v >= a && v <= b)) return 'amber';
  return 'normal';
}

const afArmed = (s: Sim): boolean => s.get('L:EMB120_AFTHR_ARMED', 'bool') > 0;   // overhead-sys.ts

/** Dials on a grid: pixels per pitch and radius; they sit exactly behind the round openings of the panel (cockpit-layout.mjs). */
export interface Grid { rows: Row[]; pitchX: number; pitchY: number; r: number }

/** PW118 real torque %: prefers TURB ENG MAX TORQUE PERCENT:i, falling back to ENG TORQUE:i / 7272 lb.ft. */
export function readTorquePct(s: Sim, i: number): number {
  const pct = s.get(`TURB ENG MAX TORQUE PERCENT:${i}`, 'percent');
  if (pct > 0.5) return pct;
  const ftlb = s.get(`ENG TORQUE:${i}`, 'foot pounds');
  return ftlb > 0 ? (ftlb / 7272) * 100 : pct;
}

/** PW118 real fuel qty (lb): reads legacy Left/Right tanks with fallback to modern FUELSYSTEM tanks and Jet-A 6.7 lb/gal. */
export function fuelQtyLb(s: Sim, i: number): number {
  const t0 = s.get('L:EMB120_FP_TEST_T', 'number'); if (t0 > 0 && s.get('E:SIMULATION TIME', 'second') - t0 < 5) return 3000;   // test button of the fueling panel: to full scale
  let gal = s.get(i === 1 ? 'FUEL LEFT QUANTITY' : 'FUEL RIGHT QUANTITY', 'gallons');
  if (gal <= 0) gal = s.get(`FUELSYSTEM TANK QUANTITY:${i}`, 'gallons');
  const ppg = s.get('FUEL WEIGHT PER GALLON', 'pounds') || 6.7;
  return gal * ppg;
}

/** Main panel: five pairs, 416 x 1024, 3200 px per metre (T6, torque, NH, NP, oil), calibrated to PW118. */
export const ENGINE: Grid = { pitchX: 211, pitchY: 204.8, r: 92, rows: [
  {
    brk: ['E1', 'E2'], emerg: true, label: 'T6', unit: '°C x100', min: 200, max: 1200, major: 100, scale: 100,
    read: (s, i) => s.get(`TURB ENG ITT:${i}`, 'celsius'),
    fmt: (v) => v.toFixed(0),
    bands: [[400, 800, C.green], [800, 816, C.amber]],
    redline: 816,
    startPeak: 925,
  },
  {
    brk: ['E3', 'E4'], lamp: LAMPS.torque, emerg: true, label: 'TORQUE', unit: '% x10', min: 0, max: 120, major: 10, scale: 10,
    read: (s, i) => (s.get(`L:EMB120_SW_AFT${i}`, 'number') > 0 && afArmed(s) ? 75 : readTorquePct(s, i)),   // an autofeather TEST button puts 75 % on its needle
    fmt: (v) => v.toFixed(0),
    bands: [[0, 100, C.green], [100, 110, C.amber]],
    redline: 110,
    extra: (ctx, s, i, cx, cy, r) => {
      const fault = s.get(`L:EMB120_EEC_FAULT_${i}`, 'bool') > 0 || s.get(`L:EMB120_EEC_OFF_${i}`, 'bool') > 0;
      const eecSw = s.get(`L:EMB120_ELEC_READY`, 'bool') > 0 ? s.get(`L:EMB120_SW_EEC${i}`, 'number') : 1;
      const mode = fault ? 0 : eecSw;
      if (mode === 0) text(ctx, 'MAN', cx, cy - r * 0.34, C.amber, 12, 'center');
      else text(ctx, ['', 'TO', 'CL', 'CR'][mode] ?? 'TO', cx, cy - r * 0.34, '#7d9e82', 11, 'center');
      if (!afArmed(s)) return;
      const tq = readTorquePct(s, i);
      const act = tq > 62;
      text(ctx, 'AF', cx - r * 0.45, cy + r * 0.30, act ? C.green : C.amber, 13, 'center');
    },
  },
  {
    brk: ['E7', 'E8'], label: 'NH', unit: '% x10', min: 0, max: 110, major: 10, scale: 10,
    read: (s, i) => s.get(`TURB ENG N1:${i}`, 'percent'),
    fmt: (v) => v.toFixed(1),
    bands: [[62, 100, C.green]],
    redline: 100,
  },
  {
    brk: ['E5', 'E6'], label: 'NP', unit: '% RPM', min: 30, max: 130, major: 10,
    read: (s, i) => (s.get(`PROP RPM:${i}`, 'rpm') / 1300) * 100 - s.get(`L:EMB120_NP_DIP_${i}`, 'number'),   // dip: propeller tests, overhead-sys.ts
    fmt: (v) => v.toFixed(0),
    // scale 30..130 as drawn in the manual; below it (feathered, about 20 %) the needle rests on its stop. Green 50..100 %, redline 100 %
    bands: [[50, 100, C.green]],
    redline: 100,
    extra: (ctx, s, i, cx, cy, r) => {
      const fthr = s.get(`PROP FEATHERED:${i}`, 'bool') > 0 || s.get(`PROP BETA:${i}`, 'degrees') > 65;
      if (fthr) text(ctx, 'FTHR', cx - r * 0.42, cy + r * 0.26, C.amber, 12, 'center');
    },
  },
  {
    brk: ['E13', 'E14'], label: 'OIL', unit: 'PSI', min: 0, max: 100, major: 20,
    read: (s, i) => s.get(`GENERAL ENG OIL PRESSURE:${i}`, 'psi'),
    fmt: (v) => v.toFixed(0),
    // red min 40, amber 40..55 & 65..70, green 55..65, red max 70
    bands: [[40, 55, C.amber], [55, 65, C.green], [65, 70, C.amber]],
    redMin: 40,
    redline: 70,
    warnLow: 40,
    direct: true,
    extra: (ctx, s, i, cx, cy, r) => {
      const temp = s.get(`GENERAL ENG OIL TEMPERATURE:${i}`, 'celsius');
      text(ctx, `${temp.toFixed(0)}°C`, cx - r * 0.46, cy + r * 0.20, oilTempColor(temp), 14, 'center');
    },
  },
] };

/** Centre console: fuel flow over fuel quantity, 424 x 424. */
export const FUEL: Grid = { pitchX: 211, pitchY: 211, r: 92, rows: [
  {
    brk: ['F31', 'F32'], label: 'FUEL FLOW', unit: 'PPH x100', min: 0, max: 1200, major: 100, scale: 100,
    read: (s, i) => s.get(`TURB ENG FUEL FLOW PPH:${i}`, 'pounds per hour') || s.get(`ENG FUEL FLOW PPH:${i}`, 'pounds per hour'),
    fmt: (v) => v.toFixed(0),
    bands: [],
  },
  {
    brk: ['F29', 'F30'], lamp: LAMPS.qty, label: 'FUEL QTY', unit: 'LB x1000', min: 0, max: 3000, major: 500, scale: 1000,
    read: fuelQtyLb,
    fmt: (v) => (Math.round(v / 10) * 10).toFixed(0),
    bands: [[0, 300, C.amber]],
    warnLow: 300,
  },
] };

export class Dials implements Unit {
  constructor(private readonly sim: Sim, private readonly g: Grid) {}

  draw(ctx: Ctx, w: number, h: number): void {
    ctx.fillStyle = '#040405'; ctx.fillRect(0, 0, w, h);
    const s = this.sim, { rows, pitchX, pitchY, r } = this.g;
    const live = { emerg: [powered(s, 'emerg1'), powered(s, 'emerg2')], dc: [powered(s, 'dc1'), powered(s, 'dc2')] };
    rows.forEach((row, k) => withLamp(s, row.lamp ?? LAMPS.engine, (face, night, glowAmt, q) => {
      const cy = h / 2 + (k - (rows.length - 1) / 2) * pitchY, ang = (v: number): number => dialAngle(v, row.min, row.max, -140, 110);
      for (const e of [1, 2]) {
        const cx = w / 2 + (e === 1 ? -0.5 : 0.5) * pitchX;
        paintDialFace(ctx, cx, cy, r, face([6, 6, 7]), glowAmt);
        for (const [a, b, c] of row.bands) band(ctx, cx, cy, r - 12, ang(a), ang(b), c, 5);
        for (let v = row.min, i = 0; v <= row.max + 1e-6; v += row.major / 5, i++) {
          const a = rad(ang(v)), mj = i % 5 === 0, l = mj ? 14 : 8;
          line(ctx, cx + Math.sin(a) * (r - 8), cy - Math.cos(a) * (r - 8), cx + Math.sin(a) * (r - 8 - l), cy - Math.cos(a) * (r - 8 - l), C.white, mj ? 3 : 1.5);
          if (mj && (row.max - row.min) / row.major <= 6 || mj && i % 10 === 0) text(ctx, String(+(v / (row.scale ?? 1)).toFixed(1)), cx + Math.sin(a) * (r - 33), cy - Math.cos(a) * (r - 33), C.white, 17, 'center');
        }
        if (row.redMin !== undefined) {
          const a = rad(ang(row.redMin));
          line(ctx, cx + Math.sin(a) * (r - 3), cy - Math.cos(a) * (r - 3), cx + Math.sin(a) * (r - 22), cy - Math.cos(a) * (r - 22), C.red, 4);
        }
        if (row.redline !== undefined) {
          const a = rad(ang(row.redline));
          line(ctx, cx + Math.sin(a) * (r - 3), cy - Math.cos(a) * (r - 3), cx + Math.sin(a) * (r - 22), cy - Math.cos(a) * (r - 22), C.red, 4);
        }
        if (row.startPeak !== undefined) {
          const a = rad(ang(row.startPeak));
          const sx = cx + Math.sin(a) * (r - 12), sy = cy - Math.cos(a) * (r - 12);
          circle(ctx, sx, sy, 4, C.red, true);
        }
        text(ctx, row.label, cx + 8, cy + 22, C.white, 14, 'center');
        text(ctx, row.unit, cx + 8, cy + 37, C.grey, 10, 'center');
        if (row.brk && cb(s, row.brk[e - 1])) continue;
        if (!live[row.emerg ? 'emerg' : 'dc'][e - 1] && !row.direct) continue;    // electrical gauges park without power
        const v = row.read(s, e);
        const running = s.get(`TURB ENG N1:${e}`, 'percent') > 50;
        const st = dialState(row, v, running);
        if (night) {   // backlit drum strip: warm incandescent amber glow scaled by PANEL dimmer, dark digits
          const d = 0.25 + 0.75 * q, strip = st === 'red' ? [216, 92, 66] : st === 'amber' ? [224, 154, 56] : [208, 146, 76];
          ctx.fillStyle = `rgb(${strip.map((c) => Math.round(c * d)).join(',')})`; ctx.fillRect(cx - 34, cy + r * 0.66 - 12, 68, 23);
          ctx.fillStyle = '#180c04'; ctx.font = 'bold 21px "Roboto Mono", "Consolas", "DejaVu Sans Mono", monospace';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(row.fmt(v), cx, cy + r * 0.66);
        } else text(ctx, row.fmt(v), cx, cy + r * 0.66, st === 'red' ? C.red : st === 'amber' ? C.amber : '#d8d4c8', 21, 'center');
        row.extra?.(ctx, s, e, cx, cy, r, v);
        needle(ctx, cx, cy, ang(clamp(v, row.min, row.max)), r - 20, C.white, 5, 12);
        circle(ctx, cx, cy, 8, '#26282b', true);
      }
    }));
  }
}
