// Cockpit layout: the faces of the cockpit (A frame: x forward, y right, z up, metres) and where each live screen sits on them.
// Read by make-cockpit.mjs (geometry + texture atlas) and make-cfgs.mjs (panel.cfg, behaviours).
// Every screen keeps the aspect ratio of its page and lies BEHIND its face (w < 0), in a real cut-out.
//
// v0.7: measured positions,
// cross-checked with N580SW (ref-3) and VQ-BCL (ref-5): panel 1.58 x 0.38 m with its upper corners cut by the glareshield, landscape
// EFIS tubes, five pairs of round engine dials, radios either side of the MFD.
import { readFileSync } from 'node:fs';
const D2R = Math.PI / 180;

/** A frame on a (possibly tilted) face: at(u right, v up along the face, w towards the pilot). */
export function faceFrame(center, tilt) {
  const t = tilt * D2R;
  const up = [Math.sin(t), 0, Math.cos(t)], right = [0, 1, 0], n = [-Math.cos(t), 0, Math.sin(t)];
  return { center, tilt, up, right, n, at: (u, v, w = 0) => center.map((c, k) => c + right[k] * u + up[k] * v + n[k] * w) };
}

/** outline: the upper corners are cut along the sloping ends of the glareshield. */
export const PANEL = { half: 0.79, v0: -0.182, v1: 0.205, F: faceFrame([5.80, 0, 0.165], 12) };
PANEL.outline = [[-0.79, -0.182], [0.79, -0.182], [0.79, 0.112], [0.60, 0.205], [-0.60, 0.205], [-0.79, 0.112]];

// Glareshield strip: straight in the middle, its two ends fold DOWN (26 deg) and aft, along the side windows.
export const GLARE = { half: 0.585, g: 0.036, v0: -0.036, v1: 0.036, F: faceFrame([5.70, 0, 0.405], 8) };
export const WING = (() => {
  const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0), nrm = (a) => a.map((x) => x / Math.hypot(...a));
  const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const a = 13.3 * D2R, d = nrm([-0.075, 0.235, -0.115]), m = add(GLARE.F.up.map((x) => x * Math.cos(a)), [0, 1, 0], Math.sin(a)), md = dot(m, d);
  const U = nrm(add(m, d, -md)), n = cr(d, U).map((x) => -x), J = GLARE.F.at(GLARE.half, 0, 0), g = (GLARE.g / Math.cos(a)) * dot(m, U);
  const R = (u, v, w = 0) => J.map((c, k) => c + d[k] * u + U[k] * v + n[k] * w), mir = ([x, y, z]) => [x, -y, z];
  return { len: 0.262, g, d, U, n, m, half: GLARE.g / Math.cos(a), slope: md / dot(m, U), J,
    F: { '1': { at: R }, '-1': { at: (u, v, w = 0) => mir(R(-u, v, w)) } } };
})();

/** LOW SPEED ALARM box at the foot of the centre post: buzzer, light and TEST. */
export const LSA = { F: faceFrame([5.842, 0, 0.500], 0), light: [0.028, -0.001], test: [0.068, -0.001] };

export const PED = {
  half: 0.185, A: [5.750, -0.012], B: [5.540, -0.228], drum: { x: 5.40, z: -0.33, r: 0.165, deg: 52 }, C: [5.268, -0.228], D: [4.80, -0.250],
};
const seg = ([xa, za], [xb, zb]) => ({ len: Math.hypot(xa - xb, za - zb), F: faceFrame([(xa + xb) / 2, 0, (za + zb) / 2], Math.atan2(xa - xb, za - zb) / D2R) });
/** Glareshield: AP / YAW lights and autopilot transfer, between the mode panel and the master lights; CAT II REQUEST on the sloping end, next to PEDAL STEER INOP. */
export const APX = { u: 0.4243, v: 0.0115, w: 0.0118, h: 0.0165 }, CAT2 = { u: 0.0215, v: 0.0025 };
/** Middle of the outermost column of the main panel (audio and EFIS control panels). */
export const PANEL_X = (s) => (s < 0 ? -0.712 : 0.718);
/** EFIS CONTROL PANEL of each pilot: [id, u from its middle, three positions]; the window XFR lies between DISPLAY SOURCE and AHRS. */
export const EFSW = { v: -0.1420, keys: [['COMP', -0.0560, true], ['DSPX', -0.0300], ['ATTX', 0.0110], ['HDGX', 0.0330], ['DEVLIN', 0.0555]], xfr: -0.0085 };
/** Course heading panel CHP-85D on the aft pedestal: knobs (pushed at the centre) and keys. */
export const CHPK = { knobs: [['CRS1', -0.140], ['HDG', -0.032], ['CRS2', 0.076]], v: 0.207, keys: [['CTL1', -0.140, 0.180], ['NAV1', -0.097, 0.191], ['ET1', -0.070, 0.178], ['ET2', 0.006, 0.178], ['NAV2', 0.033, 0.191], ['CTL2', 0.076, 0.180]] };
export const AP_TURN = { u: -0.064, v: 0.124, r: 0.0165 };
export const PED1 = seg(PED.A, PED.B), PED3 = seg(PED.C, PED.D);
/** Flap lever: on the right of the aft pedestal, just behind the quadrant. deg = lever angle at 0, 15, 25, 45; h = pivot under the panel. */
export const FLAP = { u: 0.149, v: 0.130, h: 0.150, deg: [22, 7, -7, -22] };   // on the right of the course / autopilot / stall panels

// FMC control display unit: its own face, 12 mm proud of the lower centre panel, right of the fuel gauges (overhead-ref-7)
export const CDU = { hw: 0.073, hh: 0.057, F: faceFrame(PED1.F.at(0.0765, 0.0262, 0.012), PED1.F.tilt) };

// Overhead panel (faces down, v+ is aft so the legends read upright looking up from the seats) and the breaker panel behind it
const over = (half, [x0, z0], [x1, z1]) => ({ half, len: Math.hypot(x1 - x0, z1 - z0), F: faceFrame([(x0 + x1) / 2, 0, (z0 + z1) / 2], Math.atan2(x1 - x0, z1 - z0) / D2R) });
// One straight 12 deg line from the windshield to the door: 363 mm of switch panels, then the breaker board in the same plane (v0.8)
const LINE_O = (d) => [5.085 - d * Math.cos(12 * D2R), 0.955 + d * Math.sin(12 * D2R)];
export const OVER = over(0.35, LINE_O(0), LINE_O(0.363)), BREAK = over(0.366, LINE_O(0.369), LINE_O(0.369 + 15 * 0.0345));

const on = (face, u, v, w = -0.010) => ({ center: face.F.at(u, v, w), tilt: face.F.tilt, face, u, v });
const efis = (unit, side, u, v) => ({ id: `${unit}${side || ''}`, unit, side, ...on(PANEL, u, v), size: [0.128, 0.100], px: [512, 400] });
const round = (unit, side, u, v, touch = false) => ({ id: `${unit}${side}`, unit, side, ...on(PANEL, u, v), size: [0.076, 0.076], px: [256, 256], ...(touch ? { touch: true } : {}) });

/** Control heads (COM 1/2, NAV 1/2, ADF, ATC): centres on the main panel; their red windows are six parts of the one page RAD. */
export const RADIOS = [['COM', -0.120, 0.060], ['COM', 0.147, 0.060], ['NAV', -0.120, -0.025], ['NAV', 0.147, -0.025], ['ADF', -0.050, -0.110], ['ATC', 0.145, -0.110]];
const grid = (rows, px, py) => Array.from({ length: rows * 2 }, (_, i) => [(i % 2 ? 0.5 : -0.5) * px, ((rows - 1) / 2 - Math.floor(i / 2)) * py]);

/** Windows of the page AUX: face, centre, size, lift over the face; their place on the page comes from instruments/src/units/auxmap.ts. */
export const AUXMAP = JSON.parse(/=\s*(\{[\s\S]*\});/.exec(readFileSync(new URL('../instruments/src/units/auxmap.ts', import.meta.url), 'utf8'))[1]);
export const auxUv = (k) => { const [x, y, w, h] = AUXMAP[k]; return [x / 1024, y / 1024, (x + w) / 1024, (y + h) / 1024]; };
function auxParts() {
  const P = [], p = (k, face, u, v, w, h, o = {}) => P.push({ k, face, u, v, size: [w, h], uv: auxUv(k), lift: 0.0042, ...o }), dial = (k, face, u, v, r) => p(k, face, u, v, 2 * r, 2 * r, { round: true });
  dial('RMI1', PANEL, -0.587, 0.026, 0.037); dial('RMI2', PANEL, 0.357, 0.026, 0.037); dial('RA1', PANEL, -0.337, -0.063, 0.037); dial('RA2', PANEL, 0.607, -0.063, 0.037);
  dial('HOR', PANEL, -0.122, 0.131, 0.0265); dial('FLAP', PANEL, 0.279, 0.133, 0.0245); dial('OXY', PANEL, 0.691, 0.093, 0.0225); dial('CLK1', PANEL, -0.742, 0.036, 0.0235); dial('CLK2', PANEL, 0.742, 0.036, 0.0235);
  dial('PRESS', PED3, -0.0850, -0.0150, 0.0330); dial('CABCT', PED3, -0.0850, -0.0960, 0.0330);
  p('SETALT', GLARE, -0.335, 0.00375, 0.044, 0.0165); p('OAT', PANEL, -0.337, -0.1305, 0.032, 0.013); p('CABALT', PANEL, 0.607, -0.1305, 0.032, 0.013);
  p('TOTM', PED1, -0.100, 0.12625, 0.024, 0.0105); p('TOTV', PED1, -0.057, 0.12625, 0.024, 0.0105); p('PBRK', PANEL, 0.147, 0.1035, 0.0196, 0.0083, { lift: 0.0046 });
  for (let k = 0; k < 3; k++) { const u = 0.2263 + k * 0.0206; p(`RED${k}`, PANEL, u, 0.0710, 0.0174, 0.0180, { lift: 0.0046 }); p(`GRN${k}`, PANEL, u, 0.0504, 0.0174, 0.0180, { lift: 0.0046 }); }
  for (const s of [-1, 1]) { p('MW', GLARE, s * 0.4000, 0.0125, 0.0345, 0.0200, { lift: 0.0084 }); p('MC', GLARE, s * 0.4000, -0.0125, 0.0345, 0.0200, { lift: 0.0084 }); }
  p('ALARM', PANEL, 0.1092, 0.1425, 0.2580, 0.0400);
  return P;
}

export const UNITS = [
  efis('EADI', 1, -0.462, 0.093), efis('EHSI', 1, -0.462, -0.054),
  round('ASI', 1, -0.587, 0.115, true), round('ALT', 1, -0.337, 0.115, true), { ...round('VSI', 1, -0.337, 0.026), px: [356, 356] },
  efis('EADI', 2, 0.482, 0.093), efis('EHSI', 2, 0.482, -0.054),
  round('ASI', 2, 0.357, 0.115, true), round('ALT', 2, 0.607, 0.115, true), { ...round('VSI', 2, 0.607, 0.026), px: [356, 356] },
  { id: 'ENG', unit: 'ENG', side: 0, ...on(PANEL, -0.222, 0.002), size: [0.130, 0.320], px: [416, 1024], dials: grid(5, 0.0659375, 0.064) },
  { id: 'MFD', unit: 'MFD', side: 0, ...on(PANEL, 0.013, 0.043), size: [0.1216, 0.095], px: [512, 400], touch: true },
  { id: 'WXP', unit: 'WXP', side: 0, ...on(PANEL, 0.013, -0.050), size: [0.150, 0.03125], px: [768, 160], touch: true },
  { id: 'DCP1', unit: 'DCP', side: 1, ...on(PANEL, -0.462, -0.1475, -0.004), size: [0.125, 0.050], px: [240, 96], touch: true },
  { id: 'DCP2', unit: 'DCP', side: 2, ...on(PANEL, 0.482, -0.1475, -0.004), size: [0.125, 0.050], px: [240, 96], touch: true },
  { id: 'AP', unit: 'AP', side: 0, ...on(GLARE, -0.508, 0, -0.004), size: [0.140, 0.0525], px: [512, 192], touch: true, twin: [0.508, 0] },
  { id: 'FUEL', unit: 'FUEL', side: 0, ...on(PED1, -0.082, 0.032), size: [0.1325, 0.1325], px: [424, 424], dials: grid(2, 0.0659375, 0.0659375) },
  { id: 'FMC', unit: 'FMC', side: 0, ...on(CDU, -0.0090, 0.0135, -0.004), size: [0.0790, 0.0574], px: [512, 372], touch: true },
  { id: 'RAD', unit: 'RAD', side: 0, ...on(PANEL, 0, 0), size: [0.0576, 0.0252], px: [512, 336], parts: RADIOS.map(([, u, v], i) => ({ u, v: v + 0.0165, uv: [(i % 2) / 2, Math.floor(i / 2) / 3, (i % 2) / 2 + 0.5, Math.floor(i / 2) / 3 + 1 / 3] })) },
  // the instruments too small for a page of their own share two: AUX (panels) and OVH (two-inch gauges of the overhead, placed by overhead.mjs)
  { id: 'AUX', unit: 'AUX', side: 0, face: { F: PANEL.F }, u: 0, v: 0, center: PANEL.F.at(0, 0, 0), tilt: PANEL.F.tilt, size: [0.074, 0.074], px: [1024, 1024], touch: true, parts: auxParts() },
  { id: 'OVH', unit: 'OVH', side: 0, face: { F: OVER.F }, u: 0, v: 0, center: OVER.F.at(0, 0, 0), tilt: OVER.F.tilt, size: [0.042, 0.042], px: [1024, 1200], parts: [] },
];

/** Corners (A frame) of a unit's screen: top-left, top-right, bottom-right, bottom-left as seen by the pilot, and the point in front. */
export function corners(u) {
  const f = faceFrame(u.center, u.tilt), w = u.size[0] / 2, h = u.size[1] / 2;
  return { tl: f.at(-w, h), tr: f.at(w, h), br: f.at(w, -h), bl: f.at(-w, -h), front: f.at(0, 0, 0.3), n: f.n, up: f.up };
}

/** The light dimmers on the sloping ends of the glareshield, four per side (drawn by make-cockpit.mjs at `a` degrees): node, L: variable, and the light they feed.
 * pot = potentiometer and circuit = type index of the CIRCUIT_LIGHT_PANEL (none for PANEL, which dims the instruments and legends themselves). */
export const LIGHT_KNOBS = [['L', -1], ['R', 1]].flatMap(([tag, s], i) => [['MAP', 0.078], ['CHART', 0.122], ['FLOOD', 0.166], ['PANEL', 0.210]].map(([id, u], k) => ({
  id, tag, node: `LT_${id}_${tag}`, lvar: `L:EMB120_LT_${id}_${tag}`, F: WING.F[String(s)], side: s, u: s * u, v: 0.0035, a: s * 40, ...(id === 'PANEL' ? {} : { pot: 31 + i * 3 + k, circuit: 2 + i * 3 + k }) })));

/** Parts drawn as fixed geometry by make-cockpit.mjs that one-page.mjs turns into moving nodes, without a new bake. */
/** Left side console, OXYGEN / MIC: u right, v forward, w up (same frame as topF(-1) in make-cockpit.mjs). */
export const CONSOLE_L = { at: (u, v, w = 0) => [4.92 + v, -0.88 + u, -0.10 + w] };
export const O2_KNOBS = [['O2_FLOW', -0.070], ['MIC_VOL', 0.0]].map(([id, u]) => ({ node: id, lvar: `L:EMB120_${id}`, u, v: 0.135, r: 0.012 }));
export const O2_SWITCHES = ['O2_TEST', 'O2_MASK', 'HOT_MIC', 'SPKR'].map((id, i) => ({ node: `SW_${id}`, lvar: `L:EMB120_SW_${id}`, u: -0.075 + i * 0.05, v: 0.040 }));
/** RESET/TEST slides of the two mask boxes: frame of wallF in make-cockpit.mjs, centre of the slide, face 41 mm proud. */
export const MASK_TEST = [['L', -1, 1], ['R', 1, -1]].map(([tag, s, q]) => ({ node: `MASK_TEST_${tag}`, u: q * 0.130 - 0.0335, v: -0.046, F: { at: (u, v, w = 0) => [5.47 + 0.989 * u * q - 0.148 * w, s * (0.990 - 0.148 * u * q - 0.989 * w), 0.012 + v] } }));
/** PAX OXYGEN selector (OFF, AUTO, MAN) on the right-hand side wall: place on its plate, whose frame is that of wallP(1) in make-cockpit.mjs. */
export const PAX_OXY = { u: 0, v: -0.0125, r: 0.0150, node: 'PAX_OXY', lvar: 'L:EMB120_PAX_OXY', F: { at: (u, v, w = 0) => { const U = u + 0.122, W = w + 0.012; return [5.47 - 0.989 * U - 0.148 * W, 0.990 + 0.148 * U - 0.989 * W, 0.012 + v]; } } };
/** Compartment in the floor, left of the copilot's seat: ALTERNATE ELECTRICAL OVERRIDE at its forward end, then the four sockets
 * of the free fall. The drawing gives the arrangement; the sizes are read off the pictures [EST]. Socket: [id, x, y, letters on its cap]. */
export const FF = { x0: 5.170, x1: 5.530, y0: 0.232, y1: 0.332, deep: 0.125, zp: -0.088, sw: [5.465, 0.267], sock: [['NOSE', 5.385, 0.258], ['SEL', 5.385, 0.303], ['L', 5.295, 0.254], ['R', 5.295, 0.307]], turn: [-18, 34], lid: 86, len: 0.42 };
/** Trim wheels of the aft pedestal [v3-17m59]: big bright one on top (rudder), black one on its aft face (aileron). Frame of the latter: u right, v up, w aft. */
export const RUD_TRIM = { u: -0.122, v: -0.180, r: 0.042 };
export const AIL_TRIM = { F: { at: (u, v, w = 0) => [PED.D[0] - w, u, PED.D[1] + v] }, u: -0.112, v: -0.055, r: 0.034 };
/** SET ALTITUDE knob on the glareshield. */
/** FUEL TOTALIZER: FCTN push button and PULL TO SET knob. */
export const TOTALIZER = { fctn: [-0.1085, 0.1155, 0.0024], knob: [-0.0785, 0.1165, 0.0058] };
export const ALT_KNOB = { u: -0.309, v: -0.0135, r: 0.0050 };
