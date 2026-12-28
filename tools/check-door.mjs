// Checks the forward door over its travel: no triangle of the door, rails or links may cross the fuselage skin outside the opening, and the lowest point against the ground (y -2.15).
// Usage: node tools/check-door.mjs [EMB120ER.gltf]
import { readFileSync } from 'node:fs'; import { dirname, join } from 'node:path';
import { skinAt } from './lib/details.mjs'; import { DOOR as H, FRAMES } from './lib/main-door.mjs';
const f = process.argv[2] ?? '_preview/EMB120ER.gltf', d = JSON.parse(readFileSync(f)), b = readFileSync(join(dirname(f), d.buffers[0].uri));
const acc = (i) => { const a = d.accessors[i], v = d.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + a.count * n * T.BYTES_PER_ELEMENT)); };
const fus = d.nodes.find((q) => q.name === 'TRIPO_FUSELAGE'), pr = d.meshes[fus.mesh].primitives[0], S = skinAt([{ P: acc(pr.attributes.POSITION), I: acc(pr.indices) }], 0, [[-1.0, 1.2], [2.9, 4.4]]), memo = new Map();
const skin = (y, z) => { const k = `${Math.round(y * 100)},${Math.round(z * 100)}`; if (!memo.has(k)) { let v = null; const inHole = z > H.z0 - 0.02 && z < H.z1 + 0.02 && y > H.y0 - 0.02 && y < H.y1 + 0.02; try { v = S(1, y, inHole ? H.z0 - 0.04 : z); } catch { /* off the side */ } memo.set(k, v); } return memo.get(k); };
const spin = new Map(); for (const a of d.animations) for (const c of a.channels) if (c.target.path === 'rotation') spin.set(c.target.node, acc(a.samplers[c.sampler].output));
const rot = ([x, y, z, w], [a, p, c]) => { const tx = 2 * (y * c - z * p), ty = 2 * (z * a - x * c), tz = 2 * (x * p - y * a); return [a + w * tx + y * tz - z * ty, p + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
const roots = d.nodes.flatMap((n, i) => (/^FWD_DOOR(_RAIL_[AF]|_WAY_\w+)?$/.test(n.name) ? [i] : [])); let bad = 0; if (roots.length < 10) throw new Error('door nodes missing');
for (let k = 0; k < FRAMES.length; k++) {
  let deep = 0, who = '', low = 9;
  const walk = (i, up) => { const n = d.nodes[i], T = n.translation ?? [0, 0, 0], Q = spin.get(i), q = Q && n.name !== 'FWD_DOOR_HANDLE' ? [...Q.subarray(k * 4, k * 4 + 4)] : null, at = (v) => up((q ? rot(q, v) : v).map((c, j) => c + T[j]));
    if (n.mesh !== undefined && !n.name.startsWith('COLLISION')) { const pr = d.meshes[n.mesh].primitives[0], P = acc(pr.attributes.POSITION), I = acc(pr.indices), W = []; for (let v = 0; v < P.length; v += 3) { const w = at([P[v], P[v + 1], P[v + 2]]); low = Math.min(low, w[1]); const s = w[0] > 0.3 && w[1] > -0.98 && w[1] < 1.17 && w[2] > 2.95 && w[2] < 4.35 ? skin(w[1], w[2]) : null; W.push([w, s === null ? null : w[0] - s]); }
      for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const [p, u] = W[I[t + a]], [q, v] = W[I[t + b]]; if (u === null || v === null || u * v >= 0) continue; const f = u / (u - v), y = p[1] + (q[1] - p[1]) * f, z = p[2] + (q[2] - p[2]) * f, out = Math.max(H.z0 - z, z - H.z1, H.y0 - y, y - H.y1), pen = Math.min(out, Math.abs(u), Math.abs(v)); if (pen > deep) { deep = pen; who = n.name; } } }
    for (const c of n.children ?? []) walk(c, at); };
  for (const r of roots) walk(r, (v) => v);
  const fail = (k > 0 && deep > 0.006) || low < -2.13; if (fail) bad++; console.log(`frame ${FRAMES[k]}: ${(deep * 1000).toFixed(0)} mm through the skin ${who}, lowest y ${low.toFixed(2)}${fail ? '  <--' : ''}`);
}
console.log(bad ? `${bad} frames with contact` : 'forward door clear over its travel'); process.exit(bad ? 1 : 0);
