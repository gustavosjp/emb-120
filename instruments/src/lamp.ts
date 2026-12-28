import { cb } from './breakers';
import { Ctx, rad, setInk } from './draw';
import { powered } from './nav';
import { Sim } from './sim';

/** Integral lighting of a round instrument at night: colour of its markings and the warm incandescent glow of its face. */
export interface Lamp { ink: [number, number, number]; face: [number, number, number] }

/** Cohesive tungsten bulb palette calibrated to the night cockpit (subtle bulb-to-bulb temperature variation without flat orange discs). */
export const LAMPS = {
  asi1: { ink: [255, 224, 180], face: [34, 22, 14] }, alt1: { ink: [255, 232, 198], face: [32, 23, 17] },
  vsi1: { ink: [255, 210, 148], face: [44, 26, 12] }, rmi1: { ink: [255, 214, 154], face: [38, 23, 12] },
  asi2: { ink: [244, 236, 208], face: [27, 25, 19] }, alt2: { ink: [255, 216, 168], face: [40, 23, 13] },
  vsi2: { ink: [255, 220, 176], face: [36, 23, 14] }, rmi2: { ink: [242, 234, 198], face: [29, 25, 17] },
  engine: { ink: [255, 216, 164], face: [32, 20, 11] }, torque: { ink: [255, 206, 140], face: [36, 22, 10] },
  qty: { ink: [255, 212, 152], face: [38, 23, 12] }, warm: { ink: [255, 214, 158], face: [34, 21, 12] },
} as const satisfies Record<string, Lamp>;

let seen = false;
/** 0 by day, 0.55 at dusk and dawn, 1 at night. E:TIME OF DAY: 0 dawn, 1 day, 2 dusk, 3 night; a 0 before any other value may only mean "not readable". */
export function night(s: Sim): number {
  const t = s.get('E:TIME OF DAY', 'enum');
  if (t > 0) seen = true;
  return t === 3 ? 1 : t === 2 || (t === 0 && seen) ? 0.55 : 0;
}

/** Level of the panel dimmer (0.06 residual ambient floor .. 0.94 full BRT), from PANEL L/R on the glareshield or PANEL LT on the overhead. */
export function panelLevel(s: Sim, side: 1 | 2 | 'ovh' = 1): number {
  if (!powered(s, 'emerg1')) return 0.06;
  if (side === 'ovh') return Math.max(0.06, 0.94 * Math.max(0, Math.min(1, s.get('L:EMB120_PANEL_BRT', 'number'))));
  if (cb(s, side === 2 ? 'A24' : 'A23')) return 0.06;
  return Math.max(0.06, 0.94 * Math.max(0, Math.min(1, s.get(`L:EMB120_LT_PANEL_${side === 2 ? 'R' : 'L'}`, 'number'))));
}

/** Scales an RGB hex colour down at night for dead-front unlit annunciator caps (unchanged by day, ~15 % at night). */
export function deadFront(hex: string, k: number, floor = 0.15): string {
  if (k <= 0 || hex[0] !== '#') return hex;
  const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex, f = 1 - (1 - floor) * k;
  const c = [0, 1, 2].map((i) => Math.round(parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16) * f));
  return `rgb(${c.join(',')})`;
}

/**
 * CoherentGT-safe round instrument dial background (no createRadialGradient: MSFS renders radial gradients black):
 * recessed bezel shadow rings + upper incandescent wedge-bulb wash + subtle warm inner rim reflection at night.
 */
export function paintDialFace(ctx: Ctx, cx: number, cy: number, r: number, dialCol: string, nightGlow = 0): void {
  ctx.fillStyle = dialCol;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  for (const [f, w, a] of [[0.96, 0.08, 0.22], [0.90, 0.14, 0.14], [0.82, 0.20, 0.09], [0.72, 0.24, 0.05]]) {
    ctx.strokeStyle = `rgba(0,0,0,${a})`; ctx.lineWidth = Math.max(1.5, r * w);
    ctx.beginPath(); ctx.arc(cx, cy, r * f, 0, Math.PI * 2); ctx.stroke();
  }
  if (nightGlow > 0.03) {
    for (const [rf, wf, a, s0, s1] of [[0.76, 0.42, 0.065, -152, -28], [0.86, 0.24, 0.085, -142, -38], [0.93, 0.12, 0.10, -132, -48]]) {
      ctx.strokeStyle = `rgba(255,186,102,${(a * nightGlow).toFixed(3)})`; ctx.lineWidth = Math.max(1.5, r * wf);
      ctx.beginPath(); ctx.arc(cx, cy, r * rf, rad(s0), rad(s1)); ctx.stroke();
    }
    ctx.strokeStyle = `rgba(255,194,116,${(0.15 * nightGlow).toFixed(3)})`; ctx.lineWidth = Math.max(1.5, r * 0.028);
    ctx.beginPath(); ctx.arc(cx, cy, r - Math.max(1, r * 0.018), 0, Math.PI * 2); ctx.stroke();
  }
}

/** Draws with every colour of the drawing helpers seen under this lamp; by day nothing changes. */
export function withLamp(
  s: Sim,
  lamp: Lamp,
  f: (face: (day: [number, number, number]) => string, lit: boolean, glowAmt: number, dimmer: number) => void,
  side: 1 | 2 | 'ovh' = 1,
): void {
  const k = night(s), q = panelLevel(s, side), glowAmt = k * q;
  const was = setInk(k > 0 ? lamp.ink.map((c) => 1 - k + (k * Math.max(0.18, q) * c) / 255) : null);
  try {
    f((d) => `rgb(${d.map((c, i) => Math.round(c * (1 - k) + lamp.face[i] * q * k)).join(',')})`, k > 0.5 && q > 0.2, glowAmt, q);
  } finally { setInk(was); }
}
