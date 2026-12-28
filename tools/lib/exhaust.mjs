// Engine exhaust as photographed on a real EMB-120: a large oval duct that leaves the top of the
// nacelle, slightly inboard, with its mouth cut on a slant so the lower lip runs long over the wedge-shaped tail of the nacelle. glTF metres, x left,
// y up, z forward; port nacelle, sg = -1 mirrors it to starboard. The sizes are read from the photos against the nacelle [EST].
import { Soup } from './details.mjs';

export const EXHAUST = { cx: 3.27, cy: -0.175, a: 0.195, b: 0.230, z0: -0.80, zTop: -1.28, zLip: -1.84, t: 0.007 };
/** What Tripo sculpted there (a small ragged tube): removed before the duct goes on. Planes for clipPart, port side. */
/** The wing runs through the nacelle there and would show inside the duct: cut from it too. */
export const WING_IN_DUCT = [[1, 0, 0, 3.06], [-1, 0, 0, -3.48], [0, 1, 0, -0.50], [0, 0, 1, -1.62], [0, 0, -1, 0.78]];
export const TRIPO_EXHAUST = [[1, 0, 0, 3.10], [-1, 0, 0, -3.44], [0, 1, 0, -0.50], [0, 0, 1, -1.62], [0, 0, -1, 1.04]];

/** Planes (clipPart, port side) of the inside of the duct where it leaves the nacelle: the skin is cut there, or it would show in the mouth. */
export const droop = (z) => 0.27 * Math.max(0, Math.min(1.2, (-0.95 - z) / 0.89)) ** 1.25;
export const DUCT_HOLES = [-0.82, -1.02, -1.08, -1.13, ...Array.from({ length: 9 }, (_, k) => -1.16 - 0.03 * k)].map((z, k, L) => [droop((z + (L[k + 1] ?? z)) / 2), L[k + 1] ?? z - 0.03, -z]).map(([down, z0, z1]) => [...Array.from({ length: 32 }, (_, k) => { const t = (2 * Math.PI * k) / 32, n = [Math.sin(t) / 0.189, Math.cos(t) / 0.224], l = Math.hypot(...n), c = [EXHAUST.cx, EXHAUST.cy - down]; return [-n[0] / l, -n[1] / l, 0, -(n[0] * c[0] + n[1] * c[1] + 1) / l]; }), [0, 0, 1, z0], [0, 0, -1, z1]]);

const SEG = 48;
const mirror = (q) => { const P = Float32Array.from(q.P), N = Float32Array.from(q.N), I = Uint32Array.from(q.I); for (let i = 0; i < P.length; i += 3) { P[i] = -P[i]; N[i] = -N[i]; } for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; return { ...q, P, N, I }; };
/** z of the mouth's edge at angle q (0 = top): the slant runs from the top edge back to the lower lip. */
const edgeZ = (q, E) => E.zTop + (E.zLip - E.zTop) * (1 - Math.cos(q)) / 2;

export function exhaust(sg = 1) {
  if (sg < 0) return Object.fromEntries(Object.entries(exhaust(1)).map(([k, q]) => [k, mirror(q)]));
  const E = EXHAUST, X = (x) => x, outer = new Soup(), inner = new Soup(), rim = new Soup();
  const pt = (q, z, d) => [X(E.cx + (E.a - d) * Math.sin(q)), E.cy + (E.b - d) * Math.cos(q) - droop(z), z];
  const nrm = (q, d, s = 1) => { const nx = Math.sin(q) / (E.a - d), ny = Math.cos(q) / (E.b - d), l = Math.hypot(nx, ny); return [s * X(nx / l), s * ny / l, 0]; };
  const ROWS = 14;
  const grid = (S, d, s) => {   // rows from z0 to the slanted mouth, smooth normals
    const base = S.P.length / 3;
    for (let r = 0; r <= ROWS; r++) for (let k = 0; k < SEG; k++) { const q = (2 * Math.PI * k) / SEG, z = E.z0 + (edgeZ(q, E) - E.z0) * (r / ROWS); S.P.push(...pt(q, z, d)); S.N.push(...nrm(q, d, s)); }
    for (let r = 0; r < ROWS; r++) for (let k = 0; k < SEG; k++) {
      const a = base + r * SEG + k, b = base + r * SEG + ((k + 1) % SEG), c = a + SEG, e = b + SEG;
      if (s > 0) S.I.push(a, b, c, b, e, c); else S.I.push(a, c, b, b, c, e);
    }
  };
  grid(outer, 0, 1); grid(inner, E.t, -1);
  // rolled rim joining the two at the mouth
  for (let k = 0; k < SEG; k++) {
    const q = (2 * Math.PI * k) / SEG, p = (2 * Math.PI * (k + 1)) / SEG;
    rim.quad(pt(q, edgeZ(q, E), 0), pt(q, edgeZ(q, E), E.t), pt(p, edgeZ(p, E), E.t), pt(p, edgeZ(p, E), 0));
  }
  // dark cap deep inside, so the duct does not look hollow from behind
  const zc = E.z0 - 0.22, c = [X(E.cx), E.cy, zc];
  for (let k = 0; k < SEG; k++) { const q = (2 * Math.PI * k) / SEG, p = (2 * Math.PI * (k + 1)) / SEG; inner.tri(c, pt(p, zc, E.t), pt(q, zc, E.t)); }
  // stiffening straps round the duct, parallel to the slanted mouth, with a row of rivets each side
  const band = new Soup(), rivet = new Soup(), H = 0.004;
  for (const d of [0.05, 0.22, 0.40]) for (let k = 0; k < SEG; k++) {
    const q = (2 * Math.PI * k) / SEG, p = (2 * Math.PI * (k + 1)) / SEG, z = (a, e) => Math.min(-0.95, edgeZ(a, E) + d + e);
    const A = pt(q, z(q, -0.012), -H), B = pt(p, z(p, -0.012), -H), C = pt(p, z(p, 0.012), -H), D = pt(q, z(q, 0.012), -H);
    band.quad(A, B, C, D); band.quad(pt(q, z(q, -0.012), 0), pt(p, z(p, -0.012), 0), B, A); band.quad(D, C, pt(p, z(p, 0.012), 0), pt(q, z(q, 0.012), 0));
    for (const e of [-0.02, 0.02]) { const c = pt(q, z(q, e), -0.001), o = pt(q, z(q, e), -0.0045); rivet.rod(c, o, 0.0028, 0.0022, 8); }
  }
  // lip: the lower edge of the mouth is rolled thicker
  for (let k = 0; k < SEG; k++) { const q = (2 * Math.PI * k) / SEG; if (Math.cos(q) > -0.2) continue; const p = (2 * Math.PI * (k + 1)) / SEG; rim.quad(pt(q, edgeZ(q, E), -0.006), pt(p, edgeZ(p, E), -0.006), pt(p, edgeZ(p, E) + 0.03, -0.006), pt(q, edgeZ(q, E) + 0.03, -0.006)); }
  return { outer: outer.part(), inner: inner.part(), rim: rim.part(), band: band.part(), rivet: rivet.part() };
}
