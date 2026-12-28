import { canStroke, strokes } from './strokes';

/**
 * Drawing kit for the Collins EFIS-85 look: stroke-written CRT symbology on black, the EFIS-85 colour set.
 * Colours (adjust here):
 *   sky cyan-blue / ground brown, white scales, YELLOW aircraft symbol, MAGENTA flight director, GREEN active modes and on-side nav
 *   data, WHITE armed modes, CYAN selected values (heading bug, DH), YELLOW cross-side nav data, AMBER cautions, RED warnings/flags.
 */
export const C = {
  sky: '#1f6fc4', ground: '#8f621e', white: '#f2f2f2', grey: '#8a8a8a', dim: '#4a4a4a', yellow: '#ffe14a', magenta: '#ff52ff',
  green: '#3cf05a', cyan: '#3fe6ff', amber: '#ffaa1e', red: '#ff3030', black: '#000000', panel: '#3a3d42', panelDark: '#26282c',
  lampOff: '#2c2c2c', key: '#191919', legend: '#e8e8e8',
};

export const FONT = '"Roboto Mono", "Consolas", "DejaVu Sans Mono", monospace';
export type Ctx = CanvasRenderingContext2D;

/** Letters written with strokes, as the tubes of the EFIS do (strokes.ts); set around the drawing of those screens. */
let crt = false;
export function setCrt(on: boolean): void { crt = on; }

/** Colour factors of the light in front of the instrument being drawn (lamp.ts); null = daylight, colours as written. */
let tint: number[] | null = null;
export function setInk(t: number[] | null): number[] | null { const was = tint; tint = t; return was; }
const ink = (c: string): string => {
  if (!tint || c[0] !== '#') return c;
  const h = c.length === 4 ? c.replace(/[0-9a-f]/gi, '$&$&') : c;
  return `rgb(${tint.map((f, i) => Math.round(parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16) * f)).join(',')})`;
};

export function text(ctx: Ctx, s: string, x: number, y: number, color: string, size = 20, align: CanvasTextAlign = 'left', weight = 'bold'): void {
  if (crt && canStroke(s)) { ctx.strokeStyle = ink(color); strokes(ctx, s, x, y, size, align); return; }
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = ink(color);
  ctx.fillText(s, x, y);
}

export function line(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, color: string, w = 2): void {
  ctx.strokeStyle = ink(color); ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
}

export function poly(ctx: Ctx, pts: number[][], color: string, fill = false, w = 2): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = ink(color); ctx.fill(); } else { ctx.strokeStyle = ink(color); ctx.lineWidth = w; ctx.stroke(); }
}

export function circle(ctx: Ctx, x: number, y: number, r: number, color: string, fill = false, w = 2): void {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = ink(color); ctx.fill(); } else { ctx.strokeStyle = ink(color); ctx.lineWidth = w; ctx.stroke(); }
}

/** Dashed lines where the sim's canvas has them (Coherent may not): solid otherwise. */
export function dash(ctx: Ctx, d: number[]): void { if (typeof ctx.setLineDash === 'function') ctx.setLineDash(d); }

export const rad = (d: number): number => (d * Math.PI) / 180;
export const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
export const wrap360 = (d: number): number => ((d % 360) + 360) % 360;
export const angDiff = (a: number, b: number): number => ((a - b + 540) % 360) - 180;
export const pad3 = (n: number): string => String(Math.round(wrap360(n)) % 360 || 360).padStart(3, '0');

/** Round dial helper: angle (deg, 0 = up, clockwise) for a value on a linear scale. */
export const dialAngle = (v: number, v0: number, v1: number, a0: number, a1: number): number => a0 + ((clamp(v, v0, v1) - v0) / (v1 - v0)) * (a1 - a0);

export function needle(ctx: Ctx, cx: number, cy: number, angDeg: number, len: number, color: string, w = 4, tail = 0): void {
  const a = rad(angDeg);
  line(ctx, cx - Math.sin(a) * tail, cy + Math.cos(a) * tail, cx + Math.sin(a) * len, cy - Math.cos(a) * len, color, w);
}

/** Arc band on a dial (angles in the dial convention). */
export function band(ctx: Ctx, cx: number, cy: number, r: number, a0: number, a1: number, color: string, w: number): void {
  ctx.strokeStyle = ink(color); ctx.lineWidth = w;
  ctx.beginPath(); ctx.arc(cx, cy, r, rad(a0 - 90), rad(a1 - 90)); ctx.stroke();
}

/** A lit or dark push-button with a legend (panels drawn on touch screens). */
export function key(ctx: Ctx, x: number, y: number, w: number, h: number, legend: string, lit: boolean, litColor = C.green, size = 16): void {
  ctx.fillStyle = C.key; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#555'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = lit ? litColor : C.lampOff; ctx.fillRect(x + w * 0.2, y + 5, w * 0.6, 5);
  text(ctx, legend, x + w / 2, y + h / 2 + 5, C.legend, size, 'center');
}

/** A rotary knob: a circle with arrows on its halves (click left = decrease, right = increase, centre = push). */
export function knob(ctx: Ctx, cx: number, cy: number, r: number, label: string, push?: string): void {
  circle(ctx, cx, cy, r, '#101010', true); circle(ctx, cx, cy, r, '#666', false, 2); circle(ctx, cx, cy, r * 0.45, '#2a2a2a', true);
  text(ctx, '◀', cx - r * 0.72, cy, '#bbb', r * 0.4, 'center'); text(ctx, '▶', cx + r * 0.72, cy, '#bbb', r * 0.4, 'center');
  if (push) text(ctx, push, cx, cy, '#ddd', r * 0.26, 'center');
  text(ctx, label, cx, cy + r + 14, C.legend, 15, 'center');
}

export interface Unit {
  /** Milliseconds between redraws (default 33). */
  period?: number;
  draw(ctx: Ctx, w: number, h: number): void;
  /** A click at (x, y) in page pixels (touch units only). */
  click?(x: number, y: number): void;
  /** A hardware key of the 3D cockpit, sent as H:EMB120_<unit>_<id>. */
  key?(id: string): void;
  /** Weather radar picture under the canvas after the last draw, null = none (radar-image.ts). */
  wx?: import('./radar').WxWindow | null;
  /** Mouse wheel at (x, y): dir +1 = up/clockwise. */
  wheel?(x: number, y: number, dir: number): void;
}

/** Rectangular hit areas for touch panels. */
export class HitMap {
  private readonly areas: { x: number; y: number; w: number; h: number; fn: (dx: number) => void }[] = [];
  add(x: number, y: number, w: number, h: number, fn: (dx: number) => void): void { this.areas.push({ x, y, w, h, fn }); }
  /** Knob: left/right halves step, the centre pushes. */
  knob(cx: number, cy: number, r: number, step: (dir: number) => void, push?: () => void): void {
    this.add(cx - r, cy - r, 2 * r, 2 * r, (dx) => { if (push && Math.abs(dx - r) < r * 0.35) push(); else step(dx < r ? -1 : 1); });
  }
  hit(x: number, y: number): boolean {
    const a = this.areas.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (a) a.fn(x - a.x);
    return !!a;
  }
  /** Wheel over a knob = its step. */
  wheel(x: number, y: number, dir: number): void {
    const a = this.areas.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (a) a.fn(dir > 0 ? a.w * 0.95 : a.w * 0.05);
  }
}
