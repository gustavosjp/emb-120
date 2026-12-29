// Checks the landing gear animation of the generated exterior model: at every sampled frame no triangle of a leg (strut, axle, tyres) may
// cross a triangle of a gear door, and prints the smallest leg-door distance with the gear up and down.
// Usage: node tools/check-gear-doors.mjs <EMB120ER.gltf> [--extents]     exit code 1 when something crosses
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const file = process.argv[2];
const doc = JSON.parse(readFileSync(file, 'utf8'));
const bin = readFileSync(join(dirname(file), doc.buffers[0].uri));
const COMP = { 5121: [Uint8Array, 1], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function accessor(i) {
  const a = doc.accessors[i], bv = doc.bufferViews[a.bufferView], [T, size] = COMP[a.componentType], w = WIDTH[a.type];
  const base = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || size * w, out = new Float64Array(a.count * w);
  for (let k = 0; k < a.count; k++) {
    const src = new T(bin.buffer.slice(bin.byteOffset + base + k * stride, bin.byteOffset + base + k * stride + size * w));
    for (let c = 0; c < w; c++) out[k * w + c] = src[c];
  }
  return out;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rotate = (q, v) => { const t = cross(q, v).map((x) => 2 * x), u = cross(q, t); return v.map((x, k) => x + q[3] * t[k] + u[k]); };

const nodeByName = new Map(doc.nodes.map((n, i) => [n.name, i]));
const tracks = new Map(), slides = new Map();
for (const an of doc.animations) for (const ch of an.channels) {
  const s = an.samplers[ch.sampler];
  if (ch.target.path === 'translation' && /^GEAR_.*_SLIDE$/.test(doc.nodes[ch.target.node].name)) slides.set(ch.target.node, accessor(s.output));
  if (ch.target.path !== 'rotation') continue;
  tracks.set(ch.target.node, { t: Array.from(accessor(s.input), (x) => x * 24), q: accessor(s.output) }); // frames at 24 fps
}
function rotationAt(node, frame) {
  const tr = tracks.get(node);
  if (!tr) return [0, 0, 0, 1];
  let i = 0;
  while (i < tr.t.length - 2 && frame > tr.t[i + 1]) i++;
  const f = Math.min(1, Math.max(0, (frame - tr.t[i]) / (tr.t[i + 1] - tr.t[i])));
  const a = Array.from(tr.q.slice(i * 4, i * 4 + 4)), b = Array.from(tr.q.slice(i * 4 + 4, i * 4 + 8));
  const s = a.reduce((d, v, k) => d + v * b[k], 0) < 0 ? -1 : 1, q = a.map((v, k) => v * (1 - f) + s * b[k] * f), l = Math.hypot(...q);
  return q.map((v) => v / l);
}
// Triangles of an animated root node, relative to its origin. Its children are static, but for the shock strut (strut47.py): 0 fully out, 100 fully in, null as parked
const STRUT_PART = /^GEAR_.*_(LINK|HOSE)_(UP|LOW)$/;
function load(name, strut = null) {
  const idx = nodeByName.get(name), tris = [];
  const visit = (i, put) => {
    const n = doc.nodes[i];
    if (n.mesh !== undefined) for (const pr of doc.meshes[n.mesh].primitives) {
      const P = accessor(pr.attributes.POSITION), I = accessor(pr.indices);
      const ex = pr.extras && pr.extras.ASOBO_primitive, first = ex ? (ex.StartIndex || 0) : 0, count = ex && ex.PrimitiveCount ? ex.PrimitiveCount * 3 : I.length, bv = ex ? (ex.BaseVertexIndex || 0) : 0;
      for (let t = first; t < first + count; t += 3) tris.push([0, 1, 2].map((k) => [0, 1, 2].map((c) => P[(I[t + k] + bv) * 3 + c])).map(put));
    }
    for (const c of n.children || []) {
      const a = slides.get(c), moves = strut !== null;
      const at = a && moves ? [0, 1, 2].map((k) => a[k] + ((a[a.length - 3 + k] - a[k]) * strut) / 100) : doc.nodes[c].translation || [0, 0, 0], q = moves && STRUT_PART.test(doc.nodes[c].name) ? rotationAt(c, strut) : null;
      visit(c, (v) => put((q ? rotate(q, v) : v).map((x, k) => x + at[k])));
    }
  };
  visit(idx, (v) => v);
  return { name, idx, origin: doc.nodes[idx].translation, tris };
}
const pose = (part, frame) => { const q = rotationAt(part.idx, frame); return part.tris.map((t) => t.map((v) => rotate(q, v).map((x, k) => x + part.origin[k]))); };
const box = (t) => [0, 1, 2].map((k) => [Math.min(t[0][k], t[1][k], t[2][k]), Math.max(t[0][k], t[1][k], t[2][k])]);
const apart = (a, b, m = 0) => a.some(([lo, hi], k) => lo > b[k][1] + m || hi < b[k][0] - m);
const bounds = (bs) => [0, 1, 2].map((k) => [bs.reduce((m, b) => Math.min(m, b[k][0]), Infinity), bs.reduce((m, b) => Math.max(m, b[k][1]), -Infinity)]);
function segHits(p, q, t) { // does segment pq cross triangle t?
  const d = sub(q, p), e1 = sub(t[1], t[0]), e2 = sub(t[2], t[0]), h = cross(d, e2), a = dot(e1, h);
  if (Math.abs(a) < 1e-14) return false;
  const s = sub(p, t[0]), u = dot(s, h) / a, w = cross(s, e1), v = dot(d, w) / a, r = dot(e2, w) / a;
  return u >= 0 && v >= 0 && u + v <= 1 && r >= 0 && r <= 1;
}
const crosses = (a, b) => [0, 1, 2].some((k) => segHits(a[k], a[(k + 1) % 3], b) || segHits(b[k], b[(k + 1) % 3], a));
function pointTri(p, [a, b, c]) { // distance from a point to a triangle
  const seg = (u, v) => { const d = sub(v, u), t = Math.min(1, Math.max(0, dot(sub(p, u), d) / (dot(d, d) || 1))); return Math.hypot(...sub(p, u.map((x, k) => x + t * d[k]))); };
  const n = cross(sub(b, a), sub(c, a)), l = Math.hypot(...n);
  if (l > 1e-12 && [[a, b], [b, c], [c, a]].every(([u, v]) => dot(cross(sub(v, u), sub(p, u)), n) >= 0)) return Math.abs(dot(sub(p, a), n)) / l;
  return Math.min(seg(a, b), seg(b, c), seg(c, a));
}

/** Frame where the wheels are where the model has them. */
const parkedAt = (leg) => { const i = nodeByName.get(`${leg}_SLIDE`), a = slides.get(i), y = (doc.nodes[i].translation || [0, 0, 0])[1]; return (100 * (y - a[1])) / (a[a.length - 2] - a[1]); };
const groups = [['GEAR_NOSE', /^GEAR_DOOR_NOSE_(AFT_)?[LR]$/], ['GEAR_MAIN_L', /^GEAR_DOOR_MAIN_(AFT_)?L\d$/], ['GEAR_MAIN_R', /^GEAR_DOOR_MAIN_(AFT_)?R\d$/]];
let bad = 0;
for (const [legName, re] of groups) {
  const cache = new Map(), legAt = (s) => cache.get(s) || cache.set(s, load(legName, s)).get(s);
  const leg = load(legName), doors = doc.nodes.filter((n) => re.test(n.name)).map((n) => load(n.name));
  if (process.argv.includes('--extents')) {
    const pts = pose(leg, 100).flat();
    for (let y = -0.7; y > -2.2; y -= 0.1) {
      const s = pts.filter((p) => p[1] <= y && p[1] > y - 0.1);
      if (s.length) console.log(`  ${legName} down, y ${y.toFixed(1)}..${(y - 0.1).toFixed(1)}: ` + ['x', null, 'z'].map((c, k) => (c ? `${c} ${Math.min(...s.map((p) => p[k])).toFixed(3)}..${Math.max(...s.map((p) => p[k])).toFixed(3)}` : '')).join(' '));
    }
  }
  for (const door of doors) {
    const hit = [];   // in the air the strut comes out over frames 80..100 (make-cfgs.mjs)
    let up = 0, down = 0;
    for (let f = 0; f <= 100; f += 1) {
      const L = pose(slides.size && f > 80 ? legAt(parkedAt(legName) * (1 - (f - 80) / 20)) : leg, f), LB = L.map(box), dT = pose(door, f), dB = dT.map(box), all = bounds(dB);
      const near = L.filter((_, i) => !apart(LB[i], all, 0.15)), nearB = near.map(box);
      if (near.some((t, i) => !apart(nearB[i], all) && dT.some((d, k) => !apart(nearB[i], dB[k]) && crosses(t, d)))) hit.push(f);
      if (f === 0 || f === 100) {
        let m = 0.15;
        for (let i = 0; i < near.length; i++) for (let k = 0; k < dT.length; k++) if (!apart(nearB[i], dB[k], m)) m = Math.min(m, ...near[i].map((p) => pointTri(p, dT[k])), ...dT[k].map((p) => pointTri(p, near[i])));
        if (f) down = m; else up = m;
      }
    }
    const mm = (v) => (v >= 0.15 ? '>150' : (v * 1000).toFixed(0)) + ' mm';
    console.log(`${hit.length ? 'CROSSES' : 'clear  '} ${legName} x ${door.name}: gear up ${mm(up)}, gear down ${mm(down)}${hit.length ? `; frames ${hit.join(' ')}` : ''}`);
    bad += hit.length;
  }
}
process.exit(bad ? 1 : 0);
