// Exterior model: windshield centre post of constant width. The traced panes round off their lower inner corner, and the hull
// carries a raised fold across it, so the post flared into a wide foot. make-cockpit.mjs redraws that corner (corner.json: per pane the
// polygon between the old and the new outline, glTF x/y, and the plane of the glass z = c0 + c1 |x| + c2 y). Here the hull round the corner is
// cut out along a convex outline and replaced by a smooth skin (thin-plate spline through the hull at the cut, position and UV, so the
// livery runs on) that ends on the new outline of the pane, and the pane is filled in. Every other triangle stays as it was.
// Usage: node tools/windshield-corner.mjs <EMB120ER dir> <preview dir>   (after make-cockpit.mjs; sim model in place, preview -> EMB120ER_final.gltf)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [, , simDir, previewDir] = process.argv;
const K = JSON.parse(readFileSync(join(previewDir, 'corner.json'), 'utf8')), [c0, c1, c2] = K.plane, ATTR = ['POSITION', 'NORMAL', 'TANGENT', 'TEXCOORD_0'], SIZE = [3, 3, 4, 2];
const off = (s, v) => v[2] - (c0 + c1 * s * v[0] + c2 * v[1]);   // height over the plane of the glass

/** Ear clipping of a simple polygon (x, y): index triples, counter-clockwise. */
function ears(P) {
  const area = P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0), I = P.map((_, i) => i), out = []; if (area < 0) I.reverse();
  const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  while (I.length > 3) {
    let best = -1, q = -Infinity;
    for (let i = 0; i < I.length; i++) {
      const [a, b, c] = [I[(i + I.length - 1) % I.length], I[i], I[(i + 1) % I.length]], A = P[a], B = P[b], C = P[c], w = cr(A, B, C); if (w < -1e-12) continue;
      if (I.some((k) => k !== a && k !== b && k !== c && cr(A, B, P[k]) > 1e-12 && cr(B, C, P[k]) > 1e-12 && cr(C, A, P[k]) > 1e-12)) continue;
      const score = w / (Math.hypot(C[0] - A[0], C[1] - A[1]) ** 2 + 1e-9); if (score > q) { q = score; best = i; }
    }
    if (best < 0) throw new Error('corner polygon could not be triangulated');
    out.push([I[(best + I.length - 1) % I.length], I[best], I[(best + 1) % I.length]]); I.splice(best, 1);
  }
  out.push(I); return out.filter(([a, b, c]) => Math.abs(cr(P[a], P[b], P[c])) > 1e-10);
}

/** Splits a convex polygon (full vertex rows) by f >= 0: [inside, outside]. */
function split(poly, f) {
  const d = poly.map(f), a = [], b = [];
  poly.forEach((v, i) => {
    const j = (i + 1) % poly.length, w = poly[j]; (d[i] >= 0 ? a : b).push(v);
    if ((d[i] >= 0) !== (d[j] >= 0)) { const t = d[i] / (d[i] - d[j]), m = v.map((x, k) => x + (w[k] - x) * t); a.push(m); b.push(m); }
  });
  return [a.length > 2 ? a : null, b.length > 2 ? b : null];
}
/** What is left of a convex polygon outside a convex region (half-spaces f >= 0); hit.n counts what was removed. */
function subtract(poly, region, hit) {
  let inside = poly; const out = [];
  for (const f of region) { const [i, o] = split(inside, f); if (!i) return [poly]; if (o) out.push(o); inside = i; }
  hit.n++; return out;
}

/** The cut round one pane, in s x / y: outline (counter-clockwise, its first five points are the skin side) and its half-spaces. */
function region(P) {
  const s = Math.sign(P.reduce((a, p) => a + p[0], 0)), Q = P.map((p) => [p[0] * s, p[1]]), n = Q.length / 2 + 1;   // corner.json: first end, new run, second end, old run reversed
  let neu = Q.slice(0, n); if (neu[0][1] < neu.at(-1)[1]) neu = neu.reverse();   // from the post down to the sill
  const top = neu[0][1], Z = [[0.062, top], [0.062, 0.450], [0.100, 0.422], [0.255, 0.388], [0.290, 0.400], [0.290, top]];
  return { s, Z, neu: [...neu, [0.290, neu.at(-1)[1] - 0.001]], half: [...Z.map((a, i) => { const b = Z[(i + 1) % Z.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return (v) => ((b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] * s - a[0])) / l; }), (v) => 0.3 - off(s, v), (v) => off(s, v) + 0.1] };
}
/** Points at even steps along a polyline, n + 1 of them. */
const along = (L, n) => { const c = [0]; for (let i = 1; i < L.length; i++) c.push(c[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); return Array.from({ length: n + 1 }, (_, k) => { const q = (c.at(-1) * k) / n; let i = 0; while (i < c.length - 2 && c[i + 1] < q) i++; const f = (q - c[i]) / (c[i + 1] - c[i]); return [0, 1].map((j) => L[i][j] + (L[i + 1][j] - L[i][j]) * f); }); };
/** Thin-plate spline through (x, y) -> several values; returns (x, y) -> values. */
function spline(X, Y) {
  const n = X.length, m = n + 3, U = (a, b) => { const r = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2; return r < 1e-18 ? 0 : r * Math.log(r); }, k = Y[0].length;
  const A = Array.from({ length: m }, (_, i) => [...Array.from({ length: m }, (_q, j) => (i < n && j < n ? U(X[i], X[j]) : i < n ? [1, ...X[i]][j - n] : j < n ? [1, ...X[j]][i - n] : 0)), ...(i < n ? Y[i] : Array(k).fill(0))]);
  for (let c = 0; c < m; c++) { let p = c; for (let i = c + 1; i < m; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i; [A[c], A[p]] = [A[p], A[c]]; for (let i = 0; i < m; i++) if (i !== c) { const f = A[i][c] / A[c][c]; if (f) for (let j = c; j < m + k; j++) A[i][j] -= f * A[c][j]; } }
  const W = A.map((r, i) => r.slice(m).map((v) => v / r[i]));
  return (q) => Array.from({ length: k }, (_, j) => X.reduce((t, x, i) => t + W[i][j] * U(q, x), W[n][j] + W[n + 1][j] * q[0] + W[n + 2][j] * q[1]));
}
/** The new skin round the corner: vertex rows and triangles. */
function patch({ s, Z, neu }, V, I) {
  // the hull as a height field near the cut
  const near = []; for (let t = 0; t < I.length; t += 3) { const T = [V[I[t]], V[I[t + 1]], V[I[t + 2]]]; if (T.every((v) => v[0] * s > -0.02 && v[0] * s < 0.38 && v[1] > 0.32 && v[1] < 0.62 && Math.abs(off(s, v)) < 0.35)) near.push(T); }
  const hull = (q) => { const r = []; for (const T of near) { const [a, b, c] = T, x = q[0] * s, D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(D) < 1e-12) continue; const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (q[1] - c[1])) / D, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (q[1] - c[1])) / D, w = 1 - u - v; if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue; r.push(a.map((_, i) => u * a[i] + v * b[i] + w * c[i])); } return r; };
  const edge = [along(Z.slice(0, 2), 12), along(Z.slice(1, 5), 48).slice(1), along([Z[4], neu.at(-1)], 12).slice(1)].flat(), cx = 0.17, cy = 0.48, X = [], Y = [];
  for (const [i, e] of edge.entries()) for (const g of [0, 0.012, 0.028]) {   // on the cut and twice outside it, where the hull is a single sheet
    if (g && (i % 3 || i > 60)) continue; const l = Math.hypot(e[0] - cx, e[1] - cy), q = [e[0] + ((e[0] - cx) / l) * g, e[1] + ((e[1] - cy) / l) * g], h = hull(q); if (h.length !== 1) continue; X.push(q); Y.push([h[0][2], h[0][10], h[0][11]]); }
  // the edge at the pane lies on the glass (2 mm proud), as the hull does along the rest of the sill
  const rim = along(neu, 24).slice(0, -1), fz = spline([...X, ...rim], [...Y.map((y) => [y[0]]), ...rim.map((q) => [c0 + c1 * q[0] + c2 * q[1] + 0.002])]), fuv = spline(X, Y.map((y) => y.slice(1))), f = (q) => [...fz(q), ...fuv(q)], N = 26, R = 8, bend = neu.reduce((m, p, i) => { const d = Math.hypot(p[0] - neu[0][0], p[1] - neu.at(-1)[1]); return d < m[0] ? [d, i] : m; }, [9, 0])[1], mid = [0.081, 0.436];
  const lo = [...along([Z[0], Z[1], mid], N), ...along([mid, Z[2], Z[3], Z[4]], N).slice(1)], up = [...along(neu.slice(0, bend + 1), N), ...along(neu.slice(bend), N).slice(1)], rows = [], tri = [];
  const tan = hull([0.03, 0.44])[0] || near[0][0], h = 5e-4;
  lo.forEach((a, i) => { for (let j = 0; j <= R; j++) {
    const q = [0, 1].map((k) => a[k] + ((up[i][k] - a[k]) * j) / R), [z, u, v] = f(q), gx = (f([q[0] + h, q[1]])[0] - f([q[0] - h, q[1]])[0]) / (2 * h), gy = (f([q[0], q[1] + h])[0] - f([q[0], q[1] - h])[0]) / (2 * h), l = Math.hypot(gx, gy, 1), n = [(-gx * s) / l, -gy / l, 1 / l];
    const d = tan[6] * n[0] + tan[7] * n[1] + tan[8] * n[2], t = [0, 1, 2].map((k) => tan[6 + k] - d * n[k]), m = Math.hypot(...t) || 1; rows.push([q[0] * s, q[1], z, ...n, ...t.map((x) => x / m), tan[9], u, v]); } });
  for (let i = 0; i < lo.length - 1; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; for (const t of [[a, b, b + 1], [a, b + 1, a + 1]]) { const [A, B, C] = t.map((k) => rows[k]), w = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(w) > 1e-10) tri.push(w > 0 ? t : [t[0], t[2], t[1]]); } }
  // how well the spline follows the hull where it was not asked: half way between the cut and the outer ring
  const e = edge.flatMap((p) => { const l = Math.hypot(p[0] - cx, p[1] - cy), q = [p[0] + ((p[0] - cx) / l) * 0.02, p[1] + ((p[1] - cy) / l) * 0.02], k = hull(q); if (k.length !== 1) return []; const g = f(q); return [[Math.abs(g[0] - k[0][2]), Math.hypot(g[1] - k[0][10], g[2] - k[0][11])]]; });
  console.log(`  skin: ${X.length} hull samples, ${tri.length} triangles, off the hull by ${(1000 * Math.max(...e.map((x) => x[0]))).toFixed(1)} mm / uv ${Math.max(...e.map((x) => x[1])).toFixed(5)} at the check points`);
  return { rows, tri };
}

function apply(src, dst) {
  const d = JSON.parse(readFileSync(`${src}.gltf`, 'utf8')), bin = readFileSync(join(src, '..', d.buffers[0].uri)), parts = [bin]; let size = bin.length;
  if (d.asset.extras?.windshieldCorner) { console.log('windshield corner already applied:', dst); return; }
  const read = (i) => { const a = d.accessors[i], v = d.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], o = (v.byteOffset || 0) + (a.byteOffset || 0); if (v.byteStride) throw new Error('interleaved glTF'); return new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + a.count * n * T.BYTES_PER_ELEMENT)); };
  const put = (arr, type, target, bounds) => {
    const pad = (4 - (size % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); size += pad; } const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type];
    d.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: b.length, target }); parts.push(b); size += b.length;
    const a = { bufferView: d.bufferViews.length - 1, componentType: arr instanceof Uint32Array ? 5125 : 5126, count: arr.length / n, type };
    if (bounds) { a.min = [0, 1, 2].map((k) => arr.reduce((m, x, i) => (i % 3 === k ? Math.min(m, x) : m), Infinity)); a.max = [0, 1, 2].map((k) => arr.reduce((m, x, i) => (i % 3 === k ? Math.max(m, x) : m), -Infinity)); }
    d.accessors.push(a); return d.accessors.length - 1; };
  const rows = (p) => { const A = ATTR.map((n) => read(p.attributes[n])); return Array.from({ length: A[0].length / 3 }, (_, i) => ATTR.flatMap((_n, k) => Array.from(A[k].subarray(i * SIZE[k], (i + 1) * SIZE[k])))); };
  const store = (p, V, I) => { let o = 0; ATTR.forEach((n, k) => { const a = new Float32Array(V.length * SIZE[k]); V.forEach((v, i) => { for (let j = 0; j < SIZE[k]; j++) a[i * SIZE[k] + j] = v[o + j]; }); o += SIZE[k]; p.attributes[n] = put(a, ['VEC3', 'VEC3', 'VEC4', 'VEC2'][k], 34962, k === 0); }); p.indices = put(new Uint32Array(I), 'SCALAR', 34963); };
  const prims = (name) => d.meshes[d.nodes.find((n) => n.name.startsWith(name)).mesh].primitives;
  const unit = (v) => { for (const a of [3, 6]) { const l = Math.hypot(v[a], v[a + 1], v[a + 2]) || 1; for (let k = 0; k < 3; k++) v[a + k] /= l; } v[9] = v[9] < 0 ? -1 : 1; return v; };
  const panes = Object.entries(K).filter(([n]) => n !== 'plane');

  for (const p of prims('TRIPO_FUSELAGE')) {
    const V = rows(p), I = Array.from(read(p.indices)), out = [], G = panes.map(([, P]) => region(P)), skin = G.map((g) => patch(g, V, I)); let cut = 0;
    for (let t = 0; t < I.length; t += 3) {
      const tri = [V[I[t]], V[I[t + 1]], V[I[t + 2]]]; let left = [tri]; const hit = { n: 0 };
      for (const g of G) if (g.half.every((f) => tri.some((v) => f(v) > 0))) left = left.flatMap((q) => subtract(q, g.half, hit));
      if (!hit.n) { out.push(I[t], I[t + 1], I[t + 2]); continue; }
      cut++;
      for (const q of left) { const b = V.length; q.forEach((v) => V.push(unit([...v]))); for (let i = 1; i < q.length - 1; i++) { const [a, e, f] = [q[0], q[i], q[i + 1]], u = [0, 1, 2].map((k) => e[k] - a[k]), w = [0, 1, 2].map((k) => f[k] - a[k]); if (Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-8) out.push(b, b + i, b + i + 1); } }
    }
    for (const k of skin) { const b = V.length; V.push(...k.rows); for (const t of k.tri) out.push(...t.map((i) => i + b)); }
    if (cut) { store(p, V, out); console.log(`windshield corner: ${cut} hull triangles cut, ${I.length / 3} -> ${out.length / 3}`); }
  }
  for (const [name, P] of panes) {
    const p = prims(name)[0], V = rows(p), I = []; { const { s, neu } = region(P), e = neu.at(-2), o = neu[Math.round(neu.length / 2)], q = neu[0], r = neu[3], J = Array.from(read(p.indices)), hit = { n: 0 };
      // the traced glass ran on under the fold: what lies behind the new skin (below the sill, beside the post) goes
      const box = [(v) => v[0] * s, (v) => v[1] - 0.36, (v) => 0.3 - off(s, v), (v) => off(s, v) + 0.1], sill = [(v) => e[1] + ((o[1] - e[1]) * (v[0] * s - e[0])) / (o[0] - e[0]) - v[1], (v) => 0.29 - v[0] * s, ...box], post = [(v) => q[0] + ((r[0] - q[0]) * (v[1] - q[1])) / (r[1] - q[1]) - v[0] * s, (v) => q[1] - v[1], ...box];
      const pnl = Math.hypot(-c1 * s, -c2, 1) || 1, pnx = (-c1 * s) / pnl, pny = -c2 / pnl, pnz = 1 / pnl;
      for (let t = 0; t < J.length; t += 3) {
        const T = [V[J[t]], V[J[t + 1]], V[J[t + 2]]];
        // Strip Tripo's melted wiper bump triangles (folded walls or raised > 8 mm off the glass plane)
        const ux = T[1][0] - T[0][0], uy = T[1][1] - T[0][1], uz = T[1][2] - T[0][2];
        const vx = T[2][0] - T[0][0], vy = T[2][1] - T[0][1], vz = T[2][2] - T[0][2];
        const fnx = uy * vz - uz * vy, fny = uz * vx - ux * vz, fnz = ux * vy - uy * vx, fl = Math.hypot(fnx, fny, fnz) || 1;
        const mc = [(T[0][0] + T[1][0] + T[2][0]) / 3, (T[0][1] + T[1][1] + T[2][1]) / 3, (T[0][2] + T[1][2] + T[2][2]) / 3];
        if ((fnx * pnx + fny * pny + fnz * pnz) / fl < 0.62 || Math.abs(off(s, mc)) > 0.008) continue;
        const n0 = hit.n, left = subtract(T, sill, hit).flatMap((x) => subtract(x, post, hit));
        if (hit.n === n0) { I.push(J[t], J[t + 1], J[t + 2]); continue; }
        for (const x of left) { const b = V.length; x.forEach((v) => V.push(unit([...v]))); for (let i = 1; i < x.length - 1; i++) I.push(b, b + i, b + i + 1); }
      }
      // Flatten remaining glass vertices cleanly onto K.plane with uniform plane normal
      for (const v of V) { v[2] = c0 + c1 * s * v[0] + c2 * v[1]; v[3] = pnx; v[4] = pny; v[5] = pnz; }
      console.log(`  ${name}: ${hit.n} pieces of old glass removed`); }
    const b = V.length;
    P.forEach((q) => { const v = V.slice(0, b).reduce((m, w) => { const e = Math.hypot(w[0] - q[0], w[1] - q[1], w[2] - q[2]); return e < m[0] ? [e, w] : m; }, [Infinity, null])[1]; V.push([q[0], q[1], q[2], ...v.slice(3)]); });
    const T = ears(P), nz = V[b][5] >= 0 ? 1 : -1; for (const [i, j, k] of T) I.push(...(nz > 0 ? [b + i, b + j, b + k] : [b + i, b + k, b + j])); store(p, V, I);
    console.log(`windshield corner: ${name} + ${T.length} triangles`);
  }
  d.asset.extras = { ...d.asset.extras, windshieldCorner: true }; const uri = `${dst.split(/[\\/]/).pop()}.bin`; d.buffers[0] = { uri, byteLength: size };
  writeFileSync(`${dst}.bin`, Buffer.concat(parts)); writeFileSync(`${dst}.gltf`, JSON.stringify(d));
}
apply(join(simDir, 'model', 'EMB120ER'), join(simDir, 'model', 'EMB120ER'));
apply(join(previewDir, 'EMB120ER'), join(previewDir, 'EMB120ER_final'));
