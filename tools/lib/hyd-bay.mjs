// Nose hydraulic compartment on the right side, its hatch, and the lever of the ground valve of the gear doors, read from photos of a real EMB-120
//. Built as if on the left (x outboard) and mirrored at the end. Sizes are scaled from the nose gear door in the photos [EST].
import { cutHatch, facing, fine, joinUv, kit, lerp, box, path, sheet, skinOf, tube, unit } from './bay-kit.mjs';
import { Soup } from './details.mjs';
import { mirror } from './nose-sensors.mjs';

export const HATCH = { z0: 6.09, z1: 6.76, y0: -0.785, y1: -0.205, r: 0.085, gap: 0.003, deg: 92, inset: 0.028, ahead: 0.145 };
const BAY = { x0: 0.452, z0: 6.045, z1: 6.900, y0: -0.800, y1: -0.165 };
/** Boxes of tools/hyd.png (1024 x 1024, tools/make-hyd-sheet.py). */
const label = (i) => [250 + (i % 3) * 150, 310 + Math.floor(i / 3) * 66, 390 + (i % 3) * 150, 370 + Math.floor(i / 3) * 66];
const BOX = { valve: [1, 1, 339, 229], lock: [1, 241, 239, 419], door: [351, 1, 689, 299], acc: [701, 1, 1022, 219], data: [911, 231, 1022, 399], text: [220, 880, 700, 920], dot: [212, 536, 300, 624], screen: [356, 496, 604, 744] };

export function hydBay(whole) {
  const H = HATCH, hull = mirror(whole), { hull: rest, door } = cutHatch(hull, H), { X, nrm, on } = skinOf(hull, [[-0.95, 0.35], [5.6, 7.4]]), B = BAY;
  const P = (u, v, x) => [x, lerp(H.y1, H.y0, v), lerp(H.z0, H.z1, u)];   // u 0..1 aft to forward, v 0..1 top to bottom of the opening, as in the photos
  const plate = (at, bx, na = 1, nb = 1, dir = [1, 0, 0]) => { const q = sheet(at, bx, na, nb); for (let t = 0; t < q.I.length; t += 3) if (q.N[t * 3] * dir[0] + q.N[t * 3 + 1] * dir[1] + q.N[t * 3 + 2] * dir[2] < 0) { [q.I[t + 1], q.I[t + 2]] = [q.I[t + 2], q.I[t + 1]]; for (let k = 0; k < 9; k++) q.N[t * 3 + k] *= -1; } return q; };

  // ---- hatch: two cream goosenecks at its forward edge, three latches, document pouch and black placard inside
  const ya = -0.385, yb = -0.655, zp = H.z1 + H.ahead, h0 = [X(ya, zp) - H.inset, ya, zp], h1 = [X(yb, zp) - H.inset, yb, zp];
  const D = kit(), O = fine(H, H.gap), T = 0.018, rim = O.map(([z, y]) => on(y, z)), inn = O.map(([z, y]) => on(y, z, -T)), cz = (H.z0 + H.z1) / 2, cy = (H.y0 + H.y1) / 2;
  for (let k = 0; k < O.length; k++) { const j = (k + 1) % O.length; D.edge.quad(rim[k], rim[j], inn[j], inn[k]); }
  { const ring = (f, o) => O.map(([z, y]) => on(lerp(cy, y, f), lerp(cz, z, f), -T - o)); let a = inn; for (const [f, o] of [[0.90, 0], [0.84, 0.010], [0.6, 0.010], [0.4, 0.010], [0.2, 0.010], [0.02, 0.010]]) { const b = ring(f, o); D.inner.loft(a, b, f === 0.02); a = b; } }
  const TI = T + 0.010, dp = (u, v, o) => { const [, y, z] = P(u, v, 0); return on(y, z, -TI - o); };
  for (const [p, y] of [[h0, ya], [h1, yb]]) {
    const q = (dx, dz) => [p[0] + dx, y, p[2] + dz]; tube(D.arm, [q(0, 0), q(-0.10, 0.010), q(-0.168, -0.040), q(-0.165, -0.11), q(-0.095, -0.180), on(y, H.z1 - 0.085, -TI + 0.002)], 0.0105, 14); D.arm.rod([p[0], y - 0.016, p[2]], [p[0], y + 0.016, p[2]], 0.013, 0.013, 14);
    const e = (dy, dz, o) => on(y + dy, H.z1 - dz, -TI - o); D.inner.loft([e(-0.030, 0.06, 0), e(0.030, 0.06, 0), e(0.022, 0.17, 0), e(-0.022, 0.17, 0)], [e(-0.024, 0.065, 0.010), e(0.024, 0.065, 0.010), e(0.017, 0.165, 0.010), e(-0.017, 0.165, 0.010)], true); for (const dz of [0.08, 0.15]) D.metal.rod(e(0, dz, 0.009), e(0, dz, 0.014), 0.006, 0.005, 8);
  }
  for (const [u, v, h] of [[0.55, 0.19, 0], [0.18, 0.69, 1], [0.53, 0.945, 0]]) {
    const [, y, z] = P(u, v, 0), a = (dy, dz, o) => on(y + (h ? dz : dy), z + (h ? dy : dz), o), q = (k0, k1, w, o) => [a(k0, -w, o), a(k1, -w, o), a(k1, w, o), a(k0, w, o)]; D.metal.loft(q(-0.020, 0.020, 0.013, -T), q(-0.018, 0.018, 0.011, -TI - 0.022), true);
    for (const [S, k0, k1] of [[D.latch, -0.026, 0.004], [D.metal, 0.005, 0.026]]) S.loft(q(k0, k1, 0.008, 0.0005), q(k0, k1, 0.007, 0.002), true);
  }
  { // pouch: open at the top, its lip rolled out
    const n = 14, row = (v, b, u0 = 0.36, u1 = 0.73) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return dp(lerp(u0, u1, t), v + 0.02 * Math.sin(Math.PI * t), 0.002 + b * Math.min(1, 1.6 * Math.sin(Math.PI * t))); });
    const R = [[0.44, 0.080], [0.47, 0.086], [0.55, 0.074], [0.68, 0.062], [0.80, 0.044], [0.86, 0.004]].map(([v, b]) => row(v, b)); for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n; i++) D.pouch.quad(R[j][i], R[j][i + 1], R[j + 1][i + 1], R[j + 1][i]);
    tube(D.pouch, R[0], 0.007, 8); const bk = row(0.42, 0), fl = row(0.60, 0.030); for (let i = 0; i < n; i++) D.black.quad(bk[i], bk[i + 1], fl[i + 1], fl[i]); }
  tube(D.black, [dp(0.80, 0.435, 0.002), dp(0.89, 0.455, 0.030), on(lerp(H.y1, H.y0, 0.44), H.z1 - 0.012, -T - 0.030)], 0.006, 8); D.metal.rod(dp(0.80, 0.435, 0), dp(0.80, 0.435, 0.010), 0.010, 0.009, 10);
  const inside = nrm(cy, cz).map((v) => -v), doorPlates = plate((a, b) => dp(lerp(0.97, 0.76, a), lerp(0.48, 0.76, b), 0.0015), BOX.door, 4, 4, inside);
  const print = (name, u, v, w, h, n = 8, z = null, y = null) => { const [, y0, z0] = P(u, v, 0), Y = y ?? y0, Z = z ?? z0, q = plate((a, b) => on(Y + (0.5 - b) * h, Z + (a - 0.5) * w, 0.0025), BOX[name], n, n); for (let i = 0; i < q.P.length; i += 3) q.N.set(nrm(q.P[i + 1], q.P[i + 2]), i); return q; };
  const doorMarks = joinUv([print('dot', 0.55, 0.69, 0.040, 0.040), print('text', 0.545, 0.855, 0.200, 0.0167, 10)]), marks = print('screen', 0, 0, 0.185, 0.185, 8, 5.90, 0.070);

  // ---- compartment
  const F = kit(), L = [], N = 14, zs = Array.from({ length: N + 1 }, (_, i) => lerp(B.z0, B.z1, i / N)), ys = Array.from({ length: N + 1 }, (_, i) => lerp(B.y0, B.y1, i / N));
  const wall = (S, pts) => { for (let i = 0; i < pts.length - 1; i++) { const o = (k) => X(...pts[k]) - 0.004, p = (k, x) => [x, ...pts[k]]; S.quad(p(i, B.x0), p(i, o(i)), p(i + 1, o(i + 1)), p(i + 1, B.x0)); } };
  wall(F.wall, zs.map((z) => [B.y0, z])); wall(F.wall, zs.map((z) => [B.y1, z])); wall(F.lime, ys.map((y) => [y, B.z0])); wall(F.lime, ys.map((y) => [y, B.z1])); F.wall.quad([B.x0, B.y0, B.z0], [B.x0, B.y0, B.z1], [B.x0, B.y1, B.z1], [B.x0, B.y1, B.z0]);
  { const seal = fine(H, -0.004), lip = fine(H, 0.010); for (let k = 0; k < seal.length; k++) { const j = (k + 1) % seal.length, s = (Q, i, o) => on(Q[i][1], Q[i][0], o); F.black.rod(s(seal, k, -0.014), s(seal, j, -0.014), 0.009, 0.009, 8, false); F.trim.quad(s(seal, k, -0.022), s(seal, j, -0.022), s(lip, j, -0.040), s(lip, k, -0.040)); } }
  { // light green sill under the opening and web at its forward edge
    const sill = (z, t) => [X(B.y0 + 0.02, z) - 0.030 - 0.085 * t, lerp(H.y0 + 0.004, H.y0 + 0.078, t), z], web = (y, t) => [X(y, B.z1 - 0.1) - 0.040 - 0.115 * t, y, lerp(H.z1 - 0.006, H.z1 - 0.070, t)];
    for (let i = 0; i < N; i++) { F.lime.quad(sill(zs[i], 0), sill(zs[i + 1], 0), sill(zs[i + 1], 1), sill(zs[i], 1)); F.lime.quad(web(ys[i], 0), web(ys[i + 1], 0), web(ys[i + 1], 1), web(ys[i], 1)); }
    for (const [v, t] of [[0.16, 0.5], [0.22, 0.35], [0.22, 0.7], [0.29, 0.5], [0.52, 0.4], [0.62, 0.6]]) { const c = web(lerp(H.y1, H.y0, v), t); F.black.rod(c, [c[0] + 0.0012, c[1], c[2] - 0.0012], 0.005, 0.005, 10); }
    for (const z of [6.40, 6.55, 6.25]) for (const t of [0.35, 0.65]) { const c = sill(z, t); F.rivet.rod(c, [c[0] + 0.001, c[1] + 0.002, c[2]], 0.004, 0.003, 8); } }
  for (const v of [0.24, 0.56, 0.71, 0.80]) for (let i = 0; i < 13; i++) { const c = P(0.06 + i * 0.075, v + (i % 2) * 0.012, B.x0); F.rivet.rod(c, [c[0] + 0.003, c[1], c[2]], 0.0042, 0.003, 7); }
  const tag = (i, u, v, w = 0.045) => L.push(plate((a, b) => P(u + a * (w / 0.67), v + b * 0.036, B.x0 + 0.0022), label(i)));

  // hydraulic lines: points, radius, bands [t0, t1, finish]
  const line = (Q, r, bands = []) => { const q = Q.map((p) => P(...p)); tube(F.pipe, q, r, 10); for (const [a, b, k] of bands) tube(F[k], q, r + 0.0012, 10, a, b); for (const e of [q[0], q[q.length - 1]]) F.metal.rod([e[0] - 0.004, e[1], e[2]], [e[0] + 0.008, e[1], e[2]], r * 1.7, r * 1.7, 6); };
  line([[0.06, 0.10, 0.50], [0.16, 0.20, 0.51], [0.26, 0.38, 0.52], [0.30, 0.43, 0.51]], 0.0070, [[0.20, 0.34, 'blue'], [0.36, 0.46, 'yellow'], [0.50, 0.85, 'white']]);
  line([[0.02, 0.215, 0.475], [0.20, 0.215, 0.48], [0.30, 0.235, 0.49], [0.44, 0.44, 0.545], [0.50, 0.455, 0.545], [0.57, 0.47, 0.53], [0.585, 0.56, 0.49], [0.57, 0.68, 0.48]], 0.0055, [[0.32, 0.44, 'white'], [0.80, 0.90, 'white']]);
  line([[0.05, 0.30, 0.472], [0.24, 0.30, 0.474], [0.36, 0.29, 0.476], [0.42, 0.18, 0.50], [0.44, 0.04, 0.52]], 0.0085, [[0.28, 0.36, 'yellow'], [0.62, 0.86, 'white']]);
  line([[0.17, 0.445, 0.470], [0.40, 0.450, 0.470], [0.62, 0.450, 0.470]], 0.0040, [[0.80, 0.90, 'blue']]);
  line([[0.20, 0.485, 0.468], [0.32, 0.535, 0.476], [0.42, 0.570, 0.480], [0.475, 0.555, 0.482], [0.49, 0.49, 0.490], [0.49, 0.44, 0.500]], 0.0052, [[0.30, 0.42, 'white'], [0.44, 0.50, 'yellow']]);
  line([[0.20, 0.545, 0.468], [0.35, 0.565, 0.472], [0.46, 0.570, 0.474]], 0.0045, [[0.20, 0.34, 'yellow'], [0.38, 0.70, 'blue']]);
  line([[0.08, 0.605, 0.470], [0.28, 0.605, 0.472], [0.46, 0.610, 0.472], [0.62, 0.600, 0.472], [0.655, 0.52, 0.472], [0.650, 0.36, 0.472]], 0.0046, [[0.06, 0.12, 'yellow'], [0.18, 0.24, 'black'], [0.44, 0.52, 'white']]);
  line([[0.115, 0.46, 0.485], [0.125, 0.60, 0.485], [0.130, 0.72, 0.485]], 0.0075, [[0.10, 0.45, 'white']]);
  line([[0.125, 0.655, 0.482], [0.20, 0.665, 0.486], [0.27, 0.690, 0.500], [0.33, 0.700, 0.510]], 0.0068, [[0.40, 0.72, 'white']]);
  line([[0.44, 0.735, 0.510], [0.50, 0.740, 0.500], [0.525, 0.80, 0.490], [0.520, 0.94, 0.480]], 0.0062, [[0.05, 0.15, 'blue']]);
  line([[0.28, 0.62, 0.466], [0.285, 0.75, 0.468], [0.31, 0.88, 0.470]], 0.0058);
  line([[0.02, 0.925, 0.490], [0.20, 0.915, 0.480], [0.36, 0.935, 0.478], [0.52, 0.945, 0.478]], 0.0052, [[0.55, 0.76, 'white']]);
  line([[0.03, 0.40, 0.56], [0.035, 0.62, 0.55], [0.055, 0.80, 0.53], [0.085, 0.94, 0.51]], 0.0065, [[0.30, 0.42, 'yellow'], [0.45, 0.62, 'blue']]);
  line([[0.24, 0.27, 0.468], [0.245, 0.36, 0.480], [0.215, 0.42, 0.500], [0.17, 0.43, 0.500]], 0.0045); line([[0.265, 0.27, 0.468], [0.270, 0.37, 0.480], [0.230, 0.435, 0.505], [0.17, 0.445, 0.505]], 0.0045);
  { const Q = [[0.04, 0.17, 0.60], [0.10, 0.09, 0.60], [0.20, 0.02, 0.58], [0.28, -0.05, 0.56]].map((p) => P(...p)); tube(F.metal, Q, 0.0105, 12); for (let k = 0; k < 34; k++) F.pipe.rod(path(Q, k / 34), path(Q, (k + 0.45) / 34), 0.0120, 0.0120, 12); }   // braided hose
  for (const [u, v, x] of [[0.21, 0.56, 0.474], [0.47, 0.605, 0.474], [0.40, 0.215, 0.485], [0.07, 0.69, 0.53]]) F.metal.rod(P(u - 0.02, v, x), P(u + 0.02, v, x), 0.0095, 0.0095, 6);
  F.yellow.rod(P(0.60, 0.075, 0.54), P(0.60, 0.030, 0.53), 0.014, 0.014, 6).rod(P(0.60, 0.030, 0.53), P(0.60, -0.02, 0.52), 0.010, 0.010, 10);

  // steering manifold with its two ports, blue cap and data plate; shut-off valve; emergency selector valve
  { box(F.manifold, P(0.33, 0.44, B.x0), P(0.56, 0.24, 0.525), 0.005); box(F.manifold, P(0.30, 0.50, B.x0), P(0.50, 0.40, 0.500), 0.004); const f = (u, v, r, S, h = 0.012) => S.rod(P(u, v, 0.524), P(u, v, 0.524 + h), r, r * 0.94, 24);
    f(0.385, 0.300, 0.025, F.metal); f(0.385, 0.300, 0.016, F.pipe, 0.015); f(0.385, 0.300, 0.008, F.metal, 0.018); f(0.395, 0.395, 0.021, F.white, 0.016); f(0.455, 0.345, 0.011, F.blue, 0.012); L.push(plate((x, y) => P(lerp(0.485, 0.550, x), lerp(0.252, 0.405, y), 0.5258), BOX.data));
    F.pipe.rod(P(0.395, 0.50, 0.480), P(0.395, 0.54, 0.480), 0.014, 0.014, 14); for (const u of [0.315, 0.485]) F.metal.rod(P(u, 0.475, 0.499), P(u, 0.475, 0.505), 0.008, 0.007, 6); }
  { const c = 0.375, x = 0.512, R = (S, u0, v0, u1, v1, r, n = 14) => S.rod(P(u0, v0, x), P(u1, v1, x), r, r, n); R(F.manifold, c, 0.665, c, 0.775, 0.021, 20); R(F.manifold, c - 0.055, 0.705, c + 0.070, 0.705, 0.013); R(F.manifold, c + 0.02, 0.745, c + 0.075, 0.745, 0.012); R(F.copper, c, 0.775, c, 0.865, 0.018, 20);
    R(F.metal, c - 0.07, 0.705, c - 0.045, 0.705, 0.016, 6); R(F.metal, c + 0.055, 0.705, c + 0.080, 0.705, 0.014, 6); R(F.metal, c + 0.055, 0.745, c + 0.080, 0.745, 0.014, 6); F.metal.rod(P(c, 0.72, B.x0), P(c, 0.72, x), 0.012, 0.012, 10); L.push(plate((a, b) => P(lerp(c - 0.013, c + 0.013, a), lerp(0.675, 0.735, b), x + 0.0218), BOX.data)); }
  { box(F.manifold, P(0.075, 0.875, B.x0), P(0.225, 0.755, 0.476), 0.004); F.metal.rod(P(0.110, 0.825, 0.476), P(0.110, 0.825, 0.488), 0.020, 0.019, 20).rod(P(0.110, 0.825, 0.488), P(0.110, 0.825, 0.498), 0.009, 0.008, 6).rod(P(0.185, 0.800, 0.476), P(0.185, 0.800, 0.490), 0.012, 0.011, 16); F.pipe.rod(P(0.110, 0.825, 0.494), P(0.185, 0.795, 0.494), 0.005, 0.005, 8).rod(P(0.03, 0.765, 0.50), P(0.150, 0.775, 0.494), 0.0045, 0.0045, 8); }
  tag(0, 0.575, 0.40, 0.030); tag(1, 0.115, 0.475, 0.030); tag(2, 0.115, 0.535, 0.030); tag(3, 0.300, 0.620, 0.036); tag(4, 0.232, 0.770, 0.034);
  L.push(plate((a, b) => [lerp(0.62, 0.56, a), lerp(-0.180, -0.202, b), B.z0 + 0.0015], label(5), 1, 1, [0, 0, 1]));

  // accumulator: dark ends, metal body with bands and data plate, foot ring; a small bottle strapped beside its top; pressure gauge
  { const c = (v) => P(lerp(0.755, 0.705, v), v, 0.590), seg = (S, v0, v1, r0, r1 = r0) => (r0 === r1 ? tube(S, [c(v0), c(v1)], r0, 36) : S.rod(c(v0), c(v1), r0, r1, 36)); seg(F.manifold, -0.06, 0.20, 0.052); seg(F.metal, 0.20, 0.235, 0.055); seg(F.steel, 0.235, 0.62, 0.0465); for (const v of [0.34, 0.50]) seg(F.metal, v, v + 0.010, 0.0478); seg(F.black, 0.62, 0.80, 0.044); seg(F.pipe, 0.80, 0.835, 0.052, 0.064); seg(F.pipe, 0.835, 0.89, 0.064, 0.058);
    L.push(plate((a, b) => { const o = c(lerp(0.385, 0.495, b)), t = lerp(-0.95, 0.75, a); return [o[0] + 0.0474 * Math.cos(t), o[1], o[2] + 0.0474 * Math.sin(t)]; }, BOX.acc, 10, 1));
    tube(F.manifold, [P(0.635, 0.13, 0.55), P(0.630, 0.37, 0.55)], 0.024, 24); for (const v of [0.17, 0.27]) F.metal.rod(P(0.634, v, 0.55), P(0.634, v + 0.018, 0.55), 0.0252, 0.0252, 22);
    // dial of the gauge: `s` to its right and `up`, seen from outside
    const g = P(0.735, 0.03, 0.665), d = unit([0.80, -0.58, -0.10]), e = (k) => g.map((v, i) => v + d[i] * k), s = unit([-d[2], 0, d[0]]), w = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]], up = w.map((v) => v * Math.sign(w[1])); F.manifold.rod(e(-0.055), e(0), 0.030, 0.030, 28); F.metal.rod(e(-0.004), e(0.003), 0.033, 0.033, 28); const o = e(0.0036), n = 24;
    const q = new Soup(), uv = []; for (let k = 0; k < n; k++) { const V = [[0, 0], ...[k, k + 1].map((i) => [Math.cos((2 * Math.PI * i) / n), Math.sin((2 * Math.PI * i) / n)])]; q.tri(...V.map(([a, b]) => o.map((v, i) => v + 0.030 * (a * s[i] + b * up[i])))); for (const [a, b] of V) uv.push((800 + a * 98) / 1024, (330 - b * 98) / 1024); }
    facing(e(1))(q); L.push(Object.assign(q.part(), { uv })); }

  // ground valve of the gear doors: light green box on the aft wall with the red placards, engraved plate, striped lever with its locking pin
  const vy = lerp(H.y1, H.y0, 0.335), px = 0.735;
  { const y0 = lerp(H.y1, H.y0, 0.425), y1 = lerp(H.y1, H.y0, 0.250), z1 = 6.180; F.lime.loft([[0.54, y0, B.z0], [0.54, y1, B.z0], [0.54, y1, z1], [0.54, y0, z1]], [[0.792, y0, B.z0], [0.776, y1, B.z0], [0.776, y1, z1], [0.792, y0, z1]], true);
    L.push(plate((a, b) => [lerp(0.7775, 0.7925, b * 0.86 + 0.06), lerp(y1, y0, b * 0.86 + 0.06), lerp(6.068, z1 - 0.006, a)], BOX.valve)); L.push(plate((a, b) => [lerp(0.77, 0.71, a), lerp(-0.475, -0.520, b), B.z0 + 0.0016], BOX.lock, 1, 1, [0, 0, 1]));
    F.metal.rod([0.665, y1, 6.120], [0.665, y1 + 0.034, 6.120], 0.014, 0.014, 6).rod([0.665, y1 + 0.034, 6.120], [0.665, y1 + 0.052, 6.120], 0.011, 0.011, 14); tube(F.pipe, [[0.665, y1 + 0.052, 6.120], [0.655, y1 + 0.066, 6.112], [0.62, y1 + 0.070, 6.100], [0.56, y1 + 0.072, 6.095]], 0.010, 12);
    F.metal.rod([0.700, y0, 6.13], [0.700, y0 - 0.03, 6.13], 0.013, 0.013, 6); tube(F.pipe, [[0.700, y0 - 0.03, 6.13], [0.69, y0 - 0.10, 6.13], [0.62, y0 - 0.17, 6.15], [0.54, y0 - 0.24, 6.18]], 0.008, 12);
    F.metal.rod([px, vy, z1], [px, vy, z1 + 0.014], 0.036, 0.034, 30).rod([px, vy, z1 + 0.018], [px, vy, z1 + 0.028], 0.025, 0.025, 6);
    const q = [[-0.050, -0.088], [0.012, -0.088], [0.030, -0.045], [0.030, 0.045], [0.012, 0.088], [-0.050, 0.088], [-0.062, 0.050], [-0.062, -0.050]].map(([x, y]) => [px + x, vy + y]); F.alu.loft(q.map(([x, y]) => [x, y, z1 + 0.014]), q.map(([x, y]) => [x, y, z1 + 0.018]), true);
    L.push(plate((a, b) => [px + lerp(0.008, -0.048, a), vy + lerp(0.086, 0.066, b), z1 + 0.0186], [1, 460, 199, 496], 1, 1, [0, 0, 1])); L.push(plate((a, b) => [px + lerp(0.008, -0.048, a), vy + lerp(-0.066, -0.086, b), z1 + 0.0186], [1, 654, 199, 690], 1, 1, [0, 0, 1])); }
  const zl = 6.210, V = kit(), U = (35 * Math.PI) / 180, at = (r, w, z) => [px + r * Math.cos(U) + w * Math.sin(U), vy - r * Math.sin(U) + w * Math.cos(U), z];   // drawn in OPERATION: outer end down, pin in the upper hole
  { const e = [-0.060, -0.040, -0.022, -0.004, 0.014, 0.032, 0.050, 0.068, 0.086, 0.104], w = 0.0105; for (let k = 0; k < e.length - 1; k++) { const S = k % 2 ? V.black : V.yellow, q = (z) => [at(e[k], -w, z), at(e[k + 1], -w, z), at(e[k + 1], w, z), at(e[k], w, z)]; S.loft(q(zl), q(zl + 0.009), true); }
    V.metal.rod(at(0, 0, zl + 0.009), at(0, 0, zl + 0.012), 0.013, 0.013, 22).rod(at(0, 0, zl + 0.012), at(0, 0, zl + 0.020), 0.0075, 0.006, 14); const r = -0.050; V.metal.rod(at(r, 0, zl - 0.010), at(r, 0, zl + 0.022), 0.0065, 0.0065, 14); V.pin.rod(at(r, 0, zl + 0.020), at(r, 0, zl + 0.075), 0.0115, 0.0115, 18); V.blue.rod(at(r, 0, zl + 0.082), at(r, 0, zl + 0.092), 0.0075, 0.007, 14);
    const c = at(r, 0, 0); V.pin.loft(...[zl + 0.072, zl + 0.082].map((z) => [[c[0] - 0.006, c[1] - 0.034, z], [c[0] + 0.006, c[1] - 0.034, z], [c[0] + 0.006, c[1] + 0.034, z], [c[0] - 0.006, c[1] + 0.034, z]]), true); tube(V.metal, Array.from({ length: 13 }, (_, k) => { const a = (2 * Math.PI * k) / 12; return [c[0] + 0.012 - 0.012 * Math.cos(a), c[1] + 0.012 * Math.sin(a), zl + 0.092 + 0.003 * Math.sin(a)]; }), 0.0011, 6);
    tube(V.metal, [[c[0] + 0.024, c[1], zl + 0.092], [c[0] + 0.050, c[1] - 0.020, zl + 0.075], at(0.024, 0.016, zl + 0.034), at(0.004, 0.012, zl + 0.018), at(0, 0, zl + 0.019)], 0.0014, 6); }

  facing([0.62, cy, cz])(F.wall); facing([1.40, cy, cz])(F.trim);
  const parts = (K) => Object.fromEntries(Object.keys(K).map((k) => [k, mirror(K[k].part())])), m = ([x, y, z]) => [-x, y, z];
  return { hull: mirror(rest), hinge: [m(h1), m(h0)], door: { skin: mirror(door), ...parts(D) }, doorPlates: mirror(doorPlates), doorMarks: mirror(doorMarks), marks: mirror(marks), fixed: parts(F), plates: mirror(joinUv(L)), lever: { pivot: m([px, vy, zl]), parts: parts(V), deg: 70 } };
}
