// What is seen in the main gear well with the aft doors open: dark steel panels with pressed beads, blue hoses with bright fittings, the retraction
// and door actuators, and on the inside of the doors green-primer members, rows of rivets, a round cover and a data plate. Port side, glTF metres [EST].
import { kit, tube } from './bay-kit.mjs';
const lerp = (a, b, t) => a + (b - a) * t;

/** Closed bead pressed out of a sheet: rounded rectangle (a0, b0)-(a1, b1), `at(a, b, h)` maps the sheet, h off it. */
function bead(S, at, a0, b0, a1, b1, r, h = 0.007, w = 0.011) {
  const L = (s) => {
    const P = [], q = r - s;
    for (const [x, y, t0] of [[a1 - r, b1 - r, 0], [a0 + r, b1 - r, 90], [a0 + r, b0 + r, 180], [a1 - r, b0 + r, 270]]) for (let k = 0; k <= 8; k++) { const t = ((t0 + 11.25 * k) * Math.PI) / 180; P.push([x + q * Math.cos(t), y + q * Math.sin(t)]); }
    return P;
  };
  const R = [[0, 0], [w * 0.35, h], [w * 0.8, h], [w * 1.25, 0.001]].map(([s, z]) => L(s).map(([a, b]) => at(a, b, z)));
  for (let k = 0; k < R.length - 1; k++) S.loft(R[k], R[k + 1], false);
}

/** `W` = WELL.main, `pz` = z of the leg's hinge. */
export function gearWell(W, pz) {
  const K = kit(), xi = W.cx - W.half, xo = W.cx + W.half, zA = W.z0, zF = W.split, halves = [[xi + 0.03, W.cx - 0.012], [W.cx + 0.012, xo - 0.03]];
  for (const [x, s] of [[xi, 1], [xo, -1]]) {   // side walls
    const at = (z, y, h) => [x + s * h, y, z], n = 4, dz = (zF - zA - 0.05) / n;
    for (let k = 0; k < n; k++) {
      const z0 = zA + 0.03 + dz * k + 0.018, z1 = z0 + dz - 0.036; bead(K.steel, at, z0, -0.585, z1, -0.27, Math.min(0.1, (z1 - z0) * 0.42)); bead(K.steel, at, z0, -0.90, z1, -0.645, 0.085);
      if (k) K.steel.rod(at(z0 - 0.018, -0.95, 0.002), at(z0 - 0.018, -0.24, 0.002), 0.004, 0.004, 8);
    }
    K.steel.rod(at(zA, -0.615, 0.002), at(zF, -0.615, 0.002), 0.005, 0.005, 8);
    for (let k = 0; k < 26; k++) for (const y of [-0.600, -0.93]) { const z = lerp(zA + 0.03, zF - 0.02, k / 25); K.rivet.rod(at(z, y, 0), at(z, y, 0.003), 0.0045, 0.003, 7); }
  }
  for (const [a, b] of halves) { const at = (x, y, h) => [x, y, zA + h]; bead(K.steel, at, a, -0.90, b, -0.66, 0.08); bead(K.steel, at, a, -0.63, b, -0.44, 0.08); }
  for (let k = 0; k < 3; k++) for (const [a, b] of halves) bead(K.steel, (x, z, h) => [x, W.y1 - h, z], a, -0.74 + k * 0.29, b, -0.49 + k * 0.29, 0.10);
  // hoses along the walls to the leg's hinge, clamps and fittings
  const hose = (pts, r = 0.0085) => {
    tube(K.blue, pts, r, 12);
    for (const [p, q] of [[pts[0], pts[1]], [pts[pts.length - 1], pts[pts.length - 2]]]) { const d = q.map((v, k) => v - p[k]), l = Math.hypot(...d), e = (t) => p.map((v, k) => v + (d[k] / l) * t); K.metal.rod(e(-0.012), e(0.045), r * 1.35, r * 1.35, 12).rod(e(0.006), e(0.022), r * 1.75, r * 1.75, 6); }
  };
  const zl = pz - 0.17;
  for (const [i, o] of [[0, 0], [1, 0.030]]) hose([[xo - 0.03 - o * 0.2, -0.32 - o, zA + 0.10], [xo - 0.035 - o * 0.2, -0.31 - o, zA + 0.35], [xo - 0.05 - o * 0.4, -0.33 - o, zl - 0.22], [xo - 0.10 - o, -0.45 - o, zl - 0.06], [xo - 0.16 - o, -0.66, zl - i * 0.01]]);
  hose([[xi + 0.03, -0.34, zA + 0.14], [xi + 0.035, -0.30, zA + 0.45], [xi + 0.05, -0.36, zl - 0.18], [xi + 0.13, -0.62, zl - 0.02]], 0.007);
  tube(K.black, [[xo - 0.20, -0.30, zl - 0.20], [xo - 0.24, -0.42, zl - 0.17], [xo - 0.30, -0.44, zl - 0.12], [xo - 0.26, -0.33, zl - 0.10], [xo - 0.20, -0.28, zl - 0.12]], 0.010, 12);
  for (const z of [zA + 0.22, zA + 0.46]) for (const o of [0, 0.03]) K.metal.rod([xo - 0.034 - o * 0.2, -0.313 - o, z - 0.008], [xo - 0.034 - o * 0.2, -0.313 - o, z + 0.008], 0.0125, 0.0125, 14);
  // retraction actuator from the aft wall to the hinge, door actuators low on both sides
  const act = (a, b, t, r) => {
    const at = (f) => a.map((v, k) => lerp(v, b[k], f)), pin = (S, p, w, q) => S.rod([p[0] - w, p[1], p[2]], [p[0] + w, p[1], p[2]], q, q, 16);
    K.grey.rod(a, at(t), r, r, 22).rod(at(t - 0.05), at(t), r * 1.18, r * 1.18, 22); K.chrome.rod(at(t), b, r * 0.5, r * 0.5, 16); pin(K.grey, a, 0.03, r * 0.9); pin(K.grey, b, 0.02, r * 0.8);
  };
  act([W.cx - 0.04, -0.47, zA + 0.12], [W.cx - 0.03, -0.70, zl], 0.6, 0.030);
  for (const s of [-1, 1]) act([W.cx + s * 0.20, -0.56, zA + 0.10], [W.cx + s * 0.29, -0.86, zA + 0.42], 0.55, 0.016);
  // light grey hinge brackets either side of the leg, with lightening holes
  for (const s of [-1, 1]) {
    const x = W.cx + s * 0.31, q = (h) => [[-0.90, -0.02], [-0.90, 0.05], [-0.62, 0.08], [-0.42, -0.04], [-0.42, -0.13], [-0.70, -0.09]].map(([y, z]) => [x + h, y, zl + z]);
    K.grey.loft(q(-s * 0.012), q(0), true).loft(q(0), q(-s * 0.012), true);
    for (const [y, z] of [[-0.82, 0.0], [-0.72, -0.005], [-0.55, -0.03]]) K.black.rod([x - s * 0.0122, y, zl + z], [x - s * 0.0135, y, zl + z], 0.018, 0.018, 18);
  }
  return Object.fromEntries(Object.keys(K).map((k) => [k, K[k].part()]));
}

/** Members on the inside of an aft door in its closed pose; `sg` +1 = hinge outboard, T = thickness of the door. */
export function doorRibs(w, skin, sg, T) {
  const K = kit(), za = w.z0 + 0.012, zb = w.z1 - 0.012, zt = (t) => lerp(za, zb, t);
  const at = (u, z, h) => { const x = w.cx + sg * lerp(w.half - 0.004, 0.004, u); return [x, skin(x, z) + T + h, z]; };   // u 0 = hinge, 1 = free edge
  const strip = (S, u0, u1, z0, z1, h, n = 12) => {
    const long = z1 - z0 > 0.2;
    for (let k = 0; k < n; k++) { const A = k / n, B = (k + 1) / n, [a, b, c, d] = long ? [u0, u1, lerp(z0, z1, A), lerp(z0, z1, B)] : [lerp(u0, u1, A), lerp(u0, u1, B), z0, z1], q = [[a, c], [b, c], [b, d], [a, d]]; S.loft(q.map(([u, z]) => at(u, z, 0)), q.map(([u, z]) => at(u, z, h)), true); }
  };
  strip(K.green, 0.015, 0.085, za, zb, 0.008, 16); for (const t of [0.36, 0.80]) strip(K.green, 0.10, 0.86, zt(t), zt(t) + 0.024, 0.020);
  const riv = (u, z, h = 0) => K.rivet.rod(at(u, z, h), at(u, z, h + 0.0025), 0.0048, 0.0034, 8);
  for (let k = 0; k <= 26; k++) { const z = lerp(za + 0.02, zb - 0.02, k / 26); riv(0.05, z, 0.008); riv(0.93, z); if (k % 2 === 0) riv(0.88, z); }
  for (let k = 1; k <= 9; k++) for (const z of [za + 0.02, za + 0.05, zb - 0.02]) riv(0.08 + k * 0.085, z);
  {
    const zc = zt(0.58), n = 28, r = 0.085, p = (R, h) => Array.from({ length: n }, (_, k) => { const t = (2 * Math.PI * k) / n; return at(0.5 + (R * Math.cos(t)) / w.half, zc + R * Math.sin(t), h); });
    K.rim.loft(p(r, 0), p(r - 0.003, 0.004), false).loft(p(r - 0.003, 0.004), p(r - 0.012, 0.004), false).loft(p(r - 0.012, 0.004), p(r - 0.014, 0.0015), true);
    for (const t of [0.5, 2.6, 4.7]) riv(0.5 + ((r - 0.007) * Math.cos(t)) / w.half, zc + (r - 0.007) * Math.sin(t), 0.004);
  }
  strip(K.black, 0.42, 0.62, zt(0.21), zt(0.21) + 0.045, 0.002, 1);
  return Object.fromEntries(Object.keys(K).map((k) => [k, K[k].part()]));
}
