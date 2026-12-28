// Minimal glTF 2.0 writer for the proxy model: standard float attributes (what the MSFS Blender exporter writes before packaging),
// ASOBO_unique_id on every node, textures through MSFT_texture_dds (the sim) or plain PNG (the browser preview).
// Geometry is given in the A frame (x fwd, y right, z up, metres) and converted to glTF (x left, y up, z fwd).
import { writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { toG } from '../dims.mjs';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/**
 * Triangle soup in the A frame. Every vertex carries a uv (a palette swatch, or a screen's 0..1) and an "outward hint" point: the
 * smooth normal is flipped where it points towards the hint (the part's local axis), so lofts come out with outward normals whatever
 * order their rings were written in. Faces are written so that they run counter-clockwise seen from where their normal points.
 */
export class Mesh {
  constructor() { this.p = []; this.uv = []; this.hint = []; this.tri = []; this.flat = []; }
  vertex(p, uv, hint) { this.p.push(p); this.uv.push(uv); this.hint.push(hint); return this.p.length - 1; }
  triangle(a, b, c) { this.tri.push([a, b, c]); }
  /** Rings of equal length (closed loops unless open=true) joined in order; optional fan caps at both ends. */
  loft(rings, uv, centres, { open = false, capStart = false, capEnd = false, skip = null } = {}) {
    const n = rings[0].length, base = this.p.length;
    rings.forEach((r, i) => r.forEach((q) => this.vertex(q, uv, centres[i])));
    const segs = open ? n - 1 : n;
    for (let i = 0; i < rings.length - 1; i++) {
      for (let k = 0; k < segs; k++) {
        if (skip && skip(i, k)) continue;
        const a = base + i * n + k, b = base + i * n + ((k + 1) % n), c = a + n, d = b + n;
        this.triangle(a, b, d); this.triangle(a, d, c);
      }
    }
    const cap = (ring, centre) => {
      const c = this.vertex(centre, uv, null), start = this.p.length;
      ring.forEach((q) => this.vertex(q, uv, null));
      for (let k = 0; k < n; k++) this.triangle(c, start + k, start + ((k + 1) % n));
      this.flat.push({ from: c, to: this.p.length, away: add(centre, sub(centre, centres[capStart && ring === rings[0] ? 1 : rings.length - 2])) });
    };
    if (capStart) cap(rings[0], centres[0]);
    if (capEnd) cap(rings[rings.length - 1], centres[centres.length - 1]);
  }
  /** Flat quad (corners in order around it) whose normal points towards `facing` (a point in front of it). */
  quad(c, uvs, facing) {
    const n0 = this.p.length;
    c.forEach((q, k) => this.vertex(q, Array.isArray(uvs[0]) ? uvs[k] : uvs, null));
    this.triangle(n0, n0 + 1, n0 + 2); this.triangle(n0, n0 + 2, n0 + 3);
    this.flat.push({ from: n0, to: n0 + 4, facing });
  }
  /** Axis-aligned box (A frame) from min to max. */
  box(min, max, uv) {
    const [x0, y0, z0] = min, [x1, y1, z1] = max, c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    const f = (pts) => { const m = pts.reduce((s, q) => add(s, q), [0, 0, 0]).map((v) => v / 4); this.quad(pts, uv, add(m, sub(m, c))); };
    f([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]); f([[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]]);
    f([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]); f([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]);
    f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]); f([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]]);
  }
  /** Cylinder between points a and b (radius r, seg sides, capped). */
  cylinder(a, b, r, uv, seg = 12) {
    this.frustum(a, b, r, r, uv, seg, true, true);
  }
  /** Tapered cylinder/frustum between a (radius r0) and b (radius r1). */
  frustum(a, b, r0, r1, uv, seg = 16, capStart = true, capEnd = true) {
    const ax = norm(sub(b, a)), t = norm(Math.abs(ax[2]) < 0.9 ? cross(ax, [0, 0, 1]) : cross(ax, [1, 0, 0])), s = cross(ax, t);
    const ring = (c, r) => Array.from({ length: seg }, (_, k) => {
      const an = (2 * Math.PI * k) / seg;
      return add(c, add(t.map((v) => v * r * Math.cos(an)), s.map((v) => v * r * Math.sin(an))));
    });
    this.loft([ring(a, r0), ring(b, r1)], uv, [a, b], { capStart, capEnd });
  }
  /** Torus centred at `center`, revolving around `axis`, with major radius `R` and tube radius `r` (ideal for aircraft tyres). */
  torus(center, axis, R, r, uv, majSeg = 28, minSeg = 14) {
    const ax = norm(axis), t = norm(Math.abs(ax[2]) < 0.9 ? cross(ax, [0, 0, 1]) : cross(ax, [1, 0, 0])), s = cross(ax, t);
    const rings = [], centres = [];
    for (let i = 0; i <= majSeg; i++) {
      const a = (2 * Math.PI * (i % majSeg)) / majSeg;
      const radDir = add(t.map((v) => v * Math.cos(a)), s.map((v) => v * Math.sin(a)));
      const ringC = add(center, radDir.map((v) => v * R));
      centres.push(ringC);
      rings.push(Array.from({ length: minSeg }, (_, k) => {
        const b = (2 * Math.PI * k) / minSeg;
        return add(ringC, add(radDir.map((v) => v * r * Math.cos(b)), ax.map((v) => v * r * Math.sin(b))));
      }));
    }
    this.loft(rings, uv, centres, { open: false, capStart: false, capEnd: false });
  }
  /** Smooth ellipsoid centred at `center` with semi-axes `[rx, ry, rz]` (A frame). */
  ellipsoid(center, rx, ry, rz, uv, uSeg = 16, vSeg = 12) {
    const rings = [], centres = [];
    for (let i = 1; i < vSeg; i++) {
      const phi = -Math.PI / 2 + (Math.PI * i) / vSeg;
      const cp = Math.cos(phi), sp = Math.sin(phi);
      centres.push([center[0], center[1], center[2] + rz * sp]);
      rings.push(Array.from({ length: uSeg }, (_, k) => {
        const th = (2 * Math.PI * k) / uSeg;
        return [center[0] + rx * cp * Math.cos(th), center[1] + ry * cp * Math.sin(th), center[2] + rz * sp];
      }));
    }
    // add poles as tiny rings for clean smooth cap
    const eps = 1e-4;
    const pole = (sign) => Array.from({ length: uSeg }, (_, k) => {
      const th = (2 * Math.PI * k) / uSeg;
      return [center[0] + rx * eps * Math.cos(th), center[1] + ry * eps * Math.sin(th), center[2] + sign * rz];
    });
    const allRings = [pole(-1), ...rings, pole(1)];
    const allCentres = [[center[0], center[1], center[2] - rz * 0.99], ...centres, [center[0], center[1], center[2] + rz * 0.99]];
    this.loft(allRings, uv, allCentres, { open: false, capStart: false, capEnd: false });
  }
  /** Tube swept along a polyline `pts` with per-point radius (number or array). */
  tube(pts, radii, uv, seg = 12, capStart = true, capEnd = true) {
    const rings = [];
    for (let i = 0; i < pts.length; i++) {
      const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
      const ax = norm(sub(next, prev));
      const t = norm(Math.abs(ax[2]) < 0.9 ? cross(ax, [0, 0, 1]) : cross(ax, [1, 0, 0])), s = cross(ax, t);
      const r = Array.isArray(radii) ? radii[i] : radii;
      rings.push(Array.from({ length: seg }, (_, k) => {
        const an = (2 * Math.PI * k) / seg;
        return add(pts[i], add(t.map((v) => v * r * Math.cos(an)), s.map((v) => v * r * Math.sin(an))));
      }));
    }
    this.loft(rings, uv, pts, { capStart, capEnd });
  }

  /** glTF arrays (positions/normals relative to `origin`, A frame). */
  build(origin = [0, 0, 0]) {
    const P = this.p.map((q) => toG(sub(q, origin)));
    const H = this.hint.map((h) => (h ? toG(sub(h, origin)) : null));
    const N = P.map(() => [0, 0, 0]);
    const flatSet = new Map();
    for (const f of this.flat) for (let i = f.from; i < f.to; i++) flatSet.set(i, f);
    // per-face normals in glTF space, accumulated on smooth vertices
    const faceN = this.tri.map(([a, b, c]) => cross(sub(P[b], P[a]), sub(P[c], P[a])));
    this.tri.forEach((t, i) => t.forEach((v) => { if (!flatSet.has(v)) N[v] = add(N[v], faceN[i]); }));
    for (let i = 0; i < P.length; i++) {
      const f = flatSet.get(i);
      if (f) {
        if (!f.n) {   // one normal per flat group: the sum of its triangles' normals, oriented consistently first
          let acc = [0, 0, 0], ref0 = null;
          for (const t of this.tri) {
            if (t[0] < f.from || t[0] >= f.to) continue;
            let fn = cross(sub(P[t[1]], P[t[0]]), sub(P[t[2]], P[t[0]]));
            if (Math.hypot(...fn) < 1e-14) continue;
            if (!ref0) ref0 = fn; else if (dot(fn, ref0) < 0) fn = fn.map((v) => -v);
            acc = add(acc, fn);
          }
          f.n = Math.hypot(...acc) > 0 ? norm(acc) : [0, 1, 0];
        }
        let n = f.n;
        const ref = f.facing ? toG(sub(f.facing, origin)) : toG(sub(f.away, origin));
        if (dot(n, sub(ref, P[i])) < 0) n = n.map((v) => -v);
        N[i] = n;
      } else {
        let n = Math.hypot(...N[i]) > 1e-12 ? norm(N[i]) : (H[i] ? norm(sub(P[i], H[i])) : [0, 1, 0]);
        if (H[i] && dot(n, sub(P[i], H[i])) < 0) n = n.map((v) => -v);
        if (!(Math.hypot(...n) > 0.5)) n = [0, 1, 0];
        N[i] = n;
      }
    }
    // winding: counter-clockwise seen from the side the (average) vertex normal points to
    const I = [];
    for (const [a, b, c] of this.tri) {
      const fn = cross(sub(P[b], P[a]), sub(P[c], P[a]));
      const vn = add(add(N[a], N[b]), N[c]);
      if (dot(fn, vn) >= 0) I.push(a, b, c); else I.push(a, c, b);
    }
    const T = N.map((n) => { const t = norm(Math.abs(n[1]) < 0.9 ? cross([0, 1, 0], n) : cross([1, 0, 0], n)); return [...t, 1]; });
    return { P, N, T, UV: this.uv, I };
  }
}

/** glTF document under construction (one buffer). */
export class Gltf {
  constructor(name) {
    this.name = name;
    this.doc = {
      asset: { version: '2.0', generator: 'EMB-120 proxy generator (tools/make-model.mjs)', extensions: { ASOBO_normal_map_convention: { tangent_space_convention: 'DirectX' } } },
      extensionsUsed: ['ASOBO_unique_id', 'ASOBO_normal_map_convention', 'MSFT_texture_dds'],
      scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], textures: [], images: [], samplers: [{}],
      accessors: [], bufferViews: [], buffers: [{ byteLength: 0, uri: `${name}.bin` }], animations: [],
    };
    this.chunks = []; this.length = 0; this.materialIndex = new Map();
  }
  data(buf, target) {
    const pad = (4 - (this.length % 4)) % 4;
    if (pad) { this.chunks.push(Buffer.alloc(pad)); this.length += pad; }
    this.doc.bufferViews.push({ buffer: 0, byteOffset: this.length, byteLength: buf.length, ...(target ? { target } : {}) });
    this.chunks.push(buf); this.length += buf.length;
    return this.doc.bufferViews.length - 1;
  }
  accessor(view, componentType, count, type, extra = {}) {
    this.doc.accessors.push({ bufferView: view, componentType, count, type, ...extra });
    return this.doc.accessors.length - 1;
  }
  texture(uri) {
    const d = this.doc;
    let i = d.images.findIndex((im) => im.uri === uri);
    if (i < 0) { d.images.push({ uri }); i = d.images.length - 1; d.textures.push({ sampler: 0, extensions: { MSFT_texture_dds: { source: i } } }); }
    return d.textures.findIndex((t) => t.extensions.MSFT_texture_dds.source === i);
  }
  /** Material by name (created once). */
  material(name, def) {
    if (this.materialIndex.has(name)) return this.materialIndex.get(name);
    this.doc.materials.push({ name, ...def });
    this.materialIndex.set(name, this.doc.materials.length - 1);
    return this.doc.materials.length - 1;
  }
  /** Adds `mesh` (A frame, relative to `origin`) as node `name` at `origin`, under `parent` (a node index) or the scene. */
  node(name, mesh, material, origin = [0, 0, 0], parent = null, parentOrigin = [0, 0, 0]) {
    const d = this.doc;
    const nodeDef = { name, translation: toG(sub(origin, parentOrigin)), extensions: { ASOBO_unique_id: { id: name } } };
    if (mesh && mesh.tri.length) {
      const g = mesh.build(origin);
      const f32 = (arr, w) => Buffer.from(new Float32Array(arr.flat()).buffer);
      const min = [0, 1, 2].map((k) => Math.min(...g.P.map((q) => q[k]))), max = [0, 1, 2].map((k) => Math.max(...g.P.map((q) => q[k])));
      const big = g.P.length > 65535;
      const ib = big ? Buffer.from(new Uint32Array(g.I).buffer) : Buffer.from(new Uint16Array(g.I).buffer);
      const attributes = {
        POSITION: this.accessor(this.data(f32(g.P), 34962), 5126, g.P.length, 'VEC3', { min, max }),
        NORMAL: this.accessor(this.data(f32(g.N), 34962), 5126, g.P.length, 'VEC3'),
        TANGENT: this.accessor(this.data(f32(g.T), 34962), 5126, g.P.length, 'VEC4'),
        TEXCOORD_0: this.accessor(this.data(f32(g.UV), 34962), 5126, g.P.length, 'VEC2'),
      };
      const indices = this.accessor(this.data(ib, 34963), big ? 5125 : 5123, g.I.length, 'SCALAR');
      d.meshes.push({ name, primitives: [{ attributes, indices, material, mode: 4 }] });
      nodeDef.mesh = d.meshes.length - 1;
    }
    d.nodes.push(nodeDef);
    const index = d.nodes.length - 1;
    if (parent === null) d.scenes[0].nodes.push(index); else (d.nodes[parent].children ||= []).push(index);
    return index;
  }
  /** Animation `name` on a node: keys at frames (24 fps, the sim's convention, 0..100), path rotation (quaternions) or translation. */
  animate(name, node, path, frames, values) {
    const input = this.accessor(this.data(Buffer.from(new Float32Array(frames.map((f) => f / 24)).buffer)), 5126, frames.length, 'SCALAR',
      { min: [frames[0] / 24], max: [frames[frames.length - 1] / 24] });
    const output = this.accessor(this.data(Buffer.from(new Float32Array(values.flat()).buffer)), 5126, frames.length, path === 'rotation' ? 'VEC4' : 'VEC3');
    this.doc.animations.push({ name, channels: [{ sampler: 0, target: { node, path } }], samplers: [{ input, output, interpolation: 'LINEAR' }] });
  }
  /** Writes <dir>/<name>.gltf + .bin; `imageMap` rewrites image uris (the preview uses PNG instead of DDS). */
  write(dir, imageMap = null) {
    const d = structuredClone(this.doc);
    d.buffers[0].byteLength = this.length;
    if (!d.animations.length) delete d.animations;
    // Source form for the SDK's SimObject asset group: plain PNG references; fspackagetool converts them and writes MSFT_texture_dds itself.
    if (!imageMap) imageMap = (uri) => `../texture/${uri.replace(/\.DDS$/i, '')}`;
    {
      d.images = d.images.map((im) => ({ uri: imageMap(im.uri) }));
      d.textures = d.textures.map((t) => ({ sampler: 0, source: t.extensions.MSFT_texture_dds.source }));
      d.extensionsUsed = d.extensionsUsed.filter((e) => e !== 'MSFT_texture_dds');
    }
    writeFileSync(`${dir}/${this.name}.gltf`, JSON.stringify(d, null, 1));
    writeFileSync(`${dir}/${this.name}.bin`, Buffer.concat(this.chunks));
    return { nodes: d.nodes.length, meshes: d.meshes.length, triangles: d.accessors.filter((a, i) => d.meshes.some((m) => m.primitives[0].indices === i)).reduce((s, a) => s + a.count / 3, 0), bytes: this.length, file: basename(`${dir}/${this.name}.gltf`) };
  }
}

/** Quaternion [x, y, z, w] for `deg` degrees about a unit axis given in the A frame. */
export function quatAxis(axisA, deg) {
  const a = norm(toG(axisA)), h = (deg * Math.PI) / 360;
  return [a[0] * Math.sin(h), a[1] * Math.sin(h), a[2] * Math.sin(h), Math.cos(h)];
}
export { sub, add, cross, norm, dot };
