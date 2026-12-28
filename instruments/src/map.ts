import { C, Ctx, angDiff, dash, line, poly, rad, text } from './draw';
import { Kind, Nav } from './nav';
import { Sim } from './sim';

/** Navigation drawings shared by the EHSI and the MFD. Every position is relative to the aircraft symbol, heading up: x right, y up, in NM. */
export interface Pt { ident: string; lat: number; lon: number }
/** The FMC's route and its unread message, written by units/fmc.ts: the points from the active one on, the path with its turns, leg by leg (both empty without a route), and the MSG annunciator of the EHSI. */
export const fmc: { pts: Pt[]; path: { lat: number; lon: number }[][]; msg: boolean } = { pts: [], path: [], msg: false };

/** From, TO and up to four more points of the active flight plan; the later ones only while the FMC flies to the same TO point as the sim's GPS. */
export function waypoints(sim: Sim): { from: Pt | null; to: Pt[] } {
  if (sim.get('GPS IS ACTIVE FLIGHT PLAN', 'bool') <= 0) return { from: null, to: [] };
  const g = (n: string): Pt => ({ ident: sim.getString(`GPS WP ${n} ID`), lat: sim.get(`GPS WP ${n} LAT`, 'degrees'), lon: sim.get(`GPS WP ${n} LON`, 'degrees') });
  const to = g('NEXT'), from = g('PREV'), k = fmc.path.length ? 0 : fmc.pts.findIndex((p) => p.ident === to.ident);
  return { from: from.lat || from.lon ? from : null, to: [to, ...(k >= 0 ? fmc.pts.slice(k + 1, k + 5) : [])] };
}
/** Place of a point on the map (flat earth, good for the ranges of the screens). */
export const place = (sim: Sim, p: Pt): [number, number] => placer(sim)(p);
/** The same for many points at once. */
export function placer(sim: Sim): (p: { lat: number; lon: number }) => [number, number] {
  const lat = sim.get('PLANE LATITUDE', 'degrees'), lon = sim.get('PLANE LONGITUDE', 'degrees'), a = rad(sim.get('PLANE HEADING DEGREES TRUE', 'degrees'));
  const k = 60 * Math.cos(rad(lat)), ca = Math.cos(a), sa = Math.sin(a); return (p) => { const e = (p.lon - lon) * k, n = (p.lat - lat) * 60; return [e * ca - n * sa, e * sa + n * ca]; };
}

/** Symbols by sensor: octagon VOR, star VLF / LRN, cross ADF, runway LOC. */
export function symbol(c: Ctx, kind: Kind, x: number, y: number, r: number, col: string, fill = false): void {
  if (kind === 'VOR') poly(c, Array.from({ length: 8 }, (_, i) => [x + r * Math.sin(rad(22.5 + i * 45)), y - r * Math.cos(rad(22.5 + i * 45))]), col, fill);
  else if (kind === 'LOC') poly(c, [[x - r, y + r * 0.7], [x + r, y + r * 0.7], [x + r * 0.6, y - r * 0.7], [x - r * 0.6, y - r * 0.7]], col, fill);
  else { const q = r * (kind === 'ADF' ? 0.28 : 0.34), t = kind === 'ADF' ? q : 0.5; poly(c, [[x - t, y - r], [x + t, y - r], [x + q, y - q], [x + r, y - t], [x + r, y + t], [x + q, y + q], [x + t, y + r], [x - t, y + r], [x - q, y + q], [x - r, y + t], [x - r, y - t], [x - q, y - q]], col, fill || kind === 'ADF'); }
}

export interface Geo { cx: number; cy: number; r: number; nm: number; half: number }
const inside = (g: Geo, x: number, y: number): boolean => Math.hypot(x, y) <= g.nm && y > 0 && Math.abs(Math.atan2(x, y)) <= rad(g.half);
function arrow(c: Ctx, x: number, y: number, dx: number, dy: number, col: string): void {   // head on a line, pointing along (dx, dy) of the canvas
  const l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l; poly(c, [[x + ux * 9, y + uy * 9], [x - ux * 7 - uy * 7, y - uy * 7 + ux * 7], [x - ux * 7 + uy * 7, y - uy * 7 - ux * 7]], col);
}

/**
 * One navigation source as a picture. VOR: octagon where it is, ident beside it, the course line solid to the station and dashed beyond; out of the picture, an arrow on the line
 * towards it, with the ident. LRN: stars joined by the track, or the same arrow. Nothing for a localizer.
 */
export function drawSource(c: Ctx, sim: Sim, n: Nav, g: Geo, hdg: number, col: string, dashed = false): void {
  if (!n.valid || n.kind === 'LOC') return;
  const k = g.r / g.nm, X = (x: number): number => g.cx + x * k, Y = (y: number): number => g.cy - y * k, far = 3 * g.nm;
  c.save(); c.beginPath(); c.moveTo(g.cx, g.cy + 40); c.arc(g.cx, g.cy, g.r - 20, rad(-90 - g.half - 12), rad(-90 + g.half + 12)); c.closePath(); c.clip();
  if (n.kind === 'VOR') {
    if (n.rel === null) { c.restore(); return; }
    const a = rad(angDiff(n.course, hdg)), ux = Math.sin(a), uy = Math.cos(a), b = rad(n.rel), d = n.dme >= 0 ? n.dme : far;   // no DME: only the direction is known
    const x = d * Math.sin(b), y = d * Math.cos(b), shown = n.dme >= 0 && inside(g, x, y);
    if (dashed) dash(c, [8, 6]); line(c, X(x), Y(y), X(x - ux * 2 * far), Y(y - uy * 2 * far), col, 2); dash(c, [8, 6]); line(c, X(x), Y(y), X(x + ux * 2 * far), Y(y + uy * 2 * far), col, 2); dash(c, []);
    if (shown) { symbol(c, 'VOR', X(x), Y(y), 9, col); text(c, n.ident, X(x) + (x > 0 ? -14 : 14), Y(y), col, 16, x > 0 ? 'right' : 'left'); }
    else { // the point of the line abeam the aircraft, and from there towards the station
      const t = -(x * ux + y * uy), px = x + ux * t, py = y + uy * t, sgn = t < 0 ? 1 : -1, m = 0.4 * g.nm, ax = px + ux * sgn * m, ay = py + uy * sgn * m;
      if (inside(g, ax, ay)) { arrow(c, X(ax), Y(ay), ux * sgn, -uy * sgn, col); text(c, n.ident, X(ax) + 12, Y(ay) + 10, col, 16); }
    }
  } else {
    const w = waypoints(sim), P = w.to.map((p) => place(sim, p)), f: [number, number] = w.from ? place(sim, w.from) : [0, 0]; if (dashed) dash(c, [8, 6]);
    if (fmc.path.length) { const at = placer(sim); c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); for (const L of fmc.path) L.forEach((p, i) => { const [x, y] = at(p); if (i) c.lineTo(X(x), Y(y)); else c.moveTo(X(x), Y(y)); }); c.stroke(); }   // the FMC's path, turns and arcs included
    else { let q = f; for (const p of P) { line(c, X(q[0]), Y(q[1]), X(p[0]), Y(p[1]), col, 2); q = p; } } dash(c, []);
    if (w.from && inside(g, f[0], f[1])) symbol(c, 'LRN', X(f[0]), Y(f[1]), 10, col);
    const near = sim.get('GROUND VELOCITY', 'knots') > 30 && (n.dme / sim.get('GROUND VELOCITY', 'knots')) * 3600 < 60;   // waypoint alert: the TO star flashes for the last minute [time EST]
    P.forEach((p, i) => { if (inside(g, p[0], p[1]) && (i || !near || sim.now() % 800 < 500)) { symbol(c, 'LRN', X(p[0]), Y(p[1]), 10, col); text(c, w.to[i].ident, X(p[0]) + 13, Y(p[1]) - 9, col, 15); } });
    if (P.length && !inside(g, P[0][0], P[0][1])) { const [x, y] = P[0], l = Math.hypot(x, y) || 1, ax = (x / l) * 0.45 * g.nm, ay = (y / l) * 0.45 * g.nm; if (ay > 0) { arrow(c, X(ax), Y(ay), x, -y, col); text(c, w.to[0].ident, X(ax) + 12, Y(ay) + 10, col, 15); } }
  }
  c.restore();
}

/** Compass sector of +-half degrees: a mark every five, letters and numbers every thirty. */
export function sector(c: Ctx, cx: number, cy: number, r: number, hdg: number, half: number, size = 20, rose = false): void {
  for (let d = 0; d < 360; d += 5) {
    const rel = angDiff(d, hdg); if (Math.abs(rel) > half) continue;
    const s = Math.sin(rad(rel)), q = Math.cos(rad(rel)), l = (d % 10 === 0 ? (rose ? 0.95 : 0.8) : rose ? 0.6 : 0.45) * size; line(c, cx + s * r, cy - q * r, cx + s * (r - l), cy - q * (r - l), C.white, 2);
    if (d % 30 === 0) { c.save(); c.translate(cx + s * (r - 1.6 * size), cy - q * (r - 1.6 * size)); c.rotate(rad(rel)); text(c, ({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' } as Record<number, string>)[d] ?? String(d / 10), 0, 0, C.white, size, 'center'); c.restore(); }
  }
}
/** Selected heading: two open rectangles side by side on the edge of the card. */
export function bug(c: Ctx, cx: number, cy: number, r: number, rel: number, k = 1): void {
  c.save(); c.translate(cx, cy); c.rotate(rad(rel)); c.strokeStyle = C.magenta; c.lineWidth = 2.6 * k; for (const x of [-13, 3]) c.strokeRect(x * k, -r - 11 * k, 10 * k, 9 * k); c.restore();
}
/** Aircraft of the EHSI and the MFD: a cross with its tail. */
export function plane(c: Ctx, x: number, y: number): void { line(c, x, y - 20, x, y + 26, C.white, 3); line(c, x - 22, y - 2, x + 22, y - 2, C.white, 3); line(c, x - 9, y + 20, x + 9, y + 20, C.white, 3); }
/** The smaller aircraft in the middle of the full rose. */
export function planeHsi(c: Ctx, x: number, y: number): void { line(c, x, y - 11, x, y + 24, C.white, 2.5); line(c, x - 17, y + 2, x + 17, y + 2, C.white, 2.5); line(c, x - 8, y + 18, x + 8, y + 18, C.white, 2.5); }
/** Marks around the full rose that stay put: triangles every 45 deg, strokes at 90, 180 and 270. */
export function marks(c: Ctx, cx: number, cy: number, r: number): void {
  for (const a of [45, 90, 135, 180, 225, 270, 315]) { c.save(); c.translate(cx, cy); c.rotate(rad(a)); if (a % 90) poly(c, [[0, -r - 4], [-5.5, -r - 14], [5.5, -r - 14]], C.white, false, 2); else line(c, 0, -r - 5, 0, -r - (a === 180 ? 13 : 19), C.white, 2); c.restore(); }
}
/** Range arc half way out, +-60 deg. */
export function ring(c: Ctx, cx: number, cy: number, r: number, col: string, dashed: boolean): void { if (dashed) dash(c, [8, 8]); c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, r, rad(-150), rad(-30)); c.stroke(); dash(c, []); }
export const dotRound = (c: Ctx, x: number, y: number): void => { c.strokeStyle = C.white; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.stroke(); };   // EADI
export const dot = (c: Ctx, x: number, y: number): void => { c.strokeStyle = C.white; c.lineWidth = 2; c.strokeRect(x - 4, y - 4, 8, 8); };   // small open squares on the real tube
