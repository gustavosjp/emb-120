// Hard-surface modelling helpers for the cockpit: rounded/chamfered prisms, bezels, lathes, tubes and plates with real cut-outs.
// Geometry is written in a face frame (u right, v up, w towards the viewer: right-handed as seen by the crew) and stored in glTF
// space. Every band between two rings has its own vertices, so chamfers stay crisp instead of being smoothed into each other.
import { toG, EYE } from '../dims.mjs';
import { add, sub, cross, norm } from './gltf.mjs';

/** Rounded rectangle, counter-clockwise; returns d => loop inset by d. N = 4 * (seg + 1) points. */
export const rectL = (u0, v0, u1, v1, r = 0.003, seg = 3) => (d = 0) => {
  const R = Math.max(r - d, 0.0002), a = [u0 + d, v0 + d, u1 - d, v1 - d], out = [];
  const c = [[a[2] - R, a[1] + R, -90], [a[2] - R, a[3] - R, 0], [a[0] + R, a[3] - R, 90], [a[0] + R, a[1] + R, 180]];
  for (const [cu, cv, a0] of c) for (let i = 0; i <= seg; i++) { const t = ((a0 + (90 * i) / seg) * Math.PI) / 180; out.push([cu + R * Math.cos(t), cv + R * Math.sin(t)]); }
  return out;
};
/** Octagon (square with cut corners), same point order and count as rectL with the same seg. */
export const octL = (u0, v0, u1, v1, c, seg = 7) => (d = 0) => {
  const k = Math.max(0.0002, c - d * 0.586), a = [u0 + d, v0 + d, u1 - d, v1 - d], out = [];
  for (const [p, q] of [[[a[2] - k, a[1]], [a[2], a[1] + k]], [[a[2], a[3] - k], [a[2] - k, a[3]]], [[a[0] + k, a[3]], [a[0], a[3] - k]], [[a[0], a[1] + k], [a[0] + k, a[1]]]]) for (let i = 0; i <= seg; i++) out.push([p[0] + ((q[0] - p[0]) * i) / seg, p[1] + ((q[1] - p[1]) * i) / seg]);
  return out;
};
/** Circle with the same point order as rectL (so a bezel can go from a square outside to a round opening). */
export const circL = (u, v, r, seg = 7) => (d = 0) => {
  const n = 4 * (seg + 1);
  return Array.from({ length: n }, (_, i) => { const t = -Math.PI / 4 + ((i - seg / 2) * 2 * Math.PI) / n; return [u + (r - d) * Math.cos(t), v + (r - d) * Math.sin(t)]; });
};

/** Throws when a face frame is left-handed in glTF space (its geometry would be inside out and culled). */
function right(F) {
  const o = toG(F.at(0, 0, 0)), [u, v, w] = [[1e-3, 0, 0], [0, 1e-3, 0], [0, 0, 1e-3]].map((d) => sub(toG(F.at(...d)), o)), c = cross(u, v);
  if (c[0] * w[0] + c[1] * w[1] + c[2] * w[2] < 0) throw new Error(`left-handed face: ${F.at}`);
}

// Detail by distance (v0.8.0): a round part gets only the sides whose chord error could be seen from the nearer pilot's eye.
const EYES = [-EYE.y, EYE.y].map((y) => [EYE.x, y, EYE.z]);
function sides(seg, r, p, least = 8) {   // p: A frame
  const d = Math.max(0.25, Math.min(...EYES.map((e) => Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2])))), e = Solid.K * d;
  return Math.min(seg, Math.max(Math.min(seg, least), e >= r ? 0 : Math.ceil(Math.PI / Math.acos(1 - e / r))));
}

export class Solid {
  static K = 0.00035;   // visible error, radians; make-cockpit.mjs raises it for the LOD1
  constructor() { this.P = []; this.N = []; this.UV = []; this.I = []; }
  get count() { return this.P.length / 3; }
  /** Smooth grid: rows of equal length (glTF points), closed along a row or not; normal = along-row x across-rows. */
  grid(rows, uvs, closed = true) {
    const n = rows[0].length, base = this.count, nor = rows.map((r) => r.map(() => [0, 0, 0]));
    const k1 = closed ? n : n - 1, tri = [];
    for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < k1; k++) {
      const k2 = (k + 1) % n, q = [[i, k], [i, k2], [i + 1, k2], [i + 1, k]];
      for (const [x, y, z] of [[0, 1, 2], [0, 2, 3]]) {
        const [a, b, c] = [q[x], q[y], q[z]], f = cross(sub(rows[b[0]][b[1]], rows[a[0]][a[1]]), sub(rows[c[0]][c[1]], rows[a[0]][a[1]]));
        if (Math.hypot(...f) < 1e-13) continue;
        for (const e of [a, b, c]) nor[e[0]][e[1]] = add(nor[e[0]][e[1]], f);
        tri.push([a, b, c]);
      }
    }
    rows.forEach((r, i) => r.forEach((p, k) => { this.P.push(...p); this.N.push(...norm(nor[i][k])); this.UV.push(...(typeof uvs === 'function' ? uvs(i, k) : uvs)); }));
    for (const t of tri) for (const [i, k] of t) this.I.push(base + i * n + k);
  }
  /** Convex cap (fan) over a loop of glTF points, counter-clockwise seen from outside. */
  cap(loop, uvs) {
    const base = this.count, m = loop.reduce((s, p) => add(s, p), [0, 0, 0]).map((x) => x / loop.length);
    let f = [0, 0, 0]; loop.forEach((p, k) => { f = add(f, cross(sub(p, m), sub(loop[(k + 1) % loop.length], m))); }); f = norm(f);
    loop.forEach((p, k) => { this.P.push(...p); this.N.push(...f); this.UV.push(...(typeof uvs === 'function' ? uvs(k) : uvs)); });
    for (let k = 1; k < loop.length - 1; k++) this.I.push(base, base + k, base + k + 1);
  }
  /** Prism on face F from w0 to w1 with a chamfered (or, with round > 1, rounded) top. `top(u, v)` gives the cap uv when textured. */
  prism(F, L, w0, w1, ch, uv, { top = null, round = 1, bottom = false } = {}) {
    right(F);
    if (round > 1) { const [a, b] = L(0)[0]; round = Math.max(2, Math.ceil(sides(round * 4, ch, F.at(a, b, w1), 8) / 4)); }
    const G = (loop, w) => loop.map(([u, v]) => toG(F.at(u, v, w)));
    const tuv = (loop) => (top ? (k) => top(...loop[k]) : uv);
    if (round === 1) {
      this.grid([G(L(0), w0), G(L(0), w1 - ch)], uv);
      const lo = L(0), hi = L(ch);
      this.grid([G(lo, w1 - ch), G(hi, w1)], top ? (i, k) => top(...(i ? hi[k] : lo[k])) : uv);
    } else {
      const rows = [G(L(0), w0)];
      for (let i = 0; i <= round; i++) { const t = (Math.PI / 2) * (i / round); rows.push(G(L(ch * (1 - Math.cos(t))), w1 - ch + ch * Math.sin(t))); }
      this.grid(rows, uv);
    }
    this.cap(G(L(ch), w1), tuv(L(ch)));
    if (bottom) this.cap(G(L(0), w0).reverse(), uv);
  }
  /** Bezel: outer loop, inner opening, raised to w1, its inner wall going down to -depth. */
  bezel(F, Lo, Li, w0, w1, ch, depth, uv, { top = null, inner = uv } = {}) {
    right(F);
    const R = (l, w) => l.map(([u, v]) => toG(F.at(u, v, w)));
    this.grid([R(Lo(0), w0), R(Lo(0), w1 - ch)], uv);
    this.grid([R(Lo(0), w1 - ch), R(Lo(ch), w1)], uv);
    const a = Lo(ch), b = Li(-ch);
    this.grid([R(a, w1), R(b, w1)], top ? (i, k) => top(...(i ? b[k] : a[k])) : uv);
    this.grid([R(b, w1), R(Li(0), w1 - ch)], inner);
    this.grid([R(Li(0), w1 - ch), R(Li(0), -depth)], inner);
  }
  /** Solid of revolution about w at (u, v): profile [[r, w], ...] going up/outwards-in; hard edges unless smooth. */
  lathe(F, u, v, prof, uv, { seg = 20, smooth = false, flutes = 0, cap = true, exact = false } = {}) {
    right(F); if (!exact) seg = sides(seg, Math.max(...prof.map((q) => q[0])), F.at(u, v, prof[0][1]), flutes ? 28 : 8); if (flutes) seg += seg % 2;
    const ring = ([r, w]) => Array.from({ length: seg }, (_, k) => { const t = (2 * Math.PI * k) / seg, q = flutes && k % 2 ? r * (1 - flutes) : r; return toG(F.at(u + q * Math.cos(t), v + q * Math.sin(t), w)); });
    if (smooth) this.grid(prof.map(ring), uv); else for (let i = 0; i < prof.length - 1; i++) this.grid([ring(prof[i]), ring(prof[i + 1])], uv);
    const last = prof[prof.length - 1]; if (cap && last[0] > 1e-4) this.cap(ring(last), uv);
  }
  /** Tube along A-frame points, radius r (number or per point), closed with domed ends. */
  tube(pts, r, uv, seg = 16, { caps = true, loop = false } = {}) {
    const g = pts.map(toG), n = g.length, rad = (i) => (Array.isArray(r) ? r[i] : r), rows = [];
    let side = null; seg = sides(seg, Math.max(...pts.map((_, i) => rad(i))), pts[n >> 1], 7);
    for (let i = 0; i < n; i++) {
      const t = norm(sub(g[loop ? (i + 1) % n : Math.min(n - 1, i + 1)], g[loop ? (i + n - 1) % n : Math.max(0, i - 1)]));
      if (!side) side = norm(Math.abs(t[1]) < 0.9 ? cross(t, [0, 1, 0]) : cross(t, [1, 0, 0]));
      side = norm(sub(side, t.map((x) => x * (side[0] * t[0] + side[1] * t[1] + side[2] * t[2]))));
      const b = cross(t, side);
      const ring = (c, q) => Array.from({ length: seg }, (_, k) => { const a = (2 * Math.PI * k) / seg; return add(c, add(side.map((x) => x * q * Math.cos(a)), b.map((x) => x * q * Math.sin(a)))); });
      const dome = (s) => (rad(i) < 0.006 ? [0.3, 0.78] : [0.15, 0.5, 0.8]).map((q) => ring(add(g[i], t.map((x) => x * s * rad(i) * Math.sqrt(1 - q * q) * 0.6)), rad(i) * q));
      if (caps && !loop && i === 0) rows.push(...dome(-1));
      rows.push(ring(g[i], rad(i)));
      if (caps && !loop && i === n - 1) rows.push(...dome(1).reverse());
    }
    if (loop) rows.push(rows[0]);
    this.grid(rows, uv);
  }
  /** Box between two A-frame corners with chamfered vertical/top edges, seen from above. */
  block(min, max, ch, uv, r = 0.004) {
    const F = { at: (u, v, w) => [v, u, w] };   // seen from above with the nose up: u = right, v = forward, w = up (right-handed)
    this.prism(F, rectL(min[1], min[0], max[1], max[0], r), min[2], max[2], ch, uv, { bottom: true });
  }
  /** Flat face u0..u1 x v0..v1 with rectangular cut-outs, `uvAt(u, v)` texturing, outer edge and cut-out walls `thick` deep. */
  plate(F, u0, v0, u1, v1, holes, uvAt, thick, edgeUv, outline = null, cell = 0) {   // outline: convex loop, counter-clockwise, that trims the rectangle
    const clip = (poly) => outline.reduce((P, a, i) => { const b = outline[(i + 1) % outline.length], side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), o = []; P.forEach((p, k) => { const r = P[(k + 1) % P.length], x = side(p), y = side(r); if (x >= -1e-12) o.push(p); if ((x > 1e-12 && y < -1e-12) || (x < -1e-12 && y > 1e-12)) { const t = x / (x - y); o.push([p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t, 0]); } }); return o; }, poly);
    const us = [...new Set([u0, u1, ...holes.flatMap((h) => [h[0], h[2]])])].sort((a, b) => a - b);
    const vs = [...new Set([v0, v1, ...holes.flatMap((h) => [h[1], h[3]])])].sort((a, b) => a - b);
    const inHole = (u, v) => holes.some((h) => u > h[0] && u < h[2] && v > h[1] && v < h[3]);
    const n = norm(sub(toG(F.at(0, 0, 1)), toG(F.at(0, 0, 0))));
    const quad = (a, b, c, d, nn, uv) => {
      if (outline) { const P = clip([a, b, c, d]), s = this.count; if (P.length < 3) return; for (const r of P) { this.P.push(...toG(F.at(...r))); this.N.push(...nn); this.UV.push(...(typeof uv === 'function' ? uv(r[0], r[1]) : uv)); } for (let k = 1; k < P.length - 1; k++) this.I.push(s, s + k, s + k + 1); return; }
      const s = this.count; for (const q of [a, b, c, d]) { this.P.push(...toG(F.at(...q))); this.N.push(...nn); this.UV.push(...(typeof uv === 'function' ? uv(q[0], q[1]) : uv)); } this.I.push(s, s + 1, s + 2, s, s + 2, s + 3); };
    for (let j = 0; j < vs.length - 1; j++) {
      let run = null;
      for (let i = 0; i < us.length; i++) {
        const solid = i < us.length - 1 && !inHole((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2);
        if (solid && run === null) run = us[i];
        if (!solid && run !== null && cell) {   // in small cells, so that a corner pulled inside the skin does not bend the lettering of the whole plate
          const n1 = Math.ceil((us[i] - run) / cell), n2 = Math.ceil((vs[j + 1] - vs[j]) / cell), U = (k) => run + ((us[i] - run) * k) / n1, V = (k) => vs[j] + ((vs[j + 1] - vs[j]) * k) / n2;
          for (let a = 0; a < n1; a++) for (let b = 0; b < n2; b++) quad([U(a), V(b), 0], [U(a + 1), V(b), 0], [U(a + 1), V(b + 1), 0], [U(a), V(b + 1), 0], n, uvAt);
          run = null;
        }
        if (!solid && run !== null) { quad([run, vs[j], 0], [us[i], vs[j], 0], [us[i], vs[j + 1], 0], [run, vs[j + 1], 0], n, uvAt); run = null; }
      }
    }
    const G = (l, w) => l.map(([u, v]) => toG(F.at(u, v, w)));
    const rim = outline || rectL(u0, v0, u1, v1, 0.0003, 1)(0); this.grid([G(rim, -thick), G(rim, 0)], edgeUv);
    for (const h of holes) { const l = rectL(...h, 0.0003, 1)(0); this.grid([G(l, 0), G(l, -thick)], edgeUv); }
  }
  /** Appends a raw glTF-space part { P, N, I } with one uv. */
  raw(part, uv) { const b = this.count; for (const x of part.P) this.P.push(x); for (const x of part.N) this.N.push(x); for (let i = 0; i < part.P.length / 3; i++) this.UV.push(uv[0], uv[1]); for (const i of part.I) this.I.push(b + i); }
}

/** Writes a Solid as node `name` at `originA` (A frame) under `parent`. */
export function addSolid(g, name, s, material, originA = [0, 0, 0], parent = null, parentOriginA = [0, 0, 0]) {
  const d = g.doc, o = toG(originA), node = { name, translation: toG(sub(originA, parentOriginA)), extensions: { ASOBO_unique_id: { id: name } } };
  if (s && s.I.length) {
    const n = s.count, P = new Float32Array(n * 3), T = new Float32Array(n * 4), min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) P[i * 3 + k] = s.P[i * 3 + k] - o[k];
      for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], P[i * 3 + k]); max[k] = Math.max(max[k], P[i * 3 + k]); }
      const N = [s.N[i * 3], s.N[i * 3 + 1], s.N[i * 3 + 2]], t = norm(Math.abs(N[1]) < 0.9 ? cross([0, 1, 0], N) : cross([1, 0, 0], N));
      T.set([...t, 1], i * 4);
    }
    const f = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength), big = n > 65535;
    const attributes = {
      POSITION: g.accessor(g.data(f(P), 34962), 5126, n, 'VEC3', { min, max }), NORMAL: g.accessor(g.data(f(new Float32Array(s.N)), 34962), 5126, n, 'VEC3'),
      TANGENT: g.accessor(g.data(f(T), 34962), 5126, n, 'VEC4'), TEXCOORD_0: g.accessor(g.data(f(new Float32Array(s.UV)), 34962), 5126, n, 'VEC2'),
    };
    const indices = g.accessor(g.data(f(big ? new Uint32Array(s.I) : new Uint16Array(s.I)), 34963), big ? 5125 : 5123, s.I.length, 'SCALAR');
    d.meshes.push({ name, primitives: [{ attributes, indices, material, mode: 4 }] }); node.mesh = d.meshes.length - 1; Object.defineProperty(node, 'solid', { value: s, enumerable: false, configurable: true });
  }
  d.nodes.push(node); const i = d.nodes.length - 1;
  if (parent === null) d.scenes[0].nodes.push(i); else (d.nodes[parent].children ||= []).push(i);
  return i;
}
