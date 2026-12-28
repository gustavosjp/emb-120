// Pitots, vanes, antennas and small fittings of the forward fuselage, read from photos of a real EMB-120.
// glTF metres: x left, y up, z forward. The lumps that Tripo sculpted for them are flattened first (flattenLumps).
// Positions aft of the nose gear come from solving the cameras of bateria-01 and porta-07 on the side window, the cabin windows and the nose wheel (the two agree within 0.05 m); what no photo shows on the other side is mirrored [EST].
import { facing, joinUv, kit, skinOf, unit } from './bay-kit.mjs';
import { skinAt } from './details.mjs';

/** Sculpted lumps: [x0, x1, y0, y1, z0, z1]; `true` = on both sides. */
const LUMPS = [[0.80, 1.05, -0.80, -0.55, 4.60, 4.84, true], [0.60, 1.14, -0.95, -0.41, 4.84, 5.44, true], [0.85, 1.05, -0.77, -0.56, 4.05, 4.31, true], [0.28, 0.48, -0.39, -0.20, 7.51, 7.78, true], [0.50, 0.63, -0.87, -0.75, 7.40, 7.60, true],
  [-0.22, 0, 0.10, 0.28, 6.66, 6.94], [1.05, 1.22, 0.04, 0.16, 5.30, 5.53, true], [-0.23, -0.02, -1.13, -1.03, 5.17, 5.41], [-0.05, 0.05, -1.13, -1.05, 4.88, 5.06], [0.10, 0.21, -1.13, -1.03, 5.18, 5.40]];
const AXIS = -0.25;   // height of the axis the radius is measured from

/** Sets the vertices of each lump on a smooth surface r(angle, z) fitted to the skin round it. */
export function flattenLumps(part) {
  const P = new Float32Array(part.P), N = new Float32Array(part.N), used = new Uint8Array(P.length / 3); for (const i of part.I) used[i] = 1; let moved = 0;
  const boxes = LUMPS.flatMap(([x0, x1, y0, y1, z0, z1, both]) => (both ? [[x0, x1, y0, y1, z0, z1], [-x1, -x0, y0, y1, z0, z1]] : [[x0, x1, y0, y1, z0, z1]]));
  const polar = (x, y, a0) => { let a = Math.atan2(x, y - AXIS) - a0; if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI; return [a, Math.hypot(x, y - AXIS)]; };
  for (const [x0, x1, y0, y1, z0, z1] of boxes) {
    const a0 = Math.atan2((x0 + x1) / 2, (y0 + y1) / 2 - AXIS), R0 = Math.hypot((x0 + x1) / 2, (y0 + y1) / 2 - AXIS), cz = (z0 + z1) / 2, M = 0.13, ring = [], hot = [];
    const f = (u, v) => [1, u, v, u * u, u * v, v * v, u * u * u, u * u * v, u * v * v, v * v * v];
    for (let i = 0; i < used.length; i++) {
      if (!used[i]) continue; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (z < z0 - M || z > z1 + M || x < x0 - M || x > x1 + M || y < y0 - M || y > y1 + M) continue;
      const [u, r] = polar(x, y, a0), q = { i, r, u: u * R0, v: z - cz }; if (x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1) hot.push(q); else ring.push(q);
    }
    let c = null; const w = ring.map(() => 1), n = 10;
    for (let it = 0; it < 15; it++) {
      const A = Array.from({ length: n }, (_, a) => Array.from({ length: n + 1 }, (_, b) => (a === b ? 1e-7 : 0)));
      ring.forEach((q, k) => { const g = f(q.u, q.v); for (let a = 0; a < n; a++) { for (let b = 0; b < n; b++) A[a][b] += w[k] * g[a] * g[b]; A[a][n] += w[k] * g[a] * q.r; } });
      for (let a = 0; a < n; a++) { let p = a; for (let b = a; b < n; b++) if (Math.abs(A[b][a]) > Math.abs(A[p][a])) p = b; [A[a], A[p]] = [A[p], A[a]]; for (let b = 0; b < n; b++) if (b !== a) { const q = A[b][a] / A[a][a]; for (let k = a; k <= n; k++) A[b][k] -= q * A[a][k]; } }
      c = A.map((r, a) => r[n] / r[a]); ring.forEach((q, k) => { const e = q.r - f(q.u, q.v).reduce((t, g, a) => t + g * c[a], 0); w[k] = 1 / (1 + (e / 0.003) ** 2); });
    }
    const at = (u, v) => { const r = f(u, v).reduce((t, g, a) => t + g * c[a], 0), a = a0 + u / R0; return [r * Math.sin(a), AXIS + r * Math.cos(a), cz + v]; };
    for (const q of hot) {
      const p = at(q.u, q.v), e = 0.01, a = at(q.u + e, q.v), b = at(q.u, q.v + e), s = a.map((v, k) => v - p[k]), t = b.map((v, k) => v - p[k]), m = unit([s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]]);
      const out = m[0] * p[0] + m[1] * (p[1] - AXIS) < 0 ? -1 : 1; for (let k = 0; k < 3; k++) { P[q.i * 3 + k] = p[k]; N[q.i * 3 + k] = m[k] * out; } moved++;
    }
  }
  // the undersides of the lumps are now folded over the smooth surface: drop the triangles that face inwards there
  const touched = new Uint8Array(P.length / 3); for (let i = 0; i < touched.length; i++) touched[i] = P[i * 3] !== part.P[i * 3] || P[i * 3 + 1] !== part.P[i * 3 + 1] ? 1 : 0;
  const I = [], gone = [], near = []; for (let t = 0; t < part.I.length; t += 3) {
    const V = [part.I[t], part.I[t + 1], part.I[t + 2]]; if (V.some((i) => touched[i])) { const [a, b, c] = V.map((i) => P.subarray(i * 3, i * 3 + 3)), e = [0, 1, 2].map((k) => b[k] - a[k]), f = [0, 1, 2].map((k) => c[k] - a[k]), m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (m[0] * a[0] + m[1] * (a[1] - AXIS) <= 1e-9) { gone.push(V); continue; } near.push(V); }
    I.push(...V);
  }
  // where nothing else covers one of them it stays, turned over
  const flat = (i) => [Math.atan2(P[i * 3], P[i * 3 + 1] - AXIS), P[i * 3 + 2]], K = near.map((V) => V.map(flat)); let back = 0;
  for (const V of gone) {
    const [a, b, c] = V.map(flat); if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-7) continue; const m = [0, 1].map((k) => (a[k] + b[k] + c[k]) / 3);
    if (K.some((T) => { const s = [0, 1, 2].map((k) => { const p = T[k], q = T[(k + 1) % 3]; return (q[0] - p[0]) * (m[1] - p[1]) - (q[1] - p[1]) * (m[0] - p[0]); }); return s.every((v) => v >= 0) || s.every((v) => v <= 0); })) continue;
    I.push(V[0], V[2], V[1]); back++;
  }
  console.log(`${back} kept turned over`); console.log(`lumps flattened: ${moved} vertices, ${(part.I.length - I.length) / 3} folded triangles dropped`); return { ...part, P, N, I: new Uint32Array(I), tris: I.length / 3 };
}

export const mirror = (q) => { const P = new Float32Array(q.P), N = new Float32Array(q.N), I = new Uint32Array(q.I); for (let i = 0; i < P.length; i += 3) { P[i] *= -1; N[i] *= -1; } for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; return { ...q, P, N, I }; };
const flip = (S) => { for (let i = 0; i < S.N.length; i++) S.N[i] *= -1; for (let t = 0; t < S.I.length; t += 3) [S.I[t + 1], S.I[t + 2]] = [S.I[t + 2], S.I[t + 1]]; };

/** { parts: { steel, dark, black, white, tan } }, both sides. */
export function noseSensors(hull) {
  const all = {}, add = (k, q) => (all[k] ||= []).push(q);
  for (const side of [1, -1]) {
    const { nrm, on } = skinOf(side > 0 ? hull : mirror(hull), [[-1.0, 0.45], [4.1, 8.0]]), K = kit();
    // place of a sensor: origin on the skin, then metres out of it, up it and forward along it
    const frame = (y, z) => { const o = on(y, z), n = nrm(y, z), k = n[2], f = unit([-n[0] * k, -n[1] * k, 1 - n[2] * k]), u0 = [f[1] * n[2] - f[2] * n[1], f[2] * n[0] - f[0] * n[2], f[0] * n[1] - f[1] * n[0]], u = u0.map((v) => v * Math.sign(u0[1])); return (out, up, fwd) => o.map((v, i) => v + n[i] * out + u[i] * up + f[i] * fwd); };
    const slab = (S, A, B) => { S.loft(A, B, true); S.loft([...B].reverse(), [...A].reverse(), true); };
    { // angle of attack vane under the side window: round base, hub, vane trailing aft that widens to a wedge
      const p = frame(0.14, 5.66);
      K.steel.rod(p(-0.004, 0, 0), p(0.003, 0, 0), 0.044, 0.042, 28); for (let k = 0; k < 6; k++) { const a = (Math.PI * k) / 3, s = 0.034 * Math.sin(a), c = 0.034 * Math.cos(a); K.dark.rod(p(0.002, s, c), p(0.0045, s, c), 0.003, 0.003, 6); }
      K.dark.rod(p(0, 0, 0), p(0.040, 0, 0), 0.017, 0.015, 20);
      const sec = (z, h, t) => [p(0.028 - t, 0, z), p(0.028, h, z), p(0.028 + t, 0, z), p(0.028, -h, z)]; K.dark.loft(sec(-0.012, 0.008, 0.007), sec(-0.055, 0.007, 0.006), false).loft(sec(-0.055, 0.007, 0.006), sec(-0.125, 0.021, 0.010), true); }
    { // black probe level with the interphone door: screwed flange, arm swept forward and down, wedge body with a blunt front and a point aft (its function is not in the photos)
      const p = frame(-0.47, 5.34); K.black.rod(p(-0.005, 0, 0), p(0.006, 0, 0), 0.044, 0.043, 32); for (let k = 0; k < 5; k++) { const a = (2 * Math.PI * k) / 5 + 0.5, u = 0.035 * Math.sin(a), f = 0.035 * Math.cos(a); K.steel.rod(p(0.006, u, f), p(0.0072, u, f), 0.0042, 0.0042, 10); }
      const oval = (o, u, z, c, t) => Array.from({ length: 16 }, (_, k) => { const a = (2 * Math.PI * k) / 16; return p(o, u + t * Math.sin(a), z + c * Math.cos(a)); });
      K.black.loft(oval(0.004, 0, 0, 0.032, 0.022), oval(0.016, -0.004, 0.002, 0.023, 0.014), false).loft(oval(0.016, -0.004, 0.002, 0.023, 0.014), oval(0.070, -0.030, 0.026, 0.021, 0.011), true);
      const sec = (z, h, t, o = 0.074, u = -0.034) => [p(o - t, u + h * 0.55, z), p(o - t * 0.4, u + h, z), p(o + t * 0.4, u + h, z), p(o + t, u + h * 0.55, z), p(o + t, u - h * 0.8, z), p(o + t * 0.5, u - h, z), p(o - t * 0.5, u - h, z), p(o - t, u - h * 0.8, z)];
      const B = [sec(0.100, 0.019, 0.011), sec(0.040, 0.018, 0.013), sec(0.000, 0.012, 0.010), sec(-0.034, 0.003, 0.003)]; slab(K.black, B[0], B[1]); slab(K.black, B[1], B[2]); slab(K.black, B[2], B[3]); }
    { // pitot: screwed plate, wide mast swept forward and down, tube with a dark grooved head pointing forward, open at the tip
      const p = frame(-0.66, 5.31), foil = (o, u, z, c, t) => Array.from({ length: 20 }, (_, k) => { const a = (2 * Math.PI * k) / 20; return p(o, u + (t / 2) * Math.sin(a), z + (c / 2) * Math.cos(a)); });
      const plate = (o, d) => { const L = 0.078 - d, W = 0.036 - d, c = 0.012; return [[-L, -W + c], [-L, W - c], [-L + c, W], [L - c, W], [L, W - c], [L, -W + c], [L - c, -W], [-L + c, -W]].map(([z, u]) => p(o, u, z)); };
      slab(K.steel, plate(-0.012, 0), plate(0.005, 0)); slab(K.steel, plate(0.005, 0), plate(0.007, 0.002)); for (const [z, u] of [[-0.062, 0.022], [-0.062, -0.022], [0.062, 0.022], [0.062, -0.022]]) K.dark.rod(p(0.007, u, z), p(0.0085, u, z), 0.0052, 0.0052, 12);
      const M = [foil(0.006, 0, -0.004, 0.128, 0.040), foil(0.018, -0.006, 0.000, 0.112, 0.022), foil(0.110, -0.078, 0.052, 0.088, 0.017)]; K.steel.loft(M[0], M[1], false).loft(M[1], M[2], true);
      const c = p(0.112, -0.082, 0), at = (z) => [c[0], c[1], c[2] + z], T = [[0.000, 0.005], [0.030, 0.0115], [0.150, 0.0130], [0.152, 0.0118], [0.205, 0.0118], [0.212, 0.0098], [0.225, 0.0098], [0.232, 0.0118], [0.262, 0.0112], [0.270, 0.0096], [0.282, 0.0096], [0.290, 0.0105], [0.325, 0.0062]];
      T.slice(1).forEach(([z, r], k) => (k > 1 ? K.dark : K.steel).rod(at(T[k][0]), at(z), T[k][1], r, 22, k === 0)); K.black.rod(at(0.322), at(0.3254), 0.0046, 0.0046, 16); }
    { // small air outlet behind the radome: a ramp rising aft with an open, dark rear face
      const y = -0.74, a = on(y, 7.71, 0.0005), b0 = on(y + 0.045, 7.55, -0.002), b1 = on(y - 0.045, 7.55, -0.002), t0 = on(y + 0.040, 7.55, 0.034), t1 = on(y - 0.040, 7.55, 0.034);
      K.white.tri(a, t0, t1).tri(a, b0, t0).tri(a, t1, b1); K.black.quad(t0, b0, b1, t1); facing([0, y, 7.6])(K.white); flip(K.white); }
    for (const y of [-0.33, -0.86]) { const p = frame(y, 7.80), q = (o, h, l) => [p(o, -h, -l), p(o, h, -l), p(o, h, l), p(o, -h, l)]; slab(K.dark, q(-0.002, 0.004, 0.028), q(0.004, 0.003, 0.026)); }   // radome fasteners
    for (const k of Object.keys(K)) add(k, side > 0 ? K[k].part() : mirror(K[k].part()));
  }
  // on the centre line: ice detector ahead of the windshield, blades and a flat antenna under the floor
  const C = kit(), crown = skinAt([hull], 1, [[-0.1, 0.1], [6.9, 7.4]]), belly = skinAt([hull], 1, [[-0.2, 0.2], [4.3, 6.0]]), low = (z, x = 0) => belly(-1, x, z), top = crown(1, 0, 7.18);
  const foil = (y, z, c, t) => Array.from({ length: 20 }, (_, k) => { const a = (2 * Math.PI * k) / 20, m = Math.cos(a); return [(t / 2) * Math.sin(a) * (0.75 + 0.25 * m), y, z + (c / 2) * m]; });
  C.black.loft(foil(top - 0.015, 7.18, 0.085, 0.040), foil(top + 0.030, 7.175, 0.070, 0.032), true); C.steel.rod([0, top + 0.030, 7.185], [0, top + 0.066, 7.185], 0.0045, 0.0035, 12);
  for (const [z, c, h, k] of [[5.80, 0.075, 0.060, 'tan'], [5.42, 0.090, 0.130, 'dark'], [4.80, 0.085, 0.070, 'tan'], [4.52, 0.085, 0.075, 'tan']]) { const y = low(z), m = foil(y - h * 0.55, z - h * 0.20, c * 0.80, 0.017); C[k].loft(foil(y + 0.01, z, c, 0.024), m, false).loft(m, foil(y - h, z - h * 0.42, c * 0.50, 0.007), true); }
  { const q = (z, x, o) => [x, low(z, Math.sign(x) * 0.06) + o, z], r = (d, o) => [q(5.26 - d, -0.075 + d, o), q(5.26 - d, 0.075 - d, o), q(4.94 + d, 0.075 - d, o), q(4.94 + d, -0.075 + d, o)]; C.tan.loft(r(0, 0.006), r(0.004, -0.014), true); }
  for (const k of Object.keys(C)) add(k, C[k].part());
  const join = (L) => { const { uv, ...q } = joinUv(L.map((p) => ({ ...p, uv: [] }))); return q; };
  return { parts: Object.fromEntries(Object.entries(all).map(([k, L]) => [k, join(L)])) };
}
