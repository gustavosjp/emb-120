// Shared by the compartments of the nose (elec-bay.mjs, hyd-bay.mjs): hatch outline and cut, printed plates, tubes. glTF metres, left side of the aircraft.
import { Soup, clipPart, skinAt } from './details.mjs';

export const lerp = (a, b, t) => a + (b - a) * t, sub = (a, b) => a.map((v, k) => v - b[k]), unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
/** Rounded rectangle (convex) in the z, y plane, counter-clockwise. */
export function outline(H, shrink, seg = 6) {
  const { z0, z1, y0, y1 } = H, r = H.r - shrink, L = [];
  for (const [cz, cy, a0] of [[z1 - H.r, y1 - H.r, 0], [z0 + H.r, y1 - H.r, 90], [z0 + H.r, y0 + H.r, 180], [z1 - H.r, y0 + H.r, 270]])
    for (let k = 0; k <= seg; k++) { const a = ((a0 + (90 * k) / seg) * Math.PI) / 180; L.push([cz + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return L;
}
/** The same with points along the straight sides, to follow the curve of the skin. */
export const fine = (H, shrink) => { const L = outline(H, shrink); return L.flatMap(([z, y], k) => { const [Z, Y] = L[(k + 1) % L.length], n = Math.max(1, Math.round(Math.hypot(Z - z, Y - y) / 0.03)); return Array.from({ length: n }, (_, i) => [lerp(z, Z, i / n), lerp(y, Y, i / n)]); }); };
const planesOf = (L) => [[1, 0, 0, 0.3], ...L.map(([z, y], k) => { const [Z, Y] = L[(k + 1) % L.length], l = Math.hypot(Z - z, Y - y); if (l < 1e-6) return null; const n = [0, (Z - z) / l, -(Y - y) / l]; return [...n, n[1] * y + n[2] * z]; }).filter(Boolean)];

/** Cuts the hatch out of the hull. Returns the hull with the hole and the hatch as a painted skin. */
export function cutHatch(hull, H) {
  const a = clipPart(hull, planesOf(outline(H, 0))), b = clipPart(a.hit, planesOf(outline(H, H.gap)));
  return { hull: a.rest, door: b.hit };
}

export const sheet = (at, [x0, y0, x1, y1], na = 1, nb = 1) => {   // printed plate: at(a, b), a = 0..1 left to right, b = 0..1 top to bottom
  const S = new Soup(), uv = [];
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const c = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => [a / na, b / nb]); S.quad(...c.map(([a, b]) => at(a, b))); for (const k of [0, 1, 2, 0, 2, 3]) uv.push(lerp(x0, x1, c[k][0]) / 1024, lerp(y0, y1, c[k][1]) / 1024); }
  return Object.assign(S.part(), { uv });
};
/** Turns triangles over (index order and normal) where `wrong` says so. */
export const turn = (S, wrong) => { for (let t = 0; t < S.I.length; t += 3) if (wrong(t)) { [S.I[t + 1], S.I[t + 2]] = [S.I[t + 2], S.I[t + 1]]; for (let k = 0; k < 9; k++) S.N[t * 3 + k] *= -1; } return S; };
export const facing = (c) => (S) => turn(S, (t) => { let d = 0; for (let k = 0; k < 3; k++) d += S.N[t * 3 + k] * (c[k] - (S.P[t * 3 + k] + S.P[t * 3 + 3 + k] + S.P[t * 3 + 6 + k]) / 3); return d < 0; });
export const joinUv = (L) => { const P = [], N = [], I = [], uv = []; for (const q of L) { const o = P.length / 3; P.push(...q.P); N.push(...q.N); uv.push(...q.uv); I.push(...[...q.I].map((i) => i + o)); } return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3, uv }; };

/** Skin of the left side of `hull`: X(y, z), its normal, and a point `off` metres above it. */
export function skinOf(hull, range = [[-0.95, 0.35], [5.6, 7.3]]) {
  const skin = skinAt([hull], 0, range), X = (y, z) => skin(1, y, z);
  const nrm = (y, z) => { const e = 0.02, n = unit([1, -(X(y + e, z) - X(y - e, z)) / (2 * e), -(X(y, z + e) - X(y, z - e)) / (2 * e)]); return n; };
  const on = (y, z, off = 0) => { const n = nrm(y, z), p = [X(y, z), y, z]; return p.map((v, k) => v + n[k] * off); };
  return { X, nrm, on };
}
export const kit = () => new Proxy({}, { get: (t, k) => (t[k] ||= new Soup()), ownKeys: (t) => Reflect.ownKeys(t), getOwnPropertyDescriptor: (t, k) => ({ value: t[k], enumerable: true, configurable: true }) });
export const box = (S, [x0, y0, z0], [x1, y1, z1], c = 0.003) => {   // block with its outer (x1) edges broken
  const q = (x, i) => [[x, y0 + i, z0 + i], [x, y1 - i, z0 + i], [x, y1 - i, z1 - i], [x, y0 + i, z1 - i]]; S.loft(q(x0, 0), q(x1 - c, 0), false).loft(q(x1 - c, 0), q(x1, c), true); return S; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const swept = (S, L, r, seg) => {   // continuous smooth tube along the points L, closed at both ends
  let u = null; const R = L.map((c, i) => { const d = unit(sub(L[Math.min(L.length - 1, i + 1)], L[Math.max(0, i - 1)])); const ref = u ?? (Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]), t = ref[0] * d[0] + ref[1] * d[1] + ref[2] * d[2]; u = unit(ref.map((v, k) => v - d[k] * t)); const v = cross(d, u); return Array.from({ length: seg }, (_, k) => { const a = (2 * Math.PI * k) / seg, n = u.map((q, m) => q * Math.cos(a) + v[m] * Math.sin(a)); return [c.map((q, m) => q + n[m] * r), n]; }); });
  const push = (...V) => { for (const [p, n] of V) { S.I.push(S.P.length / 3); S.P.push(...p); S.N.push(...n); } };
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg, [a, b, c, d] = [R[i][k], R[i][j], R[i + 1][j], R[i + 1][k]]; push(a, b, c, a, c, d); }
  const E = R.map((q) => q.map((v) => v[0])); for (let k = 1; k < seg - 1; k++) { S.tri(E[0][0], E[0][k + 1], E[0][k]); const z = E[E.length - 1]; S.tri(z[0], z[k], z[k + 1]); } return S; };
export const path = (P, t) => { const u = t * (P.length - 1), i = Math.min(P.length - 2, Math.floor(u)), at = (k) => P[Math.max(0, Math.min(P.length - 1, k))], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], f = u - i; return a.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f ** 3)); };
export const tube = (S, pts, r, seg = 12, t0 = 0, t1 = 1) => { const n = Math.max(3, Math.ceil((pts.length - 1) * 7 * (t1 - t0))); return swept(S, Array.from({ length: n + 1 }, (_, k) => path(pts, lerp(t0, t1, k / n))), r, seg); };

