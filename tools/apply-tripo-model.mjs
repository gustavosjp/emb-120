// Builds the MSFS 2024 EMB120ER.gltf + .bin exterior from the Blender-processed & wing-adjusted Tripo 3D assembly GLB,
// preserving 100% compatibility with PackageSources/.../model/EMB120ER.xml animations and EMB120_PALETTE.PNG.DDS.
// Usage: node tools/apply-tripo-model.mjs <tripo_assembled.glb> <SimObjects\...\EMB120ER dir> [preview dir]
import { readFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import * as D from './dims.mjs';
import { Gltf, Mesh, quatAxis, sub, add, norm } from './lib/gltf.mjs';
import { uvOf, writeDds, writePng } from './lib/palette.mjs';
import { addPropeller, writeBlurPng } from './lib/prop.mjs';
import { mainDoor, FRAMES } from './lib/main-door.mjs';
import { CKDOOR, DOOR_AT, SLIDE } from './lib/cockpit-openings.mjs';
import { smoothCabin, flattenBelly, zipSeam, windshield } from './lib/hull.mjs';
import { Soup, clipPart, wallOf, skinAt, fairingSide, decal } from './lib/details.mjs';
import { HATCH, cutHatch, elecBay } from './lib/elec-bay.mjs';
import { HATCH as HYD, hydBay } from './lib/hyd-bay.mjs';
import { flattenLumps, noseSensors } from './lib/nose-sensors.mjs';
import { fuelPanel, planes as fuelPlanes, FUEL, ADAPTER } from './lib/fuel-panel.mjs';
import { gearWell, doorRibs } from './lib/gear-well.mjs';
import { exhaust, DUCT_HOLES, TRIPO_EXHAUST, WING_IN_DUCT } from './lib/exhaust.mjs';
import { fuelStick, STICK } from './lib/fuel-stick.mjs';
import { COWL, COWL_DOOR, COWL_HINGE, COWL_IN_DOOR, COWL_IN_HINGE, OIL, OIL_HATCH, skinPoint, oilDoorFittings, oilTank, doorFittings, doorRim, edgeRivets, edgeLine, print, joinUv, nacelleSide, cowlDoorTrim, cowlLines, seamRing, ringRivets } from './lib/cowl.mjs';
import { mainGear, noseGear } from './lib/main-gear.mjs';
import { baggageDoor, FRAMES as BAG_FRAMES, pose as bagPose } from './lib/baggage-door.mjs';
import { skinDoors } from './lib/skin-doors.mjs';
import { cabin } from './lib/cabin.mjs';
import { cleanFin, strake, tailCone } from './lib/fin.mjs';
import { servicePanels, OXY } from './lib/service-panels.mjs';
import { loadRelief, thin, placeScan, insideSkin, toRight, wellShadow, bayWalls, FIT } from './lib/engine-scan.mjs';
import { smoothNacelle, onDeck, HINGE as NAC_HINGE, FLAP_HINGE } from './lib/nacelle.mjs';
import { inlet } from './lib/inlet.mjs';

const [, , assembledGlbPath, simDir, previewDir] = process.argv;
if (!assembledGlbPath || !simDir) {
  console.error('Usage: node tools/apply-tripo-model.mjs <tripo_assembled.glb> <simDir> [previewDir]');
  process.exit(2);
}

const TEX = 'EMB120_PALETTE.PNG.DDS';
const LIVERY_TEX = 'EMB120_LIVERY.PNG.DDS';
const rad = (d) => (d * Math.PI) / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const fromG = ([gx, gy, gz]) => [gz, -gx, gy];

function loadGlbParts(path) {
  const buf = readFileSync(path);
  const jsonLen = buf.readUInt32LE(12);
  const doc = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  const bin = buf.subarray(20 + jsonLen + 8);
  const parts = new Map();

  for (const node of doc.nodes || []) {
    if (node.mesh == null) continue;
    const mesh = doc.meshes[node.mesh];
    const prim = mesh.primitives[0];
    const posAcc = doc.accessors[prim.attributes.POSITION];
    const norAcc = doc.accessors[prim.attributes.NORMAL];
    const idxAcc = doc.accessors[prim.indices];

    const getTyped = (acc) => {
      const bv = doc.bufferViews[acc.bufferView];
      const off = bin.byteOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
      const mult = acc.type === 'VEC3' ? 3 : acc.type === 'VEC2' ? 2 : acc.type === 'VEC4' ? 4 : 1;
      if (acc.componentType === 5126) return new Float32Array(bin.buffer, off, acc.count * mult);
      if (acc.componentType === 5125) return new Uint32Array(bin.buffer, off, acc.count * mult);
      if (acc.componentType === 5123) return new Uint16Array(bin.buffer, off, acc.count * mult);
      if (acc.componentType === 5121) return new Uint8Array(bin.buffer, off, acc.count * mult);
      throw new Error(`Unsupported componentType ${acc.componentType}`);
    };

    const P = new Float32Array(getTyped(posAcc));
    const N = new Float32Array(getTyped(norAcc));
    const I = getTyped(idxAcc);

    if (node.scale || node.rotation || node.translation) {
      const [sx, sy, sz] = node.scale || [1, 1, 1];
      const [qx, qy, qz, qw] = node.rotation || [0, 0, 0, 1];
      const [tx, ty, tz] = node.translation || [0, 0, 0];
      const rot = (vx, vy, vz) => {
        const ix = qw * vx + qy * vz - qz * vy;
        const iy = qw * vy + qz * vx - qx * vz;
        const iz = qw * vz + qx * vy - qy * vx;
        const iw = -qx * vx - qy * vy - qz * vz;
        return [
          ix * qw + iw * -qx + iy * -qz - iz * -qy,
          iy * qw + iw * -qy + iz * -qx - ix * -qz,
          iz * qw + iw * -qz + ix * -qy - iy * -qx,
        ];
      };
      for (let i = 0; i < P.length; i += 3) {
        const [rx, ry, rz] = rot(P[i] * sx, P[i + 1] * sy, P[i + 2] * sz);
        P[i] = rx + tx; P[i + 1] = ry + ty; P[i + 2] = rz + tz;
        const [nx, ny, nz] = rot(N[i], N[i + 1], N[i + 2]);
        const nl = Math.hypot(nx, ny, nz) || 1;
        N[i] = nx / nl; N[i + 1] = ny / nl; N[i + 2] = nz / nl;
      }
    }

    let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], P[i + k]);
        max[k] = Math.max(max[k], P[i + k]);
      }
    }
    parts.set(node.name, { P, N, I, count: posAcc.count, tris: I.length / 3, min, max });
  }
  return parts;
}

// Weathering of the gear, its wells and the oil tank as vertex colours (glTF COLOR_0 multiplies the base colour) [Tu-154 study 22/12: its
// gear carries baked shade and dirt per part]: occlusion baked per vertex by tools/bake-gear-ao.py, brake dust rising from the ground on the
// gear, oily grime in the tank's crevices. Parts not in the bake get none.
const GEAR_AO = (() => { const f = new URL('./data/gear_ao.json', import.meta.url); try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return {}; } })();
function weathering(name, P, W, n) {
  const list = GEAR_AO[name]; if (!list) return null;
  const at = new Map(list.map(([x, y, z, a]) => [`${x},${y},${z}`, a])), C = new Float32Array(n * 3);
  // a rod has vertices only at its ends, often buried in the next part and so baked black, which darkened its whole length: the gear's small parts keep a floor
  const floor = /_CHROME$/.test(name) ? 0.85 : /^GEAR_(MAIN|NOSE)_/.test(name) && !/TYRE|WHEEL_DARK/.test(name) ? 0.45 : 0;
  const oil = name.startsWith('OIL_TANK'), well = name.startsWith('GEAR_WELL'), tyre = /TYRE/.test(name), painted = /GEAR_MAIN_._(STRUT|HUBS|CAPS|CHROME|BLOCK|PISTONS)$/.test(name);
  for (let i = 0; i < n; i++) {
    const q = [0, 1, 2].map((k) => Math.round(P[i * 3 + k] * 1000)); let a = at.get(q.join());
    for (let dx = -1; a === undefined && dx <= 1; dx++) for (let dy = -1; a === undefined && dy <= 1; dy++) for (let dz = -1; a === undefined && dz <= 1; dz++) a = at.get(`${q[0] + dx},${q[1] + dy},${q[2] + dz}`);
    a = Math.max(floor, Math.pow(a ?? 1, 0.8));
    if (well) a = 0.50 + 0.50 * a;   // baked with the doors closed, so nearly every point came out black; the real wells are lit from the ground when open
    const y = W[i * 3 + 1], dust = well || oil ? 0 : Math.min(1, Math.max(0, (-1.25 - y) / 0.8)) * (tyre ? 0.25 : painted ? 0.30 : 0.75);
    const grime = Math.min(1, (1 - a) * (oil ? 1.1 : 0.6) + dust), tint = oil ? [0.50, 0.40, 0.26] : [0.40, 0.36, 0.31];
    for (let k = 0; k < 3; k++) C[i * 3 + k] = a * (1 - grime + grime * tint[k]);
  }
  return C;
}

function addRawGltfNode(g, name, part, uvPair, material, originA = [0, 0, 0], parent = null, parentOriginA = [0, 0, 0]) {
  const d = g.doc;
  const origG = D.toG(originA);
  const nodeDef = { name, translation: D.toG(sub(originA, parentOriginA)), extensions: { ASOBO_unique_id: { id: name } } };

  if (part && part.tris > 0) {
    const vCount = part.count;
    const P = new Float32Array(vCount * 3);
    const N = part.N;
    const T = new Float32Array(vCount * 4);
    const UV = new Float32Array(vCount * 2);
    let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];

    for (let i = 0; i < vCount; i++) {
      const i3 = i * 3, i4 = i * 4, i2 = i * 2;
      const px = part.P[i3] - origG[0];
      const py = part.P[i3 + 1] - origG[1];
      const pz = part.P[i3 + 2] - origG[2];
      P[i3] = px; P[i3 + 1] = py; P[i3 + 2] = pz;
      if (px < min[0]) min[0] = px; if (px > max[0]) max[0] = px;
      if (py < min[1]) min[1] = py; if (py > max[1]) max[1] = py;
      if (pz < min[2]) min[2] = pz; if (pz > max[2]) max[2] = pz;

      const nx = N[i3], ny = N[i3 + 1], nz = N[i3 + 2];
      let tx, ty, tz;
      if (Math.abs(ny) < 0.9) { tx = nz; ty = 0; tz = -nx; }
      else { tx = 0; ty = -nz; tz = ny; }
      const tl = Math.hypot(tx, ty, tz) || 1;
      T[i4] = tx / tl; T[i4 + 1] = ty / tl; T[i4 + 2] = tz / tl; T[i4 + 3] = 1.0;
      UV[i2] = part.uv ? part.uv[i2] : uvPair[0]; UV[i2 + 1] = part.uv ? part.uv[i2 + 1] : uvPair[1];
    }

    if (part.uv && name.startsWith('ENGINE_')) {   // relief map: tangents along the sheet's u, w for sheets that come out mirrored
      const A = new Float32Array(vCount * 3), B = new Float32Array(vCount * 3), q = part.uv;
      for (let t = 0; t < part.I.length; t += 3) {
        const [i, j, k] = [part.I[t], part.I[t + 1], part.I[t + 2]], du1 = q[j * 2] - q[i * 2], dv1 = q[j * 2 + 1] - q[i * 2 + 1], du2 = q[k * 2] - q[i * 2], dv2 = q[k * 2 + 1] - q[i * 2 + 1], det = du1 * dv2 - du2 * dv1; if (Math.abs(det) < 1e-14) continue;
        for (let c = 0; c < 3; c++) { const e1 = P[j * 3 + c] - P[i * 3 + c], e2 = P[k * 3 + c] - P[i * 3 + c], a = (e1 * dv2 - e2 * dv1) / det, b = (e2 * du1 - e1 * du2) / det; for (const v of [i, j, k]) { A[v * 3 + c] += a; B[v * 3 + c] -= b; } }   // up on the sheet = -v
      }
      for (let v = 0; v < vCount; v++) { const n = [0, 1, 2].map((c) => N[v * 3 + c]), a = [0, 1, 2].map((c) => A[v * 3 + c]), d0 = n[0] * a[0] + n[1] * a[1] + n[2] * a[2], u = a.map((x, c) => x - n[c] * d0), l = Math.hypot(...u); if (l < 1e-12) continue; const h = u.map((x) => x / l), w = (n[1] * h[2] - n[2] * h[1]) * B[v * 3] + (n[2] * h[0] - n[0] * h[2]) * B[v * 3 + 1] + (n[0] * h[1] - n[1] * h[0]) * B[v * 3 + 2]; T.set([...h, w < 0 ? -1 : 1], v * 4); }
    }
    const big = vCount > 65535;
    const ib = big
      ? Buffer.from(new Uint32Array(part.I).buffer)
      : Buffer.from(new Uint16Array(part.I).buffer);
    const fBuf = (ta) => Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength);

    const attributes = {
      POSITION: g.accessor(g.data(fBuf(P), 34962), 5126, vCount, 'VEC3', { min, max }),
      NORMAL: g.accessor(g.data(fBuf(N), 34962), 5126, vCount, 'VEC3'),
      TANGENT: g.accessor(g.data(fBuf(T), 34962), 5126, vCount, 'VEC4'),
      TEXCOORD_0: g.accessor(g.data(fBuf(UV), 34962), 5126, vCount, 'VEC2'),
    };
    const C = weathering(name, P, part.P, vCount); if (C) attributes.COLOR_0 = g.accessor(g.data(fBuf(C), 34962), 5126, vCount, 'VEC3');
    const indices = g.accessor(g.data(ib, 34963), big ? 5125 : 5123, part.I.length, 'SCALAR');
    d.meshes.push({ name, primitives: [{ attributes, indices, material, mode: 4 }] });
    nodeDef.mesh = d.meshes.length - 1;
  }

  d.nodes.push(nodeDef);
  const index = d.nodes.length - 1;
  if (parent === null) d.scenes[0].nodes.push(index);
  else (d.nodes[parent].children ||= []).push(index);
  return index;
}

// Non-overlapping 4096x4096 Paintkit UV mapper matching tools/generate-livery.mjs to 0.000 px.
// Classifies per-triangle into a single contiguous UV chart (splitting only seam vertices shared between charts) so zero triangles ever wrap!
function computeChartUv(chartId, vx, vy, vz) {
  const clamp = (val, lo, hi) => Math.max(lo, Math.min(hi, val));
  let px = 0, py = 0;
  if (chartId === 0 || chartId === 1) {
    // Unified Fuselage + Fin + Rudder + Strake side profile (192.0 px/m, gentle crown/belly unwrap so roof/belly never stretch!)
    const isPort = chartId === 0;
    const cw = (vy > 0.92 && vy < 1.55) ? Math.sin((Math.PI * (vy - 0.92)) / (1.55 - 0.92)) ** 2 : 0;
    const bw = vy < -0.65 ? Math.min(1, (-0.65 - vy) / 0.45) : 0;
    const unfold = Math.max(0, 0.75 - Math.abs(vx));
    const yUv = vy + 0.24 * cw * unfold - 0.26 * bw * unfold;
    px = clamp(
      isPort ? 80 + ((8.65 - vz) / 20.50) * 3936 : 80 + ((vz + 11.85) / 20.50) * 3936,
      24,
      4072,
    );
    const pyTop = isPort ? 36 : 1216;
    py = clamp(pyTop + ((4.32 - yUv) / 5.94) * (5.94 * 192.0), pyTop - 10, pyTop + 1148);
  } else if (chartId === 2 || chartId === 3) {
    // Upper (2) & Lower (3) Wings + Flaps + Ailerons (clamped strictly inside chart so aft wing-root fillet never bleeds into nacelle band!)
    const isUpper = chartId === 2;
    const py0 = isUpper ? 2410 : 3010;
    px = clamp(70 + ((isUpper ? (9.95 - vx) : (vx + 9.95)) / 19.90) * 2980, 74, 3046);
    py = clamp(py0 + ((1.64 - vz) / 3.74) * 560, py0 + 4, py0 + 554);
  } else if (chartId === 4 || chartId === 5) {
    // Upper (4) & Lower (5) Horizontal Stabilizer + Elevators
    const isUpper = chartId === 4;
    const py0 = isUpper ? 2410 : 2830;
    px = clamp(3100 + ((isUpper ? (3.52 - vx) : (vx + 3.52)) / 7.04) * 940, 3104, 4036);
    py = clamp(py0 + ((-9.25 - vz) / 2.75) * 380, py0 + 4, py0 + 376);
  } else if (chartId === 8) {
    // Yellow forward tip of raised Wing Fence (px: 3058..3092, py: 2415..2465)
    px = 3075;
    py = 2440;
  } else {
    // PW118 Engine Nacelles + Chin + Main Gear Doors (6 = +X facing, 7 = -X facing)
    const isLeftChart = chartId === 6;
    const px0 = isLeftChart ? 70 : 2080;
    px = clamp(px0 + ((isLeftChart ? (2.45 - vz) : (vz + 2.32)) / 4.77) * 1940, px0 + 4, px0 + 1936);
    py = clamp(3610 + ((0.46 - vy) / 1.84) * 450, 3614, 4056);
  }
  return [px / 4096, py / 4096];
}

function addLiveryGltfNode(g, name, part, chartKind, material, originA = [0, 0, 0], parent = null, parentOriginA = [0, 0, 0]) {
  const d = g.doc;
  const origG = D.toG(originA);
  const nodeDef = { name, translation: D.toG(sub(originA, parentOriginA)), extensions: { ASOBO_unique_id: { id: name } } };

  if (part && part.tris > 0) {
    const vMap = new Map();
    const outP = [], outN = [], outT = [], outUV = [], outI = [];
    let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];

    const emitVert = (vi, chartId) => {
      const key = vi * 16 + chartId;
      let idx = vMap.get(key);
      if (idx !== undefined) return idx;
      idx = outP.length / 3;
      vMap.set(key, idx);

      const i3 = vi * 3;
      const wx = part.P[i3], wy = part.P[i3 + 1], wz = part.P[i3 + 2];
      const px = wx - origG[0], py = wy - origG[1], pz = wz - origG[2];
      outP.push(px, py, pz);
      if (px < min[0]) min[0] = px; if (px > max[0]) max[0] = px;
      if (py < min[1]) min[1] = py; if (py > max[1]) max[1] = py;
      if (pz < min[2]) min[2] = pz; if (pz > max[2]) max[2] = pz;

      const nx = part.N[i3], ny = part.N[i3 + 1], nz = part.N[i3 + 2];
      outN.push(nx, ny, nz);
      let tx, ty, tz;
      if (Math.abs(ny) < 0.9) { tx = nz; ty = 0; tz = -nx; }
      else { tx = 0; ty = -nz; tz = ny; }
      const tl = Math.hypot(tx, ty, tz) || 1;
      outT.push(tx / tl, ty / tl, tz / tl, 1.0);

      const uvP = part.uvP || part.P; // doors are painted as seen in another pose than the one they are modelled in
      const [u, v] = computeChartUv(chartId, uvP[i3], uvP[i3 + 1], uvP[i3 + 2]);
      outUV.push(u, v);
      return idx;
    };

    for (let t = 0; t < part.I.length; t += 3) {
      const a = part.I[t], b = part.I[t + 1], c = part.I[t + 2];
      const cx = (part.P[a * 3] + part.P[b * 3] + part.P[c * 3]) / 3;
      const cy = (part.P[a * 3 + 1] + part.P[b * 3 + 1] + part.P[c * 3 + 1]) / 3;
      const nx = (part.N[a * 3] + part.N[b * 3] + part.N[c * 3]) / 3;
      const ny = (part.N[a * 3 + 1] + part.N[b * 3 + 1] + part.N[c * 3 + 1]) / 3;

      let chartId = 0;
      if (chartKind === 'fuselage_tail') {
        const isPort = cx > 0.002 || (Math.abs(cx) <= 0.002 && nx >= 0);
        chartId = isPort ? 0 : 1;
      } else if (chartKind === 'wing') {
        const cz = (part.P[a * 3 + 2] + part.P[b * 3 + 2] + part.P[c * 3 + 2]) / 3;
        const isRaisedFence = Math.abs(cx) > 6.33 && Math.abs(cx) < 6.64 && cy > 0.035 && Math.abs(nx) > 0.45;
        if (isRaisedFence && cz > -0.22) {
          chartId = 8; // crisp yellow forward tip ONLY on the raised wing fence!
        } else {
          chartId = (ny >= -0.15 || isRaisedFence) ? 2 : 3;
        }
      } else if (chartKind === 'ht') {
        chartId = ny >= -0.05 ? 4 : 5;
      } else if (chartKind === 'nacelle_l') {
        chartId = (cx >= 3.31 || nx >= 0) ? 6 : 7;
      } else if (chartKind === 'nacelle_r') {
        chartId = (cx >= -3.31 && nx > 0) ? 6 : 7;
      }

      outI.push(emitVert(a, chartId), emitVert(b, chartId), emitVert(c, chartId));
    }

    { // tangents along +u of the paint atlas, w so that cross(N, T) * w runs up the image (Blender's +v): the normal map needs them
      const nV = outP.length / 3, TA = new Float64Array(nV * 3), BA = new Float64Array(nV * 3);
      for (let t = 0; t < outI.length; t += 3) {
        const [a, b, c] = [outI[t], outI[t + 1], outI[t + 2]], e1 = [0, 1, 2].map((k) => outP[b * 3 + k] - outP[a * 3 + k]), e2 = [0, 1, 2].map((k) => outP[c * 3 + k] - outP[a * 3 + k]);
        const du1 = outUV[b * 2] - outUV[a * 2], dv1 = -(outUV[b * 2 + 1] - outUV[a * 2 + 1]), du2 = outUV[c * 2] - outUV[a * 2], dv2 = -(outUV[c * 2 + 1] - outUV[a * 2 + 1]);
        const det = du1 * dv2 - du2 * dv1; if (Math.abs(det) < 1e-14) continue; const r = 1 / det;
        for (const v of [a, b, c]) for (let k = 0; k < 3; k++) { TA[v * 3 + k] += (e1[k] * dv2 - e2[k] * dv1) * r; BA[v * 3 + k] += (e2[k] * du1 - e1[k] * du2) * r; }
      }
      outT.length = 0;
      for (let v = 0; v < nV; v++) {
        const n = [outN[v * 3], outN[v * 3 + 1], outN[v * 3 + 2]]; let t = [TA[v * 3], TA[v * 3 + 1], TA[v * 3 + 2]];
        const d = t[0] * n[0] + t[1] * n[1] + t[2] * n[2]; t = t.map((q, k) => q - n[k] * d); let l = Math.hypot(...t);
        if (l < 1e-12) { t = Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [0, -n[2], n[1]]; l = Math.hypot(...t) || 1; }
        t = t.map((q) => q / l); const c = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
        outT.push(t[0], t[1], t[2], c[0] * BA[v * 3] + c[1] * BA[v * 3 + 1] + c[2] * BA[v * 3 + 2] < 0 ? -1 : 1);
      }
    }
    const vCount = outP.length / 3;
    const big = vCount > 65535;
    const ib = big
      ? Buffer.from(new Uint32Array(outI).buffer)
      : Buffer.from(new Uint16Array(outI).buffer);
    const fBuf = (arr) => Buffer.from(new Float32Array(arr).buffer);

    const attributes = {
      POSITION: g.accessor(g.data(fBuf(outP), 34962), 5126, vCount, 'VEC3', { min, max }),
      NORMAL: g.accessor(g.data(fBuf(outN), 34962), 5126, vCount, 'VEC3'),
      TANGENT: g.accessor(g.data(fBuf(outT), 34962), 5126, vCount, 'VEC4'),
      TEXCOORD_0: g.accessor(g.data(fBuf(outUV), 34962), 5126, vCount, 'VEC2'),
    };
    const indices = g.accessor(g.data(ib, 34963), big ? 5125 : 5123, outI.length, 'SCALAR');
    d.meshes.push({ name, primitives: [{ attributes, indices, material, mode: 4 }] });
    nodeDef.mesh = d.meshes.length - 1;
  }

  d.nodes.push(nodeDef);
  const index = d.nodes.length - 1;
  if (parent === null) d.scenes[0].nodes.push(index);
  else (d.nodes[parent].children ||= []).push(index);
  return index;
}

function mirrorPartX(pt) {
  const P = new Float32Array(pt.P);
  const N = new Float32Array(pt.N);
  const I = new Uint32Array(pt.I.length);
  for (let i = 0; i < P.length; i += 3) {
    P[i] = -P[i];
    N[i] = -N[i];
  }
  for (let t = 0; t < pt.I.length; t += 3) {
    I[t] = pt.I[t];
    I[t + 1] = pt.I[t + 2];
    I[t + 2] = pt.I[t + 1];
  }
  return {
    P,
    N,
    I,
    count: pt.count,
    tris: pt.tris,
    min: [-pt.max[0], pt.min[1], pt.min[2]],
    max: [-pt.min[0], pt.max[1], pt.max[2]],
  };
}

const parts = loadGlbParts(assembledGlbPath);
// Ensure 100% port/starboard nacelle & main-gear symmetry from the complete sculpted Left nacelle/gear assembly
for (const suffix of ['', '_CHIN']) {
  if (parts.has(`TRIPO_NACELLE_L${suffix}`)) {
    parts.set(`TRIPO_NACELLE_R${suffix}`, mirrorPartX(parts.get(`TRIPO_NACELLE_L${suffix}`)));
  }
}
parts.delete('TRIPO_NACELLE_R_TOP');
parts.delete('TRIPO_NACELLE_R_SUB');
for (const suffix of ['STRUT', 'TYRE1', 'TYRE2']) { // the sculpted doors are replaced by GEAR_DOOR_MAIN_* (section 2)
  if (parts.has(`TRIPO_GEAR_MAIN_L_${suffix}`)) {
    parts.set(`TRIPO_GEAR_MAIN_R_${suffix}`, mirrorPartX(parts.get(`TRIPO_GEAR_MAIN_L_${suffix}`)));
  }
}
const g = new Gltf('EMB120ER');
const tex = g.texture(TEX);
const liveryTex = g.texture(LIVERY_TEX), liveryNorm = g.texture('EMB120_LIVERY_NORM.PNG.DDS'), liveryComp = g.texture('EMB120_LIVERY_COMP.PNG.DDS');
const lampMat = (n, c) => g.material(`EMB120_Lamp${n}`, { pbrMetallicRoughness: { baseColorFactor: [...c.map((v) => 0.25 + 0.55 * v), 1], metallicFactor: 0.1, roughnessFactor: 0.12 }, emissiveFactor: c, doubleSided: true });
const M = {
  // the paint's own relief (seams, rivets, boots, window recesses) and its metal-rough-AO, from tools/generate-livery.mjs; the values are in the map
  liveryGloss: g.material('EMB120_LiveryGloss', { pbrMetallicRoughness: { baseColorTexture: { index: liveryTex }, metallicRoughnessTexture: { index: liveryComp }, metallicFactor: 1, roughnessFactor: 1 }, normalTexture: { index: liveryNorm }, occlusionTexture: { index: liveryComp }, doubleSided: true, alphaMode: 'MASK', alphaCutoff: 0.5 }),   // alpha 0 = cabin windows
  liveryNacelle: g.material('EMB120_LiveryNacelle', { pbrMetallicRoughness: { baseColorTexture: { index: liveryTex }, metallicRoughnessTexture: { index: liveryComp }, metallicFactor: 1, roughnessFactor: 1 }, normalTexture: { index: liveryNorm }, occlusionTexture: { index: liveryComp }, doubleSided: true }),
  paintGloss: g.material('EMB120_PaintGloss', { pbrMetallicRoughness: { baseColorTexture: { index: tex }, metallicFactor: 0.05, roughnessFactor: 0.26 }, doubleSided: true }),
  rubber: g.material('EMB120_Rubber', { pbrMetallicRoughness: { baseColorTexture: { index: tex }, metallicFactor: 0.0, roughnessFactor: 0.86 }, doubleSided: true }),
  metal: g.material('EMB120_Metal', { pbrMetallicRoughness: { baseColorTexture: { index: tex }, metallicFactor: 0.78, roughnessFactor: 0.30 }, doubleSided: true }),
  propBlade: g.material('EMB120_PropBlade', { pbrMetallicRoughness: { baseColorTexture: { index: tex }, metallicFactor: 0.08, roughnessFactor: 0.36 }, doubleSided: true }),
// Plain see-through glass, nearly colourless, one surface per pane. 0.8.1 used the sim's windshield shader (ASOBO_material_windshield_v3)
// with no parameters and no textures: its default micro-scratches, detail normal and refraction were stretched over the pane's tiny
// UV patch and the glass came out frosted, with a radial smear and doubled streaks. Do not bring it back without
// its own UVs, scratch/detail textures and wiper mask.
  probe: g.material('EMB120_Probe', { pbrMetallicRoughness: { baseColorFactor: [0.62, 0.62, 0.61, 1], metallicFactor: 0.95, roughnessFactor: 0.32 }, doubleSided: true }),
  decal: g.material('EMB120_Decals', { pbrMetallicRoughness: { baseColorTexture: { index: g.texture('EMB120_DECALS.PNG.DDS') }, metallicFactor: 0.0, roughnessFactor: 0.45 }, doubleSided: true }),
  nosePrint: g.material('EMB120_NosePrint', { pbrMetallicRoughness: { baseColorTexture: { index: g.texture('EMB120_BAY.PNG.DDS') }, metallicFactor: 0.0, roughnessFactor: 0.45 }, alphaMode: 'BLEND', doubleSided: true }),
  bayPrint: g.material('EMB120_BayPrint', { pbrMetallicRoughness: { baseColorTexture: { index: g.texture('EMB120_BAY.PNG.DDS') }, metallicFactor: 0.0, roughnessFactor: 0.42 }, doubleSided: true }),
  extPrint: g.material('EMB120_ExtPrint', { pbrMetallicRoughness: { baseColorTexture: { index: g.texture('EMB120_EXT.PNG.DDS') }, metallicFactor: 0.0, roughnessFactor: 0.45 }, alphaMode: 'BLEND', doubleSided: true }),
  hydSkinPrint: g.material('EMB120_HydSkinPrint', { pbrMetallicRoughness: { baseColorTexture: { index: g.texture('EMB120_HYD.PNG.DDS') }, metallicFactor: 0.0, roughnessFactor: 0.45 }, alphaMode: 'BLEND', doubleSided: true }),
  hydPrint: g.material('EMB120_HydPrint', { pbrMetallicRoughness: { baseColorTexture: { index: g.texture('EMB120_HYD.PNG.DDS') }, metallicFactor: 0.0, roughnessFactor: 0.42 }, doubleSided: true }),
  doorSkinPrint: g.material('EMB120_DoorSkinPrint', { pbrMetallicRoughness: { baseColorTexture: { index: g.texture('EMB120_DOOR.PNG.DDS') }, metallicFactor: 0.0, roughnessFactor: 0.45 }, alphaMode: 'BLEND', doubleSided: true }),
  stow: g.material('EMB120_Stow', { pbrMetallicRoughness: { baseColorTexture: { index: g.texture('EMB120_STOW.PNG.DDS') }, metallicFactor: 0.0, roughnessFactor: 0.55 }, doubleSided: true }),
  doorPrint: g.material('EMB120_DoorPrint', { pbrMetallicRoughness: { baseColorTexture: { index: g.texture('EMB120_DOOR.PNG.DDS') }, metallicFactor: 0.0, roughnessFactor: 0.42 }, doubleSided: true }),
  // dark amber lens when off: with the bright one nobody could tell, by day, whether it was lit
  lampAmberDoor: g.material('EMB120_LampDoorTransit', { pbrMetallicRoughness: { baseColorFactor: [0.16, 0.055, 0.012, 1], metallicFactor: 0.1, roughnessFactor: 0.12 }, emissiveFactor: [1, 0.45, 0.08], doubleSided: true }),
  finEdge: g.material('EMB120_FinEdge', { pbrMetallicRoughness: { baseColorFactor: [0.06, 0.11, 0.095, 1], metallicFactor: 0, roughnessFactor: 0.35 }, doubleSided: true }),
  shadow: g.material('EMB120_CockpitShadow', { pbrMetallicRoughness: { baseColorFactor: [0.030, 0.032, 0.036, 1], metallicFactor: 0, roughnessFactor: 0.95 }, doubleSided: true }),
  lampRed: lampMat('Red', [1, 0.03, 0.02]), lampGreen: lampMat('Green', [0.02, 1, 0.20]), lampWhite: lampMat('White', [1, 1, 1]), lampWarm: lampMat('Warm', [1, 0.95, 0.80]), lampOff: g.material('EMB120_LampOff', { pbrMetallicRoughness: { baseColorFactor: [0.72, 0.68, 0.55, 1], metallicFactor: 0.1, roughnessFactor: 0.12 }, doubleSided: true }),
  glass: g.material('EMB120_Glass', { pbrMetallicRoughness: { baseColorFactor: [0.16, 0.20, 0.21, 0.38], metallicFactor: 0, roughnessFactor: 0.02 }, alphaMode: 'BLEND', doubleSided: true }),
  // landing light: greenish glass, chrome bowl, the lamp's own silvery lens
  ldgGlass: g.material('EMB120_LdgGlass', { pbrMetallicRoughness: { baseColorFactor: [0.40, 0.56, 0.55, 0.26], metallicFactor: 0, roughnessFactor: 0.03 }, alphaMode: 'BLEND', doubleSided: true }),
  chrome: g.material('EMB120_Chrome', { pbrMetallicRoughness: { baseColorFactor: [0.80, 0.82, 0.82, 1], metallicFactor: 1, roughnessFactor: 0.12 }, doubleSided: true }),
  lampLens: g.material('EMB120_LampLens', { pbrMetallicRoughness: { baseColorFactor: [0.46, 0.52, 0.52, 1], metallicFactor: 0.75, roughnessFactor: 0.22 }, emissiveFactor: [1, 0.94, 0.80], doubleSided: true }),
  hit: g.material('EMB120_ExtHitbox', { pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 0], metallicFactor: 0, roughnessFactor: 1 }, alphaMode: 'BLEND', doubleSided: true, extensions: { ASOBO_tags: { tags: ['Collision'] } } }),
  // cockpit panes: one-sided, so they are drawn from outside only. From the seats the simulator mirrored the sun, the sky and the wipers in them
  // nearly black tint: in daylight the former grey (0.16, 0.20, 0.21 at 38 %) lit up brighter than the cockpit behind it and hid it, a flat olive pane
  pane: g.material('EMB120_CockpitPane', { pbrMetallicRoughness: { baseColorFactor: [0.012, 0.018, 0.018, 0.16], metallicFactor: 0, roughnessFactor: 0.02 }, alphaMode: 'BLEND', doubleSided: false }),
};
const paint = (n) => uvOf(n);
const SHADOW_Z = 4.14;   // aft of the interior's bulkhead

function alignNoseWheelPart(pt) {
  // Un-steers Tripo's right nose wheel (originally yawed +39 deg and rolled -1.5 deg) to 0.00 deg straight ahead,
  // grounded at Y = -2.150 m, centered at X = -0.142 m, Z = 6.215 m directly beneath the oleo strut.
  let mx = 0, my = 0, mz = 0;
  const n = pt.count;
  for (let i = 0; i < pt.P.length; i += 3) {
    mx += pt.P[i]; my += pt.P[i + 1]; mz += pt.P[i + 2];
  }
  mx /= n; my /= n; mz /= n;

  const ry = rad(-39.0), cy = Math.cos(ry), sy = Math.sin(ry);
  const rr = rad(1.5), cr = Math.cos(rr), sr = Math.sin(rr);
  const P = new Float32Array(pt.P.length);
  const N = new Float32Array(pt.N.length);
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];

  for (let i = 0; i < pt.P.length; i += 3) {
    const dx = pt.P[i] - mx, dy = pt.P[i + 1] - my, dz = pt.P[i + 2] - mz;
    const x1 = dx * cy + dz * sy, z1 = -dx * sy + dz * cy;
    const x2 = x1 * cr - dy * sr, y2 = x1 * sr + dy * cr;
    P[i] = x2; P[i + 1] = y2; P[i + 2] = z1;

    const nx1 = pt.N[i] * cy + pt.N[i + 2] * sy, nz1 = -pt.N[i] * sy + pt.N[i + 2] * cy;
    const nx2 = nx1 * cr - pt.N[i + 1] * sr, ny2 = nx1 * sr + pt.N[i + 1] * cr;
    const nl = Math.hypot(nx2, ny2, nz1) || 1;
    N[i] = nx2 / nl; N[i + 1] = ny2 / nl; N[i + 2] = nz1 / nl;

    for (let k = 0; k < 3; k++) {
      if (P[i + k] < min[k]) min[k] = P[i + k];
      if (P[i + k] > max[k]) max[k] = P[i + k];
    }
  }

  const shiftX = -0.142 - (min[0] + max[0]) / 2;
  const shiftY = -2.150 - min[1];
  const shiftZ = 6.215 - (min[2] + max[2]) / 2;
  for (let i = 0; i < P.length; i += 3) {
    P[i] += shiftX; P[i + 1] += shiftY; P[i + 2] += shiftZ;
  }
  return {
    P,
    N,
    I: new Uint32Array(pt.I),
    count: pt.count,
    tris: pt.tris,
    min: [min[0] + shiftX, min[1] + shiftY, min[2] + shiftZ],
    max: [max[0] + shiftX, max[1] + shiftY, max[2] + shiftZ],
  };
}

/** Scales a wheel about its axle to the real tyre diameter and stands it on the ground (glTF y = GROUND_Z). */
function fitTyre(pt, diameter, widthScale = 1) {
  const r0 = -(pt.min[2] - pt.max[2]) / 2, k = diameter / 2 / r0, c = [(pt.min[0] + pt.max[0]) / 2, pt.min[1] + r0, (pt.min[2] + pt.max[2]) / 2];
  const at = (v, i) => (i === 0 ? c[0] + (v - c[0]) * widthScale : i === 1 ? D.GROUND_Z + diameter / 2 + (v - c[1]) * k : c[2] + (v - c[2]) * k);
  return { ...pt, P: Float32Array.from(pt.P, (v, i) => at(v, i % 3)), min: pt.min.map(at), max: pt.max.map(at) };
}

// ---- Landing gear wells and doors -----------------------------------------------------------------------------------------------------
// The three legs retract FORWARD (glTF +Z). Tripo sculpted the wells only around the extended legs (and the open doors as part of the
// skin), so each well is cut out of the mesh as a box, lined, and closed by four doors that follow the original skin. As on the real
// aircraft: the long forward pair opens only for the transit and is shut again with the gear down; the short aft pair, around the leg,
// stays open with it.
// Frames: 0 = retracted, 100 = down (A:GEAR ... POSITION). Doors open over 0..LEG_START, the legs move over LEG_START..LEG_END, the
// forward doors shut over LEG_END..100. tools/check-gear-doors.mjs checks the clearances.
const LEG_START = 20, LEG_END = 80, DOOR_THICK = 0.016, DOOR_GAP = 0.003;
const WELL = {
  // cx/half: centre and half width; z0/z1: aft/forward end; split: aft/forward door joint, just ahead of the extended leg; y1: ceiling; pivotY: leg hinge; legDeg/doorDeg: travel
  nose: { cx: 0, half: 0.44, z0: 5.98, split: 6.53, z1: 7.62, y1: -0.40, pivotY: -0.80, legDeg: 96, doorDeg: 88 },
  main: { cx: 3.335, half: 0.35, z0: -1.00, split: 0.16, z1: 0.80, y1: -0.22, pivotY: -0.82, legDeg: 95, doorDeg: 86 },
};

// Splits a part by the box |x - cx| < half, y < y1, z0 < z < z1 (triangles are cut along the planes, so the edges are straight).
function cutBox(pt, { cx, half, y1, z0, z1 }) {
  const planes = [[0, 1, cx - half], [0, -1, cx + half], [1, -1, y1], [2, 1, z0], [2, -1, z1]]; // axis, side kept inside, value
  const P = Array.from(pt.P), N = Array.from(pt.N), outI = [], inI = [];
  const lerpVert = (a, b, t) => {
    for (let k = 0; k < 3; k++) { P.push(lerp(P[a * 3 + k], P[b * 3 + k], t)); }
    const n = norm([0, 1, 2].map((k) => lerp(N[a * 3 + k], N[b * 3 + k], t)));
    N.push(...n);
    return P.length / 3 - 1;
  };
  const fan = (poly, dst) => { for (let i = 2; i < poly.length; i++) dst.push(poly[0], poly[i - 1], poly[i]); };
  for (let t = 0; t < pt.I.length; t += 3) {
    let poly = [pt.I[t], pt.I[t + 1], pt.I[t + 2]];
    if (planes.some(([ax, sg, v]) => poly.every((i) => sg * (P[i * 3 + ax] - v) <= 0))) { outI.push(...poly); continue; }
    for (const [ax, sg, v] of planes) {
      const dist = (i) => sg * (P[i * 3 + ax] - v);
      const keep = [], drop = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], da = dist(a), db = dist(b);
        (da >= 0 ? keep : drop).push(a);
        if ((da > 0 && db < 0) || (da < 0 && db > 0)) { const m = lerpVert(a, b, da / (da - db)); keep.push(m); drop.push(m); }
      }
      if (drop.length > 2) fan(drop, outI);
      poly = keep;
      if (poly.length < 3) break;
    }
    if (poly.length > 2) fan(poly, inI);
  }
  const base = { ...pt, P: new Float32Array(P), N: new Float32Array(N), count: P.length / 3 };
  return {
    outside: { ...base, I: new Uint32Array(outI), tris: outI.length / 3 },
    inside: { ...base, I: new Uint32Array(inI), tris: inI.length / 3 },
  };
}

// Belly skin y(x, z) over a well as the smooth surface through the intact skin around it: robust least squares on the downward-facing
// vertices, so the sculpted well, the open doors and small antennas are rejected as outliers.
function fitBelly(pt, { cx, half, z0, z1 }, band, anyFacing = false) {
  const zc = (z0 + z1) / 2, zh = (z1 - z0) / 2 + 0.5, xh = half + 0.06;
  const basis = (x, z) => {
    const u = (x - cx) / xh, w = (z - zc) / zh, u2 = u * u;
    return [1, w, w * w, w * w * w, u, u * w, u2, u2 * w, u2 * w * w, u2 * u2, u2 * u2 * w];
  };
  let pts = [];
  for (let i = 0; i < pt.P.length; i += 3) {
    const x = pt.P[i], y = pt.P[i + 1], z = pt.P[i + 2];
    if (Math.abs(x - cx) < xh && Math.abs(z - zc) < zh && y > band[0] && y < band[1] && (anyFacing ? Math.abs(pt.N[i + 1]) > 0.8 : pt.N[i + 1] < -0.8)) pts.push([basis(x, z), y]);
  }
  let c = null, rms = 0;
  for (const tol of [Infinity, 0.06, 0.03, 0.015, 0.01, 0.01]) {
    if (c) pts = pts.filter(([b, y]) => Math.abs(b.reduce((s, v, k) => s + v * c[k], 0) - y) < tol);
    const n = 11, A = Array.from({ length: n }, () => new Float64Array(n + 1));
    for (const [b, y] of pts) for (let r = 0; r < n; r++) { for (let k = 0; k < n; k++) A[r][k] += b[r] * b[k]; A[r][n] += b[r] * y; }
    for (let r = 0; r < n; r++) {
      let piv = r;
      for (let k = r + 1; k < n; k++) if (Math.abs(A[k][r]) > Math.abs(A[piv][r])) piv = k;
      [A[r], A[piv]] = [A[piv], A[r]];
      for (let k = 0; k < n; k++) if (k !== r) { const f = A[k][r] / A[r][r]; for (let q = r; q <= n; q++) A[k][q] -= f * A[r][q]; }
    }
    c = A.map((row, r) => row[n] / row[r]);
    rms = Math.sqrt(pts.reduce((s, [b, y]) => s + (b.reduce((q, v, k) => q + v * c[k], 0) - y) ** 2, 0) / pts.length);
  }
  console.log(`  belly skin fit: ${pts.length} vertices, rms ${(rms * 1000).toFixed(1)} mm`);
  return (x, z) => basis(x, z).reduce((s, v, k) => s + v * c[k], 0);
}

// Indexed grid (rows x cols of glTF points) as a part with smooth normals; `facing` is the side the faces must look at.
function gridPart(rows, facing) {
  const nr = rows.length, nc = rows[0].length, P = [], I = [], N = new Float32Array(nr * nc * 3);
  for (const r of rows) for (const q of r) P.push(...q);
  for (let i = 0; i < nr - 1; i++) for (let k = 0; k < nc - 1; k++) {
    const a = i * nc + k, b = a + 1, c = a + nc, d = c + 1;
    I.push(a, b, d, a, d, c);
  }
  let flip = 0;
  const face = (t) => {
    const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map((v) => P.slice(v * 3, v * 3 + 3)), u = sub(b, a), v = sub(c, a);
    return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  };
  for (let t = 0; t < I.length; t += 3) flip += face(t).reduce((s, v, k) => s + v * facing[k], 0);
  if (flip < 0) for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]];
  for (let t = 0; t < I.length; t += 3) { const f = face(t); for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) N[I[t + j] * 3 + k] += f[k]; }
  for (let i = 0; i < N.length; i += 3) { const n = norm([N[i], N[i + 1], N[i + 2]]); N.set(n, i); }
  return { P: new Float32Array(P), N, I: new Uint32Array(I), count: nr * nc, tris: I.length / 3 };
}

function joinParts(list) {
  const P = [], N = [], I = [];
  for (const q of list) { const o = P.length / 3; for (const v of q.P) P.push(v); for (const v of q.N) N.push(v); for (const i of q.I) I.push(i + o); }
  return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 };
}

/** Sub-part made of the triangles t (index of the first corner) that pass `keep`; the rest comes back as `rest`. */
function splitPartTris(part, keep) {
  const a = [], b = []; for (let t = 0; t < part.I.length; t += 3) (keep(t) ? a : b).push(part.I[t], part.I[t + 1], part.I[t + 2]);
  const map = new Map(), P = [], N = [], I = a.map((i) => { if (!map.has(i)) { map.set(i, map.size); for (let k = 0; k < 3; k++) { P.push(part.P[i * 3 + k]); N.push(part.N[i * 3 + k]); } } return map.get(i); });
  return { hit: { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: map.size, tris: I.length / 3 }, rest: { ...part, I: new Uint32Array(b), tris: b.length / 3 } };
}
/** Lens of an exterior light: ellipsoid at c with half axes r (glTF metres). */
function lens(c, r) {
  const P = [], N = [], I = [], A = 14, B = 10;
  for (let b = 0; b <= B; b++) for (let a = 0; a <= A; a++) {
    const t = (Math.PI * b) / B, f = (2 * Math.PI * a) / A, d = [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)], n = d.map((v, k) => v / r[k]), l = Math.hypot(...n);
    P.push(...d.map((v, k) => c[k] + v * r[k])); N.push(...n.map((v) => v / l)); if (b < B && a < A) { const i = b * (A + 1) + a; I.push(i, i + 1, i + A + 1, i + 1, i + A + 2, i + A + 1); }
  }
  return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 };
}
/** Dark shell 2 mm inside the skin of the cockpit, closed aft: beyond some distance the sim stops drawing the interior model, and the windows showed the
 * white inside of the hull ("ghost cockpit"). The interior's own lining is further in and hides it from the seats. */
function cockpitShadow(fus, z0, z1) {
  // cut exactly at the disc: keeping only whole triangles left a ragged gap in front of it, where the white hull showed through the glass
  const { hit } = clipPart(fus, [[0, 0, 1, z0], [0, 0, -1, -z1]]), P = new Float32Array(hit.P), Q = [], n = [];
  for (let i = 0; i < P.length; i += 3) { const s = Math.sign(P[i] * hit.N[i] + (P[i + 1] - 0.05) * hit.N[i + 1]) || 1; for (let k = 0; k < 3; k++) P[i + k] -= 0.002 * s * hit.N[i + k]; }
  // it leaves the doorway open (lib/cockpit-openings.mjs): every point of the edge has its partner on the rim of the opening
  const cy = (CKDOOR.top - 0.60) / 2, hy = (CKDOOR.top + 0.60) / 2, way = (p) => { const dx = p[0], dy = p[1] - cy, m = Math.min(CKDOOR.half / Math.max(1e-6, Math.abs(dx)), hy / Math.max(1e-6, Math.abs(dy))); return [dx * m, cy + dy * m, z0]; };
  // the wall takes the cut edge itself, so it meets the shell without a slit
  for (let t = 0; t < hit.I.length; t += 3) for (let k = 0; k < 3; k++) { const a = hit.I[t + k] * 3, b = hit.I[t + ((k + 1) % 3)] * 3; if (Math.abs(hit.P[a + 2] - z0) < 1e-5 && Math.abs(hit.P[b + 2] - z0) < 1e-5) { { const [p, q] = [P.subarray(b, b + 3), P.subarray(a, a + 3)], [u, v] = [way(p), way(q)]; Q.push(...p, ...q, ...v, ...p, ...v, ...u); for (let m = 0; m < 6; m++) n.push(0, 0, 1); } } }
  return joinParts([{ ...hit, P }, { P: new Float32Array(Q), N: new Float32Array(n), I: Uint32Array.from({ length: Q.length / 3 }, (_, i) => i) }]);
}

// Forward ('') and aft ('AFT_') door spans of a well
const doorPairs = (w) => [['', { ...w, z0: w.split }], ['AFT_', { ...w, z1: w.split }]];

// One door in its CLOSED pose: hinge at x = cx + sg * half, free edge on the well's centreline. Returns the painted skin with its
// edges, the inner face, and the hinge line.
function doorParts(w, skin, sg) {
  const NX = 8, NZ = 26, xs = [], zs = [];
  for (let i = 0; i <= NX; i++) xs.push(w.cx + sg * lerp(w.half - DOOR_GAP, DOOR_GAP / 10, i / NX));
  for (let i = 0; i <= NZ; i++) zs.push(lerp(w.z0 + DOOR_GAP, w.z1 - DOOR_GAP, i / NZ));
  const at = (x, z, d = 0) => [x, skin(x, z) + d, z];
  const skinPart = gridPart(zs.map((z) => xs.map((x) => at(x, z))), [0, -1, 0]);
  const edge = (pts, facing) => gridPart([pts.map(([x, z]) => at(x, z)), pts.map(([x, z]) => at(x, z, DOOR_THICK))], facing);
  const xa = xs[0], xb = xs[NX], za = zs[0], zb = zs[NZ];
  const inner = gridPart(zs.map((z) => xs.map((x) => at(x, z, DOOR_THICK))), [0, 1, 0]);
  const painted = joinParts([skinPart, // the edges carry the outer paint, so the closed joint does not show as a light line
    edge(zs.map((z) => [xa, z]), [sg, 0, 0]), edge(zs.map((z) => [xb, z]), [-sg, 0, 0]),
    edge(xs.map((x) => [x, za]), [0, 0, -1]), edge(xs.map((x) => [x, zb]), [0, 0, 1]),
  ]);
  return { skin: painted, inner, h0: at(xa, za), h1: at(xa, zb) };
}

// Ceiling and four walls of a well, the walls ending just inside the skin.
function linerPart(w, skin) {
  const n = 20, e = 0.002, xa = w.cx - w.half - e, xb = w.cx + w.half + e;
  const seq = (a, b) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
  const wall = (pts, facing) => gridPart([pts.map(([x, z]) => [x, skin(x, z) + 0.004, z]), pts.map(([x, z]) => [x, w.y1, z])], facing);
  const zs = seq(w.z0 - e, w.z1 + e), xs = seq(xa, xb);
  return joinParts([
    wall(zs.map((z) => [xa, z]), [1, 0, 0]), wall(zs.map((z) => [xb, z]), [-1, 0, 0]),
    wall(xs.map((x) => [x, zs[0]]), [0, 0, 1]), wall(xs.map((x) => [x, zs[n]]), [0, 0, -1]),
    gridPart([zs[0], zs[n]].map((z) => [[xa, w.y1, z], [xb, w.y1, z]]), [0, -1, 0]),
  ]);
}

// Tripo's nacelle has holes where its sculpted doors were attached, just above the hinge lines. Rebuilds the flank there as a smooth
// radius r(angle, z) around the nacelle axis fitted to the intact skin, 3 mm under it. sg: +1 outboard, -1 inboard (port nacelle).
function flankPatch(pt, w, sg) {
  const ox = w.cx - 0.015, oy = -0.60, TAU0 = 0.55, TAU1 = 1.75, z0 = w.z0 - 0.06, z1 = 0.45;
  const P = new Float32Array(pt.P.length), N = new Float32Array(pt.P.length);
  const used = new Uint8Array(pt.count);
  for (const i of pt.I) used[i] = 1;
  for (let v = 0, i = 0; v < pt.count; v++, i += 3) {
    const dx = sg * (pt.P[i] - ox), dy = oy - pt.P[i + 1], r = Math.hypot(dx, dy) || 1;
    P[i] = Math.atan2(dx, dy); P[i + 1] = used[v] ? -r : 9; P[i + 2] = pt.P[i + 2];
    N[i + 1] = -(sg * pt.N[i] * dx - pt.N[i + 1] * dy) / r;
  }
  const fit = fitBelly({ P, N }, { cx: (TAU0 + TAU1) / 2, half: (TAU1 - TAU0) / 2, z0, z1 }, [-0.66, -0.36]);
  const rows = Array.from({ length: 25 }, (_, i) => lerp(z0, z1, i / 24)).map((z) => Array.from({ length: 17 }, (_, k) => {
    const a = lerp(TAU0, TAU1, k / 16), r = -fit(a, z) - 0.003;
    return [ox + sg * r * Math.sin(a), oy - r * Math.cos(a), z];
  }));
  return cutBox(gridPart(rows, [sg, -0.5, 0]), w).outside;
}

const mirrorG = ([x, y, z]) => [-x, y, z];

// Adds a door as an animated node: origin on the hinge, closed at frame 0, open from LEG_START; a forward door shuts again by frame 100.
function addDoorNode(g, name, door, sg, w, chartKind, material, hangPaint, shutsDown) {
  const p0 = fromG(door.h0), axis = norm(sub(fromG(door.h1), p0)); // hinge line pointing forward
  const node = g.node(name, null, null, p0);
  const skinPart = { ...door.skin };
  if (hangPaint) { // paint it as it hangs when open (the "LE" code of the nose doors reads on the ground)
    skinPart.uvP = new Float32Array(skinPart.P);
    for (let i = 0; i < skinPart.P.length; i += 3) {
      skinPart.uvP[i] = door.h0[0];
      skinPart.uvP[i + 1] = door.h0[1] - Math.abs(skinPart.P[i] - door.h0[0]);
    }
  }
  addLiveryGltfNode(g, `${name}_SKIN`, skinPart, chartKind, material, p0, node, p0);
  addRawGltfNode(g, `${name}_INNER`, door.inner, paint('strut'), M.paintGloss, p0, node, p0);
  const keys = [0, 4, 8, 12, 16, LEG_START, LEG_END, 84, 88, 92, 96, 100];
  const open = (k) => smoothstep(0, LEG_START, k) - (shutsDown ? smoothstep(LEG_END, 100, k) : 0);
  // hinge on glTF +x (sg > 0): the free edge is towards -x and goes down, then outwards
  g.animate(name, node, 'rotation', keys, keys.map((k) => quatAxis(axis, sg * w.doorDeg * open(k)))); return node;
}

// Leg rotation: forward and up by `deg` until LEG_START, down from LEG_END.
/** Node at the axle that turns the wheels: one turn in 360 frames, a frame a degree, the way the sim's own tire templates count. */
const STEER_SIGN = -1, ROLL_SIGN = -1;
function rollNode(g, name, at, parent, parentAt) {
  const node = g.node(name, null, null, at, parent, parentAt), keys = Array.from({ length: 13 }, (_, k) => k * 30);
  g.animate(name, node, 'rotation', keys, keys.map((a) => quatAxis([0, 1, 0], ROLL_SIGN * a))); return node;
}
function animateLeg(g, name, node, deg) {
  const keys = [0, LEG_START, 32, 44, 56, 68, LEG_END, 100];
  g.animate(name, node, 'rotation', keys, keys.map((k) => quatAxis([0, 1, 0], deg * (1 - Math.min(1, Math.max(0, (k - LEG_START) / (LEG_END - LEG_START)))))));
}

// 1. Clean skin (lib/hull.mjs), separate sculpted nose-gear oleo strut, and UV-map TRIPO_FUSELAGE to 4K Livery
let noseUpperStrutPart = null, noseSkin = null, cockpitWindows = null, bag = null; const hullParts = [];
{
  const whole = parts.get('TRIPO_FUSELAGE');
  if (whole) {
    const wings = ['TRIPO_WING_IN_L', 'TRIPO_WING_IN_R'].map((n) => parts.get(n));
    smoothCabin(whole); const belly = flattenBelly([whole, ...wings]); hullParts.push(belly); addLiveryGltfNode(g, 'TRIPO_BELLY', belly, 'fuselage_tail', M.liveryGloss);
    for (const [k, w] of wings.entries()) { const seam = zipSeam(whole, w, (p) => p[0] * (k ? -1 : 1) > -0.02 && p[2] > -3.7 && p[2] < 1.6); hullParts.push(seam); addLiveryGltfNode(g, `TRIPO_SEAM_${'LR'[k]}`, seam, 'fuselage_tail', M.liveryGloss); }
    cockpitWindows = windshield(whole);
    noseSkin = fitBelly(whole, WELL.nose, [-1.12, -0.80]);
    // everything the box takes out (belly skin, sculpted well and open doors) goes, except the leg itself, below the skin
    const { outside: fus, inside } = cutBox(cockpitWindows.body, WELL.nose);
    const iStrut = [];
    for (let t = 0; t < inside.I.length; t += 3) {
      const tri = [inside.I[t], inside.I[t + 1], inside.I[t + 2]];
      const [cx, cy, cz] = [0, 1, 2].map((k) => tri.reduce((s, v) => s + inside.P[v * 3 + k], 0) / 3);
      if (cy < -1.075 && cz < 6.50 && Math.abs(cx) < 0.24) iStrut.push(...tri);
    }
    const uncut = flattenLumps(fus), hyd = hydBay(uncut), { hull: hull1, door } = cutHatch(hyd.hull), fwd = mainDoor(hull1), bagDoor = baggageDoor(fwd.hull);
    // tail: clean fin, rudder, strakes and cone in place of the generated ones (lib/fin.mjs); starboard service panels (lib/service-panels.mjs)
    { const q = cleanFin(parts.get('TRIPO_FIN'), parts.get('TRIPO_RUDDER')); parts.set('TRIPO_FIN', q.fin); parts.set('TRIPO_RUDDER', q.rudder);
      for (const [t, sg] of [['L', 1], ['R', -1]]) { const at = skinAt([bagDoor.hull], 0, [[-0.7, 0.3], [-8.9, -6.4]]); parts.set(`TRIPO_STRAKE_${t}`, strake(sg, (y, z) => { try { const v = Math.abs(at(sg, y, z)); return v > 0.02 ? v : null; } catch { return null; } })); } }
    const cone = tailCone(bagDoor.hull), service = servicePanels(cone.rest, [...hullParts, parts.get('TRIPO_WING_IN_R')]), hull = service.hull;
    addLiveryGltfNode(g, 'TRIPO_FUSELAGE_CONE', cone.skin, 'fuselage_tail', M.liveryGloss); addRawGltfNode(g, 'TAIL_CONE_METAL', cone.metal, paint('ckSteel'), M.metal); addRawGltfNode(g, 'TAIL_CONE_DARK', cone.dark, paint('ckBlack'), M.rubber); addRawGltfNode(g, 'TAIL_CONE_SCREEN', cone.mesh, paint('ckFer'), M.metal);
    addRawGltfNode(g, 'TAIL_CONE_PRINTS', joinUv([print(cone.marks.SG_OUTLET, [440, 960, 560, 984], 4, 1), print(cone.marks.APU_DRAIN, [440, 990, 560, 1014], 4, 1)]), [0, 0], M.extPrint);
    { const o = service.oxy, LOOK = { lining: ['bayPaint', M.paintGloss], dark: ['ckBlack', M.rubber], seal: ['ckBlack', M.rubber], white: ['white', M.paintGloss], metal: ['ckSteel', M.metal], steel: ['ckAlu', M.metal], brass: ['ckBrass', M.metal], green: ['ckGreen', M.paintGloss], orange: ['doorOrange', M.paintGloss], plate: ['white', M.paintGloss] };
      for (const [k, q] of Object.entries(o.bay)) addRawGltfNode(g, `OXY_PANEL_${k.toUpperCase()}`, q, paint(LOOK[k][0]), LOOK[k][1]); addRawGltfNode(g, 'OXY_PANEL_FACE', o.face, [0, 0], M.extPrint);
      const p0 = fromG(o.pivot), ax = norm(sub(fromG(o.pivot.map((v, k) => v + o.axis[k])), p0)), node = g.node('OXY_DOOR', null, null, p0), keys = [0, 20, 40, 60, 80, 100];
      addLiveryGltfNode(g, 'OXY_DOOR_SKIN', o.skin, 'fuselage_tail', M.liveryGloss, p0, node, p0); for (const [k, q] of Object.entries(o.door)) addRawGltfNode(g, `OXY_DOOR_${k.toUpperCase()}`, q, paint(LOOK[k][0]), LOOK[k][1], p0, node, p0); addRawGltfNode(g, 'OXY_DOOR_CARD', o.card, [0, 0], M.extPrint, p0, node, p0);
      g.animate('OXY_DOOR', node, 'rotation', keys, keys.map((k) => quatAxis(ax, OXY.deg * (k / 100))));
      const c = fromG(o.needle.at), nn = g.node('OXY_NEEDLE', null, null, c), na = norm(sub(fromG(o.needle.at.map((v, k) => v + o.needle.axis[k])), c)); addRawGltfNode(g, 'OXY_NEEDLE_WHITE', o.needle.part, paint('white'), M.paintGloss, c, nn, c); g.animate('OXY_NEEDLE', nn, 'rotation', [0, 25, 50, 75, 100], [0, 25, 50, 75, 100].map((k) => quatAxis(na, -1.8 * k)));   // 0..100 = 0..2,000 psi, clockwise
      for (const [k, q] of Object.entries(service.fixed)) addRawGltfNode(g, `SERVICE_PANELS_${k.toUpperCase()}`, q, paint(LOOK[k][0]), LOOK[k][1]); addRawGltfNode(g, 'SERVICE_PANELS_PRINTS', service.prints, [0, 0], M.extPrint); }
    bag = { ...bagDoor, uncut: fwd.hull, cut: hull };
    hullParts.push(hull); hullParts.push(cone.skin); addLiveryGltfNode(g, 'TRIPO_FUSELAGE', hull, 'fuselage_tail', M.liveryGloss);
    { // pitots, vanes and antennas of the forward fuselage (lib/nose-sensors.mjs)
      const L = { steel: ['ckFer', M.probe], dark: ['ckFrame', M.metal], black: ['ckBlack', M.paintGloss], white: ['white', M.paintGloss], tan: ['hydTan', M.paintGloss] }, q = noseSensors(uncut);
      for (const [k, part] of Object.entries(q.parts)) addRawGltfNode(g, `NOSE_SENSORS_${k.toUpperCase()}`, part, paint(L[k][0]), L[k][1]);
    }
    addRawGltfNode(g, 'COCKPIT_SHADOW', cockpitShadow(joinParts([hull, cockpitWindows.skin]), SHADOW_Z, 6.40), paint('prop'), M.shadow);
    addLiveryGltfNode(g, 'WINDOW_FRAMES', cockpitWindows.skin, 'fuselage_tail', M.liveryGloss);
    addRawGltfNode(g, 'WINDOW_SEALS', cockpitWindows.seal, paint('boot'), M.rubber);
    { // electrical compartment on the left of the nose (lib/elec-bay.mjs); its hatch opens with L:EMB120_ELEC_HATCH
      const bay = elecBay(uncut, door), p0 = fromG(bay.hinge[0]), node = g.node('ELEC_HATCH', null, null, p0), axis = norm(sub(fromG(bay.hinge[1]), p0)), keys = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
      const LOOK = { edge: ['white', M.paintGloss], rib: ['bayPaint', M.paintGloss], trim: ['ckIvory', M.paintGloss], arm: ['ckIvory', M.paintGloss], inner: ['bayPaint', M.paintGloss], metal: ['ckSteel', M.metal], latch: ['ckFer', M.metal], black: ['ckBlack', M.rubber], dark: ['ckBlack', M.rubber], wall: ['bayPaint', M.paintGloss], wallRivet: ['bayPaint', M.paintGloss], frame: ['ckIvory', M.paintGloss], red: ['ckDarkRed', M.paintGloss], battery: ['ckTrim', M.paintGloss], batteryTop: ['bayRed', M.paintGloss], green: ['bayGreen', M.paintGloss], brown: ['bayBrown', M.paintGloss], white: ['ckWhite', M.paintGloss], sleeve: ['baySleeve', M.rubber], cable: ['ckNickel', M.rubber], unit: ['bayUnit', M.paintGloss], copper: ['bayCopper', M.paintGloss], hose: ['ckFrame', M.rubber], yellow: ['ckYellow', M.paintGloss] };
      addLiveryGltfNode(g, 'ELEC_HATCH_SKIN', bay.door.skin, 'fuselage_tail', M.liveryGloss, p0, node, p0);
      for (const [k, part] of Object.entries(bay.door)) if (k !== 'skin') addRawGltfNode(g, `ELEC_HATCH_${k.toUpperCase()}`, part, paint(LOOK[k][0]), LOOK[k][1], p0, node, p0);
      g.animate('ELEC_HATCH', node, 'rotation', keys, keys.map((k) => quatAxis(axis, -HATCH.deg * (k / 100))));
      for (const [k, part] of Object.entries(bay.fixed)) addRawGltfNode(g, `ELEC_BAY_${k.toUpperCase()}`, part, paint(LOOK[k][0]), LOOK[k][1]);
      addRawGltfNode(g, 'ELEC_BAY_PLATES', bay.plates, [0, 0], M.bayPrint); addRawGltfNode(g, 'NOSE_MARKS', bay.marks, [0, 0], M.nosePrint);
      bay.breakers.forEach((b, k) => { const n = `NOSE_CB_${k + 1}`, node = g.node(n, null, null, [0, 0, 0]);   // pulled 6 mm out
        addRawGltfNode(g, `ELEC_BAY_CB_${k + 1}`, b.body, paint('ckFer'), M.metal, [0, 0, 0], node, [0, 0, 0]); addRawGltfNode(g, `ELEC_BAY_CB_FACE_${k + 1}`, b.face, [0, 0], M.bayPrint, [0, 0, 0], node, [0, 0, 0]); addRawGltfNode(g, `ELEC_BAY_CB_HIT_${k + 1}`, b.pad, [0, 0], M.hit);
        g.animate(n, node, 'translation', [0, 100], [[0, 0, 0], [0, 0, 0.006]]); });
      { // emergency power supply: one material per lamp, as each has its own brightness
        const E = bay.eps, C = { V27: [[0.012, 0.10, 0.055], [0.05, 1, 0.35]], V25: [[0.30, 0.13, 0.02], [1, 0.50, 0.06]], V24: [[0.30, 0.13, 0.02], [1, 0.50, 0.06]], V20: [[0.30, 0.13, 0.02], [1, 0.50, 0.06]], HOT: [[0.05, 0.006, 0.010], [1, 0.05, 0.03]], HEAT: [[0.012, 0.10, 0.055], [0.05, 1, 0.35]], CELLS: [[0.05, 0.006, 0.010], [1, 0.05, 0.03]] };
        for (const [k, part] of Object.entries(E.lamps)) addRawGltfNode(g, `ELEC_BAY_EPS_${k}`, part, [0, 0], g.material(`EMB120_LampEps${k}`, { pbrMetallicRoughness: { baseColorFactor: [...C[k][0], 1], metallicFactor: 0.1, roughnessFactor: 0.14 }, emissiveFactor: C[k][1], doubleSided: true }));
        const v0 = fromG(E.pivot), lever = g.node('EPS_LEVER', null, null, v0), dips = g.node('EPS_DIPS', null, null, [0, 0, 0]);
        addRawGltfNode(g, 'ELEC_BAY_EPS_LEVER', E.lever, paint('ckSteel'), M.metal, v0, lever, v0); addRawGltfNode(g, 'ELEC_BAY_EPS_DIPS', E.dips, paint('ckBone'), M.paintGloss, [0, 0, 0], dips, [0, 0, 0]);
        g.animate('EPS_LEVER', lever, 'rotation', [0, 50, 100], [0, 0.5, 1].map((k) => quatAxis([1, 0, 0], E.throw * k))); g.animate('EPS_DIPS', dips, 'translation', [0, 100], [[0, 0, 0], E.slide]);
        addRawGltfNode(g, 'ELEC_BAY_EPS_HIT_TEST', E.padTest, [0, 0], M.hit); addRawGltfNode(g, 'ELEC_BAY_EPS_HIT_CELLS', E.padCells, [0, 0], M.hit);
      }
    }
    { // forward door with its airstair (lib/main-door.mjs): follows INTERACTIVE POINT OPEN:0; L:EMB120_FWD_DOOR_LID opens the lid of the control panel outside
      const G = M.paintGloss, X = M.metal, LOOK = { band: ['bayPaint', G], liner: ['ckIvory', G], seal: ['ckBlack', M.rubber], white: ['white', G], hole: ['ckFrame', M.rubber], tread: ['ckBlack', M.rubber], yellow: ['ckYellow', G], metal: ['ckSteel', X], dark: ['ckFrame', X], red: ['ckRed', G], slot: ['ckBlack', M.rubber], redOut: ['ckRed', G], maroon: ['doorMaroon', G], orange: ['doorOrange', G], brass: ['ckBrass', X], black: ['ckBlack', M.rubber], button: ['doorBlue', G], lampRing: ['ckFer', X], cream: ['doorCream', G], beige: ['doorBeige', G], floor: ['ckFloor', M.rubber], void: ['ckBlack', M.rubber], curtain: ['doorCurtain', M.rubber], alu: ['ckAlu', X], steel: ['ckFer', X], pipe: ['hydPipe', X], foil: ['ckTrim', X], blanket: ['hydManifold', G], lime: ['hydLime', G], blue: ['wellBlue', G], navy: ['hydBlue', G], green: ['oxyGreen', G], tan: ['ckBeige', G], brown: ['bayBrown', G] };
      const at = { DOOR: { n: null, p: fwd.pivot } }, put = (n, parts, p0, node) => { for (const [k, part] of Object.entries(parts)) addRawGltfNode(g, `${n}_${k.toUpperCase()}`, part, k === 'lamp' ? [0, 0] : paint(LOOK[k][0]), k === 'lamp' ? M.lampAmberDoor : (n === 'CLOSET' || n === 'CKPT_DOOR_FACE') && part.uv ? M.stow : LOOK[k][1], p0, node, p0); };
      const child = (name, key, pivot, parent) => { const p = fromG(pivot), a = at[parent], n = g.node(name, null, null, a ? sub(p, fromG(a.p)) : p, a ? a.n : undefined); at[key] = { n, p: pivot }; return [n, p]; }, spin = (name, n, deg) => g.animate(name, n, 'rotation', FRAMES, deg.map((v) => quatAxis([1, 0, 0], v)));
      { const [n, p] = child('FWD_DOOR', 'DOOR', fwd.pivot); addLiveryGltfNode(g, 'FWD_DOOR_SKIN', fwd.skin, 'fuselage_tail', M.liveryGloss, p, n, p); put('FWD_DOOR', fwd.door, p, n); addRawGltfNode(g, 'FWD_DOOR_MARKS', fwd.doorMarks, [0, 0], M.doorSkinPrint, p, n, p); spin('FWD_DOOR', n, fwd.angles); }
      { const [n, p] = child('FWD_DOOR_HANDLE', 'HANDLE', fwd.handle.pivot, 'DOOR'); put('FWD_DOOR_HANDLE', fwd.handle.parts, p, n); g.animate('FWD_DOOR_HANDLE', n, 'rotation', [0, 50, 100], [0, 0.5, 1].map((k) => quatAxis([1, 0, 0], fwd.handle.deg * k))); }
      { const [n, p] = child('FWD_DOOR_LID', 'LID', fwd.lid.pivot); addLiveryGltfNode(g, 'FWD_DOOR_LID_SKIN', fwd.lid.skin, 'fuselage_tail', M.liveryGloss, p, n, p); put('FWD_DOOR_LID', fwd.lid.parts, p, n); g.animate('FWD_DOOR_LID', n, 'rotation', [0, 50, 100], [0, 0.5, 1].map((k) => quatAxis([1, 0, 0], fwd.lid.deg * k))); }
      put('FWD_DOOR_PANEL', fwd.panel); addRawGltfNode(g, 'FWD_DOOR_PANEL_FACE', fwd.face, [0, 0], M.doorPrint); addRawGltfNode(g, 'FWD_DOOR_WARNINGS', fwd.marks, [0, 0], M.doorSkinPrint); put('FWD_DOOR_WAY', fwd.way); addRawGltfNode(g, 'FWD_DOOR_WAY_SIGN', fwd.sign, [0, 0], M.doorPrint); put('CLOSET', fwd.closet.parts); { const p = fromG([CKDOOR.hinge[0], 0, CKDOOR.hinge[1]]), n = g.node('CKPT_DOOR_AFT', null, null, p); put('CKPT_DOOR_AFT', fwd.leaf, p, n); put('CKPT_DOOR_FACE', fwd.closet.leaf, p, n); addRawGltfNode(g, 'CKPT_DOOR_PLAN', fwd.closet.plan, [0, 0], M.doorPrint, p, n, p); g.animate('CKPT_DOOR_AFT', n, 'rotation', CKDOOR.frames, CKDOOR.frames.map((k) => quatAxis([0, 0, 1], DOOR_AT(k)))); }
      for (const [k, b] of Object.entries(fwd.bodies)) { const [n, p] = child(`FWD_DOOR_${k}`, k, b.pivot, b.parent); put(`FWD_DOOR_${k}`, b.parts, p, n); if (b.plate) addRawGltfNode(g, 'FWD_DOOR_PLACARD', b.plate, [0, 0], M.doorPrint, p, n, p); spin(`FWD_DOOR_${k}`, n, b.angles); }
    }
    { // hydraulic compartment on the right (lib/hyd-bay.mjs): L:EMB120_HYD_HATCH opens it; L:EMB120_GEAR_DOOR_VALVE is the lever that lets the gear doors down on the ground
      const p0 = fromG(hyd.hinge[0]), node = g.node('HYD_HATCH', null, null, p0), axis = norm(sub(fromG(hyd.hinge[1]), p0)), keys = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], G = M.paintGloss;
      const LOOK = { edge: ['white', G], arm: ['ckIvory', G], inner: ['bayPaint', G], metal: ['ckSteel', M.metal], latch: ['ckFer', M.metal], black: ['ckBlack', M.rubber], pouch: ['hydPouch', G], wall: ['hydPanel', G], rivet: ['hydPanel', G], lime: ['hydLime', G], trim: ['ckIvory', G], pipe: ['hydPipe', M.metal], white: ['ckBone', G], yellow: ['ckYellow', G], blue: ['hydBlue', G], manifold: ['hydManifold', G], copper: ['bayCopper', G], steel: ['ckNickel', M.metal], alu: ['ckAlu', G], pin: ['ckFrame', G] };
      addLiveryGltfNode(g, 'HYD_HATCH_SKIN', hyd.door.skin, 'fuselage_tail', M.liveryGloss, p0, node, p0);
      for (const [k, part] of Object.entries(hyd.door)) if (k !== 'skin') addRawGltfNode(g, `HYD_HATCH_${k.toUpperCase()}`, part, paint(LOOK[k][0]), LOOK[k][1], p0, node, p0);
      addRawGltfNode(g, 'HYD_HATCH_PLATE', hyd.doorPlates, [0, 0], M.hydPrint, p0, node, p0); addRawGltfNode(g, 'HYD_HATCH_MARKS', hyd.doorMarks, [0, 0], M.hydSkinPrint, p0, node, p0);
      g.animate('HYD_HATCH', node, 'rotation', keys, keys.map((k) => quatAxis(axis, HYD.deg * (k / 100))));
      for (const [k, part] of Object.entries(hyd.fixed)) addRawGltfNode(g, `HYD_BAY_${k.toUpperCase()}`, part, paint(LOOK[k][0]), LOOK[k][1]);
      addRawGltfNode(g, 'HYD_BAY_PLATES', hyd.plates, [0, 0], M.hydPrint); addRawGltfNode(g, 'NOSE_MARKS_RIGHT', hyd.marks, [0, 0], M.hydSkinPrint);
      const v0 = fromG(hyd.lever.pivot), lever = g.node('HYD_LEVER', null, null, v0); for (const [k, part] of Object.entries(hyd.lever.parts)) addRawGltfNode(g, `HYD_LEVER_${k.toUpperCase()}`, part, paint(LOOK[k][0]), LOOK[k][1], v0, lever, v0);
      g.animate('HYD_LEVER', lever, 'rotation', [0, 50, 100], [0, 0.5, 1].map((k) => quatAxis([1, 0, 0], hyd.lever.deg * k)));
    }
    if (iStrut.length) {
      noseUpperStrutPart = { ...inside, I: new Uint32Array(iStrut), tris: iStrut.length / 3 };
    }
  }
}

/** What is left of a part outside the planes, touching only the triangles that reach into `box` (the planes' own bounds): the rest keeps its shared vertices. */
function cutNear(part, planes, box) {
  const r = splitPartTris(part, (t) => box.every(([lo, hi], k) => { const v = [0, 1, 2].map((j) => part.P[part.I[t + j] * 3 + k]); return Math.max(...v) >= lo && Math.min(...v) <= hi; }));
  const near = Object.values(r).find((q) => q !== r.rest); return near.I.length ? joinParts([r.rest, clipPart(near, planes).rest]) : r.rest;
}

/** Flat end over the outline a cut left on the plane x = x0: the cut's edges joined to their mean. */
function flatEnd(q, x0) {
  const S = new Soup(), E = [], v = (i) => [...q.P.subarray(i * 3, i * 3 + 3)], on = (p) => Math.abs(p[0] - x0) < 1e-4;
  for (let t = 0; t < q.I.length; t += 3) { const T = [0, 1, 2].map((k) => v(q.I[t + k])); for (let k = 0; k < 3; k++) if (on(T[k]) && on(T[(k + 1) % 3]) && !on(T[(k + 2) % 3])) E.push([T[k], T[(k + 1) % 3]]); }
  if (E.length) { const c = [0, 1, 2].map((k) => E.reduce((m, e) => m + e[0][k] + e[1][k], 0) / (2 * E.length)); for (const [a, b] of E) S.tri(b, a, c); }
  return S.part();
}

// Main gear wells: cut the port nacelle and the wing inside it, then mirror to starboard
const flanks = joinParts([-1, 1].map((sg) => flankPatch(parts.get('TRIPO_NACELLE_L'), WELL.main, sg)));
// The sculpted nacelle is dented aft and ragged at the wing: behind the intake it is replaced by a smooth loft (lib/nacelle.mjs)
const nacelleLoft = smoothNacelle(parts.get('TRIPO_NACELLE_L'), { zFront: 2.15, keep: 2.20 }), airInlet = inlet(nacelleLoft.front);   // the inlet replaces the generated chin
parts.set('TRIPO_NACELLE_L', nacelleLoft); parts.delete('TRIPO_NACELLE_L_CHIN'); parts.delete('TRIPO_NACELLE_R_CHIN');
// the gear doors follow the smooth loft, so they close flush with it (the generated belly bulged 4 cm lower)
const mainSkin = (() => { const w = WELL.main, at = skinAt([parts.get('TRIPO_NACELLE_L')], 1, [[w.cx - w.half - 0.1, w.cx + w.half + 0.1], [w.z0 - 0.1, w.z1 + 0.1]]);
  return (x, z) => at(-1, Math.min(w.cx + w.half + 0.05, Math.max(w.cx - w.half - 0.05, x)), Math.min(w.z1 + 0.05, Math.max(w.z0 - 0.05, z))); })();
parts.set('TRIPO_NACELLE_L', cutBox(parts.get('TRIPO_NACELLE_L'), WELL.main).outside);   // the smooth nacelle has no sculpted exhaust left to cut (lib/nacelle.mjs)
for (const hole of DUCT_HOLES) parts.set('TRIPO_NACELLE_L', cutNear(parts.get('TRIPO_NACELLE_L'), hole, [[3.05, 3.49], [-0.80, 0.10], [hole.at(-2)[3], -hole.at(-1)[3]]]));
const nacelleSkin = parts.get('TRIPO_NACELLE_L');   // whole, for fitting the engine inside it (lib/engine-scan.mjs)
const cowlCut = clipPart(parts.get('TRIPO_NACELLE_L'), COWL_DOOR); parts.set('TRIPO_NACELLE_L', cowlCut.rest);   // outboard cowl door (lib/cowl.mjs)
const cowlInCut = clipPart(parts.get('TRIPO_NACELLE_L'), COWL_IN_DOOR); parts.set('TRIPO_NACELLE_L', cowlInCut.rest);   // inboard cowl door
parts.set('TRIPO_NACELLE_R', mirrorPartX({ ...parts.get('TRIPO_NACELLE_L'), min: [0, 0, 0], max: [0, 0, 0] }));
for (const [tag, cx] of [['L', WELL.main.cx], ['R', -WELL.main.cx]]) {
  for (const p of [`TRIPO_WING_IN_${tag}`, `TRIPO_WING_OUT_${tag}`]) {
    if (parts.has(p)) parts.set(p, cutBox(parts.get(p), { ...WELL.main, cx }).outside);
  }
}

// The wing passes through the nacelle where the exhaust duct now is: cut it out so it does not show inside (lib/exhaust.mjs)
// The wing and the flaps end at the sides of the nacelle flap: cut straight there, each with a wall over the open end
for (const [t, s] of [['L', 1], ['R', -1]]) for (const [w, x0, x1] of [[`TRIPO_WING_IN_${t}`, 2.862, 3.45], [`TRIPO_WING_OUT_${t}`, 3.10, 3.732], [`TRIPO_FLAP_IN_${t}`, 2.855, 3.45], [`TRIPO_FLAP_OUT_${t}`, 3.10, 3.742]]) if (parts.has(w)) {
  const q = parts.get(w), rest = cutNear(q, [[s, 0, 0, x0], [-s, 0, 0, -x1], [0, 0, -1, 0.98]], [[Math.min(s * x0, s * x1), Math.max(s * x0, s * x1)], [-9, 9], [-9, -0.98]]);
  const flap = w.includes('FLAP'); parts.set(w, { ...q, ...(flap ? joinParts([rest, flatEnd(rest, s * (w.includes('_IN_') ? x0 : x1))]) : rest) });
}
// (not needed with the smooth nacelle) for (const [t, s] of [['L', 1], ['R', -1]]) for (const w of [`TRIPO_WING_IN_${t}`, `TRIPO_WING_OUT_${t}`]) if (parts.has(w)) parts.set(w, clipPart(parts.get(w), WING_IN_DUCT.map(([a, b, c, d]) => [a * s, b, c, d])).rest);

// Clear covers cut out of the wing: tip corner (two position lamps and the strobe) and leading edge next to the nacelle (landing light), each with a wall behind
// A lump of the scanned mesh on the upper skin of the tip (x 9.66 to 9.80, 5 cm high) is pressed down to the skin around it, and the fairing's trailing edge meets the aileron's
{ const Z = [-1.2, -1.1, -1.0, -0.9, -0.8, -0.7, -0.6, -0.5, -0.4], IN = [0.216, 0.229, 0.243, 0.255, 0.261, 0.263, 0.264, 0.263, 0.259], OUT = [0.254, 0.262, 0.269, 0.274, 0.277, 0.279, 0.279, 0.277, 0.272];
  const at = (T, z) => { const k = Math.max(0, Math.min(Z.length - 2, Math.floor((z - Z[0]) / 0.1))), f = Math.max(0, Math.min(1, (z - Z[k]) / 0.1)); return T[k] + (T[k + 1] - T[k]) * f; }, h = (x, z) => { const f = Math.max(0, Math.min(1, (x - 9.62) / 0.19)); return at(IN, z) * (1 - f) + at(OUT, z) * f; };
  for (const t of ['L', 'R']) { const q = parts.get(`TRIPO_WING_OUT_${t}`), P = q.P, N = q.N; let n = 0;
    for (let i = 0; i < P.length; i += 3) { const x = Math.abs(P[i]), z = P[i + 2];
      if (x > 9.73 && z < -0.95) { P[i + 2] = -0.95 + (z + 0.95) * (1 + 0.461 * Math.min(1, (x - 9.73) / 0.025)); continue; }   // the fairing ended 13 cm short of the aileron's trailing edge
      if (x < 9.64 || x > 9.815 || z < -1.2 || z > -0.4 || P[i + 1] < 0.21) continue; const y = h(x, z); if (P[i + 1] < y + 0.0015) continue;
      P[i + 1] = y; const gx = (h(x + 0.01, z) - h(x - 0.01, z)) / 0.02 * Math.sign(P[i]), gz = (h(x, z + 0.01) - h(x, z - 0.01)) / 0.02, l = Math.hypot(gx, 1, gz); if (N) { N[i] = -gx / l; N[i + 1] = 1 / l; N[i + 2] = -gz / l; } n++; }
    console.log(`wing tip ${t}: ${n}  vertices of the lump pressed down`); }
}
const wingLamps = {};
for (const [t, s] of [['L', 1], ['R', -1]]) {
  const a = clipPart(parts.get(`TRIPO_WING_OUT_${t}`), [[s, 0, 0, 9.56], [0, 0, 1, -0.56]]), b = clipPart(a.rest, [[s, 0, 0, 4.045], [-s, 0, 0, -4.215], [0, 0, 1, 0.215], [0, 1, 0, -0.475], [s, 0, 1, 4.045 + 0.215 + 0.022], [-s, 0, 1, -4.215 + 0.215 + 0.022], [s, 1, 0, 4.045 - 0.475 + 0.022], [-s, 1, 0, -4.215 - 0.475 + 0.022]]);
  wingLamps[t] = { tip: a.hit, tipWall: wallOf(a.hit, [s * 9.56, 0.18, -0.56]), ldg: b.hit, ldgWall: wallOf(b.hit, [s * 4.13, -0.38, -0.20]) }; parts.set(`TRIPO_WING_OUT_${t}`, b.rest);
}

// Hatch of the fueling panel under the right wing (lib/fuel-panel.mjs): cut out of the lower skin
const fuelHatch = (() => {
  const w = 'TRIPO_WING_OUT_R', q = parts.get(w), box = [[ADAPTER.x0, FUEL.x1], [-9, -0.42], [FUEL.z0, FUEL.z1]];
  const r = splitPartTris(q, (t) => box.every(([lo, hi], k) => { const v = [0, 1, 2].map((j) => q.P[q.I[t + j] * 3 + k]); return Math.max(...v) >= lo && Math.min(...v) <= hi; })), near = Object.values(r).find((p) => p !== r.rest);
  const Y = skinAt([q], 1, [[-5.6, -4.5], [-0.45, 0.05]]), out = fuelPanel((x, z) => Y(-1, x, z)), c = clipPart(near, fuelPlanes(0)); const c2 = clipPart(c.rest, fuelPlanes(0, ADAPTER)); out.skin = clipPart(c.hit, fuelPlanes(FUEL.gap)).hit; out.adapter.skin = clipPart(c2.hit, fuelPlanes(ADAPTER.gap, ADAPTER)).hit; parts.set(w, joinParts([r.rest, c2.rest])); return out;
})();

// 1b. Static Livery-Mapped Airframe Parts + Transparent Cockpit Glass
for (const [pName, chartKind, mat] of [
  ['TRIPO_WING_IN_L', 'wing', M.liveryGloss],
  ['TRIPO_WING_IN_R', 'wing', M.liveryGloss],
  ['TRIPO_WING_OUT_L', 'wing', M.liveryGloss],
  ['TRIPO_WING_OUT_R', 'wing', M.liveryGloss],
  ['TRIPO_NACELLE_L_CHIN', 'nacelle_l', M.liveryNacelle],
  ['TRIPO_NACELLE_R_CHIN', 'nacelle_r', M.liveryNacelle],
  ['TRIPO_FIN', 'fuselage_tail', M.liveryGloss],
  ['TRIPO_HT_L', 'ht', M.liveryGloss],
  ['TRIPO_HT_R', 'ht', M.liveryGloss],
  ['TRIPO_STRAKE_L', 'fuselage_tail', M.liveryGloss],
  ['TRIPO_STRAKE_R', 'fuselage_tail', M.liveryGloss],
]) {
  if (parts.has(pName)) addLiveryGltfNode(g, pName, parts.get(pName), chartKind, mat);
}

for (const [pName, part] of Object.entries(cockpitWindows.glass)) {   // the side panes slide back with their frames (lib/cockpit-openings.mjs); their nodes stand at the origin, so the cockpit still reads them in place
  const t = /SIDE_([LR])$/.exec(pName)?.[1]; if (!t) { addRawGltfNode(g, pName, part, paint('windshield'), M.pane); continue; }
  const n = g.node(`SIDE_PANE_${t}`, null, null, [0, 0, 0]); addRawGltfNode(g, pName, part, paint('windshield'), M.pane, [0, 0, 0], n, [0, 0, 0]); g.animate(`SIDE_PANE_${t}`, n, 'translation', SLIDE.frames, SLIDE.at(t === 'L' ? 1 : -1));
}
// exhausts as photographed (lib/exhaust.mjs): sooty metal outside, black inside
for (const [t, sg] of [['L', 1], ['R', -1]]) { const q = exhaust(sg); addRawGltfNode(g, `EXHAUST_${t}`, q.outer, paint('exhaust'), M.metal); addRawGltfNode(g, `EXHAUST_${t}_RIM`, q.rim, paint('exhaust'), M.metal); addRawGltfNode(g, `EXHAUST_${t}_INNER`, q.inner, paint('ckBlack'), M.rubber); addRawGltfNode(g, `EXHAUST_${t}_BAND`, q.band, paint('exhaust'), M.metal); addRawGltfNode(g, `EXHAUST_${t}_RIVET`, q.rivet, paint('ckSteel'), M.metal); }
// Cowl doors on both sides of each nacelle (lib/cowl.mjs): hinged on top, swing up with L:EMB120_COWL_L/R (outboard) and EMB120_COWL_IN_L/R
// (inboard). The door on the engine's LEFT side (port outboard, starboard inboard) carries the oil door (L:EMB120_OIL_DOOR_L/R), which opens
// on its own and rides with the big door. Behind each door, that side of the engine as the owner had it generated (lib/engine-scan.mjs).
{
  const liner = (q) => { const P = Float32Array.from(q.P), N = Float32Array.from(q.N), I = Uint32Array.from(q.I); for (let i = 0; i < P.length; i++) { P[i] += N[i] * 0.012; N[i] = -N[i]; } for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]; return { ...q, P, N, I }; };
  const mirror = (q) => mirrorPartX({ ...q, min: [0, 0, 0], max: [0, 0, 0] }), keys = [0, 25, 50, 75, 100];
  const ENGINE_ERR = 0.0012;   // metres
  const scanMat = (k) => g.material(`EMB120_EngineScan${k}`, { pbrMetallicRoughness: { baseColorTexture: { index: g.texture(`EMB120_ENGINE_${k}.PNG.DDS`) }, metallicRoughnessTexture: { index: g.texture(`EMB120_ENGINE_${k}_COMP.PNG.DDS`) }, metallicFactor: 1, roughnessFactor: 1 }, normalTexture: { index: g.texture(`EMB120_ENGINE_${k}_NORM.PNG.DDS`) }, occlusionTexture: { index: g.texture(`EMB120_ENGINE_${k}_COMP.PNG.DDS`) }, doubleSided: true });
  const scans = {
    right: thin(insideSkin(placeScan(loadRelief(new URL('./data/engine/relief/', import.meta.url), 'right'), FIT.right, -1), nacelleSkin, -1), ENGINE_ERR),   // port inboard
    left: thin(insideSkin(placeScan(loadRelief(new URL('./data/engine/relief/', import.meta.url), 'left'), FIT.left, 1), nacelleSkin, 1), ENGINE_ERR),        // port outboard
  };
  // the oil tank stands behind the oil door: clear the generated model in front of it so the tank and its sight glass show through
  { const q = scans.left, k = []; for (let t = 0; t < q.I.length; t += 3) { const c = [0, 1, 2].map((j) => (q.P[q.I[t] * 3 + j] + q.P[q.I[t + 1] * 3 + j] + q.P[q.I[t + 2] * 3 + j]) / 3);
    if (!(c[0] > 3.47 && c[1] > -0.23 && c[1] < 0.06 && c[2] > 0.63 && c[2] < 0.96)) k.push(q.I[t], q.I[t + 1], q.I[t + 2]); } scans.left = { ...q, I: Uint32Array.from(k), tris: k.length / 3 }; }
  const tank = oilTank(), TANK = { case: ['ckSteel', M.metal], yellow: ['ckYellow', M.paintGloss], glass: ['windshield', M.glass], dark: ['ckBlack', M.paintGloss], plate: ['ckIvory', M.paintGloss], red: ['ckRed', M.paintGloss], white: ['ckWhite', M.paintGloss], oil: ['ckBrass', M.paintGloss], blue: ['ckBlue', M.paintGloss] };
  const oilOut = clipPart(cowlCut.hit, OIL_HATCH), oilIn = clipPart(cowlInCut.hit, OIL_HATCH);
  // [node, port-frame door, mirrored to starboard, which way it swings, oil door cut (or null), the engine side behind it]
  const DOORS = [['COWL_L', oilOut.rest, false, 1, oilOut.hit, 'L'], ['COWL_IN_L', cowlInCut.hit, false, -1, null, null],
                 ['COWL_R', cowlCut.hit, true, 1, null, null], ['COWL_IN_R', oilIn.rest, true, -1, oilIn.hit, 'R']];
  for (const [name, door0, isR, face, oil0, oilTag] of DOORS) {
    const X = (q) => (isR ? mirror(q) : q), P = (p) => [isR ? -p[0] : p[0], p[1], p[2]], door = X(door0);
    const hinge = face > 0 ? COWL_HINGE : COWL_IN_HINGE, h0 = P(hinge[0]), h1 = P(hinge[1]), p0 = fromG(h0), node = g.node(name, null, null, p0), axis = norm(sub(fromG(h1), p0));
    const chart = isR ? 'nacelle_r' : 'nacelle_l';
    addLiveryGltfNode(g, `${name}_SKIN`, door, chart, M.liveryNacelle, p0, node, p0);
    addRawGltfNode(g, `${name}_LINER`, liner(door), paint('metal'), M.metal, p0, node, p0);   // bare sheet inside, as in the photos
    addRawGltfNode(g, `${name}_RIM`, doorRim(door, 0.012), paint('metal'), M.metal, p0, node, p0);
    // joint, seams, latches, outlets and rivet rows of the cowling
    const at = nacelleSide(nacelleSkin, face), trim = cowlDoorTrim(at, face > 0), fixed = cowlLines(at, seamRing(nacelleSkin), face > 0), full = face > 0 ? cowlCut.hit : cowlInCut.hit, fit = doorFittings(full);
    addRawGltfNode(g, `${name}_TRIM`, X(trim.dark), paint('ckBlack'), M.rubber, p0, node, p0); addRawGltfNode(g, `${name}_LATCH`, X(trim.steel), paint('ckSteel'), M.metal, p0, node, p0);
    addRawGltfNode(g, `${name}_LINES`, X(fixed.dark), paint('ckBlack'), M.rubber);
    if (face > 0) { addLiveryGltfNode(g, `${name}_SCOOP`, X(trim.sheet), chart, M.liveryNacelle, p0, node, p0); addRawGltfNode(g, `${name}_AFT_LATCH`, X(fixed.steel), paint('ckSteel'), M.metal); addLiveryGltfNode(g, `${name}_FIXED_SCOOPS`, X(fixed.sheet), chart, M.liveryNacelle); }
    addRawGltfNode(g, `${name}_SILL_RIVETS`, X(edgeRivets(full, nacelleSkin, 0.022, 0.06)), paint('ckFrame'), M.metal);
    addRawGltfNode(g, `${name}_RIB`, X(oil0 ? clipPart(fit.rib, OIL_HATCH).rest : fit.rib), paint('ckFrame'), M.paintGloss, p0, node, p0);   // no frame across the oil door
    // the mirror swaps the swing: (port outboard +, port inboard -, starboard outboard -, starboard inboard +)
    g.animate(name, node, 'rotation', keys, keys.map((k) => quatAxis(axis, (isR ? -1 : 1) * face * COWL.deg * (k / 100))));
    if (!oil0) continue;
    // oil door: hinge on the forward edge, from its lower to its upper corner, on the skin
    const [a] = skinPoint(full, OIL.y0 + OIL.c, OIL.z1), [b] = skinPoint(full, OIL.y1 - OIL.c, OIL.z1), q0 = fromG(P(a)), onode = g.node(`OIL_DOOR_${oilTag}`, null, null, q0, node, p0), oaxis = norm(sub(fromG(P(b)), q0));
    const oil = X(oil0), of = oilDoorFittings(full);
    addLiveryGltfNode(g, `OIL_DOOR_${oilTag}_SKIN`, oil, chart, M.liveryNacelle, q0, onode, q0);
    addRawGltfNode(g, `OIL_DOOR_${oilTag}_LINER`, liner(oil), paint('metal'), M.metal, q0, onode, q0);   // stamped bare sheet inside
    addRawGltfNode(g, `OIL_DOOR_${oilTag}_RIM`, doorRim(oil, 0.012), paint('metal'), M.metal, q0, onode, q0);
    addRawGltfNode(g, `OIL_DOOR_${oilTag}_SEAM`, edgeLine(oil), paint('ckBlack'), M.rubber, q0, onode, q0);
    addRawGltfNode(g, `OIL_DOOR_${oilTag}_LATCH`, X(of.latch), paint('ckBlack'), M.paintGloss, q0, onode, q0);
    addRawGltfNode(g, `OIL_DOOR_${oilTag}_HOLE`, X(of.hole), paint('ckBlack'), M.rubber, q0, onode, q0);
    // click area of its own over the oil door and its joint, 8 mm proud of the skin, riding with the big door: its thin parts alone were easy to miss, and the click fell on the cowl
    { const q = clipPart(full, OIL_HATCH.map(([nx, ny, nz, d]) => [nx, ny, nz, d - 0.015])).hit, H = { ...q, P: Float32Array.from(q.P), N: Float32Array.from(q.N) }; for (let k = 0; k < H.P.length; k += 3) H.P[k] += face * 0.008; addRawGltfNode(g, `OIL_HIT_${oilTag}`, X(H), [0, 0], M.hit, p0, node, p0); }
    // the aft edge swings out (away from the engine) and forward; the door faces +x on both (port outboard, starboard inboard)
    g.animate(`OIL_DOOR_${oilTag}`, onode, 'rotation', keys, keys.map((k) => quatAxis(oaxis, -OIL.deg * (k / 100))));
  }
  { // rivet rows either side of the ring seams, and along the aft edge of the fairings
    const S = new Soup(); for (const z of [2.0, 1.975, 1.900, 1.850, 0.250, 0.200, -0.450, -0.500, -0.825, -0.875]) ringRivets(S, nacelleSkin, z, 0.045); ringRivets(S, nacelleSkin, -1.125, 0.045, -0.43);
    addRawGltfNode(g, 'NACELLE_RIVETS_L', S.part(), paint('strut'), M.metal); addRawGltfNode(g, 'NACELLE_RIVETS_R', mirror(S.part()), paint('strut'), M.metal); }
  // vortex generators ahead of the ailerons [EST]
  for (const [t, s] of [['L', 1], ['R', -1]]) { const S = new Soup(), w0 = parts.get(`TRIPO_WING_OUT_${t}`), up = Float32Array.from(w0.P, (v, i) => v + (i % 3 === 1 ? 2 : 0)), Y2 = skinAt([{ P: up, I: w0.I }], 1, [s > 0 ? [6.3, 9.4] : [-9.4, -6.3], [-0.85, -0.35]]), Y = (sg, x, z) => Y2(sg, x, z) - 2;   // (skinAt looks for the side of the axis: the wing is all below y 0)
    for (let k = 0; k < 18; k++) { const x = s * (6.72 + k * 0.145), z = -0.60 - 0.004 * k, a = (k % 2 ? 1 : -1) * 0.26, d = [Math.sin(a) * 0.036, Math.cos(a) * 0.036], p = [x + d[0], z + d[1]], q = [x - d[0], z - d[1]], yp = Y(1, ...p), yq = Y(1, ...q), w = [Math.cos(a) * 0.0011, -Math.sin(a) * 0.0011];
      const f = (e) => [[p[0] + e * w[0], yp - 0.001, p[1] + e * w[1]], [q[0] + e * w[0], yq - 0.001, q[1] + e * w[1]], [q[0] + e * w[0], yq + 0.030, q[1] + e * w[1]], [(p[0] * 0.35 + q[0] * 0.65) + e * w[0], yq + 0.030, (p[1] * 0.35 + q[1] * 0.65) + e * w[1]]], A = f(1), B = f(-1);
      S.quad(...A).quad(...[...B].reverse()); for (let i = 1; i < 4; i++) { const j = (i + 1) % 4; S.quad(A[i], B[i], B[j], A[j]).quad(A[j], B[j], B[i], A[i]); } }
    addRawGltfNode(g, `VORTEX_GEN_${t}`, S.part(), paint('strut'), M.paintGloss); }
  // the engine behind the doors: right side inboard on the left nacelle and outboard on the right one, left side the other way (not mirrored)
  addRawGltfNode(g, 'ENGINE_L_IN', scans.right, [0, 0], scanMat('R')); addRawGltfNode(g, 'ENGINE_R_OUT', toRight(scans.right), [0, 0], scanMat('R'));
  addRawGltfNode(g, 'ENGINE_L_OUT', scans.left, [0, 0], scanMat('L')); addRawGltfNode(g, 'ENGINE_R_IN', toRight(scans.left), [0, 0], scanMat('L'));
  // the fixed skin round the openings, seen from inside: a dark liner 6 mm in (the skin's normals point in) over the bay's length
  { const r = parts.get('TRIPO_NACELLE_L'), I = []; for (let t = 0; t < r.I.length; t += 3) { const z = (r.P[r.I[t] * 3 + 2] + r.P[r.I[t + 1] * 3 + 2] + r.P[r.I[t + 2] * 3 + 2]) / 3; if (z > 0.26 && z < 1.80) I.push(r.I[t], r.I[t + 1], r.I[t + 2]); }
    const P = Float32Array.from(r.P), N = Float32Array.from(r.N); for (let i = 0; i < P.length; i++) P[i] += N[i] * 0.006;
    const L = { ...r, P, N, I: Uint32Array.from(I), tris: I.length / 3 }; addRawGltfNode(g, 'NACELLE_L_LINER', L, paint('metal'), M.metal); addRawGltfNode(g, 'NACELLE_R_LINER', mirror(L), paint('metal'), M.metal); }
  const bw = bayWalls(Soup, nacelleSkin); addRawGltfNode(g, 'ENGINE_L_WALLS', bw, paint('ckFrame'), M.metal); addRawGltfNode(g, 'ENGINE_R_WALLS', mirror(bw), paint('ckFrame'), M.metal);
  const ws = wellShadow(Soup); addRawGltfNode(g, 'ENGINE_L_SHADOW', ws, paint('ckFrame'), M.rubber); addRawGltfNode(g, 'ENGINE_R_SHADOW', mirror(ws), paint('ckFrame'), M.rubber);
  addRawGltfNode(g, 'OIL_TANK_L_PRINTS', tank.prints, [0, 0], M.extPrint); addRawGltfNode(g, 'OIL_TANK_R_PRINTS', { ...toRight(tank.prints), uv: tank.prints.uv }, [0, 0], M.extPrint); delete tank.prints;
  for (const [k, q] of Object.entries(tank)) { addRawGltfNode(g, `OIL_TANK_L_${k.toUpperCase()}`, q, paint(TANK[k][0]), TANK[k][1]); addRawGltfNode(g, `OIL_TANK_R_${k.toUpperCase()}`, toRight(q), paint(TANK[k][0]), TANK[k][1]); }
}
{ // fueling panel (lib/fuel-panel.mjs): L:EMB120_FUEL_HATCH opens the hatch
  const h = fuelHatch, p0 = fromG(h.hinge[0]), axis = norm(sub(fromG(h.hinge[1]), p0)), node = g.node('FUEL_HATCH', null, null, p0), keys = [0, 20, 40, 60, 80, 100], G = M.paintGloss;
  const LOOK = { wall: ['bayPaint', G], lip: ['ckSteel', M.metal], plate: ['bayPaint', G], black: ['ckBlack', M.rubber], blue: ['hydBlue', G], bezel: ['ckBlack', M.rubber], red: ['ckRed', G], metal: ['ckSteel', M.metal], edge: ['white', G], white: ['white', G], inner: ['ckAlu', M.metal], yellow: ['propTip', G] };
  for (const [k, q] of Object.entries(h.fixed)) addRawGltfNode(g, `FUEL_PANEL_${k.toUpperCase()}`, q, paint(LOOK[k][0]), LOOK[k][1]);
  // the lamp in the sloping ceiling and what it lights: the printed panel and a second skin of the plate glow while it is on
  g.doc.meshes[g.doc.nodes.find((n) => n.name === 'FUEL_PANEL_BLUE').mesh].primitives[0].material = g.material('EMB120_FuelLamp', { pbrMetallicRoughness: { baseColorFactor: [0.035, 0.16, 0.30, 1], metallicFactor: 0, roughnessFactor: 0.25 }, emissiveFactor: [0.72, 0.88, 1], doubleSided: true });
  g.doc.meshes[g.doc.nodes.find((n) => n.name === 'FUEL_PANEL_PLATE').mesh].primitives[0].material = g.material('EMB120_FuelPlate', { pbrMetallicRoughness: { baseColorTexture: { index: g.texture('EMB120_PALETTE.PNG.DDS') }, metallicFactor: 0.05, roughnessFactor: 0.6 }, emissiveFactor: [0.27, 0.30, 0.27], doubleSided: true });
  { const a = h.adapter, q0 = fromG(a.hinge[0]), nd = g.node('ADAPTER_HATCH', null, null, q0), ax = norm(sub(fromG(a.hinge[1]), q0));   // cover of the pressure adapter: L:EMB120_ADAPTER_HATCH
    for (const [k, q] of Object.entries(a.fixed)) addRawGltfNode(g, `ADAPTER_${k.toUpperCase()}`, q, paint(k === 'brass' ? 'ckBrass' : LOOK[k][0]), k === 'brass' ? M.metal : LOOK[k][1]);
    addLiveryGltfNode(g, 'ADAPTER_HATCH_SKIN', a.skin, 'wing', M.liveryGloss, q0, nd, q0); for (const [k, q] of Object.entries(a.door)) addRawGltfNode(g, `ADAPTER_HATCH_${k.toUpperCase()}`, q, paint(LOOK[k][0]), LOOK[k][1], q0, nd, q0);
    addRawGltfNode(g, 'ADAPTER_HATCH_PRINTS', a.prints, [0, 0], M.extPrint, q0, nd, q0); g.animate('ADAPTER_HATCH', nd, 'rotation', keys, keys.map((k) => quatAxis(ax, -ADAPTER.deg * (k / 100)))); }
  const LIT = { VENT: [[0.10, 0.060, 0.012], [1, 0.50, 0.06]], REF: [[0.012, 0.045, 0.025], [0.05, 1, 0.35]], DEF: [[0.012, 0.045, 0.025], [0.05, 1, 0.35]] };
  for (const q of h.parts) {   // switches, guards, needles, bugs and the test button: tools/fuel-logic.mjs
    if (q.look === 'lamp') { const L = LIT[q.name.split('_')[2]]; addRawGltfNode(g, q.name, q.part, [0, 0], g.material(`EMB120_${q.name}`, { pbrMetallicRoughness: { baseColorFactor: [...L[0].map((v) => v * 0.6), 1], metallicFactor: 0, roughnessFactor: 0.35 }, emissiveFactor: L[1], doubleSided: true })); continue; }
    if (!q.draws) { addRawGltfNode(g, q.name, q.part, paint(LOOK[q.look][0]), LOOK[q.look][1]); continue; }
    const c = fromG(q.at), nd = g.node(q.name, null, null, c), ax = norm(sub(fromG(q.at.map((v, k) => v + q.axis[k])), c)); q.draws.forEach(([look, part]) => addRawGltfNode(g, `${q.name}_${look.toUpperCase()}`, part, paint(LOOK[look][0]), LOOK[look][1], c, nd, c)); g.animate(q.name, nd, 'rotation', q.keys, q.deg.map((v) => quatAxis(ax, v)));
  }
  addRawGltfNode(g, 'FUEL_PANEL_FACE', h.prints, [0, 0], g.material('EMB120_FuelPrint', { pbrMetallicRoughness: { baseColorTexture: { index: g.texture('EMB120_EXT.PNG.DDS') }, metallicFactor: 0, roughnessFactor: 0.45 }, emissiveTexture: { index: g.texture('EMB120_EXT.PNG.DDS') }, emissiveFactor: [0.42, 0.46, 0.48], alphaMode: 'BLEND', doubleSided: true })); addRawGltfNode(g, 'FUEL_PANEL_MARKS', h.marks, [0, 0], M.extPrint);
  addLiveryGltfNode(g, 'FUEL_HATCH_SKIN', h.skin, 'wing', M.liveryGloss, p0, node, p0); for (const [k, q] of Object.entries(h.door)) addRawGltfNode(g, `FUEL_HATCH_${k.toUpperCase()}`, q, paint(LOOK[k][0]), LOOK[k][1], p0, node, p0);
  addRawGltfNode(g, 'FUEL_HATCH_PLATES', h.doorPrints, [0, 0], M.extPrint, p0, node, p0); g.animate('FUEL_HATCH', node, 'rotation', keys, keys.map((k) => quatAxis(axis, -FUEL.deg * (k / 100))));
}
// FUEL LEVEL STICK No. 3 under each wing (lib/fuel-stick.mjs): the ring stays, cap, rod and red flange drop with FUEL_STICK_L/R (0..100 = 0..travel)
for (const [t, sg] of [['L', 1], ['R', -1]]) {
  const q = fuelStick(sg), p0 = fromG(q.at), node = g.node(`FUEL_STICK_${t}`, null, null, p0), G0 = [q.at[0], q.at[1], q.at[2]];
  addRawGltfNode(g, `FUEL_STICK_${t}_RING`, q.ring, paint('ckSteel'), M.metal);
  addRawGltfNode(g, `FUEL_STICK_${t}_CAP`, q.cap, paint('ckSteel'), M.metal, p0, node, p0);
  addRawGltfNode(g, `FUEL_STICK_${t}_ROD`, q.rod, paint('ckRed'), M.paintGloss, p0, node, p0);
  addRawGltfNode(g, `FUEL_STICK_${t}_KNOB`, q.knob, paint('ckRed'), M.paintGloss, p0, node, p0);
  g.animate(`FUEL_STICK_${t}`, node, 'translation', [0, 100], [G0, [G0[0], G0[1] - STICK.travel, G0[2]]]);
}

// Exterior lights and airframe details, placed on photos of a real EMB-120. The tail light is not in them [EST].
// Coordinates shared with systems.cfg (make-cfgs.mjs), which has the lamps themselves; the switches light these lenses.
{
  const add = (n, p, col, m) => addRawGltfNode(g, n, p, paint(col), m), lamp = (n, c, r, m) => add(n, lens(c, r), 'landingLight', m);
  for (const [t, s] of [['L', 1], ['R', -1]]) {
    const { tip, tipWall, ldg, ldgWall } = wingLamps[t];
    add(`COVER_NAV_${t}`, tip, 'windshield', M.glass); add(`WALL_NAV_${t}`, tipWall, 'strut', M.metal);
    add(`COVER_LDG_${t}`, ldg, 'windshield', M.ldgGlass); add(`WALL_LDG_${t}`, ldgWall, 'ckBlack', M.rubber); add(`FRAME_LDG_${t}`, edgeLine(ldg), 'ckTrim', M.metal);
    { const c = [s * 4.13, -0.405], Z = (z) => [c[0], c[1], z], bowl = new Soup(), ring = new Soup(), lens2 = new Soup(), R = 0.052;   // sealed-beam lamp in its ring, a little back from the glass
      for (const [z0, r0, z1, r1] of [[0.262, 0.049, 0.252, 0.040], [0.252, 0.040, 0.240, 0.022]]) bowl.rod(Z(z0), Z(z1), r0, r1, 32, false);
      ring.rod(Z(0.250), Z(0.268), R + 0.008, R + 0.006, 32, false).rod(Z(0.268), Z(0.270), R + 0.006, R - 0.002, 32, false).rod(Z(0.270), Z(0.262), R - 0.002, R - 0.003, 32, false);
      for (let k = 0; k < 3; k++) { const a = Math.PI * (0.5 + (2 * k) / 3), x = c[0] + (R + 0.003) * Math.cos(a), y = c[1] + (R + 0.003) * Math.sin(a); ring.rod([x, y, 0.268], [x, y, 0.2725], 0.0035, 0.0030, 8); }
      for (const [z0, r0, z1, r1] of [[0.262, 0.049, 0.2665, 0.036], [0.2665, 0.036, 0.2690, 0.018], [0.2690, 0.018, 0.2696, 0.0005]]) lens2.rod(Z(z0), Z(z1), r0, r1, 32, false);
      add(`LDG_BOWL_${t}`, bowl.part(), 'ckSteel', M.chrome); add(`LDG_RING_${t}`, ring.part(), 'ckTrim', M.chrome); add(`LENS_LDG_${t}`, lens2.part(), 'landingLight', M.lampLens); }
    lamp(`LENS_NAV_${t}`, [s * 9.640, 0.197, -0.262], [0.030, 0.030, 0.030], t === 'L' ? M.lampRed : M.lampGreen); lamp(`LENS_NAV2_${t}`, [s * 9.705, 0.203, -0.310], [0.030, 0.030, 0.030], t === 'L' ? M.lampRed : M.lampGreen);
    lamp(`LENS_LOGO_${t}`, [s * 1.10, 3.882, -10.20], [0.045, 0.012, 0.085], M.lampWarm);
    lamp(`LENS_STROBE_${t}`, [s * 9.758, 0.207, -0.400], [0.026, 0.028, 0.045], M.lampWhite);
    const side = fairingSide(skinAt([...hullParts, parts.get(`TRIPO_WING_IN_${t}`)], 0, [[-1.05, -0.10], [-3.60, 2.30]]), s);
    add(`FAIRING_METAL_${t}`, side.metal, 'metal', M.metal); add(`FAIRING_DARK_${t}`, side.dark, 'boot', M.rubber); add(`FAIRING_DARK_JOINT_${t}`, side.joint, 'boot', M.rubber); add(`FAIRING_DARK_SCREWS_${t}`, side.screws, 'ckAlu', M.metal); add(`FAIRING_CORE_${t}`, side.core, 'strut', M.metal); addRawGltfNode(g, `LABEL_HOT_AIR_${t}`, side.label, [0, 0], M.decal); addLiveryGltfNode(g, `FAIRING_COVERS_${t}`, side.white, 'fuselage_tail', M.liveryGloss);
    for (const [n, q] of [['INSP', side.glass.FWD], ['EMERG', side.glass.AFT], ['EMERG2', side.glass.MID]]) { const at = (o) => q.c.map((v, k) => v + q.n[k] * o); add(`LENS_${n}_${t}`, new Soup().rod(q.c, at(0.003), q.R, q.R * 0.86, 24).rod(at(0.003), at(0.006), q.R * 0.86, q.R * 0.4, 24).part(), 'landingLight', n === 'INSP' ? M.lampWarm : M.lampOff); }
  }
  { // seams and handles of the painted baggage door and overwing exits (lib/skin-doors.mjs)
    const sd = skinDoors(skinAt(hullParts.map((p) => (p === bag.cut ? bag.uncut : p)), 0, [[-0.6, 1.0], [-5.6, 0.7]]));
    add('SKIN_DOOR_SEAMS', sd.seam, 'ckBlack', M.rubber); add('SKIN_DOOR_PLATES', sd.plate, 'ckSteel', M.metal); add('SKIN_DOOR_LEVERS', sd.lever, 'ckFrame', M.metal); add('SKIN_DOOR_RIVETS', sd.rivet, 'ckBlack', M.rubber); add('SKIN_DOOR_SILL', sd.sill, 'metal', M.metal); 
    { // baggage door: BAG_DOOR takes it out of its frame, BAG_DOOR_RAIL slides it up round the axis of the fuselage, BAG_LEVER turns; all follow INTERACTIVE POINT OPEN:1
      const c = fromG(bag.pivot), P = BAG_FRAMES.map(bagPose), away = g.node('BAG_DOOR', null, null, c), rail = g.node('BAG_DOOR_RAIL', null, null, [0, 0, 0], away), G0 = g.doc.nodes[away].translation;
      const LOOK = { band: ['white', M.paintGloss], inner: ['bayPaint', M.paintGloss], metal: ['ckSteel', M.metal], dark: ['ckFrame', M.metal], frame: ['bayPaint', M.paintGloss], seal: ['ckBlack', M.rubber], liner: ['ckFrame', M.rubber], cream: ['ckIvory', M.paintGloss], floor: ['ckFloor', M.rubber], rail: ['ckAlu', M.metal], strap: ['ckBlack', M.rubber] };
      g.animate('BAG_DOOR', away, 'translation', BAG_FRAMES, P.map((q) => [G0[0] - q.inward, G0[1], G0[2]])); g.animate('BAG_DOOR_RAIL', rail, 'rotation', BAG_FRAMES, P.map((q) => quatAxis([1, 0, 0], q.rise)));
      addLiveryGltfNode(g, 'BAG_DOOR_SKIN', bag.skin, 'fuselage_tail', M.liveryGloss, c, rail, c);
      for (const [k, part] of Object.entries(bag.door)) addRawGltfNode(g, `BAG_DOOR_${k.toUpperCase()}`, part, paint(LOOK[k][0]), LOOK[k][1], c, rail, c);
      addRawGltfNode(g, 'BAG_DOOR_SLOT', sd.bag.slot, paint('ckBlack'), M.rubber, c, rail, c); addRawGltfNode(g, 'BAG_DOOR_SLOT_RED', sd.red, paint('ckRed'), M.paintGloss, c, rail, c); addRawGltfNode(g, 'BAG_DOOR_PRINTS', sd.bag.prints, [0, 0], M.extPrint, c, rail, c);
      for (const [k, part] of Object.entries(bag.bay)) addRawGltfNode(g, `BAG_BAY_${k.toUpperCase()}`, part, paint(LOOK[k][0]), LOOK[k][1]);
      const l = sd.bagLever, p0 = fromG(l.pivot), node = g.node('BAG_LEVER', null, null, sub(p0, c), rail), axis = norm(sub(fromG(l.pivot.map((v, k) => v + l.axis[k])), p0));
      addRawGltfNode(g, 'BAG_LEVER_RED', l.red, paint('ckRed'), M.paintGloss, p0, node, p0); addRawGltfNode(g, 'BAG_LEVER_PIN', l.pin, paint('ckFrame'), M.metal, p0, node, p0);
      g.animate('BAG_LEVER', node, 'rotation', BAG_FRAMES, P.map((q) => quatAxis(axis, q.lever))); }
  }
  { // passenger cabin, seen through the windows (lib/cabin.mjs); the windows are holes in the paint (alpha of EMB120_LIVERY, mask)
    const f = (name, c, r = 0.8, extra = {}) => g.material(name, { pbrMetallicRoughness: { baseColorFactor: c, metallicFactor: 0, roughnessFactor: r }, doubleSided: true, ...extra });
    const GLOW = { emissiveFactor: [0.16, 0.135, 0.10] };   // lit by INTERNAL LIGHTS / CABIN (make-cfgs.mjs)
    const C = { wall: f('EMB120_CabinWall', [0.54, 0.515, 0.45, 1], 0.7, GLOW), ceil: f('EMB120_CabinCeiling', [0.70, 0.68, 0.63, 1], 0.8, GLOW), floor: f('EMB120_CabinFloor', [0.030, 0.034, 0.050, 1], 0.95),
      carpet: f('EMB120_CabinCarpet', [0.022, 0.026, 0.040, 1], 0.97), seat: f('EMB120_CabinSeat', [0.30, 0.285, 0.25, 1], 0.42), shell: f('EMB120_CabinShell', [0.55, 0.52, 0.44, 1], 0.5), strip: f('EMB120_CabinStrip', [0.62, 0.70, 0.55, 1], 0.6), seam: f('EMB120_CabinSeam', [0.045, 0.047, 0.052, 1], 0.7), trim: f('EMB120_CabinTrim', [0.42, 0.43, 0.43, 1], 0.55, GLOW), black: f('EMB120_CabinBlack', [0.025, 0.025, 0.027, 1], 0.55),
      bin: f('EMB120_CabinBin', [0.66, 0.635, 0.585, 1], 0.6, GLOW), red: f('EMB120_CabinRed', [0.55, 0.04, 0.04, 1], 0.6),
      glass: f('EMB120_CabinGlass', [0.012, 0.018, 0.018, 0.20], 0.02, { alphaMode: 'BLEND' }) };
    const cab = cabin(skinAt(hullParts, 0, [[-0.70, 1.15], [-3.75, 3.35]]));
    C.alu = f('EMB120_CabinAlu', [0.55, 0.56, 0.57, 1], 0.35, { pbrMetallicRoughness: { baseColorFactor: [0.55, 0.56, 0.57, 1], metallicFactor: 0.8, roughnessFactor: 0.35 } }); addRawGltfNode(g, 'CABIN_PRINTS', cab.prints, [0, 0], M.extPrint); delete cab.prints;
    for (const [k, part] of Object.entries(cab)) addRawGltfNode(g, `CABIN_${k.toUpperCase()}`, part, paint('white'), C[k]);
  }
  { // printed markings of the hull, belly, tail cone and nacelles (tools/ext.png, tools/make-ext-sheet.py), from the owner's photos
    const prints = [], dark = new Soup();
    // decal on the skin along axis ax (0 sides, 1 belly), side sg; (cu, cv) centre in the two other axes, W across the image, H down it
    const decal = (parts0, ax, sg, cu, cv, W, H, box, flip = 1, win = 0.5) => {
      const o = [0, 1, 2].filter((k) => k !== ax), at = skinAt(parts0, ax, [[cu - win, cu + win], [cv - win, cv + win]]);
      const pt = (u, v) => { const h = at(sg, u, v); if (h === null || h === undefined) throw new Error(`no skin for a print at ${u},${v}`); const q = [0, 0, 0]; q[ax] = h + sg * 0.0015; q[o[0]] = u; q[o[1]] = v; return q; };
      // sides: across the image runs along z (forward on the left seen from outside), down it along -y; belly: across along x, down it along -z
      const f = ax === 0 ? (a, b) => pt(cu + H * (0.5 - b), cv + flip * sg * W * (0.5 - a)) : (a, b) => pt(cu + flip * W * (a - 0.5), cv + H * (0.5 - b));
      prints.push(print(f, box, 6, 6)); return pt;
    };
    // pressurization static port aft of the baggage door, under the cheat line, port side
    decal(hullParts, 0, 1, -0.613, -5.55, 0.22, 0.15, [0, 600, 440, 900]);
    for (const [t, s] of [['L', 1], ['R', -1]]) {
      const wing = [parts.get(`TRIPO_WING_IN_${t}`)];
      // defueling valve under the inner wing: its access panel's screw ring, the dark cap and the stencil
      const xc = s * 2.05, zc = -0.35, pt = decal(wing, 1, -1, xc - s * 0.0 + 0.0, zc - 0.075, 0.20, 0.025, [0, 540, 320, 580]);
      const ring = (rx, rz, n, r, h) => { for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, p = pt(xc + rx * Math.cos(a), zc + rz * Math.sin(a)); dark.rod(p, [p[0], p[1] - h, p[2]], r, r * 0.8, 8); } };
      ring(0.24, 0.17, 30, 0.0045, 0.002);
      { // the valve itself: steel ring, dark cup and the bar across it that is turned by hand; open, the fuel runs out to the ground
        const c = pt(xc, zc), p0 = fromG(c), name = `DEFUEL_VALVE_${t}`, node = g.node(name, null, null, p0), rim = new Soup(), cup = new Soup(), bar = new Soup(), jet = new Soup(), d = (y, x = 0, z = 0) => [c[0] + x, c[1] + y, c[2] + z];
        rim.rod(d(0.010), d(-0.004), 0.040, 0.0385, 32); cup.rod(d(0.004), d(-0.0045), 0.0325, 0.0325, 32);
        bar.rod(d(-0.0075, 0, -0.029), d(-0.0075, 0, 0.029), 0.0042, 0.0042, 10).rod(d(-0.004), d(-0.010), 0.009, 0.008, 16);
        addRawGltfNode(g, `${name}_RIM`, rim.part(), paint('ckSteel'), M.metal, p0, node, p0); addRawGltfNode(g, `${name}_CUP`, cup.part(), paint('ckFrame'), M.metal, p0, node, p0); addRawGltfNode(g, `${name}_BAR`, bar.part(), paint('ckSteel'), M.metal, p0, node, p0);
        g.animate(name, node, 'rotation', [0, 50, 100], [0, 50, 100].map((k) => quatAxis(norm(sub(fromG(d(1)), p0)), rad(0.9 * k))));
        const H = c[1] + 2.15; for (let k = 0; k < 6; k++) jet.rod(d(-0.01 - ((H - 0.01) * k) / 6), d(-0.01 - ((H - 0.01) * (k + 1)) / 6), 0.017 - 0.0016 * k, 0.017 - 0.0016 * (k + 1), 14, false);
        jet.rod(d(0.004 - H), d(0.010 - H), 0.20, 0.18, 28); addRawGltfNode(g, `DEFUEL_JET_${t}`, jet.part(), paint('windshield'), M.glass);
        const line = new Soup(), n = 64, e = (k, q) => { const a = (2 * Math.PI * k) / n, f = (v) => Math.sign(v) * Math.abs(v) ** 0.75, p = pt(xc + (0.262 + q) * f(Math.cos(a)), zc + (0.192 + q) * f(Math.sin(a))); return [p[0], p[1] - 0.0008, p[2]]; };
        for (let k = 0; k < n; k++) line.quad(e(k, 0), e(k + 1, 0), e(k + 1, 0.004), e(k, 0.004)).quad(e(k, 0), e(k, 0.004), e(k + 1, 0.004), e(k + 1, 0)); add(`DEFUEL_PANEL_${t}`, line.part(), 'ckBlack', M.rubber);
      }
      decal(wing, 1, -1, xc + s * 0.07, zc, 0.06, 0.026, [330, 540, 420, 580]);
      // PROPELLER RESTRAINT on the outboard side of the nacelle, low and forward
      decal([parts.get(`TRIPO_NACELLE_${t}`)], 0, s, -0.30, 1.95, 0.15, 0.04, [460, 600, 760, 680], 1, 0.25);
    }
    for (const [t, s] of [['L', 1], ['R', -1]]) decal([parts.get(`TRIPO_NACELLE_${t}`)], 0, s, -0.86, 0.34, 0.15, 0.115, [560, 340, 810, 530], 1, 0.22);   // PERIGO / DANGER, ahead of the main gear doors
    // yellow tie-down plate under the tail cone
    decal(hullParts, 1, -1, 0, -8.80, 0.07, 0.07, [780, 600, 900, 720], 1, 0.3);   // the cone's underside ends at z -8.9
    addRawGltfNode(g, 'HULL_PRINTS', joinUv(prints), [0, 0], M.extPrint); add('HULL_PRINT_HARDWARE', dark.part(), 'ckFrame', M.metal);
  }
  const yb = skinAt(hullParts, 1, [[-0.3, 0.3], [-1.0, -0.2]])(-1, 0, -0.60), base = new Soup(); base.rod([0, yb - 0.035, -0.60], [0, yb - 0.055, -0.60], 0.066, 0.066); for (let k = 0; k < 4; k++) { const a = Math.PI * (k / 2 + 0.25), x = 0.062 * Math.cos(a), z = 0.062 * Math.sin(a) - 0.60; base.rod([x, yb - 0.05, z], [x, yb - 0.115, z], 0.0035, 0.0035, 6); } base.rod([0, yb - 0.113, -0.60], [0, yb - 0.119, -0.60], 0.066, 0.066);
  addLiveryGltfNode(g, 'BEACON_B_FAIRING', lens([0, yb, -0.60], [0.12, 0.045, 0.24]), 'fuselage_tail', M.liveryGloss); add('BEACON_B_GUARD', base.part(), 'metal', M.metal); lamp('LENS_BEACON_B', [0, yb - 0.083, -0.60], [0.050, 0.034, 0.050], M.lampRed); console.log(`outlet ${(fairingSide.lift * 1000).toFixed(0)} mm over the fit; belly beacon at y ${yb.toFixed(3)}`);
  // APU exhaust: the pipe that ends the tail cone
  const pipe = new Soup(), hole = new Soup(); pipe.rod([0, 0.585, -10.02], [0, 0.625, -10.24], 0.122, 0.112, 32, false).rod([0, 0.625, -10.24], [0, 0.600, -10.10], 0.104, 0.104, 32, false); { const a = [0, 0.625, -10.24]; pipe.rod(a, [0, 0.6252, -10.241], 0.112, 0.104, 32, false); } hole.rod([0, 0.604, -10.12], [0, 0.603, -10.115], 0.105, 0.105, 32);
  add('APU_PIPE', pipe.part(), 'exhaustMetal', M.metal); add('APU_PIPE_HOLE', hole.part(), 'exhaustDark', M.rubber);
}

// 1c. Windshield wipers and the clear fins beside the centre post: the wiper pivots on the nose deck in front of the pane, its arm
// comes inboard and the blade parks upright along the post. The fin is a triangle of clear sheet on the glass; from the seats its edge shows as a thin line that
// leaves the post half way up and runs down and outboard. Its height off the glass is estimated.
for (const [tag, s] of [['L', 1], ['R', -1]]) {
  const gl = (x, y, off = 0) => cockpitWindows.onGlass(s, x, y, off), G = (...p) => fromG(gl(...p)), deck = (x, y, off) => fromG(cockpitWindows.onDeck(s, x, y, off));
  let nb = 0, oB = null;
  // WIPER_ARM / WIPER_BLADE sweep with frames 0..100 (make-cfgs.mjs): the pair turns about the hub on the deck, 0 = parked along the post. Each pose is worked out on the
  // glass itself: heel and tip of the blade keep their distances from the hub and from each other, and the blade rides over the bulge of the pane. Sweep angle [EST].
  const hub = new Mesh(), arm = new Mesh(), blade = new Mesh(), base = [0.300, 0.405], SWEEP = 54, KEYS = 24;
  hub.cylinder(deck(...base, -0.02), deck(...base, 0.030), 0.021, paint('prop'), 20);
  const P0 = deck(...base, 0.034), gP0 = cockpitWindows.onDeck(s, ...base, 0.034);
  arm.cylinder(deck(...base, 0.026), deck(...base, 0.042), 0.017, paint('prop'), 20); arm.tube([P0, G(0.225, 0.480, 0.040), G(0.092, 0.580, 0.026)], [0.0115, 0.0090, 0.0060], paint('prop'), 12);
  arm.cylinder(G(0.092, 0.580, 0.016), G(0.092, 0.580, 0.033), 0.0075, paint('prop'), 12);
  blade.tube([G(0.088, 0.530, 0.012), G(0.092, 0.580, 0.024), G(0.090, 0.700, 0.020), G(0.086, 0.840, 0.012)], [0.0028, 0.0046, 0.0044, 0.0028], paint('prop'), 8);
  blade.tube([G(0.088, 0.510, 0.005), G(0.088, 0.690, 0.005), G(0.084, 0.860, 0.005)], [0.0042, 0.0046, 0.0042], paint('boot'), 8);
  {
    const dist = (a, b) => Math.hypot(...sub(a, b)), dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mulv = (a, k) => a.map((v) => v * k), crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const K = dist(gl(0.3, 0.55), gl(0.3, 0.75)) / 0.20, H0 = [0.088, 0.510], T0 = [0.084, 0.860], rad = Math.PI / 180;
    // polar in the plane of the pane: x outboard, y up along the glass
    const from = ([x, y], a, r) => [x + r * Math.sin(a), y + (r * Math.cos(a)) / K], angle = (p, q) => Math.atan2(q[0] - p[0], (q[1] - p[1]) * K), solve = (p, a, o, d) => { let lo = 0.05, hi = 1.2; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (dist(gl(...from(p, a, m)), o) < d) lo = m; else hi = m; } return from(p, a, lo); };
    const aH = angle(base, H0), aT = angle(H0, T0), dH = dist(gl(...H0), gP0), dT = dist(gl(...T0), gl(...H0));
    const frame = (o, p, q, up) => { const e = norm(sub(q, p)), n = norm(sub(up, mulv(e, dot3(up, e)))); return { o, e, n, m: crs(n, e) }; };   // origin, along, out of the glass, across
    const quat = (A, B) => {   // rotation that takes frame A to frame B
      const R = [0, 1, 2].map((r) => [0, 1, 2].map((c) => ['e', 'n', 'm'].reduce((t, k) => t + B[k][r] * A[k][c], 0))), w = Math.sqrt(Math.max(0, 1 + R[0][0] + R[1][1] + R[2][2])) / 2;
      return [(R[2][1] - R[1][2]) / (4 * w), (R[0][2] - R[2][0]) / (4 * w), (R[1][0] - R[0][1]) / (4 * w), w]; };
    const nrm = (p) => sub(gl(...p, 0.01), gl(...p)), turnQ = ([x, y, z, w], p) => { const t = crs([x, y, z], p).map((v) => 2 * v), c = crs([x, y, z], t); return p.map((v, k) => v + w * t[k] + c[k]); };
    const pose = (k, d) => {
      const t = SWEEP * rad * (k / KEYS), H = solve(base, aH + t, gP0, d), T = solve(H, aT + t, gl(...H), dT), at = (q) => [H[0] + (T[0] - H[0]) * q, H[1] + (T[1] - H[1]) * q];
      const a = gl(...H), b = gl(...T), n = norm(nrm(at(0.5))); let lift = 0; for (const q of [0.25, 0.5, 0.75]) { const m = a.map((v, i) => v + (b[i] - v) * q); lift = Math.max(lift, dot3(sub(gl(...at(q)), m), n)); }
      const up = mulv(n, Math.max(0, lift - 0.002)); return { H, T, lift, bl: frame(a.map((v, i) => v + up[i]), a, b, n) };
    };
    // the heel's distance from the hub gives a little, so that the joint keeps the length of the arm
    const A0 = gl(0.092, 0.580, 0.024), B0 = pose(0, dH).bl, dA = dist(A0, gP0), poses = Array.from({ length: KEYS + 1 }, (_, k) => { let d = dH, p = pose(k, d); for (let q = 0; q < 12; q++) { d += dA - dist(turnQ(quat(B0, p.bl), sub(A0, B0.o)).map((v, i) => v + p.bl.o[i]), gP0); p = pose(k, d); } return p; }), frames = poses.map((_, k) => (100 * k) / KEYS), bq = poses.map((p) => quat(B0, p.bl)), bo = poses.map((p, k) => p.bl.o.map((v, i) => v - 0));
    const joint = poses.map((p, k) => turnQ(bq[k], sub(A0, B0.o)).map((v, i) => v + bo[k][i])), af = joint.map((q, k) => frame(gP0, gP0, q, k ? nrm([base[0], 0.5]) : nrm([base[0], 0.5]))), aq = af.map((f) => quat(af[0], f));
    oB = fromG(B0.o); nb = g.node(`WIPER_BLADE_${tag}`, blade, M.rubber, oB); const na = g.node(`WIPER_ARM_${tag}`, arm, M.rubber, P0);
    g.animate(`WIPER_BLADE_${tag}`, nb, 'rotation', frames, bq); g.animate(`WIPER_BLADE_${tag}`, nb, 'translation', frames, bo);
    { const L = g.doc.animations, m = L.pop(), a = L[L.length - 1]; a.channels.push({ ...m.channels[0], sampler: a.samplers.length }); a.samplers.push(m.samplers[0]); }   // one animation with both channels
    g.animate(`WIPER_ARM_${tag}`, na, 'rotation', frames, aq);
    const gap = joint.map((q) => (dist(q, gP0) - dist(A0, gP0)) * 1000); console.log(`wiper ${tag}: tip from ${T0} to ${poses[KEYS].T.map((v) => v.toFixed(2))}, heel to ${poses[KEYS].H.map((v) => v.toFixed(2))}; joint within ${Math.min(...gap).toFixed(1)}..${Math.max(...gap).toFixed(1)} mm, bulge ${(Math.max(...poses.map((p) => p.lift)) * 1000).toFixed(1)} mm`);
  }
  g.node(`WIPER_HUB_${tag}`, hub, M.rubber);
  // only the sheet's thin green edge shows (photos 15, 17, 18): the face itself, drawn as glass, mirrored the sky; it lies close over the pane, its corner low and outboard
  // it is fixed to the pane and does not move with the wiper: in the photos it stays on the glass, apart from the arm; the blade passes over it
  const FE = [[0.080, 0.850], [0.262, 0.528], [0.130, 0.505]], edge = new Soup(), run = (p, q, r) => { for (let k = 0; k < 8; k++) { const m = (t) => gl(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 0.0003); edge.rod(m(k / 8), m((k + 1) / 8), r, r, 8); } };
  run(FE[0], FE[1], 0.0011); run(FE[1], FE[2], 0.0008);
  addRawGltfNode(g, `FIN_EDGE_${tag}`, edge.part(), paint('windshield'), M.finEdge);
}

// Separate recessed dark turbine exhaust throat & front chin throat triangles on TRIPO_NACELLE_L / R
for (const tag of ['L', 'R']) {
  const pt = parts.get(`TRIPO_NACELLE_${tag}`);
  if (!pt) continue;
  const iSkin = [], iDark = [], iDeck = [], iFlap = [];
  for (let t = 0; t < pt.I.length; t += 3) {
    const a = pt.I[t], b = pt.I[t + 1], c = pt.I[t + 2];
    const cx = (pt.P[a * 3] + pt.P[b * 3] + pt.P[c * 3]) / 3;
    const cy = (pt.P[a * 3 + 1] + pt.P[b * 3 + 1] + pt.P[c * 3 + 1]) / 3;
    const cz = (pt.P[a * 3 + 2] + pt.P[b * 3 + 2] + pt.P[c * 3 + 2]) / 3;
    const nz = (pt.N[a * 3 + 2] + pt.N[b * 3 + 2] + pt.N[c * 3 + 2]) / 3;
    const isExhaustCup = false;   // the exhaust is rebuilt (lib/exhaust.mjs)
    const isChinCup = Math.abs(Math.abs(cx) - 3.385) < 0.155 && cy > -0.45 && cy < -0.34 && cz > 2.14 && cz < 2.212 && nz > 0.80;
    if ([a, b, c].every((i) => onDeck(Math.abs(pt.P[i * 3]), pt.P[i * 3 + 1], pt.P[i * 3 + 2]))) iDeck.push(a, b, c);   // sooty deck of the nacelle flap
    else if ([a, b, c].every((i) => pt.P[i * 3 + 2] < NAC_HINGE.z + 1e-3)) iFlap.push(a, b, c);
    else if (isExhaustCup || isChinCup) iDark.push(a, b, c);
    else iSkin.push(a, b, c);
  }
  addLiveryGltfNode(g, `TRIPO_NACELLE_${tag}`, { ...pt, I: new Uint32Array(iSkin), tris: iSkin.length / 3 }, tag === 'L' ? 'nacelle_l' : 'nacelle_r', M.liveryNacelle);
  { // air inlet (lib/inlet.mjs), deck of the nacelle flap and its hinge joint
    const X = (q) => (tag === 'L' ? q : mirrorPartX({ ...q, min: [0, 0, 0], max: [0, 0, 0] })), chart = tag === 'L' ? 'nacelle_l' : 'nacelle_r', S = new Soup(), v = (i) => [pt.P[i * 3], pt.P[i * 3 + 1], pt.P[i * 3 + 2]];
    addLiveryGltfNode(g, `INLET_${tag}_SKIN`, X(airInlet.outer), chart, M.liveryNacelle); addLiveryGltfNode(g, `INLET_${tag}_WALL`, X(airInlet.wall), chart, M.liveryNacelle);
    addRawGltfNode(g, `INLET_${tag}_LIP`, X(airInlet.lip), paint('ckBlack'), M.propBlade); addRawGltfNode(g, `INLET_${tag}_THROAT`, X(airInlet.throat), [0, 0], M.shadow);
    for (let t = 0; t < iDeck.length; t += 3) S.tri(v(iDeck[t]), v(iDeck[t + 1]), v(iDeck[t + 2]));
    { // the nacelle flap goes down with the inboard one
      const m = tag === 'L' ? 1 : -1, [i0, o0] = FLAP_HINGE.map(([x, y, z]) => fromG([m * x, y, z])), ax = norm(sub(o0, i0)), name = `NACELLE_FLAP_${tag}`, nf = g.node(name, null, null, i0), keys = [0, 25, 50, 75, 100];
      addLiveryGltfNode(g, `${name}_SKIN`, { ...pt, I: new Uint32Array(iFlap), tris: iFlap.length / 3 }, chart, M.liveryNacelle, i0, nf, i0);
      addRawGltfNode(g, `${name}_DECK`, S.part(), paint('panelDark'), M.paintGloss, i0, nf, i0); addRawGltfNode(g, `${name}_FRONT`, X(nacelleLoft.bulkheads.front), paint('strut'), M.paintGloss, i0, nf, i0);
      addRawGltfNode(g, `NACELLE_BULKHEAD_${tag}`, X(nacelleLoft.bulkheads.rear), paint('wellSteel'), M.metal);
      addRawGltfNode(g, `NACELLE_FAIRING_END_${tag}`, X(nacelleLoft.fairingEnd), paint('ckBlack'), M.rubber);   // dark behind the sheets below
      addRawGltfNode(g, `NACELLE_FAIRING_AFT_${tag}`, X(nacelleLoft.fairingAft.skin), paint('exhaust'), M.metal); addRawGltfNode(g, `NACELLE_FAIRING_RIVETS_${tag}`, X(nacelleLoft.fairingAft.rivets), paint('strut'), M.metal);
      const arm = new Soup(); for (const d of [0.06, 0.74]) { const x = m * (FLAP_HINGE[0][0] + d); arm.rod([x - 0.022, -1.045, NAC_HINGE.z], [x + 0.022, -1.045, NAC_HINGE.z], 0.022, 0.022, 20); } addRawGltfNode(g, `NACELLE_FLAP_${tag}_HINGES`, arm.part(), paint('gearGrey'), M.paintGloss);
      g.animate(name, nf, 'rotation', keys, keys.map((k) => quatAxis(ax, -m * lerp(0, 45, k / 100)))); }
    addRawGltfNode(g, `NACELLE_FLAP_${tag}_JOINT`, X(nacelleLoft.joint), paint('ckBlack'), M.rubber);
  }
  if (iDark.length) {
    addRawGltfNode(g, `TRIPO_NACELLE_${tag}_DARK`, { ...pt, I: new Uint32Array(iDark), tris: iDark.length / 3 }, paint('exhaustDark'), M.rubber);
  }
}

// 2. Animated Landing Gear (GEAR_NOSE aligned dead-straight 0.00 deg, GEAR_MAIN_L, GEAR_MAIN_R), all retracting forward, and its doors
{
  const nrAligned = fitTyre(alignNoseWheelPart(parts.get('TRIPO_GEAR_NOSE_R')), D.GEAR.noseTyre, 0.85);   // the sculpted wheel was 0.54 m
  const nlAligned = mirrorPartX(nrAligned);
  const nosePivotG = [0, WELL.nose.pivotY, 6.215];
  const nosePivotA = fromG(nosePivotG);
  const ng = g.node('GEAR_NOSE', null, null, nosePivotA);

  // leg, steering unit, wheels and lamps (lib/main-gear.mjs, noseGear); the generated strut looked melted and is left out
  const LAMP = [0.185, -1.27, 6.402], gear = noseGear(Soup, nosePivotG, [0, (nrAligned.min[1] + nrAligned.max[1]) / 2, 6.215], D.GEAR.noseTyre, LAMP);
  for (const [k, c, m] of [['STRUT', 'gearGrey', M.paintGloss], ['CHROME', 'ckChrome', M.metal], ['STEEL', 'ckAlu', M.metal], ['DARK', 'ckBlack', M.rubber], ['BAND', 'ckYellow', M.paintGloss], ['HOSES', 'tyre', M.rubber], ['LAMPS', 'ckFer', M.metal]]) addRawGltfNode(g, `GEAR_NOSE_${k}`, gear[k], paint(c), m, nosePivotA, ng, nosePivotA);
  // the fork turns with the steering and carries the wheels, which roll (the wheels looked fixed)
  const noseAxA = fromG([0, (nrAligned.min[1] + nrAligned.max[1]) / 2, 6.215]), steer = g.node('GEAR_NOSE_STEER', null, null, noseAxA, ng, nosePivotA), roll = rollNode(g, 'GEAR_NOSE_ROLL', noseAxA, steer, noseAxA);
  g.animate('GEAR_NOSE_STEER', steer, 'rotation', [0, 50, 100, 150], [-75, -25, 25, 75].map((a) => quatAxis([0, 0, 1], STEER_SIGN * a)));   // frame = degrees to the right + 75
  for (const [k, c, m, n] of [['FORK', 'gearGrey', M.paintGloss, steer], ['AXLE', 'ckAlu', M.metal, steer], ['TYRES', 'tyre', M.rubber, roll], ['HUBS', 'ckAlu', M.paintGloss, roll], ['CAPS', 'ckAlu', M.metal, roll], ['WHEEL_DARK', 'ckBlack', M.rubber, roll]]) addRawGltfNode(g, `GEAR_NOSE_${k}`, gear[k], paint(c), m, noseAxA, n, noseAxA);
  for (const s of [1, -1]) addRawGltfNode(g, `LENS_TAXI_${s > 0 ? 'L' : 'R'}`, lens([s * LAMP[0], LAMP[1], LAMP[2]], [0.0745, 0.0745, 0.018]), paint('landingLight'), M.lampWarm, nosePivotA, ng, nosePivotA);
  animateLeg(g, 'GEAR_NOSE', ng, WELL.nose.legDeg);

  addRawGltfNode(g, 'GEAR_WELL_NOSE', linerPart(WELL.nose, noseSkin), paint('wellDark'), M.rubber);
  for (const [tag, sg] of [['L', 1], ['R', -1]]) {
    for (const [pos, w] of doorPairs(WELL.nose)) {
      const door = doorParts(w, noseSkin, sg), node = addDoorNode(g, `GEAR_DOOR_NOSE_${pos}${tag}`, door, sg, w, 'fuselage_tail', M.liveryGloss, true, !pos);
      if (!pos) {   // PERIGO / DANGER plate on the forward doors, high and towards the back
        const Y = skinAt([door.skin], 1, [[-0.5, 0.5], [w.z0, w.z1]]), p0 = fromG(door.h0), x0 = Math.abs(door.h0[0]), zc = w.z0 + 0.26;
        addRawGltfNode(g, `LABEL_DANGER_${tag}`, joinUv([print((a, b) => { const x = sg * (x0 - 0.050 - 0.120 * b), z = zc + sg * 0.075 * (1 - 2 * a); return [x, Y(-1, x, z) - 0.0022, z]; }, [560, 340, 810, 530], 3, 4)]), [0, 0], M.extPrint, p0, node, p0);
      }
    }
  }
}

for (const [tag, side] of [['L', 1], ['R', -1]]) {
  const st = parts.get(`TRIPO_GEAR_MAIN_${tag}_STRUT`);
  const t1 = fitTyre(parts.get(`TRIPO_GEAR_MAIN_${tag}_TYRE1`), D.GEAR.mainTyre);
  const t2 = fitTyre(parts.get(`TRIPO_GEAR_MAIN_${tag}_TYRE2`), D.GEAR.mainTyre);
  const pivotG = [(st.min[0] + st.max[0]) / 2, WELL.main.pivotY, (t1.min[2] + t1.max[2]) / 2];
  const pivotA = fromG(pivotG);
  const mg = g.node(`GEAR_MAIN_${tag}`, null, null, pivotA);
  // clean leg, trailing arm, shock strut and ribbed tyres on silver hubs (lib/main-gear.mjs); the generated strut and tyres only place them
  const axleG = [((t1.min[0] + t1.max[0]) / 2 + (t2.min[0] + t2.max[0]) / 2) / 2, D.GROUND_Z + D.GEAR.mainTyre / 2, (t1.min[2] + t1.max[2]) / 2];
  const gear = mainGear(Soup, pivotG, axleG, D.GEAR.mainTyre), axleA = fromG(axleG), roll = rollNode(g, `GEAR_MAIN_${tag}_ROLL`, axleA, mg, pivotA);
  addRawGltfNode(g, `GEAR_MAIN_${tag}_STRUT`, gear.leg, paint('gearGrey'), M.paintGloss, pivotA, mg, pivotA);
  addRawGltfNode(g, `GEAR_MAIN_${tag}_CHROME`, gear.chrome, paint('ckChrome'), M.metal, pivotA, mg, pivotA);
  addRawGltfNode(g, `GEAR_MAIN_${tag}_TYRES`, gear.tyres, paint('tyre'), M.rubber, axleA, roll, axleA);
  addRawGltfNode(g, `GEAR_MAIN_${tag}_HUBS`, gear.hubs, paint('ckAlu'), M.paintGloss, axleA, roll, axleA);
  for (const [n, q, c, m] of [['CAPS', gear.caps, 'ckWhite', M.paintGloss], ['WHEEL_DARK', gear.dark, 'ckBlack', M.rubber]]) addRawGltfNode(g, `GEAR_MAIN_${tag}_${n}`, q, paint(c), m, axleA, roll, axleA);
  for (const [n, q, c, m] of [['BRAKES', gear.brakes, 'ckFer', M.metal], ['PISTONS', gear.pistons, 'hydLime', M.paintGloss], ['SLEEVES', gear.sleeves, 'hoseBlue', M.rubber]]) addRawGltfNode(g, `GEAR_MAIN_${tag}_${n}`, q, paint(c), m, pivotA, mg, pivotA);
  // brake lines, manifold block and braided hoses (lib/main-gear.mjs)
  addRawGltfNode(g, `GEAR_MAIN_${tag}_PIPES`, gear.pipes, paint('ckChrome'), M.metal, pivotA, mg, pivotA);
  addRawGltfNode(g, `GEAR_MAIN_${tag}_HOSES`, gear.hoses, paint('tyre'), M.rubber, pivotA, mg, pivotA);
  addRawGltfNode(g, `GEAR_MAIN_${tag}_BLOCK`, gear.block, paint('metal'), M.metal, pivotA, mg, pivotA);
  animateLeg(g, `GEAR_MAIN_${tag}`, mg, WELL.main.legDeg);

  const chart = side > 0 ? 'nacelle_l' : 'nacelle_r';
  const port = (pt) => (side > 0 ? pt : mirrorPartX({ ...pt, min: [0, 0, 0], max: [0, 0, 0] }));
  // the well's top stands above the cowl sill (y -0.42) under the engine bay: cut it there, so the open cowl shows the engine down to the sill
  // instead of a flat box (a dark lid at the sill closes the well: ENGINE_*_SHADOW)
  const wellLiner = clipPart(linerPart(WELL.main, mainSkin), [[0, 1, 0, -0.415], [0, 0, 1, 0.28], [0, 0, -1, -0.83]]).rest;
  addRawGltfNode(g, `GEAR_WELL_MAIN_${tag}`, port(wellLiner), paint('wellSteel'), M.metal);   // its top aft corner would stand out of the smooth nacelle
  for (const [k, q] of Object.entries(gearWell(WELL.main, pivotG[2]))) addRawGltfNode(g, `GEAR_WELL_MAIN_${tag}_${k.toUpperCase()}`, port(q), paint({ steel: 'wellSteel', rivet: 'ckSteel', blue: 'wellBlue', metal: 'ckAlu', black: 'ckBlack', grey: 'gearGrey', chrome: 'ckChrome' }[k]), { steel: M.metal, metal: M.metal, chrome: M.metal, black: M.rubber }[k] || M.paintGloss);
  // (the flank patches of the generated belly are left out: the smooth loft has its own sides, and they stood 7 cm proud of it)
  for (const [n, sgPort] of [[1, -1], [2, 1]]) { // 1 = inboard, 2 = outboard
    for (const [pos, w] of doorPairs(WELL.main)) {
      const d = doorParts(w, mainSkin, sgPort);
      const door = side > 0 ? d : { skin: port(d.skin), inner: port(d.inner), h0: mirrorG(d.h0), h1: mirrorG(d.h1) };
      const node = addDoorNode(g, `GEAR_DOOR_MAIN_${pos}${tag}${n}`, door, sgPort * side, w, chart, M.liveryNacelle, false, !pos);
      if (pos) for (const [k, q] of Object.entries(doorRibs(w, mainSkin, sgPort, DOOR_THICK))) { const p0 = fromG(door.h0); addRawGltfNode(g, `GEAR_DOOR_MAIN_${pos}${tag}${n}_${k.toUpperCase()}`, port(q), paint({ green: 'primer', rivet: 'ckAlu', rim: 'strut', black: 'ckBlack' }[k]), M.paintGloss, p0, node, p0); }
      if (pos && n === 2) {   // tyre pressure plate on the outer face of the aft outboard door: its top edge is towards the hinge
        const Y = skinAt([door.skin], 1, [[-4, 4], [-1.1, 0.2]]), p0 = fromG(door.h0);
        addRawGltfNode(g, `LABEL_TYRE_${tag}`, decal((a, b) => { const x = side * (3.625 - 0.230 * b), z = -0.42 + side * 0.100 * (1 - 2 * a); return [x, Y(-1, x, z) - 0.0025, z]; }, [560, 0, 1006, 512]), [0, 0], M.decal, p0, node, p0);
      }
    }
  }
}

// 3. Animated propellers: own spinner (the sculpted one had four torn blade holes and a ragged rim), backplate, 3.20 m four-blade 14RF-9 and disc
for (const [side, tag] of [[-1, 'L'], [1, 'R']]) {
  const sp = parts.get(`TRIPO_SPINNER_${tag}`), gx = (sp.min[0] + sp.max[0]) / 2, gy = (sp.min[1] + sp.max[1]) / 2, zBack = 2.125, zTip = sp.max[2] + 0.055;
  const hubC = fromG([gx, gy, 2.470]), hub = g.node(`PROP_${tag}`, null, null, hubC), baseAng = side < 0 ? rad(145) : rad(35), R0 = 0.336;
  // ogive r(z), full diameter at the backplate; the blades leave it through round openings closed by raised collars
  const prof = (t) => R0 * Math.max(0, 1 - t ** 2.15) ** 0.60, L = zTip - zBack, ring = (x, r, n = 64) => Array.from({ length: n }, (_, k) => { const a = (2 * Math.PI * k) / n; return [x, hubC[1] + r * Math.cos(a), hubC[2] + r * Math.sin(a)]; });
  const spin = new Mesh(), T = Array.from({ length: 33 }, (_, i) => 1 - (1 - i / 32) ** 1.7), xs = T.map((t) => zBack + t * L);
  spin.loft(T.map((t, i) => ring(xs[i], Math.max(prof(t), 5e-4))), paint('prop'), xs.map((x) => [x - 0.12, hubC[1], hubC[2]]));
  g.node(`SPINNER_${tag}`, spin, M.propBlade, hubC, hub, hubC);
  const back = new Mesh();   // backplate with a bright rim line, ahead of the cowl lip
  back.loft([ring(zBack, R0 - 0.004), ring(zBack - 0.012, R0 - 0.004), ring(zBack - 0.013, 0.16)], paint('strut'), [[zBack, hubC[1], hubC[2]], [zBack + 0.002, hubC[1], hubC[2]], [zBack + 0.2, hubC[1], hubC[2]]]);
  for (let b = 0; b < 4; b++) {
    const a = baseAng + (Math.PI * b) / 2, v = [0, Math.cos(a), Math.sin(a)], w = [0, -Math.sin(a), Math.cos(a)], col = new Mesh();
    const base = prof((hubC[0] - zBack) / L), loop = (q, h) => Array.from({ length: 40 }, (_, k) => { const t = (2 * Math.PI * k) / 40, x = hubC[0] + q * Math.cos(t), y = q * Math.sin(t), r = prof(Math.min(1, Math.max(0, (x - zBack) / L))), rad0 = Math.sqrt(Math.max(1e-6, r * r - y * y)) + h; return [x, hubC[1] + v[1] * rad0 + w[1] * y, hubC[2] + v[2] * rad0 + w[2] * y]; });
    const c = (h) => [hubC[0], hubC[1] + v[1] * (base + h), hubC[2] + v[2] * (base + h)];
    col.loft([loop(0.0790, -0.002), loop(0.0745, 0.0045), loop(0.0660, 0.0060), loop(0.0585, 0.0030), loop(0.0570, -0.030)], paint('boot'), [c(-0.1), c(-0.1), c(-0.1), c(0.05), c(0.0)]);
    g.node(`SPINNER_COLLAR_${tag}_${b}`, col, M.rubber, hubC, hub, hubC);
  }
  g.node(`SPINNER_BACK_${tag}`, back, M.metal, hubC, hub, hubC);
  addPropeller(g, tag, hub, hubC, M, paint, baseAng);
}

// 4. Animated Hinged Control Surfaces (FLAP_L/R, AILERON_L/R, ELEVATOR_L/R, RUDDER)
function hingeAxisFromPart(part, gx0, gz0, gx1, gz1) {
  let sumY0 = 0, n0 = 0, sumY1 = 0, n1 = 0;
  for (let i = 0; i < part.P.length; i += 3) {
    const x = part.P[i], y = part.P[i + 1], z = part.P[i + 2];
    if (Math.hypot(x - gx0, z - gz0) < 0.35) { sumY0 += y; n0++; }
    if (Math.hypot(x - gx1, z - gz1) < 0.35) { sumY1 += y; n1++; }
  }
  const gy0 = n0 ? sumY0 / n0 : (part.min[1] + part.max[1]) / 2;
  const gy1 = n1 ? sumY1 / n1 : (part.min[1] + part.max[1]) / 2;
  return [fromG([gx0, gy0, gz0]), fromG([gx1, gy1, gz1])];
}

for (const [side, tag] of [[-1, 'L'], [1, 'R']]) {
  const sgnG = side < 0 ? 1 : -1;
  const fIn = parts.get(`TRIPO_FLAP_IN_${tag}`);
  const fOut = parts.get(`TRIPO_FLAP_OUT_${tag}`);
  if (fIn && fOut) {
    const [p0] = hingeAxisFromPart(fIn, sgnG * 1.25, -1.12, sgnG * 2.90, -1.10);
    const [, p1] = hingeAxisFromPart(fOut, sgnG * 3.65, -1.09, sgnG * 6.35, -1.06);
    const axis = norm(sub(p1, p0)), keys = [0, 25, 50, 75, 100];
    for (const [part, mesh] of [['IN', fIn], ['OUT', fOut]]) {   // two pivots on the same hinge line, for the flap override
      const piv = g.node(`FLAP_${tag}_${part}`, null, null, p0); addLiveryGltfNode(g, `FLAP_${tag}_${part}_MESH`, mesh, 'wing', M.liveryGloss, p0, piv, p0);
      g.animate(`FLAP_${tag}_${part}`, piv, 'rotation', keys, keys.map((k) => quatAxis(axis, side * lerp(0, 45, k / 100))));
    }
  }

  const ail = parts.get(`TRIPO_AILERON_${tag}`);
  if (ail) {
    const [p0, p1] = hingeAxisFromPart(ail, sgnG * 6.62, -1.06, sgnG * 9.50, -1.03);
    const piv = g.node(`AILERON_${tag}`, null, null, p0);
    addLiveryGltfNode(g, `AILERON_${tag}_MESH`, ail, 'wing', M.liveryGloss, p0, piv, p0);
    const axis = norm(sub(p1, p0)), keys = [0, 25, 50, 75, 100];
    g.animate(`AILERON_${tag}`, piv, 'rotation', keys, keys.map((k) => quatAxis(axis, -lerp(-20, 20, k / 100))));   // + = roll right: left one down, right one up (the sim's sign)
  }

  const el = parts.get(`TRIPO_ELEVATOR_${tag}`);
  if (el) {
    const [p0, p1] = hingeAxisFromPart(el, sgnG * 0.20, -10.76, sgnG * 3.38, -11.16);
    const piv = g.node(`ELEVATOR_${tag}`, null, null, p0);
    addLiveryGltfNode(g, `ELEVATOR_${tag}_MESH`, el, 'ht', M.liveryGloss, p0, piv, p0);
    const axis = norm(sub(p1, p0)), keys = [0, 25, 50, 75, 100];
    g.animate(`ELEVATOR_${tag}`, piv, 'rotation', keys, keys.map((k) => quatAxis(axis, side * lerp(15, -25, k / 100))));   // frame 0 = 15 deg down, 100 = 25 deg up (the sim's +)
  }
}

{
  const rud = parts.get('TRIPO_RUDDER');
  if (rud) {
    const p0 = fromG([0, 1.08, -9.46]), p1 = fromG([0, 4.08, -10.94]);
    const piv = g.node('RUDDER', null, null, p0);
    addLiveryGltfNode(g, 'RUDDER_MESH', rud, 'fuselage_tail', M.liveryGloss, p0, piv, p0);
    addRawGltfNode(g, 'LENS_NAV_T', lens([0, 4.13, -11.625], [0.026, 0.034, 0.040]), paint('landingLight'), M.lampWhite, p0, piv, p0);   // white tail light [EST]
    const axis = norm(sub(p1, p0)), keys = [0, 25, 50, 75, 100];
    g.animate('RUDDER', piv, 'rotation', keys, keys.map((k) => quatAxis(axis, lerp(-30, 30, k / 100))));
  }
}

const modelDir = join(simDir, 'model'), texDir = join(simDir, 'texture');
mkdirSync(modelDir, { recursive: true }); mkdirSync(texDir, { recursive: true });
if (previewDir) mkdirSync(previewDir, { recursive: true });
writeDds(join(texDir, TEX));
if (previewDir) { writePng(join(previewDir, 'palette.png')); writeBlurPng(join(previewDir, 'propblur.png')); }

const res = g.write(modelDir);
if (previewDir) for (const k of ['l', 'r', 'l_norm', 'r_norm', 'l_comp', 'r_comp']) copyFileSync(new URL(`./data/engine/relief/engine_${k}.png`, import.meta.url), join(previewDir, `engine_${k}.png`));
if (previewDir) g.write(previewDir, (uri) => (/_ENGINE_[LR]_/.test(uri) ? `engine_${uri.match(/_ENGINE_([LR]_[A-Z]+)/)[1].toLowerCase()}.png` : uri.includes('_ENGINE_L') ? 'engine_l.png' : uri.includes('_ENGINE_R') ? 'engine_r.png' : uri.includes('_EXT') ? 'ext.png' : uri.includes('_STOW') ? 'stow.png' : uri.includes('_DOOR') ? 'door.png' : uri.includes('_HYD') ? 'hyd.png' : uri.includes('_BAY') ? 'bay.png' : uri.includes('DECALS') ? 'decals.png' : uri.includes('LIVERY_NORM') ? 'livery_norm.png' : uri.includes('LIVERY_COMP') ? 'livery_comp.png' : uri.includes('LIVERY') ? 'livery.png' : uri.includes('PROPBLUR') ? 'propblur.png' : 'palette.png'));
console.log(`MSFS 2024 Tripo Exterior written: ${res.nodes} nodes, ${res.meshes} meshes, ${res.triangles} triangles, ${(res.bytes / 1024).toFixed(0)} KiB`);
