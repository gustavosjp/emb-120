import { EXHAUST, droop } from './exhaust.mjs';
import { Soup } from './details.mjs';
// Smooth nacelle: the Tripo sculpt of the port nacelle is dented aft and ragged where the wing went through it. Behind the intake it is rebuilt here
// as a lofted surface: the sculpt is sampled in slices (radius per angle round the slice's centre), the samples are smoothed across angle and
// along the length, and the tail under the exhaust is given the nacelle flap of the photos.
// glTF metres, x left, y up, z forward; port nacelle.

const CX = 3.37, NA = 96;
/** Flap on the tail of the nacelle: z of its hinge line, z0 where the round section starts to turn square, zTail its trailing edge [EST]. */
export const HINGE = { z0: -1.00, z: -1.15, zTail: -2.10 };

const FX = 3.297, flapBox = (t) => ({ hw: lerp(0.425, 0.440, t), top: lerp(-0.440, -0.958, t), bot: lerp(-1.075, -0.976, t) });
/** Is this point of the loft on the flat deck of the nacelle flap (up to its corners)? */
export const onDeck = (x, y, z) => { if (z > HINGE.z + 1e-3) return false; const b = flapBox((HINGE.z - z) / (HINGE.z - HINGE.zTail)); return y > (b.top + b.bot) / 2 && Math.abs(x - FX) <= b.hw * 2 ** (-1 / 16) + 2e-4 && z > HINGE.zTail - 1e-3; };

/** Walls either side of the joint, closing the nacelle and the front of its flap when the flap is down; the upper edge stays under the exhaust duct. */
function bulkheads(jr, z) {
  const cap = (yMax, zz, nz) => {
    const R = jr.map(([x, y]) => [FX + (x - FX) * 0.985, Math.min(yMax, y * 0.985 - 0.011), zz]), c = [FX, -0.76, zz], P = [], N = [], I = [];
    for (let b = 0; b < R.length; b++) for (const p of [c, R[b], R[(b + 1) % R.length]]) { I.push(P.length / 3); P.push(...p); N.push(0, 0, nz); }
    return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 };
  };
  return { rear: cap(-0.455, z + 0.004, -1), front: cap(-0.455, z - 0.006, 1) };
}
/** Aft ends of the two fairings, either side of the duct, above the bulkhead. */
function fairingEnd(top) {
  const [ex, ey, a, b] = ductAt(HINGE.z, 0), P = [], N = [], I = [], n = 80, x0 = FX - 0.418, x1 = FX + 0.418, z = HINGE.z + 0.004, lo = -0.458;
  const span = (x) => { const t = top(x) - 0.002, u = (x - ex) / a; return Math.abs(u) >= 1 ? [lo, t] : [lo, Math.max(lo, ey - b * Math.sqrt(1 - u * u))]; };
  for (let k = 0; k < n; k++) { const p = x0 + ((x1 - x0) * k) / n, q = x0 + ((x1 - x0) * (k + 1)) / n, A = span(p), B = span(q); if (A[1] <= A[0] && B[1] <= B[0]) continue;
    for (const [x, y] of [[p, A[0]], [p, A[1]], [q, B[1]], [p, A[0]], [q, B[1]], [q, B[0]]]) { I.push(P.length / 3); P.push(x, y, z); N.push(0, 0, -1); } }
  return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 };
}
/** The sheets that close the fairings aft: from their edge on the hinge line down to the deck, either side of the duct, with a rivet row. */
const AFT = 0.17;
function fairingAft(top) {
  const P = [], N = [], I = [], rivets = [], z1 = HINGE.z - AFT, yB = flapBox(AFT / (HINGE.z - HINGE.zTail)).top + 0.004, nu = 14, nv = 12;
  for (const sd of [-1, 1]) {
    const flank = EXHAUST.cx + sd * EXHAUST.a * 0.985, yF = top(flank), at = (u, v) => {
      const z = lerp(HINGE.z, z1, v), [ex, ey, a, b] = ductAt(z, -0.001), yi = lerp(yF, yB, v), h = Math.abs((yi - ey) / b), hw = yi > ey ? a : h >= 1 ? 0.02 : Math.max(0.02, a * Math.sqrt(1 - h * h));
      const xo = FX + sd * 0.424, x = lerp(xo, ex + sd * hw, u), t = top(lerp(xo, flank, u)); return [x, lerp(Math.max(t, -0.44), yB, v), z];
    };
    const base = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...at(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (sd > 0) I.push(a, b, d, a, d, c); else I.push(a, d, b, a, c, d); }
    for (let i = 0; i < 9; i++) rivets.push([at((i + 0.5) / 11, 0.90), sd]); for (let i = 0; i < 9; i++) rivets.push([at((i + 0.5) / 11, 0.10), sd]);
  }
  const Nn = normals(P, I); let up = 0; for (let i = 2; i < Nn.length; i += 3) up += Nn[i]; if (up > 0) { for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; for (let i = 0; i < Nn.length; i++) Nn[i] = -Nn[i]; }   // facing aft
  const S = new Soup(); for (const [p, sd] of rivets) { let b = 0, d = 9; for (let i = 0; i < P.length; i += 3) { const e = Math.hypot(P[i] - p[0], P[i + 1] - p[1], P[i + 2] - p[2]); if (e < d) { d = e; b = i; } } const n = [Nn[b], Nn[b + 1], Nn[b + 2]]; S.rod(p, p.map((q, k) => q + n[k] * 0.0016), 0.0036, 0.0026, 6); }
  return { skin: { P: new Float32Array(P), N: Nn, I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 }, rivets: S.part() };
}
export const FLAP_HINGE = [[FX - 0.40, -1.045, HINGE.z], [FX + 0.40, -1.045, HINGE.z]];

/** The duct's outline at z, `g` larger (lib/exhaust.mjs); ahead of its front end it sinks into the nacelle, so the hump grows out of the crown. */
const HUMP = -0.32, EASE = (t) => t * t * (3 - 2 * t);
const ductAt = (z, g) => { const E = EXHAUST, u = EASE(Math.max(0, Math.min(1, (HUMP - z) / (HUMP - E.z0)))); return [E.cx, E.cy - droop(z) - 0.24 * (1 - u), E.a * (0.72 + 0.28 * u) + g, E.b * (0.72 + 0.28 * u) + g]; };
/** Outline and duct wrapped together: the flat fairings that slope from the duct's flanks to the shoulders of the nacelle. */
function wrapDuct(ring, z) {
  const Q = NA / 4, U = Array.from({ length: 2 * Q + 1 }, (_, k) => (NA - Q + k) % NA), [ex, ey, a, b] = ductAt(z, 0.004);   // the upper half, from flank to flank
  const pts = U.map((k) => ring[k].slice(0, 2)); for (let k = 0; k < 96; k++) { const t = (2 * Math.PI * k) / 96; pts.push([ex + a * Math.sin(t), ey + b * Math.cos(t)]); }
  const L = pts[0], R = pts[2 * Q]; pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const up = []; for (const p of pts) { while (up.length > 1) { const [o, q] = up.slice(-2); if ((q[0] - o[0]) * (p[1] - o[1]) - (q[1] - o[1]) * (p[0] - o[0]) >= 0) up.pop(); else break; } up.push(p); }   // upper hull, left to right
  const top = (x) => { for (let k = 0; k < up.length - 1; k++) if (x >= up[k][0] && x <= up[k + 1][0]) return up[k][1] + ((up[k + 1][1] - up[k][1]) * (x - up[k][0])) / (up[k + 1][0] - up[k][0] || 1); return -9; };
  // the vertices of the upper half spread evenly along the wrapped outline (the sculpt leaves wide gaps between them on the crown)
  const path = [L, ...up.filter((p) => p !== L && p !== R), R], s = [0]; for (let k = 1; k < path.length; k++) s.push(s[k - 1] + Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]));
  const w = EASE(Math.max(0, Math.min(1, (HUMP - z) / 0.2))), out = ring.map((p) => [...p]);
  U.forEach((v, n) => { const d = (s[s.length - 1] * n) / (2 * Q); let k = 1; while (k < path.length - 1 && s[k] < d) k++; const f = (d - s[k - 1]) / (s[k] - s[k - 1] || 1); for (const j of [0, 1]) out[v][j] = lerp(out[v][j], path[k - 1][j] + (path[k][j] - path[k - 1][j]) * f, w); });
  return { top, ring: out };
}

export function smoothNacelle(part, { zFront = 1.95, zTail = HINGE.zTail, dz = 0.025, keep = 2.0 } = {}) {
  const P = part.P, used = new Uint8Array(P.length / 3); for (const i of part.I) used[i] = 1;
  // 1. slices of the sculpt every 0.05 m: centre height, and the outermost radius in each angle bin
  const SZ = 0.05, zs = []; for (let z = zFront + 0.05; z >= zTail - 0.001; z -= SZ) zs.push(z);
  const raw = zs.map((z) => {
    const pts = []; for (let i = 0; i < used.length; i++) if (used[i] && Math.abs(P[i * 3 + 2] - z) < 0.03) pts.push([P[i * 3], P[i * 3 + 1]]);
    let top = -9, bot = 9; for (const [, y] of pts) { top = Math.max(top, y); bot = Math.min(bot, y); }
    return { z, pts, top, bot };
  });
  // centre height: smoothed mid of top and bottom
  const cyRaw = raw.map((s) => (s.top + s.bot) / 2), cy = cyRaw.map((_, k) => avg(cyRaw, k, 3));
  const R = raw.map((s, k) => {
    const r = new Float64Array(NA).fill(NaN);
    for (const [x, y] of s.pts) { const a = Math.atan2(x - CX, y - cy[k]), b = ((Math.round((a / (2 * Math.PI)) * NA) % NA) + NA) % NA, d = Math.hypot(x - CX, y - cy[k]); if (!(d <= r[b])) r[b] = d; }
    return r;
  });
  // a sculpted bin can be inside the skin (the wing cut, the gear well): keep only bins near the slice's own smooth outline
  for (const r of R) fillRing(r);
  for (let pass = 0; pass < 2; pass++) for (const r of R) { const m = ringMedian(r, 9); for (let b = 0; b < NA; b++) if (r[b] < m[b] - 0.025 || r[b] > m[b] + 0.02) r[b] = NaN; fillRing(r); }
  // 2. smooth along the length and round
  const S = R.map((_, k) => Float64Array.from({ length: NA }, (_, b) => { let t = 0, w = 0; const m = Math.min(k, R.length - 1 - k), J = m < 4 ? 4 : Math.min(9, m), sg = 2 + 1.8 * Math.max(0, Math.min(1, (m - 4) / 5));   // 0.19 m along the length away from the ends: less left ripples across the crown
    for (let j = -J; j <= J; j++) { const q = R[k + j]; if (!q) continue; const g = Math.exp(-(j * j) / (2 * sg * sg)); for (let c = -2; c <= 2; c++) { const h = g * Math.exp(-(c * c) / 2); t += h * q[(b + c + NA) % NA]; w += h; } } return t / w; }));
  // 3. tail under the exhaust: flat top dropping to a vertical knife edge [EST]
  const at = (z) => { const u = (zs[0] - z) / SZ, k = Math.max(0, Math.min(zs.length - 2, Math.floor(u))), f = Math.max(0, Math.min(1, u - k)); return [k, f]; };
  const cub = (q, k, f) => { const n = zs.length - 1, a = q(Math.max(0, k - 1)), b = q(k), c = q(k + 1), d = q(Math.min(n, k + 2)); return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a))); };   // through the slices without a kink at each: straight between them, the crown reflected as a stack of bands
  const ring = (z0) => {
    let z = Math.max(z0, HINGE.z0);   // aft of the round section the outline is its last one, drawn straight to the flap's box: flat fairings either side of the duct
    const [k, f] = at(z), c = cub((i) => cy[i], k, f), out = [];
    for (let b = 0; b < NA; b++) {
      const a = (2 * Math.PI * b) / NA; let r = cub((i) => S[i][b], k, f), x = CX + r * Math.sin(a), y = c + r * Math.cos(a);
      if (z > -1.10 && z < 0.85 && y > -1.0 && y < -0.16) {   // keep the main gear well (x 2.985..3.685 up to y -0.22) inside the skin
        const m = 0.025 * Math.min(1, (y + 1.0) / 0.1, (-0.16 - y) / 0.06); const wz = Math.min(1, Math.max(0, (z + 1.08) / 0.08), Math.max(0, (0.85 - z) / 0.1)), tx = x > CX ? Math.max(x, 3.685 + m) : Math.min(x, 2.985 - m); x += (tx - x) * wz * wz * (3 - 2 * wz);
      }
      if (z < -0.2 && y > -0.17 && y < 0.12) {   // and no step above the widened part: the width fades in over the shoulder
        const u = Math.min(1, (-0.2 - z) / 0.3) * Math.min(1, (0.12 - y) / 0.28), v = u * u * (3 - 2 * u), tx = x > CX ? Math.max(x, 3.688) : Math.min(x, 2.980); x += (tx - x) * v;
      }
      z = z0;
      if (z < HINGE.z0) {   // nacelle flap: from its hinge aft a box as wide as the nacelle, flat dark deck sloping down to a straight trailing edge
        const f = Math.min(1, (HINGE.z0 - z) / (HINGE.z0 - HINGE.z)), s = f, t = Math.max(0, (HINGE.z - z) / (HINGE.z - zTail));
        const { hw, top, bot } = flapBox(t), q = 16, m = (Math.abs(Math.sin(a)) ** q + Math.abs(Math.cos(a)) ** q) ** (1 / q);
        x = lerp(x, FX + (hw * Math.sin(a)) / m, s); y = lerp(y, (top + bot) / 2 + ((top - bot) / 2) * (Math.cos(a) / m), s);
      }
      out.push([x, y, z]); z = Math.max(z0, HINGE.z0);
    }
    return out;
  };
  const wrap = (z) => wrapDuct(ring(z), z).ring;
  const rows = []; let gap = -1;   // `gap`: the wrapped skin ends on the hinge line and the flap's box starts there
  for (let k = 0, z = Math.min(keep, zFront); z >= zTail - 1e-9; z = Math.min(keep, zFront) - dz * ++k) { if (Math.abs(z - HINGE.z) < 1e-6) { rows.push(wrap(z)); gap = rows.length - 1; rows.push(ring(z)); } else rows.push(z > HINGE.z && z < HUMP ? wrap(z) : ring(z)); }
  if (gap < 0) throw new Error('no row of the nacelle on the hinge line');
  // 4. mesh with smooth normals; the tail is closed with a short vertical edge
  const Pn = [], I = []; rows.forEach((r) => r.forEach((p) => Pn.push(...p)));
  for (let k = 0; k < rows.length - 1; k++) if (k !== gap) for (let b = 0; b < NA; b++) { const a = k * NA + b, c = k * NA + ((b + 1) % NA), d = a + NA, e = c + NA; I.push(a, d, c, c, d, e); }
  const last = (rows.length - 1) * NA, tip = Pn.length / 3, tl = rows[rows.length - 1], m = tl.reduce((s, p) => s.map((v, i) => v + p[i] / NA), [0, 0, 0]); Pn.push(m[0], m[1], m[2] - 0.01);
  for (let b = 0; b < NA; b++) I.push(last + b, tip, last + ((b + 1) % NA));
  const N = normals(Pn, I), out = { P: new Float32Array(Pn), N, I: new Uint32Array(I), count: Pn.length / 3, tris: I.length / 3 };
  let mn = [9, 9, 9], mx = [-9, -9, -9]; for (let i = 0; i < Pn.length; i += 3) for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], Pn[i + j]); mx[j] = Math.max(mx[j], Pn[i + j]); }
  // front ring for the inlet (lib/inlet.mjs) and the dark joint along the flap's hinge line
  const jr = ring(HINGE.z), o = [CX - 0.07, (Math.max(...jr.map((p) => p[1])) + Math.min(...jr.map((p) => p[1]))) / 2], grow = (z, d) => jr.map((p) => { const l = Math.hypot(p[0] - o[0], p[1] - o[1]); return [p[0] + ((p[0] - o[0]) / l) * d, p[1] + ((p[1] - o[1]) / l) * d, z]; });
  const jA = grow(HINGE.z + 0.005, 0.002), jB = grow(HINGE.z - 0.005, 0.002), jP = [...jA, ...jB].flat(), jI = []; for (let b = 0; b < NA; b++) { const c = (b + 1) % NA; jI.push(b, b + NA, c, c, b + NA, c + NA); }
  return { ...out, min: mn, max: mx, front: rows[0], bulkheads: bulkheads(jr, HINGE.z), fairingEnd: fairingEnd(wrapDuct(jr, HINGE.z).top), fairingAft: fairingAft(wrapDuct(jr, HINGE.z).top), joint: { P: new Float32Array(jP), N: normals(jP, jI), I: new Uint32Array(jI), count: 2 * NA, tris: jI.length / 3 } };
}

/** The sculpt with everything aft of z removed (the front, round the intake, is kept). */
export function frontOf(part, z) {
  const I = []; for (let t = 0; t < part.I.length; t += 3) { const a = part.I[t], b = part.I[t + 1], c = part.I[t + 2]; if (Math.min(part.P[a * 3 + 2], part.P[b * 3 + 2], part.P[c * 3 + 2]) >= z) I.push(a, b, c); }
  return { ...part, I: new Uint32Array(I), tris: I.length / 3 };
}

const lerp = (a, b, t) => a + (b - a) * t;
const avg = (A, k, n) => { let t = 0, w = 0; for (let j = -n; j <= n; j++) if (A[k + j] !== undefined) { t += A[k + j]; w++; } return t / w; };
function fillRing(r) {
  const n = r.length, ok = []; for (let b = 0; b < n; b++) if (!Number.isNaN(r[b])) ok.push(b); if (!ok.length) { r.fill(0.4); return; }
  for (let b = 0; b < n; b++) if (Number.isNaN(r[b])) { let p = ok[0], q = ok[0]; for (const o of ok) { if (o < b) p = o; } for (const o of [...ok].reverse()) { if (o > b) q = o; } if (p > b) p = ok[ok.length - 1]; if (q < b) q = ok[0];
    const dp = (b - p + n) % n, dq = (q - b + n) % n; r[b] = dp + dq ? (r[p] * dq + r[q] * dp) / (dp + dq) : r[p]; }
}
function ringMedian(r, w) { const n = r.length; return Array.from({ length: n }, (_, b) => { const v = []; for (let c = -w; c <= w; c++) v.push(r[(b + c + n) % n]); v.sort((x, y) => x - y); return v[w]; }); }
export function normals(P, I) {
  const N = new Float32Array(P.length);
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]]; const u = [0, 1, 2].map((j) => P[b * 3 + j] - P[a * 3 + j]), v = [0, 1, 2].map((j) => P[c * 3 + j] - P[a * 3 + j]); const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of [a, b, c]) for (let j = 0; j < 3; j++) N[i * 3 + j] += n[j]; }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N;
}
