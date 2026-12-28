// Checks the hatches of the nose compartments (electrical left, hydraulic right) over their travel: the goosenecks must cross the skin inside the opening, the hatch must stay outside the nose.
// Usage: node tools/check-hatch.mjs <EMB120ER.gltf>
import { readFileSync } from 'node:fs'; import { dirname, join } from 'node:path';
import { skinAt } from './lib/details.mjs'; import { HATCH as ELEC } from './lib/elec-bay.mjs'; import { HATCH as HYD } from './lib/hyd-bay.mjs';
const f = process.argv[2] ?? '_preview/EMB120ER.gltf', d = JSON.parse(readFileSync(f)), b = readFileSync(join(dirname(f), d.buffers[0].uri));
const acc = (i) => { const a = d.accessors[i], v = d.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); return new T(b.buffer.slice(b.byteOffset + o, b.byteOffset + o + a.count * n * T.BYTES_PER_ELEMENT)); };
const node = (n) => d.nodes.find((q) => q.name === n), part = (n) => { const p = d.meshes[node(n).mesh].primitives[0]; return { P: acc(p.attributes.POSITION), I: acc(p.indices) }; };
let bad = 0; const FUS = part('TRIPO_FUSELAGE');
for (const [ID, H, sg] of [['ELEC_HATCH', ELEC, 1], ['HYD_HATCH', HYD, -1]]) {
const S = skinAt([FUS], 0, [[-0.98, 0.3], [6.0, 7.9]]), skin = (y, z) => { try { return sg * S(sg, y, z); } catch { return null; } };
const s = d.animations.flatMap((a) => a.channels.map((c) => [a, c])).find(([, c]) => d.nodes[c.target.node].name === ID), q = acc(s[0].samplers[s[1].sampler].output), T = node(ID).translation;
const rot = ([x, y, z, w], [a, b2, c]) => { const tx = 2 * (y * c - z * b2), ty = 2 * (z * a - x * c), tz = 2 * (x * b2 - y * a); return [a + w * tx + y * tz - z * ty, b2 + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
const hole = (y, z) => { const m = 0; if (z < H.z0 - m || z > H.z1 + m || y < H.y0 - m || y > H.y1 + m) return false; const cz = Math.max(H.z0 + H.r, Math.min(H.z1 - H.r, z)), cy = Math.max(H.y0 + H.r, Math.min(H.y1 - H.r, y)); return Math.hypot(z - cz, y - cy) <= H.r; };
for (let k = 0; k < q.length / 4; k++) {
  const Q = [...q.subarray(k * 4, k * 4 + 4)]; let arm = 0, door = 0;
  for (const n of ['ARM', 'SKIN', 'EDGE'].map((q) => `${ID}_${q}`)) { const p = part(n).P; for (let i = 0; i < p.length; i += 3) { const v = rot(Q, [...p.subarray(i, i + 3)]).map((c, j) => c + T[j]); if (hole(v[1], v[2])) continue; const x = skin(v[1], v[2]); if (x === null) continue; const e = v[0] * sg - x; if (n.endsWith('ARM')) { if (Math.abs(e) < 0.004) arm++; } else if (e < 0) door = Math.max(door, -e); } }
  if (k && (arm || door > 0.004)) { bad++; } console.log(`${ID} frame ${k * 10}: arm vertices in the skin ${arm}, hatch inside the nose ${(door * 1000).toFixed(0)} mm`);
}
}
console.log(bad ? `${bad} frames with contact` : 'hatch clear over its travel'); process.exit(bad ? 1 : 0);
