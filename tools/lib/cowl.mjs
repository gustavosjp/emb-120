// Cowl doors of each nacelle, from photos of a real EMB-120: each side cowl is hinged along the
// top and swings up; the one on the engine's left side has the smaller oil door. The engine behind them is the generated model of lib/engine-scan.mjs
// (until 0.8.19 a hand-built engineBay() stood there), with the oil tank, its yellow cap and sight glass made clean here. glTF metres, port nacelle (x left); the starboard one is the mirror. Sizes read from the photos [EST].
import { Soup, skinAt } from './details.mjs';

export const COWL = { hingeX: 3.40, hingeY: 0.27, z0: 0.30, z1: 1.75, yLow: -0.42, deg: 100 };
/** Planes (clipPart) of the door cut from the port nacelle: outboard of the hinge, above the split line, between two frames. */
export const COWL_DOOR = [[1, 0, 0, COWL.hingeX], [0, 1, 0, COWL.yLow], [0, 0, 1, COWL.z0], [0, 0, -1, -COWL.z1]];
export const COWL_HINGE = [[COWL.hingeX, COWL.hingeY, COWL.z0], [COWL.hingeX, COWL.hingeY, COWL.z1]];
// Inboard cowl door: the same door mirrored about the nacelle's middle (x 3.335), so both sides of the engine open
export const COWL_IN = { hingeX: 2 * 3.335 - COWL.hingeX };
export const COWL_IN_DOOR = [[-1, 0, 0, -COWL_IN.hingeX], [0, 1, 0, COWL.yLow], [0, 0, 1, COWL.z0], [0, 0, -1, -COWL.z1]];
// the lower corners of both cowl doors are rounded, radius 0.12: tangent planes, the cut stays convex
for (const D of [COWL_DOOR, COWL_IN_DOOR]) for (const sz of [1, -1]) {
  const R = 0.12, cy = COWL.yLow + R, cz = sz > 0 ? COWL.z0 + R : COWL.z1 - R;
  for (const t of [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) { const a = (t * Math.PI) / 2, ny = Math.sin(a), nz = sz * Math.cos(a); D.push([0, ny, nz, ny * cy + nz * cz - R]); }
}
export const COWL_IN_HINGE = [[COWL_IN.hingeX, COWL.hingeY, COWL.z0], [COWL_IN.hingeX, COWL.hingeY, COWL.z1]];
// Oil access door in the cowl on the engine's LEFT side (photos 05/06): a smaller panel with rounded corners over the oil tank and its sight
// glass, hinged on its forward edge, two latches aft, swings forward on its own with the big door shut, and rides with the big door when that lifts.
// Planes in y/z only (it is cut out of whichever door carries it); the corners are cut at 45 degrees.
// aft upper part of the door, as in the closed-cowl photo (its front edge a little past the middle of the door)
export const OIL = { y0: -0.22, y1: 0.05, z0: 0.64, z1: 0.92, c: 0.05, deg: 105 };
// rounded corners of radius c: the straight edges and four tangent planes round each corner (the cut stays convex)
export const OIL_HATCH = [[0, 1, 0, OIL.y0], [0, -1, 0, -OIL.y1], [0, 0, 1, OIL.z0], [0, 0, -1, -OIL.z1]];
for (const [sy, sz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
  const cy = sy > 0 ? OIL.y0 + OIL.c : OIL.y1 - OIL.c, cz = sz > 0 ? OIL.z0 + OIL.c : OIL.z1 - OIL.c;
  for (const t of [0.2, 0.4, 0.6, 0.8]) { const a = (t * Math.PI) / 2, ny = sy * Math.sin(a), nz = sz * Math.cos(a); OIL_HATCH.push([0, ny, nz, ny * cy + nz * cz - OIL.c]); }
}

/** Side wall round a door: its open edges joined to the same edges `d` metres along the normals (the skin's normals point in). */
export function doorRim(door, d) {
  const key = (i) => [0, 1, 2].map((q) => Math.round(door.P[i * 3 + q] * 5000)).join(), E = new Map();
  for (let t = 0; t < door.I.length; t += 3) for (let k = 0; k < 3; k++) { const a = door.I[t + k], b = door.I[t + (k + 1) % 3], ka = key(a), kb = key(b); if (ka === kb) continue; if (E.has(kb + '|' + ka)) E.delete(kb + '|' + ka); else E.set(ka + '|' + kb, [a, b]); }
  const S = new Soup(), at = (i, h) => [0, 1, 2].map((q) => door.P[i * 3 + q] + door.N[i * 3 + q] * h);
  for (const [a, b] of E.values()) S.quad(at(a, 0), at(b, 0), at(b, d), at(a, d));
  return S.part();
}

/** A row of rivet heads along a door's outline, `off` metres outside it (negative: inside, on the door) on `skin`, every `pitch` metres. */
export function edgeRivets(door, skin, off, pitch = 0.045) {
  const key = (i) => [0, 1, 2].map((q) => Math.round(door.P[i * 3 + q] * 5000)).join(), E = new Map();
  for (let t = 0; t < door.I.length; t += 3) for (let k = 0; k < 3; k++) { const a = door.I[t + k], b = door.I[t + (k + 1) % 3], ka = key(a), kb = key(b); if (ka === kb) continue; if (E.has(kb + '|' + ka)) E.delete(kb + '|' + ka); else E.set(ka + '|' + kb, [a, b]); }
  let cy = 0, cz = 0, n = 0; for (const [a] of E.values()) { cy += door.P[a * 3 + 1]; cz += door.P[a * 3 + 2]; n++; } cy /= n; cz /= n;
  const S = new Soup(); let carry = 0;
  for (const [a, b] of E.values()) {
    const A = door.P.subarray(a * 3, a * 3 + 3), B = door.P.subarray(b * 3, b * 3 + 3), L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
    for (let d = carry; d < L; d += pitch) {
      const t = d / L, y = A[1] + (B[1] - A[1]) * t, z = A[2] + (B[2] - A[2]) * t, u = Math.hypot(y - cy, z - cz) || 1;
      if (Math.abs(A[0] - B[0]) > Math.hypot(A[1] - B[1], A[2] - B[2])) continue;   // not along the hinge (it runs in x over the top)
      const [p, nn] = skinPoint(skin, y + ((y - cy) / u) * off, z + ((z - cz) / u) * off), o = (h) => [p[0] - nn[0] * h, p[1] - nn[1] * h, p[2] - nn[2] * h];
      S.rod(o(-0.0005), o(0.0008), 0.0028, 0.0020, 6);
    }
    carry = 0;
  }
  return S.part();
}

/** The joint round a door drawn as a thin dark line over the skin (the cut itself has no gap to show). */
export function edgeLine(door, r = 0.0016) {
  const key = (i) => [0, 1, 2].map((q) => Math.round(door.P[i * 3 + q] * 5000)).join(), E = new Map();
  for (let t = 0; t < door.I.length; t += 3) for (let k = 0; k < 3; k++) { const a = door.I[t + k], b = door.I[t + (k + 1) % 3], ka = key(a), kb = key(b); if (ka === kb) continue; if (E.has(kb + '|' + ka)) E.delete(kb + '|' + ka); else E.set(ka + '|' + kb, [a, b]); }
  const S = new Soup(), at = (i) => [0, 1, 2].map((q) => door.P[i * 3 + q] - door.N[i * 3 + q] * 0.0004);
  for (const [a, b] of E.values()) S.rod(at(a), at(b), r, r, 5, false);
  return S.part();
}

/** Side of the nacelle as x(y, z), with its outward normal; `sg` +1 outboard, -1 inboard (port nacelle). `at(y, z, h)`: point h over the skin. */
export function nacelleSide(skin, sg) {
  const flip = (x) => (sg > 0 ? x : 2 * 3.335 - x), P = Float32Array.from(skin.P); if (sg < 0) for (let i = 0; i < P.length; i += 3) P[i] = flip(P[i]);
  const X = skinAt([{ P, I: skin.I }], 0, [[-0.60, 0.46], [-0.75, 2.30]]), x = (y, z) => { for (let d = 0; d <= 0.10; d += 0.01) for (const e of d ? [d, -d] : [0]) { try { return X(1, y + e, z); } catch { } } return 3.40; };
  return (y, z, h = 0) => { const e = 0.012, q = x(y, z), n = [1, -(x(y + e, z) - x(y - e, z)) / (2 * e), -(x(y, z + e) - x(y, z - e)) / (2 * e)], l = Math.hypot(...n); return [flip(q + (n[0] / l) * h), y + (n[1] / l) * h, z + (n[2] / l) * h]; };
}
const both = (S, a, b, c, d) => S.quad(a, b, c, d).quad(a, d, c, b);
/** A dark joint along a line of [y, z] on the skin, `w` wide. */
function groove(S, at, pts0, w = 0.0045, closed = false) {
  const pts = []; pts0.forEach((a, k) => { const b = pts0[k + 1] ?? (closed ? pts0[0] : null); if (!b) return pts.push(a); const m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.025)); for (let i = 0; i < m; i++) pts.push([a[0] + ((b[0] - a[0]) * i) / m, a[1] + ((b[1] - a[1]) * i) / m]); });   // short steps: the skin is curved
  const n = pts.length, m = closed ? n : n - 1;
  for (let k = 0; k < m; k++) { const a = pts[k], b = pts[(k + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(-(b[1] - a[1]) / l) * w / 2, ((b[0] - a[0]) / l) * w / 2], q = (p, s) => at(p[0] + s * u[0], p[1] + s * u[1], 0.0016); both(S, q(a, -1), q(b, -1), q(b, 1), q(a, 1)); }
}
/** Rounded rectangle in y, z (counter-clockwise), corner radii [low aft, low fwd, up fwd, up aft]. */
const roundRect = (y0, y1, z0, z1, r) => { const out = [], c = [[y0, z0, 1, 1], [y0, z1, 1, -1], [y1, z1, -1, -1], [y1, z0, -1, 1]]; c.forEach(([y, z, sy, sz], k) => { const R = r[k]; for (let i = 0; i <= 5; i++) { let t = (Math.PI / 2) * (i / 5); if (k % 2) t = Math.PI / 2 - t; const a = k % 2 ? [Math.sin(t), Math.cos(t)] : [Math.cos(t), Math.sin(t)]; out.push(k === 0 || k === 2 ? [y + sy * R * (1 - Math.sin((Math.PI / 2) * (i / 5)) ), z + sz * R * (1 - Math.cos((Math.PI / 2) * (i / 5)))] : [y + sy * R * (1 - Math.cos((Math.PI / 2) * (i / 5))), z + sz * R * (1 - Math.sin((Math.PI / 2) * (i / 5)))]); } }); return out; };
/** Air outlet as in the photos: a wedge of the cowl's own sheet, its point forward, rising aft to an open dark mouth. */
function wedge(sheet, dark, at, yc, zc, L, W, H) {
  const n = 6, A = [yc, zc + L / 2], q = (t, u) => { const w = W * t, y = yc + w * (u - 0.5), h = H * t * Math.min(1, 4 * u, 4 * (1 - u)); return at(y, A[1] - L * t, h + 0.0006); };
  for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) both(sheet, q(i / n, k / 8), q((i + 1) / n, k / 8), q((i + 1) / n, (k + 1) / 8), q(i / n, (k + 1) / 8));
  const back = (u, h) => { const y = yc + W * (u - 0.5), top = H * Math.min(1, 4 * u, 4 * (1 - u)); return at(y, A[1] - L + 0.004, 0.0008 + top * h); };
  for (let k = 0; k < 8; k++) both(dark, back(k / 8, 0), back((k + 1) / 8, 0), back((k + 1) / 8, 0.94), back(k / 8, 0.94));
}
/** Hook latch lying flush in its slot: dark slot, steel bar, pivot. `up`: along the height, else along the length. */
function latchAt(dark, steel, at, y, z, up, L = 0.105, W = 0.026) {
  const [hy, hz] = up ? [L / 2, W / 2] : [W / 2, L / 2], face = (S, a, b, c, d, h) => { const m = up ? 5 : 2, n = up ? 2 : 5, q = (i, j) => at(a + ((b - a) * i) / m, c + ((d - c) * j) / n, h); for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) both(S, q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)); };
  face(dark, y - hy, y + hy, z - hz, z + hz, 0.0014); const k = 0.0042; face(steel, y - hy + k, y + hy - k, z - hz + k, z + hz - k, 0.0022);
  const e = up ? [L * 0.28, 0] : [0, L * 0.28]; dark.rod(at(y + e[0], z + e[1], 0.001), at(y + e[0], z + e[1], 0.0042), 0.0065, 0.006, 12);
  face(dark, y - e[0] - (up ? 0.003 : hy - k), y - e[0] + (up ? 0.003 : hy - k), z - e[1] - (up ? hz - k : 0.003), z - e[1] + (up ? hz - k : 0.003), 0.0028);
}
/** What rides on a cowl door: its four hook latches and, outboard, the outlet near its aft edge. */
export function cowlDoorTrim(at, outboard) {
  const S = { dark: new Soup(), steel: new Soup(), sheet: new Soup() };
  for (const [y, z, up] of [[-0.335, 0.48, true], [0.075, 0.385, false], [-0.335, 1.56, true], [0.09, 1.60, false]]) latchAt(S.dark, S.steel, at, y, z, up);
  if (outboard) wedge(S.sheet, S.dark, at, -0.12, 0.47, 0.17, 0.10, 0.028);
  return Object.fromEntries(Object.entries(S).map(([k, q]) => [k, q.part()]));
}
/** Fixed cowling: joint round each door (outside its edge), the seams ahead of and behind it, the aft access door with its three latches, outlets. */
export function cowlLines(at, ring, outboard) {
  const S = { dark: new Soup(), steel: new Soup(), sheet: new Soup() };
  const g = 0.004, R = 0.12 + g, y1 = 0.25; groove(S.dark, at, [[0.16, COWL.z0 - g], ...roundRect(COWL.yLow - g, y1, COWL.z0 - g, COWL.z1 + g, [R, R, 0.001, 0.001]).slice(0, 12).sort((a, b) => a[1] - b[1]), [y1, COWL.z1 + g]], 0.008);
  for (const z of [1.925, 0.225, -0.475, -0.850]) for (const [a, b] of ring(z)) both(S.dark, a[0], b[0], b[1], a[1]);
  if (outboard) {
    groove(S.dark, at, roundRect(-0.160, 0.045, -0.46, 0.185, [0.09, 0.03, 0.03, 0.03]), 0.005, true);
    latchAt(S.dark, S.steel, at, -0.055, 0.10, true, 0.085); latchAt(S.dark, S.steel, at, -0.085, -0.14, true, 0.085); latchAt(S.dark, S.steel, at, -0.045, -0.33, false, 0.085);
    wedge(S.sheet, S.dark, at, 0.115, -0.02, 0.17, 0.09, 0.026); wedge(S.sheet, S.dark, at, 0.25, 2.035, 0.19, 0.11, 0.030);
    for (let k = 0; k < 3; k++) groove(S.dark, at, [[0.115, 0.262 + k * 0.022 - 0.10], [0.165, 0.275 + k * 0.022 - 0.10]], 0.009);   // three louvres by the crown
  }
  return Object.fromEntries(Object.entries(S).map(([k, q]) => [k, q.part()]));
}
/** Rivet heads round the nacelle on the loft's row at z, every `pitch` metres, above y `yLow`. */
export function ringRivets(S, skin, z, pitch = 0.05, yLow = -9) {
  const row = [], used = new Set(skin.I); for (const i of used) if (Math.abs(skin.P[i * 3 + 2] - z) < 1e-4) row.push(i); if (!row.length) throw new Error(`no loft row at ${z}`);
  const ang = (i) => Math.atan2(skin.P[i * 3] - 3.37, skin.P[i * 3 + 1] + 0.3), v = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]]; row.sort((a, b) => ang(a) - ang(b)); let carry = 0;
  for (let k = 0; k < row.length; k++) { const a = v(skin.P, row[k]), j = row[(k + 1) % row.length], b = v(skin.P, j), n = v(skin.N, row[k]), m = v(skin.N, j), l = Math.hypot(...a.map((q, i) => b[i] - q)); if (l > 0.12) { carry = 0; continue; }
    for (; carry < l; carry += pitch) { const t = carry / l, p = a.map((q, i) => q + (b[i] - q) * t), o = n.map((q, i) => q + (m[i] - q) * t), w = Math.hypot(...o) || 1; if (p[1] > yLow) S.rod(p.map((q, i) => q + (o[i] / w) * 0.0005), p.map((q, i) => q - (o[i] / w) * 0.0014), 0.0036, 0.0026, 6); } carry -= l; }
}
/** Seam round the nacelle at z: the loft has a row of vertices there. Pairs of [front, back] points 1 mm over the skin. */
export const seamRing = (skin) => (z) => {
  const pts = []; const used = new Set(skin.I); for (const i of used) if (Math.abs(skin.P[i * 3 + 2] - z) < 1e-4) pts.push(i);
  pts.sort((a, b) => Math.atan2(skin.P[a * 3] - 3.37, skin.P[a * 3 + 1] + 0.3) - Math.atan2(skin.P[b * 3] - 3.37, skin.P[b * 3 + 1] + 0.3));
  const q = (i) => [-0.003, 0.003].map((d) => [0, 1, 2].map((k) => skin.P[i * 3 + k] - skin.N[i * 3 + k] * 0.0016 + (k === 2 ? d : 0))), out = [];
  for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; if (Math.hypot(...[0, 1, 2].map((j) => skin.P[a * 3 + j] - skin.P[b * 3 + j])) < 0.09) out.push([q(a), q(b)]); }
  return out;
};

/** The point of a door's skin nearest (y, z), and its normal. */
export function skinPoint(door, y, z) {
  let b = -1, d = 9; const P = door.P;
  for (const i of door.I) { const e = Math.hypot(P[i * 3 + 1] - y, P[i * 3 + 2] - z); if (e < d) { d = e; b = i; } }
  return [[P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], [door.N[b * 3], door.N[b * 3 + 1], door.N[b * 3 + 2]]];
}

/** Oil door fittings, in the port frame of the door that carries it: two black latches on the aft edge, and on the inside the stamped
 *  stiffener plate with its two lightening holes (one big round, one oval) seen in the photos. */
export function oilDoorFittings(door) {
  const latch = new Soup(), hole = new Soup();
  for (const y of [OIL.y0 + 0.08, OIL.y1 - 0.08]) {
    const [p, n] = skinPoint(door, y, OIL.z0 + 0.03), o = (q, h) => [q[0] - n[0] * h, q[1] - n[1] * h, q[2] - n[2] * h];   // the skin's normals point in: -n is out
    latch.rod(o(p, -0.001), o(p, 0.0025), 0.013, 0.013, 14);
    latch.rod(o([p[0], p[1] - 0.010, p[2]], 0.0025), o([p[0], p[1] + 0.010, p[2]], 0.0025), 0.003, 0.003, 8);
  }
  const ring = (yc, zc, ry, rz) => {   // a dark disc just inside the liner: the lightening holes of the stamped inner plate
    const R = [], Q = []; for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, y = yc + Math.cos(a) * ry, z = zc + Math.sin(a) * rz;
      const [p, n] = skinPoint(door, y, z); R.push([p[0] + n[0] * 0.0140, p[1] + n[1] * 0.0140, p[2] + n[2] * 0.0140]); Q.push([p[0] + n[0] * 0.0125, p[1] + n[1] * 0.0125, p[2] + n[2] * 0.0125]); }   // just inside the liner (+n is in)
    hole.loft(Q, R, true);
  };
  ring(-0.04, 0.84, 0.055, 0.055); ring(-0.12, 0.72, 0.035, 0.05);
  return { latch: latch.part(), hole: hole.part() };
}

/** Oil tank under the oil door: tank, yellow filler cap and the sight glass the door is there for (from engineBay). */
/** Smooth solid of revolution about an axis along z through (x, y): profile = [[z, r], ...]; normals from the profile's slope. */
function latheZ(x, y, profile, seg = 40) {
  const P = [], N = [], I = [];
  for (let k = 0; k < profile.length; k++) {
    const [z, r] = profile[k], a = profile[Math.max(0, k - 1)], b = profile[Math.min(profile.length - 1, k + 1)], tz = b[0] - a[0], tr = b[1] - a[1];
    for (let s = 0; s <= seg; s++) { const t = (2 * Math.PI * s) / seg, c = Math.cos(t), d = Math.sin(t), l = Math.hypot(tz, tr) || 1; P.push(x + r * c, y + r * d, z); N.push((tz * c) / l, (tz * d) / l, -tr / l); }
  }
  const W = seg + 1;
  for (let k = 0; k < profile.length - 1; k++) for (let s = 0; s < seg; s++) { const a = k * W + s; I.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 };
}
/** Printed plate with its uv in tools/ext.png (1024 x 1024): at(a, b), a = 0..1 left to right, b = 0..1 top to bottom. */
export function print(at, [x0, y0, x1, y1], na = 1, nb = 1) {
  const S = new Soup(), uv = [];
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const c = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => [a / na, b / nb]); S.quad(...c.map(([a, b]) => at(a, b))); for (const k of [0, 1, 2, 0, 2, 3]) uv.push((x0 + (x1 - x0) * c[k][0]) / 1024, (y0 + (y1 - y0) * c[k][1]) / 1024); }
  return Object.assign(S.part(), { uv });
}
export const EXT = { gauge: [0, 0, 256, 256], placard: [264, 0, 520, 128], cap: [528, 0, 656, 128] };
export const joinUv = (L) => { const P = [], N = [], I = [], uv = []; for (const q of L) { const o = P.length / 3; P.push(...q.P); N.push(...q.N); uv.push(...q.uv); I.push(...[...q.I].map((i) => i + o)); } return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3, uv }; };

export function oilTank() {
  // as in the owner's photo through the oil door: a silver tank with domed ends lying along the engine, a red-bordered
  // placard on its side, the filter casting at its back; the filler neck under its front with the yellow cap facing out; under its back the
  // cream sight-gauge plate with clipped corners, MAX / ADD and the vertical glass (printed: tools/ext.png)
  const S = { case: new Soup(), yellow: new Soup(), glass: new Soup(), dark: new Soup(), plate: new Soup(), red: new Soup(), white: new Soup(), oil: new Soup(), blue: new Soup() };
  const x = 3.52, y = -0.02, r = 0.068, z0 = 0.635, z1 = 0.895, M = OIL.z0 + OIL.z1;
  const dome = (zA, dir) => Array.from({ length: 7 }, (_, k) => { const t = (k / 6) * (Math.PI / 2); return [zA + dir * 0.022 * Math.cos(t), r * Math.sin(t) + 1e-4]; });
  const body = [...dome(z0 + 0.022, -1), [z0 + 0.03, r], [z1 - 0.06, r], [z1 - 0.058, r + 0.004], [z1 - 0.045, r + 0.004], [z1 - 0.043, r], [z1 - 0.01, r], ...dome(z1 - 0.022, 1).reverse()];
  const tank = latheZ(x, y, body, 48);
  // filter casting behind the tank and the elbow up from it
  S.case.rod([x + 0.01, y - 0.01, z1 - 0.01], [x + 0.01, y - 0.01, z1 + 0.05], 0.048, 0.044, 16).rod([x + 0.01, y - 0.01, z1 + 0.02], [x + 0.01, y + 0.10, z1 + 0.03], 0.026, 0.026, 14);
  // filler neck down from the tank's front, a blue fitting on it, the dark collar of the cap and its yellow cap facing the door
  S.case.rod([x + 0.012, y - r + 0.01, 0.70], [x + 0.03, -0.122, 0.70], 0.019, 0.019, 16);
  S.blue.rod([x + 0.03, -0.15, 0.70], [x + 0.03, -0.20, 0.70], 0.012, 0.012, 12).rod([x + 0.03, -0.20, 0.70], [x + 0.03, -0.215, 0.70], 0.015, 0.015, 12);
  S.case.rod([x + 0.022, -0.13, 0.70], [x + 0.050, -0.13, 0.70], 0.036, 0.034, 24);
  S.yellow.rod([x + 0.050, -0.13, 0.70], [x + 0.066, -0.13, 0.70], 0.033, 0.031, 28);
  S.yellow.rod([x + 0.066, -0.13, 0.672], [x + 0.077, -0.13, 0.728], 0.007, 0.007, 10);   // its lift handle across the face
  const prints = [];
  // cap face, just outside the yellow disc
  prints.push(print((a, b) => [x + 0.0665, -0.13 + 0.031 * (1 - 2 * b), M - 0.70 + 0.031 * (1 - 2 * a)], EXT.cap, 4, 4));
  // placard wrapped round the tank's outer side
  prints.push(print((a, b) => { const t = (0.35 - 0.7 * b), z = M - 0.77 + 0.09 * (1 - a); return [x + (r + 0.0012) * Math.cos(t), y + (r + 0.0012) * Math.sin(t), z]; }, EXT.placard, 4, 4));
  // sight-gauge plate on a dark backing under the tank's back
  const px = x + 0.055, gy = -0.105, gz = 0.82, gh = 0.11;
  prints.push(print((a, b) => [px, gy + gh * (0.5 - b), M - gz + gh * (0.5 - a)], EXT.gauge, 1, 1));
  S.glass.quad([px + 0.003, gy - 0.038, gz + 0.008], [px + 0.003, gy + 0.040, gz + 0.008], [px + 0.003, gy + 0.040, gz - 0.008], [px + 0.003, gy - 0.038, gz - 0.008]);
  // built with the casting forward; the photo has it aft, the cap forward and the gauge aft of it: turned end for end about the door's middle
  const flip = (q) => { const P = Float32Array.from(q.P), N = Float32Array.from(q.N), I = Uint32Array.from(q.I); for (let i = 2; i < P.length; i += 3) { P[i] = M - P[i]; N[i] = -N[i]; } for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; return { ...q, P, N, I }; };
  const out = Object.fromEntries(Object.entries(S).map(([k, q]) => [k, flip(q.part())]));
  return { ...out, case: joinCase(out.case, flip(tank)), prints: joinUv(prints) };
}
const joinCase = (a, b) => { const P = [...a.P, ...b.P], N = [...a.N, ...b.N], o = a.P.length / 3, I = [...a.I, ...[...b.I].map((i) => i + o)]; return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 }; };

const box = (S, [x0, y0, z0], [x1, y1, z1]) => {
  const v = (x, y, z) => [x, y, z];
  S.quad(v(x0, y0, z0), v(x1, y0, z0), v(x1, y1, z0), v(x0, y1, z0)).quad(v(x0, y0, z1), v(x0, y1, z1), v(x1, y1, z1), v(x1, y0, z1));
  S.quad(v(x0, y0, z0), v(x0, y1, z0), v(x0, y1, z1), v(x0, y0, z1)).quad(v(x1, y0, z0), v(x1, y0, z1), v(x1, y1, z1), v(x1, y1, z0));
  S.quad(v(x0, y1, z0), v(x1, y1, z0), v(x1, y1, z1), v(x0, y1, z1)).quad(v(x0, y0, z0), v(x0, y0, z1), v(x1, y0, z1), v(x1, y0, z0)); return S;
};

/** Stiffeners inside the cowl door, placed on its own skin. */
export function doorFittings(door) {
  const P = door.P, N = door.N, used = new Uint8Array(P.length / 3); for (const i of door.I) used[i] = 1;
  const near = (y, z) => { let b = -1, d = 9; for (let i = 0; i < used.length; i++) if (used[i]) { const e = Math.hypot(P[i * 3 + 1] - y, P[i * 3 + 2] - z); if (e < d) { d = e; b = i; } } return [[P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], [N[b * 3], N[b * 3 + 1], N[b * 3 + 2]]]; };
  const rib = new Soup();
  for (const z of [0.50, 0.85, 1.20, 1.55]) {   // hat-section frames on the inside, up the door
    const pts = []; for (let y = COWL.yLow + 0.02; y < COWL.hingeY - 0.02; y += 0.03) pts.push(near(y, z));
    for (let k = 0; k < pts.length - 1; k++) { const [p, n] = pts[k], [q, m] = pts[k + 1], i = (v, w, h) => [v[0] + w[0] * h, v[1] + w[1] * h, v[2] + w[2] * h];
      rib.quad(i(p, n, 0.013), i(q, m, 0.013), i([q[0], q[1], q[2] + 0.025], m, 0.013), i([p[0], p[1], p[2] + 0.025], n, 0.013));
      rib.quad(i(p, n, 0.013), i([p[0], p[1], p[2] + 0.025], n, 0.013), i([p[0], p[1], p[2] + 0.025], n, 0.035), i(p, n, 0.035)); }
  }
  return { rib: rib.part() };
}
