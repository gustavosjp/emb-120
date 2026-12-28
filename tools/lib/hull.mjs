// Clean-up of the sculpted (Tripo) fuselage, all in glTF coordinates (x left, y up, z forward), used by apply-tripo-model.mjs:
//   smoothCabin   the cabin belt back on the true barrel: the sculpted window reliefs under the painted windows are gone
//   beltNormals   smooth normals of what smoothCabin / flattenBelly moved
//   flattenBelly  the lump under the wing box pressed back onto the belly line
//   zipSeam       closes the open seam between two parts of the skin
//   windshield    cockpit windows: the four panes redrawn as smooth outlines on smooth curved glass, the hull cut along them (the sculpted
//                 edges were saw teeth), a moulded frame between skin and glass, a rubber seal and one smooth centre post
const lerp = (a, b, t) => a + (b - a) * t, clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => a.map((x) => x * s);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };

// ---- the cabin barrel ------------------------------------------------------------------------------------------------------------------
const CY = 0.115;   // axis of the barrel
/** Puts the belt |angle from the top| 50..107 deg, z -5.6..4.45 on the barrel fitted to the skin between the sculpted windows. */
export function smoothCabin(fus) {
  const A0 = 46, A1 = 111, DA = 2.5, Z0 = -6.0, Z1 = 4.6, DZ = 0.2, na = Math.round((A1 - A0) / DA) + 1, nz = Math.round((Z1 - Z0) / DZ) + 1, deg = 180 / Math.PI;
  const bins = Array.from({ length: na * nz }, () => []);
  for (let i = 0; i < fus.P.length; i += 3) {
    const x = Math.abs(fus.P[i]), y = fus.P[i + 1] - CY, z = fus.P[i + 2], a = Math.atan2(x, y) * deg, ia = Math.round((a - A0) / DA), iz = Math.round((z - Z0) / DZ);
    if (ia >= 0 && ia < na && iz >= 0 && iz < nz) bins[ia * nz + iz].push(Math.hypot(x, y));
  }
  // upper part of the radii within +-0.6 m (more than one window pitch): the skin between the reliefs, both sides together
  let R = Array.from({ length: na }, (_, ia) => Array.from({ length: nz }, (_q, iz) => { const s = []; for (let d = -3; d <= 3; d++) if (iz + d >= 0 && iz + d < nz) s.push(...bins[ia * nz + iz + d]); s.sort((a, b) => a - b); return s.length ? s[Math.floor(s.length * 0.72)] : NaN; }));
  const blur = (M, w) => M.map((r, i) => r.map((_, k) => { let s = 0, t = 0; w.forEach((row, a) => row.forEach((q, b) => { const i2 = i + a - (w.length >> 1), k2 = k + b - (row.length >> 1), v = M[i2]?.[k2]; if (v > 0) { s += q * v; t += q; } })); return s / t; }));
  const G = (n, sg) => Array.from({ length: 2 * n + 1 }, (_, i) => Math.exp(-(((i - n) / sg) ** 2) / 2)), gz = G(4, 2), ga = G(3, 1.8);
  R = blur(R, ga.map((p) => gz.map((q) => p * q)));
  const at = (a, z) => { const p = Math.max(0, Math.min(na - 1.001, (a - A0) / DA)), q = Math.max(0, Math.min(nz - 1.001, (z - Z0) / DZ)), i = Math.floor(p), k = Math.floor(q); return lerp(lerp(R[i][k], R[i][k + 1], q - k), lerp(R[i + 1][k], R[i + 1][k + 1], q - k), p - i); };
  let n = 0, worst = 0;
  for (let i = 0; i < fus.P.length; i += 3) {
    const x = fus.P[i], y = fus.P[i + 1] - CY, z = fus.P[i + 2], ax = Math.abs(x), a = Math.atan2(ax, y) * deg, r = Math.hypot(ax, y);
    const w = smooth(A0 + 4, A0 + 10, a) * smooth(A1 - 4, A1 - 10, a) * smooth(-5.8, -5.3, z) * smooth(4.50, 4.32, z); if (w <= 0) continue;
    const t = at(a, z); if (Math.abs(r - t) > 0.07) continue; const q = lerp(r, t, w) / r; worst = Math.max(worst, Math.abs(r - t) * w); n++;
    fus.P[i] = x * q; fus.P[i + 1] = CY + y * q;
    // normal of r = R(a, z)
    const e = 0.8, ra = (at(a + e, z) - at(a - e, z)) / ((2 * e) / deg), rz = (at(a, z + 0.05) - at(a, z - 0.05)) / 0.1, sn = Math.sin(a / deg), cs = Math.cos(a / deg);
    const N = norm([Math.sign(x) * (sn - (ra / t) * cs), cs + (ra / t) * sn, -rz]), m = norm([0, 1, 2].map((k) => lerp(fus.N[i + k], N[k], w))); for (let k = 0; k < 3; k++) fus.N[i + k] = m[k];
  }
  console.log(`  cabin belt: ${n} vertices on the barrel, moved by up to ${(worst * 1000).toFixed(1)} mm`);
}

// ---- belly lump --------------------------------------------------------------------------------------------------------------------------
/** The sculpture hangs 0.25 m under the wing box at |x| < 0.45, z -0.95..1.15; target: the belly line carried over from both ends. */
export function flattenBelly(parts) {
  const Z0 = -0.95, Z1 = 1.15, ends = [[], []];
  for (const pt of parts) for (let i = 0; i < pt.P.length; i += 3) { const [x, y, z] = [pt.P[i], pt.P[i + 1], pt.P[i + 2]]; if (Math.abs(x) > 0.62 || y > -0.85 || pt.N[i + 1] > -0.4) continue; if (Math.abs(z - Z0 + 0.12) < 0.14) ends[0].push([x * x, y]); if (Math.abs(z - Z1 - 0.12) < 0.14) ends[1].push([x * x, y]); }
  const fit = (Q) => { let S = Q, c; for (let it = 0; it < 4; it++) { const A = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (const [u, y] of S) { const b = [1, u, u * u]; for (let r = 0; r < 3; r++) { for (let k = 0; k < 3; k++) A[r][k] += b[r] * b[k]; A[r][3] += b[r] * y; } }
    for (let r = 0; r < 3; r++) { let p = r; for (let k = r + 1; k < 3; k++) if (Math.abs(A[k][r]) > Math.abs(A[p][r])) p = k; [A[r], A[p]] = [A[p], A[r]]; for (let k = 0; k < 3; k++) if (k !== r) { const f = A[k][r] / A[r][r]; for (let q = r; q < 4; q++) A[k][q] -= f * A[r][q]; } } c = A.map((r, i) => r[3] / r[i]); S = Q.filter(([u, y]) => Math.abs(c[0] + c[1] * u + c[2] * u * u - y) < (it < 2 ? 0.012 : 0.006)); }
    return (x) => { const u = x * x; return c[0] + c[1] * u + c[2] * u * u; }; };
  const [a, b] = ends.map(fit), Y = (x, z) => lerp(a(x), b(x), smooth(Z0, Z1, z)); let n = 0, deep = 0; const moved = new Map();
  for (const pt of parts) { const m = new Uint8Array(pt.P.length / 3); for (let i = 0; i < pt.P.length; i += 3) { const [x, y, z] = [pt.P[i], pt.P[i + 1], pt.P[i + 2]]; if (Math.abs(x) > 0.47 || z < Z0 || z > Z1 || y > -0.95) continue; const t = Y(x, z); if (y > t + 0.02 || (y > t - 0.0025 && pt.N[i + 1] < -0.97)) continue;
    deep = Math.max(deep, t - y); pt.P[i + 1] = t; const e = 0.01, N = norm([(Y(x + e, z) - Y(x - e, z)) / (2 * e), -1, (Y(x, z + e) - Y(x, z - e)) / (2 * e)]); for (let k = 0; k < 3; k++) pt.N[i + k] = N[k]; m[i / 3] = 1; n++; } moved.set(pt, m); }
  // its folded triangles go; one clean sheet closes the place, 1 mm proud, its edges sunk into the skin
  let gone = 0; for (const pt of parts) { const m = moved.get(pt), I = []; for (let t = 0; t < pt.I.length; t += 3) { if (m[pt.I[t]] && m[pt.I[t + 1]] && m[pt.I[t + 2]] && [0, 1, 2].every((k) => { const i = pt.I[t + k] * 3; return Math.abs(pt.P[i]) < 0.395 && pt.P[i + 2] > -0.76 && pt.P[i + 2] < 1.10; })) gone++; else I.push(pt.I[t], pt.I[t + 1], pt.I[t + 2]); } pt.I = new Uint32Array(I); pt.tris = I.length / 3; }
  const X = 0.42, z0 = -0.80, z1 = 1.14, rows = Array.from({ length: 40 }, (_, i) => lerp(z0, z1, i / 39)).map((z) => Array.from({ length: 25 }, (_q, k) => { const x = lerp(-X, X, k / 24), e = Math.min(1, (X - Math.abs(x)) / 0.03, (z - z0) / 0.04, (z1 - z) / 0.04); return [x, Y(x, z) + lerp(0.0015, -0.0012, e), z]; }));
  console.log(`  belly: ${n} vertices of the lump pressed back, up to ${(deep * 1000).toFixed(0)} mm; ${gone} folded triangles replaced`);
  return sheet(rows, false, () => [0, -1, 0]);
}

// ---- open seam ---------------------------------------------------------------------------------------------------------------------------
function border({ P, I }) {
  const ids = new Map(), V = [], of = []; for (let i = 0; i < P.length / 3; i++) { const k = [0, 1, 2].map((q) => Math.round(P[i * 3 + q] * 1e4)).join(); if (!ids.has(k)) { ids.set(k, V.length); V.push(i); } of.push(ids.get(k)); }
  const E = new Map(); for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = of[I[t + a]], q = of[I[t + b]]; if (p === q) continue; const k = p < q ? p * 1e6 + q : q * 1e6 + p; E.set(k, (E.get(k) || 0) + 1); }
  return [...E].filter(([, n]) => n === 1).map(([k]) => [V[Math.floor(k / 1e6)], V[k % 1e6]]);
}
/** Strip from every border edge of `a` (inside `where`) to the nearest border of `b`, up to `reach` away. Returned as a part with a's normals. */
export function zipSeam(a, b, where, reach = 0.045) {
  const at = (p, i) => [p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2]], nr = (p, i) => [p.N[i * 3], p.N[i * 3 + 1], p.N[i * 3 + 2]], out = { P: [], N: [], I: [] };
  const run = (p, q) => {
    const Eq = border(q).map(([i, k]) => [at(q, i), at(q, k)]).filter((e) => where(e[0])), near = (v) => { let m = [Infinity, null]; for (const [s, t] of Eq) { const d = sub(t, s), f = clamp01(dot(sub(v, s), d) / (dot(d, d) || 1)), c = add(s, mul(d, f)), l = Math.hypot(...sub(v, c)); if (l < m[0]) m = [l, c]; } return m; };
    for (const [i, k] of border(p)) { const u = at(p, i), v = at(p, k); if (!where(u) || !where(v)) continue; const [du, cu] = near(u), [dv, cv] = near(v); if (du > reach || dv > reach || Math.max(du, dv) < 2e-4) continue;
      const o = out.P.length / 3, n = [nr(p, i), nr(p, k)]; out.P.push(...u, ...v, ...cv, ...cu); out.N.push(...n[0], ...n[1], ...n[1], ...n[0]);
      const f = cross(sub(v, u), sub(cv, u)), T = dot(f, n[0]) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; out.I.push(...T.map((x) => x + o)); }
  };
  run(a, b); run(b, a);
  console.log(`  seam: ${out.I.length / 3} triangles`);
  return { P: new Float32Array(out.P), N: new Float32Array(out.N), I: new Uint32Array(out.I), count: out.P.length / 3, tris: out.I.length / 3 };
}

// ---- cockpit windows ---------------------------------------------------------------------------------------------------------------------
// Glass surfaces fitted to the rim of the sculpted panes, the same for both sides. Front: z = f(|x|, y); side: |x| = f(z, y).
const quad = ([c0, c1, c2, c3, c4, c5], u0, v0) => ({ f: (u, v) => { const a = u - u0, b = v - v0; return c0 + c1 * a + c2 * b + c3 * a * a + c4 * a * b + c5 * b * b; }, du: (u, v) => c1 + 2 * c3 * (u - u0) + c4 * (v - v0), dv: (u, v) => c2 + c4 * (u - u0) + 2 * c5 * (v - v0) });
const front0 = quad([5.437, -0.671, -1.422, -0.426, 0.081, -0.007], 0.5, 0.7), 
  // side: cubic, fitted to the hull around the pane (within 6 mm); front: the quadric turned back over its outer edge, where the hull falls away
  cubic = ([c0, c1, c2, c3, c4, c5, c6, c7, c8, c9], u0, v0) => ({ f: (u, v) => { const a = u - u0, b = v - v0; return c0 + c1 * a + c2 * b + c3 * a * a + c4 * a * b + c5 * b * b + c6 * a ** 3 + c7 * a * a * b + c8 * a * b * b + c9 * b ** 3; },
    du: (u, v) => { const a = u - u0, b = v - v0; return c1 + 2 * c3 * a + c4 * b + 3 * c6 * a * a + 2 * c7 * a * b + c8 * b * b; }, dv: (u, v) => { const a = u - u0, b = v - v0; return c2 + c4 * a + 2 * c5 * b + c7 * a * a + 2 * c8 * a * b + 3 * c9 * b * b; } }),
  edge = (q, u0, k) => ({ f: (u, v) => q.f(u, v) + k * Math.max(0, u - u0) ** 2, du: (u, v) => q.du(u, v) + 2 * k * Math.max(0, u - u0), dv: q.dv }),
  FRONT = edge(front0, 0.70, -0.70), SIDE = cubic([1.0723, -0.1281, -0.4398, -0.1693, -0.2116, -0.4581, -0.0993, -0.0577, 0.0674, 0.0128], 4.85, 0.52);
/** Corner points with their radii, counter-clockwise in (u, v). */
// Side pane and the outer edge of the front one: measured on two frames of the walkaround video [v1 at 0:49.5 and 0:50], cameras solved on the door frame,
// the nose tip and the paint stripe (12 mm between the two): the pane runs aft to z 4.46, at the closet behind the seats.
// 0.8.30: lower edge 8.6 cm up. Its place against the front pane:
// its forward corner 2 cm under the front pane's, 0.16 m over the centreline aft, 0.53 m high; the forward edge keeps its line, so the post keeps its width.
const OUT = { FRONT: [[0.082, 0.468, 0.036], [0.968, 0.420, 0.050], [0.770, 0.835, 0.090], [0.620, 0.885, 0.300], [0.400, 0.930, 0.300], [0.220, 0.949, 0.300], [0.068, 0.955, 0.036]], SIDE: [[4.458, 0.292, 0.050], [5.266, 0.400, 0.032], [4.906, 0.832, 0.062], [4.462, 0.812, 0.050]] };
/** Rounded outline moved outwards by d (parallel curve). */
function outline(C, d, seg = 10, step = 0.02) {
  const n = C.length, E = C.map((p, i) => { const q = C[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }), arcs = C.map((p, i) => {
    const a = E[(i + n - 1) % n], b = E[i], r = p[2], t0 = Math.atan2(-a[0], a[1]), turn = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]), k = r * Math.tan(turn / 2), c = [p[0] - a[0] * k - a[1] * r, p[1] - a[1] * k + a[0] * r];
    return Array.from({ length: seg + 1 }, (_, j) => { const t = t0 + (turn * j) / seg; return [c[0] + (r + d) * Math.cos(t), c[1] + (r + d) * Math.sin(t)]; }); });
  const out = []; arcs.forEach((A, i) => { out.push(...A); const p = A.at(-1), q = arcs[(i + 1) % n][0], m = Math.max(1, OUT_STEPS(C, i, step)); for (let j = 1; j < m; j++) out.push([lerp(p[0], q[0], j / m), lerp(p[1], q[1], j / m)]); });
  return out;
}
const OUT_STEPS = (C, i, step) => { const p = C[i], q = C[(i + 1) % C.length]; return Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step); };   // independent of d, so every ring has the same points

/** Removes from a part everything inside a convex polygon seen along the pane's axis, within `deep` of its glass. */
function cut(pt, poly, uvw, deep) {
  const P = Array.from(pt.P), N = Array.from(pt.N), I = [], H = poly.map((a, i) => { const b = poly[(i + 1) % poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return (u, v) => ((b[0] - a[0]) * (v - a[1]) - (b[1] - a[1]) * (u - a[0])) / l; });
  const u0 = Math.min(...poly.map((p) => p[0])), u1 = Math.max(...poly.map((p) => p[0])), v0 = Math.min(...poly.map((p) => p[1])), v1 = Math.max(...poly.map((p) => p[1]));
  const loc = (i) => uvw(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); let hit = 0;
  const mix = (a, b, t) => { for (let k = 0; k < 3; k++) P.push(lerp(P[a * 3 + k], P[b * 3 + k], t)); N.push(...norm([0, 1, 2].map((k) => lerp(N[a * 3 + k], N[b * 3 + k], t)))); return P.length / 3 - 1; };
  const fan = (q) => { for (let i = 1; i < q.length - 1; i++) { const p = [q[0], q[i], q[i + 1]].map((k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]); if (Math.hypot(...cross(sub(p[1], p[0]), sub(p[2], p[0]))) > 1e-9) I.push(q[0], q[i], q[i + 1]); } };
  for (let t = 0; t < pt.I.length; t += 3) {
    const T = [pt.I[t], pt.I[t + 1], pt.I[t + 2]], L = T.map(loc);
    if (L.every((q) => q === null) || L.some((q) => q === null || Math.abs(q[2]) > deep) || Math.max(...L.map((q) => q[0])) < u0 || Math.min(...L.map((q) => q[0])) > u1 || Math.max(...L.map((q) => q[1])) < v0 || Math.min(...L.map((q) => q[1])) > v1 || H.some((h) => L.every((q) => h(q[0], q[1]) <= 0))) { I.push(...T); continue; }
    let inside = T; const left = [];
    for (const h of H) {
      const d = inside.map((i) => { const q = loc(i); return h(q[0], q[1]); }), a = [], b = [];
      inside.forEach((i, k) => { const j = (k + 1) % inside.length; (d[k] >= 0 ? a : b).push(i); if ((d[k] >= 0) !== (d[j] >= 0)) { const m = mix(i, inside[j], d[k] / (d[k] - d[j])); a.push(m); b.push(m); } });
      if (b.length > 2) left.push(b); inside = a; if (a.length < 3) break;
    }
    if (inside.length < 3) { I.push(...T); continue; }
    hit++; left.forEach(fan);
  }
  return { part: { ...pt, P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 }, hit };
}
/** Grid of glTF points as a part; smooth normals; closed along the rows or not; `out(p)`: direction the faces must look at. */
function sheet(rows, closed, out) {
  const n = rows[0].length, P = rows.flat(2), I = [], N = new Float32Array(P.length), m = closed ? n : n - 1; let flip = 0; const F = [];
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < m; k++) { const a = i * n + k, b = i * n + ((k + 1) % n), c = a + n, d = b + n; for (const t of [[a, b, d], [a, d, c]]) { const [p, q, r] = t.map((x) => P.slice(x * 3, x * 3 + 3)), f = cross(sub(q, p), sub(r, p)); if (Math.hypot(...f) < 1e-12) continue; flip += dot(f, out(p)); F.push([t, f]); } }
  const s = flip < 0 ? -1 : 1; for (const [t, f] of F) { I.push(...(s > 0 ? t : [t[0], t[2], t[1]])); for (const v of t) for (let k = 0; k < 3; k++) N[v * 3 + k] += f[k] * s; }
  for (let i = 0; i < N.length; i += 3) N.set(norm([N[i], N[i + 1], N[i + 2]]), i);
  return { P: new Float32Array(P), N, I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 };
}
const join = (list) => { const P = [], N = [], I = []; for (const q of list) { const o = P.length / 3; for (const x of q.P) P.push(x); for (const x of q.N) N.push(x); for (const i of q.I) I.push(i + o); } return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 }; };

/**
 * Closes the sculpted window openings, which reach outside the measured panes: over them and their sculpted rims the skin is redrawn as a thin plate held by
 * the hull around it and by the glass surfaces inside the panes (polar grid round the axis y = 0.25). The hull triangles under it go.
 */
const SCULPTED = { FRONT: [[0.082, 0.468, 0.036], [0.930, 0.422, 0.050], [0.688, 0.928, 0.105], [0.068, 0.955, 0.036]], SIDE: [[4.566, 0.326, 0.050], [5.340, 0.437, 0.032], [4.958, 0.900, 0.062], [4.541, 0.872, 0.046]] };
function closeOpenings(fus) {
  const H = 0.011, AY = 0.25, T0 = 0.18, T1 = 1.80, Z0 = 4.38, Z1 = 5.80, nt = Math.round((T1 - T0) * 0.95 / H) + 1, nz = Math.round((Z1 - Z0) / H) + 1, th = (i) => lerp(T0, T1, i / (nt - 1)), zz = (j) => lerp(Z0, Z1, j / (nz - 1)), n = nt * nz;
  const inside = (poly, u, v) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [d, e] = poly[j]; if ((b > v) !== (e > v) && u < ((d - a) * (v - b)) / (e - b) + a) c = !c; } return c; };
  const old = [outline(SCULPTED.FRONT, 0.060), outline(SCULPTED.SIDE, 0.080)], now = [outline(OUT.FRONT, -0.012), outline(OUT.SIDE, -0.012)], wide = [outline(SCULPTED.FRONT, 0.130), outline(SCULPTED.SIDE, 0.130)], gone = new Uint8Array(fus.I.length / 3), extra = [], edges = border(fus);
  for (const s of [1, -1]) {
    const r = new Float64Array(n).fill(NaN), at = (x, y, z) => { const a = Math.atan2(x * s, y - AY); return [((a - T0) / (T1 - T0)) * (nt - 1), ((z - Z0) / (Z1 - Z0)) * (nz - 1), Math.hypot(x, y - AY)]; }, G = [];
    for (let t = 0; t < fus.I.length; t += 3) { const L = [0, 1, 2].map((k) => { const i = fus.I[t + k] * 3; return fus.P[i] * s < 0.02 ? null : at(fus.P[i], fus.P[i + 1], fus.P[i + 2]); }); if (L.some((l) => !l)) continue; G.push([t / 3, L]);
      const [a, b, c] = L, D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(D) < 1e-12) continue;
      for (let i = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))); i <= Math.min(nt - 1, Math.max(a[0], b[0], c[0])); i++) for (let j = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))); j <= Math.min(nz - 1, Math.max(a[1], b[1], c[1])); j++) {
        const p = ((b[1] - c[1]) * (i - c[0]) + (c[0] - b[0]) * (j - c[1])) / D, q = ((c[1] - a[1]) * (i - c[0]) + (a[0] - c[0]) * (j - c[1])) / D; if (p < -1e-6 || q < -1e-6 || p + q > 1 + 1e-6) continue;
        const v = p * a[2] + q * b[2] + (1 - p - q) * c[2], k = i * nz + j; if (!(r[k] >= v)) r[k] = v; } }
    const g = Float64Array.from(r), hole = []; for (let k = 0; k < n; k++) if (Number.isNaN(g[k])) hole.push(k);   // first a rough fill, to know where each cell lies
    for (const k of hole) g[k] = 1; const nb = (k) => { const i = Math.floor(k / nz), j = k % nz; return [i ? k - nz : k, i < nt - 1 ? k + nz : k, j ? k - 1 : k, j < nz - 1 ? k + 1 : k]; };
    for (let q = 0; q < 1500; q++) for (const k of hole) { let t = 0; for (const m of nb(k)) t += g[m]; g[k] = t / 4; }
    let free = new Uint8Array(n); const isHole = new Uint8Array(n); for (const k of hole) isHole[k] = 1;
    for (const e of edges) { const L = e.map((i) => at(fus.P[i * 3], fus.P[i * 3 + 1], fus.P[i * 3 + 2])); if (fus.P[e[0] * 3] * s < 0.05) continue; for (let q = 0; q <= 6; q++) { const i = Math.round(lerp(L[0][0], L[1][0], q / 6)), j = Math.round(lerp(L[0][1], L[1][1], q / 6)), k = i * nz + j; if (i >= 0 && j >= 0 && i < nt && j < nz && Math.abs(lerp(L[0][2], L[1][2], q / 6) - g[k]) < 0.05) isHole[k] ||= 2; } }   // hairline cracks
    for (let k = 0; k < n; k++) { const a = th(Math.floor(k / nz)), z = zz(k % nz), x = g[k] * Math.sin(a), y = AY + g[k] * Math.cos(a), F = z > 4.75 && a > 0.40 && x < 1.0 && Math.abs(z - FRONT.f(x, y)) < 0.13, W = x > 0.55 && Math.abs(x - SIDE.f(z, y)) < 0.13;
      if (F && y < 0.50 && x < 0.80) continue;                                             // the nose deck stays as it is
      if ((F && x > 0.30 && inside(old[0], x, y)) || (W && inside(old[1], z, y))) free[k] = 1;
      else if (isHole[k] && ((F && isHole[k] === 1 && x > 0.10 && inside(wide[0], x, y) && !inside(now[0], x, y)) || (W && inside(wide[1], z, y)))) free[k] = 2; }   // cracks of the sculpted skin around them
    for (let q = 0; q < 3; q++) { const m = Uint8Array.from(free); for (let k = 0; k < n; k++) if (free[k] === 2) for (const j of nb(k)) if (!m[j]) m[j] = 2; free = m; }
    // a hull triangle that goes takes every cell it covers with it
    const cell = (l) => { const i = Math.round(l[0]), j = Math.round(l[1]); return i >= 0 && j >= 0 && i < nt && j < nz ? i * nz + j : -1; }, out = [], base = Uint8Array.from(free);
    for (const [t, L] of G) if (L.every((l) => { const k = cell(l); return k >= 0 && base[k] && l[2] > g[k] - 0.10; })) { out.push(t); for (let a = 0; a <= 12; a++) for (let b = 0; a + b <= 12; b++) { const c = 12 - a - b, k = cell([0, 1].map((q) => (L[0][q] * a + L[1][q] * b + L[2][q] * c) / 12)); if (k >= 0 && !free[k]) free[k] = 1; } }
    // inside the panes the plate lies on the glass surface: r where the ray meets it
    const u = Float64Array.from(g), pin = new Uint8Array(n), void_ = new Uint8Array(n); for (const k of hole) void_[k] = 1;
    for (let k = 0; k < n; k++) if (free[k] || void_[k]) { const a = th(Math.floor(k / nz)), z = zz(k % nz), S = Math.sin(a), C = Math.cos(a);
      for (const [poly, f, P] of [[now[1], (q) => q * S - SIDE.f(z, AY + q * C), (q) => [z, AY + q * C]], [now[0], (q) => z - FRONT.f(q * S, AY + q * C), (q) => [q * S, AY + q * C]]]) {
        let lo = g[k] - 0.12, hi = g[k] + 0.12; if (f(lo) * f(hi) > 0) continue; const up = f(hi) > 0; for (let q = 0; q < 40; q++) { const m = (lo + hi) / 2; if ((f(m) > 0) === up) hi = m; else lo = m; }
        if (inside(poly, ...P(lo))) { u[k] = lo; pin[k] = 1; break; } } }
    // thin plate: least squares of the Laplacian over the free cells, conjugate gradients; a weak spring to the plain fill holds pieces with little support
    for (let k = 0; k < n; k++) if (free[k] || pin[k]) void_[k] = 0;   // left over: neither skin nor glass, no support for the plate
    const X = []; for (let k = 0; k < n; k++) if (free[k] && !pin[k]) X.push(k); const id = new Int32Array(n).fill(-1); X.forEach((k, i) => { id[k] = i; }); const E = 2e-4;
    for (let q = 0; q < 800; q++) for (const k of X) { let t = 0, m = 0; for (const j of nb(k)) if (!void_[j]) { t += u[j]; m++; } if (m) u[k] = t / m; }
    const plain = Float64Array.from(u);
    const rows = [...new Set(X.flatMap((k) => [k, ...nb(k)]))].filter((k) => !void_[k] && nb(k).every((m) => m !== k && !void_[m])), lap = (w) => rows.map((k) => { let t = -4 * w(k); for (const m of nb(k)) t += w(m); return t; });
    const back = (y) => { const o = new Float64Array(X.length); rows.forEach((k, i) => { if (id[k] >= 0) o[id[k]] -= 4 * y[i]; for (const m of nb(k)) if (id[m] >= 0) o[id[m]] += y[i]; }); return o; }, dotp = (a, b) => { let t = 0; for (let i = 0; i < a.length; i++) t += a[i] * b[i]; return t; };
    let R = back(lap((k) => u[k])).map((v) => -v), D = R.slice(), rr = dotp(R, R); const r0 = rr;
    for (let it = 0; it < 6000 && rr > r0 * 1e-14; it++) { const Q = back(lap((k) => (id[k] >= 0 ? D[id[k]] : 0))).map((v, i) => v + E * D[i]), al = rr / dotp(D, Q); X.forEach((k, i) => { u[k] += al * D[i]; }); R = R.map((v, i) => v - al * Q[i]); const r2 = dotp(R, R), be = r2 / rr; rr = r2; D = D.map((v, i) => R[i] + be * v); }
    for (const k of X) u[k] = Math.min(plain[k] + 0.025, Math.max(plain[k] - 0.025, u[k]));
    // the plate overlaps the rest of the hull by two cells
    for (const t of out) gone[t] = 1;
    let show = free; const ring = Uint8Array.from(free); for (let q = 0; q < 2; q++) { const m = Uint8Array.from(show); for (let k = 0; k < n; k++) if (show[k]) for (const j of nb(k)) if (!void_[j]) { m[j] = 1; if (!ring[j]) ring[j] = 2 + q; } show = m; }
    const pt = (k) => { const a = th(Math.floor(k / nz)), q = u[k] + (free[k] ? 0 : ring[k] === 3 ? -0.005 : 0.0003);   // the last row dives under the hull: no edge to be seen
      return [s * q * Math.sin(a), AY + q * Math.cos(a), zz(k % nz)]; }, vid = new Map(), P = [], N = [], I = [];
    const vert = (k) => { if (!vid.has(k)) { vid.set(k, P.length / 3); const [a, b, c, d] = nb(k).map(pt), m = norm(cross(sub(b, a), sub(d, c))), o = pt(k), q = m[0] * o[0] + m[1] * (o[1] - AY) >= 0 ? 1 : -1; P.push(...o); N.push(...m.map((v) => v * q)); } return vid.get(k); };
    for (let i = 0; i < nt - 1; i++) for (let j = 0; j < nz - 1; j++) { const k = i * nz + j, q = [k, k + nz, k + nz + 1, k + 1]; if (!q.every((m) => show[m] && !Number.isNaN(u[m]))) continue; if (q.some((m) => !free[m]) && Math.max(...q.map((m, i) => Math.abs(u[m] - u[q[(i + 1) % 4]]))) > 0.026) continue; const v = q.map(vert); I.push(...(s > 0 ? [v[0], v[2], v[1], v[0], v[3], v[2]] : [v[0], v[1], v[2], v[0], v[2], v[3]])); }
    { const f = cross(sub(P.slice(I[1] * 3, I[1] * 3 + 3), P.slice(I[0] * 3, I[0] * 3 + 3)), sub(P.slice(I[2] * 3, I[2] * 3 + 3), P.slice(I[0] * 3, I[0] * 3 + 3))); if (dot(f, N.slice(I[0] * 3, I[0] * 3 + 3)) < 0) for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; }
    extra.push({ P, N, I });
  }
  const I = []; for (let t = 0; t < gone.length; t++) if (!gone[t]) I.push(fus.I[t * 3], fus.I[t * 3 + 1], fus.I[t * 3 + 2]);
  console.log(`  sculpted window openings closed: ${gone.reduce((a, b) => a + b, 0)} hull triangles out, ${extra.reduce((a, e) => a + e.I.length / 3, 0)} in`);
  return { ...fus, ...join([{ P: fus.P, N: fus.N, I }, ...extra]) };
}

/**
 * Redraws the cockpit windows. Returns the cut fuselage, `skin` (frames and centre post, painted as the fuselage), `seal` (rubber),
 * `glass` (a part per pane, named as the sculpted ones) and `onGlass(s, x, y, off)`: a point on the front glass, off metres outside it.
 */
export function windshield(fus) {
  const CUT = 0.030, RIM = 0.036, SEAL = 0.009, skin = [], seal = [], glass = {}; fus = closeOpenings(fus); let body = fus;
  const panes = []; for (const s of [1, -1]) {
    panes.push({ name: `TRIPO_GLASS_FRONT_${s > 0 ? 'L' : 'R'}`, s, C: OUT.FRONT, G: FRONT, pt: (u, v, w = FRONT.f(u, v)) => [s * u, v, w], uvw: (x, y, z) => (z < 4.6 || x * s < -0.01 ? null : [x * s, y, z - FRONT.f(x * s, y)]), n: (u, v) => norm([-FRONT.du(u, v) * s, -FRONT.dv(u, v), 1]), out: () => [0.4 * s, 0.4, 1] });
    panes.push({ name: `TRIPO_GLASS_SIDE_${s > 0 ? 'L' : 'R'}`, s, C: OUT.SIDE, G: SIDE, pt: (u, v, w = SIDE.f(u, v)) => [s * w, v, u], uvw: (x, y, z) => (x * s < 0.4 ? null : [z, y, x * s - SIDE.f(z, y)]), n: (u, v) => norm([s, -SIDE.dv(u, v), -SIDE.du(u, v)]), out: () => [s, 0.3, 0.2] });
  }
  // depth of the skin under (u, v): the outermost sheet near the glass surface
  const probe = (q, pts, deep = 0.13) => {
    const T = []; for (let t = 0; t < fus.I.length; t += 3) { const L = [0, 1, 2].map((k) => { const i = fus.I[t + k] * 3; return q.uvw(fus.P[i], fus.P[i + 1], fus.P[i + 2]); }); if (L.some((l) => !l || Math.abs(l[2]) > deep)) continue; T.push(L); }
    return pts.map(([u, v]) => { let m = null; for (const [a, b, c] of T) { if (Math.max(a[0], b[0], c[0]) < u || Math.min(a[0], b[0], c[0]) > u || Math.max(a[1], b[1], c[1]) < v || Math.min(a[1], b[1], c[1]) > v) continue; const D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(D) < 1e-12) continue; const p = ((b[1] - c[1]) * (u - c[0]) + (c[0] - b[0]) * (v - c[1])) / D, r = ((c[1] - a[1]) * (u - c[0]) + (a[0] - c[0]) * (v - c[1])) / D, w = 1 - p - r; if (p < -1e-6 || r < -1e-6 || w < -1e-6) continue; const d = p * a[2] + r * b[2] + w * c[2]; if (m === null || Math.abs(d) < Math.abs(m)) m = d; } return m; });
  };
  const even = (d, n = 9, passes = 3) => { const N = d.length; let r = d.map((x, i) => { if (x !== null) return x; let a = i, b = i, k = 0; while (d[a] === null && k++ < N) a = (a + N - 1) % N; k = 0; while (d[b] === null && k++ < N) b = (b + 1) % N; return ((d[a] ?? 0) + (d[b] ?? 0)) / 2; });
    r = r.map((_, i) => { const w = []; for (let k = -n >> 1; k <= n >> 1; k++) w.push(r[(i + k + N) % N]); return w.sort((a, b) => a - b)[w.length >> 1]; }); for (let p = 0; p < passes; p++) r = r.map((_, i) => (r[(i + N - 2) % N] + 2 * r[(i + N - 1) % N] + 3 * r[i] + 2 * r[(i + 1) % N] + r[(i + 2) % N]) / 9); return r; };
  // nose deck in front of the glass: its height over the (extended) front glass surface, fitted over the sculpted wiper bumps
  const deckQ = { uvw: (x, y, z) => (z < 5.2 || Math.abs(x) > 0.75 ? null : [x, y, z - FRONT.f(Math.abs(x), y)]) }, dbase = (x, y) => { const a = Math.abs(x), b = y - 0.42; return [1, a, a * a, a ** 4, b, b * b, a * b, a * a * b]; };
  const deck = (() => {
    const pts = []; for (let y = 0.365; y < 0.456; y += 0.01) for (let x = -0.66; x < 0.67; x += 0.04) pts.push([x, y]);
    let S = probe(deckQ, pts, 0.2).map((d, i) => [dbase(...pts[i]), d]).filter((q) => q[1] !== null && q[1] > 0.004), c, n = 8; const all = S;
    for (let it = 0; it < 8; it++) { const A = Array.from({ length: n }, () => new Array(n + 1).fill(0)); for (const [b, d] of S) for (let r = 0; r < n; r++) { for (let k = 0; k < n; k++) A[r][k] += b[r] * b[k]; A[r][n] += b[r] * d; }
      for (let r = 0; r < n; r++) { let p = r; for (let k = r + 1; k < n; k++) if (Math.abs(A[k][r]) > Math.abs(A[p][r])) p = k; [A[r], A[p]] = [A[p], A[r]]; for (let k = 0; k < n; k++) if (k !== r) { const f = A[k][r] / A[r][r]; for (let q = r; q <= n; q++) A[k][q] -= f * A[r][q]; } }
      c = A.map((r, i) => r[n] / r[i]); S = all.filter(([b, d]) => Math.abs(b.reduce((t, v, k) => t + v * c[k], 0) - d) < [0.03, 0.02, 0.012][Math.min(it, 2)]); }
    console.log(`  nose deck: ${S.length} of ${all.length} samples within 12 mm of the fit`);
    return (x, y) => dbase(x, y).reduce((t, v, k) => t + v * c[k], 0);
  })(), soft = (d) => (d > 0.006 ? d : d < -0.006 ? 0 : ((d + 0.006) ** 2) / 0.024);   // the deck runs out onto the glass surface without a crease
  for (const q of panes) {
    const g0 = outline(q.C, 0), front = q.C === OUT.FRONT, rim = outline(q.C, RIM);
    let d = probe(q, rim);
    if (front) d = d.map((x, i) => { const [u, v] = rim[i]; return v < 0.50 && u < 0.70 ? soft(deck(u, v)) : u < 0.12 && v < 0.94 ? 0 : x; });   // beside the post the frame lies on the glass surface
    d = even(d, 7, 2);
    q.d = d; const at = (o, h) => outline(q.C, o).map(([u, v], i) => { const t = clamp01(o / RIM), b = q.pt(u, v, q.G.f(u, v) + d[i] * t), n = q.n(u, v); return add(b, mul(n, h)); });
    const f = q.out;
    skin.push(sheet([at(RIM, 0.0004), at(RIM - 0.003, 0.0026), at(RIM - 0.008, 0.0034), at(0.010, 0.0040), at(0.004, 0.0036), at(0.0012, 0.0024), at(0.0, -0.0004)], true, f));
    seal.push(sheet([at(0.0006, 0.0012), at(-0.0022, 0.0020), at(-SEAL + 0.002, 0.0016), at(-SEAL, -0.0006)], true, f));
    // the glass: rings shrinking to the middle, on the curved surface, 1 mm inside the frame
    const c = [0, 1].map((k) => g0.reduce((a, p) => a + p[k], 0) / g0.length), L = [1, 0.9, 0.75, 0.55, 0.35, 0.15, 0.0005];
    glass[q.name] = sheet(L.map((t) => g0.map(([u, v]) => { const a = c[0] + (u - c[0]) * t, b = c[1] + (v - c[1]) * t; return add(q.pt(a, b), mul(q.n(a, b), -0.0012)); })), true, f);
  }
  // centre post: one smooth cover between the two frames, rounded over the crease, from the nose deck to the crown
  {
    const inner = (y) => lerp(0.082, 0.068, (y - 0.468) / (0.955 - 0.468)) - RIM + 0.004, A = 0.052, rx = (x) => { const a = Math.abs(x); return a < A ? (a * a + A * A) / (2 * A) : a; }, Y0 = 0.432, Y1 = 0.998, ys = Array.from({ length: 58 }, (_, i) => lerp(Y0, Y1, i / 57)), xs = Array.from({ length: 13 }, (_, i) => lerp(-1, 1, i / 12));
    const w = (y) => lerp(inner(y), 0.076, Math.max(smooth(0.500, 0.450, y), smooth(0.925, 0.975, y))), ts = ys.map((y) => { if (y < 0.945) return 0; const h = probe(deckQ, xs.map((x) => [x * 0.06, y])).filter((x) => x !== null).sort((a, b) => a - b); return h.length ? h[h.length >> 1] : null; });
    let top = ts.map((x) => x ?? 0); for (let k = 0; k < 4; k++) top = top.map((_, i) => (top[Math.max(0, i - 1)] + 2 * top[i] + top[Math.min(57, i + 1)]) / 4);
    skin.push(sheet(ys.map((y, i) => xs.map((x) => { const X = x * w(y); return [X, y, FRONT.f(rx(X), y) + 0.0014 + (y < 0.5 ? soft(deck(X, y)) - (FRONT.f(rx(X), y) - FRONT.f(Math.abs(X), y)) * smooth(0.475, 0.455, y) : top[i]) - 0.004 * smooth(0.985, Y1, y)]; })), false, () => [0, 0.4, 1]));
    // apron under the frames: the deck over the sculpted bumps
    const XA = 0.40, ax = Array.from({ length: 41 }, (_, i) => lerp(-XA, XA, i / 40)), rimY = (x) => { const a = Math.abs(x); return a < 0.10 ? 0.449 : Math.min(0.449, 0.468 - (a - 0.082) * 0.05425 - RIM + 0.010); }, AY = 0.392;
    skin.push(sheet(Array.from({ length: 13 }, (_, i) => ax.map((x) => { const y = lerp(AY, rimY(x), i / 12), e = Math.max(smooth(0.402, AY, y), smooth(XA - 0.012, XA, Math.abs(x))); return [x, y, FRONT.f(Math.abs(x), y) + Math.max(0.0, deck(x, y)) + 0.0012 - 0.005 * e]; })), false, () => [0, 1, 0.6]));
    for (const s of [1, -1]) { const r = cut(body, [[-0.001, 0.400], [XA - 0.010, 0.400], [XA - 0.010, 0.440], [-0.001, 0.440]], (x, y, z) => (z < 5.2 ? null : [x * s, y, z - FRONT.f(Math.abs(x), y)]), 0.24); body = r.part; }
    for (const s of [1, -1]) { const poly = [[-0.001, 0.434], [0.058, 0.434], [0.058, 0.985], [-0.001, 0.985]], r = cut(body, poly, (x, y, z) => (z < 4.6 ? null : [x * s, y, z - FRONT.f(Math.abs(x), y)]), 0.16); body = r.part; }
  }
  for (const q of panes) { const r = cut(body, outline(q.C, CUT, 6, 9), q.uvw, 0.16); body = r.part; console.log(`  ${q.name}: hull cut (${r.hit} triangles), skin ${(1000 * Math.min(...q.d)).toFixed(0)}..${(1000 * Math.max(...q.d)).toFixed(0)} mm off the glass surface at the frame`); }
  return { body, skin: join(skin), seal: join(seal), glass, probeFront: (s, x, y) => probe(panes.find((p) => p.s === s && p.G === FRONT), [[x, y]])[0], onDeck: (s, x, y, off = 0) => [s * x, y + off * 0.8, FRONT.f(x, y) + soft(deck(x, y)) + off * 0.6],
    onGlass: (s, x, y, off = 0) => add([s * x, y, FRONT.f(x, y)], mul(norm([-FRONT.du(x, y) * s, -FRONT.dv(x, y), 1]), off)) };
}
