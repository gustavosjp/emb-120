// Envelope collision mesh: what stops a person walking round the airplane, and other objects [SDK 2024, Airframe Collision Meshes: a simple closed mesh that loosely follows the
// airplane, Invisible material with the Collision flag, in ALL LODs].
// Shells are cut from the near model's own surface, a few centimetres inside the skin, so that no collision face stands in front of something that can be clicked. The doors and
// the landing gear carry their own pieces and move with them; over the small service hatches there is a hole. Runs in the build, after both LODs exist: _preview stays without it.
// node tools/add-collision.mjs <EMB120ER.gltf> [<EMB120ER_LOD1.gltf> ...]
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const files = process.argv.slice(2), load = (f) => { const E = JSON.parse(readFileSync(f, 'utf8')); return { f, E, bin: readFileSync(join(dirname(f), E.buffers[0].uri)) }; };
const src = load(files[0]), mul = (q, v) => { const [x, y, z, w] = q, t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
/** Node -> chain of nodes from it up to the root. */
const chains = (E) => { const par = new Map(); E.nodes.forEach((n, i) => (n.children || []).forEach((c) => par.set(c, i))); return (i) => { const c = []; for (let k = i; k !== undefined; k = par.get(k)) c.push(E.nodes[k]); return c; }; };
const toWorld = (chain, p) => chain.reduce((v, n) => { if (n.scale) v = v.map((x, k) => x * n.scale[k]); if (n.rotation) v = mul(n.rotation, v); return v.map((x, k) => x + (n.translation?.[k] || 0)); }, p);
const toLocal = (chain, p) => [...chain].reverse().reduce((v, n) => { v = v.map((x, k) => x - (n.translation?.[k] || 0)); if (n.rotation) v = mul([-n.rotation[0], -n.rotation[1], -n.rotation[2], n.rotation[3]], v); return n.scale ? v.map((x, k) => x / n.scale[k]) : v; }, p);
/** Triangles (world, at rest) of the nodes whose name matches. */
function tris(re) {
  const { E, bin } = src, up = chains(E), T = [];
  E.nodes.forEach((n, i) => {
    if (n.mesh == null || !re.test(n.name)) return; const ch = up(i);
    for (const p of E.meshes[n.mesh].primitives) {
      const A = E.accessors[p.attributes.POSITION], v = E.bufferViews[A.bufferView], st = v.byteStride || 12, o = (v.byteOffset || 0) + (A.byteOffset || 0), J = E.accessors[p.indices], w = E.bufferViews[J.bufferView], q = (w.byteOffset || 0) + (J.byteOffset || 0);
      const P = Array.from({ length: A.count }, (_, k) => toWorld(ch, [0, 4, 8].map((b) => bin.readFloatLE(o + k * st + b)))), I = (k) => (J.componentType === 5125 ? bin.readUInt32LE(q + k * 4) : bin.readUInt16LE(q + k * 2));
      for (let t = 0; t < J.count; t += 3) T.push([P[I(t)], P[I(t + 1)], P[I(t + 2)]]);
    }
  });
  if (!T.length) throw new Error(`collision: nothing matches ${re}`); return T;
}
/** Closed shell round T along `axis` through the given stations, `n` points round, `inset` metres inside the skin. Returns quads and end caps as triangles facing out. */
function shell(T, axis, stations, n, inset) {
  const o = [0, 1, 2].filter((k) => k !== axis), rings = [], out = [];
  for (const s of stations) {
    const seg = []; for (const t of T) { const c = []; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if ((a[axis] - s) * (b[axis] - s) < 0) { const f = (s - a[axis]) / (b[axis] - a[axis]); c.push(o.map((j) => a[j] + f * (b[j] - a[j]))); } } if (c.length === 2) seg.push(c); }
    if (!seg.length) continue;
    const pts = seg.flat(), lo = [0, 1].map((k) => Math.min(...pts.map((p) => p[k]))), hi = [0, 1].map((k) => Math.max(...pts.map((p) => p[k]))), c = [0, 1].map((k) => (lo[k] + hi[k]) / 2), h = [0, 1].map((k) => Math.max(0.004, (hi[k] - lo[k]) / 2));
    // directions are taken in the outline's own box, so that a thin wing is followed as well as a round hull; along each the outermost crossing counts
    const r = Array.from({ length: n }, (_, k) => { const a = (2 * Math.PI * (k + 0.5)) / n, d = [Math.cos(a) * h[0], Math.sin(a) * h[1]]; let best = NaN; for (const [p, q] of seg) { const e = [q[0] - p[0], q[1] - p[1]], g = [p[0] - c[0], p[1] - c[1]], den = d[0] * e[1] - d[1] * e[0]; if (Math.abs(den) < 1e-12) continue; const u = (g[0] * e[1] - g[1] * e[0]) / den, v = (g[0] * d[1] - g[1] * d[0]) / den; if (u > 0 && v >= 0 && v <= 1 && !(u <= best)) best = u; } return [d, best]; });
    const ok = r.map((q) => !Number.isNaN(q[1])); if (!ok.some(Boolean)) continue;
    const ring = r.map(([d, u], k) => { if (!ok[k]) { let a = 1, b = 1; while (!ok[(k - a + n) % n]) a++; while (!ok[(k + b) % n]) b++; u = (r[(k - a + n) % n][1] * b + r[(k + b) % n][1] * a) / (a + b); } const l = Math.hypot(...d) * u, m = Math.max(l * 0.35, l - inset) / l; const p = [0, 0, 0]; p[axis] = s; p[o[0]] = c[0] + d[0] * u * m; p[o[1]] = c[1] + d[1] * u * m; return p; });
    const mid = [0, 0, 0]; mid[axis] = s; mid[o[0]] = c[0]; mid[o[1]] = c[1]; rings.push({ ring, mid });
  }
  const face = (a, b, c, from) => { const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]), N = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], g = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3 - from[k]); return N[0] * g[0] + N[1] * g[1] + N[2] * g[2] < 0 ? [a, c, b] : [a, b, c]; };
  for (let i = 0; i + 1 < rings.length; i++) { const A = rings[i], B = rings[i + 1], from = A.mid.map((v, k) => (v + B.mid[k]) / 2); for (let k = 0; k < n; k++) { const j = (k + 1) % n; out.push([face(A.ring[k], B.ring[k], B.ring[j], from), face(A.ring[k], B.ring[j], A.ring[j], from)]); } }
  for (const [e, i] of [[rings[0], rings[1]], [rings.at(-1), rings.at(-2)]]) for (let k = 0; k < n; k++) out.push([face(e.mid, e.ring[k], e.ring[(k + 1) % n], i.mid)]);
  return out;
}
const span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n), box = ([x0, y0, z0], [x1, y1, z1]) => { const v = (i) => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0]; return [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]].map(([a, b, c, d]) => [[v(a), v(b), v(c)], [v(a), v(c), v(d)]]); };
const centre = (q) => { const p = q.flat(); return [0, 1, 2].map((k) => p.reduce((s, v) => s + v[k], 0) / p.length); }, inBox = (c, [a, b]) => c.every((v, k) => v > a[k] && v < b[k]);

const parts = [];   // [name, node that carries it or null, faces]
{
  const FWD = [[0.1, -0.60, 3.24], [2, 1.15, 4.07]], BAG = [[0.1, -0.42, -5.30], [2, 0.60, -4.02]];   // doorways
  const HOLES = [[[0.3, -0.66, 4.58], [2, -0.34, 4.90]], [[0.3, -0.9, 6.27], [2, -0.30, 6.93]], [[-2, -0.85, 6.06], [-0.3, -0.15, 6.79]], [[-0.45, -2, 5.95], [0.45, -0.75, 7.65]]];   // panel of the forward door, battery and hydraulic compartments, nose gear well
  const zs = [-10.0, -9.3, -8.5, -7.6, -6.7, -5.9, -5.30, -4.02, -3.0, -1.8, -0.6, 0.6, 1.8, 3.24, 4.07, 4.58, 4.90, 5.4, 5.8, 6.06, 6.27, 6.79, 6.93, 7.3, 7.65, 8.0, 8.3, 8.45];
  const hull = shell(tris(/^(TRIPO_(FUSELAGE|BELLY|SEAM_[LR]|GLASS_\w+)|FWD_DOOR_SKIN|BAG_DOOR_SKIN|ELEC_HATCH_SKIN|HYD_HATCH_SKIN)$/), 2, zs, 28, 0.04), at = (b) => hull.filter((q) => inBox(centre(q), b));
  parts.push(['HULL', null, hull.filter((q) => ![FWD, BAG, ...HOLES].some((b) => inBox(centre(q), b)))], ['FWD_DOOR', 'FWD_DOOR', at(FWD)], ['BAG_DOOR', 'BAG_DOOR_RAIL', at(BAG)]);
  parts.push(['FIN', null, shell(tris(/^(TRIPO_FIN|RUDDER\w*)$/), 1, [1.30, 1.45, 1.65, 1.9, 2.2, 2.6, 3.2, 3.8], 14, 0.03)]);
  for (const [t, s] of [['L', 1], ['R', -1]]) {
    const st = (a, b, n) => span(a, b, n).map((x) => x * s), fuel = [[-5.15, -2, -0.40], [-4.5, -0.42, 0.0]];
    parts.push([`WING_IN_${t}`, null, shell(tris(new RegExp(`^TRIPO_WING_IN_${t}$`)), 0, st(1.18, 2.90, 3), 16, 0.02)]);
    parts.push([`WING_OUT_${t}`, null, shell(tris(new RegExp(`^TRIPO_WING_OUT_${t}$`)), 0, [3.75, 4.45, 5.20, 6.4, 7.6, 8.8, 9.7].map((x) => x * s), 16, 0.02).filter((q) => !inBox(centre(q), fuel))]);
    parts.push([`TAIL_${t}`, null, shell(tris(new RegExp(`^(TRIPO_HT_${t}|ELEVATOR_${t}_MESH)$`)), 0, st(0.10, 3.40, 3), 14, 0.015)]);
    const well = [[2.9, -2, -1.05], [3.75, -0.55, 0.85]].map((p) => [p[0] * s, p[1], p[2]]), W = s > 0 ? well : [[well[1][0], well[0][1], well[0][2]], [well[0][0], well[1][1], well[1][2]]];
    parts.push([`NACELLE_${t}`, null, shell(tris(new RegExp(`^(TRIPO_NACELLE_${t}|COWL_${t}_SKIN|COWL_IN_${t}_SKIN|OIL_DOOR_${t}_SKIN)$`)), 2, [-1.10, -0.7, -0.2, 0.3, 0.85, 1.4, 1.8, 2.12], 20, 0.04).filter((q) => !inBox(centre(q), W))]);
    parts.push([`SPINNER_${t}`, null, shell(tris(new RegExp(`^SPINNER_${t}$`)), 2, [2.14, 2.4, 2.7, 2.95], 12, 0.02)]);
    parts.push([`GEAR_MAIN_${t}`, `GEAR_MAIN_${t}`, [...box([s * 3.295 - 0.26, -2.08, -0.88], [s * 3.295 + 0.26, -1.60, -0.40]), ...box([s * 3.295 - 0.08, -1.62, -0.72], [s * 3.295 + 0.08, -1.00, -0.45])]]);
  }
  parts.push(['GEAR_NOSE', 'GEAR_NOSE', [...box([-0.22, -2.08, 6.05], [0.22, -1.74, 6.38]), ...box([-0.06, -1.76, 6.15], [0.06, -1.10, 6.27])]]);
}

for (const f of files) {
  const { E, bin } = f === files[0] ? src : load(f), up = chains(E), chunks = [bin]; let off = bin.length, total = 0;
  if (E.nodes.some((n) => n.name?.startsWith('COLLISION_'))) { console.log('collision mesh already there'); continue; }
  const put = (ta, type, target, extra = {}) => { const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); E.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: b.length, target }); chunks.push(b); off += b.length; E.accessors.push({ bufferView: E.bufferViews.length - 1, componentType: ta instanceof Float32Array ? 5126 : 5123, count: ta.length / { SCALAR: 1, VEC2: 2, VEC3: 3 }[type], type, ...extra }); return E.accessors.length - 1; };
  E.materials.push({ name: 'EMB120_Collision', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 1 }, extensions: { ASOBO_material_invisible: { enabled: true }, ASOBO_tags: { tags: ['Collision'] } } });
  const material = E.materials.length - 1; E.extensionsUsed = [...new Set([...(E.extensionsUsed || []), 'ASOBO_material_invisible', 'ASOBO_tags'])];
  for (const [id, carrier, faces] of parts) {
    const k = carrier ? E.nodes.findIndex((n) => n.name === carrier) : -1, ch = k >= 0 ? up(k) : []; if (!faces.length) throw new Error(`collision: ${id} is empty`);
    const T = faces.flat(), P = new Float32Array(T.length * 9), N = new Float32Array(T.length * 9), min = [9e9, 9e9, 9e9], max = [-9e9, -9e9, -9e9];
    T.forEach((t, i) => { const q = t.map((p) => toLocal(ch, p)), u = q[1].map((v, j) => v - q[0][j]), w = q[2].map((v, j) => v - q[0][j]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; q.forEach((p, j) => p.forEach((v, c) => { P[i * 9 + j * 3 + c] = v; N[i * 9 + j * 3 + c] = l === 1 && !n.some(Boolean) ? +(c === 1) : n[c] / l; min[c] = Math.min(min[c], Math.fround(v)); max[c] = Math.max(max[c], Math.fround(v)); })); });
    const name = `COLLISION_${id}`, I = Uint16Array.from({ length: T.length * 3 }, (_, i) => i); total += T.length;
    E.meshes.push({ name, primitives: [{ attributes: { POSITION: put(P, 'VEC3', 34962, { min, max }), NORMAL: put(N, 'VEC3', 34962), TEXCOORD_0: put(new Float32Array(T.length * 6), 'VEC2', 34962) }, indices: put(I, 'SCALAR', 34963), material, mode: 4 }] });
    E.nodes.push({ name, mesh: E.meshes.length - 1, extensions: { ASOBO_unique_id: { id: name } } }); const me = E.nodes.length - 1;
    if (k >= 0) (E.nodes[k].children ||= []).push(me); else E.scenes[E.scene || 0].nodes.push(me);
  }
  const all = Buffer.concat(chunks); E.buffers[0].byteLength = all.length; writeFileSync(join(dirname(f), E.buffers[0].uri), all); writeFileSync(f, JSON.stringify(E));
  console.log(`collision mesh in ${f.split(/[\\/]/).pop()}: ${parts.length} parts, ${total} triangles`);
}
