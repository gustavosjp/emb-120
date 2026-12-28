// The sim draws the interior model only while the exterior shows its first LOD: from farther away (exterior LOD1) the cockpit used to
// vanish behind an almost opaque windshield. This copies the big pieces of the interior's own LOD1 (panel, glareshield, pedestal,
// consoles, seats, lining, floor, overhead, yokes) into the exterior LOD1, frozen at rest, and gives that LOD the same clear glass as LOD0.
// Runs on the full exterior before tools/make-lods.mjs, which leaves the copy out of the near level.
// node tools/add-cockpit-proxy.mjs <exterior EMB120ER.gltf> <interior EMB120ER_INTERIOR_LOD1.gltf>
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [extPath, intPath] = process.argv.slice(2);
const E = JSON.parse(readFileSync(extPath, 'utf8')), I = JSON.parse(readFileSync(intPath, 'utf8'));
const eBinPath = join(dirname(extPath), E.buffers[0].uri), eBin = readFileSync(eBinPath), iBin = readFileSync(join(dirname(intPath), I.buffers[0].uri));
const KEEP = /^(CK_(MAIN_PANEL|WINDOWS|STATION_[LR]|LINING|GLARESHIELD|CONSOLE_[LR]|PEDESTAL|FLOOR|OVERHEAD)|YOKE_(WHEEL|COLUMN)_[LR]_MESH)$/;
if (E.nodes.some((n) => n.name?.startsWith('CKPROXY_'))) { console.log('cockpit proxy already there'); process.exit(0); }

// world matrices of the interior at rest (TRS only, column-major like glTF)
const mul = (a, b) => { const r = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let rr = 0; rr < 4; rr++) for (let k = 0; k < 4; k++) r[c * 4 + rr] += a[k * 4 + rr] * b[c * 4 + k]; return r; };
const local = (n) => {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
};
const world = new Map(), walk = (i, m) => { const w = mul(m, local(I.nodes[i])); world.set(i, w); for (const c of I.nodes[i].children || []) walk(c, w); };
for (const r of I.scenes[I.scene || 0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

const read = (ai) => { const a = I.accessors[ai], v = I.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], st = v.byteStride ? v.byteStride / T.BYTES_PER_ELEMENT : n, out = new T(a.count * n);
  const src = new T(iBin.buffer.slice(iBin.byteOffset + v.byteOffset + (a.byteOffset || 0), iBin.byteOffset + v.byteOffset + v.byteLength));
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = src[i * st + k]; return out; };
const chunks = [eBin]; let off = eBin.length;
const put = (ta, type, target, extra = {}) => {
  while (off % 4) { chunks.push(Buffer.alloc(1)); off++; }
  const b = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); E.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: b.length, target }); chunks.push(b); off += b.length;
  E.accessors.push({ bufferView: E.bufferViews.length - 1, componentType: ta instanceof Float32Array ? 5126 : ta instanceof Uint32Array ? 5125 : 5123, count: ta.length / { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type], type, ...extra });
  return E.accessors.length - 1;
};

// materials, textures and images of the interior, appended once each
const imgMap = new Map(), texMap = new Map(), matMap = new Map();
E.images ||= []; E.textures ||= []; E.samplers ||= []; E.materials ||= [];
if (!E.samplers.length) E.samplers.push({});
const tex = (ti) => { if (texMap.has(ti)) return texMap.get(ti); const s = I.textures[ti].source, uri = I.images[s].uri;
  if (!imgMap.has(uri)) { let k = E.images.findIndex((im) => im.uri === uri); if (k < 0) { E.images.push({ uri }); k = E.images.length - 1; } imgMap.set(uri, k); }
  E.textures.push({ sampler: 0, source: imgMap.get(uri) }); texMap.set(ti, E.textures.length - 1); return E.textures.length - 1; };
const remap = (o) => { if (!o || typeof o !== 'object') return o; const r = Array.isArray(o) ? [] : {}; for (const [k, v] of Object.entries(o)) r[k] = k === 'index' && typeof v === 'number' ? tex(v) : remap(v); return r; };
const mat = (mi) => { if (!matMap.has(mi)) { const m = remap(I.materials[mi]); m.name = 'CKPROXY_' + m.name; delete m.extensions; E.materials.push(m); matMap.set(mi, E.materials.length - 1); } return matMap.get(mi); };

let tris = 0, parts = 0; const group = { name: 'CKPROXY', extensions: { ASOBO_unique_id: { id: 'CKPROXY' } } };   // one node for all: make-cfgs.mjs hides it with the camera in the cockpit
I.nodes.forEach((n, ni) => {
  if (n.mesh == null || !KEEP.test(n.name)) return;
  const M = world.get(ni); if (!M) return;
  const prims = I.meshes[n.mesh].primitives.map((p) => {
    const P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL), cnt = P.length / 3, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < cnt; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
      for (let k = 0; k < 3; k++) { P[i * 3 + k] = M[k] * x + M[4 + k] * y + M[8 + k] * z + M[12 + k]; N[i * 3 + k] = M[k] * nx + M[4 + k] * ny + M[8 + k] * nz;
        min[k] = Math.min(min[k], P[i * 3 + k]); max[k] = Math.max(max[k], P[i * 3 + k]); }
      const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) N[i * 3 + k] /= l;
    }
    const attributes = { POSITION: put(P, 'VEC3', 34962, { min, max }), NORMAL: put(N, 'VEC3', 34962) };
    if (p.attributes.TANGENT != null) { const T = read(p.attributes.TANGENT); for (let i = 0; i < cnt; i++) { const v = [0, 1, 2].map((k) => M[k] * T[i * 4] + M[4 + k] * T[i * 4 + 1] + M[8 + k] * T[i * 4 + 2]), l = Math.hypot(...v) || 1; for (let k = 0; k < 3; k++) T[i * 4 + k] = v[k] / l; } attributes.TANGENT = put(T, 'VEC4', 34962); }
    if (p.attributes.TEXCOORD_0 != null) attributes.TEXCOORD_0 = put(read(p.attributes.TEXCOORD_0), 'VEC2', 34962);
    const idx = read(p.indices); tris += idx.length / 3;
    return { attributes, indices: put(idx, 'SCALAR', 34963), material: mat(p.material), mode: 4 };
  });
  E.meshes.push({ name: 'CKPROXY_' + n.name, primitives: prims });
  const name = 'CKPROXY_' + n.name; E.nodes.push({ name, mesh: E.meshes.length - 1, extensions: { ASOBO_unique_id: { id: name } } });
  (group.children ||= []).push(E.nodes.length - 1); parts++;
});
E.nodes.push(group); E.scenes[E.scene || 0].nodes.push(E.nodes.length - 1);
// the same clear windshield as the near model, so the cockpit shows through
for (const m of E.materials) if (m.name === 'EMB120_Glass') { m.pbrMetallicRoughness.baseColorFactor = [0.16, 0.20, 0.21, 0.38]; m.pbrMetallicRoughness.roughnessFactor = 0.02; delete m.pbrMetallicRoughness.baseColorTexture; m.pbrMetallicRoughness.metallicFactor = 0; }
const bin = Buffer.concat(chunks); E.buffers[0].byteLength = bin.length;
writeFileSync(eBinPath, bin); writeFileSync(extPath, JSON.stringify(E));
console.log(`cockpit proxy in ${extPath.split(/[\\/]/).pop()}: ${parts} parts, ${tris} triangles`);
