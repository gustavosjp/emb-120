// Shared reader for Tripo / Blender-processed GLB parts and a raw-node writer for tools/lib/gltf.mjs documents.
// (Same logic as in apply-tripo-model.mjs, used by apply-tripo-cockpit.mjs.)
import { readFileSync } from 'node:fs';
import * as D from '../dims.mjs';
import { sub } from './gltf.mjs';

/** Map node name -> { P, N, I, count, tris, min, max } in the GLB's glTF frame (node transforms applied). */
export function loadGlbParts(path) {
  const buf = readFileSync(path);
  const jsonLen = buf.readUInt32LE(12);
  const doc = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  const bin = buf.subarray(20 + jsonLen + 8);
  const parts = new Map();
  const typed = (acc) => {
    const bv = doc.bufferViews[acc.bufferView];
    const off = bin.byteOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const mult = { VEC4: 4, VEC3: 3, VEC2: 2 }[acc.type] || 1;
    const C = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[acc.componentType];
    if (!C) throw new Error(`Unsupported componentType ${acc.componentType}`);
    return new C(bin.buffer.slice(off, off + acc.count * mult * C.BYTES_PER_ELEMENT));
  };
  for (const node of doc.nodes || []) {
    if (node.mesh == null) continue;
    // Blender may split one object into several primitives; merge them
    const prims = doc.meshes[node.mesh].primitives;
    const Ps = [], Ns = [], Is = [];
    let base = 0;
    for (const prim of prims) {
      const P = new Float32Array(typed(doc.accessors[prim.attributes.POSITION]));
      const N = new Float32Array(typed(doc.accessors[prim.attributes.NORMAL]));
      const I = typed(doc.accessors[prim.indices]);
      Ps.push(P); Ns.push(N); Is.push(Uint32Array.from(I, (i) => i + base)); base += P.length / 3;
    }
    const cat = (arrs, C) => { const out = new C(arrs.reduce((s, a) => s + a.length, 0)); let o = 0; for (const a of arrs) { out.set(a, o); o += a.length; } return out; };
    const P = cat(Ps, Float32Array), N = cat(Ns, Float32Array), I = cat(Is, Uint32Array);
    const [sx, sy, sz] = node.scale || [1, 1, 1];
    const [tx, ty, tz] = node.translation || [0, 0, 0];
    if (node.rotation && node.rotation.some((q, k) => Math.abs(q - [0, 0, 0, 1][k]) > 1e-9)) throw new Error(`rotated node ${node.name} not supported`);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.length; i += 3) {
      P[i] = P[i] * sx + tx; P[i + 1] = P[i + 1] * sy + ty; P[i + 2] = P[i + 2] * sz + tz;
      for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], P[i + k]); max[k] = Math.max(max[k], P[i + k]); }
    }
    parts.set(node.name, { P, N, I, count: P.length / 3, tris: I.length / 3, min, max });
  }
  return parts;
}

/** Adds a raw part (glTF frame, absolute) as node `name` with origin `originA` (A frame), constant palette UV. */
export function addRawGltfNode(g, name, part, uvPair, material, originA = [0, 0, 0], parent = null, parentOriginA = [0, 0, 0]) {
  const d = g.doc;
  const origG = D.toG(originA);
  const nodeDef = { name, translation: D.toG(sub(originA, parentOriginA)), extensions: { ASOBO_unique_id: { id: name } } };
  if (part && part.tris > 0) {
    const n = part.count;
    const P = new Float32Array(n * 3), T = new Float32Array(n * 4), UV = new Float32Array(n * 2);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        const v = part.P[i * 3 + k] - origG[k]; P[i * 3 + k] = v;
        if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v;
      }
      const nx = part.N[i * 3], ny = part.N[i * 3 + 1], nz = part.N[i * 3 + 2];
      let tx, ty, tz;
      if (Math.abs(ny) < 0.9) { tx = nz; ty = 0; tz = -nx; } else { tx = 0; ty = -nz; tz = ny; }
      const tl = Math.hypot(tx, ty, tz) || 1;
      T[i * 4] = tx / tl; T[i * 4 + 1] = ty / tl; T[i * 4 + 2] = tz / tl; T[i * 4 + 3] = 1;
      UV[i * 2] = uvPair[0]; UV[i * 2 + 1] = uvPair[1];
    }
    const big = n > 65535;
    const ib = big ? Buffer.from(new Uint32Array(part.I).buffer) : Buffer.from(new Uint16Array(part.I).buffer);
    const f = (ta) => Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength);
    const attributes = {
      POSITION: g.accessor(g.data(f(P), 34962), 5126, n, 'VEC3', { min, max }),
      NORMAL: g.accessor(g.data(f(new Float32Array(part.N)), 34962), 5126, n, 'VEC3'),
      TANGENT: g.accessor(g.data(f(T), 34962), 5126, n, 'VEC4'),
      TEXCOORD_0: g.accessor(g.data(f(UV), 34962), 5126, n, 'VEC2'),
    };
    const indices = g.accessor(g.data(ib, 34963), big ? 5125 : 5123, part.I.length, 'SCALAR');
    d.meshes.push({ name, primitives: [{ attributes, indices, material, mode: 4 }] });
    nodeDef.mesh = d.meshes.length - 1;
  }
  d.nodes.push(nodeDef);
  const index = d.nodes.length - 1;
  if (parent === null) d.scenes[0].nodes.push(index); else (d.nodes[parent].children ||= []).push(index);
  return index;
}
