// Fueling panel under the right wing, next to the nacelle, behind a hatch hinged at its inboard end.
// Seen from below: image right = inboard (+x), image up = forward (+z). Printed parts: tools/make-ext-sheet.py. glTF metres; place and sizes.
import { Soup } from './details.mjs';
import { kit, tube } from './bay-kit.mjs';
import { print, joinUv } from './cowl.mjs';

export const FUEL = { x0: -5.03, x1: -4.62, z0: -0.33, z1: -0.09, r: 0.035, gap: 0.002, depth: 0.085, deg: 98 };
const lerp = (a, b, t) => a + (b - a) * t;
/** Next to it, the larger cover of the pressure adapter. */
export const ADAPTER = { x0: -5.50, x1: -5.18, z0: -0.33, z1: -0.09, r: 0.035, gap: 0.0016, depth: 0.080, deg: 98 };
const outline = (s, H = FUEL) => {
  const { x0, x1, z0, z1 } = H, r = H.r - s, L = [];
  for (const [cx, cz, a0] of [[x1 - H.r, z1 - H.r, 0], [x0 + H.r, z1 - H.r, 90], [x0 + H.r, z0 + H.r, 180], [x1 - H.r, z0 + H.r, 270]])
    for (let k = 0; k <= 6; k++) { const a = ((a0 + 15 * k) * Math.PI) / 180; L.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
  return L;
};
const fine = (s, H = FUEL) => { const L = outline(s, H); return L.flatMap(([x, z], k) => { const [X, Z] = L[(k + 1) % L.length], n = Math.max(1, Math.round(Math.hypot(X - x, Z - z) / 0.03)); return Array.from({ length: n }, (_, i) => [lerp(x, X, i / n), lerp(z, Z, i / n)]); }); };
/** Planes (clipPart) inside the outline shrunk by s, lower skin only. */
export const planes = (s, H = FUEL) => { const L = outline(s, H); return [[0, -1, 0, 0.42], ...L.map(([x, z], k) => { const [X, Z] = L[(k + 1) % L.length], l = Math.hypot(X - x, Z - z); if (l < 1e-6) return null; const n = [-(Z - z) / l, 0, (X - x) / l]; return [...n, n[0] * x + n[2] * z]; }).filter(Boolean)]; };

/** `Y(x, z)`: height of the lower skin. */
export function fuelPanel(Y) {
  const H = FUEL, F = kit(), D = kit(), top = Y((H.x0 + H.x1) / 2, H.z1) + H.depth;
  const P = (a, b, d = 0) => [lerp(H.x0, H.x1, a), top - d, lerp(H.z1, H.z0, b)];   // a 0..1 left to right, b 0..1 top to bottom of the image
  // box: walls from a rolled lip at the skin up to the ceiling
  const on = (Q, h) => Q.map(([x, z]) => [x, Y(x, z) - h, z]), up = (Q) => Q.map(([x, z]) => [x, top, z]), I = fine(0.005);
  F.wall.loft(on(I, -0.003), up(I), true); F.lip.loft(on(fine(-0.0015), 0.0008), on(fine(0.001), 0.0008), false).loft(on(fine(0.001), 0.0008), on(I, -0.014), false);   // shut, only a thin joint shows
  // panel plate with its printed face; the aft third of the ceiling slopes down to the lip and carries the lamp
  const prints = [print((a, b) => P(lerp(0.09, 0.95, a), lerp(0.02, 0.60, b), 0.0040), [440, 730, 1020, 954], 1, 1)];
  F.plate.loft([P(0.08, 0.015), P(0.96, 0.015), P(0.96, 0.61), P(0.08, 0.61)], [P(0.085, 0.02, 0.0036), P(0.955, 0.02, 0.0036), P(0.955, 0.605, 0.0036), P(0.085, 0.605, 0.0036)], true);
  F.plate.quad(P(0.03, 0.62, 0.002), P(0.97, 0.62, 0.002), P(0.97, 0.97, 0.050), P(0.03, 0.97, 0.050));
  const sl = (a, b, d) => P(a, b, 0.002 + (0.048 * (b - 0.62)) / 0.35 + d), sq = (a0, b0, a1, b1, d) => [sl(a0, b0, d), sl(a1, b0, d), sl(a1, b1, d), sl(a0, b1, d)];
  F.black.loft(sq(0.20, 0.72, 0.42, 0.84, 0), sq(0.20, 0.72, 0.42, 0.84, 0.003), true); F.blue.loft(sq(0.32, 0.74, 0.41, 0.82, 0.003), sq(0.325, 0.75, 0.405, 0.81, 0.007), true);
  // moving parts (tools/fuel-logic.mjs drives them) and the fixed ones that are clicked: { name, look, part, at, axis, keys, deg }
  const parts = [], one = (draw) => { const S = new Soup(); draw(S); return S.part(); }, still = (name, look, draw) => parts.push({ name, look, part: one(draw) });
  const turns = (name, looks, at, axis, keys, deg) => parts.push({ name, at, axis, keys, deg, draws: Object.entries(looks).map(([look, draw]) => [look, one(draw)]) });
  // two indicators: square dark bezel (the dial is in the print), needle and red bug; 0..3,000 lb = -165..165 degrees clockwise, seen from below with the title upright (aft up)
  const SWEEP = Array.from({ length: 21 }, (_, k) => k * 5), swing = SWEEP.map((k) => -165 + 3.3 * k);
  for (const [a, sd] of [[0.265, 'R'], [0.785, 'L']]) {
    const c = P(a, 0.155, 0.0056), at = (r, w, d) => [c[0] + w, c[1] - d, c[2] - r];   // r towards the top of the dial
    turns(`FUEL_NEEDLE_${sd}`, { white: (S) => S.loft([at(-0.004, -0.0013, 0), at(-0.004, 0.0013, 0), at(0.0195, 0.0004, 0), at(0.0195, -0.0004, 0)].reverse(), [at(-0.004, -0.0013, 0.0008), at(-0.004, 0.0013, 0.0008), at(0.0195, 0.0004, 0.0008), at(0.0195, -0.0004, 0.0008)].reverse(), true),
      black: (S) => S.rod(at(0, 0, 0), at(0, 0, 0.002), 0.0032, 0.0028, 14) }, c, [0, 1, 0], SWEEP, swing);
    turns(`FUEL_BUGN_${sd}`, { red: (S) => S.loft([at(0.0188, 0, -0.0008), at(0.0232, -0.0026, -0.0008), at(0.0232, 0.0026, -0.0008)], [at(0.0188, 0, -0.0002), at(0.0232, -0.0026, -0.0002), at(0.0232, 0.0026, -0.0002)], true) }, c, [0, 1, 0], SWEEP, swing);
    const s = 0.064, t = (s * (H.x1 - H.x0)) / (H.z1 - H.z0), q = (k, d) => [P(a - s * k, 0.155 - t * k, d), P(a + s * k, 0.155 - t * k, d), P(a + s * k, 0.155 + t * k, d), P(a - s * k, 0.155 + t * k, d)];
    still(`FUEL_DIAL_${sd}`, 'bezel', (S) => S.loft(q(1, 0.0035), q(1, 0.011), false).loft(q(1, 0.011), q(0.95, 0.011), false).loft(q(0.95, 0.011), q(0.92, 0.0045), false));
  }
  const box = (name, a, b, w) => still(name, 'lamp', (S) => { const q = (k, d) => [P(a - (w / 2) * k, b - 0.0195 * k, d), P(a + (w / 2) * k, b - 0.0195 * k, d), P(a + (w / 2) * k, b + 0.0195 * k, d), P(a - (w / 2) * k, b + 0.0195 * k, d)]; S.loft(q(1, 0.004), q(1, 0.0095), false).loft(q(1, 0.0095), q(0.95, 0.0105), true); });
  // five guarded switches: DEFUEL at the ends with the guard shut, the others open with the toggle showing. CLOSED / OFF is forward, OPEN / AUTO aft
  for (const [a, b, shut, id] of [[0.135, 0.37, 1, 'DEF_R'], [0.335, 0.41, 0, 'SOV_R'], [0.50, 0.41, 0, 'MASTER'], [0.665, 0.41, 0, 'SOV_L'], [0.865, 0.37, 1, 'DEF_L']]) {
    const w = 0.020, q = (b0, b1, d0, d1, k = 1) => [P(a - w * k, b0, d0), P(a + w * k, b0, d0), P(a + w * k, b1, d1), P(a - w * k, b1, d1)];
    still(`FUEL_BASE_${id}`, 'black', (S) => S.loft(q(b - 0.09, b + 0.10, 0.003, 0.003, 1.12), q(b - 0.09, b + 0.10, 0.006, 0.006, 1.12), true));
    F.metal.rod(P(a, b, 0.005), P(a, b, 0.010), 0.0065, 0.006, 6);
    turns(`FUEL_${id}`, { metal: (S) => S.rod(P(a, b, 0.008), P(a, b, shut ? 0.021 : 0.027), 0.0024, 0.0034, 12) }, P(a, b, 0.008), [1, 0, 0], [0, 50, 100], [-20, 0, 20]);
    if (shut) { turns(`FUEL_GRD_${id.slice(4)}`, { red: (S) => S.loft(q(b - 0.09, b + 0.08, 0.0065, 0.0065), q(b - 0.075, b + 0.06, 0.026, 0.024, 0.8), true).quad(...q(b - 0.09, b + 0.08, 0.0065, 0.0065).reverse()) }, P(a, b + 0.085, 0.0065), [1, 0, 0], [0, 50, 100], [0, 50, 100]); continue; }
    F.red.loft(q(b + 0.050, b + 0.082, 0.004, 0.004), q(b + 0.062, b + 0.100, 0.034, 0.034, 0.8), true);   // stands almost upright, clear of the lights
  }
  F.metal.rod(P(0.47, 0.030, 0.0036), P(0.47, 0.030, 0.0065), 0.0075, 0.007, 20); still('FUEL_TEST', 'red', (S) => S.rod(P(0.47, 0.030, 0.006), P(0.47, 0.030, 0.0095), 0.0055, 0.005, 20));   // test button
  // lights over the switches: VENT VALVE (amber) above REFUEL SHUTOFF (green) in two stacked boxes, DEFUEL SHUTOFF (green) in single ones; dark until lit
  for (const [a, sd] of [[0.335, 'R'], [0.665, 'L']]) for (const [b, id] of [[0.534, 'REF'], [0.577, 'VENT']]) box(`FUEL_LAMP_${id}_${sd}`, a, b, 0.052);
  for (const [a, sd] of [[0.135, 'R'], [0.865, 'L']]) box(`FUEL_LAMP_DEF_${sd}`, a, 0.500, 0.044);
  // SET knobs of the bugs, at a corner of each indicator
  for (const a of [0.265, 0.785]) { const c = [a - 0.058, 0.062]; F.black.rod(P(...c, 0.0045), P(...c, 0.0165), 0.0068, 0.0062, 18); F.metal.rod(P(...c, 0.0165), P(...c, 0.0168), 0.0008, 0.0008, 6); }
  for (const [a, b] of [[0.10, 0.06], [0.42, 0.04], [0.58, 0.04], [0.94, 0.06], [0.10, 0.56], [0.94, 0.56], [0.42, 0.57], [0.62, 0.57]]) F.metal.rod(P(a, b, 0.0036), P(a, b, 0.0056), 0.0042, 0.0034, 10);
  for (const b of [0.10, 0.52]) { const q = (d) => [P(0.012, b - 0.07, d), P(0.062, b - 0.07, d), P(0.062, b + 0.07, d), P(0.012, b + 0.07, d)]; F.metal.loft(q(0.045), q(0.049), true); }   // catches of the two latches

  // door: its edges, inner sheet, yellow outboard strip, two latches, hinge arms and the two black placards
  const R = fine(H.gap), T = 0.010, d = (x, z, h) => [x, Y(x, z) + h, z], cx = (H.x0 + H.x1) / 2, cz = (H.z0 + H.z1) / 2, sc = (k, h) => R.map(([x, z]) => d(lerp(cx, x, k), lerp(cz, z, k), h));
  D.edge.loft(sc(1, 0), sc(1, T), false); D.inner.loft(sc(1, T), sc(0.93, T), false).loft(sc(0.93, T), sc(0.90, T - 0.004), false).loft(sc(0.90, T - 0.004), sc(0.02, T - 0.004), true);
  const u = (a, b, h) => d(lerp(H.x0, H.x1, a), lerp(H.z1, H.z0, b), T + h), slab = (S, a0, b0, a1, b1, h0, h1) => S.loft([u(a0, b0, h0), u(a1, b0, h0), u(a1, b1, h0), u(a0, b1, h0)], [u(a0, b0, h1), u(a1, b0, h1), u(a1, b1, h1), u(a0, b1, h1)], true);
  slab(D.yellow, 0.10, 0.012, 0.62, 0.060, 0, 0.0015);
  // outside: yellow strip, two slotted latches, FUELING PANEL ACCESS DOOR
  slab(D.yellow, 0.42, 0.02, 0.94, 0.12, -0.0103, -0.0111); for (const b of [0.27, 0.73]) { D.metal.rod(u(0.07, b, -0.009), u(0.07, b, -0.0112), 0.0125, 0.0122, 24); slab(D.black, 0.051, b - 0.006, 0.089, b + 0.006, -0.0112, -0.0115); }
  for (const b of [0.18, 0.82]) D.metal.rod(u(0.06, b, -0.004), u(0.06, b, 0.010), 0.013, 0.012, 20).rod(u(0.06, b, 0.010), u(0.06, b, 0.013), 0.006, 0.005, 6);
  slab(D.inner, 0.80, 0.10, 0.93, 0.90, -0.004, 0.002); for (const b of [0.2, 0.5, 0.8]) D.metal.rod(u(0.865, b, 0.002), u(0.865, b, 0.004), 0.004, 0.003, 8);
  for (const b of [0.16, 0.84]) tube(D.metal, [u(0.88, b, 0.002), u(0.94, b, 0.022), u(0.985, b, 0.022), u(0.998, b, 0.004)], 0.0055, 10);
  const placard = (a0, b0, a1, b1, bx) => print((a, b) => u(lerp(a1, a0, b), lerp(b1, b0, a), -0.0025), bx, 1, 1);   // read with the hatch hanging open: up = the hinge
  const doorPrints = joinUv([placard(0.36, 0.14, 0.76, 0.88, [680, 0, 1020, 184]), placard(0.17, 0.36, 0.30, 0.66, [540, 140, 680, 200]), print((a, b) => u(lerp(0.34, 0.74, a), lerp(0.42, 0.60, b), -0.0116), [560, 548, 760, 600], 8, 4)]);
  // stencils on the skin outboard of it: ground point, and the cover of the pressure adapter
  const skin = (x, z, w, h, bx, n = 8) => print((a, b) => { const X = x + (a - 0.5) * w, Z = z + (0.5 - b) * h; return [X, Y(X, Z) - 0.0016, Z]; }, bx, n, n);
  const marks = joinUv([skin(-5.115, -0.15, 0.10, 0.093, [700, 196, 820, 308])]), coverPrint = skin(-5.335, -0.215, 0.20, 0.150, [830, 196, 1022, 340]);
  { const c = [-5.115, -0.095]; F.metal.rod([c[0], Y(...c) + 0.002, c[1]], [c[0], Y(...c) - 0.004, c[1]], 0.007, 0.006, 12); }
  const all = (K) => Object.fromEntries(Object.keys(K).map((k) => [k, K[k].part()]));
  return { hinge: [[H.x1, Y(H.x1, H.z1) - 0.001, H.z1], [H.x1, Y(H.x1, H.z0) - 0.001, H.z0]], fixed: all(F), parts, prints: joinUv(prints), door: all(D), doorPrints, marks, adapter: adapterBay(Y, coverPrint) };
}

/** The adapter's own recess: octagonal flange with its red bayonet cap on a chain, and the cover with the yellow strip, two slotted latches and one broad hinge plate. */
function adapterBay(Y, coverPrint) {
  const H = ADAPTER, F = kit(), D = kit(), cx = (H.x0 + H.x1) / 2, top = Y(cx, H.z1) + H.depth, I = fine(0.005, H), O = (s, h) => fine(s, H).map(([x, z]) => [x, Y(x, z) - h, z]);
  F.wall.loft(I.map(([x, z]) => [x, Y(x, z) + 0.003, z]), I.map(([x, z]) => [x, top, z]), true); F.lip.loft(O(-0.0015, 0.0008), O(0.001, 0.0008), false).loft(O(0.001, 0.0008), O(0.005, -0.014), false);
  const c = [H.x0 + 0.135, H.z0 + 0.128], at = (r, a, d) => [c[0] + r * Math.cos(a), top - d, c[1] + r * Math.sin(a)], ring = (r, d, n, a0 = 0) => Array.from({ length: n }, (_, k) => at(r, a0 + (2 * Math.PI * k) / n, d));
  F.black.loft(ring(0.088, 0.0005, 8, 0.39), ring(0.088, 0.008, 8, 0.39), true); for (let k = 0; k < 8; k++) { const a = 0.39 + (Math.PI * k) / 4; F.metal.rod(at(0.077, a, 0.008), at(0.077, a, 0.0125), 0.0055, 0.0050, 8); }
  F.black.rod(at(0, 0, 0.008), at(0, 0, 0.024), 0.066, 0.063, 40).rod(at(0, 0, 0.024), at(0, 0, 0.030), 0.056, 0.055, 40);
  F.red.rod(at(0, 0, 0.030), at(0, 0, 0.044), 0.054, 0.052, 40); for (const a of [0.4, 2.5, 4.6]) F.red.rod(at(0.054, a, 0.030), at(0.054, a, 0.038), 0.011, 0.010, 12); F.black.rod(at(0, 0, 0.044), at(0, 0, 0.0445), 0.036, 0.036, 32);
  { const w = 0.0055, bar = (u0, u1, v, h0, h1) => { const q = (h) => [[c[0] + u0, top - h, c[1] + v - w], [c[0] + u1, top - h, c[1] + v - w], [c[0] + u1, top - h, c[1] + v + w], [c[0] + u0, top - h, c[1] + v + w]]; F.red.loft(q(h0), q(h1), true); }; bar(-0.036, 0.036, -0.012, 0.044, 0.054); bar(-0.036, 0.036, 0.012, 0.044, 0.054); }   // two grips
  const A = at(0.072, 1.9, 0.014), B = [c[0] + 0.095, top - 0.004, c[1] - 0.085]; for (let k = 0; k < 15; k++) { const f = (u) => [lerp(A[0], B[0], u), lerp(A[1], B[1], u) - 0.150 * u * (1 - u) - 0.004, lerp(A[2], B[2], u)], p = f(k / 15), q = f((k + 0.9) / 15), o = k % 2 ? [0, 0.0024, 0] : [0.0017, 0, 0.0017]; for (const s of [1, -1]) F.brass.rod(p.map((v, j) => v + s * o[j]), q.map((v, j) => v + s * o[j]), 0.0009, 0.0009, 5); }
  for (const z of [H.z0 + 0.035, H.z1 - 0.035]) { const q = (d) => [[H.x0 + 0.006, top - d, z - 0.022], [H.x0 + 0.040, top - d, z - 0.022], [H.x0 + 0.040, top - d, z + 0.022], [H.x0 + 0.006, top - d, z + 0.022]]; F.metal.loft(q(H.depth - 0.036), q(H.depth - 0.033), true); }
  // cover
  const R = fine(H.gap, H), T = 0.010, cz = (H.z0 + H.z1) / 2, sc = (k, h) => R.map(([x, z]) => { const X = lerp(cx, x, k), Z = lerp(cz, z, k); return [X, Y(X, Z) + h, Z]; });
  D.edge.loft(sc(1, 0), sc(1, T), false); D.inner.loft(sc(1, T), sc(0.93, T), false).loft(sc(0.93, T), sc(0.90, T - 0.004), false).loft(sc(0.90, T - 0.004), sc(0.02, T - 0.004), true);
  const u = (a, b, h) => { const x = lerp(H.x0, H.x1, a), z = lerp(H.z1, H.z0, b); return [x, Y(x, z) + h, z]; }, slab = (S, a0, b0, a1, b1, h0, h1) => S.loft([u(a0, b0, h0), u(a1, b0, h0), u(a1, b1, h0), u(a0, b1, h0)], [u(a0, b0, h1), u(a1, b0, h1), u(a1, b1, h1), u(a0, b1, h1)], true);
  slab(D.yellow, 0.16, 0.02, 0.90, 0.13, -0.0003, -0.0011); slab(D.inner, 0.74, 0.22, 0.95, 0.78, T - 0.004, T + 0.002); for (const b of [0.3, 0.5, 0.7]) D.metal.rod(u(0.80, b, T + 0.002), u(0.80, b, T + 0.004), 0.004, 0.003, 8);
  for (const b of [0.27, 0.73]) { D.metal.rod(u(0.09, b, 0.001), u(0.09, b, -0.0012), 0.0125, 0.0122, 24).rod(u(0.09, b, T - 0.004), u(0.09, b, T + 0.008), 0.009, 0.006, 14); slab(D.black, 0.066, b - 0.006, 0.114, b + 0.006, -0.0012, -0.0015); }
  const plate = print((a, b) => u(lerp(0.66, 0.40, b), lerp(0.76, 0.24, a), T - 0.0065 + 0.004), [540, 140, 680, 200], 1, 1), all = (K) => Object.fromEntries(Object.keys(K).map((k) => [k, K[k].part()]));
  return { hinge: [[H.x1, Y(H.x1, H.z1) - 0.001, H.z1], [H.x1, Y(H.x1, H.z0) - 0.001, H.z0]], fixed: all(F), door: all(D), prints: joinUv([coverPrint, plate]) };
}
