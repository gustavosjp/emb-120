// The engine as the owner had it generated (Tripo, two models), cut down to the bay behind each cowl door
// by tools/prep-engine-bay.py: about 100k triangles and one baked colour sheet each (tools/data/engine/bay_*.glb + bay_*_albd.png).
// The first is the right side of the PW118 (ignition box with red labels, blue P&WC plate, red duct), nose toward +x of its file; the second is the left side
// (gearbox flange and red duct forward, SIGNAL CONDITIONER, brown hoses with yellow clamps, struts and mount ring aft), nose toward -x of its file.
// Checked against the owner's photos of each side. Both are placed by a rotation, never a mirror.
// Both engines are the same, so the right side faces inboard on the left nacelle and outboard on the right one (and the other way for the left side).
// glTF metres, x to port. Fit to the cowl opening of lib/cowl.mjs (z 0.30..1.75, y -0.42..0.27) [EST: the generated models have no scale].
import { readFileSync } from 'node:fs';
import { MeshoptSimplifier as MS } from '../preview/node_modules/meshoptimizer/index.js';
await MS.ready;

/** One side as a relief: the depth seen square from its open face (tools/light-engine-bay.py) on a grid, one piece of sheet, so its vertices are not split. The normals all look out:
 *  the sheet's own relief carries the shading. Same axes as the scan. */
export function loadRelief(folder, side) {
  const q = JSON.parse(readFileSync(new URL(`depth_${side}.json`, folder), 'utf8')), raw = readFileSync(new URL(`depth_${side}.f32`, folder)), D = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), { w, h } = q, RIM = 14;   // cells left out all round: the scan is frayed where it was cut
  for (let pass = 0; pass < 12; pass++) { const F = Float32Array.from(D); let left = 0;   // pin holes and the frayed rim take the median of what is beside them
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (Number.isNaN(F[r * w + c])) { const near = []; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const v = F[(r + y) * w + c + x]; if (r + y >= 0 && r + y < h && c + x >= 0 && c + x < w && !Number.isNaN(v)) near.push(v); } if (near.length) D[r * w + c] = near.sort((a, b) => a - b)[near.length >> 1]; else left++; }
    if (!left) break; }
  const n = w * h, P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2), I = [];
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const i = r * w + c, u = (c + 0.5) / w, v = (r + 0.5) / h; P[i * 3] = q.x0 + u * (q.x1 - q.x0); P[i * 3 + 1] = q.y1 - v * (q.y1 - q.y0); P[i * 3 + 2] = -D[i]; N[i * 3 + 2] = 1; UV[i * 2] = u; UV[i * 2 + 1] = v;
    if (r >= RIM && c >= RIM && r + RIM < h && c + RIM < w && ![i, i + 1, i + w, i + w + 1].some((k) => Number.isNaN(D[k]))) I.push(i, i + w, i + 1, i + 1, i + w, i + w + 1); }
  return { P, N, UV, I: Uint32Array.from(I) };
}
/** Leaves out the triangles that move the surface less than `err` metres. */
export function thin(part, err) {
  const [J] = MS.simplify(part.I, part.P, 3, 0, err, ['ErrorAbsolute']), map = new Map(), keep = [], I = J.map((v) => { if (!map.has(v)) { map.set(v, keep.length); keep.push(v); } return map.get(v); }), pick = (A, k) => { const o = new Float32Array(keep.length * k); keep.forEach((v, i) => o.set(A.subarray(v * k, v * k + k), i * k)); return o; };
  return { ...part, P: pick(part.P, 3), N: pick(part.N, 3), uv: pick(part.uv, 2), I, count: keep.length, tris: I.length / 3 };
}

export function loadScan(path) {
  const buf = readFileSync(path), n = buf.readUInt32LE(12), doc = JSON.parse(buf.toString('utf8', 20, 20 + n)), bin = buf.subarray(20 + n + 8);
  const pr = doc.meshes[0].primitives[0];
  const get = (k) => { const a = doc.accessors[k], v = doc.bufferViews[a.bufferView], o = bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0), m = { VEC3: 3, VEC2: 2, SCALAR: 1 }[a.type];
    const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType]; return new T(bin.buffer.slice(o, o + a.count * m * T.BYTES_PER_ELEMENT)); };
  return { P: get(pr.attributes.POSITION), N: get(pr.attributes.NORMAL), UV: get(pr.attributes.TEXCOORD_0), I: get(pr.indices) };
}

// crop boxes of tools/prep-engine-bay.py in the file's glTF axes: x forward, y up, z falls from the open side (`open`) to the engine's middle (open - deep)
export const FIT = {
  // right side: x -0.41..0.115 forward, y 0.05..0.325 up, open side at z = +0.17, the engine's middle at z = 0
  right: { x0: -0.41, len: 0.525, y0: 0.05, hgt: 0.275, open: 0.17, deep: 0.17, fwd: 1 },
  // left side: x -0.227..0.075 (forward at -0.227), y 0.06..0.266, open side at z = -0.05, the middle at z = -0.31
  left: { x0: -0.227, len: 0.302, y0: 0.06, hgt: 0.206, open: -0.05, deep: 0.26, fwd: -1 },
};
const Z0 = 0.30, Z1 = 1.75, Y0 = -0.42, Y1 = 0.27, CX = 3.335, HALF = 0.35;

/** Places one side in the port nacelle: `face` +1 = the open side looks outboard (x+), -1 = inboard. Returns a part with uv. */
export function placeScan(scan, fit, face) {
  const sz = (Z1 - Z0) / fit.len, sy = (Y1 - Y0) / fit.hgt, sx = (HALF - 0.02) / fit.deep;
  const n = scan.P.length / 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = scan.P.subarray(i * 3, i * 3 + 3), [a, b, c] = scan.N.subarray(i * 3, i * 3 + 3);
    const d = z - fit.open;   // 0 at the open side, -deep at the middle
    P[i * 3] = CX + face * (HALF - 0.01 + d * sx); P[i * 3 + 1] = Y0 + (y - fit.y0) * sy; P[i * 3 + 2] = Z0 + (fit.fwd > 0 ? x - fit.x0 : fit.x0 + fit.len - x) * sz;
    const nx = face * c / sx, ny = b / sy, nz = fit.fwd * a / sz, l = Math.hypot(nx, ny, nz) || 1;
    N[i * 3] = nx / l; N[i * 3 + 1] = ny / l; N[i * 3 + 2] = nz / l;
  }
  // X = face * z, Z = fwd * x: a reflection when -face * fwd < 0; then turn the triangles round to keep their normals facing out
  const reflect = -face * fit.fwd < 0;
  const I = Uint32Array.from(scan.I); if (reflect) for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]];
  return { P, N, I, uv: Float32Array.from(scan.UV), count: n, tris: I.length / 3, min: [0, 0, 0], max: [0, 0, 0] };
}

/** x bounds of the skin per 5 cm of height and length (the smooth nacelle has its rings a few cm apart); a cell with no skin point takes its nearest. */
function skinBounds(skin, maxR = 3) {
  const S = 0.05, key = (y, z) => `${Math.round(y / S)},${Math.round(z / S)}`, box = new Map();
  for (let i = 0; i < skin.P.length; i += 3) { const k = key(skin.P[i + 1], skin.P[i + 2]), b = box.get(k) || [9, -9]; b[0] = Math.min(b[0], skin.P[i]); b[1] = Math.max(b[1], skin.P[i]); box.set(k, b); }
  return (y, z) => { for (let r = 0; r <= maxR; r++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) { if (Math.max(Math.abs(dy), Math.abs(dz)) !== r) continue; const b = box.get(key(y + dy * S, z + dz * S)); if (b) return b; } return null; };
}

/** Height of the skin's top over the bay's middle at length z (lowest of the samples within 3 cm). */
function skinTop(skin) {
  const m = new Map(), k = (z) => Math.round(z / 0.02);
  for (let i = 0; i < skin.P.length; i += 3) { if (Math.abs(skin.P[i] - CX) > 0.12 || skin.P[i + 1] < 0) continue; const j = k(skin.P[i + 2]); m.set(j, Math.max(m.get(j) ?? -9, skin.P[i + 1])); }
  return (z) => { let t = 9; for (let d = -1; d <= 1; d++) { const v = m.get(k(z) + d); if (v !== undefined) t = Math.min(t, v); } return t === 9 ? 0.15 : t; };
}

/** Keeps the triangles inside the nacelle skin (and on their own half of it): `skin` is the port nacelle part, `face` as above. */
export function insideSkin(part, skin, face) {
  const at = skinBounds(skin), top = skinTop(skin);
  const keep = [], lid = (z) => Math.min(0.215, top(z) - 0.04), P = Float32Array.from(part.P);
  for (let i = 0; i < P.length; i += 3) P[i + 1] = Math.min(P[i + 1], lid(P[i + 2]));   // cut straight under the hinge instead of a saw edge of whole triangles
  for (let t = 0; t < part.I.length; t += 3) {
    const c = [0, 1, 2].map((k) => (part.P[part.I[t] * 3 + k] + part.P[part.I[t + 1] * 3 + k] + part.P[part.I[t + 2] * 3 + k]) / 3), b = at(c[1], c[2]);
    if (!b || c[0] < b[0] + 0.025 || c[0] > b[1] - 0.025) continue;   // clear of the skin: the generated cowl's own skin goes with it
    if ((c[0] - CX) * face < -0.03) continue;
    if ((c[0] - CX) * face > 0.19 && c[1] > 0.155 && c[2] < 0.80) continue;   // a loose plate of the generated cowl's crown
    if ([0, 1, 2].every((k) => part.P[part.I[t + k] * 3 + 1] > lid(part.P[part.I[t + k] * 3 + 2]))) continue;   // the generated cowl's top skin, pale, under the hinge   // the other side's model fills the far half
    keep.push(part.I[t], part.I[t + 1], part.I[t + 2]);
  }
  return { ...part, P, I: Uint32Array.from(keep), tris: keep.length / 3 };
}

/** Same part moved to the right nacelle without mirroring (the engines are the same, so its sides stay as they are). */
export const toRight = (part) => { const P = Float32Array.from(part.P); for (let i = 0; i < P.length; i += 3) P[i] -= 2 * CX; return { ...part, P }; };

/** Dark lid over the main gear well at the cowl sill (z 0.28..0.83), where the well's own top is cut away so the open bay shows the engine
 *  down to the sill. Port frame; the caller mirrors it. */
export function wellShadow(Soup) {
  // a lid over the main gear well at the cowl sill, both faces dark; the well's own top is cut away under the bay
  const S = new Soup(), y = -0.418, z0 = 0.28, z1 = 0.83, a = CX - 0.43, b = CX + 0.43;   // the bay's floor, out to just inside the skin at the sill (x 3.78)
  S.quad([a, y, z0], [b, y, z0], [b, y, z1], [a, y, z1]); S.quad([a, y, z0], [a, y, z1], [b, y, z1], [b, y, z0]);
  return S.part();
}

/** Dark walls round the bay so its edges read as the cowl's frames instead of gaps: the aft and forward bulkheads (z 0.30 and 1.75) and a
 *  ceiling under the hinge strip, cut to the skin's inside. Port frame; the caller mirrors it. */
export function bayWalls(Soup, skin) {
  const S = new Soup(), at = skinBounds(skin, 1), top = skinTop(skin), B = 0.04;
  // every corner pulled 1.5 cm inside the skin at its own height and length, so nothing shows through the cowl
  const inn = (y, z, side) => { const b = at(y, z); return b ? [side < 0 ? b[0] + 0.03 : b[1] - 0.03, y, z] : null; };
  const strip = (pts) => { for (let k = 0; k < pts.length - 1; k++) { const [a0, a1] = pts[k], [b0, b1] = pts[k + 1]; if (a0 && a1 && b0 && b1) S.quad(a0, a1, b1, b0); } };
  for (const z of [Z0 + 0.008, Z1 - 0.008]) { const P = []; for (let y = Y0 - 0.02; y <= Math.min(0.20, top(z) - 0.09) + 1e-6; y += B) P.push([inn(y, z, -1), inn(y, z, 1)]); strip(P); }
  { const P = []; for (let z = Z0; z <= Z1 + 1e-6; z += B) { const y = Math.min(0.19, top(z) - 0.09); P.push([inn(y, z, -1), inn(y, z, 1)]); } strip(P); }   // ceiling under the hinge strip
  return S.part();
}
