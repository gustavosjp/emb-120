// Casts rays into each open hatch and cowl from outside and reports the nearest clickable node: it must never belong to the other side of the airplane or of the nacelle.
// node tools/check-clicks.mjs [<model folder>]
import { readFileSync } from 'node:fs'; import { join } from 'node:path';
const dir = process.argv[2] ?? 'PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/model', E = JSON.parse(readFileSync(join(dir, 'EMB120ER.gltf'))), bin = readFileSync(join(dir, E.buffers[0].uri)), xml = readFileSync(join(dir, 'EMB120ER.xml'), 'utf8');
const click = new Map([...xml.matchAll(/<Component ID="([^"]+)" Node="([^"]+)">\s*<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">/g)].map((m) => [m[2], m[1].startsWith('Block_')]));
const par = new Map(); E.nodes.forEach((n, i) => (n.children || []).forEach((c) => par.set(c, i)));
const mul = ([x, y, z, w], v) => { const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
const acc = (i) => { const a = E.accessors[i], v = E.bufferViews[a.bufferView], n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], sz = { 5126: 4, 5125: 4, 5123: 2 }[a.componentType], o = (v.byteOffset || 0) + (a.byteOffset || 0), st = v.byteStride || n * sz; return Array.from({ length: a.count }, (_, k) => Array.from({ length: n }, (_, c) => { const p = o + k * st + c * sz; return a.componentType === 5126 ? bin.readFloatLE(p) : a.componentType === 5125 ? bin.readUInt32LE(p) : bin.readUInt16LE(p); })); };
const lastRot = (name) => { for (const a of E.animations) for (const c of a.channels) if (E.nodes[c.target.node].name === name && c.target.path === 'rotation') return acc(a.samplers[c.sampler].output).at(-1); throw new Error(`no swing for ${name}`); };
function tris(open) {
  const T = []; E.nodes.forEach((n, i) => { if (n.mesh == null || !click.has(n.name)) return; const ch = []; for (let k = i; k !== undefined; k = par.get(k)) ch.push(E.nodes[k]);
    const W = (p) => ch.reduce((v, q) => { if (q.scale) v = v.map((x, k) => x * q.scale[k]); const r = open === q.name ? lastRot(open) : q.rotation; if (r) v = mul(r, v); return v.map((x, k) => x + (q.translation?.[k] || 0)); }, p);
    for (const p of E.meshes[n.mesh].primitives) { const P = acc(p.attributes.POSITION).map(W), I = acc(p.indices).flat(); for (let t = 0; t < I.length; t += 3) T.push([n.name, P[I[t]], P[I[t + 1]], P[I[t + 2]]]); } }); return groups(T);
}
const sub = (a, b) => a.map((v, k) => v - b[k]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Triangles in groups of 32 with their box, so that a ray tests few of them. */
const groups = (T) => { const G = []; for (let i = 0; i < T.length; i += 32) { const g = T.slice(i, i + 32), p = g.flatMap((t) => t.slice(1)); G.push([g, [0, 1, 2].map((k) => Math.min(...p.map((v) => v[k])) - 1e-6), [0, 1, 2].map((k) => Math.max(...p.map((v) => v[k])) + 1e-6)]); } return G; };
const crosses = (lo, hi, o, d, far) => { let a = 0, b = far; for (let k = 0; k < 3; k++) { const u = (lo[k] - o[k]) / d[k], v = (hi[k] - o[k]) / d[k]; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); } return a <= b; };
const cast = (G, o, d) => { let best = 9e9, who = null; for (const [g, lo, hi] of G) if (crosses(lo, hi, o, d, best)) for (const [n, a, b, c] of g) { const e = sub(b, a), f = sub(c, a), h = cross(d, f), det = dot(e, h); if (Math.abs(det) < 1e-12) continue; const s = sub(o, a), u = dot(s, h) / det; if (u < 0 || u > 1) continue; const q = cross(s, e), v = dot(d, q) / det; if (v < 0 || u + v > 1) continue; const t = dot(f, q) / det; if (t > 1e-4 && t < best) { best = t; who = n; } } return who; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, U = (a, b) => a + (b - a) * rnd(); let bad = 0;
// [part that is open, side it is seen from, opening (y, z), x of the opening, names that are its own]
const eng = (t, s) => [`COWL_${t}`, `COWL_IN_${t}`].map((n) => { const outboard = !n.includes('_IN_'), d = s * (outboard ? 1 : -1); return [n, d, [-0.36, 0.20], [0.40, 1.65], s * 3.35 + d * 0.35, outboard ? (t === 'L' ? /^(COWL_L|OIL_\w+_L)(_|$)|^OIL_HIT_L/ : /^COWL_R_/) : (t === 'L' ? /^COWL_IN_L_/ : /^(COWL_IN_R|OIL_DOOR_R)_|^OIL_HIT_R/)]; });
for (const [open, dir, Y, Z, X, own] of [['ELEC_HATCH', 1, [-0.78, -0.40], [6.36, 6.84], 0.78, /^ELEC_/], ['HYD_HATCH', -1, [-0.72, -0.26], [6.15, 6.70], -0.82, /^HYD_/], ...eng('L', 1), ...eng('R', -1)]) {
  const T = tris(open), N = {}, miss = {}, all = 3000; let far = 0, none = 0;
  for (let k = 0; k < all; k++) { const p = [X, U(...Y), U(...Z)], o = [X + dir * U(0.8, 3), p[1] + U(-0.8, 1.2), p[2] + U(-1.5, 1.5)], w = cast(T, o, sub(p, o)); if (!w) { none++; continue; } if (click.get(w)) { N.block = (N.block || 0) + 1; continue; } if (own.test(w)) N.own = (N.own || 0) + 1; else { far++; miss[w] = (miss[w] || 0) + 1; } }
  const wrong = far > all / 100; if (wrong) bad++;   // a few rays go over the top of the engine, where the other cowl is really in sight
  console.log(`${wrong ? 'BAD' : 'ok '}  ${open} open: ${all} rays, its own parts ${N.own || 0}, stopped inside ${N.block || 0}, nothing ${none}, far side ${far} ${far ? JSON.stringify(miss) : ''}`);
}
// everything shut: a ray at each hatch, cowl and oil door must reach that part, seen from its own side
{ const T = tris(null), box = (n) => { const i = E.nodes.findIndex((q) => q.name === n); const P = []; for (const [g] of T) for (const t of g) if (t[0] === n) P.push(...t.slice(1)); if (!P.length) throw new Error(`nothing to click on ${n}`); return [0, 1, 2].map((k) => [Math.min(...P.map((p) => p[k])), Math.max(...P.map((p) => p[k]))]); };
  for (const [part, dir, own] of [['ELEC_HATCH_SKIN', 1, /^ELEC_HATCH/], ['HYD_HATCH_SKIN', -1, /^HYD_HATCH/], ['OIL_HIT_L', 1, /^OIL_/], ['OIL_HIT_R', 1, /^OIL_/], ['COWL_L_SKIN', 1, /^(COWL_L_|OIL_)/], ['COWL_IN_L_SKIN', -1, /^COWL_IN_L_/], ['COWL_R_SKIN', -1, /^COWL_R_/], ['COWL_IN_R_SKIN', 1, /^(COWL_IN_R_|OIL_)/]]) {
    const [, Y, Z] = box(part), X = box(part)[0][dir > 0 ? 1 : 0], in_ = (a) => [a[0] + (a[1] - a[0]) * 0.15, a[1] - (a[1] - a[0]) * 0.15]; let hit = 0, none = 0; const other = {};
    for (let k = 0; k < 1000; k++) { const p = [X, U(...in_(Y)), U(...in_(Z))], o = [X + dir * 0.55, p[1] + U(-0.2, 0.2), p[2] + U(-0.3, 0.3)], w = cast(T, o, sub(p, o)); if (!w) none++; else if (own.test(w)) hit++; else other[w] = (other[w] || 0) + 1; }
    const wrong = hit < 850; if (wrong) bad++; console.log(`${wrong ? 'BAD' : 'ok '}  ${part} shut: ${hit} of 1000 reach it, nothing ${none} ${JSON.stringify(other)}`); } }
process.exit(bad ? 1 : 0);
