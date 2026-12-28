// Aft baggage door on the left and the compartment behind it, read from the walkaround video of a real EMB-120 (49:04 to 52:10) and the owner's photos
//. Pull the lever and turn it down and forward: the door comes in from its frame, the lever goes back into its
// slot, and the door slides up inside on two rails and stays under the ceiling. Closing is the same backwards. Hidden parts and sizes inside are [EST].
// glTF metres, left side: x left, y up, z forward. The tail is a cylinder there: centre at y CY, radius 1.17 at the door, 1.13 at its aft end.
import { cutHatch, fine, kit, lerp, skinOf, tube } from './bay-kit.mjs';

export const BAG = { z0: -5.29, z1: -4.03, y0: -0.40, y1: 0.58, r: 0.14, gap: 0.004, inward: 0.085, rise: 47, lever: -125 };
const CY = 0.125, V = { z0: -5.42, z1: -3.90, y0: -0.43, y1: 0.68 }, T = 0.042, LIN = 0.040;
const smooth = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Poses over the opening of the door, 0..100 %: turn of the lever (deg), way in (m), turn about the axis of the fuselage (deg). */
export const FRAMES = Array.from({ length: 51 }, (_, k) => k * 2);
export const pose = (p) => ({ lever: BAG.lever * (smooth(0, 16, p) - smooth(26, 36, p)), inward: BAG.inward * smooth(12, 26, p), rise: BAG.rise * smooth(38, 100, p) });

export function baggageDoor(whole) {
  const H = BAG, cut = cutHatch(whole, H), { X } = skinOf(whole, [[-0.70, 1.10], [-5.5, -3.8]]), cz = (H.z0 + H.z1) / 2, cy = (H.y0 + H.y1) / 2;
  const at = (y, z, d = 0) => [X(y, z) - d, y, z];   // depth straight inwards: the door leaves its frame that way
  // ---- door: edge, inner panel with its stiffeners, two hooks low down, rollers on the rails
  const D = kit(), O = fine(H, H.gap), rim = O.map(([z, y]) => at(y, z)), inn = O.map(([z, y]) => at(y, z, T));
  for (let k = 0; k < O.length; k++) { const j = (k + 1) % O.length; D.band.quad(rim[k], rim[j], inn[j], inn[k]); }
  { let a = inn; for (const [f, o] of [[0.96, 0], [0.95, 0.006], [0.75, 0.006], [0.5, 0.006], [0.25, 0.006], [0.02, 0.006]]) { const b = O.map(([z, y]) => at(lerp(cy, y, f), lerp(cz, z, f), T + o - 0.006)); D.inner.loft(a, b, f === 0.02); a = b; } }
  const bar = (S, ya, yb, za, zb, d0, d1) => { const n = 10, long = Math.abs(yb - ya) > Math.abs(zb - za); let last = null;
    for (let i = 0; i <= n; i++) { const t = i / n, q = long ? [[za, 0], [za, 1], [zb, 1], [zb, 0]].map(([z, h]) => at(lerp(ya, yb, t), z, h ? d1 : d0)) : [[ya, 0], [ya, 1], [yb, 1], [yb, 0]].map(([y, h]) => at(y, lerp(za, zb, t), h ? d1 : d0)); if (last) S.loft(last, q, i === n); else S.quad(...[...q].reverse()); last = q; } };
  for (const z of [-0.42, -0.14, 0.14, 0.42]) bar(D.inner, H.y0 + 0.07, H.y1 - 0.07, cz + z - 0.012, cz + z + 0.012, T, T + 0.018);
  for (const y of [-0.12, 0.26]) bar(D.inner, y - 0.012, y + 0.012, H.z0 + 0.07, H.z1 - 0.07, T, T + 0.016);
  for (const z of [H.z0 + 0.24, cz, H.z1 - 0.24]) { bar(D.metal, H.y0 + 0.030, H.y0 + 0.085, z - 0.030, z + 0.030, T - 0.002, T + 0.022); const c = at(H.y0 + 0.055, z, T + 0.030); D.dark.rod([c[0], c[1], z - 0.022], [c[0], c[1], z + 0.022], 0.012, 0.012, 14); }
  const RZ = [H.z0 + 0.060, H.z1 - 0.060];
  for (const z of RZ) for (const y of [H.y1 - 0.17, H.y0 + 0.17]) { const c = at(y, z, T + 0.030); bar(D.metal, y - 0.022, y + 0.022, z - 0.010, z + 0.010, T - 0.002, T + 0.038); D.dark.rod([c[0], c[1], z - 0.017], [c[0], c[1], z + 0.017], 0.014, 0.014, 16); }

  // ---- frame: reveal straight inwards with its seal, then the lining, cream far side with the net in front, floor, bulkheads
  const F = kit(), g = fine(H, 0), P = fine(H, 0.0005);
  for (let k = 0; k < g.length; k++) { const j = (k + 1) % g.length; F.frame.quad(at(g[k][1], g[k][0]), at(g[j][1], g[j][0]), at(P[j][1], P[j][0], LIN), at(P[k][1], P[k][0], LIN)); }
  { const ring = fine(H, -0.010); tube(F.seal, [...ring, ...ring.slice(0, 2)].map(([z, y]) => at(y, z, LIN + 0.004)), 0.0075, 8); }
  const out = ([z, y]) => { const dz = z - cz, dy = y - cy, s = Math.min((dz > 0 ? V.z1 - cz : cz - V.z0) / Math.abs(dz || 1e-9), (dy > 0 ? V.y1 - cy : cy - V.y0) / Math.abs(dy || 1e-9)); return [cz + dz * s, cy + dy * s]; };
  for (let k = 0; k < P.length; k++) { const j = (k + 1) % P.length, a = out(P[k]), b = out(P[j]), n = 4; for (let i = 0; i < n; i++) { const p = (u, v, t) => at(lerp(u[1], v[1], t), lerp(u[0], v[0], t), LIN), t0 = i / n, t1 = (i + 1) / n; F.liner.quad(p(P[k], a, t0), p(P[j], b, t0), p(P[j], b, t1), p(P[k], a, t1)); } }
  for (const [cn, ny] of [[[V.z0, V.y0]], [[V.z1, V.y0]], [[V.z0, V.y1]], [[V.z1, V.y1]]].map(([c]) => [c])) {   // corners the fan of quads cuts off
    const L = P.map(out), i = L.findIndex((p, k) => { const q = L[(k + 1) % L.length]; return Math.abs(p[0] - cn[0]) + Math.abs(q[1] - cn[1]) < 1e-6 && Math.abs(p[1] - cn[1]) > 1e-6 || Math.abs(p[1] - cn[1]) + Math.abs(q[0] - cn[0]) < 1e-6 && Math.abs(p[0] - cn[0]) > 1e-6; });
    if (i >= 0) { const p = L[i], q = L[(i + 1) % L.length]; F.liner.tri(at(p[1], p[0], LIN), at(q[1], q[0], LIN), at(cn[1], cn[0], LIN)); } void ny; }
  const a0 = Math.asin((V.y1 - CY) / 1.13), a1 = Math.PI - Math.asin((V.y0 - CY) / 1.13), NA = 40, NZ = 6, R = (z) => X(CY, z) - LIN, arc = (a, z) => { const y = CY + R(z) * Math.sin(a); return Math.abs(a - a0) < 1e-9 ? at(V.y1, z, LIN) : [R(z) * Math.cos(a), y, z]; };
  for (let i = 0; i < NA; i++) for (let j = 0; j < NZ; j++) { const a = lerp(a0, a1, i / NA), b = lerp(a0, a1, (i + 1) / NA), za = lerp(V.z0, V.z1, j / NZ), zb = lerp(V.z0, V.z1, (j + 1) / NZ); (a > 2.0 ? F.cream : F.liner).quad(arc(a, za), arc(b, za), arc(b, zb), arc(a, zb)); }
  for (const z of [V.z0, V.z1]) { const L = [at(V.y0, z, LIN), ...Array.from({ length: 12 }, (_, i) => at(lerp(V.y0, V.y1, (i + 1) / 13), z, LIN)), ...Array.from({ length: NA + 1 }, (_, i) => arc(lerp(a0, a1, i / NA), z))], c = [0, CY, z]; for (let k = 0; k < L.length; k++) F.liner.tri(c, L[k], L[(k + 1) % L.length]); }
  { const w = (z) => X(V.y0, z) - LIN; F.floor.quad([-w(V.z0), V.y0, V.z0], [-w(V.z1), V.y0, V.z1], [w(V.z1), V.y0, V.z1], [w(V.z0), V.y0, V.z0]); }
  // rails: under the ceiling from the lower corner of the door to beyond its open place, clear of the rollers' path
  for (const z of RZ) for (const s of [-1, 1]) { const r = X(CY, z) - H.inward - T - 0.030, zz = z + s * 0.024, A = Array.from({ length: 31 }, (_, i) => lerp(-24, 74, i / 30) * Math.PI / 180), q = (a) => [[r - 0.020, -1], [r + 0.020, -1], [r + 0.020, 1], [r - 0.020, 1]].map(([k, e]) => [k * Math.cos(a), CY + k * Math.sin(a), zz + e * 0.003]);
    for (let i = 0; i < 30; i++) F.rail.loft(q(A[i]), q(A[i + 1]), i === 29); F.rail.quad(...q(A[0]).reverse()); }
  // barrier that keeps the bags off the door: cream panels with slots, webbing over them
  { const x = 0.60, y0 = V.y0 + 0.002, y1 = 0.10, w = (V.z1 - V.z0 - 0.16) / 3; for (let i = 0; i < 3; i++) { const za = V.z0 + 0.05 + i * (w + 0.03), zb = za + w, q = (xx, c) => [[xx, y0 + c, za + c], [xx, y1 - c, za + c], [xx, y1 - c, zb - c], [xx, y0 + c, zb - c]]; F.cream.loft(q(x - 0.012, 0), q(x, 0.002), true); F.cream.quad(...q(x - 0.012, 0).reverse());
      for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) { const c = [lerp(y0, y1, v), lerp(za, zb, u)]; F.dark.quad([x + 0.001, c[0] - 0.055, c[1] - 0.022], [x + 0.001, c[0] + 0.055, c[1] - 0.022], [x + 0.001, c[0] + 0.055, c[1] + 0.022], [x + 0.001, c[0] - 0.055, c[1] + 0.022]); } }
    const strap = (a, b, h) => { const d = h ? [0, 0.020, 0] : [0, 0, 0.020], q = (p, xx) => [p.map((v, k) => v - d[k] + (k ? 0 : xx)), p.map((v, k) => v + d[k] + (k ? 0 : xx))]; const [a0, a1] = q(a, 0), [b0, b1] = q(b, 0), [c0, c1] = q(a, 0.003), [e0, e1] = q(b, 0.003); F.strap.quad(c0, c1, e1, e0).quad(a1, a0, b0, b1); };
    const yT = 0.80, zs = Array.from({ length: 8 }, (_, i) => lerp(V.z0 + 0.08, V.z1 - 0.08, i / 7)); for (const z of zs) { strap([x + 0.008, y0, z], [x + 0.008, yT, z], false); for (const y of [y0 + 0.012, yT]) F.metal.rod([x - 0.004, y, z], [x + 0.016, y, z], 0.016, 0.014, 12); }
    for (const y of [-0.30, -0.12, 0.06, 0.24, 0.42, 0.60, 0.78]) strap([x + 0.012, y, V.z0 + 0.02], [x + 0.012, y, V.z1 - 0.02], true); F.rail.rod([x + 0.004, yT + 0.012, V.z0], [x + 0.004, yT + 0.012, V.z1], 0.012, 0.012, 12); }
  // bare metal sill plate inside the frame
  bar(F.metal, H.y0 - 0.022, H.y0 - 0.004, H.z0 + 0.14, H.z1 - 0.14, LIN - 0.001, LIN + 0.050);
  const packed = (K) => Object.fromEntries(Object.entries(K).map(([k, S]) => [k, S.part()]));
  return { hull: cut.hull, skin: cut.door, pivot: [0, CY, cz], door: packed(D), bay: packed(F) };
}
