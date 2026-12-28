// Circuit breakers that pull: every breaker leaves the baked CK_OVERHEAD for a node of its own, CB_<row><column>, that slides OUT metres out of the board and
// shows a pale band on its stem, as the real ones do. One material (the clickable copy of the cockpit atlas), so each breaker is one draw call. No new bake.
import * as D from '../dims.mjs';
import { BREAK } from '../cockpit-layout.mjs';
import { BREAKERS } from '../breakers.mjs';
const SP = 0.01950, PH = 0.0500, OUT = 0.0060, V0 = -BREAK.len / 2 + 0.008, cu = (c) => (c <= 17 ? c - 18.24 : c - 16.76) * SP;   // as in overhead.mjs
export const LIST = [...'ABCDEFGHJ'].flatMap((name, r) => BREAKERS[name].k.flatMap(([, amp], i) => (amp ? [{ id: `${name}${BREAKERS[name].c + i}`, u: cu(BREAKERS[name].c + i), v: V0 + r * PH + 0.0125 }] : [])));
const DARK = [750 / 4096, 2260 / 4096], PALE = [820 / 4096, 2124 / 4096];   // even swatches of the atlas (EMB120_COCKPIT_*)
export function breakerNodes(g, bin) {
  const F = BREAK.F, o = D.toG(F.at(0, 0, 0)), ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a) => D.toG(F.at(...a)).map((x, k) => x - o[k])), parts = [bin], sizes = { n: bin.length };
  const put = (raw) => { const pad = (4 - (sizes.n % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); sizes.n += pad; } const at = sizes.n; parts.push(raw); sizes.n += raw.length; return at; };
  const push = (arr, type, componentType, target, extra = {}) => {
    const raw = Buffer.from((componentType === 5123 ? Uint16Array : Float32Array).from(arr.flat()).buffer); g.bufferViews.push({ buffer: 0, byteOffset: put(raw), byteLength: raw.length, ...(target ? { target } : {}) });
    g.accessors.push({ bufferView: g.bufferViews.length - 1, componentType, count: arr.length, type, ...extra }); return g.accessors.length - 1;
  };
  const cells = new Map(); LIST.forEach((b) => { b.P = []; b.N = []; b.T = []; b.U = []; b.I = []; b.map = new Map(); const r = Math.round((b.v - V0 - 0.0125) / PH); cells.set(r, [...(cells.get(r) ?? []), b]); });
  const near = (u, v) => (cells.get(Math.round((v - V0 - 0.0125) / PH)) ?? []).find((b) => Math.hypot(u - b.u, v - b.v) < 0.0066);
  let moved = 0;
  for (const p of g.meshes[g.nodes.find((n) => n.name === 'CK_OVERHEAD').mesh].primitives) {
    const mat = /Ck(Atlas|Plastic|Steel)$/.exec(g.materials[p.material].name)?.[1]; if (!mat) continue;
    const acc = (i) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView]; return [(v.byteOffset ?? 0) + (a.byteOffset ?? 0), v.byteStride, a]; }, read = (k, n) => { const [b, st = n * 4] = acc(p.attributes[k]); return (i) => Array.from({ length: n }, (_, j) => bin.readFloatLE(b + i * st + j * 4)); };
    const pos = read('POSITION', 3), nrm = read('NORMAL', 3), tan = read('TANGENT', 4), uv = read('TEXCOORD_0', 2), count = acc(p.attributes.POSITION)[2].count;
    const home = Array.from({ length: count }, (_, i) => { const d = pos(i).map((x, k) => x - o[k]), [u, v, w] = ax.map((a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2]); return w > 0.0018 ? near(u, v) : undefined; });
    const [ib, , ia] = acc(p.indices), wide = ia.componentType === 5125, get = (k) => (wide ? bin.readUInt32LE(ib + k * 4) : bin.readUInt16LE(ib + k * 2)); let stay = 0; const ids = Array.from({ length: ia.count }, (_, k) => get(k));
    for (let k = 0; k < ids.length; k += 3) {
      const t = ids.slice(k, k + 3), b = home[t[0]];
      if (!b || home[t[1]] !== b || home[t[2]] !== b) { for (const i of t) { if (wide) bin.writeUInt32LE(i, ib + stay * 4); else bin.writeUInt16LE(i, ib + stay * 2); stay++; } continue; }
      moved++;
      for (const i of t) {
        const q = `${mat}${i}`; if (!b.map.has(q)) { b.map.set(q, b.P.length); const c = D.toG(F.at(b.u, b.v, 0)); { const P = pos(i), w = ax[2].reduce((s, a, j) => s + a * (P[j] - c[j]), 0), sink = mat === 'Plastic' && w < 0.003 ? w : 0; b.P.push(P.map((x, j) => x - c[j] - ax[2][j] * sink)); } b.N.push(nrm(i)); b.T.push(tan(i)); b.U.push(mat === 'Atlas' ? uv(i) : mat === 'Steel' ? PALE : DARK); }
        b.I.push(b.map.get(q));
      }
    }
    ia.count = stay; delete ia.min; delete ia.max;
  }
  const material = g.materials.findIndex((m) => m.name === 'EMB120_CkKeys'), input = push([0, 100 / 24], 'SCALAR', 5126, 0, { min: [0], max: [Math.fround(100 / 24)] }), few = LIST.filter((b) => b.I.length < 90);
  if (material < 0 || few.length) throw new Error(`breakers without their triangles: ${few.map((b) => `${b.id} ${b.I.length / 3}`)}`);
  for (const b of LIST) {
    const n0 = b.P.length, S = 12, dir = (x, y, z) => [0, 1, 2].map((k) => ax[0][k] * x + ax[1][k] * y + ax[2][k] * z);   // the pale band, under the board while the breaker is in
    for (let i = 0; i < S; i++) { const a = (2 * Math.PI * i) / S, [c, s] = [Math.cos(a), Math.sin(a)]; for (const w of [-OUT, 0.0002]) { b.P.push(dir(0.0050 * c, 0.0050 * s, w)); b.N.push(dir(c, s, 0)); b.T.push([...dir(-s, c, 0), 1]); b.U.push(PALE); } const j = ((i + 1) % S) * 2; b.I.push(...[i * 2, j, j + 1, i * 2, j + 1, i * 2 + 1].map((k) => k + n0)); }
    const name = `CB_${b.id}`, mm = (f) => [0, 1, 2].map((k) => Math.fround(f(...b.P.map((q) => q[k])))), c = D.toG(F.at(b.u, b.v, 0));
    g.meshes.push({ name, primitives: [{ attributes: { POSITION: push(b.P, 'VEC3', 5126, 34962, { min: mm(Math.min), max: mm(Math.max) }), NORMAL: push(b.N, 'VEC3', 5126, 34962), TANGENT: push(b.T, 'VEC4', 5126, 34962), TEXCOORD_0: push(b.U, 'VEC2', 5126, 34962) }, indices: push(b.I, 'SCALAR', 5123, 34963), material, mode: 4 }] });
    g.nodes.push({ name, mesh: g.meshes.length - 1, translation: c, extensions: { ASOBO_unique_id: { id: name } } }); const node = g.nodes.length - 1; g.scenes[g.scene ?? 0].nodes.push(node);
    g.animations.push({ name, samplers: [{ input, output: push([c, c.map((x, k) => x + ax[2][k] * OUT)], 'VEC3', 5126, 0), interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node, path: 'translation' } }] });
  }
  g.buffers[0].byteLength = sizes.n; console.log(`breakers: ${LIST.length} nodes, ${moved} triangles moved`); return Buffer.concat(parts);
}
