// Clean fin with its dorsal fillet, rudder and ventral strakes. The generated ones were dented and their thinned-out mesh carried the paint along: the stripes came out
// wavy, the gap of the rudder and the roots of the strakes jagged. Same outlines and thickness, measured on them; glTF metres: x left, y up, z forward.
import { clipPart, skinAt, Soup } from './details.mjs';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sub = (a, b) => a.map((v, k) => v - b[k]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const joinParts = (L) => { const n = L.reduce((t, q) => t + q.P.length, 0), P = new Float32Array(n), N = new Float32Array(n), I = []; let o = 0; for (const q of L) { P.set(q.P, o); N.set(q.N, o); for (const i of q.I) I.push(i + o / 3); o += q.P.length; } return { P, N, I: new Uint32Array(I), count: n / 3, tris: I.length / 3 }; };
/** Monotone curve through [[x, y], ...], x rising. */
const curve = (L) => { const n = L.length, d = L.slice(1).map((p, i) => (p[1] - L[i][1]) / (p[0] - L[i][0])), m = L.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => { if (x <= L[0][0]) return L[0][1] + d[0] * (x - L[0][0]); if (x >= L[n - 1][0]) return L[n - 1][1] + d[n - 2] * (x - L[n - 1][0]); const i = L.findIndex((p, k) => k < n - 1 && x <= L[k + 1][0]), h = L[i + 1][0] - L[i][0], t = (x - L[i][0]) / h, u = 1 - t; return u * u * (1 + 2 * t) * L[i][1] + u * u * t * h * m[i] + t * t * (1 + 2 * u) * L[i + 1][1] - t * t * u * h * m[i + 1]; }; };
/** Smooth surface over a grid of points; `flip` turns it over. */
export function gridPart(rows, flip = false) {
  const P = [], N = [], I = [], m = rows.length, n = rows[0].length, at = (i, j) => rows[clamp(i, 0, m - 1)][clamp(j, 0, n - 1)];
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { P.push(...at(i, j)); const q = unit(cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1)))); N.push(...(flip ? q.map((v) => -v) : q)); }
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; I.push(...(flip ? [a, b, c, b, d, c] : [a, c, b, b, c, d])); }
  return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 };
}

const TOP = 3.62, HINGE = (y) => -9.47 - (y - 1.05) * 0.495, AFT = (y) => -9.985 - (y - 1.05) * 0.4133, LEAD = (y) => -7.61 - (y - 2.03) * 0.76;   // rudder hinge, trailing edge, leading edge without the dorsal part
export const FRONT = curve([[1.20, -3.77], [1.53, -5.10], [1.78, -6.15], [1.98, -6.97], [2.12, -7.42], [2.28, -7.76], [2.45, -7.93], [2.70, -8.119], [3.70, -8.879]]);
/** Top line of the hull beside the fin and half the width of the hole the generated fin leaves in it. */
const HULL = curve([[-10.1, 0.655], [-9.6, 0.800], [-9.1, 0.900], [-8.6, 0.975], [-8.1, 1.045], [-7.6, 1.108], [-7.1, 1.170], [-6.6, 1.213], [-6.1, 1.252], [-5.6, 1.269], [-5.1, 1.279], [-4.1, 1.289], [-3.4, 1.292]]);
const HOLE = curve([[-10.1, 0.075], [-9.6, 0.105], [-9.1, 0.150], [-8.6, 0.200], [-7.6, 0.200], [-7.1, 0.165], [-6.6, 0.150], [-6.1, 0.110], [-4.6, 0.090], [-4.2, 0.030], [-3.7, 0.004]]);
/** Where fin and rudder are painted, seen from the side: the hull's crown is unrolled in the paint (computeChartUv), so at its foot the fin takes the shift the hull has there, and
 *  loses it slowly on the way up. Unrolled like the hull itself, the stripes came out broken and the gap of the rudder bent. x = 9 keeps computeChartUv from unrolling again. */
const paintedAt = (part) => { const uvP = new Float32Array(part.P); for (let i = 0; i < uvP.length; i += 3) { const y = uvP[i + 1], z = uvP[i + 2], b = HULL(z), cw = b > 0.92 && b < 1.55 ? Math.sin((Math.PI * (b - 0.92)) / 0.63) ** 2 : 0, f = clamp((y - b) / 1.7, 0, 1); uvP[i] = 9; uvP[i + 1] = y + 0.24 * cw * Math.max(0, 0.75 - HOLE(z) - 0.03) * (1 - f * f * (3 - 2 * f)); } return Object.assign(part, { uvP }); };
/** Half thickness: a 9.7 % section over fin and rudder together, the thin dorsal blade ahead of it. */
function half(y, z) {
  const zl = LEAD(y), c = zl - AFT(y), s = (zl - z) / c, foil = s <= 0 ? 0 : 5 * 0.097 * c * (0.2969 * Math.sqrt(Math.min(1, s)) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1015 * s ** 4), d = FRONT(y) - z, blade = d <= 0 ? 0 : Math.min(0.13, 0.014 + 0.040 * d) * Math.sqrt(Math.min(1, d / 0.05));
  return Math.max(0.0035, s > 0 && s < 0.35 ? Math.hypot(foil, 0) + Math.max(0, blade - foil) * (1 - s / 0.35) ** 2 : s <= 0 ? blade : foil);
}

/** `old`: the generated fin and rudder; what they have above TOP (the bullet) is kept. Returns { fin, rudder }. */
export function cleanFin(oldFin, oldRudder) {
  const top = (part, y) => clipPart(part, [[0, 1, 0, y]]).hit, was = skinAt([oldFin], 0, [[TOP - 0.05, TOP + 0.05], [-11.2, -8.6]]), wasR = (z) => { try { return was(1, TOP, z); } catch { return null; } };
  const fin = [], rud = [], V = [-0.03, 0, 0.012, 0.028, 0.05, 0.08, 0.12, 0.18, 0.25, 0.33, 0.42, 0.52, 0.63, 0.74, 0.85, 0.94, 1], NS = 34;
  const base = (z) => HULL(z), yOf = (z, v) => lerp(base(z), TOP, v), solve = (f, a, b) => { for (let k = 0; k < 50; k++) { const m = (a + b) / 2; if (f(m) > 0) a = m; else b = m; } return (a + b) / 2; };
  const wide = (y, z, v) => { const d = Math.max(0, y - base(z)), R = 0.16, k = d < R ? (1 - d / R) ** 2.4 : 0; let h = half(y, z); h = Math.max(h, lerp(h, HOLE(z) + 0.030, k)); if (v > 0.85) { const o = wasR(z); if (o !== null) h = lerp(h, o, ((v - 0.85) / 0.15) ** 2 * (3 - 2 * ((v - 0.85) / 0.15))); } return h; };
  for (const sg of [1, -1]) {
    const rows = V.map((v) => { // each row runs at the same share of the height above the hull, from the leading edge to the hinge
      const zf = solve((z) => z - FRONT(yOf(z, v)), -3.0, -9.2), za = solve((z) => z - HINGE(yOf(z, v)) - 0.014, -8.5, -11.2);
      return Array.from({ length: NS + 1 }, (_, j) => { const t = j / NS, s = 0.55 * t * t + 0.45 * t ** 1.15, z = lerp(zf, za, s), y = yOf(z, v), e = j === 0 ? 0.0015 : wide(y, z, v); return [sg * Math.max(0.0015, e), y, z]; }); });
    fin.push(gridPart(rows, sg > 0));
    { const back = rows.map((r) => { const p = r.at(-1); return [p, [p[0], p[1], p[2] + 0.085], [0, p[1], p[2] + 0.085]]; }); fin.push(gridPart(back, sg > 0)); }   // cove round the nose of the rudder
    const W = Array.from({ length: 12 }, (_, i) => { const v = i / 11, yh = lerp(0.885, TOP - 0.06, v), ya = lerp(0.790, TOP - 0.06, v), zh = HINGE(yh), za = AFT(ya), h0 = half(yh, zh) - 0.001, L = [];   // the foot runs down along the tail cone
      for (let k = 0; k <= 6; k++) { const a = (Math.PI / 2) * (k / 6); L.push([sg * h0 * Math.sin(a), yh, zh + h0 * Math.cos(a)]); }
      for (let k = 1; k <= 9; k++) { const z = lerp(zh, za, k / 9), y = lerp(yh, ya, k / 9); L.push([sg * lerp(half(y, z), h0, Math.max(0, 1 - k / 2)), y, z]); } L.push([0, ya, za - 0.002]); return L; });
    rud.push(gridPart(W, sg > 0)); for (const [r, up] of [[W[0], -1], [W.at(-1), 1]]) rud.push(gridPart([r, r.map(([, y, z]) => [0, y, z])], (sg > 0) === (up > 0)));   // closed ends
  }
  return { fin: paintedAt(joinParts([...fin, top(oldFin, TOP - 0.004)])), rudder: paintedAt(joinParts([...rud, top(oldRudder, TOP - 0.03)])) };
}

/** Ventral strake: a flat blade from the hull, down and outboard, with a rounded edge, and the skin under its root, where the generated hull has a slit.
 *  `hull(y, z)`: half width of the hull, null in the slit. */
export function strake(sg, hull) {
  const root = curve([[-8.63, 0.012], [-8.38, -0.030], [-7.5, -0.212], [-6.87, -0.345], [-6.62, -0.420]]), TIP = curve([[-8.42, 0.655], [-8.09, 0.728], [-7.59, 0.808], [-7.11, 0.879], [-6.87, 0.902]]), TIPY = curve([[-8.42, -0.165], [-8.09, -0.253], [-7.59, -0.345], [-7.11, -0.440], [-6.87, -0.487]]);
  // across the slit: the cubic through two points of the skin above it and two below
  const bridge = (z) => { const L = []; for (const side of [1, -1]) { let k = 0.02; while (k < 0.16 && hull(root(z) + side * k, z) === null) k += 0.005; for (const e of [0.012, 0.055]) { const y = root(z) + side * (k + e), x = hull(y, z); if (x !== null) L.push([y, x]); } } if (L.length < 2) throw new Error(`no skin round the strake at ${z}`); return (y) => L.reduce((t, [a, x], i) => t + x * L.reduce((p, [b], j) => (j === i ? p : p * ((y - b) / (a - b))), 1), 0); };
  const NZ = 26, sides = [[], []], S = [-0.18, 0, 0.25, 0.5, 0.75, 0.93, 0.98, 1], skin = [];
  for (let i = 0; i <= NZ + 6; i++) { const z = lerp(-8.70, -6.50, i / (NZ + 6)), f = bridge(z); skin.push(Array.from({ length: 13 }, (_, k) => { const e = k / 6 - 1, y = root(z) + e * 0.085; return [sg * (f(y) - 0.0015 - 0.004 * Math.max(0, Math.abs(e) - 0.7)), y, z]; })); }
  for (let i = 0; i <= NZ; i++) { const t = i / NZ, zr = lerp(-8.60, -6.64, t), zt = lerp(-8.40, -6.88, t), a = [bridge(zr)(root(zr)), root(zr), zr], b = [TIP(zt), TIPY(zt), zt], along = sub(b, a), n = unit(cross(along, [0, 0, 1])), up = n[1] > 0 ? n : n.map((v) => -v), end = Math.min(1, 6 * Math.min(t, 1 - t));
    for (const [k, side] of [1, -1].entries()) sides[k].push(S.map((s) => { const h = lerp(0.013, 0.007, clamp(s, 0, 1)) * Math.sqrt(Math.max(0, 1 - clamp((s - 0.93) / 0.07, 0, 1) ** 2)) * Math.sqrt(end); return a.map((v, j) => v + along[j] * s + side * h * up[j]).map((v, j) => (j ? v : v * sg)); })); }
  return joinParts([gridPart(sides[0], sg < 0), gridPart(sides[1], sg > 0), gridPart(skin, sg < 0)]);
}

/** Tail cone aft of ZC, clean, in place of the generated one, which had a pit where the APU inlet belongs and a torn top:
 *  starboard, the APU inlet behind its wire screen, the S/G OUTLET louvre and the APU drain; underneath, the two starter-generator inlets. Returns { rest: hull ahead of it, skin, metal, dark, marks }. */
export function tailCone(hull) {
  const ZC = -8.92, ZE = -10.05, cut = clipPart(hull, [[0, 0, -1, -ZC]]), yc = (z) => lerp(0.38, 0.590, (ZC - z) / (ZC - ZE)), tri = [];
  for (const q of [cut.hit]) for (let t = 0; t < q.I.length; t += 3) tri.push([0, 1, 2].map((k) => [...q.P.subarray(q.I[t + k] * 3, q.I[t + k] * 3 + 3)]));
  /** Radius of the old skin at height z and angle a (0 = up, positive to port), null where it is open. */
  const old = (z, a) => { const u = [Math.sin(a), Math.cos(a)], y0 = yc(z); let best = null; for (const T of tri) { const lo = Math.min(T[0][2], T[1][2], T[2][2]), hi = Math.max(T[0][2], T[1][2], T[2][2]); if (z < lo || z > hi) continue; const L = []; for (let k = 0; k < 3; k++) { const p = T[k], q = T[(k + 1) % 3]; if ((p[2] - z) * (q[2] - z) <= 0 && p[2] !== q[2]) { const f = (z - p[2]) / (q[2] - p[2]); L.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f - y0]); } }
    if (L.length < 2) continue; const [p, q] = L, e = [q[0] - p[0], q[1] - p[1]], den = u[0] * e[1] - u[1] * e[0]; if (Math.abs(den) < 1e-12) continue; const r = (p[0] * e[1] - p[1] * e[0]) / den, w = (p[0] * u[1] - p[1] * u[0]) / den; if (r > 0.02 && w >= -1e-6 && w <= 1 + 1e-6 && (best === null || r > best)) best = r; } return best; };
  // smooth radius: harmonics of the angle, cubic along the cone, fitted to the port side (whole) and to the round pipe at the end
  const NH = 5, NQ = 4, n = NH * NQ, M = Array.from({ length: n }, () => Array(n + 1).fill(0)), f = (z, a) => { const t = (ZC - z) / (ZC - ZE), o = []; for (let q = 0; q < NQ; q++) for (let h = 0; h < NH; h++) o.push(t ** q * Math.cos(h * a)); return o; }, put = (z, a, r, w) => { const v = f(z, a); for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) M[i][j] += w * v[i] * v[j]; M[i][n] += w * v[i] * r; } };
  for (let i = 0; i < 14; i++) for (let k = 0; k <= 30; k++) { const z = lerp(ZC - 0.01, -9.88, i / 13), a = (Math.PI * k) / 30, r = old(z, a); if (r !== null && k > 2) put(z, a, r, 1); }
  for (let k = 0; k <= 30; k++) put(ZE, (Math.PI * k) / 30, 0.1235, 12);
  for (let a = 0; a < n; a++) { let p = a; for (let b = a; b < n; b++) if (Math.abs(M[b][a]) > Math.abs(M[p][a])) p = b; [M[a], M[p]] = [M[p], M[a]]; for (let b = 0; b < n; b++) if (b !== a) { const q = M[b][a] / M[a][a]; for (let k = a; k <= n; k++) M[b][k] -= q * M[a][k]; } }
  const C = M.map((r, a) => r[n] / r[a]), fit = (z, a) => f(z, a).reduce((t, v, k) => t + v * C[k], 0), NA = 72, joint = Array.from({ length: NA }, (_, k) => { const a = (2 * Math.PI * k) / NA, r = old(ZC - 0.002, a); return r === null ? null : r - fit(ZC, a); });
  const gap = (a) => { const q = (((a / (2 * Math.PI)) % 1) + 1) % 1 * NA, k = Math.floor(q), v = (i) => { for (let d = 0; d < 12; d++) for (const s of [d, -d]) { const g = joint[(i + s + 2 * NA) % NA]; if (g !== null) return g; } return 0; }; return lerp(v(k), v(k + 1), q - k); };   // meets the hull at the joint
  const R = (z, a) => { const t = Math.max(0, 1 - (ZC - z) / 0.30); return fit(z, a) + gap(a) * t * t * (3 - 2 * t); }, pt = (z, a, o = 0) => { const p = [Math.sin(a) * R(z, a), yc(z) + Math.cos(a) * R(z, a), z]; if (!o) return p; const e = 0.01, m = unit(cross(sub(pt(z, a + e), pt(z, a - e)), sub(pt(z + e, a), pt(z - e, a)))), g = m[0] * Math.sin(a) + m[1] * Math.cos(a) < 0 ? -1 : 1; return p.map((v, k) => v + g * o * m[k]); };
  const NZ = 26; let skin = gridPart(Array.from({ length: NZ + 1 }, (_, i) => Array.from({ length: NA + 1 }, (_, k) => pt(lerp(ZC + 0.004, ZE, i / NZ), (2 * Math.PI * k) / NA))), true);
  { const c = [0, yc(-9.4), -9.4]; let up = 0; for (let t = 0; t < skin.I.length; t += 3) { const i = skin.I[t] * 3; up += (skin.P[i] - c[0]) * skin.N[i] + (skin.P[i + 1] - c[1]) * skin.N[i + 1]; } if (up < 0) throw new Error('tail cone inside out'); }
  const metal = new Soup(), dark = new Soup(), mesh = new Soup(), white = new Soup(), D = Math.PI / 180;
  // local chart on the skin: u forward, v up along the arc, metres
  const chart = (z0, a0) => { const r0 = R(z0, a0), s = a0 < 0 ? 1 : -1; return (u, v, o = 0) => pt(z0 + u, a0 + (s * v) / r0, o); };
  const oval = (a, b, p, m = 28) => Array.from({ length: m }, (_, k) => { const t = (2 * Math.PI * k) / m, c = Math.cos(t), s = Math.sin(t); return [a * Math.sign(c) * Math.abs(c) ** p, b * Math.sign(s) * Math.abs(s) ** p]; });
  const both = (S, a, b, c, d) => S.quad(a, b, c, d).quad(a, d, c, b), band = (S, at, A, B, oa, ob) => { for (let k = 0; k < A.length; k++) { const l = (k + 1) % A.length; both(S, at(...A[k], oa), at(...A[l], oa), at(...B[l], ob), at(...B[k], ob)); } };
  const hole = (at, L, depth) => { const c = at(0, 0), m = unit(sub(at(0, 0, 0.1), c)), Q = L.map(([u, v]) => at(u, v)), pl = Q.map((p, k) => { const q = Q[(k + 1) % Q.length]; let w = unit(cross(sub(q, p), m)); if (sub(c, p).reduce((t, v, i) => t + v * w[i], 0) < 0) w = w.map((v) => -v); return [...w, p.reduce((t, v, i) => t + v * w[i], 0)]; }); pl.push([...m, c.reduce((t, v, i) => t + v * m[i], 0) - 0.12]);
    skin = clipPart(skin, pl).rest; const floor = L.map(([u, v]) => at(u, v, -depth)), mid = at(0, 0, -depth); for (let k = 0; k < L.length; k++) { const l = (k + 1) % L.length; both(dark, Q[k], Q[l], floor[l], floor[k]); dark.tri(floor[k], floor[l], mid).tri(floor[l], floor[k], mid); } };
  { // APU inlet: flush frame with its screws round a woven wire screen
    const at = chart(-9.29, -46 * D), L = oval(0.150, 0.092, 0.72), out = oval(0.176, 0.118, 0.72); hole(at, L, 0.10); band(white, at, L, out, 0.0022, 0.0022); band(dark, at, out, oval(0.1785, 0.1205, 0.72), 0.0024, 0.0004); for (let k = 0; k < 8; k++) { const [u, v] = oval(0.163, 0.105, 0.72, 8)[k]; metal.rod(at(u, v, 0), at(u, v, 0.0036), 0.0045, 0.0040, 8); }
    const inside = (u, v) => Math.abs(u / 0.150) ** (2 / 0.72) + Math.abs(v / 0.092) ** (2 / 0.72) <= 1, wire = (fixed, along, half) => { let a = -half; while (a < 0 && !inside(...(along ? [a, fixed] : [fixed, a]))) a += 0.002; if (a >= 0) return; const N = along ? 6 : 4; for (let k = 0; k < N; k++) { const p = lerp(a, -a, k / N), q = lerp(a, -a, (k + 1) / N); mesh.rod(at(...(along ? [p, fixed] : [fixed, p]), -0.004), at(...(along ? [q, fixed] : [fixed, q]), -0.004), 0.0013, 0.0013, 3, false); } };
    for (let k = -8; k <= 8; k++) wire(k * 0.0172, false, 0.1); for (let k = -5; k <= 5; k++) wire(k * 0.0165, true, 0.16);
  }
  { // S/G OUTLET: rounded plate with six louvres, the foremost open, four screws outside its corners
    const at = chart(-9.22, -108 * D), P = oval(0.120, 0.085, 0.42), hw = 0.0065; band(dark, at, P, oval(0.1225, 0.0875, 0.42), 0.0022, 0.0022); for (const [u, v] of [[-0.118, -0.083], [-0.118, 0.083], [0.118, -0.083], [0.118, 0.083]]) metal.rod(at(u, v, 0), at(u, v, 0.003), 0.0058, 0.0050, 10);
    for (let k = 0; k < 6; k++) { const u = -0.078 + k * 0.031, open = k === 5; if (open) { const L = oval(0.010, 0.060, 0.5, 20).map(([a, b]) => [a + u, b]); hole((a, b, o = 0) => at(a + u, b, o), oval(0.010, 0.060, 0.5, 20), 0.03); band(white, at, L, L.map(([a, b]) => [u + (a - u) * 1.25, b * 1.03]), 0.0020, 0.0004); continue; }
      const m = 8; for (let i = 0; i < m; i++) { const v0 = lerp(-0.060, 0.060, i / m), v1 = lerp(-0.060, 0.060, (i + 1) / m), h = (v) => 0.0085 * Math.sqrt(Math.max(0, 1 - Math.abs(v / 0.060) ** 6)); both(white, at(u + 0.014, v0, 0.0003), at(u + 0.014, v1, 0.0003), at(u - 0.008, v1, h(v1)), at(u - 0.008, v0, h(v0))); both(dark, at(u - 0.008, v0, h(v0)), at(u - 0.008, v1, h(v1)), at(u - 0.0084, v1, 0.0004), at(u - 0.0084, v0, 0.0004)); both(dark, at(u - 0.0058, v0, h(v0) * 0.91 + 0.0006), at(u - 0.0058, v1, h(v1) * 0.91 + 0.0006), at(u - 0.0084, v1, h(v1) + 0.0006), at(u - 0.0084, v0, h(v0) + 0.0006));   /* dark lip, seen from every side */ } }   // louvres open aft
  }
  { const at = chart(-9.19, -136 * D); metal.rod(at(0, 0, 0), at(0, 0, 0.016), 0.0085, 0.0080, 14, false); dark.rod(at(0, 0, 0), at(0, 0, 0.0145), 0.0062, 0.0062, 12); for (let k = 0; k < 3; k++) { const a = Math.PI * (0.5 + (2 * k) / 3); metal.rod(at(0.024 * Math.cos(a), 0.024 * Math.sin(a), 0), at(0.024 * Math.cos(a), 0.024 * Math.sin(a), 0.002), 0.005, 0.0045, 8); } }   // APU drain
  { // square access plate between the outlet and the joint, a little turned, a screw in each corner
    const at = chart(-9.048, -132 * D), turn = (q) => q.map(([a, b]) => [a * 0.94 - b * 0.34, a * 0.34 + b * 0.94]); band(dark, at, turn(oval(0.080, 0.080, 0.22)), turn(oval(0.0825, 0.0825, 0.22)), 0.0022, 0.0022);
    for (const [u, v] of turn([[-0.066, -0.066], [-0.066, 0.066], [0.066, -0.066], [0.066, 0.066]])) { metal.rod(at(u, v, 0), at(u, v, 0.0026), 0.0058, 0.0052, 10); dark.rod(at(u, v, 0), at(u, v, 0.0030), 0.0020, 0.0020, 6); }
  }
  for (const s of [1, -1]) { // starter-generator inlets underneath: low hoods open towards the nose
    const at = chart(-9.28, s * 157 * D), NW = 12, ST = [[0.055, 1, 0.044], [0.03, 1, 0.047], [-0.02, 0.96, 0.043], [-0.08, 0.80, 0.031], [-0.14, 0.52, 0.014], [-0.19, 0.18, 0.001]], ring = (u, w, h) => Array.from({ length: NW + 1 }, (_, k) => { const t = Math.PI * (k / NW); return at(u - 0.022 * Math.sin(t) * (w === 1 && u > 0.04 ? -1 : 0), 0.056 * w * Math.cos(t), h * Math.sin(t) ** 0.8 - 0.001); }), G = ST.map((q) => ring(...q));
    const out = gridPart(G, false), t = out.I.length ? (() => { const i = Math.floor(NW / 2) + (NW + 1); return [0, 1, 2].reduce((v, k) => v + out.N[i * 3 + k] * (at(0, 0, 0.1)[k] - at(0, 0)[k]), 0); })() : 1; skin = joinParts([skin, gridPart(G, t < 0)]);
    const I = ST.slice(0, 3).map(([u, w, h]) => ring(u, w * 0.93, h - 0.003)); for (let i = 0; i < 2; i++) for (let k = 0; k < NW; k++) both(dark, I[i][k], I[i][k + 1], I[i + 1][k + 1], I[i + 1][k]); for (let k = 0; k < NW; k++) { both(white, G[0][k], G[0][k + 1], I[0][k + 1], I[0][k]); const c = at(-0.02, 0, 0); dark.tri(I[2][k], I[2][k + 1], c).tri(I[2][k + 1], I[2][k], c); }
  }
  const line = (z) => { for (let k = 0; k < NA; k++) { const a = (2 * Math.PI * k) / NA, b = (2 * Math.PI * (k + 1)) / NA; both(dark, pt(z, a, 0.0006), pt(z, b, 0.0006), pt(z - 0.003, b, 0.0006), pt(z - 0.003, a, 0.0006)); } }; line(ZC - 0.004); line(-9.84);   // joints of the removable cone and of its cap
  const word = (z0, a0, hw, hh) => { const at = chart(z0, a0 * D); return (a, b) => at(lerp(-hw, hw, a), lerp(hh, -hh, b), 0.0015); };   // printed left to right as seen from starboard: aft to forward
  return { rest: cut.rest, skin: joinParts([skin, white.part()]), metal: metal.part(), dark: dark.part(), mesh: mesh.part(), marks: { SG_OUTLET: word(-9.22, -121.5, 0.045, 0.0085), APU_DRAIN: word(-9.19, -142, 0.045, 0.0085) } };
}
