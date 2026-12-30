// Puts every cockpit screen of the interior models on the one page (tools/lib/page.mjs): each SCREEN_* mesh keeps its shape, its texture coordinates move to
// its rectangle and its material becomes the page's. Run on the uncompiled models, right after they are copied into PackageSources.
// Usage: node tools/one-page.mjs <aircraft dir>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PAGE, PAGEMAP } from './lib/page.mjs';
import * as D from './dims.mjs';
import { breakerNodes } from './lib/breaker-nodes.mjs';
import { uvOf } from './lib/palette.mjs';
import { UNITS, TOTALIZER, APX, AP_TURN, CAT2, CHPK, EFSW, PANEL_X, MASK_TEST, PAX_OXY, AIL_TRIM, RUD_TRIM, AUXMAP, ALT_KNOB, CONSOLE_L, GLARE, LSA, LIGHT_KNOBS, O2_KNOBS, O2_SWITCHES, OVER, PANEL, PED, PED1, PED3, WING } from './cockpit-layout.mjs';
import { MFD_INT, MFD_KEYS, MFD_PWR, MFD_STICK } from './lib/mfd-keys.mjs';
import { FLAP_BARS, OVH_PX } from '../instruments/src/units/ovhmap.ts';

// Extras on the overhead that need no new bake. Panel fractions as in tools/overhead.mjs, column 3 (FLAP computer) and column 1 (PANEL LT knob).
const COL_W = 0.1695, colU = (i) => -0.3445 + i * 0.1731, TOP = OVER.len / 2 - 0.002;
const flapU = (f) => colU(2) + COL_W * (0.045 + 0.910 * f), flapV = (f) => TOP - 0.160 * (0.045 + 0.560 * f);
/** Quads { u0, v0, u1, v1, w, uv: [x0, y0, x1, y1] } on the overhead, w above its face; uv is the part of the cockpit page they show. */
const bars = () => {
  const [X, Y] = PAGEMAP.OVH, list = [[0.270, -1], [0.270, 1], [0.430, -1], [0.430, 1], [0.590, -1], [0.590, 1], [0.765, 0]];
  return list.map(([x, s], i) => {
    const c = flapU(x) + s * 0.0050, hw = s ? 0.0034 : 0.0040, x0 = X + FLAP_BARS.x + i * FLAP_BARS.w, y0 = Y + FLAP_BARS.y;
    return { u0: c - hw, v0: flapV(0.590), u1: c + hw, v1: flapV(0.200), w: 0.0038, uv: [(x0 + 1) / PAGE.w, y0 / PAGE.h, (x0 + FLAP_BARS.w - 1) / PAGE.w, (y0 + FLAP_BARS.h) / PAGE.h] };
  });
};
/** 16-character display of the flap computer, under its bars: the window FLPTXT of the page AUX. */
const flapText = () => { const [X, Y] = PAGEMAP.AUX, [x, y, w, h] = AUXMAP.FLPTXT; return [{ u0: flapU(0.212), v0: flapV(0.731), u1: flapU(0.843), v1: flapV(0.644), w: 0.0038, uv: [(X + x + 1) / PAGE.w, (Y + y + 1) / PAGE.h, (X + x + w - 1) / PAGE.w, (Y + y + h - 1) / PAGE.h] }]; };
/** Lights of the glareshield, drawn as cells of the window GSL of the page AUX (order: GSL_LIGHTS in instruments/src/units/aux-page.ts). */
const glareLights = () => {
  const L = [], add = (u, v, w, h) => L.push([u, v, w, h]);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) add(s * 0.120 + (k % 2 ? 0.0112 : -0.0112), k < 2 ? 0.0218 : 0.0113, 0.0210, 0.0090);
    for (const a of [-1, 1]) add(s * 0.0415 + a * 0.0108, 0.0188, 0.0205, 0.0095);
    for (const v of [0.0008, -0.0100]) add(s * 0.0300, v, 0.0200, 0.0098);
  }
  for (let k = 0; k < 4; k++) add(-0.2080 + (k % 2 ? 0.0108 : -0.0108), k < 2 ? 0.0125 : 0.0015, 0.0205, 0.0100);
  add(0.328, 0.0100, 0.0220, 0.0105); add(0.328, -0.0060, 0.0220, 0.0105); for (let k = 0; k < 4; k++) add(0.3535 + (k % 2) * 0.0130, k < 2 ? 0.0100 : 0.0000, 0.0120, 0.0090);
  const [X, Y] = PAGEMAP.AUX, [gx, gy] = AUXMAP.GSL;
  return L.map(([u, v, w, h], i) => { const c = Math.min(i, 22), x = X + gx + (c % 12) * 84, y = Y + gy + Math.floor(c / 12) * 42; return { u0: u - w / 2, v0: v - h / 2, u1: u + w / 2, v1: v + h / 2, w: 0.0047, uv: [(x + 1) / PAGE.w, (y + 1) / PAGE.h, (x + 83) / PAGE.w, (y + 41) / PAGE.h] }; });
};
/** White light of BACK-UP BATT on the main panel: the last cell of the same window. */
const backupLight = () => { const [X, Y] = PAGEMAP.AUX, [gx, gy] = AUXMAP.GSL, x = X + gx + 11 * 84, y = Y + gy + 42; return [{ u0: -0.0655, v0: 0.1206, u1: -0.0465, v1: 0.1264, w: 0.0084, uv: [(x + 1) / PAGE.w, (y + 8) / PAGE.h, (x + 83) / PAGE.w, (y + 34) / PAGE.h] }]; };
/** Lights with a window of their own on the page AUX: [window, face, u, v, width, height, height over the face]. */
const LONE = [
  ['PSTR', WING.F['-1'], -0.0400, 0.0025, 0.0155, 0.0170, 0.0085], ['PSTR', WING.F['1'], 0.0400, 0.0025, 0.0155, 0.0170, 0.0085],   // the square caps next to the mode panels
  ['LSPD', LSA.F, ...LSA.light, 0.0172, 0.0172, 0.0078], ['GPWSL', GLARE.F, 0.1972, 0.0015, 0.0205, 0.0100, 0.0047], ['BGS', GLARE.F, 0.2188, 0.0015, 0.0205, 0.0100, 0.0047],
  ['GPUA', PANEL.F, 0.0160, -0.0885, 0.0240, 0.0080, 0.0036], ['XFO', PED1.F, -0.0240, 0.1260, 0.0112, 0.0212, 0.0085],
  ...[-1, 1].flatMap((s) => [[`CAT${s < 0 ? 1 : 2}`, WING.F[String(s)], s * CAT2.u, CAT2.v, 0.0155, 0.0170, 0.0085], ['APYW', GLARE.F, s * APX.u, APX.v, APX.w - 0.0010, APX.h - 0.0010, 0.0085], [`APX${s < 0 ? 1 : 2}`, GLARE.F, s * APX.u, -APX.v, APX.w - 0.0010, APX.h - 0.0010, 0.0085],
    [`DSX${s < 0 ? 1 : 2}`, PANEL.F, PANEL_X(s) + EFSW.xfr, EFSW.v - 0.0010, 0.0105, 0.0235, 0.0036]]),
  ['APNL', PED3.F, -0.1000, 0.1515, 0.1315, 0.0044, 0.0036], ['APNR', PED3.F, 0.0315, 0.1515, 0.1315, 0.0044, 0.0036], ['APY', PED3.F, -0.1520, 0.1220, 0.0150, 0.0185, 0.0075], ['APA', PED3.F, -0.1200, 0.1220, 0.0150, 0.0185, 0.0075],
  ['APSR', PED3.F, -0.0200, 0.1350, 0.0116, 0.0101, 0.0075], ['APHB', PED3.F, -0.0200, 0.1120, 0.0116, 0.0101, 0.0075],
];
const loneQuad = ([k, , u, v, a, b, w]) => { const [X, Y] = PAGEMAP.AUX, [x, y, p, q] = AUXMAP[k]; return [{ u0: u - a / 2, v0: v - b / 2, u1: u + a / 2, v1: v + b / 2, w, uv: [(X + x + 1) / PAGE.w, (Y + y + 1) / PAGE.h, (X + x + p - 1) / PAGE.w, (Y + y + q - 1) / PAGE.h] }]; };
/** Autopilot panel of the aft pedestal: what the mouse clicks. The trim switch has DN ahead and UP behind, as drawn on it. */
const APHIT = [['AP_YAW_HIT', -0.1520, 0.1220, 0.0100, 0.0115], ['AP_ENG_HIT', -0.1200, 0.1220, 0.0100, 0.0115], ['AP_SR_HIT', -0.0200, 0.1350, 0.0085, 0.0075], ['AP_HB_HIT', -0.0200, 0.1120, 0.0085, 0.0075], ['AP_DN_HIT', 0.0200, 0.1350, 0.0115, 0.0110], ['AP_UP_HIT', 0.0200, 0.1130, 0.0115, 0.0110]];
// ELEV / AIL DISC: the red handles of the pedestal pillars slide 25 mm out [Flight controls]
const disc = (s) => ({ from: 'CK_PEDESTAL', name: s < 0 ? 'ELEV_DISC' : 'AIL_DISC', F: PED1.F, u: s * 0.1695, v: 0.122, min: 60, mine: (u, v, w) => w > -0.0005 && Math.abs(u) < 0.036 && Math.abs(v) < 0.031, sink: (w) => (w < 0.006 ? 0.028 : 0), keys: [{ out: 0, turn: 0 }, { out: 0.025, turn: 0 }] });
// STALL WARNING TEST: two red push buttons in the STALL WARNING panel of the aft pedestal
const STALL = [-0.0415, -0.0065].map((u, i) => ({ id: `STALL_TEST_${i + 1}`, u, v: 0.055 }));
/** Push button from flat faces: a square cap, one colour of the palette; the name's node is what the mouse clicks. */
const button = (g, bin, name, F, u, v, a, w, colour) => {
  const uv = [...uvOf(colour), ...uvOf(colour)], m = g.materials.findIndex((q) => q.name === 'EMB120_CkLeverPlastic'); bin = addQuads(g, bin, name, [{ u0: u - a, v0: v - a, u1: u + a, v1: v + a, w, uv }], m, F);
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([p, q], i) => { bin = addQuads(g, bin, `${name}_${i}`, [{ u0: -a, v0: 0, u1: a, v1: w, w: a, uv }], m, { at: (x, y, z = 0) => F.at(u + p * z - q * x, v + q * z + p * x, y) }); }); return bin;
};
// Engine fire handles: "squeeze and pull to shut off"
const fireHandle = (s, i) => ({ from: 'CK_GLARESHIELD', name: `FIRE_HANDLE_${i}`, F: GLARE.F, u: s * 0.120, v: -0.0120, min: 60, mine: (u, v, w) => w > 0.0008 && ((Math.abs(u) < 0.0272 && v > -0.0112 && v < 0.0127 && w > 0.0085) || Math.hypot(u, v) < 0.0074), sink: (w) => (w < 0.0090 ? 0.024 : 0), keys: [{ out: 0, turn: 0 }, { out: 0.022, turn: 0 }] });
const KNOB = { u: colU(0) + COL_W * 0.165, v: TOP - 0.252 - 0.107 * 0.195, r: 0.0140 };
const knobHit = () => [{ u0: KNOB.u - KNOB.r, v0: KNOB.v - KNOB.r, u1: KNOB.u + KNOB.r, v1: KNOB.v + KNOB.r, w: 0.0240, uv: [0, 0, 1, 1] }];
function addQuads(g, bin, name, quads, material, F = OVER.F) {
  const P = [], U = [], I = [];
  quads.forEach((q, i) => {
    P.push(...[[q.u0, q.v0], [q.u1, q.v0], [q.u1, q.v1], [q.u0, q.v1]].map(([u, v]) => D.toG(F.at(u, v, q.w)))); U.push([q.uv[0], q.uv[3]], [q.uv[2], q.uv[3]], [q.uv[2], q.uv[1]], [q.uv[0], q.uv[1]]);
    I.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
  });
  const sub = (a, b) => a.map((x, k) => x - b[k]), dir = (u, v, w) => sub(D.toG(F.at(u, v, w)), D.toG(F.at(0, 0, 0))), n = dir(0, 0, 1), t = dir(1, 0, 0), [a, b] = [sub(P[1], P[0]), sub(P[2], P[0])], cr = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  if (cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] < 0) for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]];
  const acc = (arr, type, componentType, extra = {}) => {
    while (bin.length % 4) bin = Buffer.concat([bin, Buffer.alloc(1)]);
    const raw = Buffer.from((componentType === 5123 ? Uint16Array : Float32Array).from(arr.flat()).buffer); g.bufferViews.push({ buffer: 0, byteOffset: bin.length, byteLength: raw.length, target: componentType === 5123 ? 34963 : 34962 });
    bin = Buffer.concat([bin, raw]); g.accessors.push({ bufferView: g.bufferViews.length - 1, componentType, count: arr.length, type, ...extra }); return g.accessors.length - 1;
  };
  const mm = (f) => [0, 1, 2].map((k) => Math.fround(f(...P.map((p) => p[k]))));
  const attributes = { POSITION: acc(P, 'VEC3', 5126, { min: mm(Math.min), max: mm(Math.max) }), NORMAL: acc(P.map(() => n), 'VEC3', 5126), TANGENT: acc(P.map(() => [...t, 1]), 'VEC4', 5126), TEXCOORD_0: acc(U, 'VEC2', 5126) };
  g.meshes.push({ name, primitives: [{ attributes, indices: acc(I, 'SCALAR', 5123), material, mode: 4 }] });
  g.nodes.push({ name, mesh: g.meshes.length - 1, extensions: { ASOBO_unique_id: { id: name } } }); g.scenes[g.scene ?? 0].nodes.push(g.nodes.length - 1); g.buffers[0].byteLength = bin.length;
  return bin;
}
// EMERG / PARK BRAKE handle: make-cockpit.mjs draws it as a fixed part of the pedestal (u -0.1525, v -0.100 on PED3). Its triangles leave CK_PEDESTAL for
// an animated node PARK_BRAKE that slides PULL metres out of the panel; the foot of its shaft goes behind the panel, so no gap shows when it is out.
const PULL = 0.025, HAND = { u: -0.1525, v: -0.100 };
const handle = { from: 'CK_PEDESTAL', name: 'PARK_BRAKE', F: PED3.F, ...HAND, min: 100,
  mine: (u, v, w) => w > 0.0025 && ((u > -0.0600 && u < 0.0300 && Math.abs(v) < 0.0100 && w > 0.0380 && w < 0.0540) || (Math.hypot(u, v) < 0.0050 && w < 0.0450)), sink: (w) => (w < 0.010 ? PULL + 0.004 : 0),
  // "PULL AND ROTATE": out in the first half, then a quarter turn clockwise [EST]
  keys: [{ out: 0, turn: 0 }, { out: PULL, turn: 0 }, { out: PULL, turn: 90 }] };
// The eight dimmers on the sloping ends of the glareshield, drawn as fixed pointers at `a` degrees; they turn from OFF to BRT about their own centre.
const dimmer = (k) => ({ from: 'CK_GLARESHIELD', name: k.node, F: k.F, u: k.u, v: k.v, min: 100, mine: (u, v, w) => w > 0.0015 && Math.hypot(u, v) < 0.0135, sink: () => 0, keys: [-120, -60, 0, 60, 120].map((a) => ({ out: 0, turn: a - k.a })) });
// Quadrant parts turn about the drum axis like the levers: u forward, v up, w to the right, so a positive turn swings the part forward.
const DRUM = { at: (u, v, w = 0) => [PED.drum.x + u, w, PED.drum.z + v] }, R = PED.drum.r, rad = (d) => (d * Math.PI) / 180;
const polar = (u, v) => [Math.hypot(u, v), (Math.atan2(u, v) * 180) / Math.PI];
// Gust lock: free = forward (47 deg, as drawn), LOCKED = full aft, its bar right ahead of the power levers at FLT IDLE (-4 deg).
const gust = { from: 'CK_PEDESTAL', name: 'GUST_LOCK', F: DRUM, u: 0, v: 0, min: 60, sink: () => 0, keys: [{ out: 0, turn: 0 }, { out: 0, turn: -20 }, { out: 0, turn: -40 }],
  // its click areas (u, v, w corners) move with it: aft and top of the block, aft of the bar
  touch: [[[0.124, 0.108, -0.030], [0.124, 0.108, 0.030], [0.124, 0.159, 0.030], [0.124, 0.159, -0.030]], [[0.124, 0.159, -0.030], [0.124, 0.159, 0.030], [0.160, 0.159, 0.030], [0.160, 0.159, -0.030]], [[0.123, 0.121, -0.116], [0.123, 0.121, -0.008], [0.123, 0.152, -0.008], [0.123, 0.152, -0.116]]],
  mine: (u, v, w) => (Math.abs(w) < 0.0265 && u > 0.1310 && u < 0.1562 && v > 0.1105 && v < 0.1556) || (w > -0.1145 && w < -0.0095 && u > 0.1262 && u < 0.1413 && v > 0.1228 && v < 0.1500) };
// Red feather stop of the condition levers: between FEATHER (-16 deg) and FUEL CUT (-28); released it sinks between the guides [EST].
const STOP = -9 - 13, back = (d) => [-d * Math.sin(rad(STOP)), -d * Math.cos(rad(STOP))];
const stop = { from: 'CK_PEDESTAL', name: 'FEATHER_STOP', F: DRUM, u: 0, v: 0, min: 20, sink: () => 0, keys: [{ out: 0, turn: -13 }, { out: 0, turn: -13, slide: back(0.020) }],
  mine: (u, v, w) => w > 0.0385 && w < 0.0915 && Math.abs(u + (R + 0.013) * Math.sin(rad(9))) < 0.0125 && v > 0.1710 && v < 0.1915 && polar(u, v)[0] > 0.1705, only: /Plastic/ };
const turner = (from, name, F, k, min, angles) => ({ from, name, F, u: k.u, v: k.v, min, mine: (u, v, w) => w > 0.0015 && Math.hypot(u, v) < k.r * 1.28, sink: () => 0, keys: angles.map((turn) => ({ out: 0, turn })) });
// Toggle bats: drawn leaning 16 deg up; the other position leans as much down. Frame of the bat: u = panel up, v = out of the panel, w = panel right.
const bat = (k) => ({ from: 'CK_CONSOLE_L', name: k.node, F: { at: (a, b, c = 0) => CONSOLE_L.at(k.u + c, k.v + a, 0.0045 + b) }, u: 0, v: 0, min: 40, sink: () => 0, keys: [{ out: 0, turn: -32.2 }, { out: 0, turn: 0 }],
  mine: (a, b, c) => Math.abs(c) < 0.0040 && b > 0.0012 && b < 0.0235 && Math.hypot(a - (0.0062 / 0.0215) * b, c) < 0.0042 });
const O2_BTN = { u: 0, v: -0.025, bw: 0.060, bh: 0.018 };
const o2Button = { from: 'CK_CONSOLE_L', name: 'O2_PRESS', F: CONSOLE_L, u: O2_BTN.u, v: O2_BTN.v, min: 8, sink: () => 0, keys: [{ out: 0, turn: 0 }, { out: -0.0030, turn: 0 }],
  mine: (u, v, w) => Math.abs(u) < O2_BTN.bw / 2 + 0.0003 && Math.abs(v) < O2_BTN.bh / 2 + 0.0003 && w > 0.0015 && w < 0.0085 };
const box = (u, v, a, b, w) => [{ u0: u - a, v0: v - b, u1: u + a, v1: v + b, w, uv: [0, 0, 1, 1] }];
function splitPart(g, bin, { from, name, F, u: hu, v: hv, min, mine: inside, sink, keys, only, touch }, hit) {
  const o = D.toG(F.at(hu, hv, 0)), ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([a, b, c]) => D.toG(F.at(hu + a, hv + b, c)).map((x, k) => x - o[k])), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const push = (arr, type, componentType, target, extra = {}) => {
    while (bin.length % 4) bin = Buffer.concat([bin, Buffer.alloc(1)]);
    const raw = Buffer.from((componentType === 5123 ? Uint16Array : Float32Array).from(arr.flat()).buffer); g.bufferViews.push({ buffer: 0, byteOffset: bin.length, byteLength: raw.length, ...(target ? { target } : {}) });
    bin = Buffer.concat([bin, raw]); g.accessors.push({ bufferView: g.bufferViews.length - 1, componentType, count: arr.length, type, ...extra }); return g.accessors.length - 1;
  };
  const at = (i) => { const a = g.accessors[i], v = g.bufferViews[a.bufferView]; return [(v.byteOffset ?? 0) + (a.byteOffset ?? 0), v.byteStride]; };
  const ped = g.nodes.find((n) => n.name === from), prims = []; let moved = 0;
  for (const p of g.meshes[ped.mesh].primitives) {
    if (only && !only.test(g.materials[p.material].name)) continue;
    const read = (key, n) => { const [b, st = n * 4] = at(p.attributes[key]); return (i) => Array.from({ length: n }, (_, k) => bin.readFloatLE(b + i * st + k * 4)); };
    const pos = read('POSITION', 3), rest = { NORMAL: read('NORMAL', 3), TANGENT: read('TANGENT', 4), TEXCOORD_0: read('TEXCOORD_0', 2) }, loc = (i) => { const d = pos(i).map((x, k) => x - o[k]); return ax.map((a) => dot(d, a)); };
    const mine = (i) => inside(...loc(i));
    const ia = g.accessors[p.indices], [ib] = at(p.indices); if (ia.componentType !== 5123) throw new Error(`${from}: 16-bit indices expected`);
    const stay = [], go = []; for (let k = 0; k < ia.count; k += 3) { const t = [0, 1, 2].map((j) => bin.readUInt16LE(ib + (k + j) * 2)); (t.every(mine) ? go : stay).push(...t); }
    if (!go.length) continue;
    stay.forEach((i, k) => bin.writeUInt16LE(i, ib + k * 2)); ia.count = stay.length; delete ia.min; delete ia.max; moved += go.length / 3;
    const ids = [...new Set(go)], map = new Map(ids.map((i, k) => [i, k])), P = ids.map((i) => { const [, , w] = loc(i), d = -sink(w); return pos(i).map((x, k) => x - o[k] + ax[2][k] * d); });
    const mm = (f) => [0, 1, 2].map((k) => Math.fround(f(...P.map((q) => q[k]))));
    const attributes = { POSITION: push(P, 'VEC3', 5126, 34962, { min: mm(Math.min), max: mm(Math.max) }) }; for (const [k, n] of [['NORMAL', 3], ['TANGENT', 4], ['TEXCOORD_0', 2]]) attributes[k] = push(ids.map(rest[k]), `VEC${n}`, 5126, 34962);
    prims.push({ attributes, indices: push(go.map((i) => map.get(i)), 'SCALAR', 5123, 34963), material: p.material, mode: 4 });
  }
  if (moved < min) throw new Error(`${name}: only ${moved} triangles found`);
  if (touch) {
    const sub = (a, b) => a.map((x, k) => x - b[k]), unit = (a) => a.map((x) => x / Math.hypot(...a)), Q = touch.map((q) => q.map(([a, b, c]) => [0, 1, 2].map((k) => ax[0][k] * a + ax[1][k] * b + ax[2][k] * c))), P = Q.flat(), mm = (f) => [0, 1, 2].map((k) => Math.fround(f(...P.map((q) => q[k]))));
    const nrm = Q.flatMap((q) => { const a = sub(q[1], q[0]), b = sub(q[3], q[0]), n = unit([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]); return q.map(() => n); }), tan = Q.flatMap((q) => q.map(() => [...unit(sub(q[1], q[0])), 1]));
    prims.push({ attributes: { POSITION: push(P, 'VEC3', 5126, 34962, { min: mm(Math.min), max: mm(Math.max) }), NORMAL: push(nrm, 'VEC3', 5126, 34962), TANGENT: push(tan, 'VEC4', 5126, 34962), TEXCOORD_0: push(P.map((_, i) => [i % 4 === 1 || i % 4 === 2 ? 1 : 0, i % 4 > 1 ? 1 : 0]), 'VEC2', 5126, 34962) },
      indices: push(Q.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => k + i * 4)), 'SCALAR', 5123, 34963), material: hit, mode: 4 });
  }
  const add = (id, extra) => { g.nodes.push({ name: id, ...extra, extensions: { ASOBO_unique_id: { id } } }); return g.nodes.length - 1; };
  const [U, V, N] = ax, axis = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]], len = Math.hypot(...axis);   // a positive turn is clockwise for the pilot: from up towards right
  const quat = (deg) => { const h = (-deg * Math.PI) / 360; return [...axis.map((x) => (x / len) * Math.sin(h)), Math.cos(h)]; }, place = ({ out, slide: [a, b] = [0, 0] }) => o.map((x, k) => x + N[k] * out + U[k] * a + V[k] * b);
  g.meshes.push({ name: `${name}_MESH`, primitives: prims }); const child = add(`${name}_MESH`, { mesh: g.meshes.length - 1 }), node = add(name, { translation: place(keys[0]), rotation: quat(keys[0].turn), children: [child] });
  g.scenes[g.scene ?? 0].nodes.push(node);
  const end = 100 / 24, input = push(keys.map((_, i) => (end * i) / (keys.length - 1)), 'SCALAR', 5126, 0, { min: [0], max: [Math.fround(end)] });
  const output = push(keys.map(place), 'VEC3', 5126, 0), spin = push(keys.map((k) => quat(k.turn)), 'VEC4', 5126, 0);
  g.animations.push({ name, samplers: [{ input, output, interpolation: 'LINEAR' }, { input, output: spin, interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node, path: 'translation' } }, { sampler: 1, target: { node, path: 'rotation' } }] });
  g.buffers[0].byteLength = bin.length; console.log(`${name}: ${moved} triangles, materials ${prims.map((p) => g.materials[p.material].name)}`);
  return bin;
}
for (const name of ['EMB120ER_INTERIOR', 'EMB120ER_INTERIOR_LOD1']) {
  const file = join(process.argv[2], 'model', name), g = JSON.parse(readFileSync(`${file}.gltf`, 'utf8')); let bin = readFileSync(`${file}.bin`);
  if (g.materials.some((m) => m.name === PAGE.texture)) { console.log(`${name}: already on one page`); continue; }
  const page = g.materials.findIndex((m) => m.name.startsWith('$EMB120_')), done = new Set(), seen = new Set();
  for (const mesh of g.meshes) for (const p of mesh.primitives) {
    const id = /^\$EMB120_(.+)/.exec(g.materials[p.material].name)?.[1]; if (!id) continue;
    const r = PAGEMAP[id]; if (!r) throw new Error(`${name}: no place for ${id}`);
    const i = p.attributes.TEXCOORD_0, a = g.accessors[i], v = g.bufferViews[a.bufferView]; if (a.componentType !== 5126 || done.has(i)) throw new Error(`${name} ${mesh.name}: unexpected texture coordinates`);
    done.add(i); seen.add(id);
    for (let k = 0, o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0); k < a.count; k++, o += v.byteStride ?? 8) {
      const [s, t] = [bin.readFloatLE(o), bin.readFloatLE(o + 4)]; if (s < -1e-4 || s > 1.0001 || t < -1e-4 || t > 1.0001) throw new Error(`${name} ${mesh.name}: coordinates outside its page`);
      bin.writeFloatLE((r[0] + s * r[2]) / PAGE.w, o); bin.writeFloatLE((r[1] + t * r[3]) / PAGE.h, o + 4);
    }
    delete a.min; delete a.max; p.newMat = true;
  }
  if (seen.size !== Object.keys(PAGEMAP).length) throw new Error(`${name}: ${seen.size} screens, not ${Object.keys(PAGEMAP).length}`);
  // the old screen materials leave; "Collision" makes the page touchable (all of it, now that it is one)
  const keep = g.materials.map((m, i) => (i === page || !m.name.startsWith('$EMB120_') ? i : -1)).filter((i) => i >= 0), mats = keep.map((i) => g.materials[i]);
  mats[keep.indexOf(page)] = { name: PAGE.texture, emissiveFactor: [1, 1, 1], extensions: { ASOBO_tags: { tags: ['Collision'] } } };
  for (const mesh of g.meshes) for (const p of mesh.primitives) { p.material = keep.indexOf(p.newMat ? page : p.material); delete p.newMat; }
  g.materials = mats;
  // legends lit from behind (tools/make-cockpit.mjs draws the map; the PANEL LT knob drives it, make-cfgs.mjs)
  g.images.push({ uri: '../texture/EMB120_COCKPIT_EMIS.PNG' }); g.textures.push({ ...g.textures[0], source: g.images.length - 1 });
  for (const m of mats) if (m.name === 'EMB120_CkAtlas' || m.name === 'EMB120_CkKeys') { m.emissiveTexture = { index: g.textures.length - 1 }; m.emissiveFactor = [0, 0, 0]; }
  bin = addQuads(g, bin, 'SCREEN_OVH_FLAP', bars(), mats.findIndex((m) => m.name === PAGE.texture));
  bin = addQuads(g, bin, 'SCREEN_AUX_FLP', flapText(), mats.findIndex((m) => m.name === PAGE.texture));
  bin = addQuads(g, bin, 'SCREEN_AUX_GSL', glareLights(), mats.findIndex((m) => m.name === PAGE.texture), GLARE.F);
  bin = addQuads(g, bin, 'SCREEN_AUX_BKB', backupLight(), mats.findIndex((m) => m.name === PAGE.texture), PANEL.F);
  LONE.forEach((q, i) => { bin = addQuads(g, bin, `SCREEN_AUX_L${i}`, loneQuad(q), mats.findIndex((m) => m.name === PAGE.texture), q[1]); });
  const hit = mats.findIndex((m) => m.name === 'EMB120_CkHitbox'); if (hit >= 0) {
    for (const [id, u, v, a, b] of APHIT) bin = addQuads(g, bin, id, box(u, v, a, b, 0.0165), hit, PED3.F);
    bin = splitPart(g, bin, turner('CK_PEDESTAL', 'AP_TURN', PED3.F, AP_TURN, 60, [-60, 0, 60])); bin = addQuads(g, bin, 'AP_TURN_KNOB', box(AP_TURN.u, AP_TURN.v, 0.0175, 0.0175, 0.0240), hit, PED3.F);
    for (const [k, u] of CHPK.knobs) { bin = addQuads(g, bin, `DCP_KNOB_${k}`, box(u, CHPK.v, 0.0135, 0.0135, 0.0240), hit, PED3.F); bin = addQuads(g, bin, `DCP_HIT_${k}P`, box(u, CHPK.v, 0.0062, 0.0062, 0.0275), hit, PED3.F); }
    for (const [k, u, v] of CHPK.keys) bin = addQuads(g, bin, `DCP_HIT_${k}`, box(u, v, 0.0072, 0.0062, 0.0125), hit, PED3.F);
    for (const s of [-1, 1]) { bin = addQuads(g, bin, `AP_XFR${s < 0 ? 'L' : 'R'}_HIT`, box(s * APX.u, -APX.v, 0.0058, 0.0080, 0.0125), hit, GLARE.F); bin = addQuads(g, bin, `CAT2_HIT_${s < 0 ? 1 : 2}`, box(s * CAT2.u, CAT2.v, 0.0085, 0.0092, 0.0125), hit, WING.F[String(s)]); }
    bin = addQuads(g, bin, 'ATTMON_HIT', box(0.2750, 0.002, 0.0080, 0.0080, 0.0160), hit, GLARE.F);
    bin = addQuads(g, bin, 'PANEL_LT_HIT', knobHit(), hit); bin = splitPart(g, bin, handle); bin = breakerNodes(g, bin);
    for (const [s, i] of [[-1, 1], [1, 2]]) { bin = splitPart(g, bin, fireHandle(s, i)); bin = addQuads(g, bin, `FIRE_HANDLE_${i}_HIT`, box(s * 0.120, -0.0113, 0.028, 0.0125, 0.0315), hit, GLARE.F); }
    for (const s of [-1, 1]) { const q = disc(s); bin = splitPart(g, bin, q); bin = addQuads(g, bin, `${q.name}_HIT`, box(q.u, q.v, s < 0 ? 0.0135 : 0.032, s < 0 ? 0.029 : 0.0135, 0.0425), hit, PED1.F); }
    {   // keys of the MFD; the joystick as four areas, up, down, left and right of its middle
      const c = UNITS.find((u) => u.id === 'MFD').u, k = (id, u, v, r, q, w) => { bin = addQuads(g, bin, `MFD_HIT_${id}`, box(c + u, v, r, q, w), hit, PANEL.F); }, J = MFD_STICK;
      for (const [id, , u, v] of MFD_KEYS) k(id, u, v, 0.0052, 0.0052, 0.0165); k('PWR', MFD_PWR.u, MFD_PWR.v, 0.0048, 0.0040, 0.0165); k('INT', MFD_INT.u, MFD_INT.v, 0.0048, 0.0040, 0.0200);
      for (const [id, du, dv, a, b] of [['JU', 0, 0.0052, 0.0072, 0.0026], ['JD', 0, -0.0052, 0.0072, 0.0026], ['JL', -0.0038, 0, 0.0034, 0.0024], ['JR', 0.0038, 0, 0.0034, 0.0024]]) k(id, J.u + du, J.v + dv, a, b, 0.0225);
    }
    bin = addQuads(g, bin, 'BAG_TEST_HIT', box(0.302, 0.002, 0.0080, 0.0080, 0.0170), hit, GLARE.F);
    bin = addQuads(g, bin, 'LS_TEST_HIT', box(...LSA.test, 0.0130, 0.0130, 0.0160), hit, LSA.F);
    bin = addQuads(g, bin, 'GPWS_TEST_HIT', box(0.1972, 0.0015, 0.0100, 0.0050, 0.0085), hit, GLARE.F); bin = addQuads(g, bin, 'GS_INH_HIT', box(0.2188, 0.0015, 0.0100, 0.0050, 0.0085), hit, GLARE.F);
    for (const [q, x] of [['L', -0.712], ['R', 0.718]]) { bin = addQuads(g, bin, `CAB_CALL_${q}`, box(x + 0.045, -0.0125, 0.0068, 0.0054, 0.0095), hit, PANEL.F); bin = addQuads(g, bin, `ATD_CALL_${q}`, box(x + 0.0588, -0.0850, 0.0055, 0.0055, 0.0145), hit, PANEL.F); }
    // pressurization on the aft pedestal: PRESS SYS switch (AUTO, MAN, DUMP), DN / UP knob, cabin altitude and rate knobs at the corners of the selector
    bin = splitPart(g, bin, { ...bat({ node: 'PRESS_SYS', u: -0.1435, v: 0.001 }), from: 'CK_PEDESTAL', F: { at: (a, b, c = 0) => PED3.F.at(-0.1435 + c, 0.001 + a, 0.0045 + b) }, keys: [{ out: 0, turn: 0 }, { out: 0, turn: -16.1 }, { out: 0, turn: -32.2 }] });
    for (const [k, y] of [['U', 0.006], ['D', -0.008]]) bin = addQuads(g, bin, `PRESS_SYS_HIT_${k}`, box(-0.1435, y, 0.0100, 0.0070, 0.0290), hit, PED3.F);
    for (const [id, x] of [['PRESS_DN_HIT', -0.1610], ['PRESS_UP_HIT', -0.1440]]) bin = addQuads(g, bin, id, box(x, -0.040, 0.0082, 0.0160, 0.0240), hit, PED3.F);
    bin = addQuads(g, bin, 'PRESS_ALT_HIT', box(-0.0535, -0.1275, 0.0070, 0.0070, 0.0170), hit, PED3.F); bin = addQuads(g, bin, 'PRESS_RATE_HIT', box(-0.1165, -0.1275, 0.0060, 0.0060, 0.0170), hit, PED3.F);
    for (const b of STALL) bin = button(g, bin, b.id, PED3.F, b.u, b.v, 0.0085, 0.0090, 'ckRed');
    for (const k of LIGHT_KNOBS) {
      bin = splitPart(g, bin, dimmer(k)); const r = 0.0150;
      bin = addQuads(g, bin, `${k.node}_HIT`, [{ u0: k.u - r, v0: k.v - r, u1: k.u + r, v1: k.v + r, w: 0.0240, uv: [0, 0, 1, 1] }], hit, k.F);
    }
    for (const [id, u, v, r] of [['FLP_RST_HIT', 0.130, 0.285, 0.0068], ['FLP_CFD_HIT', 0.130, 0.530, 0.0068], ['FLP_BIT_HIT', 0.130, 0.775, 0.0068], ['FLP_BRT_HIT', 0.925, 0.500, 0.0075]])
      bin = addQuads(g, bin, id, [{ u0: flapU(u) - r, v0: flapV(v) - r, u1: flapU(u) + r, v1: flapV(v) + r, w: 0.0100, uv: [0, 0, 1, 1] }], hit);
    bin = splitPart(g, bin, gust, hit); bin = splitPart(g, bin, stop);
    {   // the stop's click area stays above the guides, so it can be reached when the stop is down
      const T = { at: (u, v, w) => { const a = rad(STOP) + v / 0.197; return DRUM.at((0.197 + w) * Math.sin(a), (0.197 + w) * Math.cos(a), u); } };
      bin = addQuads(g, bin, 'FEATHER_STOP_HIT', box(0.065, 0, 0.028, 0.013, 0), hit, T);
    }
    { const [a, b] = TOTALIZER.fctn, [u, v] = TOTALIZER.knob; bin = addQuads(g, bin, 'TOT_FCTN_HIT', box(a, b, 0.0045, 0.0045, 0.0110), hit, PED1.F); bin = addQuads(g, bin, 'TOT_KNOB_HIT', box(u, v, 0.0078, 0.0072, 0.0180), hit, PED1.F); }
    bin = splitPart(g, bin, turner('CK_GLARESHIELD', 'ALT_KNOB', GLARE.F, ALT_KNOB, 100, [0, 90, 180, 270, 360])); bin = addQuads(g, bin, 'ALT_KNOB_HIT', box(ALT_KNOB.u, ALT_KNOB.v, 0.0095, 0.0095, 0.0190), hit, GLARE.F);
    for (const k of O2_KNOBS) { bin = splitPart(g, bin, turner('CK_CONSOLE_L', k.node, CONSOLE_L, k, 100, [-135, -67.5, 0, 67.5, 135])); bin = addQuads(g, bin, `${k.node}_HIT`, box(k.u, k.v, 0.017, 0.017, 0.0220), hit, CONSOLE_L); }
    bin = splitPart(g, bin, { ...turner('CK_CONSOLE_R', PAX_OXY.node, PAX_OXY.F, PAX_OXY, 60, [-46, -23, 0, 23, 46]), mine: (u, v, w) => w > 0.0032 && Math.hypot(u, v) < PAX_OXY.r * 1.2 }); bin = addQuads(g, bin, 'PAX_OXY_HIT', box(PAX_OXY.u, PAX_OXY.v, 0.019, 0.019, 0.0260), hit, PAX_OXY.F);
    for (const k of MASK_TEST) bin = addQuads(g, bin, `${k.node}_HIT`, box(k.u, k.v, 0.0125, 0.034, 0.0530), hit, k.F);
    for (const k of O2_SWITCHES) { bin = splitPart(g, bin, bat(k)); bin = addQuads(g, bin, `${k.node}_HIT`, box(k.u, k.v, 0.012, 0.014, 0.0280), hit, CONSOLE_L); }
    {   // trim wheels: ten turns of the hand from stop to stop would hide where they stand, so frame 0..100 is three quarters of a turn [EST]
      const T = [-135, -67.5, 0, 67.5, 135], wheel = (name, F, k, w0) => ({ ...turner('CK_PEDESTAL', name, F, k, 100, T), mine: (u, v, w) => w > w0 && Math.hypot(u, v) < k.r * 1.03 });
      bin = splitPart(g, bin, wheel('RUD_TRIM', PED3.F, RUD_TRIM, 0.0025)); bin = addQuads(g, bin, 'RUD_TRIM_HIT', box(RUD_TRIM.u, RUD_TRIM.v, 0.042, 0.042, 0.0245), hit, PED3.F);
      bin = splitPart(g, bin, wheel('AIL_TRIM', AIL_TRIM.F, AIL_TRIM, 0.0052)); bin = addQuads(g, bin, 'AIL_TRIM_HIT', box(AIL_TRIM.u, AIL_TRIM.v, 0.036, 0.036, 0.0350), hit, AIL_TRIM.F);
    }
    bin = splitPart(g, bin, o2Button); bin = addQuads(g, bin, 'O2_PRESS_HIT', box(O2_BTN.u, O2_BTN.v, 0.031, 0.010, 0.0100), hit, CONSOLE_L);
    bin = addQuads(g, bin, 'PARK_BRAKE_HIT', [{ u0: HAND.u - 0.060, v0: HAND.v - 0.016, u1: HAND.u + 0.032, v1: HAND.v + 0.016, w: 0.078, uv: [0, 0, 1, 1] }], hit, PED3.F);
  }
  // Isolate EMB120_CkAtlas into dedicated *_EMIS child nodes so ASOBO_GT_Material_Emissive_Code never illuminates non-atlas primitives (walls, hood, handles, switches).
  const atlasIdx = mats.findIndex((m) => m.name === 'EMB120_CkAtlas');
  for (const base of ['CK_CONSOLE_L', 'CK_CONSOLE_R', 'CK_GLARESHIELD', 'CK_MAIN_PANEL', 'CK_OVERHEAD', 'CK_PEDESTAL', 'OV_APUSOV_LID_MESH', 'OV_EMERG_LID_MESH', 'OV_FTHR1_LID_MESH', 'OV_FTHR2_LID_MESH', 'OV_FLPOVR_LID_MESH']) {
    const ni = g.nodes.findIndex((n) => n.name === base); if (ni < 0 || g.nodes[ni].mesh === undefined) continue;
    const mesh = g.meshes[g.nodes[ni].mesh], em = mesh.primitives.filter((p) => p.material === atlasIdx), rest = mesh.primitives.filter((p) => p.material !== atlasIdx);
    if (!em.length) continue;
    const emName = `${base}_EMIS`;
    if (rest.length) mesh.primitives = rest; else delete g.nodes[ni].mesh;
    g.meshes.push({ name: emName, primitives: em });
    g.nodes.push({ name: emName, mesh: g.meshes.length - 1, extensions: { ASOBO_unique_id: { id: emName } } });
    (g.nodes[ni].children ??= []).push(g.nodes.length - 1);
  }
  writeFileSync(`${file}.bin`, bin); writeFileSync(`${file}.gltf`, JSON.stringify(g)); console.log(`${name}: ${seen.size} screens on one page`);
}
