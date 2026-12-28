// Small parts of the airframe measured on photos of a real EMB-120, in glTF metres: x left, y up, z forward.
const sub = (a, b) => a.map((v, k) => v - b[k]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const pack = (P, N, I) => ({ P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 });

/** Flat-shaded triangle soup. */
export class Soup {
  P = []; N = []; I = [];
  tri(a, b, c) { const n = unit(cross(sub(b, a), sub(c, a))); for (const p of [a, b, c]) { this.I.push(this.P.length / 3); this.P.push(...p); this.N.push(...n); } return this; }
  quad(a, b, c, d) { return this.tri(a, b, c).tri(a, c, d); }
  /** Prism between two outlines of the same length; `cap` closes the second one. */
  loft(A, B, cap = true) { const n = A.length; for (let k = 0; k < n; k++) this.quad(A[k], A[(k + 1) % n], B[(k + 1) % n], B[k]); if (cap) for (let k = 1; k < n - 1; k++) this.tri(B[0], B[k], B[k + 1]); return this; }
  /** Tube or rod from a to b. */
  rod(a, b, ra, rb = ra, seg = 18, caps = true) {
    const d = unit(sub(b, a)), u = unit(cross(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(d, u), ring = (c, r) => Array.from({ length: seg }, (_, k) => { const t = (2 * Math.PI * k) / seg; return c.map((q, i) => q + r * (Math.cos(t) * u[i] + Math.sin(t) * v[i])); });
    this.loft(ring(a, ra), ring(b, rb), caps); if (caps) { const r = ring(a, ra).reverse(); for (let k = 1; k < seg - 1; k++) this.tri(r[0], r[k], r[k + 1]); } return this;
  }
  part() { return pack(this.P, this.N, this.I); }
}

/** Cuts a part with planes [nx, ny, nz, d] (kept where n.p >= d). `hit` is inside all of them, `rest` the remainder; the cut follows the planes exactly. */
export function clipPart(part, planes) {
  let cur = []; const out = [];
  for (let t = 0; t < part.I.length; t += 3) cur.push([0, 1, 2].map((k) => { const i = part.I[t + k] * 3; return [...part.P.subarray(i, i + 3), ...part.N.subarray(i, i + 3)]; }));
  for (const [a, b, c, d] of planes) {
    const h = (p) => p[0] * a + p[1] * b + p[2] * c - d, next = [];
    for (const T of cur) {
      const H = T.map(h); if (H.every((v) => v >= 0)) { next.push(T); continue; } if (H.every((v) => v <= 0)) { out.push(T); continue; }
      const A = [], B = [];
      for (let k = 0; k < 3; k++) { const p = T[k], q = T[(k + 1) % 3], hp = H[k], hq = H[(k + 1) % 3]; (hp >= 0 ? A : B).push(p); if ((hp >= 0) !== (hq >= 0)) { const f = hp / (hp - hq), m = p.map((v, i) => v + (q[i] - v) * f); A.push(m); B.push(m); } }
      for (const [L, to] of [[A, next], [B, out]]) for (let k = 1; k < L.length - 1; k++) to.push([L[0], L[k], L[k + 1]]);
    }
    cur = next;
  }
  const of = (L) => { const P = [], N = [], I = []; for (const T of L) for (const p of T) { I.push(P.length / 3); P.push(p[0], p[1], p[2]); N.push(...unit(p.slice(3))); } return pack(P, N, I); };
  return { hit: of(cur), rest: of(out) };
}

/** Wall that closes the hole left by a cut-out piece: its open edges joined to a point `to` (their mean by default). */
export function wallOf(hit, to = null) {
  const id = new Map(), key = (i) => { const k = [0, 1, 2].map((q) => Math.round(hit.P[i * 3 + q] * 5000)).join(); if (!id.has(k)) id.set(k, [...hit.P.subarray(i * 3, i * 3 + 3)]); return k; }, E = new Map();
  for (let t = 0; t < hit.I.length; t += 3) { const K = [0, 1, 2].map((k) => key(hit.I[t + k])); for (let k = 0; k < 3; k++) { const a = K[k], b = K[(k + 1) % 3]; if (a === b) continue; if (E.has(b + '|' + a)) E.delete(b + '|' + a); else E.set(a + '|' + b, [a, b]); } }
  const L = [...E.values()].map((e) => e.map((k) => id.get(k))), c = to ?? [0, 1, 2].map((k) => L.reduce((s, e) => s + e[0][k] + e[1][k], 0) / (2 * L.length)), S = new Soup();
  for (const [a, b] of L) S.tri(b, a, c); return S.part();
}

/** Outermost point of the hull on a line along axis `ax` through (u, v), the two other coordinates in order; `sg` picks the side. */
export function skinAt(parts, ax, box) {
  const o = [0, 1, 2].filter((k) => k !== ax), T = [];
  for (const q of parts) for (let t = 0; t < q.I.length; t += 3) { const p = [0, 1, 2].map((k) => q.P.subarray(q.I[t + k] * 3, q.I[t + k] * 3 + 3)); if (o.every((k, j) => Math.max(...p.map((r) => r[k])) >= box[j][0] && Math.min(...p.map((r) => r[k])) <= box[j][1])) T.push(p); }
  return (sg, u, v) => {
    let best = null;
    for (const [a, b, c] of T) {
      const f = (p, q) => (p[o[0]] - u) * (q[o[1]] - v) - (p[o[1]] - v) * (q[o[0]] - u), wa = f(b, c), wb = f(c, a), wc = f(a, b), s = wa + wb + wc;
      if (Math.abs(s) < 1e-12 || Math.min(wa / s, wb / s, wc / s) < -1e-6) continue; const h = (wa * a[ax] + wb * b[ax] + wc * c[ax]) / s; if (h * sg > 0 && (best === null || h * sg > best * sg)) best = h;
    }
    if (best === null) throw new Error(`no skin at ${u}, ${v}`); return best;
  };
}

/** Printed plate: `at(a, b)` is the point at a = 0..1 left to right, b = 0..1 top to bottom; `box` its pixels in the decal sheet (1024 x 512, tools/make-decals.py). */
export function decal(at, [x0, y0, x1, y1], na = 6, nb = 6) {
  const S = new Soup(), uv = [];
  for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) { const c = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => [a / na, b / nb]); S.quad(...c.map(([a, b]) => at(a, b))); for (const k of [0, 1, 2, 0, 2, 3]) uv.push((x0 + (x1 - x0) * c[k][0]) / 1024, (y0 + (y1 - y0) * c[k][1]) / 512); }
  return Object.assign(S.part(), { uv });
}

/** Side of the wing-to-body fairing on side s: air outlet with its grille, two round lights, bulged cover. `skin(s, y, z)` gives x. Returns parts by finish. */
export function fairingSide(skin0, s) {
  // the sculpted fairing has hairline gaps at its seams: the nearest skin stands in
  const skin = (sg, y, z) => { for (let d = 0; d <= 0.12; d += 0.01) for (const [a, b] of d ? [[d, 0], [-d, 0], [0, d], [0, -d]] : [[0, 0]]) { try { return skin0(sg, y + a, z + b); } catch { } } throw new Error(`fairing: no skin near ${y}, ${z}`); };
  const at = (y, z, off = 0) => { const e = 0.01, x = skin(s, y, z), n = unit([1, -(skin(s, y + e, z) - skin(s, y - e, z)) / (2 * e), -(skin(s, y, z + e) - skin(s, y, z - e)) / (2 * e)]).map((v) => v * s); if (n[0] * s < 0) n.forEach((v, k) => (n[k] = -v)); return [x + n[0] * off, y + n[1] * off, z + n[2] * off]; };
  // behind the wing, where the trailing edge runs out on the fairing:
  // a smooth surface through the sculpted skin, just outside the highest point of it
  const Y0 = -0.825, Y1 = -0.545, Z0 = -1.98, Z1 = -1.56, F = 0.018;   // 0.10 further aft, clear of the trailing edge
  const surface = (Y0, Y1, Z0, Z1) => {
    const YC = (Y0 + Y1) / 2, ZC = (Z0 + Z1) / 2;
    const pts = []; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 14; j++) { const y = Y0 - 0.02 + ((Y1 - Y0 + 0.10) * i) / 12, z = Z0 - 0.02 + ((Z1 - Z0 + 0.04) * j) / 14; pts.push([y - YC, z - ZC, skin(s, y, z) * s]); }
    const f = ([u, v]) => [1, u, v, u * u, u * v, v * v], M = Array.from({ length: 6 }, () => Array(7).fill(0)); for (const p of pts) { const F = f(p); for (let a = 0; a < 6; a++) { for (let b = 0; b < 6; b++) M[a][b] += F[a] * F[b]; M[a][6] += F[a] * p[2]; } }
    for (let a = 0; a < 6; a++) { let p = a; for (let b = a; b < 6; b++) if (Math.abs(M[b][a]) > Math.abs(M[p][a])) p = b; [M[a], M[p]] = [M[p], M[a]]; for (let b = 0; b < 6; b++) if (b !== a) { const q = M[b][a] / M[a][a]; for (let k = a; k < 7; k++) M[b][k] -= q * M[a][k]; } }
    const c = M.map((r, a) => r[6] / r[a]), X = (y, z) => f([y - YC, z - ZC]).reduce((t, v, k) => t + v * c[k], 0), up = Math.max(...pts.map((p) => p[2] - X(p[0] + YC, p[1] + ZC))); fairingSide.lift = up; return (y, z) => X(y, z) + up;
  };
  const on = (fit) => (y, z, off = 0) => { const e = 0.01, x = fit(y, z), n = unit([1, -(fit(y + e, z) - fit(y - e, z)) / (2 * e), -(fit(y, z + e) - fit(y, z - e)) / (2 * e)]); return [s * (x + n[0] * off), y + n[1] * off, z + n[2] * off]; };
  const flat = on(surface(Y0, Y1, Z0, Z1));
  const metal = new Soup(), dark = new Soup(), core = new Soup(), white = new Soup();
  // raised patch over the skin, h high, following its curve
  const patch = (S, y0, y1, z0, z1, h, base = 0, to = flat) => {
    const ny = Math.max(1, Math.ceil((y1 - y0) / 0.05)), nz = Math.max(1, Math.ceil((z1 - z0) / 0.07)), g = (i, j, o) => to(y0 + ((y1 - y0) * i) / ny, z0 + ((z1 - z0) * j) / nz, o), q = (a, b, c, d) => (s > 0 ? S.quad(a, d, c, b) : S.quad(a, b, c, d));
    for (let i = 0; i < ny; i++) for (let j = 0; j < nz; j++) q(g(i, j, h), g(i, j + 1, h), g(i + 1, j + 1, h), g(i + 1, j, h));
    for (let j = 0; j < nz; j++) { q(g(0, j, base), g(0, j + 1, base), g(0, j + 1, h), g(0, j, h)); q(g(ny, j, h), g(ny, j + 1, h), g(ny, j + 1, base), g(ny, j, base)); }
    for (let i = 0; i < ny; i++) { q(g(i, 0, base), g(i, 0, h), g(i + 1, 0, h), g(i + 1, 0, base)); q(g(i, nz, h), g(i, nz, base), g(i + 1, nz, base), g(i + 1, nz, h)); }
  };
  // plate with rounded corners round the outlet, riveted steel frame, 13 bold vertical vanes with rounded ends over the fine heat exchanger; the label stands above the plate
  const face = (S, a, b, c, d, dir) => { const e = sub(b, a), f = sub(d, a), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (n[0] * dir[0] + n[1] * dir[1] + n[2] * dir[2] >= 0) S.quad(a, b, c, d); else S.quad(a, d, c, b); };
  const OUT = [s, 0, 0], loop = (y0, y1, z0, z1, rt, rb) => { const q = []; for (const [cy, cz, a0, r] of [[y1 - rt, z1 - rt, 0, rt], [y0 + rb, z1 - rb, 90, rb], [y0 + rb, z0 + rb, 180, rb], [y1 - rt, z0 + rt, 270, rt]]) for (let k = 0; k <= 4; k++) { const a = ((a0 + k * 22.5) * Math.PI) / 180; q.push([cy + r * Math.cos(a), cz + r * Math.sin(a)]); } 
    const out = []; for (let k = 0; k < q.length; k++) { const a = q[k], b = q[(k + 1) % q.length], n = k % 5 === 4 ? 5 : 1; for (let m = 0; m < n; m++) out.push([a[0] + ((b[0] - a[0]) * m) / n, a[1] + ((b[1] - a[1]) * m) / n]); } return out; };
  const ringOf = (S, A, B, h, hi, lo) => { for (let k = 0; k < A.length; k++) { const m = (k + 1) % A.length, P = (v, o) => flat(v[0], v[1], o), mid = [0, 1].map((c) => (A[k][c] + A[m][c]) / 2), away = [0, mid[0] - (Y0 + Y1) / 2, mid[1] - (Z0 + Z1) / 2];
    face(S, P(A[k], h), P(A[m], h), P(B[m], h), P(B[k], h), OUT); face(S, P(A[k], h), P(A[m], h), P(A[m], hi), P(A[k], hi), away); if (lo !== null) face(S, P(B[k], h), P(B[m], h), P(B[m], lo), P(B[k], lo), away.map((v) => -v)); } };
  const frame = loop(Y0, Y1, Z0, Z1, 0.028, 0.028), mouth = loop(Y0 + F, Y1 - F, Z0 + F, Z1 - F, 0.014, 0.014), plate = loop(Y0 - 0.018, Y1 + 0.052, Z0 - 0.018, Z1 + 0.018, 0.055, 0.03), line = loop(Y0 - 0.0215, Y1 + 0.0555, Z0 - 0.0215, Z1 + 0.0215, 0.0585, 0.0335);
  ringOf(white, plate, frame, 0.004, -0.05, null); ringOf(dark, line, plate, 0.0045, 0.002, null); ringOf(metal, frame, mouth, 0.017, 0.004, 0.005);
  const label = decal((a, b) => flat(Y1 + 0.098 - 0.034 * b, (Z0 + Z1) / 2 + s * 0.085 * (1 - 2 * a), 0.0055), [0, 0, 512, 102], 6, 2);   // ATENCAO / JATO DE AR QUENTE
  patch(dark, Y0 + F - 0.004, Y1 - F + 0.004, Z0 + F - 0.004, Z1 - F + 0.004, 0.005);
  for (let y = Y0 + F + 0.006; y < Y1 - F - 0.006; y += 0.0115) patch(core, y, y + 0.0022, Z0 + F, Z1 - F, 0.0062);          // heat exchanger behind the vanes
  for (let k = 1; k <= 13; k++) {
    const z = Z0 + F + ((Z1 - Z0 - 2 * F) * k) / 14, ys = [Y0 + F, Y0 + F + 0.05, (Y0 + Y1) / 2, Y1 - F - 0.03, Y1 - F - 0.012, Y1 - F], h = [0.0165, 0.0165, 0.0165, 0.0165, 0.013, 0.006], w = [0.0105, 0.0105, 0.0105, 0.0105, 0.007, 0.001];   // leaning aft, so the face is seen
    for (let i = 0; i < 5; i++) { const a = flat(ys[i], z, 0.0055), b = flat(ys[i + 1], z, 0.0055), c = flat(ys[i + 1], z + w[i + 1], h[i + 1]), d = flat(ys[i], z + w[i], h[i]); metal.quad(a, b, c, d); metal.quad(a, d, c, b); }
  }
  for (const [n, f] of [[9, (u) => [Y1 - F / 2, Z0 + 0.03 + (Z1 - Z0 - 0.06) * u]], [9, (u) => [Y0 + F / 2, Z0 + 0.03 + (Z1 - Z0 - 0.06) * u]], [4, (u) => [Y0 + 0.05 + (Y1 - Y0 - 0.10) * u, Z0 + F / 2]], [4, (u) => [Y0 + 0.05 + (Y1 - Y0 - 0.10) * u, Z1 - F / 2]]]) for (let k = 0; k < n; k++) { const v = f(k / (n - 1)); dark.rod(flat(...v, 0.016), flat(...v, 0.0185), 0.0036, 0.0028, 6); }
  for (let k = 0; k < 4; k++) { const v = [Y1 + 0.040, Z0 + 0.06 + ((Z1 - Z0 - 0.12) * k) / 3]; dark.rod(flat(...v, 0.003), flat(...v, 0.0052), 0.0045, 0.0045, 8); }
  // access panel aft of the outlet: rounded corners, a round lobe low forward for the light, the bulge at the top
  const PF = Z0 - 0.045, PA = PF - 0.55, lens = [-0.715, PF - 0.125], panel = on(surface(-0.85, -0.42, PA, PF));
  {
    const R = 0.055, LR = 0.122, top = -0.432, low = -0.735, round = (z) => { const d = Math.min(PF - z, z - PA); return d < R ? R - Math.sqrt(Math.max(0, R * R - (R - d) ** 2)) : 0; };
    const hi = (z) => top - round(z) - (s < 0 ? 0.125 * Math.max(0, PF - 0.13 - z) / 0.42 : 0),   // starboard the top edge falls towards the tail
      lo = (z) => { const u = (z - lens[1]) / LR, lobe = Math.abs(u) < 1 ? lens[0] - LR * Math.sqrt(1 - u * u) : 9, t = Math.max(0, Math.min(1, (lens[1] - z) / 0.21)), ease = -0.837 + (low + 0.837) * t * t * (3 - 2 * t); return z > lens[1] ? Math.min(lobe, hi(z)) : ease + round(z); };
    const n = 44, m = 10, zs = Array.from({ length: n + 1 }, (_, k) => PF - 0.55 * (1 - Math.cos((Math.PI * k) / n)) / 2), g = (k, i, o) => panel(lo(zs[k]) + ((hi(zs[k]) - lo(zs[k])) * i) / m, zs[k], o), q = (S, a, b, c, d) => (s > 0 ? S.quad(a, b, c, d) : S.quad(a, d, c, b));
    for (let k = 0; k < n; k++) for (let i = 0; i < m; i++) q(white, g(k, i, 0.004), g(k, i + 1, 0.004), g(k + 1, i + 1, 0.004), g(k + 1, i, 0.004));
    const ring = [...zs.map((z) => [hi(z), z]), ...zs.slice().reverse().map((z) => [lo(z), z])], c = [-0.60, PF - 0.27];
    for (let k = 0; k < ring.length; k++) {
      const a = ring[k], b = ring[(k + 1) % ring.length], out = (p, d) => { const l = Math.hypot(p[0] - c[0], p[1] - c[1]); return [p[0] + ((p[0] - c[0]) / l) * d, p[1] + ((p[1] - c[1]) / l) * d]; }, P = (v, o) => panel(v[0], v[1], o), a1 = out(a, 0.0035), b1 = out(b, 0.0035);
      for (const S of [dark]) { S.quad(P(a, 0.0045), P(b, 0.0045), P(b1, 0.0045), P(a1, 0.0045)); S.quad(P(a, 0.0045), P(a1, 0.0045), P(b1, 0.0045), P(b, 0.0045)); }
      white.quad(P(a1, 0.004), P(b1, 0.004), P(b1, -0.05), P(a1, -0.05)); white.quad(P(a1, 0.004), P(a1, -0.05), P(b1, -0.05), P(b1, 0.004));
    }
    for (const [y, z] of [[hi(PF - 0.17) - 0.02, PF - 0.17], [hi(PF - 0.37) - 0.02, PF - 0.37], [s < 0 ? -0.635 : -0.50, PA + 0.02], [s < 0 ? -0.695 : -0.65, PA + 0.02], [-0.715, PA + 0.12], [-0.715, PA + 0.27], [-0.55, PF - 0.02], [-0.825, PF - 0.125], [-0.50, PF - 0.02]]) dark.rod(panel(y, z, 0), panel(y, z, 0.0055), 0.006, 0.006, 10);
  }
  // joint of the fairing with the hull, on the edge the fairing has, and two sheet joints: a dark line and spaced screws on the fairing's side
  const joint = new Soup(), screws = new Soup();
  {
    const EDGE = [[1.42, -0.93], [1.34, -0.80], [1.22, -0.675], [1.0, -0.580], [0.8, -0.515], [0.6, -0.455], [0.4, -0.425], [0, -0.405], [-0.8, -0.403], [-1.6, -0.403], [-2.0, -0.405], [-2.4, -0.412], [-2.62, -0.437], [-2.85, -0.500], [-3.05, -0.570], [-3.2, -0.630], [-3.4, -0.700], [-3.58, -0.775]], path = [];
    for (let k = 0; k + 1 < EDGE.length; k++) { const [a, b, c, d] = [EDGE[Math.max(0, k - 1)], EDGE[k], EDGE[k + 1], EDGE[Math.min(EDGE.length - 1, k + 2)]], n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.06)); for (let i = 0; i < n; i++) { const u = i / n; path.push([0, 1].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u ** 3))); } } path.push(EDGE.at(-1));
    const top = (z) => path.reduce((m, v) => (Math.abs(v[0] - z) < Math.abs(m[0] - z) ? v : m))[1];
    // the hull's own side, from its constant section ahead of the wing: over the wing the outermost skin is the wing itself, so the lookup climbs to where the hull is
    const HY = Array.from({ length: 41 }, (_, k) => -1.0 + 0.02 * k), HX = HY.map((y) => { const L = [1.65, 1.75, 1.85, 1.95, 2.05].map((z) => { try { return skin0(s, y, z) * s; } catch { return NaN; } }).filter((v) => v === v).sort((a, b) => a - b); return L[L.length >> 1]; });
    const hull = (y) => { const u = Math.max(0, Math.min(39.999, (y + 1.0) / 0.02)), k = Math.floor(u); return HX[k] + (HX[k + 1] - HX[k]) * (u - k); }, near = (y, z, off) => { let x = hull(y) + 0.004, hit = false; for (let d = 0; d <= 0.10; d += 0.01) { let v; try { v = skin(s, y + d, z) * s; } catch { continue; } if (v < hull(y + d) + 0.045) { x = Math.max(x, v - hull(y + d) + hull(y)); hit = true; break; } } if (!hit && (z > 1.0 || z < -2.6)) { try { x = Math.max(x, skin(s, y, z) * s); } catch { } } const e = 0.01, m = (hull(y + e) - hull(y - e)) / (2 * e), l = Math.hypot(1, m); return [s * (x + off / l), y - (m * off) / l, z]; };
    // ribbon of width w along (z, y) points: the skin under it averaged over its neighbours, so that a step in the sculpted skin does not show
    const ribbon = (pts, w, off, shift, at) => { const N = pts.map((q, k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; return n[1] < -1e-6 ? n.map((v) => -v) : n; });
      const side = (o) => { const raw = pts.map((q, k) => at(q[1] + N[k][1] * o, q[0] + N[k][0] * o, off)); return raw.map((_, k) => [0, 1, 2].map((c) => { const L = raw.slice(Math.max(0, k - 1), k + 2).map((v) => v[c]); return k && k < raw.length - 1 ? L.reduce((u, v) => u + v, 0) / L.length : raw[k][c]; })); }, A = side(shift - w / 2), B = side(shift + w / 2);
      for (let k = 0; k + 1 < pts.length; k++) face(joint, A[k], A[k + 1], B[k + 1], B[k], OUT); };
    const screw = (y, z) => { if (z < -2.0 && z > -2.61 && y < -0.42) return; if (skin(s, y, z) * s > hull(y) + 0.25) return; const c = at(y, z, 0.0008), d = at(y, z, 0.0032); screws.rod(c, d, 0.0075, 0.0068, 6); joint.rod(at(y, z, 0.0030), at(y, z, 0.0036), 0.0030, 0.0030, 4); };
    ribbon(path, 0.0055, 0.0055, 0.004, near);
    const cuts = [[-1.42, -0.60], [-2.72, -0.93]]; for (const [z, y0] of cuts) { const y1 = top(z) - 0.005, n = Math.round((y1 - y0) / 0.05); ribbon(Array.from({ length: n + 1 }, (_, k) => [z, y1 + ((y0 - y1) * k) / n]), 0.004, 0.0030, 0, at); }
    let run = 0.07; for (let k = 1; k < path.length; k++) { const [a, b] = [path[k - 1], path[k]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (run + l >= 0.15 * 1 && run < 0.15) { const u = (0.15 - run) / l; if (u > 1) break; const n = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], s = n[1] < 0 ? 0.034 : -0.034; screw(a[1] + (b[1] - a[1]) * u + n[1] * s, a[0] + (b[0] - a[0]) * u + n[0] * s); run = -u * l; } run += l; }
    for (const [z, y0] of cuts) for (let y = top(z) - 0.09; y > y0; y -= 0.12) for (const o of [-0.024, 0.024]) screw(y, z + o);
  }
  const glass = {};
  for (const [name, y, z, R] of [['AFT', ...lens, 0.045], ['MID', -0.39, -1.27, 0.034], ['FWD', -0.36, 2.10, 0.026]]) {   // two emergency lights over and behind the wing, ice inspection light ahead of it
    const to = name === 'AFT' ? panel : at, c = to(y, z), n = unit(sub(to(y, z, 1), c)), p = (o) => c.map((v, k) => v + n[k] * o); metal.rod(p(-0.03), p(0.005), R * 1.28, R * 1.22, 28); dark.rod(p(0), p(0.0056), R, R, 28);
    glass[name] = { c: p(0.0056), n, R: R * 0.92 };
  }
  const bulge = []; { const [cy, cz, fw, af, hh] = s > 0 ? [-0.515, PF - 0.21, 0.10, 0.17, 0.050] : [-0.515, PF - 0.15, 0.085, 0.14, 0.040], c = panel(cy, cz), A = 20, B = 9; for (let b = 0; b <= B; b++) { const f = (Math.PI / 2) * (b / B); bulge.push(Array.from({ length: A }, (_, a) => { const t = (2 * Math.PI * a) / A, u = Math.cos(t), w = Math.sin(t) * (u < 0 ? 1 - 0.45 * u * u : 1); return [c[0] + s * (0.058 * Math.sin(f) - 0.012), c[1] + hh * w * Math.cos(f), c[2] + (u > 0 ? fw : af) * u * Math.cos(f)]; })); } }
  for (let b = 0; b < bulge.length - 1; b++) white.loft(...(s > 0 ? [bulge[b], bulge[b + 1]] : [bulge[b + 1], bulge[b]]), false);
  return { metal: metal.part(), dark: dark.part(), core: core.part(), white: white.part(), joint: joint.part(), screws: screws.part(), glass, label };
}
