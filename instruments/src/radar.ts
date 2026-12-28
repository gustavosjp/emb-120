import { cb } from './breakers';
import { C, Ctx, clamp, rad, text } from './draw';
import { powered } from './nav';
import { LV, Sim, WX_RANGES } from './sim';

/**
 * Weather radar with the WXP-85 panel: modes, 60 s of warm-up, gain, hold, target alert, and what the antenna beam can see with its tilt. The echoes come from
 * the sim's own weather radar picture (radar-image.ts), laid under the canvas of the MFD or EHSI, which is left open in the sector.
 */
export const MODES = ['OFF', 'STBY', 'TEST', 'NORM', 'WX', 'MAP'] as const;
export type Mode = (typeof MODES)[number];
export const WARM = 60;
const L = (s: Sim, n: string): number => s.get(`L:${n}`, 'number');

export const radarPower = (s: Sim): boolean => powered(s, 'dc1') && powered(s, 'ac_ess') && !cb(s, 'J21', 'J22');
export const radarMode = (s: Sim): Mode => (radarPower(s) ? MODES[clamp(Math.round(L(s, LV.wxMode)), 0, 5)] : 'OFF');
/** Transmitting, or drawing its test pattern: a mode is on and the warm-up is over. */
export const radarReady = (s: Sim): boolean => { const t0 = L(s, LV.wxOn); return MODES.indexOf(radarMode(s)) >= 2 && t0 > 0 && s.get('E:SIMULATION TIME', 'second') - t0 >= WARM; };
export const wxRange = (s: Sim): number => WX_RANGES[clamp(Math.round(L(s, LV.wxRange)), 0, WX_RANGES.length - 1)];
/** Keeps the time the warm-up started; the hold is lost with the power. */
export function radarStep(s: Sim): void {
  const on = radarMode(s) !== 'OFF', t = s.get('E:SIMULATION TIME', 'second'), t0 = L(s, LV.wxOn);
  if (!on) { if (t0) s.setL(LV.wxOn, 0); if (L(s, LV.wxHold)) s.setL(LV.wxHold, 0); } else if (!t0 || t0 > t + 1) s.setL(LV.wxOn, t || 1e-3);
}
/** Mode annunciator: alternates with GAIN below the highest gain, and with HOLD. */
export function radarLabel(s: Sim): string {
  const m = radarMode(s); if (m === 'OFF') return '';
  const extra = L(s, LV.wxHold) > 0 ? 'HOLD' : L(s, LV.wxGain) > 0 && (m === 'NORM' || m === 'WX' || m === 'MAP') ? 'GAIN' : '';
  return extra && s.now() % 2000 >= 1000 ? extra : m;
}
/** The yellow T in its box: target alert armed and the radar neither off nor in standby. It would flash for a storm 60 to 160 NM ahead, but a script cannot read the sim's radar picture. */
export const targetBox = (s: Sim): boolean => L(s, LV.wxTgt) > 0 && MODES.indexOf(radarMode(s)) >= 2;
export function drawTarget(c: Ctx, x: number, y: number): void { c.strokeStyle = C.yellow; c.lineWidth = 2; c.strokeRect(x - 11, y - 11, 22, 22); text(c, 'T', x, y + 1, C.yellow, 18, 'center'); }

const HALF_BEAM = 4;      // half the width of the beam of a 12 inch dish, deg [EST]
const TOPS = 45000;       // no echoes above, ft [EST]
/** Height of a ray above the aircraft's level at d NM, ft: angle up, plus the curve of the earth (4/3 radius). */
const ray = (deg: number, d: number): number => d * 6076 * Math.tan(rad(deg)) + 0.662 * d * d;
/** Antenna angle to the horizon at this azimuth: the knob, and with STB off the pitch and bank of the aircraft too. */
export function beamAngle(s: Sim, az: number): number {
  const tilt = L(s, LV.wxTilt); if (L(s, LV.wxStab) <= 0) return tilt;
  return tilt - s.get('PLANE PITCH DEGREES', 'degrees') * Math.cos(rad(az)) + s.get('PLANE BANK DEGREES', 'degrees') * Math.sin(rad(az));
}
/** Distances the beam gives echoes from at this azimuth, NM: weather while it is between the ground and the highest tops; ground (MAP) where it touches it. */
export function seen(s: Sim, az: number, nm: number, ground: boolean): [number, number] {
  const h = Math.max(0, s.get('PLANE ALT ABOVE GROUND', 'feet')), alt = s.get('PLANE ALTITUDE', 'feet'), a = beamAngle(s, az), N = 40; let from = -1, to = 0;
  for (let k = 1; k <= N; k++) {
    const d = (k / N) * nm, low = ray(a - HALF_BEAM, d), high = ray(a + HALF_BEAM, d), ok = ground ? h + low <= 0 && h + high >= -h : alt + low < TOPS && h + high > 0;
    if (ok) { if (from < 0) from = ((k - 1) / N) * nm; to = d; }
  }
  return from < 0 ? [nm, nm] : [ground ? from : 0, to];
}

/** Where a screen shows the radar picture: the unit fills this in at every draw, index.ts puts the picture there. */
export interface WxWindow { cx: number; cy: number; r: number; nm: number; mode: Mode; dim: number }
/**
 * Opens the sector of +-half deg of the canvas for the picture beneath, and closes again what the beam does not reach. TEST draws its colour bands instead, sized for the 25 NM range
 * as the manual says; which band lies where is an estimate.
 */
export function openSector(c: Ctx, s: Sim, cx: number, cy: number, r: number, half: number, nm: number, dim = 1): WxWindow | null {
  if (!radarReady(s)) return null;
  const mode = radarMode(s), a0 = rad(-90 - half), a1 = rad(-90 + half);
  if (mode === 'TEST') {
    c.save(); c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, r, a0, a1); c.closePath(); c.clip();
    for (const [n0, n1, col] of [[4, 8, '#18b030'], [8, 12, '#f0d820'], [12, 16, '#f02828'], [16, 20, '#e040e0'], [20, 23, '#18b030']] as const) { c.strokeStyle = col; c.lineWidth = ((n1 - n0) / nm) * r; c.beginPath(); c.arc(cx, cy, ((n0 + n1) / 2 / nm) * r, a0, a1); c.stroke(); }
    c.restore(); return null;
  }
  c.save(); c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, r, a0, a1); c.closePath(); c.clip(); c.clearRect(cx - r, cy - r, 2 * r, r + 1); c.restore();
  const STEP = 5; c.fillStyle = C.black;
  for (let az = -half; az < half; az += STEP) {
    const [d0, d1] = seen(s, az + STEP / 2, nm, mode === 'MAP'), b0 = rad(az - 90 - 0.2), b1 = rad(az - 90 + STEP + 0.2);
    if (d0 > 0) { c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, (d0 / nm) * r, b0, b1); c.closePath(); c.fill(); }
    if (d1 < nm) { c.beginPath(); c.arc(cx, cy, r + 2, b0, b1); c.arc(cx, cy, (d1 / nm) * r, b1, b0, true); c.closePath(); c.fill(); }
  }
  return { cx, cy, r, nm, mode, dim };
}

/** Rain rates where the colours begin, mm/h: green, yellow, red, magenta. Each step of the gain knob below MAX takes the light echoes away [levels: usual ones of the Collins WXR; gain steps EST]. */
export const levels = (gain: number): number[] => [0.75, 4, 12.7, 50.8].map((v) => v * 2.2 ** gain);
/** Colours of the picture: NORM green, yellow, red; WX the same with red blinking to black once a second, and magenta above it. */
export function echoColors(mode: Mode, gain: number, blink: boolean): [string, number][] {
  const [g, y, r, m] = levels(gain), red = mode === 'WX' && blink ? '#000000ff' : '#f02020ff';
  return [['#00000000', g], ['#10a828ff', y], ['#e8d020ff', r], [red, m], [mode === 'WX' ? '#e030e0ff' : '#f02020ff', m]];
}
