// Passenger cabin seen through the windows and the door, after the Brazilian Air Force aircraft in the video the owner sent on 23/12/2026:
// beige-grey leather seats with cream shells, 1 + 2 abreast (the single seat on the left, the pair on the right), dark carpet with a light strip, cream lining,
// closed bins on both sides, red frames round the overwing exits. Light: a few hundred triangles per seat, it lives in the exterior model.
// glTF metres: x left, y up, z forward. `skin(sg, y, z)` is the hull's x on side sg (+1 left, -1 right).
import { Soup } from './details.mjs';
import { print, joinUv } from './cowl.mjs';
import { normals } from './nacelle.mjs';

export const WIN = { z: [2.92, 2.25, 1.58, 0.91, 0.24, -0.43, -1.10, -1.77, -2.44, -3.11], y: 0.36, hw: 0.1325, hh: 0.1825, exit: [0.24], r: 0.072 };
const FLOOR = -0.585, Z_FWD = 3.18, Z_AFT = -3.55, LINE = 0.045, CEIL = 1.0;
const ROWS = Array.from({ length: 10 }, (_, i) => 2.62 - i * 0.66);   // seat-back line of each row

export function cabin(skin0) {
  // where the hull has a gap (wing-root seams, the belly fairing) the nearest skin above stands in
  const memo = new Map(), skin = (s, y, z) => { const k = `${s},${y.toFixed(4)},${z.toFixed(4)}`; if (memo.has(k)) return memo.get(k);
    let v = null; for (let d = 0; d <= 0.5 && v === null; d += 0.025) for (const dy of d ? [d, -d] : [0]) { try { v = skin0(s, y + dy, z); break; } catch { } }
    if (v === null) throw new Error(`cabin: no skin near ${y}, ${z}`); memo.set(k, v); return v; };
  const S = { wall: new Soup(), ceil: new Soup(), floor: new Soup(), carpet: new Soup(), seat: new Soup(), black: new Soup(), bin: new Soup(), red: new Soup(), alu: new Soup(), trim: new Soup(), seam: new Soup(), glass: new Soup(), shell: new Soup(), strip: new Soup() }, prints = [];
  const X = (s, y, z) => s * (Math.abs(skin(s, y, z)) - LINE);   // lining surface
  const box = (soup, x0, x1, y0, y1, z0, z1) => { const q = (y) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]; soup.loft(q(y0), q(y1), true); soup.quad(...q(y0).reverse()); };
  // walls with a hole at each window, and the reveal from the hole out to the skin
  const zs = new Set([Z_FWD, Z_AFT]); for (const z of WIN.z) { zs.add(z + WIN.hw + 0.02); zs.add(z - WIN.hw - 0.02); }
  for (let z = Z_AFT; z < Z_FWD; z += 0.25) zs.add(+z.toFixed(3));
  const Z = [...zs].sort((a, b) => a - b), wy0 = WIN.y - WIN.hh - 0.02, wy1 = WIN.y + WIN.hh + 0.02, WY = Array.from({ length: 6 }, (_, k) => wy0 + ((wy1 - wy0) * k) / 5), Y = [FLOOR, -0.35, -0.1, 0.1, ...WY, 0.75, CEIL];
  const hole = (za, zb, ya, yb) => ya >= wy0 - 1e-6 && yb <= wy1 + 1e-6 && WIN.z.some((w) => za >= w - WIN.hw - 0.021 && zb <= w + WIN.hw + 0.021);
  for (const s of [1, -1]) {
    for (let i = 0; i + 1 < Z.length; i++) for (let j = 0; j + 1 < Y.length; j++) {
      const [za, zb, ya, yb] = [Z[i], Z[i + 1], Y[j], Y[j + 1]]; if (hole(za, zb, ya, yb)) continue;
      S.wall.quad([X(s, ya, za), ya, za], [X(s, ya, zb), ya, zb], [X(s, yb, zb), yb, zb], [X(s, yb, za), yb, za]);
    }
    for (const w of WIN.z) {
      // rounded opening, as in the aircraft: lining cut round a moulded frame, a bevelled reveal out to the seal, and the seal hiding the back of the painted skin [gustavo 23/12/2026: it was a square hole]
      const za = w - WIN.hw - 0.02, zb = w + WIN.hw + 0.02, K = 7, rr = (d, inn) => { const L = [], hw = WIN.hw + d, hh = WIN.hh + d, r = Math.max(0.02, WIN.r + d); for (const [cz, cy, a0] of [[hw - r, hh - r, 0], [-(hw - r), hh - r, 90], [-(hw - r), -(hh - r), 180], [hw - r, -(hh - r), 270]]) for (let k = 0; k <= K; k++) { const a = ((a0 + 90 * k / K) * Math.PI) / 180, z = w + cz + r * Math.cos(a), y = WIN.y + cy + r * Math.sin(a); L.push([s * (Math.abs(skin(s, y, z)) - inn), y, z]); if (k === K && a0 % 180 === 90) for (const f of [0.6, 0.2, -0.2, -0.6]) { const Yy = WIN.y + (a0 === 90 ? f : -f) * (hh - r), Zz = w + (a0 === 90 ? -hw : hw); L.push([s * (Math.abs(skin(s, Yy, Zz)) - inn), Yy, Zz]); } } return L; };   // the long sides follow the curve of the hull
      const ring = (soup, A, B) => { const n = A.length; for (let k = 0; k < n; k++) { const j = (k + 1) % n; if (s > 0) soup.quad(A[k], A[j], B[j], B[k]); else soup.quad(A[j], A[k], B[k], B[j]); } };
      const cut = rr(0.012, LINE);   // lining: from the square cell to the round cut, corner by corner
      const t = (A, B, Q) => (s > 0 ? S.wall.tri(A, B, Q) : S.wall.tri(B, A, Q)), P = (y, z) => [X(s, y, z), y, z], side = (z) => WY.map((y) => P(y, z));
      const cell = [...side(zb).slice(1), ...side(za).reverse()];   // square cell, z+ side upwards then z- side downwards
      { const ang = (p) => { const v = Math.atan2(p[1] - WIN.y, p[2] - w); return v < -1e-9 ? v + 2 * Math.PI : v; };   // both outlines are walked by angle and zipped
        const A = cut.map((p) => [ang(p), p]).sort((p, q) => p[0] - q[0]), B = [P(wy0, zb), ...cell].map((p) => [ang(p), p]).sort((p, q) => p[0] - q[0]); let i = 0, j = 0; const at = (L, k) => L[k % L.length][0] + (k >= L.length ? 2 * Math.PI : 0), pt = (L, k) => L[k % L.length][1];
        while (i < A.length || j < B.length) { if (j >= B.length || (i < A.length && at(A, i + 1) <= at(B, j + 1))) { t(pt(B, j), pt(A, i + 1), pt(A, i)); i++; } else { t(pt(B, j), pt(B, j + 1), pt(A, i)); j++; } } }
      const lip0 = rr(0.016, LINE + 0.001), lip1 = rr(0.012, LINE + 0.006), lip2 = rr(0.004, LINE + 0.006), lip3 = rr(-0.002, LINE), out = rr(-0.006, 0.012), seal = rr(-0.013, 0.010);
      ring(S.trim, lip0, lip1); ring(S.trim, lip1, lip2); ring(S.trim, lip2, lip3); ring(S.trim, lip3, out); ring(S.black, out, seal); ring(S.black, seal, rr(-0.013, 0.004));
      // the pane, 4 mm inside the skin
      const N = 6; for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
        const z0 = w - WIN.hw - 0.01 + (2 * WIN.hw + 0.02) * a / N, z1 = w - WIN.hw - 0.01 + (2 * WIN.hw + 0.02) * (a + 1) / N, y0 = WIN.y - WIN.hh - 0.01 + (2 * WIN.hh + 0.02) * b / N, y1 = WIN.y - WIN.hh - 0.01 + (2 * WIN.hh + 0.02) * (b + 1) / N;
        const p = (y, z) => [s * (Math.abs(skin(s, y, z)) - 0.006), y, z]; S.glass.quad(p(y0, z0), p(y0, z1), p(y1, z1), p(y1, z0));
      }
      { // shade, left at a different height at each window [t122, t130]
        const d = 0.055 + 0.05 * ((Math.round(w * 100) * 7 + (s > 0 ? 3 : 0)) % 4), L = rr(-0.004, 0.020).filter((p) => p[1] > WIN.y + WIN.hh - d), top = L.sort((p, q) => p[2] - q[2]), y1 = WIN.y + WIN.hh - d, m = top.map((p) => [X(s, y1, p[2]) + s * (LINE - 0.020), y1, p[2]]);
        for (let k = 0; k + 1 < top.length; k++) { const q = [m[k], m[k + 1], top[k + 1], top[k]]; S.shell.quad(...q).quad(...[...q].reverse()); } }
      if (WIN.exit.includes(w)) { const r = (ya, yb, za2, zb2) => S.red.quad([X(s, ya, za2) - s * 0.002, ya, za2], [X(s, ya, zb2) - s * 0.002, ya, zb2], [X(s, yb, zb2) - s * 0.002, yb, zb2], [X(s, yb, za2) - s * 0.002, yb, za2]);
        const e0 = w - 0.30, e1 = w + 0.30; r(-0.30, 0.735, e0, e0 + 0.03); r(-0.30, 0.735, e1 - 0.03, e1); r(0.705, 0.735, e0, e1);
        // recessed handle cover over the window, its instruction plate and the EXIT sign [v2-01m10, v2-04m46]
        const pl = (z, y, W, H, bx, h = 0.004) => prints.push(print((a, b) => { const Y = y + (0.5 - b) * H, Z = z + s * (a - 0.5) * W; return [X(s, Y, Z) - s * h, Y, Z]; }, bx, 2, 2));
        const c = (h, k) => [[0.585, -0.085 * k], [0.585, 0.085 * k], [0.690, 0.085 * k], [0.690, -0.085 * k]].map(([y, z]) => [X(s, y, w + z) - s * h, y, w + z]); S.bin.loft(c(0.001, 1), c(0.010, 0.94), true);
        pl(w - s * 0.165, 0.640, 0.115, 0.050, [160, 930, 300, 991]); pl(w + s * 0.39, 0.640, 0.150, 0.075, [0, 930, 150, 1005], 0.012); }
    }
    // aft bulkhead and the forward wall above the vestibule's opening are closed by the cross-section
  }
  const sec = (z) => { const L = []; for (let k = 0; k <= 12; k++) { const y = FLOOR + (CEIL - FLOOR) * k / 12; L.push([X(1, y, z), y, z]); } for (let k = 12; k >= 0; k--) { const y = FLOOR + (CEIL - FLOOR) * k / 12; L.push([X(-1, y, z), y, z]); } return L; };
  { const L = sec(Z_AFT), c = [0, (FLOOR + CEIL) / 2, Z_AFT]; for (let k = 0; k + 1 < L.length; k++) S.wall.tri(c, L[k + 1], L[k]); S.wall.tri(c, L[0], L.at(-1)); const xl = X(1, CEIL, Z_AFT), xr = X(-1, CEIL, Z_AFT), A = Array.from({ length: 9 }, (_, k) => [xl + (xr - xl) * k / 8, CEIL + 0.145 * Math.sin((Math.PI * k) / 8), Z_AFT]); for (let k = 0; k < 8; k++) S.wall.tri([0, CEIL - 0.002, Z_AFT], A[k + 1], A[k]); }
  // ceiling: a shallow arch between the wall tops; floor and the aisle carpet
  for (let i = 0; i + 1 < Z.length; i++) { const za = Z[i], zb = Z[i + 1], n = 8, xa = X(1, CEIL, za), xb = X(1, CEIL, zb), xc = X(-1, CEIL, za), xd = X(-1, CEIL, zb);
    for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, y = (t) => CEIL + 0.14 * Math.sin(Math.PI * t), x = (l, r, t) => l + (r - l) * t; S.ceil.quad([x(xa, xc, t0), y(t0), za], [x(xa, xc, t1), y(t1), za], [x(xb, xd, t1), y(t1), zb], [x(xb, xd, t0), y(t0), zb]); }
    S.floor.quad([X(1, FLOOR, za), FLOOR, za], [X(-1, FLOOR, za), FLOOR, za], [X(-1, FLOOR, zb), FLOOR, zb], [X(1, FLOOR, zb), FLOOR, zb]);
  }
  const xs = X(1, -0.1, 0), xr = X(-1, -0.1, 0), single = xs - 0.30, pair = [xr + 0.30, xr + 0.30 + 0.47], aL = single - 0.27, aR = pair[1] + 0.27;
  S.carpet.quad([aL, FLOOR + 0.003, Z_FWD], [aR, FLOOR + 0.003, Z_FWD], [aR, FLOOR + 0.003, Z_AFT], [aL, FLOOR + 0.003, Z_AFT]);
  S.strip.quad([aL + 0.002, FLOOR + 0.004, Z_FWD], [aL - 0.012, FLOOR + 0.004, Z_FWD], [aL - 0.012, FLOOR + 0.004, Z_AFT], [aL + 0.002, FLOOR + 0.004, Z_AFT]);   // photoluminescent strip along the aisle [t82]
  // seats: beige-grey leather with one dark piping under the head rest; cream shell behind, with the table, its latch and the pocket; cream armrests [fab2015: t69, t77, t82, t133.5]
  // rounded: stacks of superellipse sections [v2-02m24, v2-04m46]
  const stack = (soup, R) => {   // smooth normals: every section shares its points; both ends closed flat
    const n = R[0].length, P = R.flat(2), I = []; for (let k = 0; k + 1 < R.length; k++) for (let a = 0; a < n; a++) { const b = (a + 1) % n; I.push(k * n + a, k * n + b, (k + 1) * n + b, k * n + a, (k + 1) * n + b, (k + 1) * n + a); }
    const o = soup.P.length / 3; soup.P.push(...P); soup.N.push(...normals(P, I)); soup.I.push(...I.map((v) => v + o));
    const e = R[R.length - 1], r = [...R[0]].reverse(); for (const c of [e, r]) for (let k = 1; k < n - 1; k++) soup.tri(c[0], c[k], c[k + 1]);
  };
  const N = 14, se = (k, p = 0.55) => { const t = (2 * Math.PI * (k + 0.5)) / N, c = Math.cos(t), q = Math.sin(t); return [Math.sign(c) * Math.abs(c) ** p, Math.sign(q) * Math.abs(q) ** p]; };
  const seat = (cx, zb) => {
    const sy = FLOOR + 0.43, w = 0.21, at = Array.from({ length: N }, (_, k) => se(k)), lean = 0.15, b0 = sy - 0.06, b1 = sy + 0.78;
    // cushion, on a cream pan
    stack(S.seat, [[0.05, 0.195, 0.045], [0.09, 0.208, 0.062], [0.38, 0.210, 0.066], [0.47, 0.205, 0.056], [0.505, 0.190, 0.032]].map(([z, hw, hh]) => at.map(([a, b]) => [cx + a * hw, sy - 0.062 + b * hh, zb + z])));
    box(S.shell, cx - w, cx + w, sy - 0.150, sy - 0.118, zb + 0.02, zb + 0.47);
    // back: straight sides up to a head rest almost as wide, rounded over the top
    const bk = (t2, a, b, hw, hd) => [cx + a * hw, b0 + (b1 - b0) * t2, zb + 0.065 + b * hd + (b > 0 ? 0.014 * a * a : 0) - lean * t2];
    stack(S.seat, [[0, 0.198, 0.048], [0.06, 0.208, 0.058], [0.50, 0.212, 0.058], [0.72, 0.206, 0.056], [0.88, 0.196, 0.050], [0.95, 0.180, 0.042], [0.99, 0.150, 0.028], [1.0, 0.120, 0.014]].map(([t2, hw, hd]) => at.map(([a, b]) => bk(t2, a, b, hw, hd))));
    { const F = (u, t2, o = 0.0022) => [cx + u, b0 + (b1 - b0) * t2, zb + 0.065 + 0.057 + 0.014 * (u / 0.21) ** 2 - lean * t2 + o];   // on the front face
      S.seam.quad(F(-0.196, 0.716), F(0.196, 0.716), F(0.196, 0.728), F(-0.196, 0.728));   // the piping
      for (const s of [1, -1]) { const L = [[0.150, 0.10], [0.152, 0.40], [0.146, 0.58], [0.120, 0.69]]; for (let k = 0; k < 3; k++) { const [u0, v0] = L[k], [u1, v1] = L[k + 1], q = [F(s * u0, v0), F(s * (u0 + 0.004), v0), F(s * (u1 + 0.004), v1), F(s * u1, v1)]; S.seam.quad(...(s > 0 ? q : q.reverse())); } } }
    { // rear: shell, table with its finger recess and placard, latch under its arch, pocket, and the strip for the head cloth
      const B = (u, t2, o) => [cx + u, b0 + (b1 - b0) * t2, zb + 0.065 - 0.058 - lean * t2 - o], slab = (soup, u0, u1, v0, v1, o0, o1, m = 1) => { const c = (u0 + u1) / 2, h = (u1 - u0) / 2, q = (k, o) => [B(c + h * k, v0, o), B(c - h * k, v0, o), B(c - h * k, v1, o), B(c + h * k, v1, o)]; soup.loft(q(1, o0), q(m, o1), true); };
      slab(S.shell, -0.190, 0.190, 0.10, 0.60, -0.006, 0.010, 0.97); slab(S.shell, -0.172, 0.172, 0.24, 0.595, 0.010, 0.022, 0.985); slab(S.trim, -0.050, 0.050, 0.445, 0.510, 0.0222, 0.0225);
      const R = Array.from({ length: 9 }, (_, k) => { const a = (Math.PI * k) / 8; return [0.046 * Math.cos(a), 0.600 + 0.062 * Math.sin(a)]; }); for (let k = 0; k < 8; k++) { const [u0, v0] = R[k], [u1, v1] = R[k + 1], i0 = [u0 * 0.66, 0.6 + (v0 - 0.6) * 0.66], i1 = [u1 * 0.66, 0.6 + (v1 - 0.6) * 0.66]; S.shell.quad(B(u0, v0, 0.022), B(u1, v1, 0.022), B(...i1, 0.022), B(...i0, 0.022)); S.shell.quad(B(u0, v0, -0.004), B(u1, v1, -0.004), B(u1, v1, 0.022), B(u0, v0, 0.022)); }
      slab(S.shell, -0.007, 0.007, 0.585, 0.640, 0.010, 0.026, 0.9);
      for (let k = 0; k < 8; k++) { const f = (j) => [-0.160 + 0.040 * j, j % 2 ? 0.024 : 0.012], [u0, o0] = f(k), [u1, o1] = f(k + 1); S.seat.quad(B(u0, 0.20, o0), B(u0, 0.03, o0 * 0.7), B(u1, 0.03, o1 * 0.7), B(u1, 0.20, o1)); }
      slab(S.trim, -0.095, 0.095, 0.885, 0.920, -0.006, 0.0005);
      prints.push(print((a, b) => B(0.062 - 0.124 * a, 0.425 - 0.046 * b, 0.0228), [810, 960, 1020, 1018], 1, 1)); }
    for (const sx of [-1, 1]) { const x = cx + sx * (w + 0.006);
      box(S.shell, x - 0.019, x + 0.019, sy + 0.150, sy + 0.190, zb + 0.05, zb + 0.42); box(S.trim, x - 0.017, x + 0.017, sy + 0.190, sy + 0.194, zb + 0.07, zb + 0.41); box(S.shell, x - 0.012, x + 0.012, sy - 0.12, sy + 0.150, zb + 0.06, zb + 0.13);
      for (const lz of [zb + 0.10, zb + 0.42]) if (lz < zb + 0.2 || sx * cx > 0) box(S.alu, cx + sx * (w - 0.04) - 0.011, cx + sx * (w - 0.04) + 0.011, FLOOR, sy - 0.15, lz - 0.012, lz + 0.012); }
  };
  for (const zb of ROWS) { seat(single, zb); for (const cx of pair) seat(cx, zb); }
  // overhead [fab2015: t69, t82, t114]: closed bins on both sides, flat below, the inner face leaning out to the ceiling; doors every 1.1 m; a service unit under them at each row
  // their back follows the lining: straight at the width of the shelf they came out through the skin at the top, a 7 m strip along the crown
  const back = (sg, y0, y1) => Array.from({ length: 5 }, (_, k) => y0 + (y1 - y0) * k / 4).map((y) => [X(sg, y, 0) - sg * 0.004, y]);
  const z0 = Z_AFT + 0.02, z1 = Z_FWD - 0.02, YB = 0.745;
  for (const s of [1, -1]) {
    const xo = X(s, YB, 0) - s * 0.004, xi = s * 0.475, prof = [[xo, YB], [xi + s * 0.035, YB], [xi + s * 0.012, YB + 0.010], [xi, YB + 0.032], [xi - s * 0.055, CEIL + 0.045], ...back(s, 0.80, CEIL - 0.01).reverse()], pr = s > 0 ? [...prof].reverse() : prof, q = (z) => pr.map(([x, y]) => [x, y, z]);
    S.bin.loft(q(z0), q(z1), true); const face = (v, z, o = 0.0012) => [xi - s * (0.055 * v + o), YB + 0.032 + (CEIL + 0.013 - YB) * v, z], Q = (A, B, C, D) => (s > 0 ? [A, B, C, D] : [D, C, B, A]);
    for (let k = 1; k < 6; k++) { const z = z0 + ((z1 - z0) * k) / 6; S.seam.quad(...Q(face(0, z - 0.002), face(0, z + 0.002), face(1, z + 0.002), face(1, z - 0.002))); }
    S.seam.quad(...Q(face(0.05, z0), face(0.05, z1), face(0.068, z1), face(0.068, z0)));
    for (let k = 0; k < 6; k++) { const z = z0 + ((z1 - z0) * (k + 0.5)) / 6; S.trim.quad(...Q(face(0.10, z - 0.035, 0.002), face(0.10, z + 0.035, 0.002), face(0.21, z + 0.035, 0.002), face(0.21, z - 0.035, 0.002))); }
    S.strip.quad(...((v) => (s > 0 ? v : v.reverse()))([[xo - s * 0.012, YB - 0.001, z0], [xo - s * 0.034, YB - 0.001, z0], [xo - s * 0.034, YB - 0.001, z1], [xo - s * 0.012, YB - 0.001, z1]]));   // the light strip along the wall
    for (const zb of ROWS) { const zc = zb + 0.34, U = (x0, x1, a, b, o) => { const v = [[s * x0, YB - o, zc + a], [s * x1, YB - o, zc + a], [s * x1, YB - o, zc + b], [s * x0, YB - o, zc + b]]; return s > 0 ? v : v.reverse(); };
      S.trim.quad(...U(0.52, 0.68, -0.15, 0.15, 0.002)); S.black.quad(...U(0.53, 0.595, -0.14, 0.04, 0.003)); S.black.quad(...U(0.605, 0.67, -0.14, 0.04, 0.003)); S.black.quad(...U(0.53, 0.67, 0.115, 0.140, 0.003)); for (const x of [0.54, 0.59, 0.64]) S.red.quad(...U(x, x + 0.020, 0.055, 0.080, 0.003));
      for (const [x, d] of [[0.5625, 0.10], [0.6375, 0.10]]) S.alu.rod([s * x, YB - 0.003, zc - d], [s * x, YB - 0.012, zc - d], 0.017, 0.012, 6); }
  }
  // SAIDA signs on the bins, at the overwing exits
  for (const s of [1, -1]) { const w = WIN.exit[0], f = (a, b) => { const v = 0.86 - 0.62 * b; return [s * 0.475 - s * (0.055 * v + 0.006), YB + 0.032 + (CEIL + 0.013 - YB) * v, w + s * (a - 0.5) * 0.24]; }; prints.push(print(f, [0, 930, 150, 1005], 1, 1)); }
  // forward partitions with a grey pad and a pocket, the aisle open between them [t95]; the aft wall has its small door [t77]
  for (const s of [1, -1]) { const xa = s * 0.235, n = 10, L = Array.from({ length: n + 1 }, (_, k) => { const y = FLOOR + (CEIL + 0.02 - FLOOR) * (k / n); return [X(s, Math.min(y, CEIL), Z_FWD) , y]; });
    for (const [z, dir] of [[Z_FWD, -1], [Z_FWD + 0.028, 1]]) for (let k = 0; k < n; k++) { const q = [[xa, L[k][1], z], [L[k][0], L[k][1], z], [L[k + 1][0], L[k + 1][1], z], [xa, L[k + 1][1], z]]; S.wall.quad(...(s * dir > 0 ? q : q.reverse())); }
    box(S.trim, Math.min(xa, xa - s * 0.008), Math.max(xa, xa - s * 0.008), FLOOR, CEIL + 0.1, Z_FWD - 0.004, Z_FWD + 0.032); box(S.seat, Math.min(xa + s * 0.10, xa + s * 0.56), Math.max(xa + s * 0.10, xa + s * 0.56), 0.12, 0.50, Z_FWD - 0.018, Z_FWD); box(S.seat, Math.min(xa + s * 0.12, xa + s * 0.54), Math.max(xa + s * 0.12, xa + s * 0.54), -0.16, 0.04, Z_FWD - 0.014, Z_FWD); }
  { const z = Z_AFT + 0.003, f = (d) => [[0.21 + d, 0.30 - d, z], [0.21 + d, 0.62 + d, z], [-0.21 - d, 0.62 + d, z], [-0.21 - d, 0.30 - d, z]]; S.seam.loft(f(0), f(0.004), false); S.seam.loft(f(0.004), f(0), false); box(S.trim, -0.04, 0.04, 0.55, 0.585, z, z + 0.004); }
  return { ...Object.fromEntries(Object.entries(S).map(([k, v]) => [k, v.part()])), prints: joinUv(prints) };
}
