// Main landing gear built from clean parts, after the owner's photos and
// the walkaround of a real EMB-120: a light grey cast leg, wide at the trunnion and round at the
// collar, a chrome piston straight down to the axle tee, torque links with a lightening hole in front, brake units with yellow-green pistons on the inner side of
// each wheel, four hoses in blue sleeves, and twin ribbed tyres on wheels with oval holes and a round hub cap. Sizes read from the frames against the tyre [EST].
// glTF metres, port side, x out to the left, y up, z forward. Every part is in the frame the gear node is placed in (the generated parts').
import { normals } from './nacelle.mjs';

const pack = (P, N, I) => ({ P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 });
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };

/** A solid of revolution round an axis along x through c: profile = [[dx, r], ...], smooth normals from the profile's slope. */
function lathe(c, profile, seg = 48) {
  const P = [], N = [], I = [];
  for (let k = 0; k < profile.length; k++) {
    const [dx, r] = profile[k], a = profile[Math.max(0, k - 1)], b = profile[Math.min(profile.length - 1, k + 1)];
    const tx = b[0] - a[0], tr = b[1] - a[1];   // tangent in (x, r); the normal is (-tr, tx) turned so it points away from the axis on the tread
    for (let s = 0; s <= seg; s++) {
      const t = (2 * Math.PI * s) / seg, cy = Math.cos(t), cz = Math.sin(t);
      P.push(c[0] + dx, c[1] + r * cy, c[2] + r * cz);
      const n = unit([-tr, tx * cy, tx * cz]); N.push(...n);
    }
  }
  const W = seg + 1;
  for (let k = 0; k < profile.length - 1; k++) for (let s = 0; s < seg; s++) { const a = k * W + s, b = a + 1, d = a + W, e = d + 1; I.push(a, b, d, b, e, d); }
  return { P, N, I };
}

/** A box tapered between two cross-sections (centre, half-width in x, half-depth in z), flat-shaded. */
function taper(S, top, bot) {
  const ring = ([c, hx, hz]) => [[c[0] - hx, c[1], c[2] - hz], [c[0] + hx, c[1], c[2] - hz], [c[0] + hx, c[1], c[2] + hz], [c[0] - hx, c[1], c[2] + hz]];
  const A = ring(top), B = ring(bot);
  for (let k = 0; k < 4; k++) S.quad(A[k], B[k], B[(k + 1) % 4], A[(k + 1) % 4]);
  S.quad(A[3], A[2], A[1], A[0]); S.quad(B[0], B[1], B[2], B[3]);
}

const join = (L) => { const P = [], N = [], I = []; for (const q of L) { const o = P.length / 3; P.push(...q.P); N.push(...q.N); for (const i of q.I) I.push(i + o); } return pack(P, N, I); };

/** Smooth casting through superellipse sections [y, x, z, half-width in x, half-depth in z, exponent], from top to bottom, closed at both ends. */
function casting(sec, seg = 40) {
  const P = [], I = [];
  for (const [y, x, z, a, b, n] of sec) for (let k = 0; k < seg; k++) { const t = (2 * Math.PI * k) / seg, c = Math.cos(t), s = Math.sin(t); P.push(x + a * Math.sign(c) * Math.abs(c) ** (2 / n), y, z + b * Math.sign(s) * Math.abs(s) ** (2 / n)); }
  for (let r = 0; r + 1 < sec.length; r++) for (let k = 0; k < seg; k++) { const a = r * seg + k, b = r * seg + ((k + 1) % seg), c = a + seg, d = b + seg; I.push(a, b, c, b, d, c); }
  for (const [r, up] of [[0, true], [sec.length - 1, false]]) { const o = P.length / 3; P.push(sec[r][1], sec[r][0], sec[r][2]); for (let k = 0; k < seg; k++) { const a = r * seg + k, b = r * seg + ((k + 1) % seg); I.push(...(up ? [o, b, a] : [o, a, b])); } }
  return { P, N: Array.from(normals(P, I)), I };
}
/** Outline round a chain of circles [z, y, r] (their convex hull), counter-clockwise. */
function hull(circles) {
  const Q = circles.flatMap(([z, y, r]) => Array.from({ length: 28 }, (_, k) => [z + r * Math.cos((2 * Math.PI * k) / 28), y + r * Math.sin((2 * Math.PI * k) / 28)])).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (L) => { const H = []; for (const p of L) { while (H.length > 1 && (H.at(-1)[0] - H.at(-2)[0]) * (p[1] - H.at(-2)[1]) - (H.at(-1)[1] - H.at(-2)[1]) * (p[0] - H.at(-2)[0]) <= 0) H.pop(); H.push(p); } H.pop(); return H; };
  return [...half(Q), ...half([...Q].reverse())];
}
/** Plate standing in the y-z plane, x from x0 to x1, with a round hole [z, y, r] through it. */
function plate(S, x0, x1, outline, [hz, hy, hr]) {
  const O = outline, H = O.map(([z, y]) => { const l = Math.hypot(z - hz, y - hy); return [hz + ((z - hz) / l) * hr, hy + ((y - hy) / l) * hr]; }), at = (p, x) => [x, p[1], p[0]];
  for (let k = 0; k < O.length; k++) {
    const a = O[k], b = O[(k + 1) % O.length], c = H[(k + 1) % O.length], d = H[k];
    S.quad(at(a, x1), at(d, x1), at(c, x1), at(b, x1)); S.quad(at(a, x0), at(b, x0), at(c, x0), at(d, x0));
    S.quad(at(a, x0), at(a, x1), at(b, x1), at(b, x0)); S.quad(at(d, x0), at(c, x0), at(c, x1), at(d, x1));
  }
}

/**
 * @param Soup   the flat-shaded mesh builder (lib/details.mjs)
 * @param pivot  [x, y, z] of the trunnion (the leg's hinge)
 * @param axle   [x, y, z] of the axle centre, between the two wheels
 * @param dia    tyre diameter (m)
 * Returns the parts by finish: tyres, hubs, caps, dark, leg, chrome, brakes, pistons, pipes, hoses, sleeves, block.
 */
export function mainGear(Soup, pivot, axle, dia) {
  const R = dia / 2, W = 0.184, gap = 0.180;   // 24 x 7.25-12: 0.184 m wide; wheel centres 0.18 m either side of the leg
  const [ax, ay, az] = axle, [px, py, pz] = pivot;
  const tp = [[-W / 2, 0.155], [-W / 2 - 0.004, 0.20], [-W / 2, 0.245], [-W / 2 + 0.01, 0.28], [-W / 2 + 0.025, R - 0.004], [-W / 2 + 0.04, R]];
  const tread = []; for (const g of [-0.033, 0, 0.033]) tread.push([g - 0.008, R], [g - 0.005, R - 0.008], [g + 0.005, R - 0.008], [g + 0.008, R]);
  const prof = [...tp, ...tread, ...tp.map(([x, r]) => [-x, r]).reverse()];
  const tyres = [], hubs = [], caps = [], legs = [], brakes = [], F = new Soup(), S = new Soup(), C = new Soup(), Dk = new Soup(), Ps = new Soup();
  const face = W / 2 - 0.020, HOLES = 12, r0 = 0.054, r1 = 0.136;
  for (const s of [-1, 1]) {
    const c = [ax + s * gap, ay, az], rev = (h) => (s > 0 ? h : h.reverse()), on = (x, r, t) => [c[0] + s * x, c[1] + r * Math.cos(t), c[2] + r * Math.sin(t)];
    tyres.push(lathe(c, prof));
    hubs.push(lathe(c, rev([[s * face, r1], [s * (W / 2 - 0.006), 0.141], [s * (W / 2 + 0.004), 0.147], [s * (W / 2 + 0.005), 0.153], [s * (W / 2 - 0.002), 0.158]]), 48));
    caps.push(lathe(c, rev([[s * (W / 2 + 0.034), 0], [s * (W / 2 + 0.034), 0.034], [s * (W / 2 + 0.029), 0.043], [s * (W / 2 + 0.018), 0.047], [s * face, 0.048]]), 36));
    hubs.push(lathe(c, rev([[s * (face + 0.010), 0.047], [s * (face + 0.010), 0.060], [s * face, 0.063]]), 36));
    // wheel face: twelve radial oval holes, their walls, and the dark inside
    const da = Math.PI / HOLES, rm = (0.080 + 0.126) / 2, hr = 0.023, ht = 0.105;
    for (let h = 0; h < HOLES; h++) {
      const t0 = (2 * Math.PI * h) / HOLES, n = 32, out = [], hole = [];
      for (let k = 0; k < n; k++) {
        const q = (2 * Math.PI * k) / n, cq = Math.cos(q), sq = Math.sin(q), m = Math.max(Math.abs(cq), Math.abs(sq));   // the sector's outline (k = 4, 12, 20, 28 are its corners) and the oval
        const rr = cq > 0 ? rm + (cq / m) * (r1 - rm) : rm + (cq / m) * (rm - r0); out.push([rr, t0 + (sq / m) * da]); hole.push([rm + hr * cq, t0 + ht * sq * (1 + 0.15 * cq)]);
      }
      for (let k = 0; k < n; k++) { const l = (k + 1) % n, o = (L, i, x) => on(x, L[i][0], L[i][1]); F.quad(o(out, k, face), o(out, l, face), o(hole, l, face), o(hole, k, face)); F.quad(o(hole, k, face), o(hole, l, face), o(hole, l, face - 0.004), o(hole, k, face - 0.004)); Dk.quad(o(hole, k, face - 0.004), o(hole, l, face - 0.004), o(hole, l, face - 0.024), o(hole, k, face - 0.024)); }
    }
    for (let k = 0; k < 48; k++) { const a = (2 * Math.PI * k) / 48, b = (2 * Math.PI * (k + 1)) / 48; Dk.quad(on(face - 0.024, 0.045, a), on(face - 0.024, 0.045, b), on(face - 0.024, 0.150, b), on(face - 0.024, 0.150, a)); }
    for (let b = 0; b < 8; b++) { const t = (2 * Math.PI * (b + 0.5)) / 8; F.rod(on(face, 0.069, t), on(face + 0.007, 0.069, t), 0.0045, 0.0045, 6); }
    // brake on the inner side: housing, and the pistons standing out of it towards the leg
    const bi = -(W / 2 - 0.004);
    brakes.push(lathe(c, rev([[s * (bi - 0.030), 0.050], [s * (bi - 0.030), 0.112], [s * (bi - 0.022), 0.122], [s * bi, 0.126], [s * bi, 0.156]].reverse()), 40));
    for (let b = 0; b < 5; b++) { const t = (2 * Math.PI * b) / 5 + 0.6; Ps.rod(on(bi - 0.028, 0.088, t), on(bi - 0.046, 0.088, t), 0.019, 0.019, 16); Ps.rod(on(bi - 0.046, 0.088, t), on(bi - 0.050, 0.088, t), 0.012, 0.011, 6); }
  }
  // axle and its tee, the chrome piston, and the leg above it
  S.rod([ax - gap + W / 2 - 0.02, ay, az], [ax + gap - W / 2 + 0.02, ay, az], 0.046, 0.046, 24); S.rod([ax - gap - W / 2 + 0.03, ay, az], [ax + gap + W / 2 - 0.03, ay, az], 0.030, 0.030, 12);
  legs.push(casting([[ay + 0.105, ax, az, 0.054, 0.054, 2], [ay + 0.085, ax, az, 0.058, 0.058, 2], [ay + 0.03, ax, az, 0.064, 0.056, 2.4], [ay - 0.035, ax, az, 0.060, 0.050, 2.4], [ay - 0.055, ax, az, 0.040, 0.034, 2]]));
  S.rod([ax, ay - 0.05, az], [ax, ay - 0.085, az], 0.012, 0.009, 10);
  const yc = ay + 0.330;   // bottom of the collar
  C.rod([ax, yc + 0.01, az], [ax, ay + 0.095, az], 0.045, 0.045, 32);
  const at = (f) => [px + (ax - px) * f, py + (yc - py) * f, pz + (az - pz) * f], sec = (f, a, b, n) => { const q = at(f); return [q[1], q[0], q[2], a, b, n]; };
  legs.push(casting([sec(-0.10, 0.150, 0.060, 3), sec(-0.04, 0.200, 0.082, 3.2), sec(0.05, 0.198, 0.086, 3.2), sec(0.20, 0.158, 0.083, 3), sec(0.42, 0.112, 0.078, 2.7), sec(0.64, 0.080, 0.072, 2.4), sec(0.82, 0.064, 0.064, 2.1), sec(0.90, 0.062, 0.062, 2),
    sec(0.905, 0.071, 0.071, 2), sec(0.985, 0.071, 0.071, 2), sec(1, 0.066, 0.066, 2)]));
  S.rod([px - 0.28, py, pz], [px + 0.28, py, pz], 0.048, 0.048, 20);   // trunnion
  for (const s of [-1, 1]) { const a = at(0.62); S.rod([px + s * 0.250, py - 0.02, pz], [a[0] + s * 0.066, a[1], a[2]], 0.017, 0.015, 14); }   // side braces, the V seen from the front [trem-01]
  { const a = at(0.50); S.rod([a[0], a[1], a[2] + 0.05], [a[0], a[1], a[2] + 0.115], 0.026, 0.024, 18); }   // boss half way down
  // torque links in front: a short pair of lugs from the collar to the knee pin, then the arm with its hole down to the axle
  const knee = [az + 0.175, ay + 0.265];
  for (const s of [-1, 1]) {
    const x = ax + s * 0.040, up = hull([[az + 0.050, yc + 0.075, 0.034], [az + 0.115, yc + 0.045, 0.030], [knee[0], knee[1], 0.030]]); plate(S, x - 0.008, x + 0.008, up, [az + 0.105, yc + 0.030, 0.012]);
    const y2 = ax + s * 0.058, arm = hull([[knee[0], knee[1], 0.034], [az + 0.165, ay + 0.150, 0.046], [az + 0.045, ay + 0.010, 0.032]]); plate(S, y2 - 0.009, y2 + 0.009, arm, [az + 0.148, ay + 0.150, 0.021]);
  }
  S.rod([ax - 0.082, knee[1], knee[0]], [ax + 0.082, knee[1], knee[0]], 0.017, 0.017, 16);   // knee pin
  S.rod([ax - 0.050, ay + 0.012, az + 0.045], [ax + 0.050, ay + 0.012, az + 0.045], 0.030, 0.030, 16);
  // two brake lines down the front of the leg, the manifold block, four hoses: black at the fittings, blue sleeves with a silver band below
  const Pp = new Soup(), Hs = new Soup(), Bk = new Soup(), Sl = new Soup();
  const front = (f, u, o = 0.010) => { const q = at(f), w = [[0, 0.198, 0.086], [0.2, 0.158, 0.083], [0.42, 0.112, 0.078], [0.64, 0.080, 0.072], [0.85, 0.063, 0.063], [1, 0.071, 0.071]]; let k = 0; while (k < w.length - 2 && f > w[k + 1][0]) k++; const g = (f - w[k][0]) / (w[k + 1][0] - w[k][0]), a = w[k][1] + (w[k + 1][1] - w[k][1]) * g, b = w[k][2] + (w[k + 1][2] - w[k][2]) * g; return [q[0] + u * a, q[1], q[2] + b * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.6)) + o]; };
  const path = (pts, r, M = Pp, seg = 10) => { for (let k = 0; k + 1 < pts.length; k++) M.rod(pts[k], pts[k + 1], r, r, seg); if (M === Pp) for (const q of pts.slice(1, -1)) M.rod([q[0], q[1] - r * 0.7, q[2]], [q[0], q[1] + r * 0.7, q[2]], r * 1.03, r * 1.03, seg); };
  const b0 = front(0.86, 0, 0.026);
  for (const u of [-0.62, 0.62]) path([front(0.04, u), front(0.25, u), front(0.45, u), front(0.62, u * 0.9), front(0.74, u * 0.75), [b0[0] + u * 0.04, b0[1] + 0.03, b0[2]]], 0.0058);
  for (const u of [-0.62, 0.62]) for (const f of [0.18, 0.50]) Bk.rod(front(f, u, -0.004), front(f, u, 0.020), 0.011, 0.011, 8);   // clips
  taper(Bk, [[b0[0], b0[1] + 0.034, b0[2]], 0.056, 0.026], [[b0[0], b0[1] - 0.034, b0[2]], 0.056, 0.026]);
  const bez = (P, t) => { let Q = P; while (Q.length > 1) Q = Q.slice(1).map((q, i) => q.map((v, j) => Q[i][j] + (v - Q[i][j]) * t)); return Q[0]; };
  for (let k = 0; k < 4; k++) {
    const u = -0.039 + 0.026 * k, f = [b0[0] + u, b0[1] - 0.034, b0[2]], s = k < 2 ? -1 : 1, e = [ax + s * (gap - W / 2 - 0.012), ay + 0.045, az + (k % 3 ? 0.075 : 0.105)];
    Bk.rod([f[0], f[1] + 0.004, f[2]], [f[0], f[1] - 0.026, f[2]], 0.0100, 0.0100, 6);
    const B = [[f[0], f[1] - 0.024, f[2]], [f[0] + s * 0.004, f[1] - 0.13, f[2] + 0.075], [e[0] - s * 0.004, ay + 0.20, az + 0.300], [e[0], ay + 0.06, az + 0.235], e], pts = Array.from({ length: 19 }, (_, i) => bez(B, i / 18));
    path(pts.slice(0, 7), 0.0088, Hs); path(pts.slice(6), 0.0118, Sl);
    const m = pts[6].map((v, i) => v + (pts[7][i] - v) * 0.45); Bk.rod(pts[6], m, 0.0132, 0.0132, 12);
  }
  const J = (L) => join(L.map((q) => pack(q.P, q.N, q.I)));
  return { tyres: J(tyres), hubs: J([...hubs, F.part()]), caps: J(caps), dark: Dk.part(), leg: J([...legs, S.part()]), chrome: C.part(), brakes: J(brakes), pistons: Ps.part(), pipes: Pp.part(), hoses: Hs.part(), sleeves: Sl.part(), block: Bk.part() };
}

/**
 * Nose gear, after the same walkaround and the owner's pictures: a slim leg with two flat braces, the lamps on arms at its
 * sides, under them the steering unit with its two cylinders across the leg, a grey sleeve with a yellow band, the chrome piston and the torque links behind.
 * No brakes. Read off the frames against the 18 inch tyre [EST]. lamp = [x, y, z] of the port lens. Returns the parts by finish.
 */
export function noseGear(Soup, pivot, axle, dia, lamp) {
  const [ax, ay, az] = axle, [px, py, pz] = pivot, R = dia / 2, W = 0.140, gap = 0.128;
  const G = new Soup(), Cy = new Soup(), C = new Soup(), Dk = new Soup(), Y = new Soup(), St = new Soup(), Hs = new Soup(), tyres = [], hubs = [], caps = [], legs = [], rims = [];
  const Wd = new Soup(), Ax = new Soup(), Lk = new Soup(), fork = [];   // Wd turns with the wheels; Ax, Lk and fork turn with the steering
  const v = (x, y, z) => [ax + x, y, az + z], J = (L) => join(L.map((q) => pack(q.P, q.N, q.I)));
  // tyres with four grooves, dished wheels with eight round holes, cap
  const side = [[-W / 2 + 0.006, 0.113], [-W / 2 - 0.002, 0.140], [-W / 2, 0.172], [-W / 2 + 0.008, 0.200], [-W / 2 + 0.022, R - 0.005], [-W / 2 + 0.034, R]], tread = [];
  for (const g of [-0.030, -0.010, 0.010, 0.030]) tread.push([g - 0.005, R], [g - 0.003, R - 0.006], [g + 0.003, R - 0.006], [g + 0.005, R]);
  for (const s of [-1, 1]) {
    const c = [ax + s * gap, ay, az], rev = (h) => (s > 0 ? h : h.reverse()), f = W / 2 - 0.022, on = (x, r, t) => [c[0] + s * x, c[1] + r * Math.cos(t), c[2] + r * Math.sin(t)];
    tyres.push(lathe(c, [...side, ...tread, ...side.map(([x, r]) => [-x, r]).reverse()], 44));
    for (const e of [1, -1]) { const q = e > 0 ? rev : (h) => (s > 0 ? h.reverse() : h), m = s * e; hubs.push(lathe(c, q([[m * (f + 0.012), 0], [m * (f + 0.012), 0.044], [m * f, 0.052], [m * (f - 0.004), 0.092], [m * (W / 2 - 0.010), 0.102], [m * (W / 2 - 0.002), 0.109], [m * (W / 2 - 0.004), 0.116]]), 40)); }
    caps.push(lathe(c, rev([[s * (f + 0.034), 0], [s * (f + 0.034), 0.022], [s * (f + 0.028), 0.030], [s * (f + 0.011), 0.032]]), 24));
    for (let k = 0; k < 8; k++) { const t = (2 * Math.PI * k) / 8, r = 0.073; Wd.rod(on(f - 0.004, r, t), on(f - 0.0005, r, t), 0.0125, 0.0125, 14); const b = t + Math.PI / 8; hubs.push(new Soup().rod(on(f - 0.004, r + 0.008, b), on(f + 0.004, r + 0.008, b), 0.0045, 0.0045, 6).part()); }
  }
  Ax.rod(v(-gap, ay, 0), v(gap, ay, 0), 0.026, 0.026, 18);
  // sleeve, piston and fork, from the bottom up
  fork.push(casting([[ay + 0.080, ax, az, 0.052, 0.052, 2], [ay + 0.045, ax, az, 0.055, 0.055, 2], [ay, ax, az, 0.048, 0.050, 2.4], [ay - 0.034, ax, az, 0.034, 0.036, 2]], 28));
  const y0 = ay + 0.185, y1 = y0 + 0.170, y2 = y1 + 0.165;   // foot of the sleeve, its joint with the steering unit, top of the steering unit
  C.rod(v(0, y0 + 0.01, 0), v(0, ay + 0.07, 0), 0.043, 0.043, 28); Y.rod(v(0, y0 + 0.012, 0), v(0, y0, 0), 0.0635, 0.0625, 32);
  legs.push(casting([[y1, ax, az, 0.078, 0.078, 2], [y1 - 0.018, ax, az, 0.077, 0.077, 2], [y1 - 0.022, ax, az, 0.070, 0.070, 2], [y0 + 0.050, ax, az, 0.062, 0.062, 2], [y0 + 0.010, ax, az, 0.062, 0.062, 2]], 32));
  Dk.rod(v(0, y1 + 0.010, 0), v(0, y1 - 0.004, 0), 0.0885, 0.0885, 36);
  legs.push(casting([[y2 + 0.010, ax, az, 0.060, 0.060, 2], [y2 - 0.010, ax, az, 0.078, 0.080, 2.3], [y2 - 0.080, ax, az, 0.090, 0.088, 2.6], [y1 + 0.030, ax, az, 0.088, 0.088, 2.2], [y1 + 0.008, ax, az, 0.087, 0.087, 2]], 36));
  // leg up to the trunnion, with the two flat braces and their cross pin
  const top = [px, py, pz], mix = (a, b, t) => a.map((q, k) => q + (b[k] - q) * t), low = v(0, y2, 0), sec = (t, a, b, n) => { const q = mix(low, top, t); return [q[1], q[0], q[2], a, b, n]; };
  legs.push(casting([sec(1.08, 0.050, 0.046, 2.6), sec(1, 0.078, 0.060, 2.8), sec(0.86, 0.070, 0.058, 2.4), sec(0.70, 0.058, 0.056, 2), sec(0.10, 0.056, 0.056, 2), sec(-0.02, 0.060, 0.060, 2)], 32));
  G.rod([px - 0.30, py, pz], [px + 0.30, py, pz], 0.038, 0.038, 20);
  for (const s of [-1, 1]) {
    const a = v(s * 0.070, y2 - 0.030, 0.045), b = [px + s * 0.250, py - 0.015, pz + 0.030], w = 0.026, t = 0.007;   // flat bar, its broad side forward
    const q = (p) => [[p[0] - w, p[1], p[2] - t], [p[0] + w, p[1], p[2] - t], [p[0] + w, p[1], p[2] + t], [p[0] - w, p[1], p[2] + t]], A = q(a), B = q(b); G.loft(A, B, true).loft([...A].reverse(), [...B].reverse(), true); G.rod(v(s * 0.070, y2 - 0.030, 0.020), v(s * 0.070, y2 - 0.030, 0.060), 0.022, 0.020, 14);
    // steering cylinder: barrel, stepped head, and on top of it the feedback rod in its own small body
    const yc = y1 + 0.075, zc = 0.010; Cy.rod(v(s * 0.070, yc, zc), v(s * 0.200, yc, zc), 0.040, 0.040, 24).rod(v(s * 0.196, yc, zc), v(s * 0.262, yc, zc), 0.047, 0.046, 24).rod(v(s * 0.262, yc, zc), v(s * 0.272, yc, zc), 0.046, 0.036, 24);
    Cy.rod(v(s * 0.232, yc + 0.030, zc), v(s * 0.232, yc + 0.074, zc), 0.022, 0.018, 16); Dk.rod(v(s * 0.232, yc + 0.066, zc), v(s * 0.168, yc + 0.066, zc), 0.014, 0.013, 14); St.rod(v(s * 0.170, yc + 0.066, zc), v(s * 0.085, yc + 0.066, zc), 0.0050, 0.0050, 10); G.rod(v(s * 0.095, yc + 0.066, zc), v(s * 0.070, yc + 0.066, zc), 0.013, 0.013, 12);
    // lamp: bowl, rim with four lugs, arm to the leg; the lens itself is placed by the caller
    const L = [ax + s * lamp[0], lamp[1], lamp[2]], d = (x, y, z) => [L[0] + x, L[1] + y, L[2] + z];
    Dk.rod(d(0, 0, -0.074), d(0, 0, -0.046), 0.030, 0.050, 24).rod(d(0, 0, -0.046), d(0, 0, -0.010), 0.050, 0.076, 28); rims.push(new Soup().rod(d(0, 0, -0.012), d(0, 0, 0.005), 0.0835, 0.0835, 32, false).part());
    { const S = new Soup(); for (let k = 0; k < 32; k++) { const a0 = (2 * Math.PI * k) / 32, a1 = (2 * Math.PI * (k + 1)) / 32, p = (r, a, z) => d(r * Math.cos(a), r * Math.sin(a), z); S.quad(p(0.0745, a0, 0.005), p(0.0835, a0, 0.005), p(0.0835, a1, 0.005), p(0.0745, a1, 0.005)); } for (const a of [0.7, 2.3, 3.9, 5.5]) S.rod(d(0.086 * Math.cos(a), 0.086 * Math.sin(a), -0.010), d(0.086 * Math.cos(a), 0.086 * Math.sin(a), 0.006), 0.010, 0.009, 10); rims.push(S.part()); }
    G.rod(d(0, 0, -0.060), v(s * 0.030, lamp[1] - 0.015, 0), 0.015, 0.018, 14);
    // hose from the well to the steering unit
    const hose = [[px + s * 0.10, py - 0.05, pz - 0.03], v(s * 0.082, (py + y2) / 2 + 0.03, -0.055), v(s * 0.095, y2 + 0.05, -0.045), v(s * 0.075, y2 - 0.035, -0.040)], bez = (t) => { let Q = hose; while (Q.length > 1) Q = Q.slice(1).map((e, i) => e.map((c, j) => Q[i][j] + (c - Q[i][j]) * t)); return Q[0]; };
    for (let k = 0; k < 10; k++) Hs.rod(bez(k / 10), bez((k + 1) / 10), 0.0085, 0.0085, 10);
  }
  // front of the steering unit: valve body with its plugs, and the round bearing housing next to it
  G.rod(v(0.035, y1 + 0.030, 0.090), v(0.035, y1 + 0.140, 0.090), 0.030, 0.028, 20).rod(v(0.035, y1 + 0.140, 0.090), v(0.035, y1 + 0.158, 0.090), 0.034, 0.033, 20).rod(v(0.035, y1 + 0.055, 0.090), v(0.115, y1 + 0.055, 0.090), 0.015, 0.014, 14);
  Dk.rod(v(-0.045, y1 + 0.092, 0.060), v(-0.045, y1 + 0.092, 0.106), 0.036, 0.034, 24); St.rod(v(-0.045, y1 + 0.092, 0.100), v(-0.045, y1 + 0.092, 0.112), 0.024, 0.023, 22); Dk.rod(v(-0.045, y1 + 0.092, 0.108), v(-0.045, y1 + 0.092, 0.1125), 0.014, 0.014, 18); St.rod(v(0.058, y1 + 0.098, 0.112), v(0.058, y1 + 0.098, 0.122), 0.007, 0.007, 6).rod(v(0.020, y1 + 0.105, 0.116), v(0.020, y1 + 0.105, 0.124), 0.006, 0.006, 6);
  // torque links behind: boss on the sleeve, knee, boss on the fork
  const b1 = [az - 0.095, y0 + 0.060], knee = [az - 0.205, y0 - 0.030], b2 = [az - 0.070, ay + 0.030];
  Lk.rod(v(-0.052, b1[1], b1[0] - az), v(0.052, b1[1], b1[0] - az), 0.026, 0.026, 20).rod(v(0, b1[1], -0.050), v(0, b1[1], b1[0] - az), 0.030, 0.026, 14); Ax.rod(v(-0.058, b1[1], b1[0] - az), v(0.058, b1[1], b1[0] - az), 0.014, 0.014, 14);
  for (const s of [-1, 1]) { const x = ax + s * 0.032; plate(Lk, x - 0.006, x + 0.006, hull([[...b1, 0.024], [...knee, 0.017]]), [(b1[0] + knee[0]) / 2, (b1[1] + knee[1]) / 2, 0.010]); const u = ax + s * 0.022; plate(Lk, u - 0.005, u + 0.005, hull([[...b2, 0.024], [...knee, 0.017]]), [(b2[0] + knee[0]) / 2, (b2[1] + knee[1]) / 2, 0.011]); }
  Ax.rod([ax - 0.046, knee[1], knee[0]], [ax + 0.046, knee[1], knee[0]], 0.010, 0.010, 12); Lk.rod([ax - 0.034, b2[1], b2[0]], [ax + 0.034, b2[1], b2[0]], 0.022, 0.022, 16);
  return { STRUT: J([...legs, G.part(), Cy.part()]), CHROME: C.part(), STEEL: St.part(), DARK: Dk.part(), BAND: Y.part(), HOSES: Hs.part(), TYRES: J(tyres), HUBS: J(hubs), CAPS: J(caps), LAMPS: J(rims), FORK: J([...fork, Lk.part()]), AXLE: Ax.part(), WHEEL_DARK: Wd.part() };
}
