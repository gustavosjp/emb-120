// Hamilton Standard 14RF-9 propeller, shared by the detailed exterior (apply-tripo-model.mjs) and the LOD1 (make-model.mjs).
//   PROP_<tag>           spins (key "PROP_<tag>", frame = A:PROP ROTATION ANGLE in degrees, 0..360)
//     BLADES_<tag>       the solid blades, shown up to RPM.slow
//       BLADE_<tag>_<n>  blade angle (frame 0..100 = -15..+80 deg at the 42 in station)
//     PROP_SLOW_<tag>    smeared blades, RPM.slow..RPM.disc
//   PROP_DISC_<tag>      still, see-through disc above RPM.disc
// Both propellers turn clockwise seen from behind. In the A frame (x fwd, y right, z up) that is DEcreasing atan2(z, y), so the
// leading edge of a blade is the edge towards decreasing angle; it must point forward for a positive blade angle.
import * as D from '../dims.mjs';
import { Mesh, quatAxis, add } from './gltf.mjs';
import { writeRgba } from './palette.mjs';

export const RPM = { slow: 220, disc: 600 };   // above 220 rpm four blades strobe at 30 fps; ground idle is 650 rpm (50 % NP)
export const BLUR_TEX = 'EMB120_PROPBLUR.PNG.DDS';
export const BETA = { min: -15, max: 80, refRadius: 42 * 0.0254 };
const rad = (d) => (d * Math.PI) / 180, lerp = (a, b, t) => a + (b - a) * t;
const RT = D.PROP.diameter / 2, BLADE0 = rad(45);   // texture: smeared blades at 45, 135, 225, 315 deg
// radius, chord, thickness / chord, twist (deg), distance of the leading edge ahead of the pitch axis / chord. Wide square-ish paddle of the 14RF-9: round
// shank, widest at 60 % radius, thin outboard, the tip cut almost square, its leading corner rounded.
const STATIONS = [[0.190, 0.105, 0.98, 33, 0.50], [0.260, 0.108, 0.92, 33, 0.50], [0.330, 0.140, 0.58, 32, 0.46], [0.420, 0.196, 0.31, 30, 0.42], [0.540, 0.244, 0.175, 27.5, 0.40], [0.700, 0.275, 0.112, 24, 0.385], [0.880, 0.289, 0.080, 20.5, 0.38], [1.060, 0.288, 0.062, 17.2, 0.385],
  [1.240, 0.275, 0.050, 14.2, 0.40], [1.400, 0.258, 0.043, 11.8, 0.39], [1.500, 0.238, 0.040, 10.6, 0.355], [1.550, 0.218, 0.038, 9.9, 0.31], [1.580, 0.188, 0.036, 9.5, 0.23], [RT, 0.128, 0.034, 9.3, 0.04]];
const at = (r, k) => { let i = 1; while (i < STATIONS.length - 1 && r > STATIONS[i][0]) i++; const [a, b] = [STATIONS[i - 1], STATIONS[i]]; return lerp(a[k], b[k], Math.min(1, Math.max(0, (r - a[0]) / (b[0] - a[0])))); };
/** Smooth (Catmull-Rom) value of column k at radius r. */
const cr = (r, k) => { let i = 1; while (i < STATIONS.length - 1 && r > STATIONS[i][0]) i++; const S = STATIONS, [p1, p2] = [S[i - 1], S[i]], p0 = S[Math.max(0, i - 2)], p3 = S[Math.min(S.length - 1, i + 1)], h = p2[0] - p1[0], t = Math.min(1, Math.max(0, (r - p1[0]) / h)), m1 = p2[0] === p0[0] ? 0 : ((p2[k] - p0[k]) / (p2[0] - p0[0])) * h, m2 = p3[0] === p1[0] ? 0 : ((p3[k] - p1[k]) / (p3[0] - p1[0])) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[k] + (t3 - t2) * m2; };
/** Section as [x / chord (0 = leading edge), y / chord], around the contour: an ellipse at the shank turning into a cambered aerofoil. */
const section = (tc, n) => Array.from({ length: n }, (_, k) => {
  const a = (2 * Math.PI * k) / n, x = (1 - Math.cos(a)) / 2, up = a <= Math.PI ? 1 : -1, ell = Math.sin(a) * tc / 2, w = Math.min(1, Math.max(0, (0.62 - tc) / 0.40));
  const yt = 5 * tc * (0.2969 * Math.sqrt(x) - 0.1260 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4), m = 0.028, p = 0.45, yc = x < p ? (m / p ** 2) * (2 * p * x - x * x) : (m / (1 - p) ** 2) * (1 - 2 * p + 2 * p * x - x * x);
  return [x, lerp(ell, yc + up * Math.max(yt, 0.002), w)];
});
const TIP_BAND = 0.075;   // narrow yellow band
const TWIST_REF = at(BETA.refRadius, 3);

export const blurMaterial = (g) => g.material('EMB120_PropDisc', { pbrMetallicRoughness: { baseColorTexture: { index: g.texture(BLUR_TEX) }, metallicFactor: 0, roughnessFactor: 0.8 }, alphaMode: 'BLEND', doubleSided: true });

/** `fine`: full detail (exterior LOD0) or the light version of the LOD1. */
export function addPropeller(g, tag, hub, hubC, M, paint, baseAng, fine = true) {
  const blades = g.node(`BLADES_${tag}`, null, null, hubC, hub, hubC);
  for (let b = 0; b < D.PROP.blades; b++) {
    const a = baseAng + (2 * Math.PI * b) / D.PROP.blades;
    const radial = [0, Math.cos(a), Math.sin(a)], lead = [0, Math.sin(a), -Math.cos(a)];   // lead = where the blade is moving to
    const pivot = g.node(`BLADE_${tag}_${b}`, null, null, hubC, blades, hubC);
    const n = fine ? 36 : 12, ring = (r, grow = 0) => {
      const c = cr(r, 1), tw = rad(cr(r, 3) - TWIST_REF), ct = Math.cos(tw), st = Math.sin(tw), le = cr(r, 4);
      return section(cr(r, 2), n).map(([x, y]) => {   // dc: towards the leading edge, dt: towards the flat face (aft); cambered side forward
        const l = Math.hypot(x - le, y) || 1, dc = (le - x) * c + (grow * (le - x)) / l, dt = y * c + (grow * y) / l;
        return add(add(hubC, radial.map((q) => q * r)), add(lead.map((q) => q * (dc * ct - dt * st)), [dc * st + dt * ct, 0, 0]));
      });
    }, loft = (m, r0, r1, k, col, grow, opt) => { const R = Array.from({ length: k + 1 }, (_, i) => lerp(r0, r1, i / k)); m.loft(R.map((r) => ring(r, grow)), paint(col), R.map((r) => add(hubC, radial.map((q) => q * r))), opt); };
    const blade = new Mesh(), tip = new Mesh(), boot = new Mesh(), TIP = RT - TIP_BAND, sheath = new Mesh();
    loft(blade, 0.19, TIP, fine ? 34 : 8, 'prop', 0, { capStart: true });
    loft(tip, TIP, RT, fine ? 16 : 5, 'propTip', 0, { capEnd: true });
    // de-ice boot: a thin rubber sleeve over the leading edge, inboard half
    { const R = Array.from({ length: fine ? 15 : 4 }, (_, i, A) => lerp(0.36, 0.86, i / ((fine ? 15 : 4) - 1))), k0 = Math.round(n * 0.16); boot.loft(R.map((r, i) => { const q = ring(r, i && i < (fine ? 14 : 3) ? 0.0014 : -0.0008), o = []; for (let k = -k0; k <= k0; k++) o.push(q[(k + n) % n]); const e = ring(r, -0.001); o[0] = e[(n - k0) % n]; o[o.length - 1] = e[k0]; return o; }), paint('boot'), R.map((r) => add(hubC, radial.map((q) => q * r))), { open: true }); }
    // bright metal sheath over the leading edge from the boot to the tip
    { const c = fine ? 23 : 6, R = Array.from({ length: c }, (_, i) => lerp(0.86, RT - 0.004, i / (c - 1))), k0 = Math.round(n * 0.125); sheath.loft(R.map((r, i) => { const q = ring(r, i && i < c - 1 ? 0.0010 : -0.0006), o = []; for (let k = -k0; k <= k0; k++) o.push(q[(k + n) % n]); const e = ring(r, -0.001); o[0] = e[(n - k0) % n]; o[o.length - 1] = e[k0]; return o; }), paint('wellSteel'), R.map((r) => add(hubC, radial.map((q) => q * r))), { open: true }); }
    g.node(`BLADE_${tag}_${b}_SHEATH`, sheath, M.metal || M.propBlade, hubC, pivot, hubC);
    g.node(`BLADE_${tag}_${b}_MESH`, blade, M.propBlade, hubC, pivot, hubC);
    g.node(`BLADE_${tag}_${b}_TIP`, tip, M.paintGloss, hubC, pivot, hubC);
    g.node(`BLADE_${tag}_${b}_DEICE`, boot, M.rubber || M.propBlade, hubC, pivot, hubC);
    const keys = [0, 25, 50, 75, 100];
    g.animate(`BLADE_${tag}_${b}`, pivot, 'rotation', keys, keys.map((k) => quatAxis(radial, lerp(BETA.min, BETA.max, k / 100))));
  }
  const turn = Array.from({ length: 13 }, (_, i) => i * 30);   // every 30 deg: no step anywhere near 180 deg to interpolate
  g.animate(`PROP_${tag}`, hub, 'rotation', turn, turn.map((k) => quatAxis([1, 0, 0], k)));

  // the blade shanks in their spinner openings turn with the hub also when the blades are smeared
  {
    const m = new Mesh(); for (let b = 0; b < D.PROP.blades; b++) { const a = baseAng + (2 * Math.PI * b) / D.PROP.blades, v = [0, Math.cos(a), Math.sin(a)]; m.frustum(add(hubC, v.map((x) => x * 0.19)), add(hubC, v.map((x) => x * 0.318)), 0.0500, 0.0485, paint('prop'), fine ? 24 : 8, false, true); }
    g.node(`SHANKS_${tag}`, m, M.propBlade, hubC, hub, hubC);
  }
  const mat = blurMaterial(g), N = fine ? 96 : 48;
  const sheet = (dx, u0, turnBy) => {   // flat ring facing forward; u0: half of the texture
    const m = new Mesh();
    for (let i = 0; i <= N; i++) for (const r of [0.28, RT]) {
      const a = (2 * Math.PI * i) / N, t = a - turnBy;
      m.vertex([hubC[0] + dx, hubC[1] + r * Math.cos(a), hubC[2] + r * Math.sin(a)], [u0 + 0.25 + 0.248 * (r / RT) * Math.cos(t), 0.5 + 0.496 * (r / RT) * Math.sin(t)], [hubC[0] - 5, hubC[1], hubC[2]]);
    }
    for (let i = 0; i < N; i++) { const q = i * 2; m.triangle(q, q + 1, q + 3); m.triangle(q, q + 3, q + 2); }
    return m;
  };
  for (const [s, dx] of [['', 0.05], ['_B', -0.03]]) {
    const parent = s ? null : g.node(`PROP_SLOW_${tag}`, null, null, hubC, hub, hubC);
    if (!s) { slowOf.set(g, parent); discOf.set(g, g.node(`PROP_DISC_${tag}`, null, null, hubC)); }
    g.node(`PROP_SLOW_${tag}_MESH${s}`, sheet(dx, 0.5, baseAng - BLADE0), mat, hubC, slowOf.get(g), hubC);
    g.node(`PROP_DISC_${tag}_MESH${s}`, sheet(dx, 0, 0), mat, hubC, discOf.get(g), hubC);
  }
}
const slowOf = new WeakMap(), discOf = new WeakMap();

/** RGBA sheet, two sheets of it are drawn one behind the other. Left: the disc (opacity = blade solidity at each radius). Right: four smeared blades. */
export function writeBlurPng(path) {
  const H = 512, W = 1024;
  writeRgba(path, W, H, (x, y) => {
    const u = ((x % H) + 0.5) / H * 2 - 1, v = ((y + 0.5) / H) * 2 - 1, r = (Math.hypot(u, v) / 0.992) * RT;
    const tip = r > RT - TIP_BAND, col = tip ? [150, 126, 30] : [30, 30, 32];
    if (r > RT) return [...col, 0];
    const chord = at(r, 1), solidity = (D.PROP.blades * chord * 0.95) / (2 * Math.PI * Math.max(r, 0.2));
    if (x < H) {   // faint fans trail round the disc, so it reads as a turning propeller and not as a flat plate
      const f = 0.82 + 0.18 * Math.cos(4 * Math.atan2(v, u)) ** 3; return [...col, 255 * f * Math.min(tip ? 0.46 : 0.36, solidity * 1.55 + 0.03) * (r > RT - 0.03 ? (RT - r) / 0.03 : 1)]; }
    const q = Math.PI / 2, d = ((((Math.atan2(v, u) - BLADE0 + q / 2) % q) + q) % q) - q / 2;   // angle from the nearest blade; + is behind it
    const half = chord / 2 / Math.max(r, 0.2), w = half + (d > 0 ? rad(26) : rad(8)), e = Math.abs(d) / w;
    return [...col, 255 * (e < 1 ? 0.62 * (1 - e * e) ** 1.5 : 0)];
  });
}
