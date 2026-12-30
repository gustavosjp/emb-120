// EMB-120ER cockpit, all clean hard-surface geometry (no AI mesh within reach of the pilots' eyes): main panel with real cut-outs,
// glareshield, pedestal, quadrant, ram's-horn yokes, pedals, seats, overhead with switches and breakers, window trims and an inner
// lining that follows the skin and hides the raw exterior mesh. Also draws the 4096 px atlas with the legends, dials and placards.
//
// Writes <sim>/model/EMB120ER_INTERIOR.gltf (LOD0) and EMB120ER_INTERIOR_LOD1.gltf (without the small hardware), and
// <preview>/cockpit.png (the atlas; gerar.ps1 copies it into texture\). Node names used by EMB120ER_INTERIOR.xml are kept.
// Usage: node tools/make-cockpit.mjs <SimObjects\...\EMB120ER dir> <preview dir>     (after apply-tripo-model.mjs)
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
import * as D from './dims.mjs';
import { Gltf, quatAxis, add, sub, cross, norm, dot } from './lib/gltf.mjs';
import { PALETTE, uvOf, writePng } from './lib/palette.mjs';
import { Solid, addSolid, rectL, circL, octL } from './lib/solid.mjs';
import { drawFmc } from './fmc.mjs';
import { drawOverhead, GAUGES, SWITCHES, ANNS } from './overhead.mjs';
import { APU_MASTER, SWITCH_LOGIC, PUSH } from './overhead-switches.mjs';
import { OVH_LIGHTS, OVH_PX, CELL } from '../instruments/src/units/ovhmap.ts';
import { TOTALIZER, APX, CAT2, EFSW, PANEL_X, FF, PAX_OXY, AIL_TRIM, RUD_TRIM, FLAP, LSA, UNITS, auxUv, RADIOS, PANEL, GLARE, WING, PED, PED1, PED3, CDU, OVER, BREAK, faceFrame, corners } from './cockpit-layout.mjs';
import { MFD_INT, MFD_KEYS, MFD_PWR, MFD_STICK } from './lib/mfd-keys.mjs';
import { boardHalf } from './breakers.mjs';
import { CKDOOR, DOOR_AT, SLIDE } from './lib/cockpit-openings.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const [, , simDir, previewDir] = process.argv;
if (!simDir || !previewDir) { console.error('Usage: node tools/make-cockpit.mjs <simDir> <previewDir>'); process.exit(2); }
const FL = D.FLOOR_Z, lerp = (a, b, t) => a + (b - a) * t, C = (n) => uvOf(n);

// ---- exterior skin: half width at (x, z), and the windshield openings -------------------------------------------------------------
const extDoc = JSON.parse(readFileSync(join(previewDir, 'EMB120ER.gltf'), 'utf8')), extBin = readFileSync(join(previewDir, 'EMB120ER.bin'));
function extMesh(name) {
  const p = extDoc.meshes[extDoc.nodes.find((n) => n.name === name).mesh].primitives[0];
  const get = (i, w) => { const a = extDoc.accessors[i], v = extDoc.bufferViews[a.bufferView], o = extBin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0), T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType]; return new T(extBin.buffer.slice(o, o + a.count * w * T.BYTES_PER_ELEMENT)); };
  return { P: get(p.attributes.POSITION, 3), I: get(p.indices, 1) };
}
const hull = extMesh('TRIPO_FUSELAGE');
const hullCache = new Map();
/** Half width of the skin at A-frame (x, z), smaller of both sides. */
function halfW(x, z) {
  const key = `${x.toFixed(3)},${z.toFixed(3)}`; if (hullCache.has(key)) return hullCache.get(key);
  const best = [9, 9], { P, I } = hull;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;   // intersect the line (y free) with the triangle projected on (z = gY, x = gZ)
    const [y0, x0, y1, x1, y2, x2] = [P[a + 1], P[a + 2], P[b + 1], P[b + 2], P[c + 1], P[c + 2]];
    if (Math.max(x0, x1, x2) < x || Math.min(x0, x1, x2) > x || Math.max(y0, y1, y2) < z || Math.min(y0, y1, y2) > z) continue;
    const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2); if (Math.abs(d) < 1e-14) continue;
    const l0 = ((y1 - y2) * (x - x2) + (x2 - x1) * (z - y2)) / d, l1 = ((y2 - y0) * (x - x2) + (x0 - x2) * (z - y2)) / d, l2 = 1 - l0 - l1;
    if (l0 < -1e-6 || l1 < -1e-6 || l2 < -1e-6) continue;
    const g = l0 * P[a] + l1 * P[b] + l2 * P[c], s = g > 0 ? 0 : 1; best[s] = Math.min(best[s], Math.abs(g));
  }
  const r = Math.min(...best); hullCache.set(key, r); return r;
}

// ---- inner lining: the skin in polar form around the axis y = 0, z = AXZ, smoothed, with the panes cut out ----
const AXZ = 0.25, SX = 84, ST = 210, XB = 4.195, XS = Array.from({ length: SX }, (_, i) => lerp(XB, 6.16, i / (SX - 1)));
const PANES = ['TRIPO_GLASS_FRONT_L', 'TRIPO_GLASS_FRONT_R', 'TRIPO_GLASS_SIDE_L', 'TRIPO_GLASS_SIDE_R'].map((n) => ({ n, ...extMesh(n) }));
const thetaOf = (k) => lerp(-140, 140, k / (ST - 1)) * (Math.PI / 180);   // from straight up, positive to the right (A-frame y)
/** Radius of the ceiling lining round the overhead: 4 mm behind the plane of the panel, then a fall of 24 degrees from its edge (measured: two frames of the real cockpit, camera solved from the breaker grid; stencil 6 to 9 cm and hatch 11 cm below the plane of the board). */
/** The breaker board at x (A-frame): row position, and its half width there. */
const boardRow = (x) => ((5.085 - x) / Math.cos((12 * Math.PI) / 180) - 0.385) / 0.05, boardEdge = (x) => boardHalf(boardRow(x));
/** Where the lining starts to fall: at the edge of the board, and a little inside it where the board narrows, so that it covers the corner of the plate. */
const liningEdge = (x) => boardEdge(x) + lerp(0.004, -0.011, Math.max(0, Math.min(1, (boardRow(x) - 4.4) / 0.6)));
function ceilingR(x, t, k = 0.45) {
  if (Math.cos(t) < 0.2) return Infinity;
  const xf = 5.085, tan = Math.tan((12 * Math.PI) / 180), z = 0.959 + (xf - Math.min(x, xf)) * tan - Math.max(0, x - xf) * 0.10, s = Math.abs(Math.sin(t)), c = Math.cos(t);
  return Math.min((z - AXZ) / c, (z - AXZ + k * liningEdge(x)) / (c + k * s));
}
/** The point p (A-frame) moved radially onto the ceiling lining, c inside it. */
function snug(p, c) { const R = (build.R ||= skinRadii()), fx = Math.min(SX - 1.001, Math.max(0, ((p[0] - XS[0]) / (XS[SX - 1] - XS[0])) * (SX - 1))), th = Math.atan2(p[1], p[2] - AXZ), fk = Math.min(ST - 1.001, Math.max(0, (((th * 180) / Math.PI + 140) / 280) * (ST - 1))), i = Math.floor(fx), k = Math.floor(fk), r = lerp(lerp(R[i][k], R[i][k + 1], fk - k), lerp(R[i + 1][k], R[i + 1][k + 1], fk - k), fx - i) - c; return [p[0], r * Math.sin(th), AXZ + r * Math.cos(th)]; }
function skinRadii() {
  const tris = [hull, extMesh('WINDOW_FRAMES'), ...PANES], R = XS.map((x) => {
    const row = new Array(ST).fill(Infinity);
    for (const { P, I } of tris) for (let t = 0; t < I.length; t += 3) {
      const q = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], s = q.map((i) => P[i + 2] - x); if (Math.min(...s) > 0 || Math.max(...s) < 0) continue;
      const pt = []; for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) if (s[a] * s[b] < 0) { const f = s[a] / (s[a] - s[b]); pt.push([-lerp(P[q[a]], P[q[b]], f), lerp(P[q[a] + 1], P[q[b] + 1], f) - AXZ]); }
      if (pt.length < 2) continue;
      const a0 = Math.atan2(pt[0][0], pt[0][1]), a1 = Math.atan2(pt[1][0], pt[1][1]); if (Math.abs(a0 - a1) > 1) continue;
      const step = (280 / (ST - 1)) * (Math.PI / 180), k0 = Math.ceil((Math.min(a0, a1) - thetaOf(0)) / step - 1e-6), k1 = Math.floor((Math.max(a0, a1) - thetaOf(0)) / step + 1e-6);
      for (let k = Math.max(0, k0); k <= Math.min(ST - 1, k1); k++) { const f = Math.abs(a1 - a0) < 1e-9 ? 0 : (thetaOf(k) - a0) / (a1 - a0), r = Math.hypot(lerp(pt[0][0], pt[1][0], f), lerp(pt[0][1], pt[1][1], f)); if (r > 0.12) row[k] = Math.min(row[k], r); }
    }
    return row;
  });
  for (const r of R) for (let k = 0; k < ST; k++) if (r[k] === Infinity) { let a = k, b = k; while (a >= 0 && r[a] === Infinity) a--; while (b < ST && r[b] === Infinity) b++; const va = a >= 0 ? r[a] : r[b], vb = b < ST ? r[b] : r[a]; const w = b === a ? 0 : (k - Math.max(a, 0)) / Math.max(1, b - Math.max(a, 0)); r[k] = lerp(va, vb ?? va, w); }
  // smoothed, but never outside the skin; next to a pane it hugs the skin, so the window trim covers its stepped edge
  const win = (f) => (M) => M.map((r, i) => r.map((_, k) => { const v = []; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) v.push(M[Math.min(SX - 1, Math.max(0, i + a))][Math.min(ST - 1, Math.max(0, k + b))]); return f(v); }));
  let M = R; for (let n = 0; n < 6; n++) M = win((v) => v.reduce((a, b) => a + b) / v.length)(M);
  const edge = PANES.flatMap((q) => paneLoop(q));
  skinRadii.raw = R;
  const gap = (i, k) => { const t = thetaOf(k), P = [-R[i][k] * Math.sin(t), AXZ + R[i][k] * Math.cos(t), XS[i]]; let d = 9; for (const e of edge) d = Math.min(d, Math.hypot(e[0] - P[0], e[1] - P[1], e[2] - P[2])); return d; };
  // slope of the lining at each station: over a window it runs straight from the board to the trim, with no trough before it
  const fall = R.map((r, i) => { const x = XS[i], e = liningEdge(x), z0 = AXZ + ceilingR(x, 0); let best = 0.45; for (let k = 0; k < ST; k++) { const t = thetaOf(k); if (t < 0.35 || t > 1.35) continue; if (gap(i, k) > 0.048) continue; const y = r[k] * Math.sin(t), z = AXZ + r[k] * Math.cos(t) - 0.004; if (y > e + 0.06) best = Math.min(best, Math.max(0.05, (z0 - z) / (y - e))); break; } return best; });
  const lo3 = fall.map((_, i) => Math.min(...fall.slice(Math.max(0, i - 1), i + 2))); let K = lo3; for (let n = 0; n < 8; n++) K = K.map((v, i) => (K[Math.max(0, i - 1)] + 2 * v + K[Math.min(SX - 1, i + 1)]) / 4);
  if (process.env.FALL) console.log(K.map((v, i) => `${XS[i].toFixed(2)}:${v.toFixed(2)}`).join(' '));
  const out = M.map((r, i) => r.map((v, k) => {
    const t = thetaOf(k), P = [-R[i][k] * Math.sin(t), AXZ + R[i][k] * Math.cos(t), XS[i]]; let d = 9; for (const e of edge) d = Math.min(d, Math.hypot(e[0] - P[0], e[1] - P[1], e[2] - P[2]));
    const f = Math.min(1, Math.max(0, (d - 0.050) / 0.060)), g = f * f * (3 - 2 * f); let low = R[i][k]; if (d > 0.030) for (let a = -1; a <= 1; a++) for (let b = -2; b <= 2; b++) low = Math.min(low, R[Math.min(SX - 1, Math.max(0, i + a))][Math.min(ST - 1, Math.max(0, k + b))] - 0.004); if (d < 0.075) low = Math.max(low, R[i][k] - 0.010);   // between two rows the hull can dip below both
    // room for the cup of the forward door's outside control panel (lib/main-door.mjs CP, 4 cm deep): the lining stood in front of its plate, a black disc from outside
    const c = P[0] > 0 ? Math.max(0, Math.min(1, (0.17 - Math.hypot(P[1] + 0.45, XS[i] - 4.73)) / 0.06)) : 0;
    // the real lining comes down to the edge of the overhead, which lies flush in it, no box hanging under the ceiling
    const near = Math.max(0, Math.min(1, (d - 0.035) / lerp(0.070, 0.022, Math.min(1, (0.45 - K[i]) / 0.08)))), top = ceilingR(XS[i], t, K[i]);
    low = Math.min(low, lerp(low, Math.min(low, top), near * near * (3 - 2 * near)));
    return Math.min(low, lerp(R[i][k] - 0.004, Math.min(v, R[i][k]) - (Math.abs(t) > 1.35 ? 0.020 : 0.010), g)) - 0.050 * c * c * (3 - 2 * c);
  }));
  // the post between front and side window: narrow, near both trims at once, so it took over every step of the skin's edge; one calm surface just inside it
  const [EF, ES] = [/FRONT/, /SIDE/].map((q) => PANES.filter((p) => q.test(p.n)).flatMap((p) => paneLoop(p))), dist = (E, P) => { let d = 9; for (const e of E) d = Math.min(d, Math.hypot(e[0] - P[0], e[1] - P[1], e[2] - P[2])); return d; };
  const post = out.map((r, i) => r.map((v, k) => { const t = thetaOf(k), P = [-R[i][k] * Math.sin(t), AXZ + R[i][k] * Math.cos(t), XS[i]]; const a = dist(EF, P), b = dist(ES, P), e = Math.max(0, Math.min(1, (Math.min(a, b) - 0.036) / 0.030)); return e * Math.max(0, Math.min(1, (0.21 - Math.max(a, b)) / 0.05)); }));   // 0 under the trims, whose edge must stay in front
  const near = (A, i, k, a, b) => { let m = 0, n = 0; for (let p = -a; p <= a; p++) for (let q = -b; q <= b; q++) { m += A[Math.min(SX - 1, Math.max(0, i + p))][Math.min(ST - 1, Math.max(0, k + q))]; n++; } return m / n; };
  let A = out; for (let n = 0; n < 30; n++) A = A.map((r, i) => r.map((v, k) => (post[i][k] > 0 ? lerp(out[i][k], near(A, i, k, 1, 1), post[i][k]) : v)));
  const post2 = out.map((r, i) => r.map((v, k) => (post[i][k] > 0 ? Math.min(R[i][k] - 0.002, A[i][k]) : v)));
  // along the trims the skin's edge comes in steps; the lining goes under the trim in one even line
  const all = [...EF, ...ES], band = R.map((r, i) => r.map((_, k) => { const t = thetaOf(k), d = dist(all, [-R[i][k] * Math.sin(t), AXZ + R[i][k] * Math.cos(t), XS[i]]); return Math.max(0, Math.min(1, (0.095 - d) / 0.025)); }));
  let Q = post2; for (let n = 0; n < 5; n++) Q = Q.map((r, i) => r.map((v, k) => (band[i][k] > 0 ? near(Q, i, k, 1, 1) : v)));
  return post2.map((r, i) => r.map((v, k) => (band[i][k] > 0 ? lerp(v, Math.min(Q[i][k] + 0.0015, R[i][k] + 0.004), band[i][k]) : v)));
}

// ---- atlas ---------------------------------------------------------------------------------------------------------------------------
const AT = 4096, svg = [], hsvg = [];   // hsvg: height (grey 128 = face level), turned into the normal map by bl/textures.py
// slate blue-grey of the real panels
const COL = { ovhd: '#55606a', panel: '#56626c', strip: '#55616a', bezel: '#3d454c', plate: '#63707a', glare: '#1e1f22', console: '#4e5962', black: '#111214', white: '#e6e6e0', dim: '#b9bdc0', amber: '#ce881c', red: '#b0201a', green: '#2c8c46', face: '#0c0d0f' };
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
class Face {
  constructor(F, u0, v0, u1, v1, X, Y, ppm, bg) {
    Object.assign(this, { F, u0, v0, u1, v1, X, Y, ppm, hw: [] });
    this.uv = (u, v) => { const [x, y] = this.px(u, v); return [x / AT, y / AT]; };
    const m = 8; svg.push(`<rect x="${X - m}" y="${Y - m}" width="${(u1 - u0) * ppm + 2 * m}" height="${(v1 - v0) * ppm + 2 * m}" fill="${bg}"/>`);
  }
  px(u, v) { return [this.X + (u - this.u0) * this.ppm, this.Y + (this.v1 - v) * this.ppm]; }
  draw(s) { svg.push(s); }
  hrect(u0, v0, u1, v1, g, r = 0.001, stroke = null, sw = 0.0006) { const [x, y] = this.px(u0, v1), k = this.ppm; hsvg.push(`<rect x="${x}" y="${y}" width="${(u1 - u0) * k}" height="${(v1 - v0) * k}" rx="${r * k}" fill="${stroke === null ? `rgb(${g},${g},${g})` : 'none'}"${stroke === null ? '' : ` stroke="rgb(${g},${g},${g})" stroke-width="${sw * k}"`}/>`); }
  hcirc(u, v, r, g) { const [x, y] = this.px(u, v); hsvg.push(`<circle cx="${x}" cy="${y}" r="${r * this.ppm}" fill="rgb(${g},${g},${g})"/>`); }
  hline(u0, v0, u1, v1, g, w) { const [a, b] = this.px(u0, v0), [c, d] = this.px(u1, v1); hsvg.push(`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="rgb(${g},${g},${g})" stroke-width="${w * this.ppm}" stroke-linecap="round"/>`); }
  /** Panel joint: a dark groove. */
  groove(u0, v0, u1, v1, w = 0.0014) { this.line(u0, v0, u1, v1, '#16181b', w); this.hline(u0, v0, u1, v1, 40, w * 1.3); }
  /** White mimic line around a group, broken by its title (as on the real overhead). */
  mimic(u0, v0, u1, v1, title = null, { h = 0.0030, r = 0.005, w = 0.0005, bg = COL.ovhd, col = '#c3c7c8' } = {}) {
    this.rect(u0, v0, u1, v1, 'none', { r, stroke: col, sw: w });
    if (title) { const t = title.length * h * 0.80 / 2 + 0.0015, m = (u0 + u1) / 2; this.rect(m - t, v1 - 0.0012, m + t, v1 + 0.0012, bg, { r: 0 }); this.text(m, v1, title, h); }
    return this;
  }
  rect(u0, v0, u1, v1, fill, { r = 0.002, stroke = null, sw = 0.0008, op = 1 } = {}) { const [x, y] = this.px(u0, v1), k = this.ppm; this.draw(`<rect x="${x}" y="${y}" width="${(u1 - u0) * k}" height="${(v1 - v0) * k}" rx="${r * k}" fill="${fill}" opacity="${op}"${stroke ? ` stroke="${stroke}" stroke-width="${sw * k}"` : ''}/>`); }
  circle(u, v, r, fill, stroke = 'none', sw = 0) { const [x, y] = this.px(u, v), k = this.ppm; this.draw(`<circle cx="${x}" cy="${y}" r="${r * k}" fill="${fill}" stroke="${stroke}" stroke-width="${sw * k}"/>`); }
  line(u0, v0, u1, v1, col = COL.white, w = 0.0008) { const [a, b] = this.px(u0, v0), [c, d] = this.px(u1, v1); this.draw(`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" stroke="${col}" stroke-width="${w * this.ppm}" stroke-linecap="round"/>`); }
  text(u, v, t, h = 0.0042, { col = COL.white, anchor = 'middle', weight = 600, font = null } = {}) { const [x, y] = this.px(u, v); this.draw(`<text x="${x}" y="${y}" font-size="${h * 1.38 * this.ppm}" font-weight="${weight}" fill="${col}" text-anchor="${anchor}" dominant-baseline="central"${font ? ` font-family="${font}"` : ''}>${esc(t)}</text>`); }
  screw(u, v, r = 0.0028) {   // countersunk Phillips head
    this.circle(u, v, r * 1.22, '#24272b'); this.circle(u, v, r, '#868d94', '#54595f', 0.0003); const a = ((u * 7919 + v * 6101) % 1.57), c = Math.cos(a) * r * 0.62, d = Math.sin(a) * r * 0.62;
    this.line(u - c, v - d, u + c, v + d, '#1b1d20', 0.00075); this.line(u + d, v - c, u - d, v + c, '#1b1d20', 0.00075);
    this.hcirc(u, v, r * 1.25, 70); this.hcirc(u, v, r, 118); this.hline(u - c, v - d, u + c, v + d, 40, 0.0008); this.hline(u + d, v - c, u - d, v + c, 40, 0.0008);
  }
  add(fn) { this.hw.push(fn); }

  // ---- hardware: each draws its legend and queues its geometry (S.tex = atlas material, S.paint = palette, S.gloss, S.metal) ----
  sub(u0, v0, u1, v1, title = null, { col = COL.plate, side = 'ckPlate', screws = true } = {}) {
    this.rect(u0, v0, u1, v1, col, { r: 0.004 }); this.rect(u0 + 0.0012, v0 + 0.0012, u1 - 0.0012, v1 - 0.0012, 'none', { r: 0.003, stroke: '#3b424b', sw: 0.0006 });
    this.hrect(u0 - 0.0008, v0 - 0.0008, u1 + 0.0008, v1 + 0.0008, 90, 0.004); this.hrect(u0, v0, u1, v1, 128, 0.004);
    if (screws) for (const u of [u0 + 0.0055, u1 - 0.0055]) for (const v of [v0 + 0.0055, v1 - 0.0055]) this.screw(u, v);
    if (title) this.text((u0 + u1) / 2, v1 - 0.006, title, 0.004);
    this.add((S) => S.tex.prism(this.F, rectL(u0, v0, u1, v1, 0.004), 0, 0.0030, 0.0008, this.uv(u0 + 0.004, v0 + 0.012), { top: this.uv })); void side;
    return this;
  }
  knob(u, v, r = 0.0075, { label = null, col = 'ckKnob', h = 0.015, w = 0.003, ticks = 0 } = {}) {
    for (let i = 0; i < ticks; i++) { const a = ((-135 + (270 * i) / (ticks - 1)) * Math.PI) / 180; this.line(u + (r + 0.0035) * Math.sin(a), v + (r + 0.0035) * Math.cos(a), u + (r + 0.006) * Math.sin(a), v + (r + 0.006) * Math.cos(a), COL.white, 0.0007); }
    if (label) this.text(u, v - r - (ticks ? 0.0095 : 0.0065), label, 0.0034);
    this.add((S) => {
      S.gloss.lathe(this.F, u, v, [[r * 1.22, w - 0.001], [r * 1.22, w + 0.0016], [r * 1.12, w + 0.0026]], C(col), { seg: 32 }); S.gloss.lathe(this.F, u, v, [[r, w + 0.0022], [r * 0.95, w + h - 0.0012]], C(col), { seg: 48, flutes: 0.07 }); S.gloss.lathe(this.F, u, v, [[r * 0.93, w + h - 0.0014], [r * 0.82, w + h]], C(col), { seg: 32 });
      S.paint.prism(this.F, rectL(u - 0.0006, v + r * 0.15, u + 0.0006, v + r * 0.85, 0.0003, 1), w + h - 0.0005, w + h + 0.0003, 0.0001, C('ckWhite'));
    }); return this;
  }
  toggle(u, v, label = null, { w = 0.003, up = true, guard = null, tip = 'ckChrome' } = {}) {
    if (label) this.text(u, v + 0.0115, label, 0.0032);
    this.add((S) => {
      const L = 0.0215, dv = up ? 0.0062 : -0.0062, P = (t, r) => { const c = this.F.at(u, v + dv * t, w + 0.0015 + L * t); return [c, r]; };
      S.metal.lathe(this.F, u, v, [[0.0049, w - 0.001], [0.0049, w + 0.0016], [0.0044, w + 0.0021]], C('ckSteel'), { seg: 6 });
      S.metal.lathe(this.F, u, v, [[0.0033, w + 0.0018], [0.0033, w + 0.0036], [0.0027, w + 0.0042]], C('ckSteel'), { seg: 14 });
      const q = [P(0.08, 0.0013), P(0.35, 0.0018), P(0.62, 0.0026), P(0.80, 0.0033), P(0.92, 0.0035), P(1.0, 0.0027)];
      S.gloss.tube(q.map((x) => x[0]), q.map((x) => x[1]), C(tip), 14);
      if (guard) for (const s of [-1, 1]) S.gloss.prism(this.F, rectL(u + s * 0.0066 - 0.0010, v - 0.010, u + s * 0.0066 + 0.0010, v + 0.010, 0.0005, 1), w - 0.001, w + 0.013, 0.0006, C(guard));
    }); return this;
  }
  btn(u, v, bw, bh, text = null, { fill = '#24272b', tcol = COL.white, h = 0.005, w = 0.003, th = null, side = 'ckBlack' } = {}) {
    this.rect(u - bw / 2 - 0.001, v - bh / 2 - 0.001, u + bw / 2 + 0.001, v + bh / 2 + 0.001, fill, { r: 0.0012 });
    if (text) { const l = String(text).split('|'); l.forEach((t, i) => this.text(u, v + ((l.length - 1) / 2 - i) * (th || 0.0034) * 1.35, t, th || 0.0034, { col: tcol })); }
    this.add((S) => S.tex.prism(this.F, rectL(u - bw / 2, v - bh / 2, u + bw / 2, v + bh / 2, 0.0010, 2), w - 0.001, w + h, 0.0008, this.uv(u - bw / 2 + 0.0008, v - bh / 2 + 0.0008), { top: this.uv })); void side;
    return this;
  }
  /** Round instrument: square bezel with a round opening. The dial itself is live (pages AUX and OVH, placed by cockpit-layout.mjs). */
  gauge(u, v, r, { w: bw = 0.0045, frame = null } = {}) {
    { const o = r + bw; this.octo(u - o, v - o, u + o, v + o, o * 0.36, COL.bezel); } this.circle(u, v, r + 0.001, COL.face);
    const o = r + bw;
    for (const a of [-1, 1]) for (const b of [-1, 1]) this.screw(u + a * (o - 0.0005), v + b * (o - 0.0005), 0.0017);
    this.add((S) => { S.tex.bezel(this.F, octL(u - o, v - o, u + o, v + o, o * 0.36), circL(u, v, r, 7), 0, 0.0055, 0.0010, 0, this.uv(...DARK(this)), { top: this.uv, inner: this.uv(...DARK(this)) }); if (frame) S.paint.bezel(this.F, octL(u - o + 0.0008, v - o + 0.0008, u + o - 0.0008, v + o - 0.0008, o * 0.36), octL(u - o + 0.0020, v - o + 0.0020, u + o - 0.0020, v + o - 0.0020, o * 0.35), 0.004, 0.0060, 0.0003, -0.004, C(frame)); });
    return this;
  }
  octo(u0, v0, u1, v1, c, fill, stroke = null) { const p = [[u0 + c, v0], [u1 - c, v0], [u1, v0 + c], [u1, v1 - c], [u1 - c, v1], [u0 + c, v1], [u0, v1 - c], [u0, v0 + c]].map((q) => this.px(...q).join()).join(' '); this.draw(`<polygon points="${p}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="3"` : ''}/>`); }
  /** Small square push button with a pale outline (audio and annunciator selectors). */
  lamp(u, v, bw, bh, t, lit = false, white = false) {   // white = the white push buttons of the audio panel
    this.rect(u - bw / 2, v - bh / 2, u + bw / 2, v + bh / 2, lit ? '#d98f86' : white ? '#9a9c9c' : '#c9c8c2', { r: 0.0012 }); this.rect(u - bw / 2 + 0.0011, v - bh / 2 + 0.0011, u + bw / 2 - 0.0011, v + bh / 2 - 0.0011, lit ? '#e9b3aa' : white ? '#dcdcd5' : '#26282b', { r: 0.0008 });
    t.split('|').forEach((q, i, l) => this.text(u, v + ((l.length - 1) / 2 - i) * 0.0040, q, Math.min(0.0028, (bw * 0.95) / Math.max(3, q.length)), { col: lit ? '#2a1512' : white ? '#1b1d20' : COL.white }));
    this.add((S) => S.tex.prism(this.F, rectL(u - bw / 2, v - bh / 2, u + bw / 2, v + bh / 2, 0.0010, 2), 0.002, 0.0070, 0.0006, this.uv(u - bw / 2 + 0.0016, v), { top: this.uv })); return this;
  }
  /** Concentric pair: black skirt knob with a steel ring and an inner knob. */
  dual(u, v, r) {
    for (let i = 0; i < 9; i++) { const a = ((-120 + i * 30) * Math.PI) / 180; this.line(u + r * 1.25 * Math.sin(a), v + r * 1.25 * Math.cos(a), u + r * 1.45 * Math.sin(a), v + r * 1.45 * Math.cos(a), COL.white, 0.0004); }
    this.add((S) => { S.gloss.lathe(this.F, u, v, [[r, 0.002], [r * 0.95, 0.0105], [r * 0.82, 0.0118]], C('ckKnob'), { seg: 36, flutes: 0.06 }); S.metal.lathe(this.F, u, v, [[r * 0.72, 0.0110], [r * 0.70, 0.0122]], C('ckSteel'), { seg: 26 }); S.gloss.lathe(this.F, u, v, [[r * 0.55, 0.0115], [r * 0.52, 0.0200], [r * 0.40, 0.0210]], C('ckBlack'), { seg: 28, flutes: 0.06 }); }); return this;
  }
  /** Engraved black placard with a thin border; lines split by '|'. */
  plateTag(u, v, pw, ph, t, h) { this.sub(u - pw / 2, v - ph / 2, u + pw / 2, v + ph / 2, null, { col: '#141517', screws: false }); this.rect(u - pw / 2 + 0.0012, v - ph / 2 + 0.0012, u + pw / 2 - 0.0012, v + ph / 2 - 0.0012, 'none', { r: 0.0015, stroke: '#a7a9aa', sw: 0.0004 }); t.split('|').forEach((q, i, l) => this.text(u, v + ((l.length - 1) / 2 - i) * h * 1.45, q, h)); return this; }
  /** Bar ("pointer") selector knob as on the real overhead. a = degrees clockwise from 12. */
  ptr(u, v, r = 0.0105, a = 0, marks = [], label = null, { col = 'ckIvory', w = 0.003 } = {}) {
    marks.forEach(([q, m]) => { const t = (q * Math.PI) / 180; this.line(u + (r + 0.0012) * Math.sin(t), v + (r + 0.0012) * Math.cos(t), u + (r + 0.0036) * Math.sin(t), v + (r + 0.0036) * Math.cos(t), COL.white, 0.0006); this.text(u + (r + 0.0085) * Math.sin(t), v + (r + 0.0062) * Math.cos(t), m, 0.0023); });
    if (label) this.text(u, v - r - 0.0052, label, 0.0026);
    this.add((S) => {
      const t = (-a * Math.PI) / 180, R = { at: (x, y, z) => this.F.at(u + x * Math.cos(t) - y * Math.sin(t), v + x * Math.sin(t) + y * Math.cos(t), z) };
      S.gloss.lathe(this.F, u, v, [[r, w - 0.001], [r, w + 0.0020], [r * 0.90, w + 0.0034]], C(col), { seg: 36 });
      S.gloss.lathe(this.F, u, v, [[r * 0.80, w + 0.003], [r * 0.74, w + 0.0115], [r * 0.62, w + 0.0130]], C(col), { seg: 40, flutes: 0.06 });
      S.gloss.prism(R, rectL(-r * 0.27, -r * 0.92, r * 0.27, r * 1.06, r * 0.22, 4), w + 0.003, w + 0.0175, 0.0012, C(col), { round: 3 });
      S.paint.prism(R, rectL(-0.0005, r * 0.1, 0.0005, r * 0.95, 0.0002, 1), w + 0.0170, w + 0.0178, 0.0001, C('ckBlack'));
    }); return this;
  }
  /** Hinged safety cover over a switch. */
  cover(u, v, col = 'ckRed', { w = 0.003, stripes = false } = {}) {
    this.add((S) => {
      const F = this.F; S.gloss.prism(F, rectL(u - 0.0066, v - 0.0150, u + 0.0066, v + 0.0150, 0.0012, 2), w - 0.001, w + 0.0022, 0.0005, C('ckBlack'));
      S.gloss.prism(F, rectL(u - 0.0056, v - 0.0135, u + 0.0056, v + 0.0120, 0.0022, 4), w + 0.001, w + 0.0165, 0.0034, C(col), { round: 5 });
      S.gloss.prism(F, rectL(u - 0.0030, v - 0.0115, u + 0.0030, v - 0.0050, 0.0008, 2), w + 0.016, w + 0.0169, 0.0003, C('ckBlack'));
      S.metal.tube([F.at(u - 0.0070, v + 0.0128, w + 0.0035), F.at(u + 0.0070, v + 0.0128, w + 0.0035)], 0.0014, C('ckSteel'), 10);
      if (stripes) for (let i = -1; i <= 1; i++) S.gloss.prism({ at: (x, y, z) => F.at(u + x, v + y + x * 0.7 + i * 0.0072, z) }, rectL(-0.0054, -0.0016, 0.0054, 0.0016, 0.0002, 1), w + 0.0155, w + 0.0168, 0.0002, C('ckBlack'));
    }); return this;
  }
  /** Round recessed push button in a ferrule. */
  push(u, v, r = 0.0070, { w = 0.003, cap = 'ckBlack' } = {}) {
    this.add((S) => { S.metal.bezel(this.F, circL(u, v, r, 7), circL(u, v, r * 0.76, 7), w - 0.001, w + 0.0085, 0.0008, -w, C('ckIvory')); S.gloss.lathe(this.F, u, v, [[r * 0.74, w], [r * 0.74, w + 0.0035], [r * 0.62, w + 0.0042]], C(cap), { seg: 28 }); }); return this;
  }
  /** Annunciator: black cap in a thin frame, unlit legend. */
  ann(u, v, t = null, { bw = 0.0220, bh = 0.0092, c = 'a', lit = false } = {}) {
    const col = { a: lit ? '#ffb43c' : '#6b5734', r: lit ? '#ff5a3c' : '#74403a', g: lit ? '#63e08c' : '#466b53', w: lit ? '#fff6dc' : '#85847b' }[c];
    this.rect(u - bw / 2 - 0.0009, v - bh / 2 - 0.0009, u + bw / 2 + 0.0009, v + bh / 2 + 0.0009, '#0b0c0d', { r: 0.0009 });
    if (t) { const l = t.split('|'); l.forEach((q, i) => this.text(u, v + ((l.length - 1) / 2 - i) * 0.0036, q, Math.min(0.0026, (bw * 1.05) / Math.max(3, q.length)), { col, weight: 700 })); }
    this.add((S) => { S.gloss.bezel(this.F, rectL(u - bw / 2 - 0.0013, v - bh / 2 - 0.0013, u + bw / 2 + 0.0013, v + bh / 2 + 0.0013, 0.0010, 2), rectL(u - bw / 2, v - bh / 2, u + bw / 2, v + bh / 2, 0.0006, 2), 0.002, 0.0052, 0.0005, -0.002, C('ckFrame'), { inner: C('ckBlack') }); S.tex.prism(this.F, rectL(u - bw / 2 + 0.0002, v - bh / 2 + 0.0002, u + bw / 2 - 0.0002, v + bh / 2 - 0.0002, 0.0005, 1), 0.002, 0.0042, 0.0004, this.uv(u - bw / 2 + 0.0004, v - bh / 2 + 0.0004), { top: this.uv }); });
    return this;
  }
  vent(u, v, r) { this.circle(u, v, r, COL.face); this.add((S) => { S.gloss.bezel(this.F, circL(u, v, r * 1.22, 7), circL(u, v, r, 7), 0, 0.007, 0.002, 0, C('ckBlack')); S.gloss.lathe(this.F, u, v, [[r * 0.92, 0], [r * 0.85, 0.006], [r * 0.55, 0.012], [r * 0.35, 0.013]], C('ckKnob'), { seg: 24, smooth: true }); for (let i = 0; i < 3; i++) S.gloss.prism(this.F, rectL(u - r * 0.5, v - r * 0.34 + i * r * 0.3, u + r * 0.5, v - r * 0.26 + i * r * 0.3, 0.0005, 1), 0.008, 0.0145, 0.0004, C('ckBlack')); }); return this; }
}
/** Controls of the FUEL TOTALIZER: black FCTN button and the PULL TO SET knob, whose cap carries its arrow and legend. */
function totalizer(P) {
  const [a, b, q] = TOTALIZER.fctn, [u, v, r] = TOTALIZER.knob, k = P.ppm, [x, y] = P.px(u, v);
  P.circle(a, b, q * 1.25, '#2a2c2e'); P.text(a + 0.0036, b, 'FCTN', 0.0017, { anchor: 'start' }); P.text(u - 0.0066, 0.1112, 'DEC', 0.0016, { anchor: 'end' }); P.text(u + 0.0066, 0.1112, 'INC', 0.0016, { anchor: 'start' });
  P.circle(u, v, r * 1.12, '#111214'); P.draw(`<polygon points="${x},${y - r * 0.80 * k} ${x - r * 0.24 * k},${y - r * 0.22 * k} ${x + r * 0.24 * k},${y - r * 0.22 * k}" fill="#e6e6e0"/>`);
  [...'PULL TO SET'].forEach((c, i) => { const t = 112 - i * 22.4; if (c !== ' ') P.draw(`<text x="${x}" y="${y + r * 0.70 * k}" font-size="${0.0019 * k}" font-weight="700" fill="#e6e6e0" text-anchor="middle" dominant-baseline="central" transform="rotate(${t} ${x} ${y})">${c}</text>`); });
  P.add((S) => {
    S.gloss.lathe(P.F, a, b, [[q, 0.002], [q, 0.0062], [q * 0.8, 0.0070]], C('ckBlack'), { seg: 20 });
    S.gloss.lathe(P.F, u, v, [[r * 1.02, 0.002], [r, 0.0118]], C('ckBlack'), { seg: 40, flutes: 0.05 }); S.tex.prism(P.F, circL(u, v, r * 0.99, 8), 0.0110, 0.0126, 0.0004, P.uv(u, v + r * 0.95), { top: P.uv });
  });
}
// small flat swatches inside each face's atlas area (its first corner): bezel grey and dark
const GREY = (f) => [f.u0 - 0.0012, f.v1 + 0.0012], DARK = (f) => f.dark;

// ---- faces ---------------------------------------------------------------------------------------------------------------------------
const K = 2600;
const main = new Face(PANEL.F, -PANEL.half, PANEL.v0, PANEL.half, PANEL.v1, 20, 20, 2520, COL.panel);
const glare = new Face(GLARE.F, -GLARE.half - 0.012, GLARE.v0, GLARE.half + 0.012, GLARE.v1, 20, 1030, K, COL.strip);
const wingL = new Face(WING.F['-1'], -WING.len, -WING.g, 0.012, WING.g, 3180, 1030, K, COL.strip), wingR = new Face(WING.F['1'], -0.012, -WING.g, WING.len, WING.g, 3180, 1240, K, COL.strip);
const p1 = new Face(PED1.F, -PED.half, -PED1.len / 2, PED.half, PED1.len / 2, 20, 1250, K, COL.panel);
const dr = PED.drum, arc = (dr.deg * Math.PI * dr.r) / 180;
const drumF = { at: (u, v, w = 0) => [dr.x + (dr.r + w) * Math.sin(v / dr.r), u, dr.z + (dr.r + w) * Math.cos(v / dr.r)] };
const p2 = new Face(drumF, -PED.half, -arc, PED.half, arc, 1010, 1250, K, COL.black);
const p3 = new Face(PED3.F, -PED.half, -PED3.len / 2, PED.half, PED3.len / 2, 2000, 1250, K, COL.panel);
const cdu = new Face(CDU.F, -CDU.hw, -CDU.hh, CDU.hw, CDU.hh, 1010, 2060, 3800, '#63686b'); svg.push(`<rect x="1570" y="2060" width="16" height="433" fill="#33383b"/>`);
const CON = { x0: 4.43, x1: 5.16, xc: 4.92, y0: 0.74, y1: 1.02, z: -0.10 };
const topF = (s) => ({ at: (u, v, w = 0) => [CON.xc + v, s * (CON.y0 + CON.y1) / 2 + u, CON.z + w] });
const conL = new Face(topF(-1), -0.14, -0.49, 0.14, 0.24, 3000, 1460, 1580, COL.console), conR = new Face(topF(1), -0.14, -0.49, 0.14, 0.24, 3490, 1460, 1580, COL.console);
// forward side wall: a screwed panel between ledge and sill; u runs left to right as seen by the crew member facing it
const WALL = { c: [5.47, 0.990, 0.012], d: [0.989, 0.148] };
const wallF = (s) => { const q = s < 0 ? 1 : -1; return { q, at: (u, v, w = 0) => [WALL.c[0] + WALL.d[0] * u * q - WALL.d[1] * w, s * (WALL.c[1] - WALL.d[1] * u * q - WALL.d[0] * w), WALL.c[2] + v] }; };
const wallP = (s) => { const F = wallF(s); return { at: (u, v, w = 0) => F.at(u - F.q * 0.122, v, w + 0.012) }; };
const wL = new Face(wallP(-1), -0.112, -0.095, 0.112, 0.095, 30, 2060, 2200, COL.panel), wR = new Face(wallP(1), -0.112, -0.095, 0.112, 0.095, 30, 2060, 2200, COL.panel);
const over = new Face(OVER.F, -OVER.half, -OVER.len / 2, OVER.half, OVER.len / 2, 20, 2530, 3000, '#363738');
const brk = new Face(BREAK.F, -BREAK.half, -BREAK.len / 2, BREAK.half, BREAK.len / 2, 2200, 2640, 2500, '#363738');
svg.push(`<rect x="560" y="2070" width="380" height="380" fill="${COL.black}"/>`);
// red stencil by the escape rope hatch and the plates of the side wall; free strip under the overhead in the atlas
const hexOf = (n) => '#' + PALETTE[n].map((v) => v.toString(16).padStart(2, '0')).join('');
const ROPE = new Face(null, -0.062, -0.034, 0.062, 0.034, 40, 3700, 3300, hexOf('ckLining')); ROPE.text(0, 0.0165, 'ESCAPE', 0.0255, { col: '#b8322a' }); ROPE.text(0, -0.0165, 'ROPE', 0.0255, { col: '#b8322a' });
const RT = new Face(null, -0.0125, -0.0180, 0.0125, 0.0180, 480, 3700, 8000, hexOf('ckOliveL')); RT.text(0, 0.0125, 'RESET', 0.0062, { col: '#e9e7da' }); RT.text(0, 0.0045, 'TEST', 0.0062, { col: '#e9e7da' }); RT.line(0, 0, 0, -0.0100, '#e9e7da', 0.0011); RT.line(-0.0024, -0.0070, 0, -0.0105, '#e9e7da', 0.0011); RT.line(0.0024, -0.0070, 0, -0.0105, '#e9e7da', 0.0011);
const CAUT = new Face(null, -0.0215, -0.0190, 0.0215, 0.0190, 700, 3700, 8000, hexOf('ckOlive')); ['CAUTION', 'IN CASE OF LEAKAGE', 'CLOSE BOX DOORS', 'AND ACTUATE', 'SHUT-OFF CONTROL'].forEach((t, i) => CAUT.text(0, 0.0130 - i * 0.0068 - (i ? 0.0012 : 0), t, i ? 0.0036 : 0.0062, { col: '#dedbc8' }));
const PAX = new Face(wallP(1), -0.078, -0.052, 0.078, 0.052, 1100, 3700, 3300, hexOf('ckPlate')); PAX.text(0, 0.0330, 'PAX OXYGEN', 0.0078, { col: COL.white }); [['OFF', -0.034, 0.0060], ['AUTO', 0, 0.0195], ['MAN', 0.034, 0.0060]].forEach(([t, u, v]) => PAX.text(u, v, t, 0.0058, { col: COL.white }));
PAX.ptr(PAX_OXY.u, PAX_OXY.v, PAX_OXY.r, 0, [], null, { col: 'ckBone', w: 0.0045 });
const P0 = (hu, hv, x, y, ppm, bg) => { const f = new Face(null, -hu, -hv, hu, hv, x, y, ppm, bg); f.rect(-hu, -hv, hu, hv, bg, { r: 0 }); return f; };
// plates of the emergency gear extension and of the fire extinguisher; free corner of the atlas, x 1640..2180
const EXTP = P0(0.066, 0.024, 1650, 3690, 1400, '#8e2420'); EXTP.text(0, -0.001, 'EXTINGUISHER', 0.0150, { col: '#ddd6cc' });
const LGEP = P0(0.037, 0.0125, 1850, 3690, 3000, '#e4e2da'); LGEP.text(0, 0.0050, 'LANDING GEAR', 0.0070, { col: '#1a1a1a' }); LGEP.text(0, -0.0050, 'EMERGENCY', 0.0070, { col: '#1a1a1a' });
const WNCP = P0(0.070, 0.0080, 1650, 4034, 2400, '#c9c8c0'); WNCP.text(0, -0.0002, 'WINDOW NOT CLOSED', 0.0092, { col: '#1a1a1a' });
const FFOP = P0(0.035, 0.036, 1650, 3780, 3000, '#e4e2da'); ['FREE FALL OPERATION', '1-INSTALL THE LEVER IN', 'THE SELECTOR AND', 'ACTUATE TO THE', 'EMERGENCY POSITION', '2-INSTALL THE LEVER IN', 'EACH GEAR SOCKET AND', 'ACTUATE TO GET THE', 'FREE FALL'].forEach((t, i) => FFOP.text(0, 0.0300 - i * 0.0072 - (i ? 0.0010 : 0) - (i > 4 ? 0.0015 : 0), t, i ? 0.0042 : 0.0050, { col: '#1a1a1a' }));
const LSAP = P0(0.0440, 0.0036, 1880, 3942, 1750, '#141517'); LSAP.text(0, 0, 'ICE COND LOW SPEED ALARM PNL', 0.0044, { col: '#e8e6dc' });
const LSTP = P0(0.0100, 0.0034, 1880, 3975, 3600, '#141517'); LSTP.text(0, 0, 'TEST', 0.0048, { col: '#e8e6dc' });
const OVRP = P0(0.0160, 0.0190, 1880, 3780, 4000, '#2c3034'); [['GEAR/DOORS', 0.0105], ['DOORS', 0.0010], ['NORMAL', -0.0085]].forEach(([t, v]) => OVRP.text(0, v, t, 0.0036, { col: '#e8e6dc' }));
const NEP = P0(0.0110, 0.0350, 2050, 3780, 3500, '#e4e2da'); NEP.text(0, 0.0110, 'NORM', 0.0064, { col: '#1a1a1a' }); NEP.text(0, -0.0110, 'EMERG', 0.0058, { col: '#1a1a1a' }); for (const s of [1, -1]) { NEP.line(0, s * 0.0180, 0, s * 0.0300, '#1a1a1a', 0.0014); for (const q of [-1, 1]) NEP.line(q * 0.0040, s * 0.0250, 0, s * 0.0305, '#1a1a1a', 0.0014); } NEP.line(-0.0110, 0, 0.0110, 0, '#1a1a1a', 0.0008);
// reading light: worn grey-brown box and its deep blue lens; under the ESCAPE ROPE tile, x 40..310
const RLB = P0(0.0165, 0.0165, 44, 3946, 3000, '#726d6b'), RLL = P0(0.0150, 0.0130, 170, 3946, 3800, '#0a1116');
{ let h = 7; const rnd = () => (h = (h * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 420; i++) RLB.circle(-0.0163 + rnd() * 0.0326, -0.0163 + rnd() * 0.0326, 0.0002 + rnd() * 0.0007, ['#76706e', '#6e6967', '#74706d', '#6b6664'][i % 4]);
  for (let i = 0; i < 26; i++) { const u = -0.015 + rnd() * 0.030, v = -0.015 + rnd() * 0.030; RLB.line(u, v, u + 0.0010 + rnd() * 0.0030, v + (rnd() - 0.5) * 0.0010, i % 3 ? '#807a77' : '#5f5a58', 0.00012); }
  const [x, y] = RLL.px(-0.0150, 0.0130), W = 0.030 * RLL.ppm, H = 0.026 * RLL.ppm;
  RLL.draw(`<defs><radialGradient id="rll" cx="0.55" cy="0.78" r="0.75"><stop offset="0" stop-color="#1d7f9c"/><stop offset="0.45" stop-color="#125a74"/><stop offset="0.8" stop-color="#0b2f3f"/><stop offset="1" stop-color="#081820"/></radialGradient><linearGradient id="rlt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#04090c" stop-opacity="0.9"/><stop offset="0.42" stop-color="#04090c" stop-opacity="0.15"/><stop offset="1" stop-color="#04090c" stop-opacity="0"/></linearGradient></defs><rect x="${x}" y="${y}" width="${W}" height="${H}" fill="url(#rll)"/>`);
  RLL.draw(`<ellipse cx="${x + W * 0.48}" cy="${y + H * 0.40}" rx="${W * 0.27}" ry="${H * 0.17}" fill="#0a2230" opacity="0.75"/><path d="M ${x + W * 0.24} ${y + H * 0.52} Q ${x + W * 0.5} ${y + H * 0.70} ${x + W * 0.74} ${y + H * 0.46}" stroke="#2f9fbd" stroke-width="${H * 0.035}" fill="none" opacity="0.8"/><rect x="${x}" y="${y}" width="${W}" height="${H}" fill="url(#rlt)"/>`);
  RLL.draw(`<path d="M ${x + W * 0.27} ${y + H * 0.36} l ${W * 0.10} ${-H * 0.05} l ${-W * 0.025} ${H * 0.10} l ${-W * 0.10} ${H * 0.04} z" fill="#a9ecf7"/><path d="M ${x + W * 0.41} ${y + H * 0.30} l ${W * 0.05} ${-H * 0.03} l ${-W * 0.02} ${H * 0.07} l ${-W * 0.045} ${H * 0.02} z" fill="#6fcfe2"/><path d="M ${x + W * 0.55} ${y + H * 0.27} l ${W * 0.16} ${-H * 0.07}" stroke="#7fb9c6" stroke-width="${H * 0.018}" opacity="0.7"/>`); }
// audio panel of the observer, on the side of the copilot's locker: 146 x 290 mm in five strips, along the free edge under the breaker board
const OBS = { hu: 0.073, hv: 0.029, col: '#707c81', s: [] };
for (let i = 0; i < 5; i++) OBS.s.push(P0(OBS.hu, OBS.hv, 2212 + i * 345, 3952, 2200, OBS.col));
{ const on = (v) => { const i = Math.max(0, Math.min(4, Math.floor((0.145 - v) / 0.058))); return [OBS.s[i], v - (0.116 - i * 0.058)]; }, T = (u, v, t, h = 0.0050) => { const [f, q] = on(v); f.text(u, q, t, h, { col: '#eef0ec' }); }, Ln = (u0, v0, u1, v1) => { const [f, q] = on(v0); f.line(u0, q, u1, q + v1 - v0, '#eef0ec', 0.0006); };
  T(0, 0.1070, 'VOL CONTROL'); Ln(-0.060, 0.1070, -0.026, 0.1070); Ln(0.026, 0.1070, 0.060, 0.1070); ['VHF 1', 'VHF 2', 'VHF 3', 'HF'].forEach((t, k) => T(-0.048 + k * 0.032, 0.0955, t, 0.0046));
  T(-0.022, 0.0540, 'MAIN'); T(-0.022, 0.0465, 'VOL'); T(0.022, 0.0540, 'MIC'); T(0.022, 0.0465, 'SEL'); Ln(-0.013, 0.0500, -0.005, 0.0500); Ln(0.005, 0.0500, 0.013, 0.0500); { const [f, q] = on(0.05); f.circle(0, q, 0.0034, 'none', '#eef0ec', 0.0006); }
  T(-0.048, 0.0360, 'DME 1', 0.0046); T(0.048, 0.0360, 'DME 2', 0.0046); T(-0.026, -0.0165, 'BOOM'); T(0.028, -0.0220, 'MASK'); Ln(-0.014, -0.0165, -0.009, -0.0120); Ln(0.016, -0.0220, 0.010, -0.0130);
  ['ADF 1', 'ADF 2', 'NAV 1', 'NAV 2'].forEach((t, k) => T(-0.048 + k * 0.032, -0.0345, t, 0.0046)); T(0, -0.0755, 'VOL PULL ON'); Ln(-0.060, -0.0755, -0.026, -0.0755); Ln(0.026, -0.0755, 0.060, -0.0755); ['MKR 1', 'MKR 2', 'IC', 'FILTER'].forEach((t, k) => T(-0.048 + k * 0.032, -0.0920, t, 0.0046)); }
// compass correction placard on the windshield post; the sim's compass has no deviation, so STEER repeats FOR
const CARD = new Face(faceFrame([5.398, 0, 0.806], -30), -0.0475, -0.0190, 0.0475, 0.0190, 572, 2080, 3300, '#141517');
{
  CARD.rect(-0.0475, -0.0190, 0.0475, 0.0190, '#141517', { r: 0 }); CARD.text(0, 0.0146, 'COMPASS CORRECTION', 0.0034, { col: '#e8e8e2' });
  [['N', '30', '60'], ['E', '120', '150'], ['S', '210', '240'], ['W', '300', '330']].forEach((g, i) => {
    const u = -0.0333 + i * 0.0222; for (const [v, k] of [[0.0052, 0], [-0.0088, 1]]) { CARD.rect(u - 0.0100, v - 0.0062, u + 0.0100, v + 0.0045, '#dcdcd6', { r: 0.0004 }); CARD.text(u, v + 0.0021, k ? 'STEER' : 'FOR', 0.0023, { col: '#b0201a' }); g.forEach((t, j) => CARD.text(u + (j - 1) * 0.0064, v - 0.0033, k ? { N: '0', E: '90', S: '180', W: '270' }[t] || t : t, 0.0027, { col: '#141517' })); }
  });
}
const SPK = { x: 1800, y: 2280, r: 190 }; svg.push(`<circle cx="${SPK.x}" cy="${SPK.y}" r="${SPK.r}" fill="${'#' + PALETTE.ckLining.map((v) => v.toString(16).padStart(2, '0')).join('')}"/>`); hsvg.push(`<circle cx="${SPK.x}" cy="${SPK.y}" r="${SPK.r}" fill="rgb(150,150,150)"/>`);
for (let i = -16; i <= 16; i++) for (let j = -18; j <= 18; j++) { const x = SPK.x + i * 12 + (j & 1) * 6, y = SPK.y + j * 10.4; if (Math.hypot(x - SPK.x, y - SPK.y) > SPK.r - 12) continue; svg.push(`<circle cx="${x}" cy="${y}" r="3.6" fill="#14171a"/>`); hsvg.push(`<circle cx="${x}" cy="${y}" r="3.8" fill="rgb(30,30,30)"/>`); }
for (const f of [main, glare, wingL, wingR, p1, p2, p3, conL, conR, over, brk, wL, wR]) { const [x, y] = [750, 2260]; f.dark = [f.u0 + (x - f.X) / f.ppm, f.v1 - (y - f.Y) / f.ppm]; }

// main panel ------------------------------------------------------------------------------------
for (const s of [-1, 1]) { for (const v of [-0.172, -0.10, 0.02, 0.10]) main.screw(s * 0.782, v, 0.0030); for (const u of [0.10, 0.30, 0.40, 0.56, 0.64]) main.screw(s * u, -0.174, 0.0030); main.screw(s * 0.66, 0.145, 0.0030); }
const DARKP = '#3c454c';   // dark grey faces of the avionics boxes
for (const s of [-1, 1]) {
  const c = s < 0 ? -0.462 : 0.482, o = s < 0 ? -0.587 : 0.357, i = s < 0 ? -0.337 : 0.607, x = s < 0 ? -0.712 : 0.718;   // EFIS column, ASI column, ALT column, outer column
  main.gauge(o, 0.026, 0.037, { w: 0.0065, frame: 'ckTrim' });   // standby VOR / RMI under the ASI
  main.gauge(i, -0.063, 0.037);
  main.sub(i - 0.026, -0.146, i + 0.026, -0.112, null, { col: DARKP, screws: false }); main.rect(i - 0.016, -0.137, i + 0.016, -0.124, '#0a0a0b', { r: 0.001, stroke: '#24272a' }); main.text(i, -0.118, s < 0 ? 'OAT °C' : 'CAB ALT', 0.0032);
  // clock and two push buttons, then audio control and EFIS control panels, outermost
  main.gauge(s * 0.742, 0.036, 0.0235, { frame: 'ckTrim' });
  for (const v of [0.048, 0.022]) main.btn(x - s * 0.030, v, 0.017, 0.017, null, { fill: '#131416', h: 0.004 });
  if (s > 0) { main.gauge(0.691, 0.093, 0.0225); main.rect(0.6260, 0.0720, 0.6700, 0.1140, '#0e0f10', { r: 0.0008 }); ['1-MANEUVERING SPEED:', '   200 KIAS', '2-LANDING GEAR OPERATING', '   SPEED: 200 KIAS', '3-FLAP EXTENSION SPEED', '   15°- 200 KIAS', '   25°- 150 KIAS', '   45°- 135 KIAS', '4-MAX SPEED BELOW', '   8000 ft: 250 KIAS'].forEach((t, k) => main.text(0.6285, 0.1100 - k * 0.0036, t, 0.0021, { anchor: 'start', col: 'rgb(231,231,226)' })); }
  else { main.rect(-0.718, 0.074, -0.664, 0.104, '#15171a', { r: 0.001 }); ['SPEEDS   KIAS', 'VMO 272  VA 200', 'VFE 15 200 25 150', 'VFE 45 135', 'VLO 200  VLE 200'].forEach((t, k) => main.text(-0.691, 0.0995 - k * 0.0054, t, 0.0029)); }
  main.sub(x - 0.0675, -0.104, x + 0.0675, 0.000, null, { col: DARKP });
  ['VHF 1', 'VHF 2', 'HF', 'PA', 'INT', 'CAB'].forEach((t, k) => main.lamp(x - 0.045 + k * 0.018, -0.0125, 0.0135, 0.0105, t, k === 0, true));
  for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) main.knob(x - 0.045 + k * 0.030, -0.036 - r * 0.026, 0.0056, { h: 0.010, label: [['VHF 1', 'VHF 2', 'NAV 1', 'NAV 2'], ['ADF', 'DME', 'MKR', 'SPKR']][r][k], col: r ? 'ckKnob' : 'ckIvory' });
  ['VHF 1', 'VHF 2', 'NAV 1', 'NAV 2', 'ADF', 'BOOM'].forEach((t, k) => main.lamp(x - 0.045 + k * 0.018, -0.0885, 0.0135, 0.0105, t, false, true)); main.push(x + 0.0588, -0.0850, 0.0038); main.text(x + 0.0588, -0.0760, 'ATDT', 0.0022); main.text(x + 0.0588, -0.0787, 'CALL', 0.0022);
  main.sub(x - 0.0675, -0.164, x + 0.0675, -0.110, null, { col: '#3d5a5e' }); main.text(x, -0.1137, 'EFIS CONTROL PANEL', 0.0032);   // blue-green face
  // legends as in the drawing of the manual; the five toggles move: EFS_* below
  { const y = EFSW.v, g = (a, b, v, ...q) => { q.forEach((l, k) => main.text(x + (a + b) / 2, v + (q.length - 1 - k) * 0.0026, l, 0.0021)); main.line(x + a, v - 0.0018, x + b, v - 0.0018, COL.white, 0.0003); for (const q of [a, b]) main.line(x + q, v - 0.0018, x + q, v - 0.0030, COL.white, 0.0003); }, w = (u, v, l) => main.text(x + u, v, l, 0.0021);
    g(-0.0650, -0.0440, -0.1229, 'COMPOSITE', 'MODE'); g(-0.0400, -0.0020, -0.1229, 'DISPLAY', 'SOURCE'); g(0.0020, 0.0420, -0.1229, 'AHRS'); g(0.0460, 0.0650, -0.1229, 'VOR', 'CRS DEV');
    w(-0.0560, y + 0.0132, 'EADI'); w(-0.0465, y, 'OFF'); w(-0.0560, y - 0.0140, 'EHSI'); w(-0.0300, y + 0.0132, 'XFR'); w(-0.0300, y - 0.0140, 'NORM'); w(0.0110, y + 0.0132, 'ATT'); w(0.0330, y + 0.0132, 'HDG'); w(0.0220, y + 0.0075, 'XFR'); w(0.0220, y - 0.0085, 'NORM'); w(0.0555, y + 0.0132, 'ANG'); w(0.0555, y - 0.0140, 'LIN');
    main.rect(x + EFSW.xfr - 0.0060, y - 0.0130, x + EFSW.xfr + 0.0060, y + 0.0110, '#08090a', { r: 0.0008 }); }
}
main.sub(0.4345, 0.0115, 0.5295, 0.0265, null, { col: DARKP, screws: false }); main.rect(0.462, 0.0135, 0.502, 0.0245, '#0c0d0e', { r: 0.005 }); main.rect(0.465, 0.0155, 0.499, 0.0225, '#c9c2a6', { r: 0.0035 }); main.circle(0.482, 0.019, 0.0031, '#131415'); for (const q of [-1, 1]) main.line(0.482 + q * 0.0048, 0.0157, 0.482 + q * 0.0048, 0.0223, '#131415', 0.0007);
// centre
main.gauge(-0.122, 0.131, 0.0265);
main.sub(-0.082, 0.117, -0.030, 0.165, null, { col: COL.plate, screws: false }); main.text(-0.056, 0.160, 'BACK-UP BATT', 0.0030); ['TEST', 'ARM', 'OFF'].forEach((t, k) => main.text(-0.032, 0.153 - k * 0.0042, t, 0.0020, { anchor: 'end' })); ['SW OFF', 'BEFORE DEENERGIZING', 'ACFT ON THE GROUND'].forEach((t, k) => main.text(-0.079, 0.1385 - k * 0.0034, t, 0.0019, { anchor: 'start', col: k ? COL.white : '#e7c34a' })); main.btn(-0.056, 0.1235, 0.020, 0.0070, null, { fill: '#1a1b1d', h: 0.003 });   // TEST / ARM / OFF and the ground warning
main.sub(-0.026, 0.114, 0.244, 0.166, null, { col: '#4d4e4f' }); for (const u of [0.05, 0.11, 0.17]) main.screw(u, 0.1195, 0.0026);
main.gauge(0.279, 0.133, 0.0245);
main.ann(0.147, 0.1035, null, { bw: 0.020, bh: 0.0085, c: 'w' });
{ // MFD: legends on the caps of its keys, and PWR, INT, DATA on the bezel; lit from behind with the panel, as in the night photo
  const m = UNITS.find((u) => u.id === 'MFD'); for (const [, t, a, b] of MFD_KEYS) main.btn(m.u + a, b, 0.0078, 0.0078, t, { fill: '#131415', w: 0.0122, h: 0.0024, th: t.length > 1 ? 0.0026 : 0.0040 });
  for (const [t, a, b] of [['PWR', MFD_PWR.u, 0.0859], ['INT', MFD_INT.u, 0.0859], ['DATA', -MFD_STICK.u, -0.0035]]) main.btn(m.u + a, b, 0.0090, 0.0032, t, { fill: '#404244', w: 0.0112, h: 0.0003, th: 0.0021 });
}
RADIOS.forEach(([t, u, v], k) => {
  main.sub(u - 0.034, v - 0.036, u + 0.034, v + 0.036, null, { col: DARKP, screws: false }); for (const a of [-1, 1]) for (const b of [-1, 1]) main.screw(u + a * 0.0305, v + b * 0.0325, 0.0017);
  main.rect(u - 0.0315, v + 0.002, u + 0.0315, v + 0.0315, '#08090a', { r: 0.0016 }); main.text(u + 0.0225, v - 0.0025, t === 'COM' || t === 'NAV' ? `${t} ${(k % 2) + 1}` : t, 0.0033);
  const M = t === 'ATC' ? ['STBY', 'ON', 'ALT'] : ['OFF', 'ON', 'SQ']; M.forEach((m, j) => main.text(u - 0.0265 + j * 0.0105, v - (j === 1 ? 0.0040 : 0.0090), m, 0.0021));
  main.dual(u - 0.0160, v - 0.0205, 0.0062); main.dual(u + 0.0150, v - 0.0205, 0.0080); main.text(u - 0.0005, v - 0.0300, 'MEM', 0.0020); main.text(u - 0.0005, v - 0.0140, 'TEST', 0.0020);
});
main.sub(-0.011, -0.146, 0.043, -0.074, 'RADIO MASTER', { col: '#3d5a5e' });   /* blue-green face */ main.rect(0.004, -0.0925, 0.028, -0.0845, '#0b0c0d', { r: 0.0008 }); main.text(0.016, -0.104, 'ON', 0.0026); main.text(0.016, -0.124, 'OFF', 0.0026); main.text(0.002, -0.133, 'EMERG', 0.0026); main.text(0.030, -0.133, 'NORMAL', 0.0026);   // the two toggles move: RM_SW_E, RM_SW_N below
main.sub(0.184, -0.146, 0.262, -0.074, null, {}); main.text(0.200, -0.081, 'ELT', 0.0034); main.cover(0.200, -0.112, 'ckRed'); main.rect(0.1905, -0.136, 0.2095, -0.087, 'none', { r: 0.001, stroke: '#17191b', sw: 0.0008 });
['WARNING', 'EMERGENCY LOCATOR', 'TRANSMITTER FOR', 'AVIATION EMERGENCY', 'USE ONLY. UNLICENSED', 'OPERATION UNLAWFUL'].forEach((t, k) => main.text(0.235, -0.0855 - k * 0.0078, t, 0.0027));
// landing gear: each cap has A over B, drawn on the page AUX; places measured on the photo
main.sub(0.187, -0.044, 0.308, 0.092, null, { screws: false }); main.mimic(0.2008, -0.0400, 0.2970, 0.0880, null, { bg: COL.plate, r: 0.003 });
main.rect(0.2270, 0.0862, 0.2680, 0.0898, COL.plate, { r: 0 }); main.text(0.2475, 0.0878, 'LANDING GEAR', 0.0038);
for (const [u, v] of [[0.1930, 0.0592], [0.3020, 0.0592], [0.1930, -0.0095], [0.3020, -0.0095]]) main.screw(u, v, 0.0030); for (const [u, v] of [[0.2075, 0.0723], [0.2865, 0.0723], [0.2090, -0.0345], [0.2760, -0.0365]]) main.screw(u, v, 0.0023);
main.rect(0.2143, 0.0379, 0.2795, 0.0835, '#0b0c0d', { r: 0.0015 }); main.add((S) => S.gloss.bezel(main.F, rectL(0.2143, 0.0379, 0.2795, 0.0835, 0.0015, 2), rectL(0.2157, 0.0393, 0.2781, 0.0821, 0.0010, 2), 0.002, 0.0064, 0.0005, -0.002, C('ckBlack'), { inner: C('ckBlack') }));
for (let k = 0; k < 3; k++) { const u = 0.2263 + k * 0.0206; for (const [v, c] of [[0.0710, 'r'], [0.0504, 'g']]) main.ann(u, v, null, { bw: 0.0178, bh: 0.0184, c }); main.text([0.2200, 0.2469, 0.2738][k], 0.0330, ['LEFT', 'NOSE', 'RIGHT'][k], 0.0028); }
main.rect(0.2261, -0.0350, 0.2383, 0.0135, '#08090a', { r: 0.0012 }); main.hrect(0.2261, -0.0350, 0.2383, 0.0135, 20, 0.0012); main.text(0.2215, 0.0075, 'UP', 0.0036); main.text(0.2434, 0.0075, 'UP', 0.0036); main.text(0.2160, -0.0290, 'DOWN', 0.0034); main.text(0.2484, -0.0290, 'DOWN', 0.0034);
['DOWN', 'LOCK', 'REL'].forEach((t, k) => main.text(0.2125, -0.0044 - k * 0.0036, t, 0.0026)); main.add((S) => { S.metal.bezel(main.F, circL(0.2115, -0.0195, 0.0058, 7), circL(0.2115, -0.0195, 0.0048, 7), 0.002, 0.0052, 0.0005, -0.002, C('ckSteel')); S.gloss.lathe(main.F, 0.2115, -0.0195, [[0.0047, 0.002], [0.0047, 0.0088], [0.0036, 0.0102]], C('ckRed'), { seg: 24 }); });
main.mimic(0.2464, -0.0168, 0.2850, 0.0145, 'LAMPS', { h: 0.0026, r: 0.0025, bg: COL.plate }); main.text(0.2657, 0.0103, 'PRESS TO TEST', 0.0025); for (const [u, t] of [[0.2545, 'A'], [0.2760, 'B']]) { main.add((S) => S.gloss.lathe(main.F, u, -0.0018, [[0.0050, 0.002], [0.0050, 0.0062], [0.0043, 0.0070], [0.0041, 0.0092], [0.0030, 0.0102]], C('ckBlack'), { seg: 24 })); main.text(u, -0.0093, 'SYS', 0.0025); main.text(u, -0.0134, t, 0.0025); }
// gear lever is built as its own animated & clickable node GEAR_LEVER below
main.plateTag(0.345, -0.146, 0.046, 0.017, 'PT-SLE', 0.0090);
main.plateTag(-0.222, -0.1685, 0.078, 0.013, 'AVOID NP ABOVE 60% BELOW 75%|DURING GROUND OPERATIONS', 0.0030); main.plateTag(0.222, -0.163, 0.080, 0.014, 'ATTENTION|MIN LANDING CABIN ALT 200 FT BELOW FIELD ELEVATION', 0.0025);

// glareshield strip ----------------------------------------------------------------------------------------------------------------------
{
  const G = glare, P = COL.strip;
  for (const s of [-1, 1]) {
    G.groove(s * 0.4177, G.v0, s * 0.4177, G.v1, 0.0009); G.groove(s * 0.262, G.v0, s * 0.262, G.v1, 0.0009);
    G.sub(s * 0.508 - 0.0775, -0.0335, s * 0.508 + 0.0775, 0.0335, null, { col: '#545556', screws: false });
    for (const q of [-1, 1]) G.btn(s * APX.u, q * APX.v, APX.w, APX.h, null, { fill: '#151618' });
    G.btn(s * 0.4000, 0.0125, 0.036, 0.0215, null, { fill: '#4e1512' }); G.btn(s * 0.4000, -0.0125, 0.036, 0.0215, null, { fill: '#4e3712' });
    // fire handle with its four lights
    for (let k = 0; k < 4; k++) G.ann(s * 0.120 + (k % 2 ? 0.0112 : -0.0112), k < 2 ? 0.0218 : 0.0113, ['FIRE', 'FIRE', 'A LOW', 'B LOW'][k], { bw: 0.0210, bh: 0.0090, c: k < 2 ? 'r' : 'a' });
    G.text(s * 0.120, -0.0300, 'SQUEEZE AND PULL TO SHUT OFF', 0.0023);
    G.add((S) => { const F = G.F, u = s * 0.120; S.metal.lathe(F, u, -0.0120, [[0.0070, 0.001], [0.0060, 0.014]], C('ckSteel'), { seg: 18 }); S.gloss.prism(F, rectL(u - 0.0265, -0.0225, u + 0.0265, 0.0000, 0.0035, 4), 0.010, 0.030, 0.0030, C('ckRed'), { round: 4, bottom: true }); S.tex.prism(F, rectL(u - 0.0240, -0.0203, u + 0.0240, -0.0022, 0.0025, 3), 0.0296, 0.0302, 0.0001, G.uv(u, -0.0215), { top: G.uv }); });
    { const u = s * 0.120; G.rect(u - 0.0262, -0.0222, u + 0.0262, -0.0003, '#b3231b', { r: 0.0034 }); G.text(u, -0.0113, s < 0 ? '1' : '2', 0.0085, { col: 'rgb(241,236,226)', weight: 500 }); for (const q of [-1, 1]) { G.text(u + q * 0.0165, -0.0063, 'DISCH', 0.0030, { col: 'rgb(241,236,226)' }); G.text(u + q * 0.0165, -0.0117, q < 0 ? 'A' : 'B', 0.0028, { col: 'rgb(241,236,226)' }); G.line(u + q * 0.0222, -0.0185, u + q * 0.0232, -0.0090, 'rgb(241,236,226)', 0.0004); } }
    // shutoff valve lights, bottles
    G.text(s * 0.0415, 0.0270, 'FUEL    HYD', 0.0022); for (const a of [-1, 1]) G.ann(s * 0.0415 + a * 0.0108, 0.0188, 'CLOSED', { bw: 0.0205, bh: 0.0095 }); G.text(s * 0.0415, 0.0102, `${s < 0 ? 'LEFT' : 'RIGHT'} SHUTOFF VALVES`, 0.0024);
    for (const v of [0.0008, -0.0100]) G.ann(s * 0.0300, v, v > 0 ? 'ARMED' : 'DISCH', { bw: 0.0200, bh: 0.0098, c: v > 0 ? 'g' : 'a' }); G.text(s * 0.0300, -0.0190, `BOTTLE ${s < 0 ? 'A' : 'B'}`, 0.0024);
    for (let k = 0; k < 4; k++) G.ann(s * 0.2080 + (k % 2 ? 0.0108 : -0.0108), k < 2 ? 0.0125 : 0.0015, s < 0 ? ['EEC 1', 'EEC 2', 'BETA', 'BETA'][k] : ['MSG', 'WPT', 'GPWS', 'BELOW|G/S'][k], { bw: 0.0205, bh: 0.0100 });
  }
  G.push(0, -0.004, 0.0072); G.text(0, -0.0165, 'TEST', 0.0024);
  // altitude preselector head, alarm cancel
  G.sub(-0.380, -0.0285, -0.290, 0.0285, null, { col: '#505152', screws: false }); G.octo(-0.377, -0.0255, -0.293, 0.0255, 0.008, '#5a5b5c'); G.text(-0.335, 0.0195, 'SET ALTITUDE', 0.0032); G.rect(-0.357, -0.0045, -0.313, 0.0120, '#0a0a0a', { r: 0.0025, stroke: '#2a2c2f' }); G.text(-0.341, -0.0165, 'FEET', 0.0028); G.knob(-0.309, -0.0135, 0.0050, { h: 0.012, col: 'ckKnob' }); G.rect(-0.371, -0.001, -0.3625, 0.008, 'none', { r: 0.001, stroke: '#a3522f', sw: 0.0008 });
  G.lamp(-0.2745, 0.003, 0.0150, 0.0190, 'ALARM|CANCEL'); G.push(0.2750, 0.002, 0.0056); G.text(0.2750, 0.0175, 'ATT/HDG', 0.0023); G.text(0.2750, 0.0135, 'MONITOR', 0.0023); G.text(0.2750, -0.0115, 'PUSH TO RESET', 0.0021);
  G.sub(0.290, -0.0310, 0.380, 0.0310, 'BAGGAGE SMOKE/FIRE EXT', { col: '#747576', screws: false }); G.push(0.302, 0.002, 0.0050); G.text(0.302, 0.0140, 'TEST', 0.0024); G.ann(0.328, 0.0100, 'ABLE', { bw: 0.0220, bh: 0.0105, c: 'g' }); G.ann(0.328, -0.0060, 'INOP', { bw: 0.0220, bh: 0.0105 }); G.text(0.328, -0.0200, 'BOTTLE', 0.0024); for (let k = 0; k < 4; k++) G.ann(0.3535 + (k % 2) * 0.0130, k < 2 ? 0.0100 : 0.0000, null, { bw: 0.0120, bh: 0.0090, c: 'r' }); G.text(0.360, -0.0200, 'EXT', 0.0024);
  for (const u of [-0.578, -0.270, -0.17, 0.17, 0.270, 0.578]) for (const v of [-0.0320, 0.0320]) if (Math.abs(u) < 0.5 || v) G.screw(u, v, 0.0019); void P;
  // sloping ends: one square button between the corner and the first knob, then the four light dimmers
  for (const [f, s] of [[wingL, -1], [wingR, 1]]) {
    for (const u of [0.0400, CAT2.u]) f.btn(s * u, 0.0025, 0.0165, 0.0180, null, { fill: '#151618' });   // PEDAL STEER INOP and CAT II REQUEST
    [['MAP', 0.078], ['CHART HOLDER', 0.122], ['FLOODLIGHT', 0.166], ['PANEL', 0.210]].forEach(([t, u]) => f.ptr(s * u, 0.0035, 0.0118, s * 40, [[-120, 'OFF'], [120, 'BRT']], t, { col: 'ckBeige' })); f.line(s * 0.066, -0.0295, s * 0.226, -0.0295, COL.white, 0.0005); f.text(s * 0.146, -0.0320, s < 0 ? 'COCKPIT LIGHTS' : 'PANEL LIGHTS', 0.0026);
    f.screw(s * 0.2535, 0.022, 0.0026); f.screw(s * 0.2535, -0.022, 0.0026); f.push(s * 0.2400, -0.002, 0.0048);
  }
}

// lower centre panel: fuel totalizer, four round gauges, flight number | hour meter, trim window, small controls -------------------------------
{
  const P = p1, t = PED1.len / 2;
  for (const s of [-1, 1]) { P.groove(s * 0.154, -t, s * 0.154, t); P.sub(s * 0.1695 - 0.0125, 0.020, s * 0.1695 + 0.0125, 0.085, null, { col: COL.plate, screws: false }); P.text(s * 0.1695, 0.058, s < 0 ? 'ELEV' : 'AIL', 0.0034); P.text(s * 0.1695, 0.050, 'DISC', 0.0034); for (const v of [0.079, 0.026]) P.screw(s * 0.1695, v, 0.0020);
    P.add((S) => {   // red PUSH-AND-PULL disconnect handles on the pillars
      const F = P.F, u = s * 0.1695, v = 0.122; S.gloss.lathe(F, u, v - 0.004, [[0.0105, 0.0], [0.0095, 0.022]], C('ckRed'), { seg: 24 }); S.gloss.prism(F, s < 0 ? rectL(u - 0.0125, v - 0.030, u + 0.0125, v + 0.026, 0.0075, 5) : rectL(u - 0.034, v - 0.0125, u + 0.028, v + 0.0125, 0.0075, 5), 0.018, 0.033, 0.0055, C('ckRed'), { round: 5, bottom: true }); S.gloss.lathe(F, u, v, [[0.0120, 0.030], [0.0120, 0.0380], [0.0095, 0.0410]], C('ckRed'), { seg: 6 }); S.paint.prism(F, rectL(u - 0.0050, v - 0.0005, u + 0.0050, v + 0.0005, 0.0002, 1), 0.0408, 0.0412, 0.0001, C('ckWhite')); }); }
  P.groove(0, -t, 0, t);
  P.sub(-0.150, -0.048, -0.003, 0.147, null, { col: '#575859' }); P.octo(-0.117, 0.108, -0.040, 0.142, 0.008, '#6e6f70'); P.text(-0.0785, 0.1375, 'FUEL TOTALIZER', 0.0027); for (const u of [-0.1080, -0.0690]) P.rect(u - (u < -0.08 ? 0.004 : 0), 0.121, u + (u < -0.08 ? 0.020 : 0.024), 0.1315, '#0a0a0b', { r: 0.0012 }); totalizer(P); P.btn(-0.024, 0.126, 0.012, 0.022, null, { fill: '#141517' });
  P.sub(-0.150, -0.146, -0.003, -0.054, null, { col: '#6a6b6c' }); P.text(-0.100, -0.068, 'FLIGHT NO.', 0.0032); P.rect(-0.130, -0.105, -0.066, -0.076, '#0b0c0d', { r: 0.001 });
  for (let k = 0; k < 4; k++) { const u = -0.121 + k * 0.0155; P.rect(u - 0.0052, -0.1025, u + 0.0052, -0.0785, '#c9c8c0', { r: 0.0006 }); P.text(u, -0.0905, '0', 0.0090, { col: '#101112' }); P.add((S) => S.gloss.prism(P.F, rectL(u - 0.0070, -0.103, u - 0.0055, -0.078, 0.0004, 1), 0.002, 0.0065, 0.0003, C('ckBlack'))); } P.btn(-0.034, -0.088, 0.020, 0.0095, 'EVENT', { fill: '#2a2d31', th: 0.0030 });
  for (const [a, b] of [[-0.130, -0.104], [-0.088, -0.028]]) P.rect(a, -0.122, b, -0.1175, '#17191b', { r: 0.0004 });
  P.sub(0.003, 0.1305, 0.150, 0.1455, null, { col: '#6d3a22', screws: false }); P.text(0.0765, 0.1412, 'CAUTION', 0.0027); P.text(0.0765, 0.1352, 'DO NOT SET POWER LEVER BELOW FLT IDLE IN FLIGHT', 0.0027);
  drawFmc(cdu, P, UNITS.find((u) => u.id === 'FMC'));
}
// Quadrant as in the aircraft: raised grey guides with the lever slots between them, both POWER levers on the left,
// both CONDITION levers on the right, yellow gust lock ahead of them, black trim scale on the left and flap scale on the right, checkered trim
// wheels outboard. 1 (left engine) is always the left one of its pair. deg = lever angle, + = forward = more power.
const LEVERS = [['POWER_LEVER_1', -0.105, true], ['POWER_LEVER_2', -0.036, true], ['CONDITION_LEVER_1', 0.045, false], ['CONDITION_LEVER_2', 0.085, false]];
const GUIDES = [[-0.138, -0.112], [-0.098, -0.043], [-0.029, 0.038], [0.052, 0.078], [0.092, 0.138]], GH = 0.013;   // tools/one-page.mjs picks the gust lock and the feather stop out of the pedestal by their place over these guides
// [animation frame, deg, legend]; the frames match the codes in make-cfgs.mjs: power -25 % .. 100 % = 0..100
const POWER_POS = [[0, -28, 'REV'], [10, -16, 'GND IDLE'], [20, -4, 'FLT IDLE'], [100, 28, 'MAX']];
const COND_POS = [[0, -28, 'FUEL CUT'], [20, -16, 'FEATHER'], [28, 0, 'MIN RPM'], [100, 28, 'MAX RPM']];
const sl = (deg) => (deg * Math.PI * dr.r) / 180;
p2.rect(-PED.half, -arc, PED.half, arc, '#0f1011', { r: 0 });
for (const [a, b] of GUIDES) p2.rect(a, -arc, b, arc, '#424445', { r: 0 });
for (const [, a, t] of POWER_POS) { p2.text(-0.0705, sl(a) + 0.0045, t, 0.0044); p2.line(-0.094, sl(a), -0.047, sl(a), COL.white, 0.0008); }
for (let k = 1; k < 5; k++) p2.line(-0.094, sl(-16 + k * 2.4), -0.047, sl(-16 + k * 2.4), COL.white, 0.0005);
'POWER'.split('').forEach((c, k) => p2.text(-0.0705, sl(22) - k * 0.0082, c, 0.0058)); 'COND'.split('').forEach((c, k) => p2.text(0.065, sl(22) - k * 0.0082, c, 0.0058));
for (const [f, a, t] of COND_POS) { const u = f === 20 ? 0.115 : 0.065; p2.text(u, sl(a) + 0.0042, t, 0.0032); p2.line(u - 0.011, sl(a), u + 0.011, sl(a), COL.white, 0.0007); if (f === 20) { p2.text(0.020, sl(a) + 0.0042, t, 0.0032); p2.line(0.009, sl(a), 0.031, sl(a), COL.white, 0.0007); } }
p2.text(0.004, sl(-43), 'FRICTION LOCK', 0.0050); for (const u of [-0.018, 0.026, 0.125, -0.126]) p2.screw(u, sl(-48), 0.0024);
for (const s of [-1, 1]) {   // the same scale on both sides, at each trim wheel
  const u = s * 0.163; p2.rect(u - 0.015, sl(-34), u + 0.015, sl(34), '#16110f', { r: 0.002 }); p2.rect(...[u + s * 0.0135, u + s * 0.004].sort((a, b) => a - b).flatMap((x, i) => [x, sl(i ? 22 : 2)]), '#24472e', { r: 0 });
  for (let k = 0; k <= 12; k++) { const v = sl(30 - k * 5); p2.line(u - s * 0.001, v, u - s * (k % 2 ? 0.004 : 0.0065), v, '#e8b9a8', 0.0006); if (k % 2 === 0) p2.text(u - s * 0.0105, v, String(k), 0.0050, { col: '#e8c3b4' }); }
  p2.text(u, sl(38), 'PITCH TRIM', 0.0032);
}

// aft pedestal, front to aft as on a real one: Collins course / heading panel, autopilot controller, STALL WARNING,
// with the curved flap quadrant on their right; behind them, on the left, the PRESS SYS / EMERG PARK BRAKE strip, the two pressurization gauges and the rudder trim
// wheel, the aileron wheel on the aft face and the rubber mat on the right [v3-15m36, v3-16m17, v3-17m59]; pitch trim switches and weather radar are kept beside them [EST]. Only what the photo shows is copied; the
// controls of the course and autopilot panels are drawn, the sim's own autopilot stays on the glareshield.
p3.sub(-0.176, 0.166, 0.114, 0.228, null, { col: '#4f5962' });
{
  const v = 0.207; [[-0.140, 'CRS 1'], [-0.032, 'HDG'], [0.076, 'CRS 2']].forEach(([u, t], i) => {
    p3.circle(u, v, 0.0128, '#1d2024'); p3.text(u, i === 1 ? 0.1745 : 0.200, t, 0.0034); if (i !== 1) p3.circle(u + (i ? -0.030 : 0.030), 0.201, 0.0028, '#3a4148');
    p3.add((S) => { const F = p3.F, w = 0.003; S.gloss.lathe(F, u, v, [[0.0118, w], [0.0118, w + 0.012], [0.0110, w + 0.0135]], C('ckBlack'), { seg: 40, flutes: 0.05 }); S.gloss.lathe(F, u, v, [[0.0098, w + 0.0134], [0.0098, w + 0.0180], [0.0090, w + 0.0190]], C('ckBlack'), { seg: 32 }); });
    p3.text(u, v + 0.0035, 'PUSH', 0.0016, { col: '#cfd2d3' }); p3.text(u, v - 0.0005, i === 1 ? 'HDG' : 'CRS', 0.0020, { col: i === 2 ? '#7fbf7a' : '#cfd2d3' }); p3.text(u, v - 0.0045, i === 1 ? 'SYNC' : 'DIRECT', 0.0016, { col: '#cfd2d3' });
  });
  for (const [u, vv, t] of [[-0.140, 0.180, 'CRS|CTL'], [-0.097, 0.191, 'NAV|DTA'], [-0.070, 0.178, 'ET'], [0.006, 0.178, 'ET'], [0.033, 0.191, 'NAV|DTA'], [0.076, 0.180, 'CRS|CTL']]) p3.lamp(u, vv, 0.0130, 0.0110, t);
  p3.text(-0.032, 0.1705, 'Collins', 0.0020, { col: '#aeb3b6', weight: 400 });
}
p3.sub(-0.176, 0.098, 0.114, 0.162, null, { col: '#4f5962' });
{
  p3.rect(-0.166, 0.147, 0.098, 0.156, '#101113', { r: 0.001 });   // its legends light up: windows APNL and APNR, one-page.mjs
  for (const [u, t] of [[-0.152, 'YAW|ENG'], [-0.120, 'AP|ENG']]) p3.lamp(u, 0.122, 0.0165, 0.0200, t, false, false);
  p3.ptr(-0.064, 0.124, 0.0165, 0, [[-60, ''], [0, ''], [60, '']], null, { col: 'ckBlack' }); p3.text(-0.0855, 0.1440, '◀', 0.0030); p3.text(-0.0425, 0.1440, '▶', 0.0030);
  p3.lamp(-0.020, 0.135, 0.0130, 0.0115, 'SR'); p3.lamp(-0.020, 0.112, 0.0130, 0.0115, '1/2Ø');
  { const u = 0.020, v = 0.124; p3.rect(u - 0.0115, v - 0.0225, u + 0.0115, v + 0.0225, '#0c0d0f', { r: 0.002 }); p3.text(u, v + 0.0180, '▲ DN', 0.0028); p3.text(u, v - 0.0200, '▼ UP', 0.0030);
    p3.add((S) => { for (let k = -7; k <= 7; k++) { const t = k / 8, hgt = 0.0035 + 0.0095 * Math.sqrt(1 - t * t); S.gloss.prism(p3.F, rectL(u - 0.0085, v + t * 0.0160 - 0.0007, u + 0.0085, v + t * 0.0160 + 0.0007, 0.0002, 1), 0.001, hgt, 0.0002, C('ckBlack')); } }); }   // pitch wheel
}
p3.sub(-0.176, 0.030, 0.114, 0.094, null, { col: '#56626c' });
{
  p3.text(-0.024, 0.0825, 'STALL WARNING', 0.0050);   // printed on the panel, no dark strip behind it
  p3.rect(-0.059, 0.039, 0.011, 0.071, '#141516', { r: 0.0015 }); p3.text(-0.024, 0.034, 'TEST', 0.0028);
  for (const [u, t] of [[-0.140, 'SYS 1'], [0.078, 'SYS 2']]) {
    p3.text(u + (u < 0 ? -0.022 : 0.022), 0.074, 'ON', 0.0030); p3.text(u + (u < 0 ? -0.022 : 0.022), 0.050, 'OFF', 0.0030); p3.text(u, 0.034, t, 0.0028);
    p3.toggle(u, 0.060, null, { up: true });
    p3.add((S) => {   // open red flip guard around the switch
      const F = p3.F, R = C('ckRed'); for (const q of [-1, 1]) S.gloss.prism(F, rectL(u + q * 0.0080 - 0.0016, 0.046, u + q * 0.0080 + 0.0016, 0.078, 0.0006, 1), 0.002, 0.0200, 0.0006, R);
      S.gloss.prism(F, rectL(u - 0.0096, 0.0745, u + 0.0096, 0.0790, 0.0008, 1), 0.012, 0.0215, 0.0006, R); S.metal.tube([F.at(u - 0.0110, 0.048, 0.006), F.at(u + 0.0110, 0.048, 0.006)], 0.0018, C('ckSteel'), 10);
    });
  }
}
{   // flap quadrant: curved drum on its own plate, the lever in a slot, detents 0, 15, 25, 45
  const { u, v, h, deg } = FLAP, rd = h + 0.016, A = 30, at = (x, a, dw = 0) => p3.F.at(x, v + (rd + dw) * Math.sin((a * Math.PI) / 180), (rd + dw) * Math.cos((a * Math.PI) / 180) - h);
  p3.sub(0.118, 0.030, 0.176, 0.228, null, { col: '#56626c' }); p3.text(u, 0.040, 'DOWN', 0.0042); p3.text(u, 0.2195, 'FLAP', 0.0040);
  deg.forEach((a, i) => { const y = v + rd * Math.sin((a * Math.PI) / 180); p3.text(0.1255, y, ['0', '15', '25', '45'][i], 0.0042, { anchor: 'start' }); p3.text(0.1695, y, ['0', '15', '25', '45'][i], 0.0042, { anchor: 'end' }); });
  p3.add((S) => {
    const as = Array.from({ length: 25 }, (_, k) => -A + (2 * A * k) / 24), P = C('ckPlate');
    for (const [a0, a1] of [[0.1315, 0.1450], [0.1530, 0.1665]]) {
      S.paint.grid([as.map((a) => at(a1, a)), as.map((a) => at(a0, a))].map((r) => r.map(D.toG)), P, false);   // top
      for (const [x, q] of [[a0, 1], [a1, 0]]) { const r = [as.map((a) => at(x, a)), as.map((a) => p3.F.at(x, v + rd * Math.sin((a * Math.PI) / 180), 0))]; S.paint.grid((q ? r : [...r].reverse()).map((y) => y.map(D.toG)), P, false); }
      for (const [a, q] of [[-A, 1], [A, 0]]) { const r = [[at(a0, a), at(a1, a)], [p3.F.at(a0, v + rd * Math.sin((a * Math.PI) / 180), 0), p3.F.at(a1, v + rd * Math.sin((a * Math.PI) / 180), 0)]]; S.paint.grid((q ? r : [...r].reverse()).map((y) => y.map(D.toG)), P, false); }
    }
    for (const a of deg) for (const x of [0.1450, 0.1530]) S.metal.tube([at(x, a + 1.2, 0.0015), at(x, a - 1.2, 0.0015)], 0.0016, C('ckChrome'), 8);   // detent notches beside the slot
  });
}
p3.sub(-0.176, -0.136, -0.129, 0.026, null, { col: '#5b6d6c' });   // green-grey strip
{
  const u = -0.1525; ['AUTO', 'MAN', 'DUMP'].forEach((t, i) => p3.text(-0.1665, 0.0095 - i * 0.0085, t, 0.0026)); p3.text(-0.1430, 0.0175, 'PRESS SYS', 0.0026);
  p3.toggle(-0.1435, 0.001, null, { up: true, tip: 'ckSteel' });
  p3.add((S) => { const F = p3.F, Y = C('ckYellow'), x = -0.1435; for (const q of [-1, 1]) S.gloss.prism(F, rectL(x + q * 0.0070 - 0.0012, -0.0120, x + q * 0.0070 + 0.0012, 0.0070, 0.0005, 1), 0.002, 0.0150, 0.0005, Y); S.gloss.prism(F, rectL(x - 0.0082, -0.0140, x + 0.0082, -0.0085, 0.0008, 1), 0.002, 0.0150, 0.0006, Y); });
  p3.circle(u, -0.040, 0.0165, '#2b3034'); p3.text(u - 0.0085, -0.0505, 'DN', 0.0030); p3.text(u + 0.0090, -0.0495, 'UP', 0.0030); p3.text(u - 0.0115, -0.034, '◀', 0.0030); p3.text(u + 0.0115, -0.034, '▶', 0.0030);
  p3.add((S) => S.gloss.lathe(p3.F, u, -0.040, [[0.0165, 0.001], [0.0165, 0.0032], [0.0158, 0.0036], [0.0066, 0.0036]], C('ckBlack'), { seg: 40, cap: false }));
  p3.knob(u, -0.040, 0.0068, { h: 0.020, w: 0.0036 }); p3.line(-0.171, -0.063, -0.134, -0.063, COL.white, 0.0005); p3.text(u, -0.0705, 'EMERG/PARK', 0.0032); p3.text(u, -0.0755, 'BRAKE', 0.0032); p3.rect(u - 0.006, -0.1315, u + 0.006, -0.1245, '#0b0c0d', { r: 0.001 });
}
p3.gauge(-0.0850, -0.0150, 0.0330); p3.gauge(-0.0850, -0.0960, 0.0330);
p3.add((S) => { for (const [a, b, r] of [[-1, 1, 0.0034], [-1, -1, 0.0034], [1, -1, 0.0048]]) S.gloss.lathe(p3.F, -0.0850 + a * 0.0315, -0.0960 + b * 0.0315, [[r, 0.005], [r, 0.0135], [r * 0.86, 0.0145]], C('ckBlack'), { seg: 24, flutes: 0.08 }); });
{   // rudder trim: engraved black ring on the panel, bright knurled wheel over it (RUD_TRIM turns it, one-page.mjs)
  const { u, v, r } = RUD_TRIM; p3.circle(u, v, r + 0.0085, '#17191b');
  for (let k = -10; k <= 10; k++) { const a = (k * 12 * Math.PI) / 180, q = k % 2 ? 0.0055 : 0.0040; p3.line(u + (r + q) * Math.sin(a), v + (r + q) * Math.cos(a), u + (r + 0.0078) * Math.sin(a), v + (r + 0.0078) * Math.cos(a), COL.white, 0.0005); }
  p3.circle(u, v, r - 0.0045, '#b9bcbe'); p3.text(u, v + 0.021, 'RUDDER', 0.0052, { col: '#3c4044' }); p3.text(u, v + 0.013, 'TRIM', 0.0052, { col: '#3c4044' }); p3.text(u - 0.018, v - 0.019, 'NOSE L', 0.0036, { col: '#3c4044' }); p3.text(u + 0.018, v - 0.019, 'NOSE R', 0.0036, { col: '#3c4044' });
  p3.add((S) => {
    S.gloss.lathe(p3.F, u, v, [[r + 0.0085, 0.0002], [r + 0.0085, 0.0012]], C('ckBlack'), { seg: 48, cap: false });
    S.metal.lathe(p3.F, u, v, [[r - 0.003, 0.0030], [r, 0.0045], [r, 0.0200], [r - 0.0015, 0.0215], [r - 0.0046, 0.0218]], C('ckAlu'), { seg: 96, flutes: 0.022, cap: false, exact: Solid.K < 0.001 });
    S.tex.prism(p3.F, circL(u, v, r - 0.0045, 7), 0.0205, 0.0219, 0.0001, p3.uv(u, v + r - 0.006), { top: p3.uv });
    S.gloss.lathe(p3.F, u, v, [[0.0085, 0.0218], [0.0085, 0.0226], [0.0070, 0.0230]], C('ckBlack'), { seg: 32 });
  });
}
p3.add((S) => {   // aileron trim: black knurled wheel on the aft face
  const { F, u, v, r } = AIL_TRIM; S.metal.lathe(F, u, v, [[r + 0.005, 0.0002], [r + 0.005, 0.0050], [r + 0.003, 0.0060]], C('ckSteel'), { seg: 48 }); S.gloss.lathe(F, u, v, [[r - 0.006, 0.0055], [r - 0.006, 0.0140], [r, 0.0150], [r, 0.0300], [r - 0.003, 0.0320]], C('ckBlack'), { seg: 80, flutes: 0.028, exact: Solid.K < 0.001 });
  S.paint.prism({ at: (x, y, z) => F.at(u + x, v + y, z) }, rectL(-0.0010, r * 0.45, 0.0010, r * 0.85, 0.0003, 1), 0.0316, 0.0324, 0.0001, C('ckWhite'));
});
p3.sub(-0.040, -0.040, 0.176, 0.026, 'PITCH TRIM', {}); p3.text(0.010, -0.0290, 'PITCH 1', 0.0032); p3.text(0.055, -0.0290, 'PITCH 2', 0.0032); p3.toggle(0.010, -0.014, '', { up: true }); p3.toggle(0.055, -0.014, '', { up: true }); p3.btn(0.125, -0.010, 0.042, 0.016, 'TRIM|CUTOUT', { fill: '#5a1a16', th: 0.0030 });
p3.sub(-0.040, -0.120, 0.176, -0.044, null, {});   // the radar panel is the WXP-85 under the MFD: a blank plate here
p3.rect(-0.062, -0.229, 0.176, -0.1245, '#121314', { r: 0.003 });   // rubber mat with its studs
p3.add((S) => {
  S.paint.prism(p3.F, rectL(-0.062, -0.229, 0.176, -0.1245, 0.003, 2), 0.0002, 0.0045, 0.0010, C('ckBlack')); S.paint.bezel(p3.F, rectL(-0.062, -0.229, 0.176, -0.1245, 0.003, 2), rectL(-0.0585, -0.2255, 0.1725, -0.128, 0.0025, 2), 0.004, 0.0085, 0.0006, 0.0040, C('ckBlack'));
  for (let i = 0; i < 22; i++) for (let j = 0; j < 9; j++) S.paint.lathe(p3.F, -0.0525 + i * 0.01045, -0.2205 + j * 0.0109, [[0.0030, 0.0044], [0.0024, 0.0072], [0.0012, 0.0079]], C('ckBlack'), { seg: 8 });
});
p3.add((S) => {   // EMERG / PARK BRAKE: black shaft, flat grip with yellow and white patches reaching over the left edge [v3-16m17]
  const F = PED3.F, u = -0.1525, v = -0.1000; S.metal.lathe(F, u, v, [[0.0100, 0.002], [0.0100, 0.0052], [0.0070, 0.0060]], C('ckSteel'), { seg: 28 }); S.gloss.tube([F.at(u, v, 0.003), F.at(u, v, 0.044)], 0.0045, C('ckBlack'), 14);
  S.gloss.prism(F, rectL(u - 0.058, v - 0.0092, u + 0.028, v + 0.0092, 0.0085, 6), 0.0400, 0.0520, 0.0040, C('ckBlack'), { round: 5, bottom: true });
  for (let i = 0; i < 8; i++) for (const q of [-1, 1]) { const B = { at: (x, y, z) => F.at(u - 0.0495 + i * 0.0100 + x + y * 0.5, v + q * 0.0034 + y, z) }; S.gloss.prism(B, rectL(-0.0036, -0.0024, 0.0036, 0.0024, 0.0002, 1), 0.0516, 0.0523, 0.0001, C((i + (q > 0 ? 1 : 0)) % 2 ? 'ckYellow' : 'ckWhite')); }
});

// side consoles
for (const [f, s] of [[conL, -1], [conR, 1]]) {
  f.sub(-0.125, -0.060, 0.125, 0.215, s < 0 ? 'OXYGEN / MIC' : null, { col: '#50575f' });
  f.sub(-0.125, -0.470, 0.125, -0.075, 'CHARTS', { col: '#33373c' }); f.rect(-0.100, -0.440, 0.100, -0.110, '#1c1e21', { r: 0.006, stroke: '#5a616a', sw: 0.0015 });
  if (s < 0) { f.knob(-0.070, 0.135, 0.012, { label: 'O2 FLOW', ticks: 9 }); f.knob(0.0, 0.135, 0.012, { label: 'MIC VOL', ticks: 9 }); f.gauge(0.072, 0.130, 0.026); for (let i = 0; i < 4; i++) f.toggle(-0.075 + i * 0.05, 0.040, ['TEST', 'MASK', 'HOT MIC', 'SPKR'][i]); f.btn(0, -0.025, 0.060, 0.018, 'PRESS TO TEST'); }
  if (s > 0) f.rect(-0.112, -0.050, 0.112, 0.205, '#141517', { r: 0.004 });   // under the black ribbed grille
}

for (const f of [wL, wR]) {
  f.sub(-0.110, 0.004, 0.110, 0.093, 'AUDIO JACKS / OXYGEN', { col: COL.plate }); f.sub(-0.110, -0.093, 0.110, -0.002, 'MAP LIGHT', { col: COL.plate });
  [['HEADSET', -0.075], ['MIC', -0.040], ['MASK', -0.005]].forEach(([t, u]) => { f.push(u, 0.045, 0.0085); f.text(u, 0.026, t, 0.0038); });
  f.knob(0.052, 0.047, 0.0125, { label: 'OXY FLOW', ticks: 9 }); f.ann(0.088, 0.047, 'FLOW', { c: 'g' }); f.knob(-0.070, -0.046, 0.0115, { label: 'DIM', ticks: 9 }); f.toggle(-0.020, -0.048, 'ON'); f.toggle(0.020, -0.048, 'CHART'); f.knob(0.070, -0.046, 0.0115, { label: 'FOOT AIR', ticks: 5 });
}

drawOverhead(over, brk, svg, hsvg, (u0, v0, u1, v1) => new Face(OVER.F, u0, v0, u1, v1, 568, 2378, 3000, '#141517'));   // what the lid of the flap override covers, in the free black square of the atlas
// windows of the shared live pages on faces that are only known here
const AUX = UNITS.find((u) => u.id === 'AUX'), OVH = UNITS.find((u) => u.id === 'OVH');
OVH.parts = GAUGES.map((q, i) => ({ face: { F: over.F }, u: q.u, v: q.v, size: [2 * q.r, 2 * q.r], round: true, lift: 0.0046, uv: [(i % 4) / 4, ((i >> 2) * 256) / OVH_PX[1], (i % 4) / 4 + 0.25, ((i >> 2) * 256 + 256) / OVH_PX[1]] }));
for (const a of ANNS) {   // the lit faces of the annunciators, on top of their caps: the part of the cell with the shape of the cap
  const i = OVH_LIGHTS.indexOf(a.id); if (i < 0) throw new Error(`unknown annunciator ${a.id}`);
  const w = a.bw - 0.0030, h = a.bh - 0.0030, k = Math.min((CELL.w - 3) / w, (CELL.h - 3) / h), cx = (i % CELL.cols + 0.5) * CELL.w, cy = CELL.top + (Math.floor(i / CELL.cols) + 0.5) * CELL.h;
  OVH.parts.push({ face: { F: over.F }, u: a.u, v: a.v, size: [w, h], lift: 0.0089, uv: [(cx - (k * w) / 2) / OVH_PX[0], (cy - (k * h) / 2) / OVH_PX[1], (cx + (k * w) / 2) / OVH_PX[0], (cy + (k * h) / 2) / OVH_PX[1]] });
}
if (new Set(ANNS.map((a) => a.id)).size !== OVH_LIGHTS.length || ANNS.length !== OVH_LIGHTS.length) throw new Error('annunciators drawn and lit do not match');
AUX.parts.push({ k: 'O2C', face: { F: conL.F }, u: 0.072, v: 0.130, size: [0.052, 0.052], round: true, lift: 0.0042, uv: auxUv('O2C') });

// ---- geometry ----------------------------------------------------------------------------------------------------------------------------
function build(name, lod) {
  Solid.K = lod ? 0.003 : 0.00035;
  const g = new Gltf(name);
  const tPal = g.texture('EMB120_PALETTE.PNG.DDS'), tAt = g.texture('EMB120_COCKPIT.PNG.DDS');
  const mat = (n, t, metal, rough, more = {}) => g.material(n, { doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: t }, metallicFactor: metal, roughnessFactor: rough }, ...more });
  const M = { tex: mat('EMB120_CkAtlas', tAt, 0.0, 0.72), paint: mat('EMB120_CkPaint', tPal, 0.0, 0.78), gloss: mat('EMB120_CkPlastic', tPal, 0.0, 0.38), metal: mat('EMB120_CkSteel', tPal, 0.85, 0.34), cloth: mat('EMB120_CkCloth', tPal, 0.0, 0.95) };
  const colTag = lod ? {} : { extensions: { ASOBO_tags: { tags: ['Collision'] } } };
  const MClick = {
    gloss: mat('EMB120_CkLeverPlastic', tPal, 0.0, 0.38, colTag),
    paint: mat('EMB120_CkLeverPaint', tPal, 0.0, 0.78, colTag),
    hit: g.material('EMB120_CkHitbox', { pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 0], metallicFactor: 0, roughnessFactor: 1 }, alphaMode: 'BLEND', doubleSided: true, ...colTag }),
  };
  const mats = {}, screenMat = (u) => (mats[u.id] ??= g.material(`$EMB120_${u.id}`, { emissiveFactor: [1, 1, 1], ...(u.touch ? { extensions: { ASOBO_tags: { tags: ['Collision'] } } } : {}) }));
  /** Windows of a live page: rectangles, or discs (round) inscribed in their part of the page. */
  const screenNode = (nm, u, parts, ...place) => {
    const s = new Solid();
    for (const { face: { F }, u: a, v: b, size: [w, h], round, lift, uv: [x0, y0, x1, y1] } of parts) {
      const L = round ? Array.from({ length: 48 }, (_, i) => [0.5 * Math.cos((i * Math.PI) / 24), 0.5 * Math.sin((i * Math.PI) / 24)]) : [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
      s.cap(L.map(([p, q]) => D.toG(F.at(a + p * w, b + q * h, lift))), (k) => [lerp(x0, x1, L[k][0] + 0.5), lerp(y1, y0, L[k][1] + 0.5)]);
    }
    return addSolid(g, nm, s, screenMat(u), ...place);
  };
  const set = () => ({ tex: new Solid(), paint: new Solid(), gloss: new Solid(), metal: new Solid(), cloth: new Solid() });
  const slot = (S, F, u, v, w, r = 0.0052) => { S.metal.lathe(F, u, v, [[r, w - 0.002], [r, w + 0.0010], [r * 0.86, w + 0.0018]], C('ckFer'), { seg: 20 }); if (lod === 0) S.gloss.prism(F, rectL(u - r * 0.8, v - 0.0007, u + r * 0.8, v + 0.0007, 0.0002, 1), w + 0.0016, w + 0.0020, 0.0001, C('ckBlack')); };
  /** Quick-donning mask box: olive casting with two doors, RESET/TEST slide, black regulator between red grips, braided hose. */
  const maskBox = (Q, F, q, side, zl, yi) => {
    const c = q * 0.130, B = { at: (u, v, w) => F.at(c + u, v - 0.004, w + 0.012) }, O = C('ckOlive'), OL = C('ckOliveL'), P = (u0, v0, u1, v1, w0, w1, col, S = Q.paint, r = 0.0025, ch = 0.0012) => S.prism(B, rectL(u0, v0, u1, v1, r, 3), w0, w1, ch, col, { round: 2 });
    Q.gloss.prism(B, rectL(-0.0800, -0.0885, 0.0800, 0.0885, 0.003, 3), -0.002, 0.0012, 0.0003, C('ckBlack')); P(-0.0780, -0.0865, 0.0780, 0.0865, 0, 0.0060, O);
    P(-0.0560, -0.0840, 0.0560, 0.0840, 0.005, 0.0070, C('ckBlack'), Q.gloss);   // the dark inside seen between the doors
    for (const [a, b] of [[-0.069, 0.066], [0.069, 0.066], [-0.069, -0.070], [0.069, -0.070]]) slot(Q, B, a, b, 0.006);
    const door = (u0, v0, u1, v1) => { Q.paint.bezel(B, rectL(u0, v0, u1, v1, 0.003, 3), rectL(u0 + 0.0045, v0 + 0.0045, u1 - 0.0045, v1 - 0.0045, 0.002, 3), 0.005, 0.0185, 0.0016, -0.0090, OL); P(u0 + 0.004, v0 + 0.004, u1 - 0.004, v1 - 0.004, 0.006, 0.0092, O); };
    door(-0.0530, 0.0220, 0.0120, 0.0830); door(0.0150, 0.0300, 0.0580, 0.0830);
    Q.paint.lathe(B, 0.0400, 0.0590, [[0.0150, 0.008], [0.0150, 0.0190], [0.0118, 0.0190], [0.0112, 0.0110]], OL, { seg: 32, cap: false }); Q.gloss.lathe(B, 0.0400, 0.0590, [[0.0116, 0.0112], [0.0060, 0.0122]], C('windshield'), { seg: 28 });
    for (const [u0, u1, v0, v1, n] of [[-0.0660, -0.0480, -0.0480, 0.0190, 3], [0.0520, 0.0660, -0.0420, 0.0250, 3]]) { P(u0, v0, u1, v1, 0.005, 0.0200, OL); for (let i = 0; i < n; i++) Q.gloss.lathe(B, (u0 + u1) / 2, lerp(v0, v1, (i + 1) / (n + 1)), [[0.0013, 0.0195], [0.0011, 0.0203]], C('ckBlack'), { seg: 10 }); }
    {   // RESET/TEST: legend above a black slide with its thumb ledge
      const X = -0.0335, L = { at: (u, v, w) => B.at(X + u, 0.0010 + v, w) }; Q.tex.prism(L, rectL(RT.u0, RT.v0, RT.u1, RT.v1, 0.0015, 2), 0.005, 0.0215, 0.0008, RT.uv(RT.u0 + 0.0012, -0.012), { top: RT.uv });
      P(X - 0.0125, -0.0800, X + 0.0125, -0.0175, 0.005, 0.0230, C('ckBlack'), Q.gloss); P(X - 0.0095, -0.0340, X + 0.0095, -0.0120, 0.021, 0.0290, C('ckBlack'), Q.gloss, 0.003, 0.002); P(X - 0.0125, -0.0400, X + 0.0125, -0.0335, 0.021, 0.0400, C('ckBlack'), Q.gloss, 0.001, 0.0015);
    }
    { const L = { at: (u, v, w) => B.at(0.0300 + u, -0.0600 + v, w) }; Q.tex.prism(L, rectL(CAUT.u0, CAUT.v0, CAUT.u1, CAUT.v1, 0.0015, 2), 0.005, 0.0195, 0.0008, CAUT.uv(CAUT.u0 + 0.0012, -0.016), { top: CAUT.uv }); }
    Q.gloss.lathe(B, -0.0050, -0.0420, [[0.0090, 0.006], [0.0090, 0.0140], [0.0060, 0.0165]], C('ckRed'), { seg: 26 });   // shut-off valve deep in the box
    // regulator and grips lean out of the box
    const M = { at: (u, v, w) => B.at(0.0140 + u, 0.0020 + v + w * 0.16, w) };
    const G = (u0, v0, u1, v1, w0, w1, col, r = 0.003, ch = 0.002) => Q.gloss.prism(M, rectL(u0, v0, u1, v1, r, 3), w0, w1, ch, col, { round: 3 });
    G(-0.0240, -0.0150, 0.0240, 0.0270, 0.006, 0.0480, C('ckBlack')); G(-0.0205, 0.0010, -0.0050, 0.0240, 0.046, 0.0530, C('ckGlare')); G(0.0050, 0.0010, 0.0205, 0.0240, 0.046, 0.0530, C('ckGlare')); G(-0.0100, -0.0240, 0.0100, 0.0040, 0.030, 0.0560, C('ckBlack')); G(-0.0060, 0.0240, 0.0180, 0.0330, 0.020, 0.0440, C('ckBlack'));
    for (const t of [-1, 1]) {   // red grips: a tall paddle, splayed, with a foot turned in under the regulator
      const K = { at: (u, v, w) => M.at(t * (0.0290 + w * 0.10) + u, v, w) }; Q.gloss.prism(K, (o = 0) => rectL(-0.0042, -0.0430, 0.0042, 0.0230, 0.0030, 4)(o), 0.012, 0.0640, 0.0022, C('ckRed'), { round: 3 });
      G(t > 0 ? 0.0100 : -0.0330, -0.0280, t > 0 ? 0.0330 : -0.0100, -0.0190, 0.034, 0.0560, C('ckRed'));
    }
    // sleeve and braided hose: down over the ledge in a loop and back up into the box, with the thin black lead beside it
    const n = lod ? 4 : 18, h0 = M.at(0, -0.0120, 0.0520), W = (u, d, z) => { const p = B.at(u, 0, d); return [p[0], p[1], zl + z]; }, sl = M.at(0.0060, -0.0430, 0.0740);
    Q.paint.tube([h0, sl], [0.0100, 0.0118], C('ckFrame'), lod ? 8 : 18);
    const hose = cr([sl, B.at(0.0260, -0.0700, 0.0900), W(0.0300, 0.105, 0.024), W(0.0120, 0.125, 0.0105), W(-0.0140, 0.110, 0.0110), W(-0.0240, 0.070, 0.0150), B.at(-0.0180, -0.0740, 0.0330), B.at(-0.0080, -0.0560, 0.0100)], n);
    Q.cloth.tube(hose, hose.map((_, i) => (lod ? 0.0082 : 0.0080 + 0.0004 * (i % 2))), C('ckHose'), lod ? 8 : 16);
    Q.gloss.tube(cr([M.at(-0.0060, -0.0140, 0.0500), B.at(0.0060, -0.0540, 0.0760), W(0.0060, 0.090, 0.012), W(-0.0100, 0.082, 0.0040), W(-0.0300, 0.060, 0.0050), B.at(-0.0150, -0.0800, 0.0180)], n), 0.0027, C('ckBlack'), 10);
  };
  /** PAX OXYGEN selector on its plate, corners cut off below. */
  const paxPlate = (Q) => {
    const L = (d = 0) => [[PAX.u0 + d, PAX.v1 - d], [PAX.u0 + d, -0.012 - d * 0.4], [PAX.u0 + 0.026 + d * 0.5, PAX.v0 + d], [PAX.u1 - 0.026 - d * 0.5, PAX.v0 + d], [PAX.u1 - d, -0.012 - d * 0.4], [PAX.u1 - d, PAX.v1 - d]];
    Q.tex.prism(PAX.F, L, -0.004, 0.0030, 0.0010, PAX.uv(PAX.u0 + 0.003, 0.03), { top: PAX.uv }); hardware({ hw: PAX.hw }, Q);
    for (const [u, v] of [[-0.064, 0.040], [0.064, 0.040], [-0.046, -0.040], [0.046, -0.040]]) slot(Q, PAX.F, u, v, 0.0030, 0.0040);
  };
  /** Louvres and the jack strip at the foot of the wall; on the right the coiled headset lead is plugged in. */
  const wallFittings = (Q, F, side, zl) => {
    const q = F.q, U = (u) => u * -q;   // U: from the mask box towards the tail
    for (let r = 0; r < 6; r++) for (const k of [0, 1]) { const u = U(0.222 + k * 0.022), v = -0.088 + r * 0.0105; Q.gloss.prism(F, rectL(u - 0.0092, v - 0.0026, u + 0.0092, v + 0.0026, 0.0025, 4), 0.0110, 0.0124, 0.0001, C('ckBlack')); Q.paint.prism(F, rectL(u - 0.0095, v + 0.0020, u + 0.0095, v + 0.0042, 0.0008, 1), 0.0110, 0.0150, 0.0006, C('ckPanel')); }
    const J = { at: (u, v, w) => { const a = 0.75, c = Math.cos(a), d = Math.sin(a), p = F.at(U(0.105) + u, 0, 0.012 + 0.006 + w * c - v * d * 0.5); return [p[0], p[1], zl + 0.012 + v * c + w * d * 0.5]; } };
    Q.paint.prism(J, rectL(-0.078, -0.016, 0.078, 0.020, 0.002, 2), -0.010, 0.008, 0.002, C('ckConsole')); Q.gloss.prism(J, rectL(-0.062, -0.011, 0.062, 0.012, 0.001, 1), 0.006, 0.0125, 0.0010, C('bayBrown'));
    const JK = [-0.042, -0.014, 0.014, 0.042]; for (const u of JK) { Q.metal.lathe(J, u, 0, [[0.0066, 0.012], [0.0066, 0.0150], [0.0040, 0.0155]], C('ckBrass'), { seg: 20, cap: false }); Q.gloss.lathe(J, u, 0, [[0.0042, 0.0128], [0.0040, 0.0132]], C('ckBlack'), { seg: 14 }); }
    for (const u of [-0.071, 0.071]) slot(Q, J, u, 0.002, 0.008, 0.0036);
    {
      const u = U(0.042), a = J.at(u, 0, 0.012), b = J.at(u, 0, 0.050), y0 = 0.742, x0 = b[0] - 0.050; Q.gloss.tube([a, b], [0.0068, 0.0056], C('ckBlack'), 14);
      const run = cr([b, [b[0] - 0.012, b[1] - 0.030, zl + 0.022], [x0 + 0.018, 0.880, zl + 0.018], [x0, 0.810, zl + 0.017], [x0 - 0.006, y0 + 0.012, zl + 0.012], [x0 - 0.008, y0 - 0.024, zl - 0.050], [x0 - 0.010, y0 - 0.026, zl - 0.190]], 10), cut = 26;
      Q.gloss.tube(run.slice(0, cut + 1), 0.0030, C('ckBlack'), 10);
      const co = run.slice(cut), len = [0]; for (let i = 1; i < co.length; i++) len.push(len[i - 1] + Math.hypot(...sub(co[i], co[i - 1]))); const T = len.at(-1), turns = Math.round(T / 0.0072), N = lod ? 0 : turns * 12, pts = [];
      for (let i = 0; i <= N; i++) { const d = (T * i) / N; let k = 0; while (k < co.length - 2 && len[k + 1] < d) k++; const f = (d - len[k]) / (len[k + 1] - len[k]), p = co[k].map((v, n) => lerp(v, co[k + 1][n], f)), t = norm(sub(co[Math.min(co.length - 1, k + 1)], co[k])), e1 = norm(cross(t, [1, 0, 0.01])), e2 = cross(t, e1), g = (2 * Math.PI * i) / 12; pts.push(p.map((v, n) => v + 0.0082 * (e1[n] * Math.cos(g) + e2[n] * Math.sin(g)))); }
      Q.gloss.tube(lod ? co : pts, lod ? 0.0095 : 0.0026, C('ckBlack'), 7);
    }
  };
  // hidden edges (housing, firewall, floor, hood) that would reach past the skin are pulled back to just inside it
  build.R ||= skinRadii();
  const outside = (P, i) => { const gx = P[i], gy = P[i + 1] - AXZ, x = P[i + 2], t = (Math.atan2(-gx, gy) * 180) / Math.PI; if (Math.abs(t) > 139 || x < XS[0] || x > XS[SX - 1]) return null;
    const r = skinRadii.raw[Math.round(((x - XS[0]) / (XS[SX - 1] - XS[0])) * (SX - 1))][Math.round(((t + 140) / 280) * (ST - 1))], h = Math.hypot(gx, gy); return { d: h - r, f: (r - 0.002) / h }; };
  const near = build.near ||= skinRadii.raw.map((row, i) => row.map((_, k) => { let m = 9; for (let a = -1; a <= 1; a++) for (let b = -2; b <= 2; b++) m = Math.min(m, skinRadii.raw[Math.min(SX - 1, Math.max(0, i + a))][Math.min(ST - 1, Math.max(0, k + b))]); return m; }));
  const nearAt = (x, t) => {   // between the samples: the nearest one alone cut the coaming in steps
    const a = Math.min(SX - 1.001, ((x - XS[0]) / (XS[SX - 1] - XS[0])) * (SX - 1)), b = Math.min(ST - 1.001, ((t + 140) / 280) * (ST - 1)), i = Math.floor(a), k = Math.floor(b); return lerp(lerp(near[i][k], near[i][k + 1], b - k), lerp(near[i + 1][k], near[i + 1][k + 1], b - k), a - i); };
  const clamp = (P) => { for (let i = 0; i < P.length; i += 3) { const gx = P[i], gy = P[i + 1] - AXZ, x = P[i + 2], t = (Math.atan2(-gx, gy) * 180) / Math.PI; if (Math.abs(t) > 139 || x < XS[0] || x > XS[SX - 1]) continue;
    const r = nearAt(x, t) - 0.006, h = Math.hypot(gx, gy); if (h > r) { P[i] *= r / h; P[i + 1] = AXZ + gy * (r / h); } } };
  const put = (nm, S, o, parent, po) => { if (!parent && nm !== 'CK_WINDOWS' && nm !== 'CK_LINING') for (const k in S) clamp(S[k].P); for (const k in S) if (S[k].I.length) addSolid(g, `${nm}_${k.toUpperCase()}`, S[k], M[k], o, parent, po); };
  /** Lettered plate that may reach past the skin: pulled in cell by cell, and each corner takes the lettering of the place it ends at. */
  const facePlate = (S, f, args) => {
    const T = S.tex, n0 = T.count; T.plate(f.F, ...args, 0.012); clamp(T.P); const O = f.F.at(0, 0, 0), ax = [[1, 0, 0], [0, 1, 0]].map((q) => sub(f.F.at(...q, 0), O));
    for (let i = n0; i < T.count; i++) if (T.UV[i * 2] * AT > f.X - 1) { const [x, y, z] = T.P.slice(i * 3, i * 3 + 3), [u, v] = ax.map((e) => dot(sub([z, -x, y], O), e)), q = f.uv(Math.min(f.u1 - 0.0015, Math.max(f.u0 + 0.0015, u)), Math.min(f.v1 - 0.0015, Math.max(f.v0 + 0.0015, v))); T.UV[i * 2] = q[0]; T.UV[i * 2 + 1] = q[1]; }
  };
  const hardware = (f, S) => { if (lod === 0) for (const h of f.hw) h(S); };
  const hole = (u, m = 0.001) => [u.u - u.size[0] / 2 - m, u.v - u.size[1] / 2 - m, u.u + u.size[0] / 2 + m, u.v + u.size[1] / 2 + m];
  const byFace = (f) => UNITS.filter((u) => u.face === f);

  const cr = (pts, n = 10) => { const out = []; for (let i = 0; i < pts.length - 1; i++) { const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]]; for (let k = 0; k < n; k++) { const t = k / n; out.push(b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } } out.push(pts[pts.length - 1]); return out; };
  // main panel: clipped outline, a cut-out per screen or dial, return to the side walls and firewall
  const trim = (S, F, Lo, Li, w, c) => S.paint.bezel(F, Lo, Li, w - 0.002, w, 0.0004, -w + 0.002, C(c));
  {
    const S = set(), F = PANEL.F, r0 = 0.0275;
    const holes = byFace(PANEL).flatMap((u) => (u.dials ? u.dials.map(([a, b]) => [u.u + a - 0.0285, u.v + b - 0.0285, u.u + a + 0.0285, u.v + b + 0.0285]) : u.parts ? u.parts.map((p) => hole({ ...p, size: u.size })) : [hole(u)]));
    S.tex.plate(F, main.u0, main.v0, main.u1, main.v1, holes, main.uv, 0.030, main.uv(...GREY(main)), PANEL.outline);
    hardware(main, S);
    for (const u of byFace(PANEL)) {
      const [hw, hh] = [u.size[0] / 2, u.size[1] / 2], open = 0.0015, grey = C('ckBezel'), dark = C('ckBlack');
      const R = (a, b, r, seg = 4) => rectL(u.u - hw - a, u.v - hh - b, u.u + hw + a, u.v + hh + b, r, seg);
      if (['ASI', 'ALT', 'VSI'].includes(u.unit)) {
        S.gloss.bezel(F, octL(u.u - hw - 0.0055, u.v - hh - 0.0055, u.u + hw + 0.0055, u.v + hh + 0.0055, 0.014), circL(u.u, u.v, hw - 0.0015, 7), 0, 0.0065, 0.0012, 0.005, grey, { inner: dark });
        if (lod === 0) for (const a of [-1, 1]) for (const b of [-1, 1]) S.metal.lathe(F, u.u + a * (hw - 0.0015), u.v + b * (hh - 0.0015), [[0.0022, 0.006], [0.0018, 0.0072]], C('ckSteel'), { seg: 10 });
        if (lod === 0 && u.unit === 'ALT') S.gloss.lathe(F, u.u + hw - 0.002, u.v - hh + 0.002, [[0.0062, 0.006], [0.0056, 0.017], [0.0045, 0.018]], C('ckKnob'), { seg: 20, flutes: 0.06 });
      } else if (u.dials) u.dials.forEach(([a, b], k) => {   // round engine dials: octagonal bezels, yellow frame on the torque pair
        const [cu, cv] = [u.u + a, u.v + b], q = 0.0318; S.gloss.bezel(F, octL(cu - q, cv - q, cu + q, cv + q, 0.0115), circL(cu, cv, r0 - 0.0005, 7), 0, 0.0055, 0.0010, 0.005, grey, { inner: dark });
        if (k === 2 || k === 3) S.gloss.bezel(F, octL(cu - q + 0.0005, cv - q + 0.0005, cu + q - 0.0005, cv + q - 0.0005, 0.0115), octL(cu - q + 0.0030, cv - q + 0.0030, cu + q - 0.0030, cv + q - 0.0030, 0.0105), 0.004, 0.0068, 0.0005, -0.004, C('ckYellow'));
      });
      else if (u.parts) { for (const p of u.parts) S.gloss.bezel(F, rectL(p.u - hw - 0.0030, p.v - hh - 0.0030, p.u + hw + 0.0030, p.v + hh + 0.0030, 0.0018, 3), rectL(p.u - hw + 0.0005, p.v - hh + 0.0005, p.u + hw - 0.0005, p.v + hh - 0.0005, 0.0010, 3), 0.002, 0.0048, 0.0006, 0.005, dark, { inner: dark }); }
      else if (u.unit === 'WXP' || u.unit === 'DCP') { const b = 0.005; S.gloss.bezel(F, R(b, b, 0.005), R(-open, -open, 0.002), 0, 0.006, 0.0015, 0.005, grey, { inner: dark }); if (u.unit === 'WXP') trim(S, F, R(b - 0.0008, b - 0.0008, 0.005), R(b - 0.0020, b - 0.0020, 0.004), 0.0064, 'ckTrim'); }
      else if (u.unit === 'MFD') {   // tall bezel: line keys either side, a row of five under the tube
        S.gloss.bezel(F, rectL(u.u - 0.0825, -0.026, u.u + 0.0825, 0.1005, 0.008, 4), R(-open, -open, 0.006), 0, 0.011, 0.0020, 0.005, grey, { inner: dark }); trim(S, F, rectL(u.u - 0.0805, -0.024, u.u + 0.0805, 0.0985, 0.007, 4), rectL(u.u - 0.0790, -0.0225, u.u + 0.0790, 0.0970, 0.006, 4), 0.0114, 'ckTrim');
        if (lod === 0) {
          for (const [, , a, b] of MFD_KEYS) S.paint.prism(F, rectL(u.u + a - 0.0046, b - 0.0046, u.u + a + 0.0046, b + 0.0046, 0.001, 2), 0.0105, 0.0128, 0.0004, C('ckTrim'));   // rims; the caps carry their legends (main.btn)
          S.gloss.lathe(F, u.u + MFD_PWR.u, MFD_PWR.v, [[0.0034, 0.0105], [0.0032, 0.0135], [0.0026, 0.0140]], C('ckBlack'), { seg: 20 }); S.gloss.lathe(F, u.u + MFD_INT.u, MFD_INT.v, [[0.0036, 0.0105], [0.0034, 0.0175], [0.0028, 0.0182]], C('ckKnob'), { seg: 20, flutes: 0.07 });
          for (const a of [-1, 1]) S.gloss.lathe(F, u.u + a * 0.0690, -0.0125, [[0.0058, 0.010], [0.0054, 0.020], [0.0042, 0.021]], C('ckKnob'), { seg: 24, flutes: 0.07 });
        }
      } else {   // EFIS tube: thin grey rim, black glass surround, landscape raster
        S.gloss.bezel(F, R(0.0135, 0.0125, 0.017, 7), R(0.0098, 0.0088, 0.013, 7), 0, 0.0115, 0.0018, -0.004, grey, { inner: dark }); S.gloss.bezel(F, R(0.0102, 0.0092, 0.013, 7), R(-open, -open, 0.007, 7), 0.002, 0.0070, 0.0010, 0.005, dark, { inner: dark });
        trim(S, F, R(0.0110, 0.0100, 0.0145, 7), R(0.0100, 0.0090, 0.0135, 7), 0.0119, 'ckTrim');
      }
    }
    const yBack = 5.95; S.paint.block([yBack, -halfW(yBack, FL) + 0.04, FL], [yBack + 0.015, halfW(yBack, FL) - 0.04, 0.28], 0.002, C('ckGlare'));
    for (const s of [-1, 1]) { const a = s * main.u1, w = (x, z) => s * Math.max(0.792, halfW(x, z) - 0.022), row = []; for (let i = 0; i <= 12; i++) { const v = lerp(main.v0, 0.112, i / 12), p = F.at(a, v, -0.002); row.push([p, [p[0] - 0.02, w(p[0], p[2]), p[2]]]); } const G = row.map((r) => r.map(D.toG)); S.paint.grid(s > 0 ? G : G.map((r) => [...r].reverse()), C('ckConsole'), false); }
    put('CK_MAIN_PANEL', S);
  }

  // glareshield: straight strip plus two ends folded down and aft, padded black coaming with an overhanging lip along all three, hood, under-tray
  const EARS = [];
  {
    const S = set(), F = GLARE.F, g = WING.g, Lw = WING.len, k0 = WING.slope, cu = (v) => GLARE.half + Math.tan((13.3 * Math.PI) / 180) * v;
    facePlate(S, glare, [glare.u0, glare.v0, glare.u1, glare.v1, byFace(GLARE).flatMap((u) => [hole(u), hole({ ...u, u: u.twin[0] })]), glare.uv, 0.020, glare.uv(...GREY(glare)), [[-cu(-0.036), -0.036], [cu(-0.036), -0.036], [cu(0.036), 0.036], [-cu(0.036), 0.036]]]);
    hardware(glare, S);
    for (const u of byFace(GLARE)) for (const c of [u.u, u.twin[0]]) { const [hw, hh] = [u.size[0] / 2, u.size[1] / 2]; S.gloss.bezel(F, rectL(c - hw - 0.0035, u.v - hh - 0.0035, c + hw + 0.0035, u.v + hh + 0.0035, 0.003, 4), rectL(c - hw + 0.001, u.v - hh + 0.001, c + hw - 0.001, u.v + hh - 0.001, 0.0015, 4), 0, 0.0055, 0.0010, 0.003, C('ckBezel'), { inner: C('ckBlack') }); }
    for (const [f, s] of [[wingL, -1], [wingR, 1]]) {
      const q = s > 0 ? [[-g * k0, -g], [Lw, -g], [Lw, g], [g * k0, g]] : [[-Lw, -g], [g * k0, -g], [-g * k0, g], [-Lw, g]];
      facePlate(S, f, [s > 0 ? -0.03 : -Lw, -g, s > 0 ? Lw : 0.03, g, [], f.uv, 0.012, f.uv(...GREY(f)), q]); hardware(f, S);
    }
    // path along the upper (b = 1) or lower (b = -1) edge of the strip: point, up and out vectors
    const mirror = (p) => [p[0], -p[1], p[2]], path = (b, rad) => {
      const J = add(WING.J, WING.m.map((x) => x * WING.half * b)), e = [0, 1, 0], up = F.up, n = F.n, half = [], tip = Lw - b * WING.half * dot(WING.m, WING.d);
      for (let i = 0; i <= 16; i++) half.push({ p: [J[0], (J[1] - rad) * (i / 16), J[2]], up, n });
      for (let i = 1; i < 10; i++) { const t = i / 10, a = J.map((x, k) => x - e[k] * rad), c = J.map((x, k) => x + WING.d[k] * rad); half.push({ p: J.map((x, k) => a[k] * (1 - t) ** 2 + 2 * t * (1 - t) * x + c[k] * t * t), up: norm(up.map((x, k) => lerp(x, WING.U[k], t))), n: norm(n.map((x, k) => lerp(x, WING.n[k], t))) }); }
      for (let i = 0; i <= 8; i++) half.push({ p: add(J, WING.d.map((x) => x * lerp(rad, tip, i / 8))), up: WING.U, n: WING.n });
      return [...half.slice(1).reverse().map((q) => ({ p: mirror(q.p), up: mirror(q.up), n: mirror(q.n) })), ...half]; };
    const at = (q, w, b) => [0, 1, 2].map((k) => q.p[k] + q.n[k] * w + q.up[k] * b), T = path(1, 0.030), B = path(-1, 0.012);
    const sweep = (P, prof, col, mt = 'paint') => S[mt].grid(prof.map(([w, b]) => P.map((q) => D.toG(at(q, w, b)))), C(col), false);
    // coaming: the lip hangs 34 mm over the strip
    const LIP = [[-0.002, -0.001], [0.026, -0.003], [0.032, 0.001], [0.0345, 0.008], [0.0335, 0.016], [0.029, 0.0235], [0.021, 0.0285], [0.010, 0.0315], [-0.004, 0.0330]];
    sweep(T, LIP.slice(0, 2), 'ckGlare'); sweep(T, LIP.slice(1), 'ckGlare');
    // hood, forward to the skin under the windshield
    const raw = (y, z, x) => { const i = Math.round(((x - XS[0]) / (XS[SX - 1] - XS[0])) * (SX - 1)), k = Math.round((((Math.atan2(y, z - AXZ) * 180) / Math.PI + 140) / 280) * (ST - 1)); return skinRadii.raw[Math.min(SX - 1, i)][Math.max(0, Math.min(ST - 1, k))]; };
    const fwd = (y, z) => { let x = 5.50; while (x < 6.12 && Math.hypot(y, z - AXZ) < raw(y, z, x + 0.002) - 0.008) x += 0.002; return x; };
    // seven rows up to the glass, then five that follow the skin down behind the window trim, so no gap shows from outside
    const H0 = T.map((q) => at(q, -0.004, 0.0330)), edge = (dz) => { let X = H0.map((p) => fwd(p[1], p[2] - dz)); for (let n = 0; n < 4; n++) X = X.map((_, i) => (X[Math.max(0, i - 1)] + 2 * X[i] + X[Math.min(X.length - 1, i + 1)]) / 4); return H0.map((p, i) => [Math.max(p[0] + 0.004, X[i]), p[1], p[2] - dz]); };
    const H1 = edge(0.014), low = [0.030, 0.050, 0.075, 0.105].map(edge);
    S.paint.grid([...Array.from({ length: 9 }, (_, j) => H0.map((p, i) => p.map((x, k) => lerp(x, H1[i][k], j / 8) + (k === 2 ? 0.004 * Math.sin((Math.PI * j) / 8) : 0)))), ...low].map((r) => r.map(D.toG)), C('ckGlare'), false);
    // black keel under the strip and the tray back to the panel: the shadow gap over the instruments
    sweep(B, [[-0.004, -0.0065], [0.0075, -0.0065]], 'ckGlare'); sweep(B, [[0.0075, -0.0065], [0.0085, -0.0052], [0.0085, -0.0008], [0.0070, 0.0008], [0.0, 0.0010]], 'ckGlare');
    { const b0 = B.map((q) => at(q, -0.002, -0.0065)), f0 = b0.map((p) => { const z = p[2] - 0.004, v = (z - PANEL.F.center[2]) / PANEL.F.up[2]; return PANEL.F.at(Math.sign(p[1]) * Math.min(Math.abs(p[1]), 0.80), v, -0.003); }); S.paint.grid([f0, b0].map((r) => r.map(D.toG)), C('ckGlare'), false); }
    // rounded ear closing each end
    for (const s of [-1, 1]) {
      const e = WING.F[s].at(s * Lw, g, 0), M = (v) => (s < 0 ? mirror(v) : v), up = M(WING.U), n = M(WING.n), d = M(WING.d);
      const pf = [[-0.085, -2 * g - 0.0065], [0.0085, -2 * g - 0.0065], [0.0120, -0.004], ...LIP.slice(1), [-0.085, 0.030]], c = [0, 1].map((k) => pf.reduce((a, q) => a + q[k], 0) / pf.length);
      const EF = { at: (u, v, w) => [0, 1, 2].map((k) => e[k] - s * n[k] * u + up[k] * v + d[k] * w) };
      const loop = (t) => { const f = Math.min(1, t * 14), l = pf.map(([a, b]) => [-s * (a + (c[0] - a) * f), b + (c[1] - b) * f]), A = l.reduce((a, q, i) => { const r = l[(i + 1) % l.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0); return A > 0 ? l : l.reverse(); };
      S.paint.prism(EF, loop, -0.002, 0.014, 0.010, C('ckGlare'), { round: 4 }); EARS.push(e);
    }
    // side sill: padded ledge under the side window, from the ear back to the bulkhead, with a fascia down to the console
    for (const s of [-1, 1]) {
      const E = EARS[s < 0 ? 0 : 1], xE = E[0], k = (x, l) => Math.min(1, Math.max(0, (xE - x) / l)), st = Array.from({ length: 34 }, (_, i) => lerp(xE - 0.035, 4.43, i / 33)), zi = (x) => Math.min(lerp(E[2] + 0.010, 0.288, k(x, 0.40)), lerp(0.292, 0.400, (x - 4.458) / 0.808) - 0.030);   // under the lower edge of the side glass (lib/hull.mjs OUT.SIDE)
      const zs = (x) => Math.min(zi(x), 0.20), yi = (x) => Math.min(halfW(x, zs(x)) - 0.108, 0.846 + (xE - x) * 0.42), yo = (x) => halfW(x, zs(x)) - 0.020;   // zs: skin just under the opening, never in it
      const top = st.map((x) => [D.toG([x, s * yi(x), zi(x) + 0.012]), D.toG([x, s * Math.max(yi(x), yo(x)), zi(x) + 0.004])]);
      S.paint.grid(s > 0 ? top.map((r) => [...r].reverse()).reverse().map((r) => [...r].reverse()) : top, C('ckGlare'), false);
      S.paint.tube([[xE + 0.005, s * 0.838, E[2] + 0.004], ...st.map((x) => [x, s * yi(x), zi(x)])], 0.0155, C('ckGlare'), 14);
      const z2 = (x) => lerp(0.20, 0.13, k(x, 0.40)), zt = (x) => (x > xE - 0.02 ? E[2] - 2 * g : zi(x));
      const fas = [5.785, 5.74, 5.70, 5.66, xE - 0.005, ...st].map((x) => { const y = x > xE - 0.02 ? lerp(0.825, 0.80, Math.min(1, (x - xE) / 0.15)) : yi(x) + 0.004; return [D.toG([x, s * y, zt(x)]), D.toG([x, s * y, z2(x)]), D.toG([x, s * Math.max(y, halfW(x, 0.10) - 0.022), z2(x) - 0.03])]; });
      for (const j of [0, 1]) { const q = fas.map((r) => [r[j], r[j + 1]]); S.paint.grid(s > 0 ? q : q.map((r) => [...r].reverse()), C(j ? 'ckWall' : 'ckConsole'), false); }
    }
    if (0) {   // until 0.8.12: small box on the hood; now drawn full size at the foot of the centre post (CK_WINDOWS)
      const z = F.at(0, 0.036, 0)[2] + 0.030, X = faceFrame([5.742, 0, z + 0.014], 8); S.paint.prism(X, rectL(-0.052, -0.016, 0.052, 0.016, 0.003, 2), -0.05, 0.0, 0.002, C('ckBezel'));
      for (const [u, r, c] of [[-0.028, 0.0115, 'ckTrim'], [0.030, 0.0085, 'ckBlack']]) { S.metal.lathe(X, u, 0, [[r, -0.001], [r, 0.004], [r * 0.75, 0.0055]], C(c), { seg: 26 }); S.gloss.lathe(X, u, 0, [[r * 0.45, 0.005], [r * 0.4, 0.010], [r * 0.25, 0.011]], C('ckKnob'), { seg: 18 }); }
    }
    put('CK_GLARESHIELD', S);
  }

  // pedestal
  {
    const S = set(), h = PED.half;
    S.tex.plate(PED1.F, p1.u0, p1.v0, p1.u1, p1.v1, byFace(PED1).flatMap((u) => u.dials.map(([a, b]) => [u.u + a - 0.0285, u.v + b - 0.0285, u.u + a + 0.0285, u.v + b + 0.0285])), p1.uv, 0.02, p1.uv(...GREY(p1)));
    S.tex.plate(PED3.F, p3.u0, p3.v0, p3.u1, p3.v1, [], p3.uv, 0.02, p3.uv(...GREY(p3)));
    const vs = Array.from({ length: 29 }, (_, i) => lerp(-arc, arc, i / 28)), band = (a, b, w) => S.tex.grid(vs.map((v) => [a, b].map((u) => D.toG(drumF.at(u, v, w)))), (i, k) => p2.uv(k ? b : a, vs[i]), false);
    band(-h, h, 0);
    for (const [a, b] of GUIDES) {   // raised lever guides: the slots between them are real
      band(a, b, GH); for (const [u, q] of [[a, 1], [b, 0]]) { const r = vs.map((v) => [D.toG(drumF.at(u, v, 0)), D.toG(drumF.at(u, v, GH))]); S.paint.grid(q ? r : r.map((x) => [...x].reverse()), C('ckBezel'), false); }
      for (const e of [0, 28]) { const r = [0, GH].map((w) => [a, b].map((u) => D.toG(drumF.at(u, vs[e], w)))); S.paint.grid(e ? [...r].reverse() : r, C('ckBezel'), false); }
    }
    {   // FMC unit: body standing on the panel, face plate with the screen cut-out
      const q = hole(UNITS.find((u) => u.id === 'FMC'), 0.0002); S.tex.plate(CDU.F, cdu.u0, cdu.v0, cdu.u1, cdu.v1, [q], cdu.uv, 0.0125, [1578 / AT, 2200 / AT]);
    }
    hardware(p1, S); hardware(cdu, S); hardware(p3, S);
    for (const u of byFace(PED1)) for (const [a, b] of u.dials) { const [x, y] = [u.u + a, u.v + b], q = 0.0318; S.gloss.bezel(PED1.F, octL(x - q, y - q, x + q, y + q, 0.0115), circL(x, y, 0.027, 7), 0, 0.0055, 0.0010, 0.005, C('ckPlate'), { inner: C('ckBlack') }); }
    // sides (profile fan) and aft face
    const prof = [PED.A, PED.B, ...Array.from({ length: 17 }, (_, i) => { const t = (lerp(dr.deg, -dr.deg, i / 16) * Math.PI) / 180; return [dr.x + dr.r * Math.sin(t), dr.z + dr.r * Math.cos(t)]; }), PED.C, PED.D];
    for (const s of [-1, 1]) { const r = [prof.map(([x, z]) => D.toG([x, s * h, z])), prof.map(([x]) => D.toG([x, s * h, FL]))]; S.paint.grid(s > 0 ? r : r.reverse(), C('ckConsole'), false); }
    S.paint.grid([[[PED.D[0], -h, FL], [PED.D[0], h, FL]], [[PED.D[0], -h, PED.D[1]], [PED.D[0], h, PED.D[1]]]].map((r) => r.map(D.toG)), C('ckConsole'), false);
    for (const s of [-1, 1]) {   // big trim wheels, rim in black and white blocks
      const W = { at: (u, v, w) => [dr.x + s * u, s * (h + 0.004 + w), dr.z - 0.004 + v] }, R0 = 0.168;
      S.gloss.lathe(W, 0, 0, [[R0 - 0.003, 0.0], [R0, 0.002], [R0, 0.028], [R0 - 0.004, 0.030], [R0 - 0.026, 0.030], [R0 - 0.030, 0.024], [0.03, 0.024]], C('ckBlack'), { seg: 72 });
      if (lod === 0) for (let i = 0; i < 40; i++) { const a = (i * Math.PI) / 20, c = Math.cos(a), d = Math.sin(a), T = (q0) => ({ at: (t, q, w) => W.at((R0 + w) * c - q0 * t * d, (R0 + w) * d + q0 * t * c, 0.015 + q) }); for (const q0 of [1, -1]) { try { S.paint.prism(T(q0), rectL(-0.0118, -0.0135, 0.0118, 0.0135, 0.0025, 2), -0.001, 0.0050, 0.0014, C(i % 2 ? 'ckWhite' : 'ckBlack')); break; } catch { /* mirrored side */ } } }
    }
    if (lod === 0) {
      const ax = (p) => ({ at: (u, v, w) => [p[0] + v, p[1] + u, p[2] + w] });
      {   // gust lock: yellow block ahead of the levers, its bar across the power slots
        const b = ax(drumF.at(0.0, sl(47), 0.030)), c = ax(drumF.at(-0.062, sl(44), 0.026)), Y = C('ckYellow'); S.gloss.prism(b, rectL(-0.026, -0.011, 0.026, 0.013, 0.003, 3), -0.022, 0.022, 0.003, Y, { round: 3, bottom: true });
        S.gloss.prism(c, rectL(-0.052, -0.006, 0.052, 0.008, 0.002, 2), -0.014, 0.002, 0.0015, Y, { round: 2, bottom: true }); S.gloss.prism(c, rectL(-0.016, -0.006, 0.016, 0.008, 0.002, 2), 0.0, 0.012, 0.0015, Y, { round: 2 });
      }
      {   // red feather stop: a block on the middle guide and a U bracket over each condition slot, the lever passing in the gap of the U
        const F = ax(drumF.at(0.065, sl(-9), GH)), R = C('ckRed');
        S.gloss.prism(F, rectL(-0.0125, -0.0110, 0.0125, 0.0110, 0.0025, 3), -0.003, 0.0130, 0.0012, R, { round: 3, bottom: true });
        for (const q of [-1, 1]) {
          const [a, b] = [q * 0.0125, q * 0.0255].sort((x, y) => x - y);
          S.gloss.prism(F, rectL(a, -0.0110, b, -0.0025, 0.0012, 2), 0.0040, 0.0130, 0.0010, R, { round: 2, bottom: true });   // aft jaw, over the slot
          S.gloss.prism(F, rectL(a, 0.0045, b, 0.0110, 0.0012, 2), 0.0040, 0.0130, 0.0010, R, { round: 2, bottom: true });     // forward jaw
          const [c, d] = [q * 0.0235, q * 0.0255].sort((x, y) => x - y);
          S.gloss.prism(F, rectL(c, -0.0025, d, 0.0045, 0.0006, 1), 0.0095, 0.0130, 0.0006, R, { round: 1 });                    // outer web closing the U on top
        }
      }
      for (const u of [-0.0705, 0.065]) { const v = sl(-39), k = drumF.at(u, v, GH), t = v / dr.r, N = { at: (a, b, w) => [k[0] + b * Math.cos(t) + w * Math.sin(t), k[1] + a, k[2] - b * Math.sin(t) + w * Math.cos(t)] }; S.gloss.lathe(N, 0, 0, [[0.0130, 0], [0.0130, 0.015], [0.0110, 0.0175]], C('ckKnob'), { seg: 12 }); }   // friction knobs
    }
    put('CK_PEDESTAL', S);
    for (const k of cdu.keys) {   // FMC keys: own nodes, 1.4 mm of travel (frames 0 = up, 100 = down)
      const K = new Solid(), o = cdu.F.at(k.u, k.v, 0), nm = `FMC_KEY_${k.id}_TEX`; k.make({ tex: K }); const n = addSolid(g, nm, K, lod ? M.tex : mat('EMB120_CkKeys', tAt, 0.0, 0.72, { extensions: { ASOBO_tags: { tags: ['Collision'] } } }), o), t0 = g.doc.nodes[n].translation, t1 = D.toG(sub(cdu.F.at(k.u, k.v, -0.0014), [0, 0, 0]));
      if (lod === 0) g.animate(nm, n, 'translation', [0, 100], [t0, t1]);
    }
  }

  // levers
  for (const [nm, y, power] of LEVERS) {
    const o = [dr.x, y, dr.z], pv = addSolid(g, nm, null, null, o), S = set();
    const B = { at: (u, v, w) => [dr.x + v, y + u, dr.z + w] };
    const at = (u, v, w) => B.at(u, v, w), seq = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
    S.metal.prism(B, rectL(-0.0030, -0.013, 0.0030, 0.013, 0.0020, 2), 0.150, power ? 0.262 : 0.248, 0.001, C('ckSteel'));   // broad bright plate, as in the photos
    for (const q of [-1, 1]) S.metal.tube([at(q * 0.0030, 0, 0.200), at(q * 0.0052, 0, 0.200)], 0.0042, C('ckChrome'), 14);   // pivot bolt
    if (power) {   // wide ivory hand grip across the lever, reverse trigger under its front edge, go-around button on the outer end
      // big ivory cylinder across the lever, a dark hole in its outer end
      const cyl = [[0.0150, -0.0300], [0.0192, -0.0290], [0.0205, -0.0262], [0.0205, 0.0262], [0.0192, 0.0290], [0.0150, 0.0300], [0.0058, 0.0300]];
      for (const q of [1, -1]) { try { S.gloss.lathe({ at: (a, b, w) => B.at(q * w, a, 0.272 + q * b) }, 0, 0, cyl, C('ckIvory'), { seg: 36 }); break; } catch { /* other hand */ } }
      const e = nm.endsWith('1') ? -1 : 1; S.paint.tube([at(e * 0.0285, 0, 0.272), at(e * 0.0300, 0, 0.272)], 0.0056, C('ckBlack'), 16);
      S.gloss.tube([at(-0.016, 0.0225, 0.262), at(0.016, 0.0225, 0.262)], 0.0030, C('ckBlack'), 12); S.metal.tube([at(0, 0.004, 0.246), at(0, 0.0225, 0.262)], 0.0024, C('ckSteel'), 10);
    } else S.gloss.prism(B, rectL(-0.0175, -0.0160, 0.0175, 0.0160, 0.0085, 5), 0.240, 0.288, 0.0090, C('ckIvory'), { round: 6, bottom: true });   // chunky rounded ivory block
    for (const k in S) if (S[k].I.length) addSolid(g, `${nm}_MESH_${k.toUpperCase()}`, S[k], k === 'gloss' ? MClick.gloss : M[k], o, pv, o);
    const pos = power ? POWER_POS : COND_POS; g.animate(nm, pv, 'rotation', pos.map(([f]) => f), pos.map(([, a]) => quatAxis([0, 1, 0], -a)));   // + about y tilts the lever aft
  }

  {   // flap lever (frames 0, 33, 67, 100 = 0, 15, 25, 45) about its pivot under the aft pedestal, and the pointers of the two pitch trim scales (frames 0..100 = units 0..12) about the drum axis
    const o = PED3.F.at(FLAP.u, FLAP.v, -FLAP.h), pv = addSolid(g, 'FLAP_LEVER', null, null, o), S = set(), B = { at: (u, v, w) => PED3.F.at(FLAP.u + u, FLAP.v + v, w - FLAP.h) }, w = FLAP.h;
    S.metal.prism(B, rectL(-0.0030, -0.0055, 0.0030, 0.0055, 0.0015, 2), w - 0.020, w + 0.058, 0.0010, C('ckSteel')); S.metal.lathe(B, 0, 0, [[0.0062, w + 0.012], [0.0075, w + 0.014], [0.0075, w + 0.020], [0.0062, w + 0.022]], C('ckChrome'), { seg: 16 });
    for (const q of [-1, 1]) S.metal.prism(B, rectL(q * 0.0062 - 0.0042, -0.0150, q * 0.0062 + 0.0042, 0.0150, 0.0018, 3), w + 0.048, w + 0.080, 0.0020, C('ckAlu'), { round: 3, bottom: true });   // two grey metal prongs
    for (const k in S) if (S[k].I.length) addSolid(g, `FLAP_LEVER_MESH_${k.toUpperCase()}`, S[k], k === 'gloss' ? MClick.gloss : M[k], o, pv, o);
    g.animate('FLAP_LEVER', pv, 'rotation', [0, 33.333, 66.667, 100], FLAP.deg.map((a) => quatAxis([0, 1, 0], -a)));
    const q = [dr.x, -0.163, dr.z], pt = addSolid(g, 'TRIM_POINTER', null, null, q), T = set(), E = (y) => ({ at: (u, v, w) => [dr.x + v, y + u, dr.z + w] }), arrow = (t) => [[-0.0145 + t, -0.0036 + t], [-0.0030, -0.0036 + t], [0.0030 - t, 0], [-0.0030, 0.0036 - t], [-0.0145 + t, 0.0036 - t]];
    T.gloss.prism(E(-0.163), arrow, dr.r - 0.001, dr.r + 0.0030, 0.0006, C('ckWhite')); T.gloss.prism(E(0.163), (t) => arrow(t).map(([u, v]) => [-u, v]).reverse(), dr.r - 0.001, dr.r + 0.0030, 0.0006, C('ckWhite'));
    put('TRIM_POINTER_MESH', T, q, pt, q); g.animate('TRIM_POINTER', pt, 'rotation', [0, 100], [30, -30].map((a) => quatAxis([0, 1, 0], -a)));
  }

  // animated & clickable landing gear lever (frame 0 = UP, frame 100 = DOWN)
  {
    // arm turning behind the panel, so that it stays in the slot; white wheel on edge at its end, 50 mm across and 13 mm thick
    const gO = PANEL.F.at(0.2322, -0.0107, -0.065), gPv = addSolid(g, 'GEAR_LEVER', null, null, gO), GS = set(), b = PANEL.F.at(0.2322, -0.0390, 0.0550), q0 = [0, 1, 2].map((k) => gO[k] + (b[k] - gO[k]) * 0.45);
    GS.gloss.tube([q0, b], 0.0042, C('ckBlack'), 14);
    for (const q of [1, -1]) GS.paint.lathe({ at: (u, v, w) => [b[0] + u * q, b[1] + w * q, b[2] + v] }, 0, 0, [[0.0250, 0], [0.0247, 0.0022], [0.0236, 0.0044], [0.0215, 0.0060], [0.0190, 0.0066], [0.0120, 0.0066]], C('ckWhite'), { seg: 48, smooth: true });
    for (const k in GS) if (GS[k].I.length) addSolid(g, `GEAR_LEVER_MESH_${k.toUpperCase()}`, GS[k], k === 'paint' ? MClick.paint : M[k], gO, gPv, gO);
    // frame 0 = UP (26.5 deg up from the DOWN pose), frame 100 = DOWN (0 deg)
    g.animate('GEAR_LEVER', gPv, 'rotation', [0, 100], [quatAxis([0, 1, 0], -26.5), quatAxis([0, 1, 0], 0)]);
  }

  {   // RADIO MASTER toggles, EMERG and NORMAL: frame 0 = OFF (down), 100 = ON (up); BACK-UP BATT: 0 OFF, 50 ARM, 100 TEST
    const F = PANEL.F, O = F.at(0, 0, 0), U = sub(F.at(1, 0, 0), O), V = sub(F.at(0, 1, 0), O), W = sub(F.at(0, 0, 1), O), A = 17;
    const turn = (q, p) => { const [x, y, z, w] = q, t = cross([x, y, z], p).map((a) => 2 * a), c = cross([x, y, z], t); return p.map((a, i) => a + w * t[i] + c[i]); };
    const sg = dot(turn(quatAxis(U, 20), D.toG(W)), D.toG(V)) > 0 ? 1 : -1;
    for (const [k, u, v, nm] of [['E', 0.002, -0.114, 'RM_SW_E'], ['N', 0.030, -0.114, 'RM_SW_N'], ['B', -0.064, 0.1480, 'BKB_SW'],
      ...[-1, 1].flatMap((s) => EFSW.keys.map(([k, u, three]) => [three ? 'C' : 'S', PANEL_X(s) + u, EFSW.v, `EFS_${k}_${s < 0 ? 1 : 2}`]))]) {
      const w = 0.003, o = F.at(u, v, w), pv = addSolid(g, nm, null, null, o), T = set();
      T.metal.lathe(F, u, v, [[0.0049, w - 0.001], [0.0049, w + 0.0016], [0.0044, w + 0.0021]], C('ckSteel'), { seg: 6 });
      T.metal.lathe(F, u, v, [[0.0033, w + 0.0018], [0.0033, w + 0.0036], [0.0027, w + 0.0042]], C('ckSteel'), { seg: 14 });
      const q = [[0.08, 0.0013], [0.35, 0.0018], [0.62, 0.0026], [0.80, 0.0033], [0.92, 0.0035], [1.0, 0.0027]];
      T.gloss.tube(q.map(([t]) => F.at(u, v, w + 0.0015 + 0.0215 * t)), q.map(([, r]) => r), C('ckChrome'), 14);
      put(`${nm}_MESH`, T, o, pv, o);
      g.animate(nm, pv, 'rotation', [0, 100], [quatAxis(U, -sg * A), quatAxis(U, sg * A)]);
      if (lod === 0 && k === 'B') for (const q of [-1, 1]) { const H = new Solid(), c = v + q * 0.0055; H.prism(F, rectL(u - 0.0110, c - 0.0053, u + 0.0110, c + 0.0053, 0.001, 1), 0.004, 0.026, 0.001, C('ckBlack')); addSolid(g, `BKB_HIT_${q < 0 ? 'D' : 'U'}`, H, MClick.hit, F.at(u, c, 0.004)); }
      else if (lod === 0 && /[CS]/.test(k)) for (const q of k === 'C' ? [-1, 1] : [0]) { const H = new Solid(), c = v + q * 0.0070, e = q ? 0.0068 : 0.0135; H.prism(F, rectL(u - 0.0090, c - e, u + 0.0090, c + e, 0.001, 1), 0.004, 0.026, 0.001, C('ckBlack')); addSolid(g, nm.replace('EFS_', 'SW_').replace(/_(\d)$/, '$1') + (q ? (q < 0 ? '_D' : '_U') : '') + '_HIT', H, MClick.hit, F.at(u, c, 0.004)); }
      else if (lod === 0) { const H = new Solid(); H.prism(F, rectL(u - 0.0110, v - 0.0150, u + 0.0110, v + 0.0150, 0.002, 1), 0.004, 0.026, 0.001, C('ckBlack')); addSolid(g, `RM_HIT_${k}`, H, MClick.hit, F.at(u, v, 0.004)); }
    }
  }
  if (lod === 0) for (const [id, F, u, v, hu, hv] of [['LAMP_TEST_GEAR_A', PANEL.F, 0.2545, -0.0018], ['LAMP_TEST_GEAR_B', PANEL.F, 0.2760, -0.0018], ['DOWN_LOCK_REL', PANEL.F, 0.2115, -0.0195, 0.007, 0.007], ['ALARM_CANCEL', GLARE.F, -0.2745, 0.003, 0.0085, 0.0105], ['LAMP_TEST_GLARE', GLARE.F, 0, -0.004], ...[-1, 1].flatMap((q) => [[`MASTER_ACK_W${q < 0 ? 'L' : 'R'}`, GLARE.F, q * 0.4000, 0.0125, 0.0172, 0.0100], [`MASTER_ACK_C${q < 0 ? 'L' : 'R'}`, GLARE.F, q * 0.4000, -0.0125, 0.0172, 0.0100]])]) { const H = new Solid(); H.prism(F, rectL(u - (hu ?? 0.009), v - (hv ?? 0.009), u + (hu ?? 0.009), v + (hv ?? 0.009), 0.002, 1), 0.004, 0.016, 0.001, C('ckBlack')); addSolid(g, id, H, MClick.hit, F.at(u, v, 0.004)); }

  // yokes, pedals, seats, consoles
  for (const [side, tag] of [[-1, 'L'], [1, 'R']]) {
    const y = side * D.EYE.y;
    // yoke as in the photos: thick floor column on the inboard side, round hub at its top; the wheel arm turns on the hub and carries the
    // chronometer box and the two ram's horns, cast in one piece and painted the same grey
    const yh = side * (D.EYE.y - 0.012), yc = yh - side * 0.052, foot = [5.605, yc, FL], hub = [5.500, yh, -0.010], inb = -side;
    // swept casting with an oval section: ra = half depth (towards `dir`), rb = half width
    const loft = (Q, pts, ra, rb, dir, uv, seg = 28) => { const g = pts.map(D.toG), n = g.length, d = norm(sub(D.toG(dir), D.toG([0, 0, 0]))), rows = [], val = (a, i) => { const t = (i / (n - 1)) * (a.length - 1), k = Math.min(a.length - 2, Math.floor(t)), f = t - k; return lerp(a[k], a[k + 1], f * f * (3 - 2 * f)); };
      for (let i = 0; i < n; i++) { const t = norm(sub(g[Math.min(n - 1, i + 1)], g[Math.max(0, i - 1)])), e = norm(sub(d, t.map((x) => x * dot(d, t)))), b = cross(t, e), A = val(ra, i), B = val(rb, i);
        const ring = (c, q) => Array.from({ length: seg }, (_, k) => { const a = (2 * Math.PI * k) / seg, c1 = Math.cos(a), s1 = Math.sin(a), sq = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.80); return add(c, add(e.map((x) => x * A * q * sq(c1)), b.map((x) => x * B * q * sq(s1)))); });
        const dome = (z) => [0.15, 0.45, 0.72, 0.9].map((q) => ring(add(g[i], t.map((x) => x * z * Math.min(A, B) * Math.sqrt(1 - q * q) * 0.45)), q));
        if (i === 0) rows.push(...dome(-1)); rows.push(ring(g[i], 1)); if (i === n - 1) rows.push(...dome(1).reverse()); }
      Q.grid(rows, uv); };
    const col = addSolid(g, `YOKE_COLUMN_${tag}`, null, null, foot), S = set(), F = faceFrame(hub, 20), nrm = sub(F.at(0, 0, 1), F.at(0, 0, 0)), Z = { at: (u, v, w) => [foot[0] + v, yc + u, w] };
    S.paint.lathe(Z, 0, 0, [[0.0500, FL + 0.10], [0.0500, -0.22], [0.0500, -0.065], [0.0470, -0.053], [0.0380, -0.044]], C('ckYoke'), { seg: 44 });
    for (const z of [-0.40, -0.235]) S.paint.lathe(Z, 0, 0, [[0.0504, z], [0.0510, z + 0.0015], [0.0510, z + 0.0045], [0.0504, z + 0.006]], C('ckBezel'), { seg: 44 });
    S.paint.lathe(Z, 0, 0, [[0.085, FL], [0.080, FL + 0.030], [0.064, FL + 0.060], [0.068, FL + 0.078], [0.060, FL + 0.095], [0.062, FL + 0.112], [0.0515, FL + 0.126]], C('ckBlack'), { seg: 40 });
    // head: a rounded housing from the column top forward of the hub
    S.paint.prism(F, rectL(inb > 0 ? -0.030 : -0.092, -0.062, inb > 0 ? 0.092 : 0.030, 0.040, 0.028, 7), -0.135, -0.030, 0.016, C('ckYoke'), { round: 6, bottom: true });
    S.paint.prism(F, circL(0, 0, 0.0430, 9), -0.060, -0.016, 0.005, C('ckYoke'), { round: 4 });
    if (lod === 0) { for (const v of [-0.046, 0.024]) S.metal.lathe(F, inb * 0.078, v, [[0.0046, -0.031], [0.0046, -0.0275], [0.0036, -0.0265]], C('ckSteel'), { seg: 6 });
      S.gloss.tube(cr([F.at(-inb * 0.012, -0.044, -0.030), F.at(-inb * 0.026, -0.085, -0.030), [5.545, yh - inb * 0.030, -0.26], [5.550, yh - inb * 0.012, -0.40], [5.570, yc - inb * 0.02, FL + 0.12]], 7), 0.0060, C('ckGlare'), 12); }   // wiring loom
    put(`YOKE_COLUMN_${tag}_MESH`, S, foot, col, foot);
    const wh = addSolid(g, `YOKE_WHEEL_${tag}`, null, null, hub, col, foot), H = set();
    // arm: hub boss with six bolts, flat cover plate up to the chronometer box
    H.paint.prism(F, (t) => { const r = (0.034 - t) * 1.1, o = []; for (let i = 0; i < 18; i++) { const a = Math.PI * (1.12 + (0.76 * i) / 17); o.push([r * Math.cos(a), r * Math.sin(a)]); } return [...o, [0.029 - t, 0.085], [0.029 - t, 0.112 - t], [-0.029 + t, 0.112 - t], [-0.029 + t, 0.085]]; }, -0.016, 0.012, 0.006, C('ckYoke'), { round: 5, bottom: true });
    H.paint.prism(F, rectL(-0.0235, 0.024, 0.0235, 0.094, 0.003, 3), 0.011, 0.0150, 0.0010, C('ckYokeL'), { round: 2 });
    H.metal.lathe(F, 0, -0.002, [[0.0215, 0.011], [0.0215, 0.0150], [0.0195, 0.0165]], C('ckFrame'), { seg: 36 }); H.metal.lathe(F, 0, -0.002, [[0.0078, 0.016], [0.0078, 0.0245], [0.0062, 0.0260]], C('ckBrass'), { seg: 6 });
    if (lod === 0) for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.5; H.metal.lathe(F, 0.0150 * Math.cos(a), -0.002 + 0.0150 * Math.sin(a), [[0.0027, 0.016], [0.0027, 0.0190], [0.0021, 0.0196]], C('ckSteel'), { seg: 6 }); }
    // chronometer: tilted box with a hinged lid on top, LCD, four buttons
    const BF = { at: (u, v, w) => { const t = 0.20; return F.at(u, 0.126 + v * Math.cos(t) + w * Math.sin(t), 0.010 + w * Math.cos(t) - v * Math.sin(t)); } };
    H.paint.prism(BF, rectL(-0.040, -0.025, 0.040, 0.024, 0.006, 5), -0.032, 0.026, 0.006, C('ckYoke'), { round: 5, bottom: true });
    H.paint.prism(BF, rectL(-0.037, 0.019, 0.037, 0.0262, 0.002, 3), -0.024, 0.0275, 0.0012, C('ckYokeL'), { round: 2 });
    H.gloss.prism(BF, rectL(-0.0375, -0.0215, 0.0375, 0.0160, 0.003, 4), 0.025, 0.0290, 0.0010, C('ckBezel'), { round: 2 });
    H.gloss.prism(BF, rectL(-0.0190, -0.0105, 0.0170, 0.0060, 0.0015, 3), 0.0285, 0.0302, 0.0004, C('ckBlack')); H.gloss.prism(BF, rectL(-0.0165, -0.0085, 0.0145, 0.0040, 0.0008, 2), 0.0300, 0.0307, 0.0001, C('ckLcd'));
    if (lod === 0) {
      for (const a of [-0.0295, 0.0285]) for (const b of [-0.0130, 0.0085]) { H.metal.lathe(BF, a, b, [[0.0038, 0.0285], [0.0038, 0.0305], [0.0030, 0.0312]], C('ckSteel'), { seg: 20 }); H.gloss.lathe(BF, a, b, [[0.0026, 0.0310], [0.0024, 0.0335], [0.0016, 0.0342]], C('ckBlack'), { seg: 16 }); }
      H.metal.tube([BF.at(-0.037, 0.0262, -0.020), BF.at(0.037, 0.0262, -0.020)], 0.0020, C('ckYokeL'), 10);
    }
    // soft grip sleeve: a shell over the front and outside of each grip, dimpled (the dots come from the baked finish of ckGrip)
    const sleeve = (pts, ra, rb, dir, a0, a1) => { const g = pts.map(D.toG), n = g.length, d = norm(sub(D.toG(dir), D.toG([0, 0, 0]))), val = (a, i) => { const t = (i / (n - 1)) * (a.length - 1), k = Math.min(a.length - 2, Math.floor(t)), f = t - k; return lerp(a[k], a[k + 1], f * f * (3 - 2 * f)); }, rows = [], m = 22;
      for (let i = 0; i < n; i++) { const t = norm(sub(g[Math.min(n - 1, i + 1)], g[Math.max(0, i - 1)])), e = norm(sub(d, t.map((x) => x * dot(d, t)))), b = cross(t, e), A = val(ra, i), B = val(rb, i), lift = 0.0011 * Math.min(1, Math.min(i, n - 1 - i) / 2);
        rows.push(Array.from({ length: m + 1 }, (_, k) => { const a = lerp(a0, a1, k / m), q = lift * Math.min(1, Math.min(k, m - k) / 2) - 0.0003, c1 = Math.cos(a), s1 = Math.sin(a), sq = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.80); return add(g[i], add(e.map((x) => x * (A + q) * sq(c1)), b.map((x) => x * (B + q) * sq(s1)))); })); }
      H.paint.grid(rows, C('ckGrip'), false); };
    for (const s of [-1, 1]) {   // horns: thick arm up and out to the crest, then the grip falls outwards to a flared end
      const pt = (u, v, w) => F.at(s * u, v, w);
      loft(H.paint, cr([pt(0.018, 0.112, -0.006), pt(0.040, 0.138, -0.004), pt(0.064, 0.172, 0.000), pt(0.084, 0.202, 0.005), pt(0.100, 0.2185, 0.010), pt(0.118, 0.2165, 0.015), pt(0.134, 0.205, 0.019)], 7), [0.0165, 0.0145, 0.0140, 0.0145, 0.0160, 0.0175, 0.0170], [0.0240, 0.0205, 0.0190, 0.0190, 0.0205, 0.0205, 0.0195], nrm, C('ckYoke'), 26);
      loft(H.paint, cr([pt(0.126, 0.2115, 0.017), pt(0.146, 0.195, 0.022), pt(0.164, 0.176, 0.026), pt(0.182, 0.157, 0.029), pt(0.199, 0.142, 0.031), pt(0.211, 0.133, 0.032), pt(0.2155, 0.130, 0.032)], 7), [0.0172, 0.0190, 0.0195, 0.0175, 0.0150, 0.0165, 0.0190], [0.0195, 0.0225, 0.0225, 0.0185, 0.0155, 0.0200, 0.0255], nrm, C('ckYoke'), 26);
      if (lod === 0) { const gp = cr([pt(0.126, 0.2115, 0.017), pt(0.146, 0.195, 0.022), pt(0.164, 0.176, 0.026), pt(0.182, 0.157, 0.029), pt(0.199, 0.142, 0.031), pt(0.211, 0.133, 0.032), pt(0.2155, 0.130, 0.032)], 7), n = gp.length, i0 = Math.round(n * 0.16), i1 = Math.round(n * 0.74), V = (a) => Array.from({ length: i1 - i0 }, (_, q) => { const t = ((q + i0) / (n - 1)) * (a.length - 1), k = Math.min(a.length - 2, Math.floor(t)), f = t - k; return lerp(a[k], a[k + 1], f * f * (3 - 2 * f)); });
        const val = [[0.0172, 0.0190, 0.0195, 0.0175, 0.0150, 0.0165, 0.0190], [0.0195, 0.0225, 0.0225, 0.0185, 0.0155, 0.0200, 0.0255]].map(V); sleeve(gp.slice(i0, i1), val[0], val[1], nrm, -1.9, 1.9); }
      if (lod === 0 && s === side) {   // switch cluster on the outboard crest: trim hat, push-to-talk, red autopilot disconnect
        const K = { at: (u, v, w) => F.at(s * 0.104 + u, 0.206 + v, w) };
        H.gloss.prism(K, rectL(-0.0235, -0.0205, 0.0235, 0.0185, 0.012, 6), 0.018, 0.0305, 0.004, C('ckYokeL'), { round: 4 });
        for (const [u, v, r, h, c] of [[-0.0110, 0.0080, 0.0078, 0.011, 'ckBlack'], [0.0105, 0.0085, 0.0070, 0.012, 'ckBlack'], [0.0015, -0.0095, 0.0056, 0.009, 'ckRed'], [0.0155, -0.0095, 0.0058, 0.010, 'ckBlack'], [-0.0135, -0.0090, 0.0034, 0.006, 'ckSteel']]) { H.metal.lathe(K, u, v, [[r * 1.18, 0.029], [r * 1.18, 0.0318], [r * 1.05, 0.0325]], C('ckSteel'), { seg: 24 }); H.gloss.lathe(K, u, v, [[r, 0.031], [r * 0.94, 0.031 + h], [r * 0.68, 0.0325 + h]], C(c), { seg: 26 }); }
        H.gloss.prism(K, rectL(-0.0125, 0.0010, -0.0095, 0.0150, 0.0010, 2), 0.042, 0.0475, 0.0010, C('ckKnob'), { round: 2 });
        // what the mouse clicks: trim hat (two halves), red disconnect button, SYNC [which of the black ones is SYNC: EST]
        for (const [id, u, v, a, b] of [['TRIM_U', -0.0110, 0.0126, 0.0082, 0.0042], ['TRIM_D', -0.0110, 0.0036, 0.0082, 0.0042], ['APDISC', 0.0015, -0.0095, 0.0066, 0.0066], ['APSYNC', 0.0155, -0.0095, 0.0066, 0.0066]]) {
          const Q = new Solid(), o = K.at(u, v, 0.030); Q.prism(K, rectL(u - a, v - b, u + a, v + b, 0.001, 1), 0.030, 0.050, 0.001, C('ckBlack')); addSolid(g, `YK_${tag}_${id}`, Q, MClick.hit, o, wh, hub); }
      }
    }
    put(`YOKE_WHEEL_${tag}_MESH`, H, hub, wh, hub);
    screenNode(`SCREEN_AUX_CHR_${tag}`, AUX, [{ face: { F: BF }, u: -0.0010, v: -0.00225, size: [0.0310, 0.0125], lift: 0.0310, uv: auxUv('CHR') }], hub, wh, hub);
    const k3 = [0, 50, 100], k5 = [0, 25, 50, 75, 100];
    g.animate(`YOKE_COLUMN_${tag}`, col, 'rotation', k3, k3.map((k) => quatAxis([0, 1, 0], lerp(-8, 8, k / 100))));
    g.animate(`YOKE_WHEEL_${tag}`, wh, 'rotation', k5, k5.map((k) => quatAxis([1, 0, 0], lerp(-80, 80, k / 100))));

    // rudder pedals in front of the seat: two floor tracks, on each a carriage with two arms and a cast pedal with a ribbed rubber pad. The whole
    // pedal slides with the rudder (7 cm either way, the two against each other); the pedal tips forward about its foot with the wheel brake.
    const R = set();
    for (const [s, ps] of [[-1, 'L'], [1, 'R']]) {
      const yc = y + s * 0.130, o = [5.800, yc, FL + 0.085], nm = `PEDAL_${tag}_${ps}`, up0 = { at: (u, v, w) => [o[0] + v, yc + u, w] };
      R.paint.prism(up0, rectL(-0.050, -0.112, 0.050, 0.124, 0.006, 3), FL - 0.002, FL + 0.006, 0.0015, C('ckFrame'));
      for (const q of [-1, 1]) R.metal.prism(up0, rectL(q * 0.032 - 0.007, -0.106, q * 0.032 + 0.007, 0.118, 0.002, 2), FL + 0.004, FL + 0.017, 0.0015, C('ckSteel'));
      for (const v of [-0.104, 0.116]) R.gloss.prism(up0, rectL(-0.044, v - 0.006, 0.044, v + 0.006, 0.002, 2), FL + 0.004, FL + 0.025, 0.0020, C('ckBlack'));
      const pv = addSolid(g, nm, null, null, o), A = set(), B = set();
      A.gloss.prism(up0, rectL(-0.045, -0.030, 0.045, 0.030, 0.006, 4), FL + 0.015, FL + 0.036, 0.003, C('ckBlack'), { bottom: true });
      for (const q of [-1, 1]) A.metal.tube([[o[0] + 0.012, yc + q * 0.034, FL + 0.030], [o[0], yc + q * 0.034, o[2]]], 0.0075, C('ckSteel'), 14);
      A.metal.tube([[o[0], yc - 0.052, o[2]], [o[0], yc + 0.052, o[2]]], 0.0085, C('ckSteel'), 18);
      put(`${nm}_ARM`, A, o, pv, o);
      const F = faceFrame(o, 24), toe = addSolid(g, `${nm}_TOE`, null, null, o, pv, o);
      B.gloss.prism(F, rectL(-0.0475, -0.010, 0.0475, 0.168, 0.012, 6), -0.004, 0.010, 0.0035, C('ckPlate'), { round: 4, bottom: true });   // casting
      B.gloss.prism(F, rectL(-0.0400, 0.012, 0.0400, 0.158, 0.007, 5), 0.008, 0.0130, 0.0012, C('ckBlack'), { round: 2 });   // pad
      for (let k = 0; k < 8; k++) B.gloss.prism(F, rectL(-0.0365, 0.0215 + k * 0.0170, 0.0365, 0.0285 + k * 0.0170, 0.0030, 4), 0.0120, 0.0168, 0.0018, C('ckKnob'), { round: 2 });
      for (const q of [-1, 1]) { B.gloss.prism(F, rectL(q * 0.0455 - 0.0035, -0.004, q * 0.0455 + 0.0035, 0.150, 0.0030, 4), 0.006, 0.026, 0.0030, C('ckPlate'), { round: 3 }); B.gloss.prism(F, rectL(q * 0.034 - 0.009, -0.013, q * 0.034 + 0.009, 0.013, 0.005, 4), -0.015, 0.008, 0.003, C('ckPlate'), { round: 2, bottom: true }); }   // side guards, hinge lugs
      B.metal.tube([F.at(0, 0.112, -0.004), F.at(0, 0.100, -0.024), [o[0] + 0.030, yc, FL + 0.034]], 0.0048, C('ckSteel'), 12);   // brake cylinder rod
      put(`${nm}_PAD`, B, o, toe, o);
      const at0 = g.doc.nodes[pv].translation, slide = (d) => add(at0, D.toG([d, 0, 0]));
      g.animate(nm, pv, 'translation', [0, 50, 100], [slide(-s * 0.070), [...at0], slide(s * 0.070)]);   // 0 = full left rudder
      g.animate(`${nm}_TOE`, toe, 'rotation', [0, 100], [quatAxis([0, 1, 0], 0), quatAxis([0, 1, 0], -17)]);
    }
    // seat: rails, pedestal, rounded cushions, back with a lighter centre, headrest, armrests
    const sx = 4.955, zs = -0.135, up = { at: (u, v, w) => [sx + v, y + u, w] };
    for (const s of [-1, 1]) R.metal.block([4.62, y + s * 0.15 - 0.018, FL], [5.30, y + s * 0.15 + 0.018, FL + 0.022], 0.003, C('ckSteel'));
    R.paint.prism(up, rectL(-0.17, -0.17, 0.17, 0.17, 0.03, 4), FL + 0.022, FL + 0.07, 0.008, C('ckFrame')); R.paint.prism(up, rectL(-0.11, -0.12, 0.11, 0.12, 0.03, 4), FL + 0.06, zs - 0.10, 0.004, C('ckFrame'));
    R.cloth.prism(up, rectL(-0.215, -0.225, 0.215, 0.235, 0.06, 7), zs - 0.105, zs - 0.030, 0.026, C('ckFabric'), { round: 6, bottom: true });
    for (const q of [-1, 1]) R.cloth.prism(up, rectL(q * 0.183 - 0.042, -0.215, q * 0.183 + 0.042, 0.232, 0.038, 7), zs - 0.070, zs + 0.018, 0.034, C('ckFabric'), { round: 7 });
    for (let i = 0; i < 5; i++) { const v0 = -0.195 + i * 0.084; R.cloth.prism(up, rectL(-0.141, v0 + 0.0012, 0.141, v0 + 0.0828, 0.020, 6), zs - 0.050, zs + 0.004 + (i === 4 ? 0.006 : 0), 0.020, C('ckFabric2'), { round: 6 }); }
    const bk = faceFrame([4.735, y, zs + 0.30], -12), BK = { at: (u, v, w) => { const p = bk.at(-u, v, -w); return [p[0], p[1], p[2]]; } };   // faces forward
    R.gloss.prism(BK, rectL(-0.222, -0.330, 0.222, 0.318, 0.085, 8), -0.058, -0.020, 0.012, C('ckFrame'), { round: 4, bottom: true });
    R.cloth.prism(BK, rectL(-0.212, -0.320, 0.212, 0.305, 0.08, 8), -0.026, 0.030, 0.026, C('ckFabric'), { round: 6 });
    for (const q of [-1, 1]) R.cloth.prism(BK, rectL(q * 0.172 - 0.040, -0.300, q * 0.172 + 0.040, 0.270, 0.036, 7), 0.0, 0.082, 0.036, C('ckFabric'), { round: 7 });
    for (let i = 0; i < 7; i++) { const v0 = -0.285 + i * 0.080; R.cloth.prism(BK, rectL(-0.131, v0 + 0.0012, 0.131, v0 + 0.0788, 0.020, 6), 0.005, 0.054 + 0.010 * Math.sin(i * 0.9), 0.020, C('ckFabric2'), { round: 6 }); }
    R.cloth.prism(BK, rectL(-0.125, 0.325, 0.125, 0.465, 0.045, 7), -0.022, 0.060, 0.030, C('ckFabric'), { round: 7, bottom: true }); for (const s of [-1, 1]) R.metal.tube([BK.at(s * 0.06, 0.27, 0.01), BK.at(s * 0.06, 0.36, 0.01)], 0.006, C('ckSteel'), 10);
    if (lod === 0) { for (const q of [-1, 1]) { R.gloss.prism(BK, rectL(q * 0.075 - 0.022, -0.130, q * 0.075 + 0.022, 0.296, 0.002, 1), 0.060, 0.0665, 0.001, C('ckBlack')); R.gloss.prism(up, rectL(q * 0.105 - 0.085, -0.060, q * 0.105 + 0.085, -0.016, 0.002, 1), zs + 0.004, zs + 0.0115, 0.001, C('ckBlack')); }
      R.metal.prism(up, rectL(-0.032, -0.064, 0.032, -0.012, 0.008, 4), zs + 0.010, zs + 0.024, 0.003, C('ckSteel'), { round: 3 }); R.gloss.prism(up, rectL(-0.014, -0.050, 0.014, -0.026, 0.004, 4), zs + 0.023, zs + 0.027, 0.001, C('ckRed')); }
    if (lod === 0) for (const q of [-1, 1]) {   // shoulder straps carried over the top of the back to their reel
      const st = [[0.0635, 0.290], [0.058, 0.312], [0.030, 0.3235], [-0.030, 0.3250], [-0.0605, 0.3205], [-0.0645, 0.300], [-0.0645, 0.020]]; for (const [d, n] of [[0, 1], [0.002, -1]]) R.gloss.grid(st.map(([w, v]) => { const k = d * (w < -0.05 ? 0 : 1), r = [-1, 1].map((e) => D.toG(BK.at(q * 0.075 + e * 0.022, v + 0.002 - k, w - (w < -0.05 ? 0.001 - d * 0.6 : 0)))); return n > 0 ? r : r.reverse(); }), C('ckBlack'), false); }
    if (lod === 0) R.gloss.prism({ at: (u, v, w) => BK.at(-u, v, -0.058 - w) }, rectL(-0.105, -0.050, 0.105, 0.030, 0.010, 4), -0.002, 0.030, 0.006, C('ckFrame'), { round: 3 });
    R.cloth.block([4.715, y - side * 0.262 - 0.028, zs + 0.17], [4.755, y - side * 0.262 + 0.028, zs + 0.50], 0.012, C('ckBlack'), 0.016);   // inboard armrest folded up
    for (const s of [side]) { R.cloth.block([4.78, y + s * 0.262 - 0.030, zs + 0.185], [5.12, y + s * 0.262 + 0.030, zs + 0.225], 0.012, C('ckBlack'), 0.02); R.metal.tube([[4.80, y + s * 0.245, zs - 0.03], [4.80, y + s * 0.255, zs + 0.19]], 0.011, C('ckFrame'), 12); }
    put(`CK_STATION_${tag}`, R);
    addSolid(g, side < 0 ? 'PILOT_0' : 'PILOT_1', null, null, [4.95, y, zs]);

    // side console with textured top
    const f = side < 0 ? conL : conR, Q = set(), T = topF(side), [x0, x1] = [CON.x0, CON.x1];
    Q.tex.plate(T, f.u0, f.v0, f.u1, f.v1, [], f.uv, 0.012, f.uv(...GREY(f))); hardware(f, Q);
    if (side > 0) { for (let i = 0; i < 24; i++) { const v = -0.046 + i * 0.0107; Q.gloss.prism(T, rectL(-0.110, v, 0.110, v + 0.0066, 0.0010, 1), 0.0005, 0.0085, 0.0014, C('ckBlack')); } for (const u of [-0.115, 0.115]) Q.paint.prism(T, rectL(u - 0.004, -0.054, u + 0.004, 0.209, 0.0010, 1), 0.0005, 0.0100, 0.0014, C('ckConsole')); }
    const inn = [[[x0, CON.y0], [x1, CON.y0]], [[x1, CON.y0], [x1, 1.0]], [[x0, 1.0], [x0, CON.y0]]];
    for (const [a, b] of inn) { const r = [[a, FL], [b, FL]].map(([q, z]) => D.toG([q[0], side * q[1], z])), t = [a, b].map((q) => D.toG([q[0], side * q[1], CON.z - 0.004])); const ok = side < 0 ? [[r[1], r[0]], [t[1], t[0]]] : [r, t]; Q.paint.grid(ok, C('ckWall'), false); }
    { const r = [0, 1].map((j) => Array.from({ length: 20 }, (_, i) => { const x = lerp(x0, x1, i / 19); return D.toG([x, side * (j ? Math.max(CON.y1, halfW(x, -0.08) - 0.018) : CON.y1), CON.z + (j ? 0.02 : 0)]); })); Q.paint.grid(side < 0 ? r : r.reverse(), C('ckConsole'), false); }
    {   // ahead of the console: ledge up to the main panel, screwed wall panel with the oxygen mask box, coiled hose, tiller
      const st = Array.from({ length: 24 }, (_, i) => lerp(x1 - 0.004, 5.772, i / 23)), yi = (x) => lerp(CON.y0, 0.758, (x - x1) / 0.61), zl = CON.z - 0.030, o = (x) => halfW(x, zl) - 0.016;
      const fl2 = (rows) => Q.paint.grid(side < 0 ? rows : rows.map((r) => [...r].reverse()), C('ckConsole'), false), P = (x, yy, z) => D.toG([x, side * yy, z]);
      const E = 0.012, edge = (x) => [0, 1, 2, 3, 4, 5].map((k) => { const t = (k / 5) * (Math.PI / 2); return P(x, yi(x) + E - E * Math.cos(t), zl - E + E * Math.sin(t)); });
      fl2(st.map((x) => [P(x, yi(x), FL), P(x, yi(x), zl - E), ...edge(x), P(x, o(x), zl)]).map((r) => r));
      for (const k of [0.30, 0.66]) { const x = lerp(x1, 5.772, k); Q.metal.tube([[x, side * (yi(x) - 0.0005), FL + 0.03], [x, side * (yi(x) - 0.0005), zl - 0.016]], 0.0022, C('ckFrame'), 8); }
      if (lod === 0) for (let i = 0; i < 9; i++) { const x = lerp(x1 + 0.03, 5.74, i / 8), N = { at: (u, v, w) => [x + (side < 0 ? u : -u), side * (yi(x) - w), v] }; for (const z of [zl - 0.030, -0.36, FL + 0.03]) Q.metal.lathe(N, 0, z, [[0.0042, -0.001], [0.0040, 0.0012], [0.0026, 0.0024]], C('ckSteel'), { seg: 12 }); }
      // wall panel
      const F = wallF(side), q = F.q, f2 = side < 0 ? wL : wR;
      Q.paint.prism(F, rectL(-0.262, -0.124, 0.262, 0.118, 0.014, 5), -0.10, 0.012, 0.003, C('ckPanel'), { round: 2 });
      if (side < 0) { Q.tex.plate(f2.F, f2.u0, f2.v0, f2.u1, f2.v1, [], f2.uv, 0.0005, f2.uv(...GREY(f2))); hardware(f2, Q); } else paxPlate(Q);
      if (side > 0) wallFittings(Q, F, side, zl);
      if (lod === 0) for (let i = 0; i < 9; i++) for (const v of [-0.114, 0.108]) Q.metal.lathe(F, lerp(-0.250, 0.250, i / 8), v, [[0.0040, 0.0115], [0.0038, 0.0132], [0.0026, 0.0142]], C('ckSteel'), { seg: 14 });
      maskBox(Q, F, q, side, zl, yi);
      const G0 = [5.245, side * 0.905, zl], N = { at: (u, v, w) => [G0[0] + v, G0[1] + u, G0[2] + w] };
      if (side < 0) {   // nose-wheel steering tiller
        Q.metal.lathe(N, 0, 0, [[0.030, 0.0], [0.030, 0.005], [0.022, 0.010], [0.014, 0.026], [0.0115, 0.048]], C('ckSteel'), { seg: 32 });
        Q.gloss.tube(Array.from({ length: 48 }, (_, i) => N.at(0.056 * Math.cos((i * Math.PI) / 24), 0.056 * Math.sin((i * Math.PI) / 24), 0.052)), 0.0085, C('ckBlack'), 16, { loop: true });
        Q.gloss.lathe(N, 0, 0, [[0.020, 0.044], [0.020, 0.054], [0.016, 0.058]], C('ckBlack'), { seg: 28 }); for (let i = 0; i < 3; i++) { const a = (i * 2 * Math.PI) / 3 + 0.5; Q.gloss.tube([N.at(0.012 * Math.cos(a), 0.012 * Math.sin(a), 0.050), N.at(0.052 * Math.cos(a), 0.052 * Math.sin(a), 0.052)], 0.0062, C('ckBlack'), 14); }
        Q.gloss.lathe(N, 0.052 * Math.cos(1.6), 0.052 * Math.sin(1.6), [[0.0085, 0.056], [0.0115, 0.078], [0.0105, 0.087], [0.0070, 0.091]], C('ckKnob'), { seg: 24, smooth: true });
      } else {   // shallow recess with a notched flap, and the coiled headset lead
        const L = rectL(-0.050, -0.032, 0.050, 0.032, 0.004, 3); Q.paint.bezel(N, rectL(-0.056, -0.038, 0.056, 0.038, 0.005, 3), L, -0.001, 0.0040, 0.0012, -0.0004, C('ckConsole')); Q.paint.prism(N, L, -0.001, 0.0009, 0.0002, C('ckFrame'));
        Q.paint.prism(N, rectL(-0.047, -0.029, 0.018, 0.029, 0.003, 3), 0.0008, 0.0030, 0.0008, C('ckConsole')); Q.gloss.lathe(N, 0.018, 0, [[0.0085, 0.0008], [0.0085, 0.0033]], C('ckFrame'), { seg: 24 });
      }
    }
    put(`CK_CONSOLE_${tag}`, Q);
  }

  // floor, door outline on the bulkhead, window frames, standby compass
  {
    const S = set();
    const fl = Array.from({ length: 17 }, (_, i) => lerp(XB - 0.015, 5.96, i / 16)).map((x) => { const w = halfW(x, FL) - 0.03; return [D.toG([x, -w, FL]), D.toG([x, w, FL])]; }); if (lod) S.cloth.grid(fl, C('ckFloor'), false); else {   // open over the compartment of the emergency gear extension
      const xs = [...new Set([...fl.map((_, i) => lerp(XB - 0.015, 5.96, i / 16)), FF.x0, FF.x1])].sort((a, b) => a - b), bit = (x0, x1, f0, f1) => S.cloth.grid([x0, x1].map((x) => [D.toG([x, f0(x), FL]), D.toG([x, f1(x), FL])]), C('ckFloor'), false), W = (x) => halfW(x, FL) - 0.03;
      for (let i = 0; i < xs.length - 1; i++) { const [a, b] = [xs[i], xs[i + 1]]; if (b - a < 1e-6) continue; if (a >= FF.x0 - 1e-6 && b <= FF.x1 + 1e-6) { bit(a, b, (x) => -W(x), () => FF.y0); bit(a, b, () => FF.y1, W); } else bit(a, b, (x) => -W(x), W); }
    }
    // bulkhead with the two-leaf cockpit door: aluminium frame, transom, pocket, lock plate, placard; lockers either side
    const BD = { at: (u, v, w) => [XB + w, -u, v] }, P = (u0, v0, u1, v1, w0, w1, c, r = 0.003, ch = 0.0015, m = S.paint) => m.prism(BD, rectL(u0, v0, u1, v1, r, 3), w0, w1, ch, C(c));
    P(-0.335, CKDOOR.top, 0.335, 1.060, 0, 0.012, 'ckWall'); P(-0.318, 0.885, 0.318, 1.045, 0.010, 0.020, 'doorCream');
    // jambs, head and sill of the doorway, back to the entry way of the outside model; the leaf itself is CKPT_DOOR below
    for (const s of [-1, 1]) S.metal.block([XB - 0.072, s > 0 ? CKDOOR.half : -CKDOOR.half - 0.012, FL], [XB + 0.010, s > 0 ? CKDOOR.half + 0.012 : -CKDOOR.half, CKDOOR.top + 0.010], 0.0005, C('ckAlu'), 0.001); S.metal.block([XB - 0.072, -CKDOOR.half, CKDOOR.top], [XB + 0.010, CKDOOR.half, CKDOOR.top + 0.010], 0.0005, C('ckAlu'), 0.001); S.metal.block([XB - 0.075, -CKDOOR.half, FL - 0.010], [XB + 0.012, CKDOOR.half, FL + 0.003], 0.001, C('ckAlu'), 0.001);
    for (const u of [-0.3295, 0.3295]) P(u - 0.0075, FL, u + 0.0075, 1.060, 0.010, 0.028, 'ckAlu', 0.002, 0.002, S.metal);
    for (const v of [0.875, 1.055]) P(-0.332, v - 0.008, 0.332, v + 0.008, 0.010, 0.027, 'ckAlu', 0.002, 0.002, S.metal);
    {   // door leaf: plain cream sheet, knob in a round dish at the free edge, flush pull above it, square ashtray below [fab2015 t45.5]
      const o = [CKDOOR.hinge[1], -CKDOOR.hinge[0], 0], pv = addSolid(g, 'CKPT_DOOR', null, null, o), Q = set(), w0 = CKDOOR.z[2] - XB, w = CKDOOR.z[3] - XB, hx = CKDOOR.hinge[0], k0 = hx + CKDOOR.w - 0.322, L = (u0, v0, u1, v1, a, b, c, r, m, ch = 0.001) => m.prism(BD, rectL(k0 + u0, v0, k0 + u1, v1, r, 3), w + a, w + b, ch, C(c));
      Q.paint.prism(BD, rectL(hx + 0.004, FL + 0.006, hx + CKDOOR.w, CKDOOR.leafTop, 0.002, 2), w0, w, 0.0015, C('doorCream'), { bottom: true });
      Q.metal.lathe(BD, k0 + 0.250, 0.10, [[0.0375, w - 0.001], [0.0370, w + 0.0020], [0.0340, w + 0.0022], [0.0320, w + 0.0008], [0.0020, w + 0.0008]], C('ckSteel'), { seg: 36 }); L(0.218, 0.0925, 0.282, 0.1075, 0, 0.016, 'ckSteel', 0.003, Q.metal, 0.002);
      L(0.220, 0.205, 0.280, 0.224, -0.001, 0.0025, 'ckAlu', 0.003, Q.metal); L(0.2245, 0.2085, 0.2755, 0.2185, 0.002, 0.0030, 'ckFrame', 0.002, Q.gloss, 0.0003); L(0.222, -0.045, 0.274, 0.017, -0.001, 0.007, 'ckSteel', 0.003, Q.metal, 0.002); L(0.227, -0.040, 0.269, 0.008, 0.0065, 0.0085, 'ckFrame', 0.002, Q.gloss, 0.0005);
      for (const v of [-0.40, 0.15, 0.70]) Q.metal.tube([[o[0] + 0.012, o[1] + 0.002, v - 0.045], [o[0] + 0.012, o[1] + 0.002, v + 0.045]], 0.005, C('ckSteel'), 12, { caps: true });
      // LOD1 has no animation: there the leaf itself is turned shut (tools/cockpit/s6_export.py takes no rest rotation)
      if (lod) { const q = (DOOR_AT(0) * Math.PI) / 180, c = Math.cos(q), s = Math.sin(q); for (const k in Q) for (const [A, x, z] of [[Q[k].P, ...CKDOOR.hinge], [Q[k].N, 0, 0]]) for (let i = 0; i < A.length; i += 3) { const a = A[i] - x, b = A[i + 2] - z; A[i] = x + a * c + b * s; A[i + 2] = z - a * s + b * c; } }
      for (const k in Q) if (Q[k].I.length) addSolid(g, `CKPT_DOOR_MESH_${k.toUpperCase()}`, Q[k], MClick[k] ?? M[k], o, pv, o);
      if (lod === 0) g.animate('CKPT_DOOR', pv, 'rotation', CKDOOR.frames, CKDOOR.frames.map((k) => quatAxis([0, 0, 1], DOOR_AT(k))));
    }
    for (const s of [-1, 1]) {   // lockers behind the seats, up to the ceiling curve
      // the column runs up into the ceiling; its inboard edge is a bevel that opens from a point beside the breaker board and dies out over the lower locker; it and the door post measured in -07: 4 cm further forward than before
      const XF = 4.355, XT = (z) => lerp(XF, 4.322, Math.max(0, Math.min(1, (z - 0.80) / 0.28))), w = (z) => Math.max(0.40, halfW(XT(z), z) - 0.03), zs = [FL, -0.3, 0, 0.25, 0.45, 0.60, 0.72, 0.84, 0.92, 0.97, 1.000, 1.012, 1.018, 1.030, 1.045, 1.060, 1.070, 1.080, 1.095, 1.120], up1 = (z) => Math.max(0, Math.min(1, (z - 1.02) / 0.055)), yi = (z) => lerp(0.372, 0.347, up1(z)), cy = (z) => ch(z) * (1 - up1(z)) - 0.002 * up1(z), ch = (z) => (z > 1.015 ? 0.030 : lerp(0.014, 0.024, Math.max(0, Math.min(1, (z - 0.60) / 0.35))));
      const G = (p) => { const q = p[2] > 0.60 ? [p[0], s * p[1], p[2]] : null; if (!q) return D.toG([p[0], s * p[1], p[2]]); const l = snug(q, 0.004), far = (o) => Math.hypot(o[1], o[2] - AXZ); return D.toG(far(q) > far(l) ? l : q); }, q = (rows) => S.paint.grid(s > 0 ? rows.map((r) => r.map(G)) : rows.map((r) => [...r].reverse().map(G)), C('ckLining'), false);
      // flat inboard face, chamfer with two soft edges and a crease at z 1.015 where it narrows, front face
      q(zs.map((z) => { const Y = yi(z), X = XT(z), c = ch(z), W = Math.max(Y + c + 0.02, w(z)), P = [[XB, 0.372], [X - c, Y], [X, Y + cy(z)], [X, W]], r = c * 0.20, cut = (p, t, d) => { const l = Math.hypot(t[0] - p[0], t[1] - p[1]); return p.map((v, n) => v + ((t[n] - v) * d) / l); };
        const soft = (n) => { const A = cut(P[n], P[n - 1], r), B = cut(P[n], P[n + 1], r); return [0, 0.25, 0.5, 0.75, 1].map((t) => P[n].map((v, m) => (1 - t) * (1 - t) * A[m] + 2 * t * (1 - t) * v + t * t * B[m])); };
        return [P[0], cut(P[1], P[0], r * 2), ...soft(1), ...soft(2), cut(P[2], P[3], r * 2), ...Array.from({ length: 7 }, (_, m) => [X, lerp(Y + cy(z), W, (m + 1) / 7)])].map((p) => [...p, z]); }));
      P(s > 0 ? -0.373 : 0.336, FL, s > 0 ? -0.336 : 0.373, 1.095, 0.008, 0.046, 'ckAlu', 0.002, 0.002, S.metal); for (const v of [1.00, 1.05, 0.30]) S.metal.lathe(BD, -s * 0.3545, v, [[0.0060, 0.0455], [0.0055, 0.0475]], C('ckSteel'), { seg: 16 });
      const FR = { at: (u, v, wz) => [XF + wz, -u, v] }, c = -s * 0.52; for (const [a, b] of [[FL + 0.05, -0.02], [0.02, 0.60]]) { S.paint.prism(FR, rectL(c - 0.125, a, c + 0.125, b, 0.012, 4), -0.001, 0.006, 0.002, C('ckConsole'), { round: 2 }); S.metal.lathe(FR, c + s * 0.095, (a + b) / 2, [[0.012, 0.005], [0.012, 0.009], [0.009, 0.011]], C('ckSteel'), { seg: 22 }); }
    }
    put('CK_FLOOR', S);
  }

  if (lod === 0) {   // compartment of the landing gear emergency extension in the floor, with its red lid and lever [FF in cockpit-layout.mjs]
    const S = set(), up = (x, y, z) => ({ at: (u, v, w) => [x + v, y + u, z + w] }), zb = FL - FF.deep, { x0, x1, y0, y1 } = FF, G = (r) => r.map((q) => q.map(D.toG));
    const wall = (a, b) => S.paint.grid(G([[[...a, zb], [...b, zb]], [[...a, FL], [...b, FL]]]), C('hydLime'), false);
    wall([x0, y0], [x1, y0]); wall([x1, y0], [x1, y1]); wall([x1, y1], [x0, y1]); wall([x0, y1], [x0, y0]); S.paint.grid(G([[[x0, y0, zb], [x0, y1, zb]], [[x1, y0, zb], [x1, y1, zb]]]), C('ckFrame'), false);
    const U0 = up((x0 + x1) / 2, (y0 + y1) / 2, FL), hx = (x1 - x0) / 2, hy = (y1 - y0) / 2; S.metal.bezel(U0, rectL(-hy - 0.014, -hx - 0.014, hy + 0.014, hx + 0.014, 0.012, 4), rectL(-hy, -hx, hy, hx, 0.004, 4), -0.002, 0.0035, 0.001, 0.004, C('ckFrame'));
    for (const v of [-hx - 0.007, 0, hx + 0.007]) for (const u of [-hy - 0.007, hy + 0.007]) S.metal.lathe(U0, u, v, [[0.0042, 0.003], [0.0036, 0.0044]], C('ckSteel'), { seg: 14 });
    // deck under the override switch, its legend and the arrow plate; plates on the floor
    S.paint.block([FF.sw[0] - 0.048, y0 + 0.001, FL - 0.055], [x1 - 0.001, y1 - 0.001, FL - 0.045], 0.001, C('ckConsole'), 0.001);
    const tag = (f, F, w) => S.tex.prism(F, rectL(f.u0, f.v0, f.u1, f.v1, 0.0015, 2), -0.001, w, 0.0003, f.uv(f.u0 + 0.0012, f.v0 + 0.0012), { top: f.uv });
    tag(OVRP, up(FF.sw[0] + 0.004, FF.sw[1] + 0.036, FL - 0.045), 0.0012); tag(NEP, up(5.340, y1 + 0.027, FL), 0.0014); tag(FFOP, up(5.232, y1 + 0.058, FL), 0.0014);
    for (const [x, r] of [[5.385, 0.0085], [5.295, 0.0085]]) S.metal.tube([[x, y0 + 0.001, FL + FF.zp], [x, y1 - 0.001, FL + FF.zp]], r, C('ckSteel'), 16);
    for (const [x, y] of [[5.340, 0.250], [5.340, 0.314], [5.250, 0.250], [5.250, 0.314]]) S.paint.tube([[x + 0.040, y, zb + 0.016], [x - 0.036, y, zb + 0.020]], 0.0075, C('ckYellow'), 12);   // cables' ends
    for (const y of [0.246, 0.318]) S.metal.tube([[x0 + 0.002, y, zb + 0.014], [x0 + 0.050, y, zb + 0.018]], 0.0035, C('ckSteel'), 10);
    // clips of the stowed lever, on the side of the copilot's console
    for (const x of [5.300, 5.520]) { const y = lerp(CON.y0, 0.758, (x - CON.x1) / 0.61); S.metal.block([x - 0.012, y - 0.034, -0.440], [x + 0.012, y + 0.002, -0.436], 0.0008, C('ckSteel'), 0.001); S.metal.tube([[x, y - 0.034, -0.438], [x, y - 0.044, -0.424], [x, y - 0.034, -0.405], [x, y - 0.018, -0.404]], 0.0018, C('ckSteel'), 8); }
    put('CK_FFBOX', S);
    const child = (nm, o, build, par, po) => { const pv = addSolid(g, nm, null, null, o, par ?? null, po), Q = set(); build(Q); for (const k in Q) if (Q[k].I.length) addSolid(g, `${nm}_MESH_${k.toUpperCase()}`, Q[k], MClick[k] ?? M[k], o, pv, o); return pv; };
    {   // lid: hinged along the pedestal, red, riveted, folded edge below; LANDING GEAR EMERGENCY on it
      const o = [(x0 + x1) / 2, y0 - 0.002, FL + 0.0045], pv = child('FF_LID', o, (Q) => { const L = up(o[0], (y0 + y1) / 2, FL + 0.0035); Q.paint.prism(L, rectL(-hy - 0.003, -hx - 0.003, hy + 0.003, hx + 0.003, 0.006, 4), 0, 0.0035, 0.001, C('ckRed'), { bottom: true });
        for (const s of [-1, 1]) Q.paint.block([o[0] - hx * 0.96, (y0 + y1) / 2 + s * (hy - 0.008) - 0.0012, FL - 0.010], [o[0] + hx * 0.96, (y0 + y1) / 2 + s * (hy - 0.008) + 0.0012, FL + 0.004], 0.0005, C('ckRed'), 0.001);
        for (let i = 0; i < 9; i++) for (const u of [-hy + 0.006, hy - 0.006]) Q.metal.lathe(L, u, lerp(-hx + 0.012, hx - 0.012, i / 8), [[0.0026, 0.0030], [0.0022, 0.0043]], C('ckSteel'), { seg: 10 });
        Q.metal.bezel(L, circL(0.012, 0.030, 0.014, 5), circL(0.012, 0.030, 0.0105, 5), 0.003, 0.0048, 0.0006, -0.0032, C('ckSteel')); Q.gloss.tube([[o[0] - 0.150, y0 - 0.002, FL + 0.005], [o[0] + 0.150, y0 - 0.002, FL + 0.005]], 0.0032, C('ckRed'), 10);
        Q.tex.prism(up(o[0] + 0.125, (y0 + y1) / 2 + 0.002, FL + 0.007), rectL(LGEP.u0, LGEP.v0, LGEP.u1, LGEP.v1, 0.0015, 2), -0.0005, 0.0006, 0.0002, LGEP.uv(LGEP.u0 + 0.0012, 0), { top: LGEP.uv }); });
      g.animate('FF_LID', pv, 'rotation', [0, 50, 100], [0, 0.5, 1].map((k) => quatAxis([1, 0, 0], FF.lid * k)));
    }
    const rod = (Q, o, dir, from) => { const p = (d) => o.map((v, k) => v + dir[k] * d); Q.gloss.tube([p(from), p(from + FF.len - 0.02)], 0.0098, C('ckRed'), 18); const c = p(from + FF.len), n = norm(dir), a = norm(cross([0, 1, 0], n)), b = cross(n, a); let K = { at: (u, v, w) => c.map((q, k) => q + a[k] * u + b[k] * v + n[k] * w) }; try { new Solid().prism(K, rectL(-1e-3, -1e-3, 1e-3, 1e-3, 1e-4, 1), 0, 1e-3, 1e-4, C('ckRed')); } catch { const K0 = K; K = { at: (u, v, w) => K0.at(-u, v, w) }; }
      Q.gloss.lathe(K, 0, 0, Array.from({ length: 13 }, (_, i) => { const t = -1.35 + i * 0.2425; return [0.0215 * Math.cos(t), 0.0215 * Math.sin(t)]; }), C('ckRed'), { seg: 28, smooth: true }); };
    for (const [id, x, y] of FF.sock) {   // each socket: yellow crank on the cross shaft, red tube for the lever; the lever shows in the socket in use
      const o = [x, y, FL + FF.zp], nm = `FF_SOCK_${id}`, pv = child(nm, o, (Q) => { const F = up(x, y, o[2]); Q.paint.prism(F, rectL(-0.0120, -0.0145, 0.0120, 0.0145, 0.004, 4), -0.014, 0.030, 0.003, C(id === 'SEL' ? 'hydLime' : 'ckYellow'), { round: 2, bottom: true }); Q.gloss.lathe(F, 0, 0, [[0.0150, 0.022], [0.0150, 0.070], [0.0138, 0.072], [0.0104, 0.072], [0.0104, 0.040]], C('ckRed'), { seg: 28, cap: false }); Q.gloss.lathe(F, 0, 0, [[0.0104, 0.044], [0.0040, 0.0445]], C('ckBlack'), { seg: 20 });
        Q.metal.tube([[x - 0.0150, y, o[2] + 0.052], [x - 0.0164, y, o[2] + 0.052]], 0.0038, C('ckSteel'), 12); });
      g.animate(nm, pv, 'rotation', [0, 100], FF.turn.map((a) => quatAxis([0, 1, 0], a))); child(`FF_LEV_${id}`, o, (Q) => rod(Q, o, [0, 0, 1], 0.045), pv, o);
    }
    child('FF_LEVER', [5.41, 0.70, -0.42], (Q) => { const a = [5.600, 0.7525 - 0.0235, -0.4215], b = [5.180, 0.7405 - 0.0235, -0.4215]; rod(Q, a, norm(sub(b, a)), 0); });
    {   // guarded three-position switch: NORMAL aft, DOORS, GEAR/DOORS forward
      const [x, y] = FF.sw, z = FL - 0.045, F = up(x, y, z); child('FF_SW', [x, y, z + 0.002], (Q) => { Q.metal.lathe(F, 0, 0, [[0.0024, 0], [0.0030, 0.016], [0.0036, 0.022], [0.0026, 0.025]], C('ckChrome'), { seg: 16 }); });
      g.animate('FF_SW', g.doc.nodes.findIndex((n) => n.name === 'FF_SW'), 'rotation', [0, 50, 100], [-20, 0, 20].map((a) => quatAxis([0, 1, 0], -a)));
      const o = [x - 0.024, y, z + 0.004], pv = child('FF_GUARD', o, (Q) => { for (const s of [-1, 1]) Q.gloss.block([x - 0.026, y + s * 0.0095 - 0.001, z + 0.002], [x + 0.022, y + s * 0.0095 + 0.001, z + 0.028], 0.0006, C('ckRed'), 0.002); Q.gloss.block([x - 0.026, y - 0.0105, z + 0.026], [x + 0.022, y + 0.0105, z + 0.0285], 0.0008, C('ckRed'), 0.003); });
      g.animate('FF_GUARD', pv, 'rotation', [0, 100], [quatAxis([0, 1, 0], 0), quatAxis([0, 1, 0], 82)]);
    }
  }
  if (lod === 0) {   // stowage behind the seats: extinguisher, torch and sack on the pilot's side; net with the crash hatchet under it and the wall cables on the copilot's
    const hand = (F) => { try { new Solid().prism(F, rectL(-1e-3, -1e-3, 1e-3, 1e-3, 1e-4, 1), 0, 1e-3, 1e-4, C('ckRed')); return F; } catch { return { at: (u, v, w) => F.at(-u, v, w) }; } };
    const S = set(), XF = 4.355, front = (y, z) => hand({ at: (u, v, w) => [XF + 0.006 + w, y - u, z + v] }), G = (r) => r.map((q) => q.map(D.toG));
    const flip = (r, s) => (s ? r : r.map((q) => [...q].reverse()));
    const cloth = (y, z, w, h, col, seed, stripes) => { const n = 14, m = 16, at = (i, j, d = 0) => { const a = i / (n - 1), b = j / (m - 1), q = 0.022 + 0.011 * Math.sin(a * 9 + seed + b * 2.2) + 0.006 * Math.sin(a * 21 + seed * 2) + d; return [XF + 0.006 + q, y - (a - 0.5) * w * (0.72 + 0.28 * b), z - b * h - 0.012 * Math.sin(a * 5 + seed)]; };
      const sheet = (j0, j1, c, d) => S.cloth.grid(G(Array.from({ length: j1 - j0 + 1 }, (_, k) => Array.from({ length: n }, (_, i) => at(i, j1 - k, d)))), C(c), false); sheet(0, m - 1, col, 0); for (const [a, b] of stripes) sheet(a, b, 'ckTrim', 0.0012); S.cloth.tube(Array.from({ length: n }, (_, i) => at(i, 0)), 0.006, C(col), 10); };
    const net = (y, z, w, h) => { const bulge = (a, b) => 0.012 + 0.052 * Math.sin(Math.PI * Math.min(1, Math.max(0, a))) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, b * 0.8 + 0.1))), at = (a, b) => [XF + 0.006 + bulge(a, b), y + (a - 0.5) * w, z + (b - 0.5) * h], k = 0.17;
      for (const q of [-1, 1]) for (let c = -h / w; c < 1 + h / w; c += k) { const L = []; for (let i = 0; i <= 14; i++) { const b = i / 14, a = c + q * (b - (q < 0 ? 1 : 0)) * (h / w); if (a >= -0.001 && a <= 1.001) L.push(at(a, b)); } if (L.length > 1) S.cloth.tube(L, 0.0016, C('ckBlack'), 6); }
      for (const b of [0, 1]) S.cloth.tube(Array.from({ length: 16 }, (_, i) => at(i / 15, b)), 0.0036, C('ckBlack'), 8); for (const a of [0, 1]) for (const b of [0, 1]) S.metal.lathe(front(y + (a - 0.5) * w, z + (b - 0.5) * h), 0, 0, [[0.006, 0], [0.006, 0.010], [0.004, 0.013]], C('ckSteel'), { seg: 14 }); };
    const boxIn = (y, z, a, b, c) => S.paint.prism(front(y, z), rectL(-a, -b, a, b, 0.004, 3), 0.004, 0.042, 0.003, C(c), { round: 2 });
    // ---- pilot
    { const o = [4.440, -0.438], Z = { at: (u, v, w) => [o[0] + v, o[1] + u, FL + w] }; S.gloss.lathe(Z, 0, 0, [[0.050, 0.004], [0.057, 0.014], [0.057, 0.262], [0.050, 0.292], [0.030, 0.308], [0.020, 0.312]], C('ckRed'), { seg: 44 }); S.paint.lathe(Z, 0, 0, [[0.0574, 0.120], [0.0574, 0.225]], C('ckIvory'), { seg: 44, cap: false }); S.gloss.lathe(Z, 0, 0, [[0.0505, 0.2925], [0.0310, 0.3085]], C('hiVis'), { seg: 44, cap: false });
      S.metal.lathe(Z, 0, 0, [[0.015, 0.308], [0.015, 0.338], [0.010, 0.342]], C('ckSteel'), { seg: 24 }); S.metal.tube([[o[0] + 0.030, o[1] + 0.020, FL + 0.326], [o[0] - 0.032, o[1] - 0.022, FL + 0.326]], 0.0095, C('ckSteel'), 16); S.metal.tube([[o[0] + 0.030, o[1] + 0.020, FL + 0.326], [o[0] + 0.050, o[1] + 0.034, FL + 0.326]], 0.0125, C('ckSteel'), 18);
      S.gloss.tube([[o[0], o[1], FL + 0.342], [o[0] - 0.012, o[1] + 0.022, FL + 0.362], [o[0] - 0.024, o[1] + 0.058, FL + 0.366], [o[0] - 0.034, o[1] + 0.090, FL + 0.354]], [0.010, 0.0085, 0.0085, 0.011], C('ckRed'), 14); S.metal.lathe(Z, 0, 0, [[0.0585, 0.080], [0.0585, 0.100]], C('ckSteel'), { seg: 44, cap: false }); S.metal.block([XF, o[1] - 0.030, FL + 0.082], [o[0] - 0.050, o[1] + 0.030, FL + 0.098], 0.001, C('ckSteel'), 0.002);
      const K = { at: (u, v, w) => [4.420 + v, -0.335 + u, FL + w] }; S.gloss.lathe(K, 0, 0, [[0.036, 0], [0.036, 0.075], [0.042, 0.092]], C('ckConsole'), { seg: 36 }); S.gloss.lathe(K, 0, 0, [[0.038, 0.092], [0.036, 0.100], [0.024, 0.108], [0.008, 0.111]], C('ckTrim'), { seg: 36, smooth: true }); }
    { const P = hand({ at: (u, v, w) => [4.300 - u, -0.372 + w, -0.020 + v] }), f = EXTP; S.tex.prism(P, rectL(f.u0, f.v0, f.u1, f.v1, 0.002, 2), -0.001, 0.0016, 0.0003, f.uv(f.u0 + 0.002, f.v1 - 0.002), { top: f.uv }); }
    net(-0.660, -0.080, 0.24, 0.27); boxIn(-0.665, -0.105, 0.070, 0.085, 'ckTrim'); cloth(-0.505, 0.330, 0.17, 0.46, 'hiVis', 0.6, [[6, 7], [11, 12]]);
    { const y = -0.408, x = XF + 0.045; S.gloss.lathe({ at: (u, v, w) => [x + v, y + u, -0.020 + w] }, 0, 0, [[0.0150, -0.105], [0.0185, -0.100], [0.0185, 0.020], [0.0205, 0.028], [0.0285, 0.052], [0.0285, 0.078], [0.0250, 0.082]], C('ckBlack'), { seg: 32 }); S.gloss.lathe({ at: (u, v, w) => [x + v, y + u, -0.020 + w] }, 0, 0, [[0.0189, -0.045], [0.0189, -0.020]], C('wellBlue'), { seg: 32, cap: false }); S.gloss.lathe({ at: (u, v, w) => [x + v, y + u, -0.020 + w] }, 0, 0, [[0.0155, -0.125], [0.0155, -0.105]], C('wellBlue'), { seg: 24 });
      S.cloth.tube([[x, y, 0.060], [x - 0.018, y - 0.010, 0.130], [XF + 0.010, y - 0.004, 0.190]], 0.0028, C('ckBlack'), 8); S.metal.lathe(front(y - 0.004, 0.190), 0, 0, [[0.007, 0], [0.007, 0.012], [0.004, 0.015]], C('ckSteel'), { seg: 14 }); for (const z of [-0.085, 0.004]) S.metal.block([XF, y - 0.016, z - 0.006], [x - 0.014, y + 0.016, z + 0.006], 0.001, C('ckSteel'), 0.002); }
    { const c = [4.470, -0.760], n = 13, rows = [[-0.115, 0.30], [-0.108, 0.80], [-0.070, 1], [0.0, 0.96], [0.070, 0.90], [0.105, 0.52], [0.122, 0.26], [0.140, 0.40], [0.150, 0.36]].map(([z, k]) => Array.from({ length: n }, (_, i) => { const a = (2 * Math.PI * i) / n, q = k * (1 + 0.10 * Math.sin(3 * a + z * 30)); return D.toG([c[0] + 0.045 * q * Math.sin(a), c[1] + 0.066 * q * Math.cos(a), 0.235 + z]); })); S.cloth.grid(rows, C('sack')); S.cloth.cap(rows[0].slice().reverse(), C('sack')); S.cloth.cap(rows.at(-1), C('sack')); S.cloth.tube([[c[0], c[1], 0.375], [c[0] - 0.03, c[1], 0.43], [XF + 0.01, c[1], 0.44]], 0.0028, C('ckIvory'), 8); }
    // ---- copilot
    net(0.545, 0.020, 0.24, 0.27); boxIn(0.548, 0.000, 0.078, 0.092, 'ckWhite'); for (const [v, w] of [[0.045, 0.052], [0.020, 0.040], [-0.012, 0.058]]) S.paint.prism(front(0.548, v), rectL(-w, -0.007, w, 0.007, 0.001, 1), 0.0415, 0.0426, 0.0003, C('ckRed'));
    { const a = [XF + 0.040, 0.420, -0.190], b = [XF + 0.034, 0.640, -0.300], d = norm(sub(b, a)), p = (t, z = 0) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t) + z];   // hatchet: rubber grip towards the aisle, blade outboard
      S.gloss.tube([p(0), p(0.42)], 0.0175, C('ckFrame'), 20); S.metal.tube([p(0.40), p(1)], 0.0115, C('ckSteel'), 16); S.gloss.tube([p(0.035), p(0.075)], 0.0184, C('ckRed'), 20); void d;
      const E = front(b[1], b[2]); S.metal.prism(E, () => [[-0.020, -0.085], [0.016, -0.100], [0.030, -0.060], [0.014, 0.000], [0.012, 0.040], [-0.010, 0.040], [-0.014, 0.000]], 0.018, 0.036, 0.001, C('ckSteel')); for (const t of [0.22, 0.62]) { const q = p(t); S.metal.block([XF + 0.004, q[1] - 0.010, q[2] - 0.021], [q[0] + 0.020, q[1] + 0.010, q[2] - 0.017], 0.001, C('ckSteel'), 0.002); } }
    cloth(0.655, -0.330, 0.18, 0.20, 'hiVis', 2.1, [[5, 7]]);
    {   // side of the locker by the door: cable bundle to a round connector, a jack lead with its yellow plug, headset hook with a chain
      const Y = 0.372, W = hand({ at: (u, v, w) => [4.307 + u, Y - w, v] }), y = (d) => Y - d, bend = (L, r, c, n = 14) => S.gloss.tube(L.flatMap((q, i) => (i + 1 < L.length ? [0, 0.25, 0.5, 0.75].map((t) => { const [A, B, E, H] = [L[Math.max(0, i - 1)], q, L[i + 1], L[Math.min(L.length - 1, i + 2)]]; return q.map((_, k) => 0.5 * (2 * B[k] + (E[k] - A[k]) * t + (2 * A[k] - 5 * B[k] + 4 * E[k] - H[k]) * t * t + (3 * B[k] - A[k] - 3 * E[k] + H[k]) * t * t * t)); }) : [q])), r, C(c), n);
      S.paint.prism(W, rectL(-0.034, -0.105, 0.034, -0.030, 0.008, 4), 0, 0.004, 0.0015, C('ckConsole'), { round: 2 }); S.metal.lathe(W, 0, -0.066, [[0.027, 0.003], [0.027, 0.012], [0.022, 0.014], [0.022, 0.026], [0.019, 0.028]], C('ckBrass'), { seg: 34, flutes: 0.05 });
      bend([[4.307, y(0.026), -0.066], [4.307, y(0.050), -0.075], [4.303, y(0.056), -0.030], [4.307, y(0.034), 0.060], [4.301, y(0.030), 0.180], [4.303, y(0.026), 0.330]], 0.0105, 'ckBlack'); bend([[4.307, y(0.052), -0.072], [4.295, y(0.050), -0.118], [4.267, y(0.030), -0.120], [4.257, y(0.022), -0.040], [4.253, y(0.022), 0.120], [4.251, y(0.020), 0.420]], 0.0125, 'ckBlack'); S.cloth.tube([[4.304, y(0.055), -0.046], [4.304, y(0.051), -0.012]], 0.0130, C('ckTrim'), 14);
      S.gloss.tube([[4.277, y(0.036), -0.080], [4.275, y(0.034), 0.000]], 0.0120, C('ckBlack'), 16); bend([[4.275, y(0.034), 0.000], [4.283, y(0.055), 0.050], [4.320, y(0.075), 0.070], [4.355, y(0.078), 0.080]], 0.0032, 'ckBlack', 10); S.gloss.tube([[4.355, y(0.078), 0.080], [4.397, y(0.082), 0.092]], 0.0062, C('ckYellow'), 14); S.gloss.tube([[4.397, y(0.082), 0.092], [4.411, y(0.083), 0.096]], 0.0040, C('ckBlack'), 10);
      S.gloss.prism(W, rectL(-0.034, 0.245, 0.030, 0.285, 0.008, 4), 0, 0.048, 0.006, C('ckBlack'), { round: 3 }); for (let i = 0; i < 7; i++) { const t = i / 6, a = Math.PI * t, q = [4.277 + 0.052 * t, y(0.046), 0.245 - 0.040 * Math.sin(a)]; S.metal.tube([[q[0] - 0.004, q[1], q[2] - 0.004], [q[0] + 0.004, q[1], q[2] - 0.004], [q[0] + 0.004, q[1], q[2] + 0.004], [q[0] - 0.004, q[1], q[2] + 0.004]], 0.0011, C('ckSteel'), 6, { loop: true }); }
      for (const v of [0.140, -0.200]) S.metal.lathe(W, 0.042, v, [[0.0055, 0], [0.0050, 0.002]], C('ckBrass'), { seg: 14 });
    }
    {   // observer's audio panel on the side of the locker, fed by the cables under it; quick-donning mask on its hook above. Height from the picture's camera, width of a standard panel [EST]
      const Y = 0.337, X = 4.3165, Z = 0.445, W = hand({ at: (u, v, w) => [X - u, Y - w, Z + v] });
      S.paint.prism(W, rectL(-0.0728, -0.1448, 0.0728, 0.1448, 0.002, 2), -0.0345, -0.0006, 0.0005, C('ckPlate'), { bottom: true });
      OBS.s.forEach((f, i) => { const L = { at: (u, v, w) => W.at(u, v + 0.116 - i * 0.058, w) }; S.tex.prism(L, rectL(f.u0, f.v0, f.u1, f.v1, 0.0002, 1), -0.0010, 0.0010, 0.0001, f.uv(f.u0 + 0.0012, f.v0 + 0.0012), { top: f.uv }); });
      for (const u of [-0.062, 0.062]) for (const v of [-0.1365, 0.1330]) { S.gloss.lathe(W, u, v, [[0.0080, 0.0005], [0.0080, 0.0030], [0.0066, 0.0040]], C('ckBlack'), { seg: 24 }); S.metal.lathe(W, u, v, [[0.0052, 0.0035], [0.0046, 0.0056]], C('ckSteel'), { seg: 20 }); S.gloss.prism({ at: (x, y, z) => W.at(u + x * 0.8 - y * 0.6, v + x * 0.6 + y * 0.8, z) }, rectL(-0.0042, -0.0006, 0.0042, 0.0006, 0.0002, 1), 0.0050, 0.0059, 0.0001, C('ckBlack')); }
      const vol = (u, v, a) => { S.gloss.lathe(W, u, v, [[0.0098, 0.0005], [0.0098, 0.0140], [0.0090, 0.0150]], C('ckBlack'), { seg: 30 }); S.gloss.lathe(W, u, v, [[0.0108, 0.0145], [0.0108, 0.0290], [0.0098, 0.0310]], C('ckBone'), { seg: 40, flutes: 0.06 }); const c = Math.cos(a), n = Math.sin(a); S.gloss.prism({ at: (x, y, z) => W.at(u + x * c - y * n, v + x * n + y * c, z) }, rectL(-0.0007, -0.0085, 0.0007, 0.0085, 0.0002, 1), 0.0305, 0.0314, 0.0001, C('ckBlack')); };
      for (let k = 0; k < 4; k++) { vol(-0.048 + k * 0.032, 0.0740, -0.75 + k * 0.09); vol(-0.048 + k * 0.032, -0.0540, -0.70 + k * 0.05); S.gloss.prism(W, rectL(-0.0575 + k * 0.032, -0.1275, -0.0385 + k * 0.032, -0.0985, 0.0015, 2), 0.0005, 0.0130, 0.0012, C('ckBlack'), { round: 2 }); }
      vol(-0.048, 0.0170, -0.8); vol(0.048, 0.0170, -0.6); S.gloss.lathe(W, 0, 0.0130, [[0.0175, 0.0005], [0.0170, 0.0220], [0.0150, 0.0240]], C('ckBlack'), { seg: 44, flutes: 0.05 }); S.gloss.lathe(W, 0, 0.0130, [[0.0100, 0.0235], [0.0095, 0.0400], [0.0085, 0.0415]], C('ckBone'), { seg: 36, flutes: 0.07 });
      S.metal.tube([W.at(-0.052, 0.1420, -0.012), W.at(-0.040, 0.1500, -0.012), W.at(0.040, 0.1500, -0.012), W.at(0.052, 0.1420, -0.012)], 0.0022, C('ckSteel'), 10);
      // mask: hook, harness, regulator, body with the two red grips, hose behind the panel
      const m = (u, v, w) => [4.310 - u, 0.318 - w, v], F = hand({ at: (u, v, w) => m(u, v, w) }); S.metal.tube([[4.310, 0.350, 0.930], m(0, 0.930, 0), m(0, 0.918, 0.006)], 0.0040, C('ckSteel'), 10);
      for (const [q, r] of [[1, 0.0065], [-1, 0.0065], [0.45, 0.0060], [-0.45, 0.0060]]) S.cloth.tube([m(0, 0.918, 0), m(q * 0.030, 0.890, 0.006), m(q * 0.040, 0.850, 0.010), m(q * 0.034, 0.805, 0.008), m(q * 0.020, 0.780, 0.004)], r, C('ckBlack'), 10);
      S.gloss.prism(F, rectL(-0.036, 0.725, 0.036, 0.800, 0.014, 5), -0.018, 0.022, 0.008, C('ckBlack'), { round: 3, bottom: true }); S.metal.lathe(F, 0, 0.772, [[0.0150, 0.020], [0.0150, 0.034], [0.0110, 0.038]], C('ckSteel'), { seg: 30 }); S.metal.tube([m(-0.030, 0.800, 0.014), m(0.004, 0.822, 0.018)], 0.0085, C('ckBrass'), 16);
      for (const q of [-1, 1]) S.gloss.prism({ at: (u, v, w) => F.at(q * 0.030 + u - v * q * 0.10, 0.705 + v, w) }, rectL(-0.0125, -0.040, 0.0125, 0.040, 0.005, 3), -0.016, 0.018, 0.004, C('ckRed'), { round: 3, bottom: true });
      S.gloss.prism(F, rectL(-0.0135, 0.672, 0.0135, 0.728, 0.004, 3), -0.012, 0.014, 0.003, C('ckBlack'), { round: 2, bottom: true }); S.gloss.tube([m(0, 0.675, 0), m(0, 0.645, -0.006), m(0, 0.618, -0.024), m(-0.002, 0.596, -0.037), m(-0.002, 0.570, -0.039)], 0.0115, C('ckBlack'), 18);
    }
    void flip; put('CK_STOWAGE', S);
  }
  // window trims, centre post, standby compass
  {
    const S = set();
    const crowns = PANES.map((q) => frameAround(S.paint, q, q.n.includes('FRONT') ? 0.052 : 0.045, lod === 0 ? S.metal : null));
    {   // centre post: a smooth cover from trim to trim, hood to roof
      const cut = (row, z) => { let b = null; row.forEach((p, i) => { const q = row[(i + 1) % row.length]; if ((p[1] - z) * (q[1] - z) <= 0 && p[1] !== q[1]) { const c = p.map((v, k) => lerp(v, q[k], (z - p[1]) / (q[1] - p[1]))); if (c[2] > 5.3 && (!b || Math.abs(c[0]) < Math.abs(b[0]))) b = c; } }); return b; };
      let rows = Array.from({ length: 60 }, (_, i) => lerp(0.398, 0.90, i / 59)).map((z) => crowns.slice(0, 2).map((r) => cut(r, z))).filter((r) => r[0] && r[1]).map(([l, q]) => (l[0] > q[0] ? [l, q] : [q, l])).filter(([l, q]) => l[0] - q[0] < 0.62);
      const row = ([l, q]) => Array.from({ length: 9 }, (_, k) => { const t = k / 8, c = l.map((v, j) => lerp(v, q[j], t)); return [c[0], c[1] - 0.016 * Math.sin(Math.PI * t), c[2] - 0.026 * Math.sin(Math.PI * t)]; }), G = rows.map(row);
      S.paint.grid(G, C('ckPlate'), false);
      // the post as photographed: bolts down both sides, a dark slot, the compass with its correction card, a bracket, a small unit on the hood
      const height = (z) => { let i = 0; while (i < G.length - 2 && G[i + 1][4][1] < z) i++; return [i, Math.min(1, Math.max(0, (z - G[i][4][1]) / (G[i + 1][4][1] - G[i][4][1])))]; };
      const on = (t, z) => { const [i, f] = height(z), k = Math.min(7, Math.floor(t * 8)), e = t * 8 - k, m = (r) => G[r][k].map((v, j) => lerp(v, G[r][k + 1][j], e)); return m(i).map((v, j) => lerp(v, m(i + 1)[j], f)); };
      /** Local frame on the cover: u across, v up the post, w out of it (towards the seats). */
      const at = (t, z) => { const o = on(t, z), v = norm(sub(on(t, z + 0.01), on(t, z - 0.01))), x = norm(sub(on(Math.min(1, t + 0.05), z), on(Math.max(0, t - 0.05), z))); let w = norm(cross(x, v)); if (w[2] > 0) w = w.map((q) => -q); const u = cross(v, w), A = (q) => [q[2], -q[0], q[1]]; const [O, U, V, W] = [o, u, v, w].map(A); return { at: (a, b, c = 0) => O.map((q, j) => q + U[j] * a + V[j] * b + W[j] * c) }; };
      if (lod === 0) for (const t of [0.10, 0.90]) for (let z = 0.485; z < 0.880; z += 0.0135) S.metal.lathe(at(t, z), 0, 0, [[0.0044, -0.002], [0.0044, 0.0008], [0.0036, 0.0024], [0.0016, 0.0032]], C('ckBezel'), { seg: 10, smooth: true });
      const slot = Array.from({ length: 14 }, (_, i) => lerp(0.500, 0.735, i / 13)), lift = (t, z, d) => D.toG(at(t, z).at(0, 0, d));
      S.gloss.grid(slot.map((z) => [0.36, 0.45, 0.55, 0.64].map((t) => lift(t, z, 0.0012))), C('ckBlack'), false);
      if (lod === 0) {
        S.gloss.tube(slot.map((z, i) => at(0.42 + 0.14 * (i / 13), z).at(0, 0, 0.004)), 0.0030, C('ckKnob'), 8);   // cable of the compass light
        const B = at(0.5, 0.668); S.metal.prism(B, rectL(-0.056, -0.0045, 0.056, 0.0045, 0.0015, 2), 0.004, 0.0075, 0.0006, C('ckAlu'), { bottom: true });
        for (const u of [-0.047, 0.047]) { S.metal.lathe(B, u, 0, [[0.0075, 0.0070], [0.0070, 0.0150], [0.0050, 0.0165]], C('ckAlu'), { seg: 20, flutes: 0.06 }); S.metal.prism(B, rectL(u - 0.004, -0.004, u + 0.004, 0.004, 0.001, 1), -0.012, 0.005, 0.0005, C('ckAlu')); }
        const U = LSA.F, [lu, lv] = LSA.light, [tu, tv] = LSA.test;   // LOW SPEED ALARM: buzzer, lighted indicator (window LSPD, one-page.mjs) and TEST
        S.gloss.prism(U, rectL(-0.105, -0.034, 0.105, 0.026, 0.004, 3), -0.040, 0, 0.002, C('ckBlack'), { round: 2 });
        S.gloss.bezel(U, circL(-0.053, -0.001, 0.0210, 6), circL(-0.053, -0.001, 0.0172, 6), -0.001, 0.0050, 0.0012, 0, C('ckBezel')); S.gloss.lathe(U, -0.053, -0.001, [[0.0170, 0.0], [0.0170, 0.0030], [0.0140, 0.0034], [0.0138, 0.0018], [0.0108, 0.0018], [0.0106, 0.0034], [0.0076, 0.0034], [0.0074, 0.0018], [0.0046, 0.0018], [0.0044, 0.0038]], C('ckKnob'), { seg: 40 });
        S.metal.bezel(U, rectL(lu - 0.0118, lv - 0.0118, lu + 0.0118, lv + 0.0118, 0.0014, 3), rectL(lu - 0.0092, lv - 0.0092, lu + 0.0092, lv + 0.0092, 0.0008, 3), -0.001, 0.0040, 0.0008, 0, C('ckBezel')); S.gloss.prism(U, rectL(lu - 0.0090, lv - 0.0090, lu + 0.0090, lv + 0.0090, 0.0010, 3), -0.001, 0.0074, 0.0006, C('ckBlack'));
        S.metal.bezel(U, circL(tu, tv, 0.0125, 6), circL(tu, tv, 0.0078, 6), -0.001, 0.0050, 0.0012, 0, C('ckTrim')); S.gloss.lathe(U, tu, tv, [[0.0074, 0.0], [0.0074, 0.0125], [0.0062, 0.0138]], C('ckBlack'), { seg: 28 });
        for (const [f, u, v] of [[LSAP, 0.048, -0.0245], [LSTP, tu, 0.0185]]) S.tex.prism({ at: (x, y, z) => U.at(u + x, v + y, z) }, rectL(f.u0, f.v0, f.u1, f.v1, 0.0008, 2), -0.0005, 0.0008, 0.0002, f.uv(f.u0 + 0.0006, 0), { top: f.uv });
        S.metal.lathe(U, -0.008, -0.010, [[0.0060, 0.0], [0.0060, 0.0080], [0.0036, 0.0100], [0.0036, 0.0170]], C('ckBrass'), { seg: 16 });
        for (const [u, v] of [[-0.097, -0.012], [0.097, -0.012], [-0.097, 0.019], [0.097, 0.019]]) S.metal.lathe(U, u, v, [[0.0032, -0.0005], [0.0026, 0.0012]], C('ckSteel'), { seg: 10 });
      }
      S.tex.prism(CARD.F, rectL(CARD.u0, CARD.v0, CARD.u1, CARD.v1, 0.0012, 2), -0.0020, 0.0008, 0.0003, CARD.uv(-0.0465, 0), { top: CARD.uv, bottom: true });
    }
    // standby compass on the centre post, a square black case under the correction card
    const c = [5.440, 0, 0.752], F = faceFrame(c, -6); S.gloss.prism(F, rectL(-0.0345, -0.0320, 0.0345, 0.0320, 0.006, 4), -0.055, 0.012, 0.004, C('ckBlack'), { round: 3, bottom: true });
    S.gloss.bezel(F, circL(0, 0, 0.029, 7), circL(0, 0, 0.024, 7), 0.010, 0.017, 0.0015, -0.0125, C('ckFrame')); screenNode('SCREEN_AUX_CMP', AUX, [{ face: { F }, u: 0, v: 0, size: [0.040, 0.016], lift: 0.0128, uv: auxUv('CMP') }]);
    if (lod === 0) for (const u of [-0.0285, 0.0285]) for (const v of [-0.026, 0.026]) S.metal.lathe(F, u, v, [[0.0028, 0.0115], [0.0022, 0.0132]], C('ckSteel'), { seg: 10 });
    put('CK_WINDOWS', S);
  }

  if (lod === 0) for (const p of PANES.filter((q) => /SIDE/.test(q.n))) {   // pilots' side windows: frame, guide rod and handle travel with the pane of the outside model
    const t = p.n.at(-1), s = t === 'L' ? 1 : -1, r = paneLoop(p), { n, N: K } = r, nm = `SIDE_WIN_${t}`, pv = addSolid(g, nm, null, null, [0, 0, 0]), Q = set(), Ag = (q) => [q[2], -q[0], q[1]], at = (i, b, h) => { const tn = norm(sub(r[(i + 1) % K], r[(i + K - 1) % K])), o = norm(cross(tn, n)); return add(r[i], add(o.map((x) => x * b), n.map((x) => x * h))); };
    const prof = [[-0.013, 0.002], [-0.013, 0.012], [-0.017, 0.017], [-0.032, 0.017], [-0.037, 0.012], [-0.037, 0.002]].reverse(), rows = prof.map(([b, h]) => r.map((_, i) => at(i, b, h)));
    for (let i = 0; i < rows.length - 1; i++) Q.paint.grid([rows[i], rows[i + 1]], C('ckFrame'));
    const near = (z, up) => { let k = 0, e = 9; for (let i = 0; i < K; i++) { const hi = r[i][1] > 0.5; if (hi === up && Math.abs(r[i][2] - z) < e) { e = Math.abs(r[i][2] - z); k = i; } } return k; }, along = (z, up, b, h) => at(near(z, up), b, h);
    Q.metal.tube([Ag(along(4.86, false, -0.025, 0.030)), Ag(along(4.80, true, -0.025, 0.030))], 0.0065, C('ckSteel'), 14, { caps: true });   // rod from the track to the top of the frame, a clamp at each end
    for (const [z, up] of [[4.86, false], [4.80, true]]) Q.gloss.tube([Ag(along(z - 0.026, up, -0.025, 0.021)), Ag(along(z + 0.026, up, -0.025, 0.021))], 0.0125, C('ckBlack'), 14, { caps: true });
    // handle at the front lower corner: a pale pivot with its bolt in a dark recess of the sill, an arm going aft and a grey grip that stands up from it, yellow lock button on top
    const o = Ag(along(5.075, false, -0.025, 0)), pt = (f, i, u) => [o[0] + f, o[1] + s * i, o[2] + u], shift = (a, b, k) => a.map((v, m) => v + (b[m] - v) * k);
    Q.gloss.tube([pt(-0.034, 0.018, 0), pt(0.034, 0.018, 0)], 0.0150, C('ckBlack'), 16, { caps: true });
    Q.gloss.tube([pt(0, 0.034, -0.024), pt(0, 0.034, 0.016)], 0.0115, C('ckIvory'), 20, { caps: true }); Q.metal.tube([pt(0, 0.034, 0.015), pt(0, 0.034, 0.024)], 0.0060, C('ckSteel'), 6, { caps: true });
    Q.gloss.tube([pt(0, 0.034, -0.006), pt(-0.050, 0.044, -0.012), pt(-0.118, 0.064, -0.040)], 0.0090, C('ckIvory'), 16, { caps: true });
    const H = [pt(-0.112, 0.063, -0.052), pt(-0.128, 0.067, 0.010), pt(-0.152, 0.068, 0.088)];
    Q.paint.tube(H, 0.0165, C('ckConsole'), 20, { caps: true }); Q.paint.tube([shift(H[2], H[1], 0.10), shift(H[2], H[1], -0.03)], 0.0178, C('ckConsole'), 20, { caps: true }); Q.gloss.tube([H[2], shift(H[2], H[1], -0.20)], 0.0100, C('ckYellow'), 16, { caps: true });
    for (const k in Q) if (Q[k].I.length) addSolid(g, `${nm}_MESH_${k.toUpperCase()}`, Q[k], M[k], [0, 0, 0], pv, [0, 0, 0]);   // _MESH_: the bake joins the parts under the name before the suffix, which must not be the pivot's
    const X = new Solid(); X.tube([H[0], H[1], shift(H[2], H[1], -0.20)], 0.028, C('ckBlack'), 8, { caps: true }); addSolid(g, `${nm}_HIT`, X, MClick.hit, [0, 0, 0], pv, [0, 0, 0]);
    g.animate(nm, pv, 'translation', SLIDE.frames, SLIDE.at(s));
    {   // WINDOW NOT CLOSED on the front edge of the opening: hidden while the window is shut
      const top = Math.max(...r.map((q) => q[1])), low = Math.min(...r.map((q) => q[1])), edge = (k) => { const y = lerp(top, low, k); let b = null; for (let i = 0; i < K; i++) { const p = at(i, -0.0160, 0.0105), q = at((i + 1) % K, -0.0160, 0.0105); if ((p[1] - y) * (q[1] - y) <= 0) { const m = p.map((v, c) => lerp(v, q[c], (y - p[1]) / (q[1] - p[1] || 1))); if (!b || m[2] > b[2]) b = m; } } return Ag(b); };
      const fit = [...Array(40)].map((_, q) => { const k0 = 0.05 + q * 0.0125, P = [0, 1, 2, 3, 4, 5, 6].map((m) => edge(k0 + m * 0.0667)), e = norm(sub(P[6], P[0])); return [Math.max(...P.map((p) => { const g = sub(p, P[0]); return Math.hypot(...sub(g, e.map((c) => c * dot(g, e)))); })), P]; }).sort((a, b) => a[0] - b[0])[0];   // the straightest stretch of the edge
      const A0 = fit[1][0], A1 = fit[1][6], L = Math.hypot(...sub(A1, A0)), d = norm(sub(A1, A0)), nA = Ag(n), w = norm(sub(nA, d.map((v) => v * dot(nA, d)))), v = cross(d, w), mid = A0.map((q, c) => (q + A1[c]) / 2), S = set(), f = WNCP;
      if (L < 2 * f.u1 || fit[0] > 0.005) throw new Error(`side window ${t}: ${L} m of front edge, off straight by ${fit[0]}: no room for its plate`);
      const F = { at: (a, b, c) => mid.map((q, m) => q + d[m] * a + v[m] * b + w[m] * c) }; S.tex.prism(F, rectL(f.u0, f.v0, f.u1, f.v1, 0.001, 2), -0.004, 0.0012, 0.0003, f.uv(f.u0 + 0.001, f.v0 + 0.001), { top: f.uv });
      // it slips out from under the trim as the window leaves its frame, and back when it shuts: the frame alone does not cover it from every seat
      const c = Ag(r.reduce((q, p) => q.map((x, m) => x + p[m] / K), [0, 0, 0])), out = v.map((x) => x * Math.sign(dot(v, sub(mid, c))) * 0.034), G = [-out[1], out[2], out[0]], sp = addSolid(g, `WIN_SIGN_${t}`, null, null, [0, 0, 0]);
      for (const k in S) if (S[k].I.length) addSolid(g, `WIN_SIGN_${t}_MESH_${k.toUpperCase()}`, S[k], M[k], [0, 0, 0], sp, [0, 0, 0]); g.animate(`WIN_SIGN_${t}`, sp, 'translation', [0, 20, 100], [G, ...[0, 1].map(() => G.map((x) => x * -0.27))]);
    }
  }

  // inner lining (hides the raw exterior mesh), aft bulkhead
  {
    const S = set(), R = build.R ||= skinRadii(), step = lod ? 2 : 1, loops = build.loops ||= PANES.map((p) => paneLoop(p).map((q) => [Math.atan2(-q[0], q[1] - AXZ), q[2]]));
    const inside = (t, x) => loops.some((l) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i][1] > x) !== (l[j][1] > x) && t < ((l[j][0] - l[i][0]) * (x - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; return c; });
    const pos = (i, k) => D.toG([XS[i], R[i][k] * Math.sin(thetaOf(k)), AXZ + R[i][k] * Math.cos(thetaOf(k))]);
    const is = [], ks = []; for (let i = 0; i < SX; i += step) is.push(i); if (is.at(-1) !== SX - 1) is.push(SX - 1); for (let k = 0; k < ST; k += step) ks.push(k); if (ks.at(-1) !== ST - 1) ks.push(ST - 1);
    const N = (i, k) => norm(cross(sub(pos(i, Math.min(ST - 1, k + 1)), pos(i, Math.max(0, k - 1))), sub(pos(Math.min(SX - 1, i + 1), k), pos(Math.max(0, i - 1), k))));
    const flip = dot(N(8, ST >> 1), [0, -1, 0]) < 0 ? -1 : 1;
    for (const [from, to, col] of [[-999, -76, 'ckWall'], [-76, 76, 'ckLining'], [76, 999, 'ckWall']]) {
      const base = new Map(), id = (i, k) => { const q = i * ST + k; if (!base.has(q)) { base.set(q, S.paint.count); S.paint.P.push(...pos(i, k)); S.paint.N.push(...N(i, k).map((v) => v * flip)); S.paint.UV.push(...C(col)); } return base.get(q); };
      for (let a = 0; a < is.length - 1; a++) for (let b = 0; b < ks.length - 1; b++) {
        const q = [[is[a], ks[b]], [is[a], ks[b + 1]], [is[a + 1], ks[b + 1]], [is[a + 1], ks[b]]], mid = ((thetaOf(ks[b]) + thetaOf(ks[b + 1])) / 2) * (180 / Math.PI);
        if (mid < from || mid >= to || q.some(([i, k]) => inside(thetaOf(k), XS[i]))) continue;
        if (q.every(([i, k]) => { const p = pos(i, k); return p[1] < FL - 0.03 || (p[2] > 5.985 && p[1] < 0.22); })) continue;   // under the floor, ahead of the firewall
        const v = q.map(([i, k]) => id(i, k)); S.paint.I.push(...(flip > 0 ? [v[0], v[1], v[2], v[0], v[2], v[3]] : [v[0], v[2], v[1], v[0], v[3], v[2]]));
      }
    }
    {   // front wall of the footwells carried out to this lining, vertex on vertex: any gap shows the green bay of the nose behind it
      const i = is.filter((q) => XS[q] < 5.96).at(-1), low = ks.map((k) => pos(i, k)).filter((p) => p[1] < 0.27 && p[1] > FL - 0.12);
      for (const s of [-1, 1]) { const row = low.filter((p) => p[0] * s > 0).sort((a, b) => a[1] - b[1]).map((p) => [p, [Math.sign(p[0]) * Math.max(0.02, Math.abs(p[0]) - 0.40), p[1], p[2]]]);
        const g0 = row.map(([p, q]) => (s > 0 ? [p, q] : [q, p])); S.paint.grid(g0, C('ckGlare'), false); }
    }
    const ring = ks.map((k) => pos(0, k)).map((p) => [p[0], p[1], XB + 0.0015]); {   // the bulkhead round the doorway: the ring cut into a side piece on either hand and one over the door
      const full = dot(cross(sub(ring[20], ring[0]), sub(ring[60], ring[20])), [0, 0, 1]) > 0 ? ring : ring.reverse(), cut = (L, f) => L.flatMap((p, k) => { const q = L[(k + 1) % L.length], a = f(p), b = f(q), m = a * b < 0 ? [p.map((v, j) => lerp(v, q[j], a / (a - b)))] : []; return a >= 0 ? [p, ...m] : m; }), h = CKDOOR.half;
      for (const q of [cut(full, (p) => p[0] - h), cut(full, (p) => -p[0] - h), cut(cut(cut(full, (p) => h - p[0]), (p) => p[0] + h), (p) => p[1] - CKDOOR.top)]) S.paint.cap(q, C('ckWall')); }
    if (lod === 0) for (const s of [-1, 1]) {
      const spot = (deg, x) => { const i = Math.round(((x - XS[0]) / (XS[SX - 1] - XS[0])) * (SX - 1)), k = Math.round(((deg + 140) / 280) * (ST - 1)), A = (q) => [q[2], -q[0], q[1]], p = A(pos(i, k)), w = norm(A(N(i, k)).map((v) => v * flip)), u = norm(cross([1, 0, 0], w)), v = cross(w, u); const F = { at: (a, b, c) => p.map((q, j) => q + u[j] * a + v[j] * b + w[j] * c) };
        try { new Solid().prism(F, rectL(-1e-3, -1e-3, 1e-3, 1e-3, 1e-4, 1), 0, 1e-3, 1e-4, C('ckBlack')); return F; } catch { return { at: (a, b, c) => F.at(-a, b, c) }; } };
      // as on the real sides: black spot at the front corner of the overhead, two speakers, air outlet, dome light, escape rope hatch
      const fit = (y, x) => { const i = Math.round(((x - XS[0]) / (XS[SX - 1] - XS[0])) * (SX - 1)); let b = 0, e = 9; for (let k = 0; k < ST; k++) { const q = Math.abs(R[i][k] * Math.sin(thetaOf(k)) - s * y); if (Math.cos(thetaOf(k)) > 0 && q < e) { e = q; b = k; } } return spot((thetaOf(b) * 180) / Math.PI, x); };
      for (const [y, x] of [[0.448, 4.948], [0.637, 4.784]]) { const F = fit(y, x), r = 0.050, L = circL(0, 0, r, 11)(0.0); S.tex.prism(F, circL(0, 0, r, 11), -0.004, 0.0042, 0.0004, [SPK.x / AT, SPK.y / AT], { top: (u, v) => [(SPK.x + (u / r) * (SPK.r - 4)) / AT, (SPK.y + (v / r) * (SPK.r - 4)) / AT] }); void L; S.paint.bezel(F, circL(0, 0, r + 0.004, 11), circL(0, 0, r - 0.0005, 11), -0.006, 0.0052, 0.0012, -0.001, C('ckLining')); }
      { const F = fit(0.443, 4.780); S.gloss.lathe(F, 0, 0, [[0.029, -0.006], [0.029, 0.004], [0.026, 0.008]], C('ckBlack'), { seg: 36 }); S.gloss.lathe(F, 0, 0, [[0.022, 0.006], [0.021, 0.020], [0.017, 0.027]], C('ckBlack'), { seg: 36, flutes: 0.08 }); S.metal.lathe(F, 0, 0, [[0.0085, 0.0265], [0.0070, 0.0285]], C('ckFrame'), { seg: 20 }); }
      {   // white rocker of the map light, in a black frame by the edge of the overhead
        const F = fit(0.394, 5.008); S.gloss.prism(F, rectL(-0.0135, -0.0175, 0.0135, 0.0175, 0.002, 3), -0.006, 0.0045, 0.0010, C('ckBlack')); S.gloss.prism({ at: (u, v, w) => F.at(u, v, w + v * 0.22) }, rectL(-0.0095, -0.0125, 0.0095, 0.0125, 0.001, 2), 0.003, 0.0085, 0.0012, C('ckIvory'), { round: 2 });
      }
      {   // spot light: a cone on a square foot
        const F = fit(0.388, 5.062); S.gloss.prism(F, rectL(-0.026, -0.024, 0.026, 0.024, 0.005, 4), -0.006, 0.006, 0.002, C('ckBlack'), { round: 3 });
        const o = F.at(0, 0, 0.012), w = norm(sub(F.at(0, -0.35, 1), F.at(0, 0, 0))), a = norm(cross([0, 1, 0], w)), b = cross(a, w), K = { at: (u, v, q) => o.map((c, n) => c + a[n] * u + b[n] * v + w[n] * q) };
        S.gloss.lathe(K, 0, 0, [[0.015, -0.010], [0.017, 0.010], [0.021, 0.034], [0.021, 0.038]], C('ckBlack'), { seg: 32, cap: false }); S.metal.lathe(K, 0, 0, [[0.0208, 0.038], [0.0180, 0.0385], [0.012, 0.022]], C('ckFrame'), { seg: 32 });
      }
      {   // dome light by the edge of the breaker board, at its row E: the lens hangs level, so its aft side stands out of the rising ceiling, on a moulded pod that runs out in a point towards the door
        // centre and slope of the lens: triangulated between -04 and -09
        const F = fit(0.443, 4.450), nl = norm([0.190, -s * 0.430, -1]), ul = norm(cross([1, 0, 0], nl)).map((q) => -q), vl = cross(ul, nl), K = { at: (u, v, w) => [4.458, s * 0.451, 1.028].map((q, j) => q + 0.92 * (ul[j] * u + vl[j] * v + nl[j] * w)) }, fwd = vl[0] > 0 ? 1 : -1, n = 56, RIM = 0.087, inb = Math.sign(ul[1]) === s ? -1 : 1; void F;
        const rows = Array.from({ length: 11 }, (_, j) => { const t = 1 - j / 10, bulge = Math.pow(t, 1.7); return Array.from({ length: n }, (_, i) => { const q = (2 * Math.PI * i) / n, c = Math.cos(q), aft = Math.max(0, -c), top = K.at(RIM * Math.sin(q), fwd * RIM * c, 0.001), foot = snug(((p) => [p[0], s * Math.max(s * p[1], Math.min(0.372, boardEdge(p[0]) + 0.006)), p[2]])(K.at((RIM + 0.010) * Math.sin(q) * (1 - 0.50 * aft) + inb * 0.165 * Math.pow(aft, 1.8), fwd * ((RIM + 0.010) * c - 0.150 * Math.pow(aft, 2)), 0)), -0.004), up = snug(top, 0); return D.toG([0, 1, 2].map((k) => { const flat = lerp(top[k], foot[k], t), lid = top[k] - up[k]; return flat + lid * (t - bulge) * 1.2; })); }); });
        const turn = dot(cross(sub(rows[10][14], rows[10][0]), sub(rows[10][28], rows[10][14])), sub(D.toG(K.at(0, 0, 1)), D.toG(K.at(0, 0, 0)))); S.paint.grid(turn > 0 ? rows : rows.map((q) => [...q].reverse()), C('ckLining'));
        S.paint.lathe(K, 0, 0, [[RIM + 0.0005, 0.0005], [RIM - 0.003, 0.004], [RIM - 0.008, 0.0045], [RIM - 0.011, 0.001], [RIM - 0.0115, -0.010]], C('ckLining'), { seg: 56, cap: false, smooth: true }); S.gloss.lathe(K, 0, 0, [[RIM - 0.0110, -0.009], [0.0600, -0.009]], C('ckBlack'), { seg: 56, cap: false });
        S.gloss.lathe(K, 0, 0, [[0.0750, -0.009], [0.0750, 0.002], [0.0735, 0.0035], [0.0650, 0.0035], [0.0630, 0.0020], [0.0560, 0.0060], [0.0400, 0.0100], [0.0200, 0.0120], [0.0050, 0.0125]], C('doorCream'), { seg: 56, smooth: true }); S.gloss.lathe(K, 0, 0, [[0.0648, 0.0037], [0.0632, 0.0026]], C('ckBeige'), { seg: 56, cap: false }); for (const q of [0.4, 2.5, 4.6]) S.metal.lathe(K, 0.0690 * Math.sin(q), 0.0690 * Math.cos(q), [[0.0022, 0.003], [0.0018, 0.0044]], C('ckSteel'), { seg: 10 });
        // reading light of its own, behind the dome: a 3 cm box, round at the back, that hangs from a short arm with its blue lens looking down and a little forward (six corners triangulated between -04 and -09)
        const HS = 1, fl = norm([0.39, -0.18 * s, -0.90]), dl = norm([0.08, 0.98 * s, -0.16].map((q, j, a) => q - fl[j] * dot(a, fl))), wl = cross(dl, fl).map((q) => q * HS), c0 = [4.357, 0.3825 * s, 1.0075].map((q, j) => q - fl[j] * 0.0362 * 0.54 - dl[j] * 0.029 * 0.73), H = { at: (u, v, w) => c0.map((q, j) => q + wl[j] * u * 0.73 + fl[j] * v * 0.54 + dl[j] * w * 0.73) };
        { const o = H.at(0, -0.006, 0.046), e = snug([4.338, 0.450 * s, 1.05], -0.004); S.metal.tube([o, o.map((q, j) => lerp(q, e[j], 0.5) + (j === 2 ? -0.004 : 0)), e], 0.0052, C('ckFrame'), 14, { caps: true }); }
        const arch = [[-0.0225, 0.026], ...Array.from({ length: 25 }, (_, i) => { const a = Math.PI * (1 - i / 24), e = (q) => Math.sign(q) * Math.pow(Math.abs(q), 0.72); return [0.0225 * e(Math.cos(a)), -0.008 - 0.026 * e(Math.sin(a))]; }), [0.0225, 0.026]].reverse(), skin = (u, v) => RLB.uv(u * 0.71, (v + 0.004) * 0.52), flat = RLB.uv(0.002, -0.004);
        S.tex.prism(H, () => arch, 0.008, 0.050, 0.0015, flat, { bottom: true, top: skin });
        { const V = (u, v, w) => D.toG(H.at(u, v, w)), mid = V(0, 0, 0.029), quad = (M, L, uv, ref, away) => { const g = L.map((q) => V(...q)), c = g.reduce((a, b) => a.map((q, k) => q + b[k] / 4), [0, 0, 0]), n = cross(sub(g[1], g[0]), sub(g[2], g[1])), ok = dot(n, sub(c, ref)) * away > 0; M.grid(ok ? [[g[0], g[1]], [g[3], g[2]]].reverse() : [[g[0], g[1]], [g[3], g[2]]], typeof uv === 'function' ? (i, k) => { const q = [[0, 1], [3, 2]][ok ? 1 - i : i][k]; return uv(L[q]); } : uv, false); };
          // the face seen from the cabin, mottled and worn bright along its front edge
{ const L = arch.map(([u, v]) => V(u, v, 0.0076)), ok = dot(cross(sub(L[4], L[0]), sub(L[12], L[4])), sub(V(0, 0, 0), mid)) > 0, A = ok ? arch : [...arch].reverse(); S.tex.cap(ok ? L : [...L].reverse(), (k) => skin(...A[k])); }
          // hood round the lens, 5 mm deep
          const [a, b, w0, w1, f0, f1, t] = [-0.0225, 0.0225, 0.008, 0.050, 0.026, 0.036, 0.0032], inL = [[a + t, w0 + t], [b - t, w0 + t], [b - t, w1 - t], [a + t, w1 - t]], outL = [[a, w0], [b, w0], [b, w1], [a, w1]], lens = V(0, 0.031, 0.029);
          for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; quad(S.tex, [[outL[i][0], f0, outL[i][1]], [outL[n][0], f0, outL[n][1]], [outL[n][0], f1, outL[n][1]], [outL[i][0], f1, outL[i][1]]], flat, lens, 1); quad(S.paint, [[inL[i][0], f0, inL[i][1]], [inL[n][0], f0, inL[n][1]], [inL[n][0], f1, inL[n][1]], [inL[i][0], f1, inL[i][1]]], C('ckBlack'), lens, -1); quad(S.paint, [[outL[i][0], f1, outL[i][1]], [outL[n][0], f1, outL[n][1]], [inL[n][0], f1, inL[n][1]], [inL[i][0], f1, inL[i][1]]], C('ckBezel'), mid, 1); }
          quad(S.tex, [[a + t, 0.0268, w0 + t], [b - t, 0.0268, w0 + t], [b - t, 0.0268, w1 - t], [a + t, 0.0268, w1 - t]], ([u, , w]) => RLL.uv((u / (b - t)) * 0.0148, ((0.029 - w) / 0.0178) * 0.0128), mid, 1);
          // paint gone on the edges
          for (const [p, q, r] of [[[a, 0.0358, w0], [-0.013, 0.0358, w0], 0.00035], [[-0.010, 0.0358, w0], [-0.004, 0.0358, w0], 0.0005], [[0.017, 0.0358, w0], [b, 0.0358, w0], 0.0005], [[a, 0.034, w0], [a, 0.024, w0], 0.0004], [[a, 0.019, w0], [a, 0.012, w0], 0.0003], [[b, 0.0355, w0], [b, 0.031, w0], 0.0005]]) S.metal.tube([H.at(...p), H.at(...q)], r, C('ckTrim'), 6, { caps: true });
          S.metal.lathe({ at: (u, v, w) => H.at(u, 0.004 + v, 0.050 + w) }, 0, 0, [[0.007, -0.002], [0.007, 0.004], [0.005, 0.006]], C('ckFrame'), { seg: 16 }); }
      }
      {   // escape rope: rounded hatch by the side window, red tab, stencil behind it
        const slant = (y, x) => { const G = fit(y, x), o = G.at(0, 0, 0), w = norm(sub(G.at(0, 0, 1), o)), t = (27 * Math.PI) / 180, e = [-s * Math.cos(t), Math.sin(t), 0], k = dot(e, w), u = norm(e.map((q, j) => q - k * w[j])); let v = cross(w, u); if (v[1] * s > 0) v = v.map((q) => -q); return { at: (a, b, c) => o.map((q, j) => q + u[j] * a + v[j] * b + w[j] * c) }; };
        const F = slant(0.708, 4.594);
        // 13.5 cm wide, two round corners on top; its sides run down under the trim of the window, no joint below. Halfway down the front side the red pull tab, and a small latch plate under it
        const FR = -s * 0.095, dir = s, AFT = FR + dir * 0.135, R0 = 0.018, arc = (cu, a0, a1) => Array.from({ length: 7 }, (_, m) => { const a = lerp(a0, a1, m / 6); return [cu + R0 * Math.cos(a), 0.060 - R0 + R0 * Math.sin(a)]; }), lo = Math.min(FR, AFT), hi = Math.max(FR, AFT), BOT = -0.212;
        const path = [[lo, BOT], ...arc(lo + R0, Math.PI, Math.PI / 2), ...arc(hi - R0, Math.PI / 2, 0), [hi, BOT]], line = path.flatMap(([u, v], q) => { const N = path[q + 1]; if (!N) return [[u, v]]; const n = Math.max(1, Math.round(Math.hypot(N[0] - u, N[1] - v) / 0.010)); return Array.from({ length: n }, (_, m) => [lerp(u, N[0], m / n), lerp(v, N[1], m / n)]); }).map(([u, v]) => snug(F.at(u, v, 0), 0.0005));
        S.gloss.tube(line, 0.0013, C('ckBlack'), 8);
        const span = (a, b) => { const p = FR - dir * a, q = FR - dir * b; return [Math.min(p, q), Math.max(p, q)]; }, lay = (vm) => { const o = snug(F.at(FR - dir * 0.012, vm, 0), 0), o1 = snug(F.at(FR - dir * 0.012, vm + 0.02, 0), 0), v = norm(sub(o1, o)), u0 = sub(F.at(1, 0, 0), F.at(0, 0, 0)), k = dot(u0, v), u = norm(u0.map((q, j) => q - k * v[j])), w0 = cross(u, v), w = dot(w0, sub(F.at(0, 0, 1), F.at(0, 0, 0))) > 0 ? w0 : w0.map((q) => -q); return { at: (a, b, c) => o.map((q, j) => q + u[j] * (a - (FR - dir * 0.012)) + v[j] * (b - vm) + w[j] * c) }; };
        { const [a, b] = span(0.0005, 0.0275), K = lay(-0.053); S.gloss.prism(K, rectL(a, -0.078, b, -0.028, 0.0015, 2), -0.004, 0.0062, 0.0012, C('ckRed'), { round: 2 }); const [c, d] = span(0.0262, 0.0290); S.gloss.prism(K, rectL(c, -0.078, d, -0.028, 0.0005, 1), -0.004, 0.0074, 0.0006, C('ckRed')); }
        { const [a, b] = span(0.0030, 0.0200), K = lay(-0.094); S.metal.prism(K, rectL(a, -0.105, b, -0.084, 0.0015, 2), -0.003, 0.0022, 0.0006, C('ckSteel')); S.metal.lathe(K, (a + b) / 2, -0.0915, [[0.0036, 0.002], [0.0034, 0.0040], [0.0020, 0.0048]], C('ckTrim'), { seg: 16 }); }
        const T = slant(0.591, 4.568), nu = 16, nv = 8;   // capitals 28 mm high, ESCAPE 15 cm long on the real one; painted on, so it follows the curve
        const st = (i, n) => (i === 0 ? 0 : i === n ? 1 : lerp(0.02, 0.98, (i - 1) / (n - 2))), at = (i, k) => [lerp(ROPE.u0 + 0.002, ROPE.u1 - 0.002, st(k, nu)), lerp(ROPE.v0 + 0.002, ROPE.v1 - 0.002, st(i, nv))], rows = Array.from({ length: nv + 1 }, (_, i) => Array.from({ length: nu + 1 }, (_, k) => { const [a, b] = at(i, k); return D.toG(snug(T.at(a * 1.27, b * 1.5, 0), i % nv && k % nu ? 0.0007 : -0.0020)); }));
        const up = dot(cross(sub(rows[0][nu], rows[0][0]), sub(rows[nv][0], rows[0][0])), sub(D.toG(T.at(0, 0, 1)), D.toG(T.at(0, 0, 0)))) > 0; S.tex.grid(up ? rows : [...rows].reverse(), (i, k) => ROPE.uv(...at(up ? i : nv - i, k)), false);
      }
    }
    if (lod === 0) for (const p of PANES) {   // bright rail of the sun visors along the top of the windows, on small brackets
      const l = paneLoop(p), n = l.n, zt = Math.max(...l.map((q) => q[1])), sd = /SIDE/.test(p.n), top = [...l].filter((q) => q[1] > zt - 0.045).sort((a, b) => (sd ? a[2] - b[2] : Math.abs(a[0]) - Math.abs(b[0]))).filter((_, i) => i % 3 === 0), at = (q, h) => { const g = [q[0] + n[0] * h, q[1] + n[1] * h + 0.022, q[2] + n[2] * h]; return [g[2], -g[0], g[1]]; };
      if (top.length < 6) continue; const run = top.slice(1, -1); S.metal.tube(run.map((q) => at(q, 0.058)), 0.0032, C('ckSteel'), 12);
      for (const q of [run[0], run[run.length >> 1], run.at(-1)]) S.metal.tube([at(q, 0.012), at(q, 0.058)], 0.0042, C('ckSteel'), 10);
    }
    // padded seam between the dark side wall and the ceiling lining, aft of the windows
    if (lod === 0) for (const s of [-1, 1]) S.gloss.tube(Array.from({ length: 8 }, (_, i) => snug([4.247, s * lerp(0.285, 0.372, i / 7), 1.12], -0.003)), 0.0042, C('ckBlack'), 10, { caps: true });   // rubber seal along the door post [angulo-07]
    if (lod === 0) for (const s of [-1, 1]) S.gloss.tube([[4.247, 0.372], [4.262, 0.3636], [4.277, 0.3552], [4.290, 0.3475], [4.306, 0.3465], [4.322, 0.3455], [4.3235, 0.362], [4.3235, 0.385], [4.3235, 0.410]].map(([x, y]) => snug([x, s * y, 1.122 + 0.45 * (0.277 - y) + (4.32 - x) * 0.21], 0.0004)), 0.0013, C('ckFrame'), 6);   // joint between the locker's top and the lining
    put('CK_LINING', S);
  }

  // overhead and circuit breakers, in a chamfered housing
  {
    const S = set(), housing = (f, ext) => S.paint.bezel(f.F, rectL(f.u0 - 0.018, f.v0 - ext[0], f.u1 + 0.018, f.v1 + ext[1], 0.010, 5), rectL(f.u0 - 0.0012, f.v0 - 0.0012, f.u1 + 0.0012, f.v1 + 0.0012, 0.003, 5), -0.014, 0.0040, 0.0016, 0.004, C('ckLining'), {});
    {   // one straight housing round the overhead and the breaker board, so the line runs unbroken to the bulkhead; seam strip between them
      const L = over.v1 - over.v0, B = brk.v1 - brk.v0, J = 0.006, all = { F: over.F, u0: -BREAK.half, u1: BREAK.half, v0: over.v0, v1: over.v1 + J + B }; void L; housing(all, [0.016, 0.012]);
      S.metal.prism(over.F, rectL(over.u0, over.v1 - 0.0015, over.u1, over.v1 + J + 0.0015, 0.001, 1), -0.01, 0.0060, 0.0010, C('ckBezel'));
      // bright front lip with its slots
      S.metal.prism(over.F, rectL(over.u0 - 0.004, over.v0 - 0.0155, over.u1 + 0.004, over.v0 - 0.0015, 0.002, 3), 0.006, 0.0125, 0.0015, C('ckAlu')); if (lod === 0) for (const u of [-0.27, -0.19, -0.11, 0.11, 0.19, 0.27]) S.gloss.prism(over.F, rectL(u - 0.021, over.v0 - 0.0115, u + 0.021, over.v0 - 0.0055, 0.003, 5), 0.0120, 0.0130, 0.0002, C('ckBlack'));
    }
    {   // the lining comes in over the corners where the board narrows, one column a row from F to J, and its last row ends at the cream beam of the door, with two black clips
      const B = brk.F, y0 = brk.v0 + 0.008, E = [4.95, 5.25, 5.8, 6.25, 6.85, 7.3, 8.25, 9.62].map((r) => [boardHalf(r), y0 + r * 0.05]), end = y0 + 9.62 * 0.05;
      // a bevel along the edge, on the slope of the lining, which takes over 2 cm further out: no ledge beside the board
      for (const q of [1, -1]) { const rows = [[0, -0.001], [0, 0.0022], [0.010, 0.0066], [0.024, 0.0108]].map(([d, w]) => E.map(([u, v], i) => D.toG(B.at(q * (u + (i ? d : 0)), v, i ? w : Math.min(w, 0.0005))))); S.paint.grid(q > 0 ? rows : [...rows].reverse(), C('ckLining'), false); }
      const wall = (B.at(0, 0, 0)[0] - XB) / Math.cos((12 * Math.PI) / 180) - 0.002; S.paint.prism(B, rectL(-0.385, end, 0.385, wall, 0.004, 3), -0.004, 0.020, 0.004, C('doorCream'), { round: 3 }); S.paint.prism(B, rectL(-0.385, end + 0.010, 0.385, end + 0.022, 0.003, 3), 0.018, 0.024, 0.002, C('doorCream'), { round: 2 });
      if (lod === 0) for (const u of [-0.215, 0.215]) { S.gloss.prism(B, rectL(u - 0.013, end - 0.004, u + 0.013, end + 0.034, 0.003, 3), 0.010, 0.0275, 0.0015, C('ckBlack')); S.metal.prism(B, rectL(u + 0.013, end - 0.006, u + 0.0150, end + 0.034, 0.0005, 1), 0.006, 0.030, 0.0004, C('ckSteel')); }
    }
    for (const q of [-1, 1]) S.tex.prism(over.F, rectL(q > 0 ? over.u1 - 0.001 : -BREAK.half, over.v0, q > 0 ? BREAK.half : over.u0 + 0.001, over.v1 + 0.006, 0.0005, 1), -0.010, 0.0006, 0.0004, over.uv(...GREY(over)));   // the board is 16 mm wider than the panel ahead of it
    for (const f of [over, brk]) { S.tex.plate(f.F, f.u0, f.v0, f.u1, f.v1, [], f.uv, 0.01, f.uv(...GREY(f))); hardware(f, S); }
    {   // black padded grab handle, a flat V that meets the windshield post
      const H = (u, v, w) => over.F.at(u, over.v0 + v, w); S.gloss.tube(cr([H(-0.135, -0.004, 0.026), H(-0.092, -0.006, 0.030), H(-0.052, -0.052, 0.036), H(0, -0.056, 0.037), H(0.052, -0.052, 0.036), H(0.092, -0.006, 0.030), H(0.135, -0.004, 0.026)], 8), 0.0092, C('ckBlack'), 18);
      for (const q of [-1, 1]) S.metal.tube([H(q * 0.120, -0.004, 0.002), H(q * 0.120, -0.004, 0.026)], 0.0068, C('ckSteel'), 14);
    }
    { const q = GAUGES[0], v = q.v - 0.66 * q.r; S.metal.lathe(over.F, q.u, v, [[0.0036, 0.0044], [0.0036, 0.0058], [0.0030, 0.0062]], C('ckBezel'), { seg: 24 }); S.gloss.lathe(over.F, q.u, v, [[0.0028, 0.0050], [0.0028, 0.0086], [0.0022, 0.0092]], C('ckBlack'), { seg: 20 }); }   // TEST of the battery temperature, on the face of its gauge
    put('CK_OVERHEAD', S);
    // Clickable hitboxes over the key engine/electrical/fuel overhead switches (matching overhead.mjs fractions)
    if (lod === 0) {
      const O0 = over.F.at(0, 0, 0), U = sub(over.F.at(1, 0, 0), O0), V = sub(over.F.at(0, 1, 0), O0), W = sub(over.F.at(0, 0, 1), O0);
      const turn = (q, p) => { const [x, y, z, w] = q, t = cross([x, y, z], p).map((a) => 2 * a), c = cross([x, y, z], t); return p.map((a, i) => a + w * t[i] + c[i]); };
      // axis, a point that shows the turn, and where it goes for a positive angle
      const AX = { u: [U, W, V], v: [V, W, U], w: [W, V, U], lid: [U, V.map((x) => -x), W] }, hit = (id, u, v, hu, hv) => { const H = new Solid(); H.prism(over.F, rectL(u - hu, v - hv, u + hu, v + hv, 0.002, 1), 0.004, 0.026, 0.001, C('ckBlack')); addSolid(g, id, H, MClick.hit, over.F.at(u, v, 0.012)); };
      for (const s of SWITCHES) {   // moving switches: frames 0..100 from the lowest (counter-clockwise) position to the highest
        const apu = s.id.startsWith('APU_SW_'), nm = apu ? s.id : `OV_${s.id}`, lg = s.id === 'APU_SW_MASTER' ? APU_MASTER : apu ? { n: 2 } : SWITCH_LOGIC[s.id]; if (!lg) throw new Error(`switch without logic: ${s.id}`);
        const o = over.F.at(s.u, s.v, s.w), pv = addSolid(g, nm, null, null, o), T = set(); s.make(T); put(`${nm}_MESH`, T, o, pv, o);
        const [ax, p, to] = AX[s.axis], sg = dot(turn(quatAxis(ax, 20), D.toG(p)), D.toG(to)) > 0 ? 1 : -1, N = s.deg.length - 1, fine = s.deg.flatMap((d, i) => (i && Math.abs(d - s.deg[i - 1]) > 90 ? [[(i - 0.5) / N, (d + s.deg[i - 1]) / 2], [i / N, d]] : [[i / N, d]]));
        g.animate(nm, pv, 'rotation', fine.map(([f]) => f * 100), fine.map(([, d]) => quatAxis(ax, sg * d)));
        const [hu0, hv0, ru, rv] = s.hit || [s.u, s.v, s.axis === 'w' ? 0.0120 : 0.0078, s.axis === 'w' ? 0.0120 : /^(TMODE|RECIRC)/.test(s.id) ? 0.0110 : 0.0130], side = s.axis === 'w' || s.axis === 'v';
        if (lg.n === 2) hit(`OH_${s.id}`, hu0, hv0, ru, rv);
        else for (const q of [-1, 1]) hit(`OH_${s.id}_${q < 0 ? 'D' : 'U'}`, hu0 + (side ? (q * ru) / 2 : 0), hv0 + (side ? 0 : (q * rv) / 2), side ? ru / 2 : ru, side ? rv : rv / 2);
      }
      for (const id in SWITCH_LOGIC) if (!SWITCHES.some((s) => s.id === id)) throw new Error(`logic without switch: ${id}`);
      const colW = 0.1695, U0 = (i) => -0.3445 + i * 0.1731, ohPt = (col, top, h, fx, fy) => [U0(col) + colW * fx, over.v1 - 0.002 - top - h * fy], BT = { APU_STOP: [1, 0, 0.146, 0.715, 0.355, 0.011], ICETEST: [2, 0.162, 0.076, 0.795, 0.715, 0.008], BRKT_O: [2, 0.162, 0.076, 0.085, 0.455, 0.007], BRKT_I: [2, 0.162, 0.076, 0.225, 0.455, 0.007],
        ...Object.fromEntries([['SLPS1', 0.255, 0.392, 0.010], ['SLPS2', 0.405, 0.392, 0.010], ['NPOS1', 0.573, 0.412, 0.010], ['NPOS2', 0.747, 0.412, 0.010], ['PAUX1', 0.565, 0.312, 0.007], ['PAUX2', 0.755, 0.312, 0.007]].map(([id, x, y, r]) => [id, [1, 0.148, 0.211, x, y, r]])) };
      for (const id of ['APU_STOP', ...Object.keys(PUSH)]) { if (id === 'BATTT') { hit('OH_BATTT', GAUGES[0].u, GAUGES[0].v - 0.66 * GAUGES[0].r, 0.0060, 0.0060); continue; } const b = BT[id]; hit(`OH_${id}`, ...ohPt(...b), b[5], b[5]); }
    }
  }

  // nothing may stick out through the skin
  {
    let bad = 0, worst = 0; const who = {};
    for (const n of g.doc.nodes) if (n.solid) for (let i = 0; i < n.solid.P.length; i += 3) { const o = outside(n.solid.P, i); if (o && o.d > 0.012) { bad++; worst = Math.max(worst, o.d); who[n.name] = Math.max(who[n.name] || 0, +o.d.toFixed(3)); } }
    console.log(`outside the skin by > 12 mm: ${bad} vertices, worst ${(worst * 1000).toFixed(0)} mm`, who);
    for (const n of g.doc.nodes) delete n.solid;
  }

  // the live screens
  for (const u of UNITS) {
    if (u.parts) { screenNode(`SCREEN_${u.id}`, u, u.parts.map((p) => ({ face: u.face, size: u.size, lift: 0.0042, ...p }))); continue; }
    const s = new Solid(), quad = (uu, vv, [a0, b0, a1, b1]) => {
      const c = corners({ ...u, center: u.face.F.at(uu, vv, u.twin || u.id === 'FUEL' ? 0.0002 : u.dials ? -0.0055 : -0.010) }), at = (q) => D.toG(add(q, c.n.map((v) => v * 0.004))), n = norm(D.toG(c.n)), k = s.count;
      for (const [p, uv] of [[c.bl, [a0, b1]], [c.br, [a1, b1]], [c.tr, [a1, b0]], [c.tl, [a0, b0]]]) { s.P.push(...at(p)); s.N.push(...n); s.UV.push(...uv); } s.I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    quad(u.u, u.v, [0, 0, 1, 1]);
    if (u.twin) quad(u.twin[0], u.twin[1], [0, 0, 1, 1]);   // the first officer's mode panel repeats the captain's
    addSolid(g, `SCREEN_${u.id}`, s, screenMat(u));
  }
  g.doc.extensionsUsed.push('ASOBO_tags');
  const res = g.write(join(simDir, 'model')); g.write(previewDir, (uri) => (uri.includes('COCKPIT') ? 'cockpit.png' : 'palette.png'));
  console.log(`${name}: ${res.nodes} nodes, ${res.meshes} meshes, ${res.triangles} triangles`);
}

/** Edge of a windshield pane: 180 evenly spaced, smoothed points. */
function paneLoop({ P, I }) {
  const key = (i) => [0, 1, 2].map((k) => Math.round(P[i * 3 + k] * 2e4)).join(), ids = new Map(), V = [], idx = [];
  for (let i = 0; i < P.length / 3; i++) { const k = key(i); if (!ids.has(k)) { ids.set(k, V.length); V.push([P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]); } idx.push(ids.get(k)); }
  const E = new Map(); for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const [p, q] = [idx[I[t + a]], idx[I[t + b]]]; if (p === q) continue; const k = p < q ? `${p},${q}` : `${q},${p}`; E.set(k, (E.get(k) || 0) + 1); }
  const nb = new Map(); for (const [k, n] of E) if (n === 1) { const [a, b] = k.split(',').map(Number); (nb.get(a) || nb.set(a, []).get(a)).push(b); (nb.get(b) || nb.set(b, []).get(b)).push(a); }
  const seen = new Set(); let best = [];
  for (const s of nb.keys()) { if (seen.has(s)) continue; const loop = [s]; seen.add(s); let cur = s; for (;;) { const nx = nb.get(cur).find((x) => !seen.has(x)); if (nx === undefined) break; seen.add(nx); loop.push(nx); cur = nx; } const L = loop.reduce((q, v, i) => q + Math.hypot(...sub(V[v], V[loop[(i + 1) % loop.length]])), 0); if (L > (best.L || 0)) { best = loop; best.L = L; } }
  const N = 180, pts = best.map((i) => V[i]), cum = [0]; for (let i = 0; i < pts.length; i++) cum.push(cum[i] + Math.hypot(...sub(pts[(i + 1) % pts.length], pts[i])));
  let r = Array.from({ length: N }, (_, k) => { const s = (k / N) * cum[pts.length]; let i = 0; while (cum[i + 1] < s) i++; const t = (s - cum[i]) / ((cum[i + 1] - cum[i]) || 1), a = pts[i], b = pts[(i + 1) % pts.length]; return a.map((x, q) => lerp(x, b[q], t)); });
  const G = 7, w = Array.from({ length: 2 * G + 1 }, (_, i) => Math.exp(-(((i - G) / 3.4) ** 2) / 2)), W = w.reduce((a, b) => a + b);
  r = r.map((_, i) => w.reduce((s, q, j) => add(s, r[(i + j - G + N) % N].map((x) => (x * q) / W)), [0, 0, 0]));
  const m = r.reduce((s, p) => add(s, p), [0, 0, 0]).map((x) => x / N); let n = [0, 0, 0]; r.forEach((p, i) => { n = add(n, cross(sub(p, m), sub(r[(i + 1) % N], m))); }); n = norm(n);
  if (dot(n, sub([0, 0.5, 4.8], m)) < 0) { n = n.map((x) => -x); r.reverse(); }   // n into the cabin; loop counter-clockwise seen from the cabin
  return Object.assign(r, { n, N });
}
/** Rounded trim along the edge of a windshield pane. */
function frameAround(S, pane, width, rivets = null) {
  const r = paneLoop(pane), { n, N } = r;
  const prof = [[-0.016, -0.004], [-0.016, 0.012], [-0.011, 0.019], [0.0, 0.023], [width - 0.014, 0.025], [width - 0.004, 0.020], [width + 0.004, 0.006], [width + 0.006, -0.012]];
  const rows = prof.map(([b, h]) => r.map((p, i) => { const t = norm(sub(r[(i + 1) % N], r[(i + N - 1) % N])), o = norm(cross(t, n)), nn = norm(cross(o, t)); return add(p, add(o.map((x) => x * b), nn.map((x) => x * h))); }));
  // where the skin curves away from the pane (door-post corners) the outer part of the trim follows the skin instead of crossing it
  const M = [0, 0, 0, 0.014, 0.018, 0.013, 0.005, 0.003], raw = (p) => {
    const a = Math.min(SX - 1.001, Math.max(0, ((p[2] - XS[0]) / (XS[SX - 1] - XS[0])) * (SX - 1))), b = Math.min(ST - 1.001, Math.max(0, (((Math.atan2(-p[0], p[1] - AXZ) * 180) / Math.PI + 140) / 280) * (ST - 1))), i = Math.floor(a), k = Math.floor(b), R = skinRadii.raw;
    return lerp(lerp(R[i][k], R[i][k + 1], b - k), lerp(R[i + 1][k], R[i + 1][k + 1], b - k), a - i); };
  for (let j = 3; j < rows.length; j++) {
    let need = rows[j].map((p) => Math.max(0, Math.hypot(p[0], p[1] - AXZ) - raw(p) + M[j]));
    need = need.map((_, i) => Math.max(...[-2, -1, 0, 1, 2].map((d) => need[(i + d + N) % N]))); for (let q = 0; q < 3; q++) need = need.map((v, i) => (need[(i + N - 1) % N] + v + need[(i + 1) % N]) / 3);
    rows[j] = rows[j].map((p, i) => { const h = Math.hypot(p[0], p[1] - AXZ), f = (h - need[i]) / h; return [p[0] * f, AXZ + (p[1] - AXZ) * f, p[2]]; });
  }
  for (let i = 0; i < rows.length - 1; i++) S.grid([rows[i + 1], rows[i]], uvOf('ckFrame'));
  if (rivets) { let acc = 0, last = null; for (let i = 0; i < N; i++) { const p = rows[3][i].map((v, k) => lerp(v, rows[4][i][k], 0.62)); if (last) acc += Math.hypot(...sub(p, last)); last = p; if (i && acc < 0.030) continue; acc = 0;
    const t = norm(sub(r[(i + 1) % N], r[(i + N - 1) % N])), m = norm(sub(rows[4][i], rows[3][i])), q = norm(cross(m, t)), z = dot(q, n) < 0 ? q.map((v) => -v) : q, e = cross(z, t), R = 0.0046, ring = (a, h) => Array.from({ length: 8 }, (_, k) => { const w = (k * Math.PI) / 4; return add(p, add(add(t.map((v) => v * a * Math.cos(w)), e.map((v) => v * a * Math.sin(w))), z.map((v) => v * h))); });
    rivets.grid([ring(R, -0.001), ring(R * 0.90, R * 0.40), ring(R * 0.50, R * 0.68), ring(R * 0.02, R * 0.75)], uvOf('ckPlate')); } }
  return rows[4];   // crown of the trim
}

// ---- write ---------------------------------------------------------------------------------------------------------------------------------
mkdirSync(join(simDir, 'model'), { recursive: true });
const html = join(previewDir, 'cockpit-atlas.html'), png = join(previewDir, 'cockpit.png');
writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:${COL.panel}}svg{display:block;font-family:"Arial Narrow",Arial,sans-serif}</style><svg xmlns="http://www.w3.org/2000/svg" width="${AT}" height="${AT}" viewBox="0 0 ${AT} ${AT}">${svg.join('\n')}</svg>`);
const chrome = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => p && existsSync(p));
const prof = join(previewDir, '.chrome-atlas'); rmSync(png, { force: true });
execFileSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--user-data-dir=${prof}`, `--window-size=${AT},${AT}`, `--screenshot=${png}`, `file:///${html.replace(/\\/g, '/')}`], { timeout: 90000, stdio: 'ignore' });
const shoot = (page, body, bg, out, k, extraCss = '') => { writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:${bg}}svg{display:block;font-family:"Arial Narrow",Arial,sans-serif;${extraCss}}</style><svg xmlns="http://www.w3.org/2000/svg" width="${AT}" height="${AT}" viewBox="0 0 ${AT} ${AT}">${body}</svg>`);
  // On a busy computer Chrome often takes the picture before its lower part is drawn. A magenta strip under the page tells: shoot until it is there, then cut it off.
  writeFileSync(page, readFileSync(page, 'utf8') + '<div style="height:8px;background:#f0f"></div>');
  const cut = `import sys;from PIL import Image;Image.MAX_IMAGE_PIXELS=None;f=sys.argv[1];i=Image.open(f).convert('RGB');w,h=i.size;s=8*int(sys.argv[2])
if any(i.getpixel((x,h-2))!=(255,0,255) for x in range(0,w,64)):sys.exit(3)
i.crop((0,0,w,h-s)).save(f)`;
  for (let n = 1; ; n++) {
    execFileSync(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', `--force-device-scale-factor=${k}`, `--user-data-dir=${prof}`, `--window-size=${AT},${AT + 8}`, `--screenshot=${out}`, `file:///${page.replace(/\\/g, '/')}`], { timeout: 180000, stdio: 'ignore' });
    if (spawnSync('python', ['-c', cut, out, String(k)], { stdio: ['ignore', 'ignore', 'inherit'] }).status === 0) break;
    if (n === 40) throw new Error(`${out}: Chrome never finished the picture`);
  }
};
shoot(join(previewDir, 'cockpit-height.html'), hsvg.join('\n'), 'rgb(128,128,128)', join(previewDir, 'cockpit-height.png'), 1);
shoot(join(previewDir, 'cockpit-atlas8k.html'), svg.join('\n'), COL.panel, join(previewDir, 'cockpit-8k.png'), 2);
// the legends and the lines that frame them, on black: the integral incandescent lighting of the acrylic lightplates (emissive map of the atlas, PANEL LT / PANEL knobs)
const LIT = '#ffc266', LIT_LINE = '#ffaa44', LIGHT = '#(?:e|d(?!9b12a)|f|b9|ced|c3c|9fd)[0-9a-f]+', litText = new RegExp(`^<text[^>]*fill="${LIGHT}"`, 'i'), litLine = new RegExp(`^<(?:path|line|rect|circle|polyline|polygon)\\b[^>]*stroke="${LIGHT}"`, 'i');
const unlitPlacard = />(?:PT-SLE|SPEEDS\s+KIAS|VMO 272|VFE 15|VFE 45|VLO 200|WARNING|EMERGENCY LOCATOR|TRANSMITTER FOR|AVIATION EMERGENCY|USE ONLY\.|OPERATION UNLAWFUL|AVOID NP ABOVE|DURING GROUND OPERATIONS|ATTENTION|MIN LANDING CABIN ALT|CAUTION|DO NOT SET POWER LEVER|COMPASS CORRECTION|CHARTS)[^<]*</;
const glow = [
  ...svg.flatMap((s) => (litText.test(s) && !unlitPlacard.test(s) ? [s.replace(/fill="#[0-9a-f]+"/i, `fill="${LIT}"`)] : litLine.test(s) ? [s.replace(/fill="[^"]*"/i, 'fill="none"').replace(/stroke="[^"]*"/i, `stroke="${LIT_LINE}" stroke-opacity="0.78"`)]
    : /^<rect\b[^>]*fill="#/.test(s) && !/opacity="0?\./.test(s) ? [s.replace(/fill="[^"]*"/i, 'fill="#000"').replace(/stroke="[^"]*"/i, 'stroke="none"')] : [])),
  // Silkscreened circuit-breaker panel (brk) and paper compass correction card (CARD) are not backlit acrylic lightplates
  '<rect x="560" y="2070" width="390" height="295" fill="#000"/>', '<rect x="20" y="3680" width="1050" height="380" fill="#000"/>', '<rect x="1640" y="3680" width="550" height="400" fill="#000"/>',
  '<rect x="2190" y="2630" width="1906" height="1466" fill="#000"/>',
];
shoot(join(previewDir, 'cockpit-legends.html'), glow.join('\n'), '#000', join(previewDir, 'cockpit-legends.png'), 2, 'filter:drop-shadow(0 0 1.4px rgba(255,140,32,0.55));');   // 8K like the colour map, with warm incandescent halation
const head = readFileSync(png); if (head.readUInt32BE(16) !== AT || head.readUInt32BE(20) !== AT) throw new Error(`atlas is ${head.readUInt32BE(16)} x ${head.readUInt32BE(20)}, expected ${AT}`);
rmSync(prof, { recursive: true, force: true });
writePng(join(previewDir, 'palette.png'));
writeFileSync(join(previewDir, 'faces.json'), JSON.stringify([['main', main], ['glare', glare], ['wingL', wingL], ['wingR', wingR], ['p1', p1], ['p3', p3], ['cdu', cdu], ['conL', conL], ['conR', conR], ['over', over], ['brk', brk], ['wall', wL]].map(([n, f]) => ({ n, o: D.toG(f.F.at(0, 0, 0)), u: D.toG(f.F.at(1, 0, 0)), v: D.toG(f.F.at(0, 1, 0)), u0: f.u0, u1: f.u1, v0: f.v0, v1: f.v1, X: f.X, Y: f.Y, ppm: f.ppm }))));
build('EMB120ER_INTERIOR', 0);
build('EMB120ER_INTERIOR_LOD1', 1);

