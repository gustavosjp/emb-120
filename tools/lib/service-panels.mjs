// Starboard service panels between the wing and the nose gear, from the walkaround of the real aircraft:
// oxygen service panel behind a round door (it opens), green discharge disc over it, toilet service door (shut) and the NO STEP plate at the wing root, which only this side has.
// Where they stand along the fuselage is read off the video, not off a drawing [EST]. glTF metres: x left, y up, z forward.
import { Soup, clipPart, skinAt } from './details.mjs';
import { kit, sheet, joinUv, tube } from './bay-kit.mjs';

const sub = (a, b) => a.map((v, k) => v - b[k]), dot = (a, b) => a.reduce((t, v, k) => t + v * b[k], 0), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
export const OXY = { z: 4.02, y: -0.28, r: 0.096, deg: 165 }, TOILET = { z: 2.95, y: -0.56 }, STEP = { z: 0.86, y: -0.72 };   // on the fairing, between the boot and the joint
const circle = (r, n = 36, cut = -9) => Array.from({ length: n }, (_, k) => { const t = (2 * Math.PI * k) / n; return [r * Math.cos(t), Math.max(cut, r * Math.sin(t))]; });

/** Returns { hull with the opening, oxy: { skin, pivot, axis, door, bay, face, needle, card }, fixed: { look: part }, prints }. The print boxes are in tools/make-ext-sheet.py, sections 15 to 19. */
export function servicePanels(hull, root = []) {
  const skin = skinAt([hull], 0, [[-0.95, 0.35], [1.4, 4.5]]), X = (y, z) => skin(-1, y, z);
  /** Chart on the skin round (z0, y0): u forward, v up, o outwards. */
  const chart = (z0, y0) => (u, v, o = 0) => { const y = y0 + v, z = z0 + u, e = 0.012, n = unit([-1, (X(y + e, z) - X(y - e, z)) / (2 * e), (X(y, z + e) - X(y, z - e)) / (2 * e)]); return [X(y, z), y, z].map((c, k) => c + n[k] * o); };
  const F = kit(), prints = [], both = (S, a, b, c, d) => S.quad(a, b, c, d).quad(a, d, c, b), band = (S, at, A, B, oa, ob = oa) => A.forEach((p, k) => { const l = (k + 1) % A.length; both(S, at(...p, oa), at(...A[l], oa), at(...B[l], ob), at(...B[k], ob)); });
  const grown = (L, d) => L.map((p, k) => { const a = L[(k + L.length - 1) % L.length], b = L[(k + 1) % L.length], t = unit([b[0] - a[0], b[1] - a[1]]); return [p[0] + t[1] * d, p[1] - t[0] * d]; });   // outlines run counter-clockwise
  // seen from outside the nose is on the right: across the image runs forward
  const stencil = (at, u, v, w, h, box, nx = 6) => prints.push(sheet((a, b) => at(u + w * (a - 0.5), v + h * (0.5 - b), 0.0014), box, nx, 1));

  // --- oxygen ---
  const at = chart(OXY.z, OXY.y), H = -0.080, L = circle(OXY.r, 40, H), c = at(0, 0), m = unit(sub(at(0, 0, 0.1), c)), planes = (Q) => [...Q.map((p, k) => { const q = Q[(k + 1) % Q.length]; if (Math.hypot(...sub(q, p)) < 1e-6) return null; let w = unit(cross(sub(q, p), m)); if (dot(sub(c, p), w) < 0) w = w.map((v) => -v); return [...w, dot(p, w)]; }).filter(Boolean), [...m, dot(c, m) - 0.12]];
  const cut = clipPart(hull, planes(L.map((p) => at(...p)))), door = clipPart(cut.hit, planes(circle(OXY.r - 0.0016, 40, H + 0.0016).map((p) => at(...p)))).hit;
  const flat = (u, v, d) => { const p = at(u, v), q = dot(sub(p, c), m); return p.map((w, k) => w - m[k] * (q + d)); }, B = kit(), DEEP = 0.060, FACE = 0.046;   // d metres behind the plane of the panel
  L.forEach((p, k) => { const q = L[(k + 1) % L.length]; both(B.lining, at(...p), at(...q), flat(...q, DEEP), flat(...p, DEEP)); both(B.dark, flat(...p, DEEP), flat(...q, DEEP), flat(0, 0, DEEP), flat(0, 0, DEEP)); });
  band(B.seal, at, L, grown(L, 0.004), 0.0008); for (let k = 0; k < 9; k++) { const t = (Math.PI * (k - 0.5)) / 8, p = (d, r) => { const q = flat(r * Math.cos(t), r * Math.sin(t), d); return q; }; B.lining.rod(p(0.022, OXY.r), p(0.022, OXY.r - 0.0025), 0.0035, 0.0028, 8); }
  { // white plate with four ears, the gauge to the left, the filler with its chained cap to the right
    const P = [[-0.080, -0.040], [-0.066, -0.062], [-0.046, -0.058], [-0.040, -0.043], [0.034, -0.043], [0.040, -0.054], [0.062, -0.058], [0.079, -0.030], [0.082, 0.010], [0.072, 0.040], [0.056, 0.064], [0.038, 0.060], [0.030, 0.043], [-0.038, 0.036], [-0.046, 0.052], [-0.064, 0.050], [-0.080, 0.026]];
    B.white.loft(P.map((p) => flat(...p, FACE + 0.003)), P.map((p) => flat(...p, FACE)), true).loft(P.map((p) => flat(...p, FACE)).reverse(), P.map((p) => flat(...p, FACE + 0.003)).reverse(), true);
    for (const [u, v] of [[-0.056, -0.052], [0.056, -0.047], [0.050, 0.052], [-0.055, 0.042], [0.022, 0.026], [0.014, -0.012], [0.046, -0.010]]) B.metal.rod(flat(u, v, FACE), flat(u, v, FACE - 0.003), 0.0055, 0.0045, 10);
    B.dark.rod(flat(-0.036, -0.004, FACE), flat(-0.036, -0.004, FACE - 0.014), 0.033, 0.032, 32); B.brass.rod(flat(0.028, 0.004, FACE), flat(0.028, 0.004, FACE - 0.013), 0.0140, 0.0125, 20).rod(flat(0.028, 0.004, FACE - 0.013), flat(0.028, 0.004, FACE - 0.021), 0.0055, 0.0045, 12);
    const chain = [flat(0.028, 0.004, FACE - 0.019), flat(0.036, -0.018, FACE - 0.012), flat(0.036, -0.050, FACE - 0.010), flat(0.044, -0.062, FACE - 0.010), flat(0.050, -0.040, FACE - 0.008), flat(0.046, -0.010, FACE - 0.004)]; tube(B.brass, chain, 0.0019, 6);
  }
  const dial = [-0.036, -0.004], D0 = FACE - 0.0146, face = sheet((a, b) => flat(dial[0] + 0.058 * (a - 0.5), dial[1] + 0.058 * (0.5 - b), D0), [820, 340, 948, 468]), nd = (u, v, d) => flat(dial[0] + u, dial[1] + v, D0 - 0.0008 - d), needle = new Soup();   // the needle is drawn at 0 psi, pointing left; it turns clockwise about m
  needle.quad(nd(0.006, -0.0010, 0), nd(0.006, 0.0010, 0), nd(-0.022, 0.0004, 0), nd(-0.022, -0.0004, 0)).quad(nd(0.006, -0.0010, 0), nd(-0.022, -0.0004, 0), nd(-0.022, 0.0004, 0), nd(0.006, 0.0010, 0)).rod(nd(0, 0, -0.0004), nd(0, 0, 0.0010), 0.0030, 0.0026, 12);
  // door: painted outside, orange inside with the pressure card, latch and hinge
  const K = kit(), inn = circle(OXY.r - 0.0016, 40, H + 0.0016), mid = at(0, 0, -0.0045); inn.forEach((p, k) => { const q = inn[(k + 1) % inn.length]; both(K.orange, at(...p, -0.0002), at(...q, -0.0002), at(...q, -0.0045), at(...p, -0.0045)); both(K.orange, at(...p, -0.0045), at(...q, -0.0045), mid, mid); });
  const slab = (S, u0, v0, u1, v1, a, b) => { const q = (d) => [at(u0, v0, d), at(u1, v0, d), at(u1, v1, d), at(u0, v1, d)]; S.loft(q(a), q(b), true).loft(q(a).reverse(), q(b).reverse(), true); };
  slab(K.metal, -0.045, -0.055, 0.040, 0.030, -0.0045, -0.0075); slab(K.steel, -0.012, 0.045, 0.014, 0.066, -0.0045, -0.018); slab(K.steel, 0.045, 0.020, 0.062, 0.050, -0.0045, -0.012);
  slab(K.steel, -0.0075, 0.036, 0.0035, 0.066, 0.0003, 0.0016); slab(K.steel, -0.0095, 0.018, 0.0055, 0.038, 0.0003, 0.0020); band(K.dark, at, [[-0.0085, 0.017], [0.0065, 0.017], [0.0065, 0.067], [-0.0085, 0.067]], [[-0.0100, 0.0155], [0.0080, 0.0155], [0.0080, 0.0685], [-0.0100, 0.0685]], 0.0005);
  for (const [u, v] of [[-0.016, 0.058], [0.012, 0.060], [-0.016, 0.030], [0.014, 0.032], [0.028, 0.052], [0.030, 0.036]]) K.steel.rod(at(u, v, 0), at(u, v, 0.0012), 0.0032, 0.0028, 8);
  const card = sheet((a, b) => at(0.040 - 0.085 * a, -0.055 + 0.085 * b, -0.0078), [820, 476, 948, 604]);   // it reads with the door hanging open: right way up is towards the hinge once turned over
  for (let k = 0; k < 6; k++) { const u = -0.046 + k * 0.0155; F.metal.rod(at(u, H - 0.001, 0.0012), at(u + 0.0145, H - 0.001, 0.0012), 0.0026, 0.0026, 8); }
  band(F.dark, at, grown(L, 0), grown(L, 0.0012), 0.0004);
  { const ind = chart(OXY.z, OXY.y + 0.285); F.metal.rod(ind(0, 0, -0.002), ind(0, 0, 0.0014), 0.0165, 0.0160, 24); F.green.rod(ind(0, 0, 0), ind(0, 0, 0.0020), 0.0115, 0.0110, 24); stencil(ind, 0, 0.041, 0.140, 0.038, [580, 958, 800, 1018]); }
  stencil(at, 0.030, -0.146, 0.215, 0.078, [340, 336, 555, 414], 8); stencil(at, 0.045, -0.248, 0.200, 0.078, [340, 436, 555, 520], 8);

  // --- toilet: round aft, cut straight at the hinge, two latches ---
  const to = chart(TOILET.z, TOILET.y), T = circle(0.200, 56).map(([u, v]) => [Math.min(0.165, u), v * 0.98]); band(F.dark, to, T, grown(T, 0.0022), 0.0006);
  for (let k = 0; k < 8; k++) F.steel.rod(to(0.169, -0.100 + k * 0.0245, 0.001), to(0.169, -0.100 + k * 0.0245 + 0.0232, 0.001), 0.0046, 0.0046, 8);
  for (const [u, v, a] of [[-0.128, 0.052, -0.85], [-0.078, -0.128, 1.05]]) { const p = (x, y, d) => to(u + x * Math.cos(a) - y * Math.sin(a), v + x * Math.sin(a) + y * Math.cos(a), d), q = (x0, x1, w, d) => [p(x0, -w, d), p(x1, -w, d), p(x1, w, d), p(x0, w, d)], sl = (x0, x1, w, d) => { F.steel.loft(q(x0, x1, w, 0.0003), q(x0, x1, w, d), true).loft(q(x0, x1, w, 0.0003).reverse(), q(x0, x1, w, d).reverse(), true); }; sl(-0.034, 0.010, 0.0065, 0.0012); sl(0.008, 0.034, 0.0095, 0.0018); both(F.dark, ...q(-0.037, 0.0365, 0.0112, 0.0002)); }
  for (const [u, v] of [[0.140, 0.075], [0.146, 0.035], [0.150, -0.004], [0.152, -0.045], [0.153, -0.085]]) F.white.rod(to(u, v, 0), to(u, v, 0.0008), 0.0035, 0.0030, 8);
  stencil(to, 0.000, -0.022, 0.140, 0.017, [540, 204, 700, 224], 4); stencil(to, -0.196, -0.172, 0.070, 0.015, [540, 228, 640, 248], 3); { const v = [-0.146, -0.172]; F.metal.rod(to(...v, 0), to(...v, 0.0012), 0.0105, 0.0100, 18); F.dark.rod(to(...v, 0), to(...v, 0.0018), 0.0080, 0.0078, 18); }

  // --- NO STEP plate, bolted to the fairing by its flange ---
  { const X = skinAt([hull, ...root], 0, [[-1.0, -0.4], [0.6, 1.5]]), Xs = (y, z) => { for (let d = 0; d <= 0.06; d += 0.01) for (const e of [d, -d]) { try { return X(-1, y + e, z); } catch { } } throw new Error('no step: no skin'); }, st = (u, v, o = 0) => { const y = STEP.y + v, z = STEP.z + u, e = 0.02, n = unit([-1, (Xs(y + e, z) - Xs(y - e, z)) / (2 * e), (Xs(y, z + e) - Xs(y, z - e)) / (2 * e)]); return [Xs(y, z), y, z].map((c, k) => c + n[k] * o); }, A = st(0, 0, 0), D = st(0.31, -0.012, 0), out = (p, d) => [p[0] - d, p[1] - 0.004, p[2]], Bp = out(sub(A, [0, 0, 0.055]), 0.105), C = out(st(0.12, -0.005, 0), 0.115), Q = [A, Bp, C, D], up = Q.map((p) => [p[0], p[1] + 0.004, p[2]]);
    F.plate.loft(Q, up, true).loft([...Q].reverse(), [...up].reverse(), true); const f = (u, v, o) => st(u, -0.012 * (u / 0.31) + v, o); for (let k = 0; k < 6; k++) { const a = (0.31 * k) / 6, b = (0.31 * (k + 1)) / 6, h = (u) => 0.030 * Math.min(1, u / 0.03 + 0.2, (0.31 - u) / 0.06 + 0.1); both(F.plate, f(a, 0, 0.0025), f(b, 0, 0.0025), f(b, h(b), 0.0025), f(a, h(a), 0.0025)); } for (const u of [0.05, 0.24]) F.metal.rod(f(u, 0.015, 0.002), f(u, 0.015, 0.0045), 0.004, 0.0035, 8);
    const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), lift = (p) => [p[0], p[1] + 0.0072, p[2]]; prints.push(sheet((a, b) => lift(mix(mix(A, D, 0.10 + 0.42 * a), mix(Bp, C, 0.10 + 0.80 * a), 0.90 - 0.78 * b)), [400, 200, 520, 246], 1, 1)); }
  const pack = (O) => Object.fromEntries(Object.entries(O).map(([k, s]) => [k, s.part()])), h0 = at(-0.05, H, 0.001), h1 = at(0.05, H, 0.001);
  return { hull: cut.rest, fixed: pack(F), prints: joinUv(prints), oxy: { skin: door, pivot: h0, axis: unit(sub(h1, h0)), out: m, door: pack(K), card, bay: pack(B), face, needle: { part: needle.part(), at: flat(...dial, D0), axis: m } } };
}
