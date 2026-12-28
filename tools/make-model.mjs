// Generates the EMB-120ER proxy model from the real dimensions (tools/dims.mjs):
//   <sim>/model/EMB120ER.gltf + .bin            exterior: fuselage, wing, nacelles, props, T-tail, gear, control surfaces (animated)
//   <sim>/texture/EMB120_PALETTE.PNG.DDS        the palette texture
//   <preview>/  the same glTFs pointing at a PNG palette, for the browser preview (tools/preview/model.html)
// It is a PROTOTYPE body: right size, right proportions, right moving parts, so the flight model, cameras and instruments can be
// flown; the final 3D model replaces it later (same node names for the animated parts where possible).
//
// Usage: node tools/make-model.mjs <SimObjects\...\EMB120ER dir> [preview dir]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import * as D from './dims.mjs';
import { Gltf, Mesh, quatAxis, sub, add, norm } from './lib/gltf.mjs';
import { uvOf, writeDds, writePng } from './lib/palette.mjs';
import { addPropeller, writeBlurPng } from './lib/prop.mjs';

const [, , simDir, previewDir] = process.argv;
if (!simDir) { console.error('usage: node tools/make-model.mjs <aircraft dir> [preview dir]'); process.exit(2); }
const TEX = 'EMB120_PALETTE.PNG.DDS';
const rad = (d) => (d * Math.PI) / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const lerpPt = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

function materials(g) {
  const tex = g.texture(TEX);
  const solid = (name, extra = {}) => g.material(name, { pbrMetallicRoughness: { baseColorTexture: { index: tex }, metallicFactor: 0, roughnessFactor: 0.6 }, doubleSided: true, ...extra });
  return {
    paint: solid('EMB120_Paint'),
    paintGloss: g.material('EMB120_PaintGloss', { pbrMetallicRoughness: { baseColorTexture: { index: tex }, metallicFactor: 0.05, roughnessFactor: 0.24 }, doubleSided: true }),
    rubber: g.material('EMB120_Rubber', { pbrMetallicRoughness: { baseColorTexture: { index: tex }, metallicFactor: 0.0, roughnessFactor: 0.86 }, doubleSided: true }),
    metal: g.material('EMB120_Metal', { pbrMetallicRoughness: { baseColorTexture: { index: tex }, metallicFactor: 0.82, roughnessFactor: 0.30 }, doubleSided: true }),
    chrome: g.material('EMB120_MetalChrome', { pbrMetallicRoughness: { baseColorTexture: { index: tex }, metallicFactor: 0.94, roughnessFactor: 0.12 }, doubleSided: true }),
    propBlade: g.material('EMB120_PropBlade', { pbrMetallicRoughness: { baseColorTexture: { index: tex }, metallicFactor: 0.08, roughnessFactor: 0.36 }, doubleSided: true }),
    cabinGlass: g.material('EMB120_CabinGlass', { pbrMetallicRoughness: { baseColorTexture: { index: tex }, metallicFactor: 0.04, roughnessFactor: 0.24 }, doubleSided: true }),
    glass: g.material('EMB120_Glass', { pbrMetallicRoughness: { baseColorTexture: { index: tex }, baseColorFactor: [0.82, 0.92, 1.0, 0.95], metallicFactor: 0.12, roughnessFactor: 0.05 }, alphaMode: 'BLEND', doubleSided: true }),
    solid,
  };
}

// =====================================================================================================================================
// Exterior — High-Fidelity Clean-Room Embraer EMB-120ER Brasilia
// =====================================================================================================================================
const R = D.FUS_RADIUS; // 1.14 m
const NOSE_LEN = 3.40, TAIL_START = -3.80;
const FUS_TAIL_X = D.FIN.rootLE - D.FIN.rootChord - 0.22; // -10.40 m (sleek APU cone extending ~22 cm past rudder root TE)
const smoothstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Fuselage section at x: [half width, centre z, half height].
 * Mathematically G1-continuous and strictly convex across the cockpit brow (zero saddle dip, zero forehead hump):
 * - Rounded-ogive radome tip (z = -0.48 m) rising to 4-pane windshield sill (s = 2.08, z = 0.45 m).
 * - Planar windshield centerline slope (0.750) up to brow (s = 2.76, z = 0.96 m).
 * - Strictly convex cubic Hermite crown (s = 2.76..3.40, m0 = 0.48 in [1.5*dz, 3*dz]) tangent to cabin roof z = 1.14 m at X_JOIN.
 */
function fusSection(x) {
  const s = D.NOSE_X - x;
  if (s < NOSE_LEN) {
    const sc = Math.max(s, 0.005);
    const tipZ = -0.48;
    const sSill = 2.08, zSill = 0.45;
    const sBrow = 2.76, zBrow = 0.96;
    let top;
    if (sc < sSill) {
      const u = sc / sSill;
      top = tipZ + (zSill - tipZ) * Math.pow(u, 0.67);
    } else if (sc < sBrow) {
      const u = (sc - sSill) / (sBrow - sSill);
      top = lerp(zSill, zBrow, u);
    } else {
      const ds = NOSE_LEN - sBrow, dz = R - zBrow;
      const u = Math.min((sc - sBrow) / ds, 1);
      const m0 = ((zBrow - zSill) / (sBrow - sSill)) * ds; // 0.48 -> strictly convex everywhere on [0, 1]!
      top = zBrow + (u * u * u - 2 * u * u + u) * m0 + (-2 * u * u * u + 3 * u * u) * dz;
    }
    const uBot = Math.min(sc / 2.18, 1);
    const bot = tipZ - (R + tipZ) * Math.pow(1 - Math.pow(1 - uBot, 2.1), 0.52);
    const uW = Math.min(sc / NOSE_LEN, 1);
    const half = R * Math.pow(1 - Math.pow(1 - uW, 2.1), 0.55);
    return [half, (top + bot) / 2, (top - bot) / 2];
  }
  if (x < TAIL_START) {
    const t = Math.min(1, (TAIL_START - x) / (TAIL_START - FUS_TAIL_X));
    const zTop = R - 0.24 * Math.pow(t, 2.6);
    const zBot = -R + (R + 0.78) * Math.pow(t, 1.48);
    const ry = R * (1 - 0.935 * Math.pow(t, 1.56));
    return [ry, (zTop + zBot) / 2, (zTop - zBot) / 2];
  }
  return [R, 0, R];
}
const fusPoint = (x, th, off = 0) => { const [ry, c, rz] = fusSection(x); return [x, (ry + off) * Math.cos(th), c + (rz + off) * Math.sin(th)]; };

// Exact X_JOIN where fusSection reaches [R, 0, R] with horizontal G1 tangents (allows 100% watertight vertex welding!)
const X_JOIN = D.NOSE_X - NOSE_LEN; // 5.087 m
// Natural planar windshield sill & straight-edged 4-pane brow (no S-arch eyebrow hump, crisp 4-corner trapezoidal side window!):
const zSillAtPhi = (phi) => {
  const pDeg = (Math.abs(phi) * 180) / Math.PI;
  if (pDeg <= 44) return lerp(0.44, 0.385, Math.max(0, (pDeg - 2.5) / 41.5));
  return 0.385;
};
const zBrowAtPhi = (phi) => {
  const pDeg = (Math.abs(phi) * 180) / Math.PI;
  if (pDeg <= 44) return lerp(0.915, 0.865, Math.max(0, (pDeg - 2.5) / 41.5));
  if (pDeg <= 80) return lerp(0.865, 0.855, (pDeg - 44) / 36);
  return lerp(0.855, 0.838, Math.min(1, (pDeg - 80) / 4));
};

function noseSurfacePoint(z, phi, off = 0) {
  const c = Math.cos(phi), s = Math.sin(phi);
  const evalF = (r) => {
    const x = X_JOIN + r * c;
    if (x >= D.NOSE_X - 0.004) return 1e6;
    const [ry, cz, rz] = fusSection(x);
    const ryO = ry + off, rzO = rz + off;
    if (rzO <= 1e-5 || ryO <= 1e-5) return 1e6;
    const dz = (z - cz) / rzO;
    if (Math.abs(dz) >= 1) return 1e6;
    const y = r * s;
    return (y / ryO) ** 2 + dz * dz - 1;
  };
  let lo = 0, hi = Math.min(4.0, (D.NOSE_X - 0.005 - X_JOIN) / Math.max(c, 1e-4));
  if (evalF(0) >= 0) {
    const [ry, cz, rz] = fusSection(X_JOIN);
    const dz = Math.max(-1, Math.min(1, (z - cz) / (rz + off)));
    const y = Math.sign(s) * (ry + off) * Math.sqrt(Math.max(0, 1 - dz * dz));
    return [X_JOIN, y, z];
  }
  for (let it = 0; it < 26; it++) {
    const m = (lo + hi) / 2;
    if (evalF(m) < 0) lo = m; else hi = m;
  }
  const r = (lo + hi) / 2;
  return [X_JOIN + r * c, r * s, z];
}

// Keep helper for interior cockpit shell lining cutout
const inWindshield = (x, th) => {
  if (th < 0 || th > Math.PI) return false;
  const p = fusPoint(x, th);
  return x >= X_JOIN && p[2] >= 0.33 && p[2] <= 1.00;
};

/**
 * Builds a true 3D recessed opening ("furo") with:
 * - optional flush surface collar (`outerLoop` -> `rimLoop`) on `wallMesh`,
 * - inward-sloping beveled/vertical cavity walls (`rimLoop` -> `innerLoop`) facing into the open cavity,
 * - recessed dark floor/backplate (`innerLoop` fan) on `floorMesh` facing out toward `openFacing`.
 */
function addRecessedCavity(wallMesh, floorMesh, outerLoop, rimLoop, innerLoop, openFacing, wallUv, floorUv, collarUv = wallUv) {
  const n = rimLoop.length;
  const centroid = (loop) => loop.reduce((s, p) => [s[0] + p[0] / loop.length, s[1] + p[1] / loop.length, s[2] + p[2] / loop.length], [0, 0, 0]);
  const cavFacing = lerpPt(centroid(innerLoop), openFacing, 0.45);
  if (outerLoop) {
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      wallMesh.quad([outerLoop[k], outerLoop[k1], rimLoop[k1], rimLoop[k]], collarUv, openFacing);
    }
  }
  for (let k = 0; k < n; k++) {
    const k1 = (k + 1) % n;
    wallMesh.quad([rimLoop[k], rimLoop[k1], innerLoop[k1], innerLoop[k]], wallUv, cavFacing);
  }
  const c = centroid(innerLoop);
  const cIdx = floorMesh.vertex(c, floorUv, null);
  const start = floorMesh.p.length;
  for (const p of innerLoop) floorMesh.vertex(p, floorUv, null);
  for (let k = 0; k < n; k++) floorMesh.triangle(cIdx, start + k, start + ((k + 1) % n));
  floorMesh.flat.push({ from: cIdx, to: floorMesh.p.length, facing: openFacing });
}

/** Exact point on lower fuselage/nose belly for given (x, y) lifted by `off`. */
function fusBellyPoint(x, y, off = 0) {
  const [ry, cz, rz] = fusSection(x);
  const ryO = Math.max(ry + off, 0.02), rzO = Math.max(rz + off, 0.02);
  const u = Math.max(-0.999, Math.min(0.999, y / ryO));
  return [x, y, cz - rzO * Math.sqrt(1 - u * u)];
}

/** A patch of the fuselage surface (x from xa down to xb, angles th0..th1), lifted by `off`. */
function fusPatch(mesh, xa, xb, th0, th1, off, nx = 6, nt = 6) {
  const rings = [], centres = [];
  for (let i = 0; i <= nx; i++) {
    const x = lerp(xa, xb, i / nx);
    rings.push(Array.from({ length: nt + 1 }, (_, k) => fusPoint(x, lerp(th0, th1, k / nt), off)));
    centres.push([x, 0, fusSection(x)[1]]);
  }
  return { rings, centres };
}

/** Rounded-rectangle projected onto the fuselage cylinder at (xc, thc), half-length hx, half-angle hth, corner radius frac cr. */
function addFusRoundedRect(mesh, xc, thc, hx, hth, off, uv, cr = 0.42, nCorner = 5) {
  const pts = [];
  const rx = hx * cr, rth = hth * cr;
  const cx = hx - rx, cth = hth - rth;
  const corners = [[cx, cth, 0], [-cx, cth, Math.PI / 2], [-cx, -cth, Math.PI], [cx, -cth, (3 * Math.PI) / 2]];
  for (const [ox, oth, a0] of corners) {
    for (let i = 0; i <= nCorner; i++) {
      const a = a0 + (Math.PI / 2) * (i / nCorner);
      pts.push(fusPoint(xc + ox + rx * Math.cos(a), thc + oth + rth * Math.sin(a), off));
    }
  }
  const c = fusPoint(xc, thc, off);
  const cIdx = mesh.vertex(c, uv, null);
  const start = mesh.p.length;
  for (const p of pts) mesh.vertex(p, uv, null);
  for (let k = 0; k < pts.length; k++) mesh.triangle(cIdx, start + k, start + ((k + 1) % pts.length));
  // Uniform outward normal for the entire window pane so glossy glass NEVER renders an X-shaped triangle star!
  mesh.flat.push({ from: cIdx, to: mesh.p.length, facing: fusPoint(xc, thc, off + 0.5) });
}

/** Rounded-rectangle outline seam (thin border ring) projected onto the fuselage — ideal for realistic aircraft doors! */
function addFusDoorSeam(mesh, xc, thc, hx, hth, borderX, borderTh, off, uv, cr = 0.22, nCorner = 5) {
  const mkLoop = (ax, ath) => {
    const pts = [];
    const rx = ax * cr, rth = ath * cr;
    const cx = ax - rx, cth = ath - rth;
    const corners = [[cx, cth, 0], [-cx, cth, Math.PI / 2], [-cx, -cth, Math.PI], [cx, -cth, (3 * Math.PI) / 2]];
    for (const [ox, oth, a0] of corners) {
      for (let i = 0; i <= nCorner; i++) {
        const a = a0 + (Math.PI / 2) * (i / nCorner);
        pts.push(fusPoint(xc + ox + rx * Math.cos(a), thc + oth + rth * Math.sin(a), off));
      }
    }
    return pts;
  };
  const outer = mkLoop(hx, hth);
  const inner = mkLoop(hx - borderX, hth - borderTh);
  mesh.loft([inner, outer], uv, [[xc, 0, fusSection(xc)[1]], [xc, 0, fusSection(xc)[1]]], { open: false });
}

/** NACA 4-digit-like airfoil, chord fraction 0..1: [upper z, lower z] for thickness t and camber m (at 0.3). */
const airfoil = (f, t, m = 0.02) => {
  const yt = 5 * t * (0.2969 * Math.sqrt(Math.max(f, 0)) - 0.126 * f - 0.3516 * f * f + 0.2843 * f ** 3 - 0.1036 * f ** 4);
  const yc = f < 0.3 ? (m / 0.09) * (0.6 * f - f * f) : (m / 0.49) * (0.4 + 0.6 * f - f * f);
  return [yc + yt, yc - yt];
};
const cosSpace = (n, a, b) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, (1 - Math.cos((Math.PI * i) / n)) / 2));

/** Closed section ring of a lifting surface between chord fractions f0..f1. */
function sectionRing(f0, f1, thick, camber, chord, place, n = 18) {
  const fs = cosSpace(n, f0, f1);
  const up = fs.map((f) => place(f, airfoil(f, thick, camber)[0] * chord));
  const lo = fs.slice().reverse().map((f) => place(f, airfoil(f, thick, camber)[1] * chord));
  return [...up, ...lo];
}

function buildExterior(dir, previewDirOrNull) {
  const g = new Gltf('EMB120ER');
  const M = materials(g);
  const paint = (name) => uvOf(name);

  // ---- 1. WATERTIGHT FUSELAGE + 4-PANE COCKPIT + RECESSED NOSE HOLES ("FUROS") + APU CONE ----
  const nwX0 = D.GEAR.noseX - 0.16, nwX1 = D.GEAR.noseX + 0.66, nwY = 0.175;
  {
    const fus = new Mesh();
    const fusDark = new Mesh();
    const glass = new Mesh();
    const gasket = new Mesh();

    const NPHI = 128;
    const phis = Array.from({ length: NPHI + 1 }, (_, k) => lerp(-Math.PI / 2, Math.PI / 2, k / NPHI));

    // AUTHENTIC 4-PANE EMB-120 COCKPIT WINDSHIELD (2 wide front windshields + 2 trapezoidal side windows):
    const isWinPhi = (k) => {
      const pDeg = (Math.abs((phis[k] + phis[k + 1]) / 2) * 180) / Math.PI;
      return (pDeg >= 2.5 && pDeg <= 43.5) || (pDeg >= 49.5 && pDeg <= 83.5);
    };

    // Lower nose rings: i = 0 welded along exact centerline keel [x, 0, -R] (ZERO keel slit!) up to i = nLow (zSillAtPhi)
    const nLow = 28;
    const xKeelApex = D.NOSE_X - 2.18;
    const lowRings = [], lowCentres = [];
    for (let i = 0; i <= nLow; i++) {
      const t = (1 - Math.cos((i / nLow) * Math.PI)) / 2;
      if (i === 0) {
        lowRings.push(phis.map((phi) => [lerp(X_JOIN, xKeelApex, 1 - Math.abs(phi) / (Math.PI / 2)), 0, -R]));
      } else {
        lowRings.push(phis.map((phi) => noseSurfacePoint(lerp(-R, zSillAtPhi(phi), t), phi, 0)));
      }
      // Strictly interior axis behind X_JOIN guarantees 100% outward triangle normals everywhere under FrontSide culling
      lowCentres.push([X_JOIN - 0.35, 0, lerp(-0.55, 0.25, t)]);
    }

    // Starboard nose round cooling air-scoop opening center projected in true (x, z) circle coordinates (x = 6.46 m, z = -0.14 m)
    const xNoseScoop = 6.46, zNoseScoop = -0.14, rNoseScoop = 0.056;
    const noseSidePt = (x, z, off = 0) => {
      const [ry, cz, rz] = fusSection(x);
      const ryO = Math.max(ry + off, 0.02), rzO = Math.max(rz + off, 0.02);
      const dz = Math.max(-0.999, Math.min(0.999, (z - cz) / rzO));
      return [x, ryO * Math.sqrt(1 - dz * dz), z];
    };
    const inNoseWheelHole = (p) => p[2] < -0.60 && p[0] > nwX0 + 0.015 && p[0] < nwX1 - 0.015 && Math.abs(p[1]) < nwY - 0.010;
    const inNoseScoopPt = (p) => p[1] > 0.20 && Math.hypot(p[0] - xNoseScoop, p[2] - zNoseScoop) < rNoseScoop * 1.18;

    fus.loft(lowRings, paint('white'), lowCentres, {
      open: true,
      skip: (i, k) => {
        const pts = [lowRings[i][k], lowRings[i][k + 1], lowRings[i + 1][k], lowRings[i + 1][k + 1]];
        if (pts.every(inNoseWheelHole)) return true;
        const mid = pts.reduce((s, q) => [s[0] + q[0] / 4, s[1] + q[1] / 4, s[2] + q[2] / 4], [0, 0, 0]);
        return inNoseScoopPt(mid) || pts.filter(inNoseScoopPt).length >= 3;
      },
    });

    // True 3D recessed PERFECTLY CIRCULAR cooling air-intake hole on forward starboard nose (Cutaway #9 / TurboSquid slides 4 & 13)
    {
      const N_SC = 24;
      const outer = [], rim = [], inner = [];
      const cSurf = noseSidePt(xNoseScoop, zNoseScoop, 0);
      for (let k = 0; k < N_SC; k++) {
        const a = (2 * Math.PI * k) / N_SC;
        const ca = Math.cos(a), sa = Math.sin(a);
        outer.push(noseSidePt(xNoseScoop + 0.102 * ca, zNoseScoop + 0.102 * sa, 0.0028));
        const pRim = noseSidePt(xNoseScoop + rNoseScoop * ca, zNoseScoop + rNoseScoop * sa, 0.0028);
        rim.push(pRim);
        inner.push([pRim[0] - 0.025, pRim[1] - 0.11, pRim[2]]);
      }
      addRecessedCavity(fus, fusDark, outer, rim, inner, [cSurf[0] + 0.25, cSurf[1] + 1.0, cSurf[2]], paint('wellDark'), paint('exhaustDark'), paint('white'));
    }

    // Window belt rings: u = 0 (zSillAtPhi) to u = 1 (zBrowAtPhi)
    const nBelt = 10;
    const beltRings = [], glassRings = [], beltCentres = [];
    for (let i = 0; i <= nBelt; i++) {
      const u = i / nBelt;
      beltRings.push(phis.map((phi) => noseSurfacePoint(lerp(zSillAtPhi(phi), zBrowAtPhi(phi), u), phi, 0)));
      glassRings.push(phis.map((phi) => noseSurfacePoint(lerp(zSillAtPhi(phi), zBrowAtPhi(phi), u), phi, -0.010)));
      beltCentres.push([X_JOIN - 0.35, 0, lerp(0.35, 0.85, u)]);
    }
    fus.loft(beltRings, paint('white'), beltCentres, { open: true, skip: (_i, k) => isWinPhi(k) });
    glass.loft(glassRings, paint('windshield'), beltCentres, { open: true, skip: (_i, k) => !isWinPhi(k) });

    // Upper crown rings: i = 0 (zBrowAtPhi) to i = nUp welded to single apex [X_JOIN, 0, R] (ZERO forehead slit, ZERO hump!)
    const nUp = 14;
    const upRings = [], upCentres = [];
    for (let i = 0; i <= nUp; i++) {
      const t = Math.sin(((i / nUp) * Math.PI) / 2);
      if (i === nUp) {
        upRings.push(phis.map(() => [X_JOIN, 0, R]));
      } else {
        upRings.push(phis.map((phi) => noseSurfacePoint(lerp(zBrowAtPhi(phi), R, t), phi, 0)));
      }
      upCentres.push([X_JOIN - 0.35, 0, lerp(0.75, 0.85, t)]);
    }
    fus.loft(upRings, paint('white'), upCentres, { open: true });

    // Crisp thin dark rubber gasket framing all 4 cockpit panes + 2 vertical parked wipers
    for (const [u0, u1] of [[0, 0.045], [0.955, 1.0]]) {
      const gRings = [u0, u1].map((u) => phis.map((phi) => noseSurfacePoint(lerp(zSillAtPhi(phi), zBrowAtPhi(phi), u), phi, 0.0025)));
      gasket.loft(gRings, paint('frameDark'), [[X_JOIN - 0.35, 0, 0.65], [X_JOIN - 0.35, 0, 0.65]], { open: true, skip: (_i, k) => !isWinPhi(k) });
    }
    for (let k = 0; k < NPHI; k++) {
      const cur = isWinPhi(k), prev = k > 0 ? isWinPhi(k - 1) : false;
      if (cur !== prev) {
        const pEdge = phis[k], dp = rad(0.65);
        const pRings = Array.from({ length: nBelt + 1 }, (_, i) => {
          const u = i / nBelt;
          return [
            noseSurfacePoint(lerp(zSillAtPhi(pEdge - dp), zBrowAtPhi(pEdge - dp), u), pEdge - dp, 0.003),
            noseSurfacePoint(lerp(zSillAtPhi(pEdge + dp), zBrowAtPhi(pEdge + dp), u), pEdge + dp, 0.003),
          ];
        });
        gasket.loft(pRings, paint('frameDark'), beltCentres, { open: true });
      }
    }
    for (const side of [-1, 1]) {
      const pBase = noseSurfacePoint(0.41, side * rad(4.2), 0.014);
      const pPivot = noseSurfacePoint(0.47, side * rad(4.8), 0.016);
      const pTop = noseSurfacePoint(0.86, side * rad(5.2), 0.012);
      gasket.tube([pBase, pPivot, pTop], [0.008, 0.006, 0.004], paint('frameDark'), 8);
    }

    // Exact vertex-welded circumferential angle sequence at X_JOIN matching the nose boundary 1-for-1 (0.000 mm seam gap!)
    const rightBoundaryZs = [
      ...lowRings.map((r) => r[NPHI][2]),
      ...beltRings.slice(1).map((r) => r[NPHI][2]),
      ...upRings.slice(1).map((r) => r[NPHI][2]),
    ];
    const thRight = rightBoundaryZs.map((z) => Math.asin(Math.max(-1, Math.min(1, z / R))));
    const thsJoin = [...thRight];
    for (let m = thRight.length - 2; m >= 1; m--) thsJoin.push(Math.PI - thRight[m]);

    // Main cabin cylinder & continuous straight-spine tailcone (open at FUS_TAIL_X + 0.24 where dark APU nozzle cone takes over)
    const xApuSplit = FUS_TAIL_X + 0.24;
    const aftXs = [X_JOIN];
    for (let x = X_JOIN - 0.35; x > TAIL_START; x -= 0.45) aftXs.push(x);
    for (let x = TAIL_START; x > xApuSplit + 0.08; x -= 0.20) aftXs.push(x);
    aftXs.push(xApuSplit);
    fus.loft(aftXs.map((x) => thsJoin.map((th) => fusPoint(x, th))), paint('white'), aftXs.map((x) => [x, 0, fusSection(x)[1]]), { capEnd: false });

    // Matte-black APU tailcone shroud + true 3D recessed pitch-black APU exhaust bore + curved fin-base cooling vent slots!
    {
      const apuXs = [xApuSplit, FUS_TAIL_X + 0.11, FUS_TAIL_X];
      fusDark.loft(apuXs.map((x) => thsJoin.map((th) => fusPoint(x, th))), paint('radomeBlack'), apuXs.map((x) => [x, 0, fusSection(x)[1]]), { capEnd: false });
      const tipOuter = thsJoin.map((th) => fusPoint(FUS_TAIL_X, th));
      const czTip = fusSection(FUS_TAIL_X)[1];
      const tipRim = thsJoin.map((th) => {
        const p = fusPoint(FUS_TAIL_X, th);
        return [FUS_TAIL_X, p[1] * 0.74, czTip + (p[2] - czTip) * 0.74];
      });
      const tipInner = thsJoin.map((th) => {
        const p = fusPoint(FUS_TAIL_X, th);
        return [FUS_TAIL_X + 0.24, p[1] * 0.62, czTip + (p[2] - czTip) * 0.62 - 0.01];
      });
      addRecessedCavity(fusDark, fusDark, tipOuter, tipRim, tipInner, [FUS_TAIL_X - 1.2, 0, czTip], paint('exhaustDark'), paint('exhaustDark'), paint('radomeBlack'));

      // Lower tailcone black heat/anti-scrape shield (TurboSquid slides 9, 12, 15 & studio profile)
      const pUnder = fusPatch(fusDark, -9.18, xApuSplit + 0.02, rad(-138), rad(-42), 0.0065, 10, 18);
      fusDark.loft(pUnder.rings, paint('radomeBlack'), pUnder.centres, { open: true });

      // Curved vertical dark cooling vent slots on both upper sides of aft tailcone below fin trailing root (slides 12 & 15)
      for (const side of [-1, 1]) {
        const slotU = [0, 0.25, 0.5, 0.75, 1.0];
        const sRings = slotU.map((u) => {
          const thMid = side > 0 ? lerp(rad(-18), rad(34), u) : Math.PI - lerp(rad(-18), rad(34), u);
          const xCurve = -9.96 + 0.08 * Math.sin(Math.PI * u);
          return [fusPoint(xCurve + 0.024, thMid, 0.0065), fusPoint(xCurve - 0.024, thMid, 0.0065)];
        });
        fusDark.loft(sRings, paint('exhaustDark'), slotU.map((u) => [-9.94, 0, fusSection(-9.94)[1] + 0.02 * u]), { open: true });
      }
    }

    g.node('FUSELAGE', fus, M.paintGloss);
    g.node('FUSELAGE_DARK', fusDark, M.rubber);
    g.node('WINDSHIELD_GLASS', glass, M.glass);
    g.node('WINDSHIELD_GASKET', gasket, M.rubber);
  }

  // ---- 2. SCULPTED WING-ROOT BELLY FAIRING + DUAL 3D RECESSED RECTANGULAR A/C PACK VENTS ("FUROS" — SLIDES 9 & 10!) ----
  {
    const belly = new Mesh(), bellyDark = new Mesh();
    // Exact stations aligning with the two rectangular air-conditioning / heat-exchanger vents flanking the belly beacon
    const vx0 = -0.58, vx1 = -0.18;
    const bx = [2.85, 2.35, 1.75, 1.15, 0.92, 0.35, vx1 + 0.06, vx1, -0.38, vx0, vx0 - 0.06, -1.10, -1.68, -2.25, -2.85, -3.40, -3.85];
    const vyIn = 0.36, vyOut = 0.66;
    // Structured cross-section parameter s in [-1..1] across bottom & side fillets so the two rectangular vent patches match grid cells!
    const yFracs = [-1.0, -0.92, -0.78, -vyOut / 1.16, -0.45, -vyIn / 1.16, -0.16, 0, 0.16, vyIn / 1.16, 0.45, vyOut / 1.16, 0.78, 0.92, 1.0];

    const bellyProfile = (x) => {
      let env;
      if (x > 0.92) {
        const u = (2.85 - x) / (2.85 - 0.92);
        env = Math.pow(Math.sin((u * Math.PI) / 2), 1.15);
      } else if (x >= -1.68) {
        env = 1.0;
      } else {
        const u = (x - (-3.85)) / (-1.68 - (-3.85));
        env = Math.pow(Math.sin((u * Math.PI) / 2), 1.08);
      }
      const hw = 0.18 + 0.98 * env;
      const zBot = -R + 0.02 - 0.09 * env; // -1.21 m flat wing-box underside
      const zTop = -0.48 - 0.34 * (1 - env);
      return { env, hw, zBot, zTop };
    };

    const bRings = bx.map((x) => {
      const { env, hw, zBot, zTop } = bellyProfile(x);
      const bottomRow = yFracs.map((f) => {
        const y = f * hw;
        const af = Math.abs(f);
        // Flat center wing-box bottom across |f| <= 0.68 when env ~= 1, rounding smoothly up the Karman side fillets!
        const rise = env > 0.95
          ? (af <= 0.66 ? 0.0 : Math.pow((af - 0.66) / 0.34, 1.85) * (zTop - zBot))
          : Math.pow(af, 1.75) * (zTop - zBot);
        return [x, y, zBot + rise];
      });
      // Close top arch inside the fuselage/wing so the belly fairing is a clean closed volume
      const topArch = [0.75, 0.25, -0.25, -0.75].map((f) => [x, f * hw * 0.72, zTop + 0.06]);
      return [...bottomRow, ...topArch];
    });

    const isBellyVentQuad = (i, k) => {
      if (k >= yFracs.length - 1) return false;
      const xm = (bx[i] + bx[i + 1]) / 2;
      if (xm < vx0 || xm > vx1) return false;
      const ym = ((yFracs[k] + yFracs[k + 1]) / 2) * 1.16;
      return (Math.abs(ym) > vyIn + 0.01 && Math.abs(ym) < vyOut - 0.01);
    };

    belly.loft(bRings, paint('bellyGrey'), bx.map((x) => [x, 0, -0.74]), {
      capStart: true,
      capEnd: true,
      skip: isBellyVentQuad,
    });

    // True 3D recessed rectangular air-conditioning / outflow pack vents (port & starboard, flanking red belly beacon!)
    for (const side of [-1, 1]) {
      const yA = side < 0 ? -vyOut : vyIn;
      const yB = side < 0 ? -vyIn : vyOut;
      const zB = -R + 0.02 - 0.09; // -1.21 m
      const rim = [
        [vx1, yA, zB], [vx1, yB, zB], [vx0, yB, zB], [vx0, yA, zB],
      ];
      const inner = [
        [vx1 - 0.035, yA + 0.022, zB + 0.085],
        [vx1 - 0.035, yB - 0.022, zB + 0.085],
        [vx0 + 0.025, yB - 0.022, zB + 0.085],
        [vx0 + 0.025, yA + 0.022, zB + 0.085],
      ];
      addRecessedCavity(belly, bellyDark, null, rim, inner, [-0.38, side * 0.50, zB - 1.0], paint('bellyGrey'), paint('exhaustDark'));
    }

    g.node('BELLY_FAIRING', belly, M.paintGloss);
    g.node('BELLY_VENTS_DARK', bellyDark, M.rubber);
  }

  // ---- 3. LIVERY, RADOME SEAM & AUTHENTIC ROUNDED-CORNER DOORS ----
  const deco = new Mesh();
  {
    const p = fusPatch(deco, D.NOSE_X - 0.46, FUS_TAIL_X + 0.28, rad(-172), rad(-8), 0.0045, 96, 64);
    deco.loft(p.rings, paint('bellyGrey'), p.centres, {
      open: true,
      // Keep the recessed nose-gear wheel well 100% open through the grey belly paint layer!
      skip: (i, k) => {
        const pts = [p.rings[i][k], p.rings[i][k + 1], p.rings[i + 1][k], p.rings[i + 1][k + 1]];
        return pts.some((q) => q[0] > nwX0 - 0.02 && q[0] < nwX1 + 0.02 && Math.abs(q[1]) < nwY + 0.02 && q[2] < -0.65);
      },
    });
  }
  for (const [lo, hi, col] of [
    [rad(-3.2), rad(2.4), 'paintBlue'],
    [rad(-4.9), rad(-3.7), 'paintGold'],
    [rad(-7.6), rad(-5.6), 'paintLightBlue'],
  ]) {
    for (const side of [0, 1]) {
      const [a, b] = side ? [Math.PI - hi, Math.PI - lo] : [lo, hi];
      const p = fusPatch(deco, D.NOSE_X - 0.50, FUS_TAIL_X + 0.55, a, b, 0.0075, 96, 4);
      deco.loft(p.rings, paint(col), p.centres, { open: true });
    }
  }
  // Subtle radome bulkhead seam ring near nose cone (x = D.NOSE_X - 0.72, visible on real aircraft & TurboSquid slides 4, 13)
  {
    const pRad = fusPatch(deco, D.NOSE_X - 0.712, D.NOSE_X - 0.726, -Math.PI, Math.PI, 0.0085, 1, 48);
    deco.loft(pRad.rings, paint('doorSeam'), pRad.centres, { open: true });
  }
  // Authentic rounded-corner EMB-120 door seams (off = 0.0095 so outlines stay crisp and unbroken across the cheatline!):
  // - Left forward tall Airstair Passenger Door (x = 4.18, between cockpit and 1st left cabin window)
  addFusDoorSeam(deco, 4.18, Math.PI - rad(11), 0.42, rad(31), 0.016, rad(0.85), 0.0095, paint('doorSeam'), 0.22, 5);
  // - Left large Aft Baggage Door (x = -4.95, behind last cabin window)
  addFusDoorSeam(deco, -4.95, Math.PI - rad(10), 0.56, rad(24), 0.016, rad(0.85), 0.0095, paint('doorSeam'), 0.20, 5);
  // - Overwing emergency exit window hatches centered on row i = 5 (x = 0.835, Left & Right, Cutaway #84/#86 & Photo #3 EC-HHN!)
  //   plus Starboard rear emergency/service door outline at row i = 7 (x = -0.735, TurboSquid side render)
  addFusDoorSeam(deco, 0.835, rad(13.8), 0.26, rad(19.5), 0.014, rad(0.75), 0.0095, paint('doorSeam'), 0.24, 4);
  addFusDoorSeam(deco, 0.835, Math.PI - rad(13.8), 0.26, rad(19.5), 0.014, rad(0.75), 0.0095, paint('doorSeam'), 0.24, 4);
  addFusDoorSeam(deco, -0.735, rad(13.8), 0.27, rad(20.5), 0.014, rad(0.75), 0.0095, paint('doorSeam'), 0.24, 4);
  g.node('FUSELAGE_PAINT', deco, M.paintGloss);

  // ---- 4. FAITHFUL CABIN WINDOWS (flush dark-smoked rounded-squares, asymmetric Left 9 + door vs Right 11 windows!) ----
  const winSeal = new Mesh(), winGlass = new Mesh();
  const WIN_PITCH = 0.785;
  for (let i = 0; i < 11; i++) {
    const x = 4.76 - i * WIN_PITCH;
    addFusRoundedRect(winSeal, x, rad(14.8), 0.142, rad(8.4), 0.0055, paint('doorSeam'), 0.42, 5);
    addFusRoundedRect(winGlass, x, rad(14.8), 0.128, rad(7.6), 0.0082, paint('cabinGlass'), 0.42, 5);
  }
  for (let i = 2; i < 11; i++) {
    const x = 4.76 - i * WIN_PITCH;
    addFusRoundedRect(winSeal, x, Math.PI - rad(14.8), 0.142, rad(8.4), 0.0055, paint('doorSeam'), 0.42, 5);
    addFusRoundedRect(winGlass, x, Math.PI - rad(14.8), 0.128, rad(7.6), 0.0082, paint('cabinGlass'), 0.42, 5);
  }
  addFusRoundedRect(winSeal, 4.18, Math.PI - rad(16.5), 0.088, rad(5.8), 0.0055, paint('doorSeam'), 0.42, 4);
  addFusRoundedRect(winGlass, 4.18, Math.PI - rad(16.5), 0.074, rad(4.9), 0.0082, paint('cabinGlass'), 0.42, 4);
  g.node('CABIN_WINDOW_SEALS', winSeal, M.paintGloss);
  g.node('CABIN_WINDOWS', winGlass, M.cabinGlass);

  // ---- 5. WINGS, UPPER STALL FENCE, SPLIT FLAPS, CANOE FAIRINGS, FULL-CHORD PW118 NACELLES WITH ALL 5 "FUROS", PROPS, MAIN GEAR ----
  const W = D.WING;
  const HINGE = 0.72;
  // Tight 0.60 m nacelle aft slot between inboard and outboard flaps (no exposed flat white wing plank beside the exhaust!)
  const NAC_IN = D.NACELLE_Y - 0.30, NAC_OUT = D.NACELLE_Y + 0.30;
  const FLAP_IN = [D.FUS_RADIUS * 0.96, NAC_IN], FLAP_OUT = [NAC_OUT, 6.28], AIL = [6.30, 9.55];

  const wingPlace = (side) => (y) => {
    const c = D.chordAt(y), le = D.wingLE(y), z0 = D.wingZ(y);
    const tw = rad(W.incidenceDeg + W.twistDeg * (y / W.semi));
    return (f, dz) => [le - f * c * Math.cos(tw), side * y, z0 + (0.5 - f) * c * Math.sin(tw) + dz];
  };
  const wingThick = (y) => lerp(W.rootThick, W.tipThick, y / W.semi);
  const surfaceLoft = (mesh, side, ys, f0, f1, uv) => {
    const rings = ys.map((y) => sectionRing(f0, f1, wingThick(y), 0.02, D.chordAt(y), wingPlace(side)(y), 18));
    const centres = ys.map((y) => wingPlace(side)(y)((f0 + f1) / 2, 0));
    mesh.loft(rings, uv, centres, { capStart: true, capEnd: true });
  };

  for (const [side, tag] of [[-1, 'L'], [1, 'R']]) {
    const wing = new Mesh();
    const ys = [0, 0.7, 1.2, 2.0, NAC_IN, D.NACELLE_Y, NAC_OUT, 4.6, 5.5, 6.28, 7.4, 8.5, AIL[1], W.semi - 0.14];
    surfaceLoft(wing, side, ys, 0.10, HINGE, paint('white'));
    surfaceLoft(wing, side, [0, FLAP_IN[0]], HINGE, 1.0, paint('white'));
    surfaceLoft(wing, side, [AIL[1], W.semi - 0.14], HINGE, 1.0, paint('white'));

    // Sculpted aerodynamic rounded wingtip
    {
      const tipYs = [W.semi - 0.14, W.semi - 0.08, W.semi - 0.03, W.semi + 0.01];
      const tipScales = [1.0, 0.88, 0.60, 0.18];
      const tRings = tipYs.map((y, idx) => {
        const sc = tipScales[idx];
        return sectionRing(0.02, 0.98, wingThick(y) * sc, 0.02 * sc, D.chordAt(y), wingPlace(side)(y), 14);
      });
      wing.loft(tRings, paint('white'), tipYs.map((y) => wingPlace(side)(y)(0.45, 0)), { capEnd: true });
    }

    // Signature EMB-120 upper-wing boundary-layer stall fence / vortilon at y = 6.29 m (Passaredo SLE Photo #8 & TurboSquid wireframe!)
    {
      const fy = 6.29, wp = wingPlace(side)(fy), c = D.chordAt(fy), thk = wingThick(fy);
      const fSt = [-0.018, 0.02, 0.10, 0.22, 0.36, 0.46];
      const hSt = [0.018, 0.068, 0.088, 0.082, 0.052, 0.006];
      const fenceRings = fSt.map((f, idx) => {
        const zSurf = airfoil(Math.max(0, f), thk, 0.02)[0] * c - 0.012;
        const h = hSt[idx], hw = 0.0075;
        const pBotL = wp(f, zSurf), pTopL = wp(f, zSurf + h);
        return [
          [pBotL[0], pBotL[1] - hw, pBotL[2]],
          [pBotL[0], pBotL[1] + hw, pBotL[2]],
          [pTopL[0], pTopL[1] + hw * 0.55, pTopL[2]],
          [pTopL[0], pTopL[1] - hw * 0.55, pTopL[2]],
        ];
      });
      wing.loft(fenceRings, paint('white'), fSt.map((f, idx) => wp(f, airfoil(Math.max(0, f), thk, 0.02)[0] * c + hSt[idx] * 0.4)), { capStart: true, capEnd: true });
    }

    // Flap track fairings (3 streamlined canoe fairings under each wing)
    for (const fy of [1.95, 4.65, 5.75]) {
      const c = D.chordAt(fy), le = D.wingLE(fy), wz = D.wingZ(fy);
      const xStart = le - c * 0.44, xEnd = le - c * 1.10;
      const canoeXs = [0, 0.12, 0.30, 0.55, 0.78, 0.94, 1.0];
      const cRings = canoeXs.map((u) => {
        const x = lerp(xStart, xEnd, u);
        const r = 0.054 * Math.sin(Math.PI * Math.pow(u, 0.72));
        const zc = wz - 0.070 - 0.018 * Math.sin(Math.PI * u);
        return Array.from({ length: 14 }, (_, k) => {
          const a = (2 * Math.PI * k) / 14;
          return [x, side * fy + r * 0.70 * Math.cos(a), zc + r * Math.sin(a)];
        });
      });
      wing.loft(cRings, paint('bellyGrey'), canoeXs.map((u) => [lerp(xStart, xEnd, u), side * fy, wz - 0.08]), { capStart: true, capEnd: true });
    }
    g.node(`WING_${tag}`, wing, M.paintGloss);

    // Leading-edge pneumatic de-icing boots
    const boot = new Mesh();
    for (const segYs of [[1.18, 2.0, NAC_IN], [NAC_OUT, 4.6, 5.5, 6.26], [6.32, 7.4, 8.5, AIL[1], W.semi - 0.15]]) {
      const bRings = segYs.map((y) => sectionRing(0, 0.115, wingThick(y) * 1.03, 0.02, D.chordAt(y), wingPlace(side)(y), 14));
      boot.loft(bRings, paint('boot'), segYs.map((y) => wingPlace(side)(y)(0.05, 0)), { capStart: true, capEnd: true });
    }
    g.node(`WING_BOOT_${tag}`, boot, M.rubber);

    // Wingtip nav light lens + rear white strobe + static wicks
    const tip = new Mesh(), wicks = new Mesh();
    const tp = wingPlace(side)(W.semi - 0.02);
    tip.ellipsoid(add(tp(0.18, 0.0), [0, side * 0.032, 0]), 0.085, 0.032, 0.025, paint(side < 0 ? 'navRed' : 'navGreen'), 12, 8);
    tip.ellipsoid(add(tp(0.50, 0.0), [0, side * 0.022, 0]), 0.050, 0.020, 0.016, paint('strobeWhite'), 10, 8);
    for (const f of [0.72, 0.85, 0.96]) {
      const p0 = wingPlace(side)(W.semi - 0.12 - (1 - f) * 0.4)(1.0, 0);
      wicks.cylinder(p0, add(p0, [-0.20, 0, 0]), 0.004, paint('frameDark'), 6);
    }
    g.node(`NAV_LIGHT_${tag}`, tip, M.paintGloss);
    g.node(`WING_WICKS_${tag}`, wicks, M.rubber);

    // Hinged split Flaps & Ailerons
    const hinged = (name, segments, maxDown, maxUp, uv, sign = side) => {
      const yFirst = segments[0][0], yLast = segments[segments.length - 1][1];
      const p0 = wingPlace(side)(yFirst)(HINGE, 0), p1 = wingPlace(side)(yLast)(HINGE, 0);
      const mesh = new Mesh();
      for (const [ya, yb] of segments) {
        const yy = [ya, (ya + yb) / 2, yb];
        const rings = yy.map((y) => sectionRing(HINGE, 1.0, wingThick(y), 0.02, D.chordAt(y), wingPlace(side)(y), 12));
        mesh.loft(rings, uv, yy.map((y) => wingPlace(side)(y)(0.86, 0)), { capStart: true, capEnd: true });
      }
      const pivot = g.node(name, null, null, p0);
      g.node(`${name}_SURFACE`, mesh, M.paintGloss, p0, pivot, p0);
      const axis = norm(sub(p1, p0));
      const keys = [0, 25, 50, 75, 100], range = (k) => lerp(-maxUp, maxDown, k / 100);
      g.animate(name, pivot, 'rotation', keys, keys.map((k) => quatAxis(axis, sign * range(k))));
      return { pivot, p0, p1 };
    };
    hinged(`FLAP_${tag}_IN`, [FLAP_IN], 45, 0, paint('white')); hinged(`FLAP_${tag}_OUT`, [FLAP_OUT], 45, 0, paint('white'));
    hinged(`AILERON_${tag}`, [AIL], 20, 20, paint('white'), -1);   // + = roll right: left one down, right one up (the sim's sign)

    // ---- 6. FULL-CHORD PW118 ENGINE NACELLE + ALL 5 TRUE 3D RECESSED "FUROS" (CHIN, TRI-SCOOP, RECT-OUTLET, GEAR BAY, EXHAUST!) ----
    const NAC_Z = -0.15;
    const ny = side * D.NACELLE_Y;
    const nac = new Mesh(), nacDark = new Mesh(), nacMetal = new Mesh();

    const xFront = D.PROP.x - 0.06;                            // 2.49 m (spinner backplate)
    const xWingTE = D.wingLE(D.NACELLE_Y) - D.chordAt(D.NACELLE_Y); // -1.591 m (TRUE wing trailing edge at nacelle y = 3.29 m!)
    const xCollar = -0.92;                                     // start of brushed-titanium aft exhaust housing over wing
    const xExhEnd = xWingTE - 0.21;                            // -1.80 m (~21 cm aft overhang between inboard & outboard flaps!)

    const N_NAC = 48; // k = 12 is top (+Z), k = 36 is bottom belly centerline (-Z)
    const nacProfile = (x) => {
      // 1) Upper contour zTop: rises smoothly from spinner top (+0.055) to +0.105, then arches down across wing to -0.17 at xExhEnd
      let zTop;
      if (x >= 1.65) {
        const u = (xFront - x) / (xFront - 1.65);
        zTop = lerp(NAC_Z + 0.205, 0.105, Math.pow(Math.sin((u * Math.PI) / 2), 0.68));
      } else {
        const u = (1.65 - x) / (1.65 - xExhEnd);
        zTop = lerp(0.105, -0.175, Math.pow(u, 1.48));
      }

      // 2) Lower contour zBot: circular spinner collar (2.49..2.43) -> crisp chin intake step (-0.67 at 2.38) ->
      //    muscular turboprop jaw (-0.86 at 1.40 -> -0.94 ahead of gear at -0.20..-0.82) ->
      //    wedges smoothly up behind main gear to wing lower surface (-0.445) at xWingTE and flat under overhanging exhaust box!
      let zBot;
      if (x >= 2.43) {
        zBot = NAC_Z - 0.205;
      } else if (x >= 2.37) {
        const u = (2.43 - x) / (2.43 - 2.37);
        zBot = lerp(NAC_Z - 0.205, -0.67, smoothstep(0, 1, u));
      } else if (x >= -0.20) {
        const u = (2.37 - x) / (2.37 - (-0.20));
        zBot = lerp(-0.67, -0.94, Math.pow(u, 0.68));
      } else if (x >= -0.82) {
        zBot = -0.94;
      } else if (x >= xWingTE) {
        const u = (-0.82 - x) / (-0.82 - xWingTE);
        zBot = lerp(-0.94, -0.445, smoothstep(0, 1, u));
      } else {
        zBot = -0.445;
      }

      // 3) Half-width hw: 0.205 at spinner -> 0.28 at chin -> 0.37 muscular cowling -> 0.295..0.245 filling the [NAC_IN, NAC_OUT] flap gap!
      let hw;
      if (x >= 2.37) {
        const u = (xFront - x) / (xFront - 2.37);
        hw = lerp(0.205, 0.275, smoothstep(0, 1, u));
      } else if (x >= 1.45) {
        const u = (2.37 - x) / (2.37 - 1.45);
        hw = lerp(0.275, 0.37, Math.pow(Math.sin((u * Math.PI) / 2), 0.72));
      } else if (x >= -0.35) {
        hw = 0.37;
      } else {
        const u = (-0.35 - x) / (-0.35 - xExhEnd);
        hw = lerp(0.37, 0.245, Math.pow(u, 0.92));
      }

      // Squared-bottom / arched-top box exponent toward the aft exhaust housing (TurboSquid slides 7, 8, 9, 12 & Passaredo SLE!)
      const aftBox = smoothstep(-0.55, -1.35, x);
      const exp = lerp(0.84, 0.56, aftBox);
      const expFront = lerp(1.0, exp, smoothstep(xFront, 2.25, x));
      const waistAmt = 0.14 * smoothstep(2.42, 2.28, x) * (1 - smoothstep(1.55, 0.75, x));
      return { zTop, zBot, hw, exp: expFront, waistAmt, aftBox };
    };

    const mkPw118Ring = (x) => {
      const { zTop, zBot, hw, exp, waistAmt, aftBox } = nacProfile(x);
      const cz = (zTop + zBot) / 2, hh = (zTop - zBot) / 2;
      return Array.from({ length: N_NAC }, (_, k) => {
        const a = (2 * Math.PI * k) / N_NAC;
        const ca = Math.cos(a), sa = Math.sin(a);
        const expZ = sa < 0 ? lerp(exp, 0.42, aftBox) : lerp(exp, 0.78, aftBox);
        const zLocal = cz + hh * Math.sign(sa) * Math.pow(Math.abs(sa), expZ);
        const zWaistDist = (zLocal - (-0.36)) / 0.15;
        const waist = 1 - waistAmt * Math.exp(-zWaistDist * zWaistDist);
        const lowerNarrow = sa < -0.2 ? lerp(0.90, 0.98, aftBox) : 1.0;
        const yOff = hw * waist * lowerNarrow * Math.sign(ca) * Math.pow(Math.abs(ca), exp);
        return [x, ny + yOff, zLocal];
      });
    };

    // Exact point on lower nacelle belly at (x, dy) lifted downward by `off`
    const nacBellyPt = (x, dy, off = 0) => {
      const { zTop, zBot, hw, exp, aftBox } = nacProfile(x);
      const cz = (zTop + zBot) / 2, hh = (zTop - zBot) / 2;
      const effHw = Math.max(hw * lerp(0.90, 0.98, aftBox), 0.05);
      const u = Math.min(0.98, Math.abs(dy) / effHw);
      const ca = Math.pow(u, 1 / exp);
      const sa = -Math.sqrt(Math.max(0, 1 - ca * ca));
      const expZ = lerp(exp, 0.42, aftBox);
      const zLocal = cz - hh * Math.pow(Math.abs(sa), expZ) - off;
      return [x, ny + dy, zLocal];
    };

    // Exact stations aligned with all 4 front/underside cutouts so skipped grid patches match cleanly:
    // - Chin step: 2.43..2.37
    // - Forward triangular particle-separator / oil-cooler scoop: 1.96..1.48
    // - Mid rectangular heat-exchanger outlet: 1.28..0.92
    // - Main-gear strut & drag-brace recessed bay: [D.GEAR.mainX - 0.15 .. D.GEAR.mainX + 0.55] = [-0.90 .. -0.20]
    const gx0 = D.GEAR.mainX - 0.15, gx1 = D.GEAR.mainX + 0.55;
    const bodyXs = [
      xFront, 2.46, 2.43, 2.40, 2.37, 2.24, 2.10,
      1.96, 1.80, 1.64, 1.48,
      1.38, 1.28, 1.10, 0.92,
      0.72, 0.46, 0.18, -0.04,
      gx1, -0.38, -0.56, -0.75, gx0,
      xCollar,
    ];

    const isBottomSector = (k, halfSteps) => Math.abs(k - 36) <= halfSteps || Math.abs(k + 0.5 - 36) <= halfSteps;
    nac.loft(bodyXs.map(mkPw118Ring), paint('white'), bodyXs.map((x) => [x, ny, -0.32]), {
      capStart: true,
      skip: (i, k) => {
        const xm = (bodyXs[i] + bodyXs[i + 1]) / 2;
        // 1) Front chin intake step (x in 2.37..2.43, lower face around k = 36)
        if (xm > 2.37 && xm < 2.43 && isBottomSector(k, 4.5)) return true;
        // 2) Forward triangular underside scoop (x in 1.48..1.96)
        if (xm > 1.48 && xm < 1.96 && isBottomSector(k, 3.0)) return true;
        // 3) Mid rectangular underside outlet (x in 0.92..1.28)
        if (xm > 0.92 && xm < 1.28 && isBottomSector(k, 3.5)) return true;
        // 4) Main-gear strut & forward drag-brace recessed bay (x in gx0..gx1)
        if (xm > gx0 && xm < gx1 && isBottomSector(k, 3.0)) return true;
        return false;
      },
    });

    // FURO 1: Front Chin Oval Air-Intake Bore (recessed 25 cm deep INSIDE the stepped chin — ZERO protruding dark blob!)
    {
      const N_CH = 24, zMid = -0.505;
      const outer = [], rim = [], inner = [];
      for (let k = 0; k < N_CH; k++) {
        const a = (2 * Math.PI * k) / N_CH;
        const ca = Math.cos(a), sa = Math.sin(a);
        const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.78);
        const sz = Math.sign(sa) * Math.pow(Math.abs(sa), 0.78);
        const xCol = sa > 0 ? lerp(2.40, 2.43, sa) : 2.385;
        outer.push([xCol, ny + 0.195 * sx, zMid + 0.145 * sz]);
        rim.push([2.402, ny + 0.132 * sx, zMid + 0.088 * sz]);
        inner.push([2.15, ny + 0.104 * sx, zMid + 0.068 * sz]);
      }
      addRecessedCavity(nac, nacDark, outer, rim, inner, [2.95, ny, zMid], paint('wellDark'), paint('exhaustDark'), paint('white'));
    }

    // Helper for underside nacelle holes (bridges skipped k-sector cleanly onto exact `nacBellyPt` contour + recessed 3D cavity)
    const addNacelleBellyHole = (xF, xB, hwFront, hwBack, depth, wallCol, floorCol, nSide = 6) => {
      const mkBellyLoop = (x0, x1, w0, w1, off) => {
        const pts = [];
        for (let j = 0; j <= 4; j++) pts.push(nacBellyPt(x0, lerp(-w0, w0, j / 4), off));
        for (let j = 1; j < nSide; j++) { const u = j / nSide; pts.push(nacBellyPt(lerp(x0, x1, u), lerp(w0, w1, u), off)); }
        for (let j = 0; j <= 4; j++) pts.push(nacBellyPt(x1, lerp(w1, -w1, j / 4), off));
        for (let j = 1; j < nSide; j++) { const u = 1 - j / nSide; pts.push(nacBellyPt(lerp(x0, x1, u), -lerp(w0, w1, u), off)); }
        return pts;
      };
      const outer = mkBellyLoop(xF + 0.03, xB - 0.03, Math.max(hwFront, 0.18) + 0.05, hwBack + 0.05, 0.002);
      const rim = mkBellyLoop(xF, xB, hwFront, hwBack, 0.002);
      const inner = rim.map((p) => [p[0] + (p[0] > (xF + xB) / 2 ? -0.025 : 0.02), ny + (p[1] - ny) * 0.84, p[2] + depth]);
      addRecessedCavity(nac, nacDark, outer, rim, inner, [(xF + xB) / 2, ny, -1.65], wallCol, floorCol, paint('white'));
    };

    // FURO 2: Forward Underside Triangular Particle-Separator / Oil-Cooler Scoop (TurboSquid slides 9 & 10!)
    addNacelleBellyHole(1.95, 1.49, 0.032, 0.148, 0.085, paint('white'), paint('exhaustDark'), 6);
    // FURO 3: Mid Underside Rectangular Heat-Exchanger Outlet right behind triangular scoop (TurboSquid slides 9 & 10!)
    addNacelleBellyHole(1.27, 0.93, 0.146, 0.146, 0.085, paint('white'), paint('exhaustDark'), 5);
    // FURO 4: Main-Gear Recessed Strut & Drag-Brace Bay (TurboSquid slides 9 & 10 + Passaredo Photo #9!)
    addNacelleBellyHole(gx1 - 0.01, gx0 + 0.01, 0.112, 0.112, 0.165, paint('wellDark'), paint('wellDark'), 6);

    // Compact contoured upper-strut wheel door cheeks following the curved nacelle underside (no blocky flat-bottom boxes!)
    for (const ds of [-1, 1]) {
      const dxA = D.GEAR.mainX + 0.22, dxB = D.GEAR.mainX - 0.14;
      const pTopA = nacBellyPt(dxA, ds * 0.122, -0.01), pTopB = nacBellyPt(dxB, ds * 0.122, -0.01);
      const hDoor = 0.095, thkD = 0.007;
      const rA = [
        [dxA, pTopA[1] - thkD, pTopA[2]], [dxA, pTopA[1] + thkD, pTopA[2]],
        [dxA, pTopA[1] + thkD, pTopA[2] - hDoor], [dxA, pTopA[1] - thkD, pTopA[2] - hDoor],
      ];
      const rB = [
        [dxB, pTopB[1] - thkD, pTopB[2]], [dxB, pTopB[1] + thkD, pTopB[2]],
        [dxB, pTopB[1] + thkD, pTopB[2] - hDoor * 0.82], [dxB, pTopB[1] - thkD, pTopB[2] - hDoor * 0.82],
      ];
      nac.loft([rA, rB], paint('white'), [[dxA, pTopA[1], pTopA[2] - 0.04], [dxB, pTopB[1], pTopB[2] - 0.04]], { capStart: true, capEnd: true });
    }

    // FURO 5: Overhanging Aft Exhaust Housing (Brushed Titanium on UPPER shroud above wing, WHITE on LOWER belly under wing,
    //         exact match to TurboSquid slides 8, 9, 12 & Passaredo Photos #8/#9!) + Deep Beveled Pitch-Black Turbine Exhaust Bore!
    {
      const collarXs = [xCollar, -1.15, -1.38, xWingTE, -1.70, xExhEnd];
      const collarRings = collarXs.map((x, idx) => {
        const ring = mkPw118Ring(x);
        if (idx === collarXs.length - 1) {
          return ring.map((p, k) => {
            const sa = Math.sin((2 * Math.PI * k) / N_NAC);
            return [p[0] + (sa > 0 ? 0.075 * sa : 0), p[1], p[2]];
          });
        }
        return ring;
      });
      const isUpperMetal = (k) => {
        const sa = Math.sin((2 * Math.PI * (k + 0.5)) / N_NAC);
        return sa >= -0.22; // above wing surface -> brushed titanium; below wing surface -> clean white nacelle belly!
      };
      nacMetal.loft(collarRings, paint('exhaustMetal'), collarXs.map((x) => [x, ny, -0.30]), {
        capEnd: false,
        skip: (_i, k) => !isUpperMetal(k),
      });
      nac.loft(collarRings, paint('white'), collarXs.map((x) => [x, ny, -0.30]), {
        capEnd: false,
        skip: (_i, k) => isUpperMetal(k),
      });

      const endOuter = collarRings[collarRings.length - 1];
      const czEnd = -0.31;
      const endRim = endOuter.map((p) => [p[0] + 0.015, ny + (p[1] - ny) * 0.84, czEnd + (p[2] - czEnd) * 0.82]);
      const endInner = endOuter.map((p) => [xExhEnd + 0.36, ny + (p[1] - ny) * 0.72, czEnd + (p[2] - czEnd) * 0.70]);
      addRecessedCavity(nacMetal, nacDark, endOuter, endRim, endInner, [xExhEnd - 1.2, ny, czEnd], paint('exhaustDark'), paint('exhaustDark'), paint('exhaustMetal'));

      // Flat matte-black lower "flapette" exhaust lip extending 8 cm past the lower shroud edge
      const f0 = [
        [xExhEnd + 0.12, ny - 0.195, -0.448], [xExhEnd + 0.12, ny + 0.195, -0.448],
        [xExhEnd + 0.12, ny + 0.185, -0.432], [xExhEnd + 0.12, ny - 0.185, -0.432],
      ];
      const f1 = [
        [xExhEnd - 0.08, ny - 0.165, -0.452], [xExhEnd - 0.08, ny + 0.165, -0.452],
        [xExhEnd - 0.08, ny + 0.155, -0.438], [xExhEnd - 0.08, ny - 0.155, -0.438],
      ];
      nacDark.loft([f0, f1], paint('radomeBlack'), [[xExhEnd + 0.12, ny, -0.44], [xExhEnd - 0.08, ny, -0.445]], { capStart: true, capEnd: true });
    }

    g.node(`NACELLE_${tag}`, nac, M.paintGloss);
    g.node(`NACELLE_DARK_${tag}`, nacDark, M.rubber);
    g.node(`NACELLE_METAL_${tag}`, nacMetal, M.metal);

    // ---- 7. HAMILTON STANDARD 14RF-9 PROPELLER (aligned to NAC_Z = -0.15 m!) ----
    const hubC = [D.PROP.x, ny, NAC_Z];
    const hub = g.node(`PROP_${tag}`, null, null, hubC);
    const spin = new Mesh();
    const spinSt = [
      [0.50, 0.004], [0.46, 0.042], [0.38, 0.092], [0.28, 0.140],
      [0.18, 0.176], [0.08, 0.198], [0.0, 0.205], [-0.07, 0.205],
    ];
    const sRings = spinSt.map(([dx, r]) => Array.from({ length: 32 }, (_, k) => {
      const a = (2 * Math.PI * k) / 32;
      return [hubC[0] + dx, ny + r * Math.cos(a), hubC[2] + r * Math.sin(a)];
    }));
    spin.loft(sRings, paint('prop'), spinSt.map(([dx]) => [hubC[0] + dx, ny, hubC[2]]), { capStart: true, capEnd: true });
    g.node(`SPINNER_${tag}`, spin, M.propBlade, hubC, hub, hubC);

    addPropeller(g, tag, hub, hubC, M, paint, Math.PI / 4, false);

    // ---- 8. DETAILED MAIN LANDING GEAR ----
    const pivotP = [D.GEAR.mainX, ny, -0.78];
    const axleZ = D.GROUND_Z + D.GEAR.mainTyre / 2;
    const mg = g.node(`GEAR_MAIN_${tag}`, null, null, pivotP);
    const strutPaint = new Mesh(), strutChrome = new Mesh(), wheels = new Mesh(), rims = new Mesh();
    strutPaint.frustum(pivotP, [D.GEAR.mainX, ny, axleZ + 0.34], 0.066, 0.060, paint('strut'), 16);
    strutPaint.cylinder([D.GEAR.mainX, ny, axleZ + 0.32], [D.GEAR.mainX, ny, axleZ + 0.38], 0.072, paint('strut'), 16);
    strutPaint.cylinder([D.GEAR.mainX + 0.48, ny, -0.82], [D.GEAR.mainX, ny, axleZ + 0.42], 0.028, paint('strut'), 12);
    strutPaint.tube([
      [D.GEAR.mainX - 0.05, ny, axleZ + 0.35],
      [D.GEAR.mainX - 0.19, ny, axleZ + 0.21],
      [D.GEAR.mainX - 0.05, ny, axleZ + 0.08],
    ], 0.017, paint('strut'), 10);
    strutChrome.cylinder([D.GEAR.mainX, ny, axleZ + 0.34], [D.GEAR.mainX, ny, axleZ], 0.043, paint('chrome'), 16);
    strutChrome.cylinder([D.GEAR.mainX, ny - 0.26, axleZ], [D.GEAR.mainX, ny + 0.26, axleZ], 0.035, paint('chrome'), 14);
    const mTyreR = D.GEAR.mainTyre / 2, mTubeR = mTyreR * 0.34, mMajR = mTyreR - mTubeR;
    for (const dy of [-0.20, 0.20]) {
      wheels.torus([D.GEAR.mainX, ny + dy, axleZ], [0, 1, 0], mMajR, mTubeR, paint('tyre'), 28, 14);
      rims.cylinder([D.GEAR.mainX, ny + dy - 0.065, axleZ], [D.GEAR.mainX, ny + dy + 0.065, axleZ], mMajR * 0.72, paint('wheelHub'), 20);
      rims.cylinder([D.GEAR.mainX, ny + dy - 0.082, axleZ], [D.GEAR.mainX, ny + dy + 0.082, axleZ], mMajR * 0.28, paint('metal'), 14);
    }
    g.node(`GEAR_MAIN_${tag}_STRUT`, strutPaint, M.paintGloss, pivotP, mg, pivotP);
    g.node(`GEAR_MAIN_${tag}_OLEO`, strutChrome, M.chrome, pivotP, mg, pivotP);
    g.node(`GEAR_MAIN_${tag}_WHEELS`, wheels, M.rubber, pivotP, mg, pivotP);
    g.node(`GEAR_MAIN_${tag}_RIMS`, rims, M.metal, pivotP, mg, pivotP);
    {
      const keys = [0, 50, 100];
      g.animate(`GEAR_MAIN_${tag}`, mg, 'rotation', keys, keys.map((k) => quatAxis([0, 1, 0], lerp(-100, 0, k / 100))));
    }
  }

  // ---- 9. DETAILED NOSE LANDING GEAR + TRUE 3D RECESSED NOSE WHEEL WELL BAY (SLIDES 9 & 10!) ----
  {
    const pivotP = [D.GEAR.noseX, 0, -0.78];
    const axleZ = D.GROUND_Z + D.GEAR.noseTyre / 2;
    const ng = g.node('GEAR_NOSE', null, null, pivotP);
    const strutPaint = new Mesh(), strutChrome = new Mesh(), wheels = new Mesh(), rims = new Mesh(), lights = new Mesh();
    strutPaint.frustum(pivotP, [D.GEAR.noseX, 0, axleZ + 0.28], 0.054, 0.048, paint('strut'), 16);
    strutPaint.cylinder([D.GEAR.noseX, 0, axleZ + 0.26], [D.GEAR.noseX, 0, axleZ + 0.31], 0.060, paint('strut'), 16);
    strutPaint.cylinder([D.GEAR.noseX + 0.44, 0, -0.76], [D.GEAR.noseX, 0, axleZ + 0.36], 0.024, paint('strut'), 10);
    strutPaint.tube([
      [D.GEAR.noseX - 0.04, 0, axleZ + 0.28],
      [D.GEAR.noseX - 0.15, 0, axleZ + 0.17],
      [D.GEAR.noseX - 0.04, 0, axleZ + 0.06],
    ], 0.014, paint('strut'), 10);
    // Twin round taxi/landing lamps mounted side-by-side near top of nose strut (exact match to TurboSquid slide 10!)
    for (const ly of [-0.076, 0.076]) {
      strutPaint.cylinder([D.GEAR.noseX + 0.02, ly, -1.16], [D.GEAR.noseX + 0.10, ly, -1.16], 0.044, paint('frameDark'), 14);
      lights.ellipsoid([D.GEAR.noseX + 0.10, ly, -1.16], 0.015, 0.038, 0.038, paint('landingLight'), 12, 8);
    }
    strutChrome.cylinder([D.GEAR.noseX, 0, axleZ + 0.28], [D.GEAR.noseX, 0, axleZ], 0.035, paint('chrome'), 16);
    strutChrome.cylinder([D.GEAR.noseX, -0.18, axleZ], [D.GEAR.noseX, 0.18, axleZ], 0.027, paint('chrome'), 14);
    const nTyreR = D.GEAR.noseTyre / 2, nTubeR = nTyreR * 0.34, nMajR = nTyreR - nTubeR;
    for (const dy of [-0.13, 0.13]) {
      wheels.torus([D.GEAR.noseX, dy, axleZ], [0, 1, 0], nMajR, nTubeR, paint('tyre'), 24, 12);
      rims.cylinder([D.GEAR.noseX, dy - 0.048, axleZ], [D.GEAR.noseX, dy + 0.048, axleZ], nMajR * 0.72, paint('wheelHub'), 18);
      rims.cylinder([D.GEAR.noseX, dy - 0.062, axleZ], [D.GEAR.noseX, dy + 0.062, axleZ], nMajR * 0.28, paint('metal'), 12);
    }
    g.node('GEAR_NOSE_STRUT', strutPaint, M.paintGloss, pivotP, ng, pivotP);
    g.node('GEAR_NOSE_OLEO', strutChrome, M.chrome, pivotP, ng, pivotP);
    g.node('GEAR_NOSE_WHEELS', wheels, M.rubber, pivotP, ng, pivotP);
    g.node('GEAR_NOSE_RIMS', rims, M.metal, pivotP, ng, pivotP);
    g.node('GEAR_NOSE_LIGHTS', lights, M.paintGloss, pivotP, ng, pivotP);
    const keys = [0, 50, 100];
    g.animate('GEAR_NOSE', ng, 'rotation', keys, keys.map((k) => quatAxis([0, 1, 0], lerp(-100, 0, k / 100))));

    // True 3D recessed nose-gear wheel well cavity + flush belly collar + open wheel-bay side doors
    const nWell = new Mesh(), nDoors = new Mesh();
    {
      const mkNoseWellLoop = (x0, x1, w, off) => {
        const pts = [];
        for (let j = 0; j <= 4; j++) pts.push(fusBellyPoint(x1, lerp(-w, w, j / 4), off));
        for (let j = 1; j < 8; j++) pts.push(fusBellyPoint(lerp(x1, x0, j / 8), w, off));
        for (let j = 0; j <= 4; j++) pts.push(fusBellyPoint(x0, lerp(w, -w, j / 4), off));
        for (let j = 1; j < 8; j++) pts.push(fusBellyPoint(lerp(x0, x1, j / 8), -w, off));
        return pts;
      };
      const outer = mkNoseWellLoop(nwX0 - 0.06, nwX1 + 0.06, nwY + 0.055, 0.0055);
      const rim = mkNoseWellLoop(nwX0, nwX1, nwY, 0.0055);
      const inner = rim.map((p) => [p[0], p[1] * 0.94, -0.56]);
      addRecessedCavity(nDoors, nWell, outer, rim, inner, [(nwX0 + nwX1) / 2, 0, -2.0], paint('wellDark'), paint('wellDark'), paint('bellyGrey'));
    }
    for (const ds of [-1, 1]) {
      const x0 = nwX0 + 0.02, x1 = nwX1 - 0.02;
      const pTop0 = fusBellyPoint(x0, ds * (nwY + 0.006), 0.004);
      const pTop1 = fusBellyPoint(x1, ds * (nwY + 0.006), 0.004);
      const t = 0.007, drop = 0.165;
      const r0 = [[x0, pTop0[1] - t, pTop0[2]], [x0, pTop0[1] + t, pTop0[2]], [x0, pTop0[1] + ds * 0.02 + t, pTop0[2] - drop], [x0, pTop0[1] + ds * 0.02 - t, pTop0[2] - drop]];
      const r1 = [[x1, pTop1[1] - t, pTop1[2]], [x1, pTop1[1] + t, pTop1[2]], [x1, pTop1[1] + ds * 0.02 + t, pTop1[2] - drop], [x1, pTop1[1] + ds * 0.02 - t, pTop1[2] - drop]];
      nDoors.loft([r0, r1], paint('gearDoor'), [[x0, pTop0[1], pTop0[2] - 0.08], [x1, pTop1[1], pTop1[2] - 0.08]], { capStart: true, capEnd: true });
    }
    g.node('NOSE_GEAR_WELL', nWell, M.rubber);
    g.node('NOSE_GEAR_DOORS', nDoors, M.paintGloss);
  }

  // ---- 10. SEAMLESS T-TAIL: STRAIGHT-RIDGED DORSAL FIN, TWIN CANTED VENTRAL STRAKES, HORN-BALANCED ELEVATORS ----
  const F = D.FIN;
  const finAt = (s) => ({ z: F.rootZ + s * F.height, le: F.rootLE - s * F.height * Math.tan(rad(F.leSweepDeg)), c: lerp(F.rootChord, F.tipChord, s) });
  const finPlace = (s) => (f, dt) => { const a = finAt(s); return [a.le - f * a.c, dt, a.z]; };
  const RUD = 0.70;
  const hz = F.rootZ + F.height; // 4.15 m

  {
    const fin = new Mesh();
    const S_BOOT = 0.21;
    const ssLow = [-0.08, 0.06, S_BOOT + 0.005];
    fin.loft(ssLow.map((s) => sectionRing(0.0, RUD, 0.115, 0, finAt(s).c, finPlace(s), 16)), paint('white'), ssLow.map((s) => finPlace(s)(0.38, 0)), { capStart: true });
    const ssHigh = [S_BOOT, 0.44, 0.68, 0.88, 1.015];
    fin.loft(ssHigh.map((s) => sectionRing(0.12, RUD, 0.115, 0, finAt(s).c, finPlace(s), 16)), paint('white'), ssHigh.map((s) => finPlace(s)(0.42, 0)), { capEnd: true });

    const finStripe = new Mesh();
    for (const [fA, fB, col] of [[0.14, 0.34, 'paintBlue'], [0.35, 0.39, 'paintGold'], [0.40, 0.50, 'paintLightBlue']]) {
      const stS = [0.03, 0.35, 0.68, 1.00];
      finStripe.loft(stS.map((s) => sectionRing(fA, fB, 0.121, 0, finAt(s).c, finPlace(s), 8)), paint(col), stS.map((s) => finPlace(s)((fA + fB) / 2, 0)));
    }
    g.node('FIN', fin, M.paintGloss);
    g.node('FIN_LIVERY', finStripe, M.paintGloss);

    const boot = new Mesh();
    const bss = [S_BOOT, 0.42, 0.65, 0.85, 1.00];
    boot.loft(bss.map((s) => sectionRing(0, 0.128, 0.119, 0, finAt(s).c, finPlace(s), 14)), paint('boot'), bss.map((s) => finPlace(s)(0.06, 0)), { capStart: true, capEnd: true });
    g.node('FIN_BOOT', boot, M.rubber);

    // Authentic EMB-120 Long Straight-Ridged Dorsal Fin (Cutaway #126, Real Photos #2 & #3, TurboSquid side wireframe!):
    // Rises in a clean straight line from x = -4.28 m on the cabin/tailcone spine to finAt(S_BOOT), meeting the fin boot at a crisp angle!
    const dorsal = new Mesh();
    const xD0 = -4.28, zD0 = fusPoint(xD0, Math.PI / 2)[2] - 0.005;
    const xD1 = finAt(S_BOOT).le, zD1 = finAt(S_BOOT).z;
    const dUs = Array.from({ length: 16 }, (_, i) => i / 15);
    const dRings = dUs.map((u) => {
      const x = lerp(xD0, xD1, u);
      const zSpine = fusPoint(x, Math.PI / 2)[2];
      // Straight line ridge with a tiny smooth 12% entry blend onto the fuselage spine at u = 0
      const zLinear = lerp(zD0, zD1, u);
      const zTop = lerp(zSpine + 0.006, zLinear, smoothstep(0, 0.12, u));
      const zBase = zSpine - 0.06;
      const w = lerp(0.014, 0.098, Math.pow(u, 0.88));
      const h = Math.max(0.02, zTop - zBase);
      return [
        [x, -w, zBase],
        [x, -w * 0.68, zBase + h * 0.45],
        [x, -w * 0.22, zBase + h * 0.90],
        [x, 0, zTop],
        [x, w * 0.22, zBase + h * 0.90],
        [x, w * 0.68, zBase + h * 0.45],
        [x, w, zBase],
      ];
    });
    dRings.push([
      [xD1 - 0.52, -0.088, 1.00], [xD1 - 0.52, -0.065, 1.28], [xD1 - 0.52, -0.025, zD1 - 0.04],
      [xD1 - 0.52, 0, zD1],
      [xD1 - 0.52, 0.025, zD1 - 0.04], [xD1 - 0.52, 0.065, 1.28], [xD1 - 0.52, 0.088, 1.00],
    ]);
    const dCentres = [...dUs.map((u) => { const x = lerp(xD0, xD1, u); return [x, 0, fusPoint(x, Math.PI / 2)[2] - 0.08]; }), [xD1 - 0.52, 0, zD1 - 0.12]];
    dorsal.loft(dRings, paint('white'), dCentres, { capStart: true, capEnd: true });
    g.node('DORSAL_FIN', dorsal, M.paintGloss);

    // Authentic TWIN V-CANTED VENTRAL STRAKES under upswept tailcone (TurboSquid slides 9 & 12 + Photo #3 EC-HHN!)
    {
      const vf = new Mesh();
      const vXs = [-7.05, -7.55, -8.35, -9.12, -9.52];
      const vHs = [0.008, 0.165, 0.210, 0.185, 0.010];
      for (const side of [-1, 1]) {
        const thStrake = rad(-90 + side * 38);
        const dirY = Math.cos(thStrake), dirZ = Math.sin(thStrake);
        const tangY = -dirZ, tangZ = dirY;
        const vRings = vXs.map((x, idx) => {
          const base = fusPoint(x, thStrake, -0.035);
          const h = vHs[idx] + 0.035;
          const wBase = 0.024, wTip = 0.007;
          return [
            [x, base[1] - tangY * wBase, base[2] - tangZ * wBase],
            [x, base[1] + dirY * h - tangY * wTip, base[2] + dirZ * h - tangZ * wTip],
            [x, base[1] + dirY * h + tangY * wTip, base[2] + dirZ * h + tangZ * wTip],
            [x, base[1] + tangY * wBase, base[2] + tangZ * wBase],
          ];
        });
        vf.loft(vRings, paint('white'), vXs.map((x, idx) => {
          const base = fusPoint(x, thStrake, 0.02 + vHs[idx] * 0.4);
          return base;
        }), { capStart: true, capEnd: true });
      }
      g.node('VENTRAL_FIN', vf, M.paintGloss);
    }

    // Flush T-Tail fairing blending vertical fin top into horizontal stabilizer root
    const bullet = new Mesh();
    const bSt = [
      [-9.36, 0.008], [-9.50, 0.052], [-9.80, 0.088], [-10.25, 0.096],
      [-10.80, 0.084], [-11.25, 0.048], [-11.48, 0.010],
    ];
    const bRings = bSt.map(([x, r]) => Array.from({ length: 24 }, (_, k) => {
      const a = (2 * Math.PI * k) / 24;
      return [x, r * 0.95 * Math.cos(a), hz + r * 0.80 * Math.sin(a)];
    }));
    bullet.loft(bRings, paint('white'), bSt.map(([x]) => [x, 0, hz]), { capStart: true, capEnd: true });
    g.node('TAIL_BULLET', bullet, M.paintGloss);

    // Hinged Rudder
    const h0 = finPlace(0)(RUD, 0), h1 = finPlace(0.99)(RUD, 0);
    const pivot = g.node('RUDDER', null, null, h0);
    const rud = new Mesh();
    const rs = [0.0, 0.35, 0.70, 0.99];
    rud.loft(rs.map((s) => sectionRing(RUD, 1.0, 0.115, 0, finAt(s).c, finPlace(s), 12)), paint('white'), rs.map((s) => finPlace(s)(0.85, 0)), { capStart: true, capEnd: true });
    g.node('RUDDER_SURFACE', rud, M.paintGloss, h0, pivot, h0);
    const axis = norm(sub(h1, h0)), keys = [0, 25, 50, 75, 100];
    g.animate('RUDDER', pivot, 'rotation', keys, keys.map((k) => quatAxis(axis, lerp(-30, 30, k / 100))));

    const tail = new Mesh();
    tail.ellipsoid([-11.49, 0, hz], 0.030, 0.020, 0.020, paint('strobeWhite'), 10, 8);
    g.node('TAIL_LIGHT', tail, M.paintGloss);
  }

  // Horizontal Stabilizer & Horn-Balanced Elevators (Cutaway #118 & TurboSquid slide 15!)
  {
    const H = D.HT, semi = H.span / 2;
    const htAt = (y) => ({ le: H.rootLE - y * Math.tan(rad(H.leSweepDeg)), c: lerp(H.rootChord, H.tipChord, y / semi) });
    const htPlace = (side) => (y) => (f, dz) => { const a = htAt(y); return [a.le - f * a.c, side * y, hz + dz]; };
    const ELEV = 0.62, yHorn = semi - 0.24;
    for (const [side, tag] of [[-1, 'L'], [1, 'R']]) {
      const ht = new Mesh();
      const ysIn = [0, semi * 0.35, semi * 0.70, yHorn];
      ht.loft(ysIn.map((y) => sectionRing(0.12, ELEV, 0.105, -0.01, htAt(y).c, htPlace(side)(y), 16)), paint('white'), ysIn.map((y) => htPlace(side)(y)(0.38, 0)), { capStart: true, capEnd: true });
      // Forward fixed tip ahead of the elevator horn balance (f = 0.12..0.30 from yHorn out to tip)
      const ysHornFix = [yHorn, semi - 0.06];
      ht.loft(ysHornFix.map((y) => sectionRing(0.12, 0.30, 0.105, -0.01, htAt(y).c, htPlace(side)(y), 10)), paint('white'), ysHornFix.map((y) => htPlace(side)(y)(0.21, 0)), { capStart: true, capEnd: true });
      g.node(`STABILIZER_${tag}`, ht, M.paintGloss);

      const boot = new Mesh();
      const bys = [0.06, semi * 0.5, semi - 0.06];
      boot.loft(bys.map((y) => sectionRing(0, 0.13, 0.109, -0.01, htAt(y).c, htPlace(side)(y), 14)), paint('boot'), bys.map((y) => htPlace(side)(y)(0.06, 0)), { capStart: true, capEnd: true });
      g.node(`STABILIZER_BOOT_${tag}`, boot, M.rubber);

      const h0 = htPlace(side)(0.12)(ELEV, 0), h1 = htPlace(side)(yHorn)(ELEV, 0);
      const pivot = g.node(`ELEVATOR_${tag}`, null, null, h0);
      const el = new Mesh();
      const es = [0.12, semi * 0.55, yHorn];
      el.loft(es.map((y) => sectionRing(ELEV, 1.0, 0.105, -0.01, htAt(y).c, htPlace(side)(y), 12)), paint('white'), es.map((y) => htPlace(side)(y)(0.82, 0)), { capStart: true, capEnd: true });
      // Outer aerodynamic horn balance wrapping forward to f = 0.31 at the stabilizer tip (slide 15!)
      const hs = [yHorn, semi - 0.06, semi + 0.005];
      const hSc = [1.0, 0.92, 0.25];
      el.loft(hs.map((y, idx) => sectionRing(0.31, 1.0, 0.105 * hSc[idx], -0.01 * hSc[idx], htAt(y).c, htPlace(side)(y), 14)), paint('white'), hs.map((y) => htPlace(side)(y)(0.65, 0)), { capStart: true, capEnd: true });
      g.node(`ELEVATOR_${tag}_SURFACE`, el, M.paintGloss, h0, pivot, h0);
      const axis = norm(sub(h1, h0)), keys = [0, 25, 50, 75, 100];
      g.animate(`ELEVATOR_${tag}`, pivot, 'rotation', keys, keys.map((k) => quatAxis(axis, side * lerp(15, -25, k / 100))));   // frame 0 = 15 deg down, 100 = 25 deg up

      const tWicks = new Mesh();
      for (const yw of [semi - 0.06, semi - 0.25]) {
        const p0 = htPlace(side)(yw)(1.0, 0);
        tWicks.cylinder(p0, add(p0, [-0.16, 0, 0]), 0.0035, paint('frameDark'), 6);
      }
      g.node(`HT_WICKS_${tag}`, tWicks, M.rubber);
    }
  }

  // ---- 11. ANTENNAS, PITOT TUBES, BEACONS ----
  {
    const ant = new Mesh(), probes = new Mesh(), beacon = new Mesh();
    const addBladeAntenna = (xBase, zBase, dirZ, h = 0.26) => {
      const r0 = [[xBase + 0.09, -0.011, zBase], [xBase - 0.09, -0.011, zBase], [xBase - 0.09, 0.011, zBase], [xBase + 0.09, 0.011, zBase]];
      const r1 = [[xBase - 0.06, -0.004, zBase + dirZ * h], [xBase - 0.16, -0.004, zBase + dirZ * h], [xBase - 0.16, 0.004, zBase + dirZ * h], [xBase - 0.06, 0.004, zBase + dirZ * h]];
      ant.loft([r0, r1], paint('white'), [[xBase, 0, zBase], [xBase - 0.11, 0, zBase + dirZ * h]], { capStart: true, capEnd: true });
    };
    addBladeAntenna(2.10, R - 0.02, 1, 0.26);
    addBladeAntenna(-2.80, R - 0.02, 1, 0.22);
    addBladeAntenna(3.25, -R + 0.02, -1, 0.21);
    ant.ellipsoid([3.50, 0, R + 0.01], 0.13, 0.075, 0.04, paint('white'), 14, 8);
    g.node('ANTENNAS', ant, M.paintGloss);

    for (const side of [-1, 1]) {
      const p0 = fusPoint(D.NOSE_X - 1.55, side > 0 ? rad(-17) : Math.PI + rad(17), -0.01);
      const p1 = add(p0, [0, side * 0.075, 0]);
      const p2 = add(p1, [0.17, 0, 0]);
      probes.tube([p0, p1, p2], [0.008, 0.007, 0.004], paint('chrome'), 8);
    }
    g.node('PITOT_PROBES', probes, M.chrome);

    beacon.ellipsoid([-9.95, 0, hz + 0.085], 0.050, 0.044, 0.050, paint('navRed'), 14, 10);
    beacon.ellipsoid([0.25, 0, R + 0.02], 0.050, 0.044, 0.050, paint('navRed'), 14, 10);
    // Red lower anti-collision beacon centered right between the two rectangular belly-fairing A/C pack vents (slides 9 & 10!)
    beacon.ellipsoid([-0.38, 0, -R - 0.075], 0.052, 0.045, 0.048, paint('navRed'), 14, 10);
    g.node('BEACON', beacon, M.paintGloss);
  }

  const res = g.write(dir);
  if (previewDirOrNull) g.write(previewDirOrNull, (uri) => (uri.includes('PROPBLUR') ? 'propblur.png' : 'palette.png'));
  return res;
}

const modelDir = join(simDir, 'model'), texDir = join(simDir, 'texture');
mkdirSync(modelDir, { recursive: true }); mkdirSync(texDir, { recursive: true });
if (previewDir) mkdirSync(previewDir, { recursive: true });
writeDds(join(texDir, TEX));
if (previewDir) { writePng(join(previewDir, 'palette.png')); writeBlurPng(join(previewDir, 'propblur.png')); }
const ext = buildExterior(modelDir, previewDir);
console.log(`exterior: ${ext.nodes} nodes, ${ext.meshes} meshes, ${ext.triangles} triangles, ${(ext.bytes / 1024).toFixed(0)} KiB`);
