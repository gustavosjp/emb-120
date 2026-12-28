// The sim gives every level of detail a vertex allowance that depends on its size on the screen, and swaps to the next level when a model is over it [SDK 2024, LOD Selection
// System: 250 000 vertices need 71 % (Ultra) to 200 % (Low) of the screen height, 1 000 000 need 141 % to 400 %]. The exterior had 2.4 million, so it dropped to the old procedural
// model with the camera beside the airplane, and even in the cockpit (Gustavo, 23/12/2026: white window frames, dark arch behind the cockpit, hatches and engines that did not open).
// This welds the vertices, removes the triangles that change nothing visible, and writes the farther levels from the SAME model: same shape, same paint, same moving parts.
// node tools/make-lods.mjs <folder with EMB120ER.gltf> [<output folder>]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MeshoptSimplifier as MS } from './preview/node_modules/meshoptimizer/index.js';
await MS.ready;

/** err: metres a surface may move; skin: the same for skins that carry seams, latches and prints a fraction of a millimetre above them; over: for those thin parts; small: parts smaller than this (m) disappear; drop: parts nobody sees from there. */
const CABIN = /^CABIN_/, ENGINE = /^ENGINE_[LR]_(IN|OUT)$/, RIVET = /RIVET/, FIXED = /^(COLLISION_|OIL_HIT_)|_HIT$/;
const SKIN = /_SKIN$|SCOOP|^TRIPO_(FUSELAGE|NACELLE|BELLY|WING|SEAM)/, OVER = /LINES|TRIM|LATCH|SEAM|PRINT|HOLE|BAND|SLOT|PLACARD|MARK|TEXT|_DECAL/, OUTLINE = /^LABEL_|^SERVICE_PANELS_|^FAIRING_DARK|^TAIL_CONE_|_LIP$|^OXY_PANEL_SEAL|^OXY_DOOR_(?!SKIN)|HATCH_(YELLOW|PLATES|METAL|BLACK)$/;   // OUTLINE: raised like OVER, thinned less strictly; without it the outlines of the service doors vanished under the thinned skin (23/12/2026)
export const LEVELS = [
  { name: 'EMB120ER', err: 0.0008, skin: 0.00012, over: 0.00006, engine: 0.0009, crease: 32, small: 0, drop: /^CKPROXY/ },
  { name: 'EMB120ER_LOD1', err: 0.0030, skin: 0.0006, over: 0.0003, engine: 0.0055, crease: 40, small: 0.012, drop: /(SILL|WELL|DOOR|EXHAUST|BAY).*RIVET/ },
  { name: 'EMB120ER_LOD2', err: 0.0090, skin: 0.0025, over: 0.0012, engine: 0.0300, crease: 50, small: 0.06, drop: /RIVET|SCREW|_LINES|HATCH_ARM|_SEAL$|SILL|PIPE|FUEL_(BASE|GRD|NEEDLE|DIAL)/ },
  { name: 'EMB120ER_LOD3', err: 0.0280, skin: 0.0280, over: 0.0200, engine: 0.1000, crease: 60, small: 0.25, drop: /^CKPROXY|RIVET|SCREW|_LINES|LATCH|HOLE|HATCH_(?!SKIN)|_BAY_|_SEAL$|SILL|PIPE|FUEL_|^ENGINE_|LINER|SHADOW|CABIN_(SEAT|BLACK|TRIM|SHELL|SEAM|ALU|RED|STRIP|PRINTS)|STEP_|WELL|HUBS|PLACARD|LENS_/ },
];
const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };

function reader(g, bin) {
  return (ai) => { const a = g.accessors[ai], v = g.bufferViews[a.bufferView], A = T[a.componentType], n = N[a.type], bytes = A.BYTES_PER_ELEMENT, st = v.byteStride || n * bytes, at = (v.byteOffset || 0) + (a.byteOffset || 0), out = new A(a.count * n);
    if (st === n * bytes) new Uint8Array(out.buffer).set(bin.subarray(at, at + out.byteLength)); else { const u = new Uint8Array(out.buffer); for (let i = 0; i < a.count; i++) u.set(bin.subarray(at + i * st, at + i * st + n * bytes), i * n * bytes); }
    return out; };
}
/** One vertex per place, paint coordinate, colour and smooth patch: normals closer than `crease` degrees become one. */
function weld(P, NN, U, C, I, crease) {
  const cos = Math.cos(crease * Math.PI / 180), head = new Map(), next = [], src = [], nx = [], sum = [], out = new Uint32Array(I.length);
  for (let k = 0; k < I.length; k++) {
    const t = k - k % 3, a = I[t], b = I[t + 1], c = I[t + 2], i = I[k];
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) + 1e-12;
    let key = `${Math.round(P[i * 3] * 2e4)},${Math.round(P[i * 3 + 1] * 2e4)},${Math.round(P[i * 3 + 2] * 2e4)},${Math.round(U[i * 2] * 16384)},${Math.round(U[i * 2 + 1] * 16384)}`;
    if (C) key += `,${Math.round(C[i * 3] * 63)},${Math.round(C[i * 3 + 1] * 63)},${Math.round(C[i * 3 + 2] * 63)}`;
    const n = [NN[i * 3], NN[i * 3 + 1], NN[i * 3 + 2]]; let j = head.get(key) ?? -1;
    for (; j >= 0; j = next[j]) if (nx[j][0] * n[0] + nx[j][1] * n[1] + nx[j][2] * n[2] >= cos) break;
    if (j < 0) { j = src.length; src.push(i); nx.push(n); sum.push([0, 0, 0]); next.push(head.get(key) ?? -1); head.set(key, j); }
    for (let q = 0; q < 3; q++) sum[j][q] += n[q] * area; out[k] = j;
  }
  const m = src.length, p = new Float32Array(m * 3), nn = new Float32Array(m * 3), u = new Float32Array(m * 2), c = C && new Float32Array(m * 3);
  for (let j = 0; j < m; j++) { const i = src[j], l = Math.hypot(...sum[j]) || 1; for (let q = 0; q < 3; q++) { p[j * 3 + q] = P[i * 3 + q]; nn[j * 3 + q] = sum[j][q] / l; if (c) c[j * 3 + q] = C[i * 3 + q]; } u[j * 2] = U[i * 2]; u[j * 2 + 1] = U[i * 2 + 1]; }
  const keep = []; for (let k = 0; k < out.length; k += 3) if (out[k] !== out[k + 1] && out[k + 1] !== out[k + 2] && out[k] !== out[k + 2]) keep.push(out[k], out[k + 1], out[k + 2]);
  return { P: p, N: nn, U: u, C: c, I: new Uint32Array(keep) };
}
function simplify(M, err) {
  const cnt = M.P.length / 3, k = 5 + (M.C ? 3 : 0), A = new Float32Array(cnt * k); if (!M.I.length) return M;
  let a3 = 0, a2 = 0; for (let t = 0; t < M.I.length; t += 3) { const [a, b, c] = [M.I[t], M.I[t + 1], M.I[t + 2]], e = (x, y, q) => M.P[y * 3 + q] - M.P[x * 3 + q];
    a3 += Math.hypot(e(a, b, 1) * e(a, c, 2) - e(a, b, 2) * e(a, c, 1), e(a, b, 2) * e(a, c, 0) - e(a, b, 0) * e(a, c, 2), e(a, b, 0) * e(a, c, 1) - e(a, b, 1) * e(a, c, 0));
    a2 += Math.abs((M.U[b * 2] - M.U[a * 2]) * (M.U[c * 2 + 1] - M.U[a * 2 + 1]) - (M.U[c * 2] - M.U[a * 2]) * (M.U[b * 2 + 1] - M.U[a * 2 + 1])); }
  const size = MS.getScale(M.P, 3) || 1, metre = a2 > 1e-12 ? Math.sqrt(a3 / a2) : 0;   // metres per unit of paint coordinate
  for (let i = 0; i < cnt; i++) { A.set([M.N[i * 3], M.N[i * 3 + 1], M.N[i * 3 + 2], M.U[i * 2], M.U[i * 2 + 1]], i * k); if (M.C) A.set(M.C.subarray(i * 3, i * 3 + 3), i * k + 5); }
  const wn = err * 3 / size, wu = 0.7 * metre / size, w = [wn, wn, wn, wu, wu, ...(M.C ? [err * 8 / size, err * 8 / size, err * 8 / size] : [])];
  const [I] = MS.simplifyWithAttributes(M.I, M.P, 3, A, k, w, null, 0, err, ['ErrorAbsolute', 'Permissive']);
  return { ...M, I };
}
function compact(M) { const map = new Int32Array(M.P.length / 3).fill(-1), order = [], I = new Uint32Array(M.I.length); M.I.forEach((v, k) => { if (map[v] < 0) { map[v] = order.length; order.push(v); } I[k] = map[v]; });
  const pick = (A, n) => { if (!A) return A; const o = new Float32Array(order.length * n); order.forEach((v, i) => { for (let q = 0; q < n; q++) o[i * n + q] = A[v * n + q]; }); return o; }; return { P: pick(M.P, 3), N: pick(M.N, 3), U: pick(M.U, 2), C: pick(M.C, 3), I }; }
function tangents({ P, N: Q, U, I }) { const m = P.length / 3, t = new Float64Array(m * 3), b = new Float64Array(m * 3), o = new Float32Array(m * 4);
  for (let k = 0; k < I.length; k += 3) { const [a, c, d] = [I[k], I[k + 1], I[k + 2]], s1 = U[c * 2] - U[a * 2], t1 = U[c * 2 + 1] - U[a * 2 + 1], s2 = U[d * 2] - U[a * 2], t2 = U[d * 2 + 1] - U[a * 2 + 1], det = s1 * t2 - s2 * t1; if (Math.abs(det) < 1e-14) continue; const r = Math.sign(det);
    for (let q = 0; q < 3; q++) { const e1 = P[c * 3 + q] - P[a * 3 + q], e2 = P[d * 3 + q] - P[a * 3 + q], x = (e1 * t2 - e2 * t1) * r, y = (e2 * s1 - e1 * s2) * r; for (const v of [a, c, d]) { t[v * 3 + q] += x; b[v * 3 + q] += y; } } }
  for (let v = 0; v < m; v++) { const n = Q.subarray(v * 3, v * 3 + 3); let x = [t[v * 3], t[v * 3 + 1], t[v * 3 + 2]], d = x[0] * n[0] + x[1] * n[1] + x[2] * n[2]; x = x.map((c, q) => c - n[q] * d); let l = Math.hypot(...x);
    if (l < 1e-12) { x = Math.abs(n[0]) < 0.9 ? [0, -n[2], n[1]] : [n[2], 0, -n[0]]; l = Math.hypot(...x) || 1; } x = x.map((c) => c / l);
    const cr = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]]; o.set([...x, cr[0] * b[v * 3] + cr[1] * b[v * 3 + 1] + cr[2] * b[v * 3 + 2] < 0 ? -1 : 1], v * 4); }
  return o; }

export function makeLods(inDir, outDir = inDir) {
  const text = readFileSync(join(inDir, 'EMB120ER.gltf'), 'utf8'), src = JSON.parse(text), bin = readFileSync(join(inDir, src.buffers[0].uri)), read = reader(src, bin), animOf = new Set();
  for (const a of src.animations || []) for (const s of a.samplers) { animOf.add(s.input); animOf.add(s.output); }
  const owner = new Map(); src.nodes.forEach((n) => { if (n.mesh !== undefined) owner.set(n.mesh, n.name); }); const report = [];
  for (const L of LEVELS) {
    const g = JSON.parse(text), chunks = [], views = [], acc = []; let off = 0, tv = 0, tt = 0;
    const put = (A, type, target, extra) => { const b = Buffer.from(A.buffer, A.byteOffset, A.byteLength); views.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(target ? { target } : {}) }); chunks.push(b); off += b.length; if (off % 4) { const z = 4 - off % 4; chunks.push(Buffer.alloc(z)); off += z; }
      acc.push({ bufferView: views.length - 1, componentType: A instanceof Float32Array ? 5126 : A instanceof Uint32Array ? 5125 : 5123, count: A.length / N[type], type, ...extra }); return acc.length - 1; };
    const gone = new Set();
    g.meshes.forEach((mesh, mi) => {
      const name = owner.get(mi) || ''; if (L.drop?.test(name) && !FIXED.test(name)) { gone.add(mi); return; }
      const prims = [];
      for (const p of mesh.primitives) {
        const raw = { P: read(p.attributes.POSITION), N: read(p.attributes.NORMAL), U: p.attributes.TEXCOORD_0 === undefined ? null : read(p.attributes.TEXCOORD_0), C: p.attributes.COLOR_0 === undefined ? null : read(p.attributes.COLOR_0), I: Uint32Array.from(read(p.indices)) };
        if (raw.C && src.accessors[p.attributes.COLOR_0].type !== 'VEC3') throw new Error(`${name}: colour with alpha`); const noU = !raw.U; raw.U ||= new Float32Array(raw.P.length / 3 * 2);
        const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of raw.I) for (let q = 0; q < 3; q++) { const v = raw.P[i * 3 + q]; if (v < lo[q]) lo[q] = v; if (v > hi[q]) hi[q] = v; }
        const fixed = FIXED.test(name); if (!fixed && Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) < L.small && !/_SKIN$/.test(name)) continue;
        if (/^COCKPIT_SHADOW$/.test(name)) for (let i = 0; i < raw.P.length; i += 3) { const dy = raw.P[i + 1] - 0.15, r = Math.hypot(raw.P[i], dy) || 1, k = Math.max(0, 1 - (L.err * 4 + 0.001) / r); raw.P[i] *= k; raw.P[i + 1] = 0.15 + dy * k; }   // the dark shell just under the skin: moves in by what the two may differ
        const thin = (OVER.test(name) || OUTLINE.test(name)) && !CABIN.test(name) && !SKIN.test(name) && !FIXED.test(name), lift = Math.min(0.008, 1.5 * (L.skin + L.over)); if (thin) for (let i = 0; i < raw.P.length; i++) raw.P[i] += raw.N[i] * lift;   // stays above the simplified skin
        const most = (/^SPINNER/.test(name) ? 0.012 : 0.03) * Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]), cap = (e) => Math.min(e, most);
        let M = weld(raw.P, raw.N, raw.U, raw.C, raw.I, fixed ? 1 : RIVET.test(name) ? 80 : L.crease); const whole = fixed || raw.I.length <= 90 || (L.err < 0.01 && /^BLADE_|SCOOP/.test(name)) || (L.err < 0.001 && /^TRIPO_FUSELAGE_CONE$|_PRINTS$|_PLATE$/.test(name));   // blades and scoops: few triangles, long gradients that smear
        if (!whole) M = simplify(M, cap(/^COCKPIT_SHADOW$/.test(name) ? L.err * 2.5 : CABIN.test(name) ? Math.max(0.0030, L.err) : ENGINE.test(name) ? L.engine : RIVET.test(name) ? L.err : SKIN.test(name) ? L.skin : OVER.test(name) ? L.over : OUTLINE.test(name) ? L.skin : L.err)); M = compact(M); if (!M.I.length) continue;
        const cnt = M.P.length / 3, min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9]; for (let i = 0; i < cnt; i++) for (let q = 0; q < 3; q++) { min[q] = Math.min(min[q], M.P[i * 3 + q]); max[q] = Math.max(max[q], M.P[i * 3 + q]); }
        const attributes = { POSITION: put(M.P, 'VEC3', 34962, { min, max }), NORMAL: put(M.N, 'VEC3', 34962) }; if (p.attributes.TANGENT !== undefined) attributes.TANGENT = put(tangents(M), 'VEC4', 34962);
        if (!noU) attributes.TEXCOORD_0 = put(M.U, 'VEC2', 34962); if (M.C) attributes.COLOR_0 = put(M.C, 'VEC3', 34962);
        prims.push({ ...p, attributes, indices: put(cnt > 65535 ? M.I : Uint16Array.from(M.I), 'SCALAR', 34963) }); tv += cnt; tt += M.I.length / 3; if (L === LEVELS[0]) report.push([name, raw.P.length / 3, cnt, raw.I.length / 3, M.I.length / 3]);
      }
      if (prims.length) mesh.primitives = prims; else gone.add(mi);
    });
    const map = new Map(), keep = g.meshes.filter((_, i) => { if (gone.has(i)) return false; map.set(i, map.size); return true; });
    for (const n of g.nodes) if (n.mesh !== undefined) { if (map.has(n.mesh)) n.mesh = map.get(n.mesh); else delete n.mesh; } g.meshes = keep;   // the node stays: an animation may name it
    const an = new Map(), anim = (i) => { if (!an.has(i)) { const { bufferView, byteOffset, componentType, count, type, ...x } = src.accessors[i]; an.set(i, put(read(i), type, 0, x)); } return an.get(i); };
    for (const a of g.animations || []) for (const s of a.samplers) { s.input = anim(s.input); s.output = anim(s.output); }
    if (L.name.endsWith('LOD3')) for (const m of g.materials) if (/Glass/i.test(m.name) && m.pbrMetallicRoughness?.baseColorFactor) m.pbrMetallicRoughness.baseColorFactor[3] = Math.max(0.92, m.pbrMetallicRoughness.baseColorFactor[3]);   // nothing behind it there
    g.accessors = acc; g.bufferViews = views; g.buffers = [{ uri: `${L.name}.bin`, byteLength: off }];
    writeFileSync(join(outDir, `${L.name}.bin`), Buffer.concat(chunks)); writeFileSync(join(outDir, `${L.name}.gltf`), JSON.stringify(g)); console.log(`${L.name}: ${tv} vertices, ${tt} triangles, ${keep.length} parts`);
  }
  return report;
}
if (process.argv[1]?.endsWith('make-lods.mjs')) { const r = makeLods(process.argv[2], process.argv[3] === '-v' ? undefined : process.argv[3]); if (process.argv.includes('-v')) r.sort((a, b) => b[2] - a[2]).slice(0, 45).forEach((x) => console.log(x.join(' '))); }
