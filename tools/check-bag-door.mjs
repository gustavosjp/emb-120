// Moves the baggage door through its travel and looks for parts that come out through the skin around it, or run into the fixed parts of the compartment.
// Usage: node tools/check-bag-door.mjs <EMB120ER.gltf>
import { readFileSync } from 'node:fs'; import { dirname, join } from 'node:path';
import { BAG as H, FRAMES, pose } from './lib/baggage-door.mjs';
const f = process.argv[2] ?? '_preview/EMB120ER.gltf', d = JSON.parse(readFileSync(f)), b = readFileSync(join(dirname(f), d.buffers[0].uri));
const node = (n) => { const q = d.nodes.find((x) => x.name === n); if (!q) throw new Error(`no node ${n}`); return q; };
const pts = (n) => { const a = d.accessors[d.meshes[node(n).mesh].primitives[0].attributes.POSITION], v = d.bufferViews[a.bufferView], o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), s = v.byteStride ?? 12, t = node(n).translation ?? [0, 0, 0]; return Array.from({ length: a.count }, (_, i) => [0, 1, 2].map((k) => b.readFloatLE(o + i * s + k * 4) + t[k])); };
const C = node('BAG_DOOR').translation, hull = pts('TRIPO_FUSELAGE').filter((p) => p[0] > 0.2 && p[2] < -3.8 && p[2] > -5.5);
// radius of the skin round the axis of the fuselage, by angle (2 deg) and station (10 cm)
const R = new Map(), key = (a, z) => `${Math.round(a / 2)},${Math.round(z * 10)}`; for (const [x, y, z] of hull) { const k = key((Math.atan2(y - C[1], x) * 180) / Math.PI, z), r = Math.hypot(x, y - C[1]); if (r > 0.9) R.set(k, Math.min(R.get(k) ?? 9, r)); }
const skin = (a, z) => { let m = null; for (const da of [0, 2, -2]) for (const dz of [0, 0.1, -0.1]) { const r = R.get(key(a + da, z + dz)); if (r) m = Math.min(m ?? 9, r); } return m; };
const inHole = (y, z) => y > H.y0 && y < H.y1 && z > H.z0 && z < H.z1, parts = ['SKIN', 'BAND', 'INNER', 'METAL', 'DARK'].map((n) => [n, pts(`BAG_DOOR_${n}`)]);
// the turn as written in the file, so a wrong axis shows
const turn = (() => { const a = d.animations.find((q) => q.name === 'BAG_DOOR_RAIL'), o = d.accessors[a.samplers[0].output], v = d.bufferViews[o.bufferView]; return (i) => [0, 1, 2, 3].map((k) => b.readFloatLE((v.byteOffset ?? 0) + (o.byteOffset ?? 0) + i * 16 + k * 4)); })();
const rot = ([x, y, z, w], [a, e, c]) => { const tx = 2 * (y * c - z * e), ty = 2 * (z * a - x * c), tz = 2 * (x * e - y * a); return [a + w * tx + y * tz - z * ty, e + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
const strap = Math.max(...pts('BAG_BAY_STRAP').map((p) => p[0])); let bad = 0;
for (const [i, p] of FRAMES.entries()) {
  const q = pose(p), Q = turn(i); let worst = 9, name = '', net = 9;
  for (const [n, L] of parts) for (const v of L) { const u = rot(Q, v), x = u[0] - q.inward, y = u[1] + C[1], z = u[2] + C[2]; if (y < 0.80) net = Math.min(net, x - strap); if (inHole(y, z)) continue; const r = skin((Math.atan2(y - C[1], x) * 180) / Math.PI, z); if (r === null) continue; const g = r - Math.hypot(x, y - C[1]); if (g < worst) { worst = g; name = n; } }
  const ok = worst > 0.012 && net > 0.02; if (!ok) bad++; if (!ok || p % 20 === 0) console.log(`${ok ? 'ok  ' : 'BAD '} ${p}%: lever ${q.lever.toFixed(0)} deg, in ${(q.inward * 1000).toFixed(0)} mm, up ${q.rise.toFixed(0)} deg; ${worst > 8 ? 'inside the opening' : `${(worst * 1000).toFixed(0)} mm under the skin (${name})`}, net ${(net * 1000).toFixed(0)} mm away`);
}
console.log(bad ? `${bad} poses touch` : 'baggage door clear over its travel'); process.exit(bad ? 1 : 0);
