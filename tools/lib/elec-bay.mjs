// Electrical compartment on the left side of the nose, its hatch and the markings round it, read from photos of a real EMB-120
//. glTF metres: x left, y up, z forward. Sizes are scaled from the nose gear door in the photos; the
// battery is a Concorde RG-380E/44 [label], about 25 x 20 x 27 cm. The depth stops at the nose wheel well (x 0.44), so the battery is a little shallower.
import { cutHatch as cut, facing, fine, joinUv, kit, lerp, box, path, sheet, skinOf, sub, tube, turn, unit } from './bay-kit.mjs';
import { Soup } from './details.mjs';

/** Opening: aft and forward end, bottom and top, corner radius; travel of the hatch in degrees. */
export const HATCH = { z0: 6.30, z1: 6.90, y0: -0.83, y1: -0.36, r: 0.065, gap: 0.003, deg: 92, inset: 0.028, ahead: 0.145 };
/** Where the two battery cables leave the compartment, aft. */
const AFT = [[0.716, -0.478], [0.712, -0.548]];
const BAY = { x0: 0.452, z0: 6.235, z1: 7.080, y0: -0.850, y1: -0.215 };
/** Boxes of tools/bay.png (in units of 1024 x 1024, tools/make-bay-sheet.py). */
const BOX = { grille: [0, 0, 256, 256], screen: [256, 0, 512, 256], E: [512, 0, 704, 256], phone: [768, 0, 1024, 256], text: [0, 258, 512, 302], sine: [518, 256, 690, 384],
  battery: [1, 385, 511, 895], eps: [513, 385, 767, 895], jet: [769, 385, 1023, 479], part: [769, 481, 1023, 559], cbs: [769, 561, 1023, 815], avtech: [769, 817, 1023, 943] };

export const cutHatch = (hull) => cut(hull, HATCH);

/** All the parts, by finish: { hinge: [a, b], door: {...}, fixed: {...}, plates, marks }. `hull` is the uncut hull. */
export function elecBay(hull, door) {
  const H = HATCH, { X, nrm, on } = skinOf(hull);
  // ---- hatch, closed. Its hinge line is inside the nose, `ahead` of the opening and `inset` under the skin; two goosenecks reach round the edge of the
  // opening, so the open hatch stands clear of the skin just forward of the hole, as in the photos.
  const ya = -0.46, yb = -0.70, zp = H.z1 + H.ahead, h0 = [X(ya, zp) - H.inset, ya, zp], h1 = [X(yb, zp) - H.inset, yb, zp];
  const D = kit(), O = fine(H, H.gap), T = 0.018, rim = O.map(([z, y]) => on(y, z)), inn = O.map(([z, y]) => on(y, z, -T));
  for (let k = 0; k < O.length; k++) { const j = (k + 1) % O.length; D.edge.quad(rim[k], rim[j], inn[j], inn[k]); }
  { // inner face: the outline shrunk towards its middle, ring by ring, on the offset skin
    const cz = (H.z0 + H.z1) / 2, cy = (H.y0 + H.y1) / 2, ring = (f) => O.map(([z, y]) => on(lerp(cy, y, f), lerp(cz, z, f), -T)); let a = inn; for (const f of [0.8, 0.6, 0.4, 0.2, 0.02]) { const b = ring(f); D.inner.loft(a, b, f === 0.02); a = b; }
    const stiff = (z) => { for (let i = 0; i < 8; i++) { const y = (k) => lerp(H.y0 + 0.05, H.y1 - 0.05, (i + k) / 8), p = (k, dz, o) => on(y(k), z + dz, -T - o); D.rib.quad(p(0, -0.018, 0), p(1, -0.018, 0), p(1, -0.010, 0.012), p(0, -0.010, 0.012)).quad(p(0, -0.010, 0.012), p(1, -0.010, 0.012), p(1, 0.010, 0.012), p(0, 0.010, 0.012)).quad(p(0, 0.010, 0.012), p(1, 0.010, 0.012), p(1, 0.018, 0), p(0, 0.018, 0)); if (i === 0) D.rib.quad(p(0, -0.018, 0), p(0, -0.010, 0.012), p(0, 0.010, 0.012), p(0, 0.018, 0)); if (i === 7) D.rib.quad(p(1, -0.018, 0), p(1, -0.010, 0.012), p(1, 0.010, 0.012), p(1, 0.018, 0)); } };
    for (const z of [6.42, 6.60, 6.78]) stiff(z); turn(D.rib, () => true);
    for (const [p, y] of [[h0, ya], [h1, yb]]) { const q = (dx, dz) => [p[0] + dx, y, p[2] + dz]; tube(D.arm, [q(0, 0), q(-0.10, 0.010), q(-0.168, -0.040), q(-0.165, -0.11), q(-0.095, -0.180), on(y, H.z1 - 0.085, -T + 0.002)], 0.0095, 14); D.arm.rod([p[0], y - 0.016, p[2]], [p[0], y + 0.016, p[2]], 0.012, 0.012, 14); }   // goosenecks
    for (const y of [-0.47, -0.70]) { D.metal.rod(on(y, H.z0 + 0.10, -T), on(y, H.z0 + 0.10, -T - 0.022), 0.011, 0.011, 10); box2(D.metal, on(y, H.z0 + 0.055, -T - 0.016), 0.012, 0.014, 0.055); }     // latches
    tube(D.black, [on(-0.56, H.z1 - 0.20, -T - 0.006), on(-0.62, H.z1 - 0.15, -T - 0.030), on(-0.66, H.z1 - 0.07, -T - 0.020)], 0.006, 8);
    for (const y of [-0.47, -0.70]) D.latch.loft(...[0.0005, 0.0020].map((o) => [[-0.007, -0.024], [0.007, -0.024], [0.007, 0.024], [-0.007, 0.024]].map(([dy, dz]) => on(y + dy, H.z0 + 0.052 + dz, o))), true);
  }
  function box2(S, c, hx, hy, hz) { const q = (x) => [[x, c[1] - hy, c[2] - hz], [x, c[1] + hy, c[2] - hz], [x, c[1] + hy, c[2] + hz], [x, c[1] - hy, c[2] + hz]]; S.loft(q(c[0] + hx), q(c[0] - hx), true); }

  // ---- compartment
  const F = kit(), B = BAY, C = [], N = 14;
  const wall = (fixed, pts) => { for (let i = 0; i < pts.length - 1; i++) { const p = (k, x) => (fixed === 'y' ? [x, pts[k][0], pts[k][1]] : [x, pts[k][0], pts[k][1]]), o = (k) => X(pts[k][0], pts[k][1]) - 0.004; F.wall.quad(p(i, B.x0), p(i, o(i)), p(i + 1, o(i + 1)), p(i + 1, B.x0)); } };
  // aft wall: inboard the panel with the breakers, then a riveted flange with a rolled edge, and outboard of it the way aft of the battery cables, dark, with its two grommets
  const WAY = { x: 0.688, y0: -0.640, y1: -0.330, z: 6.115, r: 0.045 }, skinX = (y, z) => X(y, z) - 0.006;
  function aftWall() {
    const z = B.z0, W = WAY, q = (x0, x1, y0, y1) => F.wall.quad([x0, y0, z], [x1(y0), y0, z], [x1(y1), y1, z], [x0, y1, z]), edge = (y) => { const d = Math.max(0, W.r - (y - W.y0), W.r - (W.y1 - y)); return W.x + W.r - Math.sqrt(Math.max(0, W.r * W.r - d * d)); };
    const Y = [B.y0, -0.80, -0.75, -0.70, -0.665, W.y0, ...[0.15, 0.4, 0.7].map((k) => W.y0 + W.r * k), W.y0 + W.r, -0.54, -0.485, -0.43, W.y1 - W.r, ...[0.7, 0.4, 0.15].map((k) => W.y1 - W.r * k), W.y1, -0.27, B.y1];
    for (let i = 0; i < Y.length - 1; i++) { const a = Y[i], b = Y[i + 1], inside = a >= W.y0 - 1e-9 && b <= W.y1 + 1e-9; if (!inside) { q(B.x0, (y) => skinX(y, z), a, b); continue; }
      q(B.x0, edge, a, b); const A = [edge(a), a, z], C2 = [edge(b), b, z], back = (p) => [p[0], p[1], W.z];
      F.frame.rod(A, C2, 0.0035, 0.0035, 6, false); F.dark.quad(A, C2, back(C2), back(A)); F.dark.quad(back(A), back(C2), [skinX(b, W.z), b, W.z], [skinX(a, W.z), a, W.z]); }
    for (const y of [W.y0, W.y1]) F.dark.quad([edge(y), y, z], [skinX(y, z), y, z], [skinX(y, W.z), y, W.z], [edge(y), y, W.z]);
    F.wall.quad([0.655, B.y0, z + 0.004], [0.659, B.y0, z], [0.659, B.y1, z], [0.655, B.y1, z + 0.004]).quad([0.650, B.y0, z], [0.655, B.y0, z + 0.004], [0.655, B.y1, z + 0.004], [0.650, B.y1, z]);
    for (let i = 0; i < 9; i++) { const y = lerp(-0.605, -0.355, i / 8); F.wallRivet.rod([0.673, y, z], [0.673, y, z + 0.0025], 0.0045, 0.003, 8); }
    for (const [x, y] of AFT) F.black.rod([x, y, W.z], [x, y, W.z + 0.012], 0.021, 0.018, 16);
  }
  const zs = Array.from({ length: N + 1 }, (_, i) => lerp(B.z0, B.z1, i / N)), ys = Array.from({ length: N + 1 }, (_, i) => lerp(B.y0, B.y1, i / N));
  wall('y', zs.map((z) => [B.y0, z])); wall('y', zs.map((z) => [B.y1, z])); aftWall(); wall('z', ys.map((y) => [y, B.z1]));
  F.wall.quad([B.x0, B.y0, B.z0], [B.x0, B.y0, B.z1], [B.x0, B.y1, B.z1], [B.x0, B.y1, B.z0]);
  { // rubber seal on a light frame round the opening
    const seal = fine(H, -0.004), lip = fine(H, 0.010); for (let k = 0; k < seal.length; k++) { const j = (k + 1) % seal.length, s = (L, i, o) => on(L[i][1], L[i][0], o); F.black.rod(s(seal, k, -0.014), s(seal, j, -0.014), 0.009, 0.009, 8, false); F.trim.quad(s(seal, k, -0.022), s(seal, j, -0.022), s(lip, j, -0.040), s(lip, k, -0.040)); }
  }
  // sloping shelf over the battery with its lightening hole, rivets
  const sh = (u, z, o = 0) => { const a = [lerp(0.470, 0.700, u), lerp(-0.420, -0.262, u), z], n = unit([0.158, -0.230, 0]); return a.map((v, k) => v + n[k] * o); }, zh = 6.545, uh = 0.56;
  { const w = 0.279, R = Array.from({ length: 32 }, (_, k) => [Math.cos((2 * Math.PI * k) / 32), Math.sin((2 * Math.PI * k) / 32)]), sq = R.map(([c, s]) => { const m = 1 / Math.max(Math.abs(c) / 0.44, Math.abs(s) / 0.30); return [uh + Math.max(-uh, Math.min(1 - uh, c * m)), Math.max(6.300, Math.min(6.960, zh + s * m * (s > 0 ? 1.8 : 1)))]; });
    const circ = (r, o) => R.map(([c, s]) => sh(uh + (c * r) / w, zh + s * r, o)); F.wall.loft(sq.map(([u, z]) => sh(u, z)), circ(0.052, 0), false); F.trim.loft(circ(0.052, 0), circ(0.044, 0.006), false); F.trim.loft(circ(0.044, 0.006), circ(0.036, -0.004), false); F.black.loft(circ(0.036, -0.004), circ(0.034, -0.02), true);
    for (const z of [6.34, 6.49, 6.85, 6.93]) for (const u of [0.10, 0.93]) F.metal.rod(sh(u, z), sh(u, z, 0.003), 0.005, 0.004, 8); }
  // two avtech units hang from its forward end; a small black unit with its cables from the aft end
  const slab = (S, u0, u1, z0, z1, h) => { const q = (o, i) => [[u0 + i, z0 + i * 0.3], [u1 - i, z0 + i * 0.3], [u1 - i, z1 - i * 0.3], [u0 + i, z1 - i * 0.3]].map(([u, z]) => sh(u, z, o)); S.loft(q(0, 0), q(h * 0.9, 0), false).loft(q(h * 0.9, 0), q(h, 0.02), true); };
  for (const [z0, z1] of [[6.728, 6.812], [6.632, 6.716]]) { slab(F.black, 0.10, 0.80, z0, z1, 0.075); C.push(sheet((a, b) => sh(lerp(0.52, 0.18, b), lerp(z1 - 0.006, z0 + 0.006, a), 0.0762), BOX.avtech)); for (const z of [z0 + 0.012, z1 - 0.012]) F.metal.rod(sh(0.70, z, 0.075), sh(0.70, z, 0.080), 0.004, 0.003, 8); }
  slab(F.black, 0.42, 0.86, 6.400, 6.470, 0.040); slab(F.metal, 0.80, 0.95, 6.393, 6.477, 0.046);
  for (let k = 0; k < 7; k++) { const z = 6.402 + k * 0.010; tube(F.white, [sh(0.42, z, 0.02), sh(0.24, z + 0.004, 0.05), [0.478 + 0.004 * (k % 3), -0.455, z + 0.02], [0.470, -0.475, 6.52]], 0.0016, 5); }
  tube(F.cable, [[0.466, -0.455, 6.96], [0.470, -0.470, 6.80], [0.466, -0.462, 6.62], [0.470, -0.478, 6.46], [0.466, -0.50, 6.26]], 0.007, 8);
  // black boxes behind the battery, with their connectors
  for (const z of [6.800, 6.680, 6.560, 6.440]) { box(F.black, [B.x0, -0.560, z - 0.056], [0.482, -0.500, z + 0.056]); F.metal.rod([0.470, -0.500, z], [0.470, -0.486, z], 0.013, 0.013, 14); F.red.rod([0.470, -0.486, z], [0.471, -0.474, z], 0.011, 0.009, 14); }
  // battery on its tray
  const b0 = 6.500, b1 = 6.750, bt = -0.535, bb = -0.806, bx = 0.650, lip = Math.min(bx + 0.012, X(B.y0, b0 - 0.03) - 0.025, X(B.y0, b1 + 0.03) - 0.025); box(F.battery, [B.x0, bb, b0], [bx, bt - 0.052, b1], 0.004); box(F.batteryTop, [B.x0, bt - 0.052, b0 - 0.002], [bx + 0.002, bt, b1 + 0.002], 0.004);
  C.push(sheet((a, b) => [bx + 0.0028 - (b > 0.2 ? 0.0018 : 0), lerp(bt - 0.002, bb, b), lerp(b1 - 0.001, b0 + 0.001, a)], BOX.battery, 1, 5));
  box(F.frame, [B.x0, B.y0, b0 - 0.03], [lip, bb, b1 + 0.03]);
  // green quick-disconnect with its brown wheel, on the battery; two white cables with brown sleeves go aft
  const gy = -0.500, gz = 6.700; { const S = F.green, y0 = gy - 0.030, y1 = gy + 0.030, q = (x, i) => [[x, y0 + i, gz - 0.062 + i], [x, y1 - i, gz - 0.062 + i], [x, y1 - i, gz + 0.062 - i], [x, y0 + i, gz + 0.062 - i]]; S.loft(q(0.655, 0.004), q(0.662, 0), false).loft(q(0.662, 0), q(0.690, 0), false).loft(q(0.690, 0), q(0.697, 0.007), true);
    const star = (x, r) => Array.from({ length: 48 }, (_, k) => { const a = (2 * Math.PI * k) / 48, R = r * (1 + 0.10 * Math.cos(6 * a)); return [x, gy + 0.002 + R * Math.cos(a), gz + 0.018 + R * Math.sin(a)]; }); F.brown.loft(star(0.695, 0.026), star(0.702, 0.031), false).loft(star(0.702, 0.031), star(0.716, 0.031), false).loft(star(0.716, 0.031), star(0.721, 0.026), true);
    F.metal.rod([0.696, gy + 0.008, gz - 0.036], [0.701, gy + 0.008, gz - 0.036], 0.007, 0.006, 6); }
  const c1 = [[0.678, gy + 0.014, gz - 0.058], [0.692, gy + 0.034, 6.560], [0.696, gy + 0.072, 6.440], [0.704, gy + 0.066, 6.330], [0.712, gy + 0.042, 6.235], [...AFT[0], 6.116]], c2 = [[0.678, gy - 0.014, gz - 0.058], [0.694, gy + 0.003, 6.560], [0.698, gy + 0.043, 6.440], [0.704, gy + 0.030, 6.330], [0.710, gy - 0.010, 6.235], [...AFT[1], 6.116]];
  const along = path; tube(F.white, c1, 0.0115, 18); tube(F.white, c2, 0.0115, 18); for (const [P, a, b] of [[c1, 0.52, 0.72], [c2, 0.02, 0.17], [c2, 0.30, 0.48], [c2, 0.55, 0.70], [c2, 0.76, 0.95]]) tube(F.sleeve, P, 0.0128, 18, a, b);
  { const p = along(c1, 0.46), q = along(c2, 0.46), m = p.map((v, k) => (v + q[k]) / 2), e = Array.from({ length: 20 }, (_, k) => { const a = (2 * Math.PI * k) / 20; return [m[0] + 0.016 * Math.cos(a), m[1] + 0.031 * Math.sin(a), 0]; }); F.frame.loft(e.map((v) => [v[0], v[1], m[2] - 0.004]), e.map((v) => [v[0], v[1], m[2] + 0.004]), false); }
  // emergency power supply: tall unit aft of the battery, leaning back a little; carrying handle, knurled knob, bracket
  const e0 = 6.330, e1 = 6.442, ex = (y) => 0.655 + 0.10 * (y + 0.62), ef = (y, z, o = 0) => [ex(y) + o, y, z], eb = (S, y0, y1, o, z0 = e0, z1 = e1) => { const q = (o) => [ef(y0, z0, o), ef(y1, z0, o), ef(y1, z1, o), ef(y0, z1, o)], bk = [[0.50, y0, z0], [0.50, y1, z0], [0.50, y1, z1], [0.50, y0, z1]]; S.loft(bk, q(o), true); };
  eb(F.unit, -0.668, -0.466, 0); C.push(sheet((a, b) => ef(lerp(-0.468, -0.665, b), lerp(e1 - 0.001, e0 + 0.001, a), 0.0008), BOX.eps));
  // its lamps, the twelve cell switches (one part: a click moves them all) and the sprung TEST lever, each a part of its own: make-cfgs.mjs lights and moves them
  const eps = (() => { const [px0, py0, px1, py1] = BOX.eps, up = unit([0.10, 1, 0]), out = unit([1, -0.10, 0]), at = (x, y, o = 0) => { const p = ef(lerp(-0.468, -0.665, (y - py0) / (py1 - py0)), lerp(e1 - 0.001, e0 + 0.001, (x - px0) / (px1 - px0))); return p.map((v, k) => v + out[k] * (o + 0.0008)); };
    const dome = (L, r, seg = 10) => { const P = [], N = [], I = []; for (const [x, y] of L) { const c = at(x, y), b = P.length / 3; for (const [q, h] of [[1, 0], [0.72, 0.62], [0, 0.95]]) for (let k = 0; k < (q ? seg : 1); k++) { const t = (2 * Math.PI * k) / seg, w = [0, 1, 2].map((i) => q * (Math.cos(t) * up[i] + (i === 2 ? Math.sin(t) : 0))); P.push(...c.map((v, i) => v + r * (w[i] + h * out[i]))); N.push(...unit(w.map((v, i) => v + h * out[i]))); }
        for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; I.push(b + k, b + j, b + seg + j, b + k, b + seg + j, b + seg + k, b + seg + k, b + seg + j, b + 2 * seg); } }
      return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 }; };
    const nubs = new Soup(); for (let k = 0; k < 12; k++) { const y = 429.5 + 10.3 * k, q = (o, i) => [[628 + i, y - 2.9 + i], [628 + i, y + 2.9 - i], [639 - i, y + 2.9 - i], [639 - i, y - 2.9 + i]].map(([x, v]) => at(x, v, o)); nubs.loft(q(0, 0), q(0.0016, 0.6), true); }
    const pad = (x0, x1, y0, y1) => new Soup().quad(at(x0, y0, 0.017), at(x0, y1, 0.017), at(x1, y1, 0.017), at(x1, y0, 0.017)).part(), pivot = at(545, 781), tip = pivot.map((v, k) => v + 0.0150 * out[k] - 0.0028 * up[k]);
    F.metal.rod(at(545, 781, -0.001), at(545, 781, 0.0022), 0.0050, 0.0046, 12);
    return { lamps: { V27: dome([[644, 590]], 0.0047), V25: dome([[644, 617]], 0.0047), V24: dome([[644, 644]], 0.0047), V20: dome([[644, 671]], 0.0047), HOT: dome([[624, 772]], 0.0047), HEAT: dome([[660, 772]], 0.0047), CELLS: dome([0, 1, 2, 3, 4, 5].flatMap((r) => [668, 697].map((x) => [x, 425 + 24 * r])), 0.0045) },
      dips: nubs.part(), slide: at(612, 480).map((v, k) => v - at(627, 480)[k]), lever: new Soup().rod(pivot, tip, 0.0015, 0.0024, 10).part(), pivot, throw: 24, padTest: pad(522, 572, 706, 808), padCells: pad(530, 652, 416, 556) }; })();
  eb(F.metal, -0.710, -0.671, 0.016, e0 - 0.003, e1 + 0.003); C.push(sheet((a, b) => ef(lerp(-0.673, -0.708, b), lerp(e1 + 0.001, e0 - 0.001, a), 0.0168), BOX.jet));
  eb(F.copper, -0.797, -0.714, -0.004); C.push(sheet((a, b) => ef(lerp(-0.716, -0.747, b), lerp(e1 - 0.001, e0 + 0.001, a), -0.0032), BOX.part)); const km = (e0 + e1) / 2;
  F.metal.rod(ef(-0.776, km, -0.004), ef(-0.776, km, 0.022), 0.017, 0.017, 24).rod(ef(-0.776, km, 0.022), ef(-0.771, km, 0.040), 0.005, 0.004, 10); for (const z of [e0 + 0.014, e1 - 0.014]) F.metal.rod(ef(-0.780, z, -0.004), ef(-0.780, z, 0.001), 0.006, 0.005, 10);
  eb(F.frame, B.y0, -0.802, -0.012, e0 - 0.006, e1 + 0.006);
  // ribbed vent hose, clamp and yellow tag between the two
  for (let k = 0; k < 26; k++) { const y = lerp(-0.850, -0.615, k / 26); F.hose.rod([0.640, y, 6.471], [0.640, y + 0.0045, 6.471], 0.0125, 0.0145, 14, false).rod([0.640, y + 0.0045, 6.471], [0.640, y + 0.009, 6.471], 0.0145, 0.0125, 14, false); }
  F.metal.rod([0.640, -0.618, 6.471], [0.640, -0.602, 6.471], 0.0155, 0.0155, 16).rod([0.640, -0.602, 6.471], [0.640, -0.565, 6.471], 0.010, 0.010, 12).rod([0.640, -0.572, 6.471], [0.610, -0.560, 6.480], 0.009, 0.009, 12); box(F.yellow, [0.640, -0.592, 6.452], [0.6535, -0.570, 6.468], 0.002);
  tube(F.cable, [[0.500, -0.85, 6.285], [0.500, -0.65, 6.290], [0.495, -0.48, 6.280], [0.500, -0.34, 6.262]], 0.008, 8);
  // breaker panel, flush in the aft wall above the cables, inboard of the flange. Each button is a part of its own: a click pulls or pushes it (make-cfgs.mjs)
  const cz = B.z0 + 0.0015, cu = (a) => lerp(0.545, 0.632, a), cv = (b) => lerp(-0.368, -0.452, b), breakers = [];
  C.push(sheet((a, b) => [cu(a), cv(b), cz], BOX.cbs));
  for (const [r, b] of [0.33, 0.82].entries()) for (const [c, a] of [0.195, 0.5, 0.805].entries()) { const x = cu(a), y = cv(b), k = r * 3 + c; F.copper.rod([x, y, cz], [x, y, cz + 0.0035], 0.0074, 0.0074, 6);
    breakers.push({ body: new Soup().rod([x, y, cz - 0.004], [x, y, cz + 0.011], 0.0040, 0.0040, 12, false).rod([x, y, cz + 0.011], [x, y, cz + 0.021], 0.0054, 0.0054, 14).part(), face: sheet((u, v) => [x + (u - 0.5) * 0.0066, y - (v - 0.5) * 0.0066, cz + 0.0212], [80 * k + 8, 908, 80 * k + 72, 972]),
      pad: new Soup().quad([x - 0.012, y - 0.016, cz + 0.030], [x + 0.012, y - 0.016, cz + 0.030], [x + 0.012, y + 0.016, cz + 0.030], [x - 0.012, y + 0.016, cz + 0.030]).part() }); }
  for (let i = 0; i < 9; i++) for (const y of [-0.45, -0.75]) F.wallRivet.rod([lerp(0.47, 0.60, i / 8), y - (i % 2) * 0.03, B.z1], [lerp(0.47, 0.60, i / 8), y - (i % 2) * 0.03, B.z1 - 0.003], 0.0045, 0.003, 8);

  facing([0.60, -0.52, 6.60])(F.wall); facing([1.40, -0.55, 6.60])(F.trim);

  // ---- printed on the skin: `w` along the hull, forward on the left
  const mark = (name, zc, yc, w, h, n = 8) => { const q = sheet((a, b) => on(yc + (0.5 - b) * h, zc + (0.5 - a) * w, 0.003), BOX[name], n, n); for (let i = 0; i < q.P.length; i += 3) q.N.set(nrm(q.P[i + 1], q.P[i + 2]), i); return q; };
  const marks = joinUv([mark('grille', 6.53, 0.105, 0.17, 0.17), mark('screen', 6.17, 0.045, 0.185, 0.185), mark('E', 6.17, -0.150, 0.077, 0.103), mark('phone', 6.17, -0.325, 0.205, 0.205), mark('text', 5.905, -0.325, 0.255, 0.022, 12), mark('sine', 7.08, -0.42, 0.105, 0.078)]);
  const parts = (K) => Object.fromEntries(Object.keys(K).map((k) => [k, K[k].part()]));
  return { hinge: [h1, h0], door: { skin: door, ...parts(D) }, fixed: parts(F), plates: joinUv(C), marks, eps, breakers };
}
