// Forward passenger door with its airstair, the way in behind it and the outside control panel, read from photos of a real EMB-120
//. glTF metres, left side: x left, y up, z forward.
// Place: cameras of bateria-01 and porta-07 solved on the cockpit and cabin windows (z 3.25..4.06). Height of the door, linkage and hidden parts are [EST].
// The door turns on one hinge line just inside the skin under the sill. The handrails keep inside the door and stop at their open angle; the links follow by geometry.
import { CKDOOR } from './cockpit-openings.mjs';
import { cutHatch, facing, fine, joinUv, kit, lerp, sheet, skinOf, tube, unit } from './bay-kit.mjs';

export const DOOR = { z0: 3.25, z1: 4.06, y0: -0.56, y1: 1.12, r: 0.14, gap: 0.004, deg: 146, pivot: [0.883, -0.662] };
const CP = { z: 4.73, y: -0.45, R: 0.078 };   // control panel ahead of the door
const PH = { z0: CP.z - CP.R, z1: CP.z + CP.R, y0: CP.y - CP.R, y1: CP.y + CP.R, r: CP.R - 1e-4, gap: 0.0015 };
/** Boxes of tools/door.png (1024 x 1024, tools/make-door-sheet.py). */
const BOX = { warnA: [0, 0, 512, 172], warnB: [0, 180, 512, 280], open: [530, 10, 770, 120], exit: [800, 10, 1000, 110], face: [0, 384, 512, 896], button: [562, 422, 758, 618], placard: [561, 661, 859, 959], sign: [901, 661, 979, 959], plan: [530, 130, 880, 380] };
const rad = Math.PI / 180, rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const about = (c, p, a) => { const q = rot([p[0] - c[0], p[1] - c[1]], a); return [c[0] + q[0], c[1] + q[1]]; };
const near = (a, b) => { while (a - b > Math.PI) a -= 2 * Math.PI; while (a - b < -Math.PI) a += 2 * Math.PI; return a; };

/** Everything by finish. Bodies: { pivot: [x, y], parts, angles } - angles (deg, + = x towards y) over FRAMES, from the closed pose, of the body in space. */
// The door comes down up to FOLD; the four hinged steps swing out together from UNFOLD_AT, when it passes 90 degrees, to the end.
const FOLD = 72;
/** Share of the opening at frame f, and the frame where the door passes 90 degrees: the steps start to unfold there, while it still moves [gustavo 23/12/2026]. */
const swing = (f) => { const t = Math.min(1, f / FOLD); return 0.35 * t + 0.65 * t * t * (3 - 2 * t); };
const UNFOLD_AT = (() => { let f = 0; while (DOOR.deg * swing(f) < 90) f += 0.1; return f; })();
/** Stowage on the right, just behind the frame of the cockpit door, and the outer face of the galley next to it: an opening to the aisle,
 * a header with a split line and a round outlet, a black bar, a black patch and a white sheet on the bulkhead, a notched shelf, manuals below, and at the far end a cut-out
 * shut by its cover. Sizes are read off the pictures against the door frame [EST]. */
/** Place of every point of the painted stowage parts on tools/stow.png (tools/make-stow-sheet.py): by position on the back wall, the bulkhead and the aft side, else on the plain cream or white strip. */
function stowUV(part, kind) {
  const n = part.count, uv = new Float32Array(n * 2), S = 1575, c = (v, a, b) => Math.min(b, Math.max(a, v)), fold = (v, m) => { const q = Math.abs(v) % (2 * m); return q > m ? 2 * m - q : q; };
  for (let i = 0; i < n; i++) { const [x, y, z] = [0, 1, 2].map((k) => part.P[i * 3 + k]), [nx, ny, nz] = [0, 1, 2].map((k) => Math.abs(part.N[i * 3 + k])), v = c((0.73 - y) * S, 2, 1742), a = c((-0.36 - x) * S, 2, 691); let p;
    if (kind === 'brown') p = [1230 + a, v]; else if (kind === 'tan') p = nx > Math.max(ny, nz) ? [c((z - 3.776) * S, 2, 519), v] : [530 + a, v];
    else if (kind === 'cream' && x < -0.79 && nx > 0.7) p = [c((z - 3.776) * S, 2, 519), v]; else p = [(kind === 'white' ? 1032 : 4) + fold((ny > 0.7 ? x : y) * 700, 1010), 1754 + fold((nz > 0.7 ? x : z) * 700, 288)];
    uv[i * 2] = p[0] / 2048; uv[i * 2 + 1] = p[1] / 2048; }
  return { ...part, uv };
}
function closetOf(V, sideX) {
  const K = kit(), XI = -0.362, XB = -0.800, A = 3.800, B = V.z1 - 0.0005, TOP = 0.665, Y1 = V.y1, SH = 0.050, LOW = -0.375;
  const nrmOf = (q) => { const u = q[1].map((v, k) => v - q[0][k]), w = q[2].map((v, k) => v - q[0][k]); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; };
  const quad = (S, q, n) => { const m = nrmOf(q); S.quad(...(m[0] * n[0] + m[1] * n[1] + m[2] * n[2] < 0 ? [...q].reverse() : q)); };
  const brick = (S, x0, x1, y0, y1, z0, z1, skip = '') => { const p = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0]; for (const [n, f] of [['x0', [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1]]], ['x1', [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], ['y0', [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]], ['y1', [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]]], ['z0', [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]], ['z1', [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]]]) if (!skip.includes(n)) quad(S, f.map((q) => p(...q)), n[0] === 'x' ? [n[1] * 2 - 1, 0, 0] : n[0] === 'y' ? [0, n[1] * 2 - 1, 0] : [0, 0, n[1] * 2 - 1]); };
  const plate = (S, L, y0, y1) => { const at = (y) => L.map(([x, z]) => [x, y, z]); S.loft(at(y0), at(y1), true); };   // flat shelf from its outline (x, z)
  const screw = (S, x, y, z, r = 0.0055) => S.rod([x, y, z], [x + 0.0016, y, z], r, r * 0.8, 10);
  // walls, ceiling, kick panel, header
  quad(K.tan, [[XB, LOW, B], [XI - 0.001, LOW, B], [XI - 0.001, TOP + 0.06, B], [XB, TOP + 0.06, B]], [0, 0, -1]); for (let k = 0; k < 16; k++) { const y = lerp(V.y0, Y1, k / 16), q = lerp(V.y0, Y1, (k + 1) / 16), x = -Math.min(sideX(y), sideX(q)) + 0.012; if (x < XI - 0.002) brick(K.brown, x, XI - 0.001, y, q, A - 0.022, A, 'x0y0y1'); }   // brown laminate
    // follows the side: as one square slab it stuck out of the hull above and below
  quad(K.tan, [[XB, TOP + 0.06, A], [XI, TOP + 0.06, A], [XI, TOP + 0.06, B], [XB, TOP + 0.06, B]], [0, -1, 0]);
  brick(K.cream, XI - 0.018, XI, V.y0, LOW, A, B, 'y0z0z1'); quad(K.tan, [[XB, LOW, A], [XI, LOW, A], [XI, LOW, B], [XB, LOW, B]], [0, 1, 0]);
  brick(K.cream, XI - 0.022, XI, 0.782, Y1, A, B, 'y1z0z1'); brick(K.cream, XI - 0.022, XI + 0.006, TOP, 0.779, A, B - 0.012, '');
  K.dark.rod([XI, 0.965, 3.935], [XI + 0.004, 0.965, 3.935], 0.050, 0.047, 28); K.black.rod([XI + 0.004, 0.965, 3.935], [XI + 0.016, 0.965, 3.935], 0.038, 0.030, 28); K.void.rod([XI + 0.016, 0.965, 3.935], [XI + 0.0165, 0.965, 3.935], 0.022, 0.020, 20);
  // back wall with its stepped cut-out: lower on the forward side
  const Z = [A, 3.862, 3.985, 4.058, B], T = [0.520, 0.440]; for (const [za, zb, ya, yb] of [[Z[0], Z[1], LOW, TOP + 0.06], [Z[3], Z[4], LOW, TOP + 0.06], [Z[1], Z[2], T[0], TOP + 0.06], [Z[2], Z[3], T[1], TOP + 0.06], [Z[1], Z[3], LOW, SH]]) brick(K.tan, XB - 0.010, XB, ya, yb, za, zb, 'x0');
  // the cut-out is kept shut by a cover of the same stepped outline, screwed on from the front; the hoses and the oxygen bottle behind it are no longer modelled
  { const o = 0.010, q = (x) => [[SH + 0.001, Z[1] - o], [T[0] + o, Z[1] - o], [T[0] + o, Z[2] + o], [T[1] + o, Z[2] + o], [T[1] + o, Z[3] + o], [SH + 0.001, Z[3] + o]].map(([y, z]) => [x, y, z]); K.cream.loft(q(XB + 0.0004), q(XB + 0.0030), true);
    for (const [y, z] of [[0.085, 3.868], [0.285, 3.868], [0.505, 3.868], [0.505, 3.975], [0.425, 4.050], [0.245, 4.050], [0.085, 4.050]]) screw(K.steel, XB + 0.0030, y, z, 0.0045); }
  // shelf: widens from the cut-out, notch, narrow end with two screws; its lip
  plate(K.white, [[XB, 3.866], [XB, 4.054], [-0.640, 4.098], [-0.606, 4.092], [-0.606, 4.048], [-0.490, 4.040], [-0.490, 3.872]].reverse(), SH - 0.010, SH); brick(K.white, -0.496, -0.490, SH - 0.026, SH - 0.010, 3.872, 4.040, 'y1');
  for (const z of [3.945, 3.975]) K.steel.rod([-0.530, SH, z], [-0.530, SH + 0.0018, z], 0.0072, 0.0055, 14);
  // bar across the top, with its bracket; patch and sheet on the bulkhead
  K.black.rod([-0.655, 0.640, A], [-0.655, 0.640, B], 0.0165, 0.0165, 20); brick(K.steel, -0.690, -0.620, 0.600, 0.690, B - 0.003, B - 0.001, 'z1');
  quad(K.black, [[-0.520, 0.500, B - 0.003], [-0.600, 0.505, B - 0.003], [-0.604, 0.598, B - 0.003], [-0.516, 0.592, B - 0.003]], [0, 0, -1]); quad(K.black, [[-0.598, 0.598, B - 0.003], [-0.572, 0.545, B - 0.012], [-0.600, 0.480, B - 0.030], [-0.622, 0.560, B - 0.022]], [0, 0, -1]); brick(K.white, -0.524, -0.514, 0.497, 0.595, B - 0.004, B - 0.001, 'z1');
  { const L = [[-0.470, -0.16], [-0.690, -0.16], [-0.690, 0.375], [-0.545, 0.355], [-0.500, 0.290]], q = (z) => L.map(([x, y]) => [x, y, z]); K.white.loft(q(B - 0.001), q(B - 0.004), true); }
  // manuals standing on the floor of the stowage, two blue folders on them
  for (const [z0, z1] of [[3.822, 3.896], [3.902, 3.976]]) { brick(K.white, -0.700, -0.418, LOW, LOW + 0.315, z0, z1, 'y0'); for (const z of [z0, z1 - 0.003]) brick(K.black, -0.702, -0.415, LOW, LOW + 0.317, z, z + 0.003, 'y0'); const zc = (z0 + z1) / 2, x = -0.418;
    K.black.rod([x, LOW + 0.245, zc], [x + 0.0012, LOW + 0.245, zc], 0.0145, 0.0145, 22); K.steel.rod([x, LOW + 0.245, zc], [x + 0.0008, LOW + 0.245, zc], 0.0165, 0.0165, 22); for (const [y, h, w] of [[0.190, 0.004, 0.020], [0.181, 0.004, 0.015], [0.075, 0.003, 0.022], [0.068, 0.003, 0.018], [0.061, 0.003, 0.021]]) brick(K.dark, x, x + 0.0006, LOW + y, LOW + y + h, zc - w, zc + w, 'x0'); }
  brick(K.navy, -0.700, -0.405, LOW + 0.320, LOW + 0.348, 3.815, 3.990, ''); brick(K.blue, -0.690, -0.450, LOW + 0.348, LOW + 0.366, 3.820, 3.945, 'y0');
  // post between the stowage and the galley: aluminium strip with its screws; face of the galley with a screwed panel and a small flap on a piano hinge
  brick(K.cream, XI - 0.001, XI + 0.002, V.y0, Y1, 3.776, 3.8005, 'x0y0y1'); brick(K.alu, XI - 0.001, XI + 0.005, V.y0, Y1, 3.738, 3.776, 'x0y0y1'); for (let i = 0; i < 5; i++) screw(K.steel, XI + 0.005, V.y0 + 0.15 + i * 0.36, 3.757, 0.0085);
  quad(K.cream, [[XI, V.y0, V.z0], [XI, V.y0, 3.738], [XI, Y1, 3.738], [XI, Y1, V.z0]], [1, 0, 0]);
  // inner face of the cockpit door: a screwed panel with a small flap on a piano hinge, the diagram of the emergency equipment under it
  const L = kit();
  quad(L.dark, [[XI + 0.0006, 0.5425, 3.2125], [XI + 0.0006, 0.5425, 3.6925], [XI + 0.0006, 1.0975, 3.6925], [XI + 0.0006, 1.0975, 3.2125]], [1, 0, 0]); brick(L.cream, XI, XI + 0.0022, 0.545, 1.095, 3.215, 3.690, 'x0'); for (const y of [0.565, 0.82, 1.075]) for (const z of [3.235, 3.3525, 3.470, 3.5875, 3.670]) if (y !== 0.82 || z === 3.235 || z === 3.670) screw(L.steel, XI + 0.0022, y, z);
  { const q = (x) => [[0.690, 3.640], [0.690, 3.352], [0.712, 3.330], [0.862, 3.330], [0.862, 3.640]].map(([y, z]) => [x, y, z]); L.cream.loft(q(XI + 0.004), q(XI + 0.012), true); quad(L.dark, [[XI + 0.0030, 0.6875, 3.327], [XI + 0.0030, 0.6875, 3.6425], [XI + 0.0030, 0.862, 3.6425], [XI + 0.0030, 0.862, 3.327]], [1, 0, 0]); for (let i = 0; i < 9; i++) L.cream.rod([XI + 0.010, 0.864, 3.335 + i * 0.034], [XI + 0.010, 0.864, 3.365 + i * 0.034], 0.0058, 0.0058, 10); brick(L.cream, XI + 0.002, XI + 0.020, 0.835, 0.895, 3.316, 3.327, 'x0'); }
  const plan = sheet((a, b) => [XI + 0.0025, 0.500 - a * 0.440, 3.360 + b * 0.314], BOX.plan);
  const painted = (kit) => Object.fromEntries(Object.entries(kit).map(([k, S]) => [k, /^(tan|brown|cream|white)$/.test(k) && S.part()?.tris ? stowUV(S.part(), k) : S.part()]));
  // onto the leaf as it is drawn, square across the aisle: distance from the post -> across, off the wall -> forward
  const onLeaf = (p) => { if (!p?.count) return p; const P = p.P.slice(), N = p.N.slice(); for (let i = 0; i < P.length; i += 3) { P[i] = CKDOOR.hinge[0] + CKDOOR.hinge[1] - p.P[i + 2]; P[i + 1] = p.P[i + 1] - 0.14; P[i + 2] = CKDOOR.z[3] + p.P[i] - XI; N[i] = -p.N[i + 2]; N[i + 2] = p.N[i]; } return { ...p, P, N }; };
  return { parts: painted(K), leaf: Object.fromEntries(Object.entries(painted(L)).map(([k, p]) => [k, onLeaf(p)])), plan: onLeaf(plan) };
}
export const FRAMES = Array.from({ length: 26 }, (_, k) => k * 4);
export function mainDoor(whole) {
  const H = DOOR, c1 = cutHatch(whole, H), c2 = cutHatch(c1.hull, PH), { X, nrm, on } = skinOf(whole, [[-1.0, 1.25], [2.9, 5.1]]), C = H.pivot, OPEN = -H.deg * rad;
  const shut = ([x, y], z) => [...about(C, [x, y], -OPEN), z], opened = (p) => about(C, p, OPEN);   // open pose -> closed pose of the door, and back
  const cz = (H.z0 + H.z1) / 2, cy = (H.y0 + H.y1) / 2, D = kit(), O = fine(H, H.gap), T = 0.055, flipTo = (S, c) => facing(c)(S);
  const print = (name, y, z, w, h, off = 0.002, n = 6, dir = 1) => { const q = sheet((a, b) => on(y + (0.5 - b) * h, z - dir * (a - 0.5) * w, off), BOX[name], n, n); for (let i = 0; i < q.P.length; i += 3) q.N.set(nrm(q.P[i + 1], q.P[i + 2]).map((v) => v * dir), i); return q; };

  // ---- door shell: edge band, seal, liner
  { const rim = O.map(([z, y]) => on(y, z)), inn = O.map(([z, y]) => on(y, z, -T)); for (let k = 0; k < O.length; k++) { const j = (k + 1) % O.length; D.band.quad(rim[k], rim[j], inn[j], inn[k]); }
    const ring = (f, o) => O.map(([z, y]) => on(lerp(cy, y, f), lerp(cz, z, f), -T - o)); let a = inn; for (const [f, o] of [[0.955, 0], [0.945, 0.012], [0.8, 0.012], [0.6, 0.012], [0.4, 0.012], [0.2, 0.012], [0.02, 0.012]]) { const b = ring(f, o); D.liner.loft(a, b, f === 0.02); a = b; }
    tube(D.seal, [...fine(H, 0.013), ...fine(H, 0.013).slice(0, 2)].map(([z, y]) => on(y, z, -T + 0.004)), 0.0125, 8); }
  const TI = T + 0.012, chord = (y) => lerp(X(H.y0, cz), X(H.y1, cz), (y - H.y0) / (H.y1 - H.y0));
  // ---- stringers with lightening holes
  const ZS = [H.z0 + 0.135, H.z1 - 0.135], ys = Array.from({ length: 25 }, (_, i) => lerp(H.y0 + 0.075, H.y1 - 0.075, i / 24)), out = (y) => X(y, cz) - TI + 0.004, inX = (y) => Math.min(chord(y) - 0.045, out(y) - 0.035);
  for (const z of ZS) { const L = [...ys.map((y) => [out(y), y]), ...[...ys].reverse().map((y) => [inX(y), y])], w = 0.013, at = (s) => L.map(([x, y]) => [x, y, z + s * w]);
    const S = D.white, n = ys.length; for (let k = 0; k < L.length; k++) { const j = (k + 1) % L.length, a = at(-1), b = at(1); S.quad(a[k], a[j], b[j], b[k]); } for (const s of [-1, 1]) for (let i = 0; i < n - 1; i++) { const p = (x, y) => [x, y, z + s * w]; S.quad(p(out(ys[i]), ys[i]), p(out(ys[i + 1]), ys[i + 1]), p(inX(ys[i + 1]), ys[i + 1]), p(inX(ys[i]), ys[i])); }
    for (const [y, r] of [[-0.36, 0.020], [-0.26, 0.038], [-0.13, 0.026], [-0.02, 0.058], [0.13, 0.030], [0.26, 0.068], [0.41, 0.032], [0.54, 0.054], [0.67, 0.026], [0.78, 0.034]]) { const x = (out(y) + inX(y)) / 2; for (const s of [-1, 1]) { D.hole.rod([x, y, z + s * w], [x, y, z + s * (w + 0.0012)], r, r, 26); D.white.loft(Array.from({ length: 26 }, (_, k) => [x + (r + 0.006) * Math.cos(k * Math.PI / 13), y + (r + 0.006) * Math.sin(k * Math.PI / 13), z + s * w]), Array.from({ length: 26 }, (_, k) => [x + r * Math.cos(k * Math.PI / 13), y + r * Math.sin(k * Math.PI / 13), z + s * (w + 0.003)]), false); } } }
  // ---- five steps, level with the door open (laid out in the open pose). The upper four are hinged on the cabin edge of the stringers: folded, their white undersides lie edge to
  // edge and make one smooth face, treads towards the skin; the lowest, on the curved end of the door, is fixed
  const steps = {};
  const curve = Array.from({ length: 60 }, (_, i) => lerp(H.y0 + 0.02, H.y1 - 0.02, i / 59)).map((y) => opened([X(y, cz) - TI - 0.004, y])), B1 = opened([X(H.y0, cz), H.y0]), T1 = opened([X(H.y1, cz), H.y1]);
  const inner = (y) => { for (let i = 0; i < curve.length - 1; i++) if ((curve[i][1] - y) * (curve[i + 1][1] - y) <= 0) return lerp(curve[i][0], curve[i + 1][0], (y - curve[i][1]) / (curve[i + 1][1] - curve[i][1] || 1)); return -9; }, line = (y) => lerp(B1[0], T1[0], (y - B1[1]) / (T1[1] - B1[1]));
  const E0 = opened([X(H.y0, cz) - 0.045, H.y0]), Eq = opened([X(H.y1, cz) - 0.045, H.y1]), up = ang(Eq, E0), LS = 0.262, RISE = 0.066, UNFOLD = up - Math.asin(RISE / LS);   // cabin edge of the stringers, open; from level to folded
  for (let i = 0; i < 4; i++) {
    const y = -0.905 - 0.222 * i, hy = y - RISE - 0.034, h = [lerp(E0[0], Eq[0], (hy - E0[1]) / (Eq[1] - E0[1])), hy], nose = Math.sqrt(LS * LS - RISE * RISE), za = ZS[0] + 0.016, zb = ZS[1] - 0.016, K = kit();
    const f = ([a, b], z) => shut(about(h, [h[0] + a, h[1] + b], UNFOLD), z), free = (p) => { const q = f(p, cz); return X(Math.max(H.y0, Math.min(H.y1, q[1])), cz) - TI - q[0]; };   // point of the level step -> folded, door closed
    let r = 0.105; while (r > 0.01 && (Math.min(free([-r, RISE + 0.034]), free([-r, RISE + 0.012])) < 0.008 || h[0] - r < inner(y) + 0.012)) r -= 0.005;
    const T0 = RISE + 0.034, side = [[0, 0], [nose, RISE], [nose + 0.004, RISE + 0.010], [nose, T0 - 0.007], [-r, T0 - 0.007], [-r, T0 - 0.030]], at = (L, z) => L.map((p) => f(p, z)), slab = (S, L) => { S.loft(at(L, za), at(L, zb), true); S.quad(...[0, 1, 2, 3].map((k) => at(L, za)[L.length === 4 ? 3 - k : 0])); };
    K.white.loft(at(side, za), at(side, zb), true); { const a = at(side, za); for (let k = 1; k < a.length - 1; k++) K.white.quad(a[0], a[k + 1], a[k], a[k]); }
    // the underside runs on past the hinge, down to the next step, so that no gap is left in the folded face
    let tail = 0.222 / Math.sin(Math.PI - up) - LS - 0.004; while (tail > 0 && h[0] - tail < inner(hy - (tail * RISE) / LS) + 0.006) tail -= 0.004;
    if (i < 3 && tail > 0.004) slab(K.white, [[0, 0], [0, 0.004], [-tail * (nose / LS), 0.004 - (tail * RISE) / LS], [-tail * (nose / LS), -(tail * RISE) / LS]].reverse());
    const R = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]]; slab(K.tread, R(-r, nose - 0.045, T0 - 0.007, T0)); slab(K.yellow, R(nose - 0.045, nose + 0.006, T0 - 0.009, T0 + 0.0015)); slab(K.yellow, R(nose + 0.001, nose + 0.006, T0 - 0.024, T0 - 0.009));
    for (const [z, s] of [[za, -1], [zb, 1]]) for (const [a, k] of [[0.02, 0.020], [0.075, 0.016], [0.120, 0.012], [0.158, 0.009]]) { const yb = (RISE * a) / nose, c = [a, (yb + T0 - 0.007) / 2]; K.hole.rod(f(c, z), f(c, z + s * 0.0012), k, k, 20); }
    for (const z of [za - 0.004, zb + 0.004]) K.metal.rod(f([0.004, 0.012], z - 0.005), f([0.004, 0.012], z + 0.005), 0.009, 0.009, 12);
    const b = { parent: 'DOOR', pivot: [...shut(h, 0).slice(0, 2), cz], parts: K, angles: FRAMES.map((k) => { const t = Math.max(0, (k - UNFOLD_AT) / (100 - UNFOLD_AT)); return (-UNFOLD * t * t * (3 - 2 * t)) / rad; }) };
    if (i === 3) { const w = 0.20, l = 0.175, m = 0.5 * LS, n = [-RISE / LS, nose / LS], q = sheet((a, v) => { const s = m + (v - 0.5) * l; return f([(s * nose) / LS - n[0] * 0.0012, (s * RISE) / LS - n[1] * 0.0012], cz + 0.05 + (a - 0.5) * w); }, BOX.placard, 2, 2), o = f([0, 0], cz), e = f([-n[0], -n[1]], cz), N = [e[0] - o[0], e[1] - o[1], 0]; for (let k = 0; k < q.N.length; k += 3) q.N.set(N, k); b.plate = q; }
    steps[`STEP_${i + 1}`] = b; console.log(`step ${i + 1}: folds ${(UNFOLD / rad).toFixed(0)} deg, tread ${((nose + r) * 100).toFixed(0)} cm, flap ${(tail * 100).toFixed(1)} cm`);
  }
  for (let i = 4; i < 5; i++) {
    const y = -0.905 - 0.222 * i, x0 = Math.max(inner(y) + 0.012, inner(y - 0.05) + 0.012, line(y) - 0.13), x1 = line(y) + 0.205, za = ZS[0] + 0.014, zb = ZS[1] - 0.014;
    const q = (a, b, yy) => [shut([a, yy], za), shut([b, yy], za), shut([b, yy], zb), shut([a, yy], zb)], slab = (S, a, b, y0, y1, ins = 0) => { S.loft(q(a, b - ins, y0), q(a, b, y1), true); const l = q(a, b - ins, y0).reverse(); S.quad(...l); };
    slab(D.white, x0, x1, y - 0.052, y - 0.007, 0.018); slab(D.tread, x0, x1 - 0.045, y - 0.007, y); slab(D.yellow, x1 - 0.045, x1 + 0.003, y - 0.010, y + 0.0015); slab(D.yellow, x1 + 0.0005, x1 + 0.003, y - 0.030, y - 0.010);
    for (const [z, s] of [[za, 1], [zb, -1]]) { const g = [[x0, y - 0.05], [x1 - 0.03, y - 0.05], [lerp(x0, x1, 0.35), y - 0.115], [x0, y - 0.125]], f = (o) => g.map((p) => shut(p, z + s * o)); D.white.loft(f(0), f(0.004), true); for (const [t, r] of [[0.2, 0.017], [0.42, 0.013], [0.62, 0.009]]) { const c = [lerp(x0, x1, t), y - 0.078]; D.hole.rod(shut(c, z + s * 0.004), shut(c, z + s * 0.0052), r, r, 14); } }
  }
  // ---- latches and covers along the two long edges, red lever of the forward edge, placard
  for (const s of [-1, 1]) { const z = (o) => (s < 0 ? H.z0 + o : H.z1 - o), blk = (S, y, h, a, b, o) => { const q = (k, m) => [on(y - h + m, z(a + m), -TI - k), on(y + h - m, z(a + m), -TI - k), on(y + h - m, z(b - m), -TI - k), on(y - h + m, z(b - m), -TI - k)]; S.loft(q(-0.004, 0), q(o, 0.004), true); };
    for (const y of [-0.30, 0.02, 0.34, 0.66, 0.90]) { blk(D.metal, y, 0.030, 0.020, 0.052, 0.012); const c = [on(y, z(0.036), -TI - 0.012), on(y, z(0.036), -TI - 0.030)]; D.dark.rod(c[0], c[1], 0.011, 0.009, 14); for (const e of [-0.02, 0.02]) D.dark.rod(on(y + e, z(0.028), -TI - 0.011), on(y + e, z(0.028), -TI - 0.0145), 0.004, 0.004, 8); }
    blk(D.band, 0.18, 0.055, 0.018, 0.075, 0.030); blk(D.metal, 0.50, 0.050, 0.020, 0.062, 0.034); }
  { const z = H.z1 - 0.095, a = (y, o) => { const p = on(y, z, -TI - o); return [p[0], p[1]]; }, L = [[0.30, 0.030, 0.016], [0.40, 0.040, 0.030], [0.55, 0.052, 0.024], [0.72, 0.066, 0.022], [0.84, 0.080, 0.012]].map(([y, o, w]) => [a(y, o), a(y, o + w * 1.6)]), f = (k, s) => [[...L[k][0], z + s * 0.006], [...L[k][1], z + s * 0.006]];
    for (let k = 0; k < L.length - 1; k++) { D.red.loft([f(k, -1)[0], f(k, -1)[1], f(k, 1)[1], f(k, 1)[0]], [f(k + 1, -1)[0], f(k + 1, -1)[1], f(k + 1, 1)[1], f(k + 1, 1)[0]], true); } D.red.quad(f(0, -1)[0], f(0, 1)[0], f(0, 1)[1], f(0, -1)[1]); D.metal.rod([...a(0.31, 0.0), z], [...a(0.31, 0.060), z], 0.010, 0.010, 14); }
  // ---- arms: from the hinge, over the sill, down to the door
  for (const z of [ZS[0] - 0.052, ZS[1] + 0.052]) { const pts = [[C[0], C[1]], [0.872, -0.575], [0.915, -0.490], [1.000, -0.470], [1.072, -0.535], [1.090, -0.680], [1.055, -0.840], [1.000, -0.960]].map((p) => shut(p, z)), w = 0.012;
    const n = pts.length, side = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = unit([b[0] - a[0], b[1] - a[1], 0]), h = [0.020, 0.026, 0.034, 0.040, 0.040, 0.036, 0.032, 0.026][i]; return [[p[0] - d[1] * h, p[1] + d[0] * h], [p[0] + d[1] * h, p[1] - d[0] * h]].map(([x, y]) => [Math.min(x, X(Math.max(-0.98, y), cz) - 0.012), y]); }), sec = (i) => [[...side[i][0], z - w], [...side[i][1], z - w], [...side[i][1], z + w], [...side[i][0], z + w]];
    for (let i = 0; i < n - 1; i++) D.white.loft(sec(i), sec(i + 1), i === n - 2); D.white.quad(...sec(0).reverse()); for (const i of [2, 3, 4, 5]) for (const s of [-1, 1]) D.hole.rod([pts[i][0], pts[i][1], z + s * w], [pts[i][0], pts[i][1], z + s * (w + 0.001)], 0.013, 0.013, 14); D.metal.rod([...pts[0].slice(0, 2), z - 0.024], [...pts[0].slice(0, 2), z + 0.024], 0.013, 0.013, 16); }

  // ---- outside: slot and handle ("pull and lift"), red grab handle, stencils
  const HZ = 3.855, HT = -0.205, HB = -0.462, strip = (S, y0, y1, w, o, n = 10) => { for (let i = 0; i < n; i++) { const a = lerp(y0, y1, i / n), b = lerp(y0, y1, (i + 1) / n); S.quad(on(a, HZ - w, o), on(b, HZ - w, o), on(b, HZ + w, o), on(a, HZ + w, o)); } };
  strip(D.slot, HT + 0.018, HB, 0.0155, 0.0012); D.slot.rod(on(HT + 0.018, HZ, 0), on(HT + 0.018, HZ, 0.0012), 0.0155, 0.0155, 20);
  const G = kit(); { const n = 10, r = (i, o, w) => { const y = lerp(HT, HB + 0.006, i / n); return [on(y, HZ - w, o), on(y, HZ + w, o)]; }; for (let i = 0; i < n; i++) { const [a, b] = r(i, 0.0045, 0.0115), [c, d] = r(i + 1, 0.0045, 0.0115), [e, f] = r(i, 0.0016, 0.013), [g, h] = r(i + 1, 0.0016, 0.013); G.maroon.quad(a, c, d, b).quad(e, g, c, a).quad(b, d, h, f); } G.maroon.quad(r(n, 0.0045, 0.0115)[0], r(n, 0.0016, 0.013)[0], r(n, 0.0016, 0.013)[1], r(n, 0.0045, 0.0115)[1]);
    // underside of the bar, seen when it is lifted
    for (let i = 0; i < n; i++) { const [a, b] = r(i, 0.0016, 0.013), [c, d] = r(i + 1, 0.0016, 0.013); G.maroon.quad(b, d, c, a); } }
  { const y = 0.010, za = 3.640, zb = 3.480; tube(D.redOut, [on(y, za, 0.004), on(y, za - 0.018, 0.040), on(y, (za + zb) / 2, 0.052), on(y, zb + 0.018, 0.040), on(y, zb, 0.004)], 0.0085, 14); for (const z of [za, zb]) { const q = (k, o) => [[0, 0.020], [0.028, 0], [0, -0.020], [-0.028, 0]].map(([dy, dz]) => on(y + dy * k, z + dz * k, o)); D.redOut.loft(q(1, 0), q(0.86, 0.008), true); } }
  const doorMarks = [print('warnB', -0.205, 3.675, 0.215, 0.042), print('open', -0.405, 3.735, 0.102, 0.0465), print('exit', 0.52, cz, 0.16, 0.08)];
  const marks = [print('warnA', -0.235, 4.735, 0.205, 0.0689), print('warnB', -0.325, 4.735, 0.165, 0.0322)];

  // ---- control panel: cup in the skin, plate, button, lamp; orange lid that hangs from its lower edge
  const P = kit(), A = kit(), ringOf = (R, o, n = 40) => Array.from({ length: n }, (_, k) => { const a = (2 * Math.PI * k) / n; return on(CP.y + R * Math.sin(a), CP.z + R * Math.cos(a), o); }), depth = 0.038;
  P.band.loft(ringOf(CP.R, 0), ringOf(CP.R - 0.002, -depth), false); P.black.loft(ringOf(CP.R + 0.004, 0.0008), ringOf(CP.R - 0.001, 0.0016), false).loft(ringOf(CP.R - 0.001, 0.0016), ringOf(CP.R - 0.003, -0.006), false); P.band.loft(ringOf(CP.R - 0.002, -depth), ringOf(0.002, -depth - 0.001), true); flipTo(P.band, on(CP.y, CP.z, 0.3));
  const face = [print('face', CP.y, CP.z, 0.146, 0.146, -depth + 0.004, 8)], btn = [CP.y + 0.001, CP.z + 0.028], lmp = [CP.y - 0.001, CP.z - 0.026];
  { const q = (h, o) => [[-h, -h], [-h, h], [h, h], [h, -h]].map(([dy, dz]) => on(btn[0] + dy, btn[1] + dz, o)); P.button.loft(q(0.0115, -depth + 0.004), q(0.0110, -depth + 0.014), true); face.push(print('button', btn[0], btn[1], 0.021, 0.021, -depth + 0.0145, 2)); const u = (o) => on(lmp[0], lmp[1], o); P.lampRing.rod(u(-depth + 0.003), u(-depth + 0.016), 0.0125, 0.0115, 24); P.lamp.rod(u(-depth + 0.016), u(-depth + 0.020), 0.0085, 0.0045, 20); }
  const hy = CP.y - CP.R, hp = on(hy, CP.z, 0.004), LP = [hp[0], hp[1]];
  { const R = CP.R - 0.0015; A.orange.loft(ringOf(R, -0.0005), ringOf(R - 0.004, -0.007), false).loft(ringOf(R - 0.004, -0.007), ringOf(0.002, -0.007), true); flipTo(A.orange, on(CP.y, CP.z, -0.3));
    const b = (y0, y1, w, o0, o1) => { const q = (o, k) => [on(CP.y + y0 + k, CP.z - w + k, -o), on(CP.y + y1 - k, CP.z - w + k, -o), on(CP.y + y1 - k, CP.z + w - k, -o), on(CP.y + y0 + k, CP.z + w - k, -o)]; return [q(o0, 0), q(o1, 0.0015)]; };
    const at = (y, z, o) => on(CP.y + y, CP.z + z, -0.007 - o), rod = (S, a, c, r, r2 = r, n = 10) => S.rod(at(...a), at(...c), r, r2, n);
    A.orange.loft(...b(-0.070, -0.052, 0.036, 0.007, 0.0092), true); for (const z of [-0.024, 0, 0.024]) rod(A.orange, [-0.061, z, 0.002], [-0.061, z, 0.0045], 0.004, 0.003);
    // the latch: an orange doubler with six rivets, on it a wire bail over a toggle plate with a turned-up finger tab, all in tarnished steel
    A.orange.loft(...b(-0.026, 0.050, 0.019, 0.007, 0.0085), true); for (const y of [-0.018, 0.012, 0.042]) for (const z of [-0.0145, 0.0145]) rod(A.orange, [y, z, 0.001], [y, z, 0.0032], 0.0028, 0.0018, 10);
    A.dark.loft(...b(-0.018, -0.002, 0.0105, 0.0085, 0.0100), true); for (const z of [-0.0085, 0.0085]) A.dark.loft(...[0.0085, 0.0165].map((o) => [on(CP.y - 0.004, CP.z + z - 0.0008, -o), on(CP.y + 0.012, CP.z + z - 0.0008, -o), on(CP.y + 0.012, CP.z + z + 0.0008, -o), on(CP.y - 0.004, CP.z + z + 0.0008, -o)]), true);
    rod(A.metal, [0.004, -0.0125, 0.0065], [0.004, 0.0125, 0.0065], 0.0022, 0.0022, 12);   // pivot pin
    for (const z of [-0.0060, 0.0060]) { rod(A.metal, [-0.014, z, 0.0030], [0.004, z * 0.9, 0.0085], 0.0011); rod(A.metal, [0.004, z * 0.9, 0.0085], [0.024, z * 0.7, 0.0060], 0.0011); } rod(A.metal, [-0.014, -0.0060, 0.0030], [-0.014, 0.0060, 0.0030], 0.0011);
    A.dark.loft(...b(0.006, 0.040, 0.0055, 0.0115, 0.0130), true); A.dark.loft([[0.038, -0.0085, 0.0045], [0.038, 0.0085, 0.0045], [0.040, 0.0085, 0.0045], [0.040, -0.0085, 0.0045]].map((q) => at(...q)), [[0.047, -0.0065, 0.0165], [0.047, 0.0065, 0.0165], [0.049, 0.0065, 0.0165], [0.049, -0.0065, 0.0165]].map((q) => at(...q)), true);
    for (let k = 0; k < 5; k++) P.lampRing.rod([hp[0], hp[1], CP.z - 0.034 + k * 0.0137], [hp[0], hp[1], CP.z - 0.034 + k * 0.0137 + 0.0131], 0.0037, 0.0037, 14);
    for (let k = 0; k < 9; k++) { const a = Math.PI * (0.04 + 0.115 * k), r = CP.R - 0.0025, y = CP.y + r * Math.sin(a), z = CP.z + r * Math.cos(a), y2 = CP.y + (r - 0.003) * Math.sin(a), z2 = CP.z + (r - 0.003) * Math.cos(a); P.band.rod(on(y, z, -0.020), on(y2, z2, -0.020), 0.0042, 0.0026, 10); } }

  // ---- the way in: jamb with its seal, then a closed box with the partitions the photos show
  const F = kit(), g0 = fine(H, 0), g1 = fine(H, -0.002), W = 0.10;
  for (let k = 0; k < g0.length; k++) { const j = (k + 1) % g0.length, p = (L, i, o, f = 1) => on(lerp(cy, L[i][1], f), lerp(cz, L[i][0], f), o); F.band.quad(p(g0, k, 0), p(g0, j, 0), p(g1, j, -W), p(g1, k, -W)); }
  tube(F.seal, [...fine(H, 0.006), ...fine(H, 0.006).slice(0, 2)].map(([z, y]) => on(y, z, -T - 0.012)), 0.010, 8);
  const K = kit(), V = { z0: 3.185, z1: 4.125, y0: -0.585, y1: 1.13 }, big = fine({ ...H, z0: V.z0, z1: V.z1, y0: V.y0, y1: V.y1 + 0.02, r: 0.05 }, 0), clampOut = (z, y) => { const dz = z - cz, dy = y - cy, s = Math.min((dz > 0 ? V.z1 - cz : cz - V.z0) / Math.abs(dz || 1e-9), (dy > 0 ? V.y1 + 0.02 - cy : cy - V.y0) / Math.abs(dy || 1e-9)); return [cz + dz * s, cy + dy * s]; };
  for (let k = 0; k < g1.length; k++) { const j = (k + 1) % g1.length, a = g1[k], b = g1[j], c = clampOut(...b), d = clampOut(...a); F.cream.quad(on(a[1], a[0], -W), on(b[1], b[0], -W), on(c[1], c[0], -W), on(d[1], d[0], -W)); }
  const sideX = (y) => X(Math.min(y, V.y1), cz) - W + 0.004, yy = Array.from({ length: 19 }, (_, i) => lerp(V.y0, V.y1 + 0.02, i / 18)), wall = (S, z, x0, x1, ya = V.y0, yb = V.y1 + 0.02) => { for (let i = 0; i < 18; i++) { const a = lerp(ya, yb, i / 18), b = lerp(ya, yb, (i + 1) / 18), l = (y) => Math.max(-sideX(y), Math.min(sideX(y), x0)), r = (y) => Math.max(-sideX(y), Math.min(sideX(y), x1)); S.quad([l(a), a, z], [r(a), a, z], [r(b), b, z], [l(b), b, z]); } };
  { const w = X(V.y0, cz) - 0.03; F.floor.quad([-w, V.y0, V.z0], [w, V.y0, V.z0], [w, V.y0, V.z1], [-w, V.y0, V.z1]); }; F.cream.quad([-0.48, V.y1, V.z0], [0.48, V.y1, V.z0], [0.48, V.y1, V.z1], [-0.48, V.y1, V.z1]); for (let i = 0; i < 18; i++) F.cream.quad([-sideX(yy[i]), yy[i], V.z0], [-sideX(yy[i]), yy[i], V.z1], [-sideX(yy[i + 1]), yy[i + 1], V.z1], [-sideX(yy[i + 1]), yy[i + 1], V.z0]);
  wall(F.cream, V.z1, -1.2, -CKDOOR.half); wall(F.cream, V.z1, CKDOOR.half, 1.2); wall(F.cream, V.z1, -CKDOOR.half, CKDOOR.half, CKDOOR.top); wall(F.beige, V.z0, 0.30, 1.2); wall(F.beige, V.z0, -1.2, -0.30); wall(F.beige, V.z0 + 0.001, -0.31, 0.31, 0.985, V.y1 + 0.02);
  { // cockpit door and its frame on the forward partition; curtain, grille, crew seat back, EXIT sign, cupboard on the far side
    const z = V.z1 - 0.004, slab = (S, x0, x1, y0, y1, z0, z1, c = 0.004) => { const q = (k, zz) => [[x0 + k, y0 + k, zz], [x1 - k, y0 + k, zz], [x1 - k, y1 - k, zz], [x0 + k, y1 - k, zz]]; S.loft(q(0, z0), q(c, z1), true); };
    const h = CKDOOR.half, t = CKDOOR.top; for (const q of [-1, 1]) slab(F.metal, Math.min(q * h, q * (h + 0.023)), Math.max(q * h, q * (h + 0.023)), V.y0, 1.06, z, z - 0.012, 0.002); slab(F.metal, -h, h, t, t + 0.018, z, z - 0.012, 0.002); slab(F.metal, -h, h, 1.045, 1.06, z, z - 0.012, 0.002); slab(F.beige, -h + 0.004, h - 0.004, t + 0.022, 1.041, z, z - 0.008);
    // aft half of the door leaf (the cockpit model has the other half): cream sheet, turning knob in its dish, flush pull above it [fab2015 t45.5]
    const [za, zb] = CKDOOR.z, u0 = CKDOOR.hinge[0] + 0.004, u1 = CKDOOR.hinge[0] + CKDOOR.w, kx = u1 - 0.072, yt = CKDOOR.leafTop; slab(K.cream, u0, u1, V.y0 + 0.008, yt, zb, za, 0.003); K.cream.quad([u1, V.y0 + 0.008, zb], [u0, V.y0 + 0.008, zb], [u0, yt, zb], [u1, yt, zb]);
    K.steel.rod([kx, 0.10, za + 0.001], [kx, 0.10, za - 0.004], 0.036, 0.034, 28); slab(K.steel, kx - 0.007, kx + 0.007, 0.070, 0.130, za - 0.003, za - 0.017, 0.002); slab(K.metal, kx - 0.028, kx + 0.028, 0.205, 0.222, za + 0.001, za - 0.003, 0.001);
    const cu = Array.from({ length: 25 }, (_, i) => [lerp(0.06, 0.30, i / 24), V.z0 + 0.050 + 0.018 * Math.sin(i * 1.55)]); for (let i = 0; i < 24; i++) F.curtain.quad([cu[i][0], -0.50, cu[i][1]], [cu[i + 1][0], -0.50, cu[i + 1][1]], [cu[i + 1][0], 0.99, cu[i + 1][1]], [cu[i][0], 0.99, cu[i][1]]);
    slab(F.cream, 0.40, 0.86, -0.42, 0.14, V.z0, V.z0 + 0.065, 0.02); slab(F.curtain, 0.44, 0.82, -0.36, 0.08, V.z0 + 0.062, V.z0 + 0.085, 0.02); for (let i = 0; i < 9; i++) slab(F.dark, 0.44, 0.62, 0.30 + i * 0.020, 0.309 + i * 0.020, V.z0, V.z0 + 0.003, 0.001);
  }
  const closet = closetOf(V, sideX);
  const sign = sheet((a, b) => [0.72 + (a - 0.5) * 0.07, 0.62 + (0.5 - b) * 0.26, V.z0 + 0.004], BOX.sign); for (let i = 0; i < sign.N.length; i += 3) sign.N.set([0, 0, 1], i);

  // ---- handrails and their links, both sides. Angles in space over FRAMES
  // The photos show a rigid bar from each rail to the door, so rail, bar and door are a four-bar linkage: the door drives it. The lower bar ends on a short link pinned to the door.
  const R0 = [0.960, -0.100], LB = 0.80, RL = 1.02, STOP = -40 * rad, TH = FRAMES.map((f) => OPEN * swing(f));
  const place = (a) => ({ G: about(R0, [R0[0] + LB, R0[1] - 0.055], a), F: about(R0, [R0[0] + LB - 0.012, R0[1] - 0.118], a) }), E1 = [X(0, cz) - TI - 0.02, 0], L1 = len(place(STOP).G, about(C, E1, OPEN)), rail = [];
  { const g = place(0).G, gd = len(R0, g), off = ang(R0, g); let last = STOP; for (let k = TH.length - 1; k >= 0; k--) { const e = about(C, E1, TH[k]), d = len(R0, e), c = (gd * gd + d * d - L1 * L1) / (2 * gd * d); if (Math.abs(c) > 1) throw new Error(`forward door linkage cannot close, frame ${k}`); const w = ang(R0, e), v = [1, -1].map((s) => near(w + s * Math.acos(c) - off, last)); last = Math.abs(v[0] - last) < Math.abs(v[1] - last) ? v[0] : v[1]; rail[k] = last; } }
  const inner1 = (y) => X(y, cz) - TI, room = Math.min(...TH.flatMap((th, k) => Array.from({ length: 16 }, (_, i) => { const l = 0.1 + i * 0.06, q = about(C, [R0[0] + l * Math.cos(rail[k]), R0[1] + l * Math.sin(rail[k])], -th); return q[1] > -0.5 && q[1] < H.y1 - 0.04 ? inner1(q[1]) - 0.026 - q[0] : 9; })));
  const E2 = [X(0.20, cz) - TI - 0.022, 0.20], span = TH.map((th, k) => len(about(C, place(rail[k]).F, -th), E2)), far = Math.max(...span) + 0.01, L2 = 0.8 * far, L3 = 0.2 * far; if (L2 - L3 > Math.min(...span)) throw new Error('forward door: the lower bar cannot fold');
  const st = TH.map((th, k) => { const q = place(rail[k]), e1 = about(C, E1, th), e2 = about(C, E2, th), d = span[k], w = ang(q.F, e2) - Math.acos((L2 * L2 + d * d - L3 * L3) / (2 * L2 * d)), n = [q.F[0] + L2 * Math.cos(w), q.F[1] + L2 * Math.sin(w)]; return { rail: rail[k], door: th, l1: ang(q.G, e1), l2: w, l3: ang(e2, n), n: about(C, n, -th) }; });
  const kneeRoom = Math.min(...st.map((q) => inner1(q.n[1]) - q.n[0]));
  const rel = (f, par) => { let last = 0; return st.map((s, k) => { const v = near(f(s) - f(st[0]) - (par ? s[par] - st[0][par] : 0), last); last = v; return v / rad; }); };
  const bodies = { ...steps }, s0 = st[0], b0 = place(s0.rail), open = st[st.length - 1], bar = (S, a, th, l, z, h, w, l0 = 0) => { const u = [Math.cos(th), Math.sin(th)], n = [-u[1], u[0]], p = (s, k, zz) => [a[0] + u[0] * s + n[0] * k, a[1] + u[1] * s + n[1] * k, zz], q = (s, e = 1) => [p(s, -h * e, z - w * e), p(s, h * e, z - w * e), p(s, h * e, z + w * e), p(s, -h * e, z + w * e)]; S.loft(q(l0, 0.8), q(l0 + 0.006), false).loft(q(l0 + 0.006), q(l - 0.006), false).loft(q(l - 0.006), q(l, 0.8), true); S.quad(...q(l0, 0.8).reverse()); return p; };
  for (const [tag, z, s] of [['A', H.z0 + 0.034, 1], ['F', H.z1 - 0.034, -1]]) {
    const K = kit(), p = bar(K.alu, R0, s0.rail, RL, z, 0.026, 0.013), pin = (S, c, r, o) => S.rod([c[0], c[1], z - o], [c[0], c[1], z + o], r, r, 18); pin(K.dark, R0, 0.014, 0.020);
    { const q = (zz) => [p(LB - 0.070, -0.018, zz), p(LB + 0.070, -0.018, zz), p(LB + 0.032, -0.070, zz), p(LB + 0.012, -0.145, zz), p(LB - 0.038, -0.145, zz), p(LB - 0.040, -0.070, zz)]; for (const k of [-0.0165, 0.0135]) { K.alu.loft(q(z + k), q(z + k + 0.003), true); K.alu.loft(q(z + k + 0.003).reverse(), q(z + k).reverse(), true); } for (const c of [b0.G, b0.F]) { pin(K.dark, c, 0.0175, 0.019); pin(K.alu, c, 0.006, 0.0205); } for (const d of [-0.06, -0.01, 0.04]) { const c = p(LB + d, 0.004, z); pin(K.dark, c, 0.005, 0.0145); } }
    const B1k = kit(), K2 = kit(), K3 = kit(); bar(K3.steel, E2, s0.l3, L3 + 0.016, z + s * 0.017, 0.016, 0.0060); K3.dark.rod([...E2, z - s * 0.004], [...E2, z + s * 0.028], 0.011, 0.011, 14);
    bar(B1k.steel, b0.G, s0.l1, L1 + 0.018, z, 0.018, 0.0085); B1k.dark.rod([...E1, z - 0.016], [...E1, z + 0.016], 0.010, 0.010, 14); bar(K2.steel, b0.F, s0.l2, L2 + 0.016, z + s * 0.002, 0.018, 0.0075); { const c = [b0.F[0] + L2 * Math.cos(s0.l2), b0.F[1] + L2 * Math.sin(s0.l2)]; K2.dark.rod([...c, z - s * 0.010], [...c, z + s * 0.026], 0.010, 0.010, 14); }
    // sockets on the door, where the links are pinned
    for (const e of [E1, E2]) { const oo = X(e[1], cz) - TI; if (oo > e[0]) D.metal.loft([[oo + 0.004, e[1] - 0.030, z - 0.020], [oo + 0.004, e[1] + 0.030, z - 0.020], [oo + 0.004, e[1] + 0.030, z + 0.020], [oo + 0.004, e[1] - 0.030, z + 0.020]], [[e[0] - 0.010, e[1] - 0.014, z - 0.018], [e[0] - 0.010, e[1] + 0.014, z - 0.018], [e[0] - 0.010, e[1] + 0.014, z + 0.018], [e[0] - 0.010, e[1] - 0.014, z + 0.018]], true); }
    F.metal.rod([R0[0] + 0.02, R0[1], z - s * 0.034], [R0[0] + 0.02, R0[1], z - s * 0.012], 0.024, 0.020, 16);
    bodies[`RAIL_${tag}`] = { pivot: [...R0, z], parts: K, angles: rel((q) => q.rail) }; bodies[`LINK1_${tag}`] = { parent: `RAIL_${tag}`, pivot: [...b0.G, z], parts: B1k, angles: rel((q) => q.l1, 'rail') }; bodies[`LINK2_${tag}`] = { parent: `RAIL_${tag}`, pivot: [...b0.F, z], parts: K2, angles: rel((q) => q.l2, 'rail') }; bodies[`LINK3_${tag}`] = { parent: 'DOOR', pivot: [...E2, z], parts: K3, angles: rel((q) => q.l3, 'door') };
  }
  const packed = (K) => Object.fromEntries(Object.entries(K).map(([k, S]) => [k, S.part()])), top = on(HT, HZ, 0.002);
  for (const b of Object.values(bodies)) b.parts = packed(b.parts);
  console.log(`forward door: rail ${rail.map((v) => (v / rad).toFixed(0)).join(' ')} deg, ${(room * 100).toFixed(1)} cm from the door; upper bar ${L1.toFixed(2)} m, lower ${L2.toFixed(2)} + ${L3.toFixed(2)} m, knee ${(kneeRoom * 100).toFixed(1)} cm from the door`);
  return { hull: c2.hull, skin: c1.door, pivot: [...C, cz], angles: TH.map((v) => v / rad), door: packed(D), doorMarks: joinUv(doorMarks), marks: joinUv(marks), handle: { pivot: [top[0], top[1], HZ], parts: packed(G), deg: 100 },
    lid: { pivot: [...LP, CP.z], skin: c2.door, parts: packed(A), deg: -168 }, panel: packed(P), face: joinUv(face), way: packed(F), leaf: packed(K), sign, closet, bodies };
}
