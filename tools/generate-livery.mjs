// Generates the 4096x4096 PBR BaseColor Livery Texture for Embraer EMB-120ER Brasilia — Passaredo Linhas Aéreas (PT-SLE)
// using Headless Chrome/Edge HTML5 2D Vector Canvas -> writes lossless 4096x4096 PNG (for preview) and full-mipmap DXT1 DDS + .json (for MSFS 2024).
//
// Usage:
//   node tools/generate-livery.mjs <SimObjects\...\EMB120ER dir> [preview dir]
import { FRONT } from './lib/fin.mjs';
import { createServer } from 'node:http';
import { writeFileSync, readFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { deflateSync } from 'node:zlib';

const execFileAsync = promisify(execFile);

const blank = process.argv.includes('--blank');   // no airline paint, only what every airplane has (joints, boots, doors, dirt): the base of tools/liveries and of the paintkit
const [, , simDir, previewDir] = process.argv.filter((a) => a !== '--blank');
if (!simDir) {
  console.error('Usage: node tools/generate-livery.mjs <simDir> [previewDir] [--blank]');
  process.exit(2);
}

// =====================================================================================================================================
// SHARED UV ATLAS CONSTANTS (in units of 4096 x 4096) — imported by apply-tripo-model.mjs so 3D UVs and 2D vector drawing match to 0.000 px!
// =====================================================================================================================================
// Band 1 (py: 36..1176):  PORT (LEFT) Fuselage + Fin + Rudder + Strake  (Z in [-11.85, +8.65] -> px in [80, 4016], 192 px/m; Nose LEFT)
// Band 2 (py: 1216..2356): STARBOARD (RIGHT) Fuselage + Fin + Rudder    (Z in [-11.85, +8.65] -> px in [80, 4016], 192 px/m; Nose RIGHT)
// Band 3A (py: 2410..2970, px: 70..3050): UPPER WINGS + FLAPS + AILERONS (X in [-9.95, +9.95], Z in [-2.10, +1.64], ~149.75 px/m)
// Band 3B (py: 3010..3570, px: 70..3050): LOWER WINGS + FLAPS + AILERONS (X in [-9.95, +9.95], Z in [-2.10, +1.64], ~149.75 px/m)
// Band 4A (py: 2410..2790, px: 3100..4040): UPPER HORIZONTAL TAIL + ELEVATORS (X in [-3.52, +3.52], Z in [-12.00, -9.25])
// Band 4B (py: 2830..3210, px: 3100..4040): LOWER HORIZONTAL TAIL + ELEVATORS (X in [-3.52, +3.52], Z in [-12.00, -9.25])
// Band 5L (py: 3610..4060, px: 70..2010):  OUTER/LEFT NACELLE SIDE+TOP  (Z in [-2.32, +2.45], Y in [-1.38, +0.46]; Nose LEFT)
// Band 5R (py: 3610..4060, px: 2080..4020): INNER/RIGHT NACELLE SIDE+TOP (Z in [-2.32, +2.45], Y in [-1.38, +0.46]; Nose RIGHT)

const LIVERY_HTML = String.raw`<!doctype html>
<html><head><meta charset="utf-8"><title>generating</title></head>
<body style="margin:0;background:#fff">
<canvas id="cv" width="8192" height="8192"></canvas>
<script>addEventListener('error', (e) => fetch('/error', { method: 'POST', body: e.message + ' line ' + e.lineno })); addEventListener('unhandledrejection', (e) => fetch('/error', { method: 'POST', body: String(e.reason && e.reason.stack || e.reason) }));
const W = 4096, H = 4096, BRAND = ${!blank};
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d', { willReadFrequently: true });
const K = 2; ctx.scale(K, K);   // the paint comes out at 8192: at 4096 (5 mm a pixel) the edges of the stripes showed steps; the drawing keeps its 4096 units and the other maps their size

// Relief pass (normal map): the same drawing runs a second time with RELIEF on; only strokes and fills whose style is one of these heights
// are drawn (grey 128 is the bare skin), everything else is skipped. A feature opts in with RV(height, its colour).
let RELIEF = false;
const GROOVE = 'rgb(62,62,62)', SEAM = 'rgb(96,96,96)', SINK = 'rgb(100,100,100)', RAISE = 'rgb(168,168,168)', DOME = 'rgb(214,214,214)';
const RV = (h, c) => (RELIEF ? h : c);
function enterRelief() {
  RELIEF = true; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgb(128,128,128)'; ctx.fillRect(0, 0, W, H);
  const P = CanvasRenderingContext2D.prototype, TOK = new Set([GROOVE, SEAM, SINK, RAISE, DOME]), ok = { fillStyle: false, strokeStyle: false };
  for (const k of ['fillStyle', 'strokeStyle']) {
    const d = Object.getOwnPropertyDescriptor(P, k);
    Object.defineProperty(ctx, k, { configurable: true, get() { return d.get.call(ctx); }, set(v) { ok[k] = TOK.has(v); d.set.call(ctx, ok[k] ? v : 'rgb(128,128,128)'); } });
  }
  for (const [m, k] of [['fill', 'fillStyle'], ['fillRect', 'fillStyle'], ['fillText', 'fillStyle'], ['stroke', 'strokeStyle'], ['strokeRect', 'strokeStyle'], ['strokeText', 'strokeStyle']]) { const f = P[m]; ctx[m] = function (...a) { if (ok[k]) return f.apply(ctx, a); }; }
  ctx.drawImage = () => {}; ctx.putImageData = () => {};
  const restore = P.restore; ctx.restore = function () { restore.call(ctx); ok.fillStyle = ok.strokeStyle = false; };
}

// Base aircraft gloss white across entire atlas (safe bleed background)
ctx.fillStyle = '#f3f5f7';
ctx.fillRect(0, 0, W, H);

// -----------------------------------------------------------------------------
// Coordinate helpers matching apply-tripo-model.mjs 1:1
// -----------------------------------------------------------------------------
const Z_NOSE = 8.65, Z_TAIL = -11.85; // span = 20.50 m
const Y_TOP = 4.32, Y_BOT = -1.62;    // span = 5.94 m
const PX_X0 = 80, PX_W = 3936;        // 192.0 px/m!
const SCALE_ZY = PX_W / (Z_NOSE - Z_TAIL); // 192.0 px/m

// Port band: pyTop = 36, Nose (+Z) on LEFT, Tail (-Z) on RIGHT, +Y UP
function portPx(z, yUv) {
  return [
    PX_X0 + ((Z_NOSE - z) / (Z_NOSE - Z_TAIL)) * PX_W,
    36 + ((Y_TOP - yUv) / (Y_TOP - Y_BOT)) * ((Y_TOP - Y_BOT) * SCALE_ZY),
  ];
}
// Starboard band: pyTop = 1216, Nose (+Z) on RIGHT, Tail (-Z) on LEFT, +Y UP
function stbdPx(z, yUv) {
  return [
    PX_X0 + ((z - Z_TAIL) / (Z_NOSE - Z_TAIL)) * PX_W,
    1216 + ((Y_TOP - yUv) / (Y_TOP - Y_BOT)) * ((Y_TOP - Y_BOT) * SCALE_ZY),
  ];
}

// Helper to draw a side profile (isPort = true for Left side, false for Right side)
// We draw in a local metric coordinate system where:
//   +s goes from NOSE (s = 0 at Z = +8.487) toward TAIL (s increases aft, or even better: use direct Z and Y_uv!)
// Using a transform matrix so we can write ALL geometry directly in meters (z, y) where:
//   - For Port:      px = PX_X0 + (Z_NOSE - z) * SCALE_ZY,  py = 36   + (Y_TOP - y) * SCALE_ZY
//   - For Starboard: px = PX_X0 + (z - Z_TAIL) * SCALE_ZY,  py = 1216 + (Y_TOP - y) * SCALE_ZY
// Notice! If we set a clip box for the band and define pt(z, y) -> [px, py], every polygon/bezier in (z, y) meters automatically mirrors cleanly between Port and Starboard, WHILE text/logos placed at pt(z, y) stay right-side-up and left-to-right!

function drawFuselageAndTailProfile(isPort) {
  const pyBandTop = isPort ? 20 : 1200;
  const pyBandH = 1175;
  const pt = isPort ? portPx : stbdPx;
  const m = SCALE_ZY; // pixels per meter (192.0)

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, pyBandTop, W, pyBandH);
  ctx.clip();

  // 1. Subtle cylindrical fuselage shading & realistic aircraft aluminum basecoat
  {
    const [, yCrown] = pt(0, 1.50);
    const [, yMid] = pt(0, 0.35);
    const [, yBelly] = pt(0, -1.35);
    const gBody = ctx.createLinearGradient(0, yCrown, 0, yBelly);
    gBody.addColorStop(0.00, '#f7f8fa');
    gBody.addColorStop(0.45, '#f4f6f8');
    gBody.addColorStop(0.76, '#eceff3');
    gBody.addColorStop(1.00, '#dfe4ea');
    ctx.fillStyle = gBody;
    ctx.fillRect(0, pyBandTop, W, pyBandH);
  }

  // Helper to build a closed/open path from an array of commands in (z, y) meters:
  // ['M', z, y], ['L', z, y], ['C', z1, y1, z2, y2, z, y], ['Z']
  function traceZY(cmds) {
    ctx.beginPath();
    for (const c of cmds) {
      if (c[0] === 'M') { const [x, y] = pt(c[1], c[2]); ctx.moveTo(x, y); }
      else if (c[0] === 'L') { const [x, y] = pt(c[1], c[2]); ctx.lineTo(x, y); }
      else if (c[0] === 'C') {
        const [x1, y1] = pt(c[1], c[2]);
        const [x2, y2] = pt(c[3], c[4]);
        const [x, y] = pt(c[5], c[6]);
        ctx.bezierCurveTo(x1, y1, x2, y2, x, y);
      } else if (c[0] === 'Z') {
        ctx.closePath();
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 2. PASSAREDO DARK CHARCOAL VERTICAL FIN & DORSAL FILLET (#3d4248 -> #2f3338)
  // ---------------------------------------------------------------------------
  // Look at Photos 1, 2 & 3 of PT-SLE:
  // The dark slate-charcoal field covers the entire vertical fin/rudder above the aft fuselage spine,
  // starting smoothly on the dorsal fin fillet at z = -4.35, y = 1.15 and slanting down-aft to z = -9.55, y = 0.42!
  if (BRAND) {
    const [xTop, yTop] = pt(-10.5, 4.30);
    const [xBot, yBot] = pt(-7.5, 0.40);
    const gFin = ctx.createLinearGradient(xTop, yTop, xBot, yBot);
    gFin.addColorStop(0.0, '#363b40');
    gFin.addColorStop(0.55, '#43484e');
    gFin.addColorStop(1.0, '#33383d');

    traceZY([
      ['M', -4.25, 1.55],
      ['C', -4.75, 1.24, -5.30, 1.08, -6.10, 0.96],
      ['C', -7.25, 0.80, -8.45, 0.62, -9.75, 0.44],
      ['L', -11.85, 0.44],
      ['L', -11.85, 4.35],
      ['L', -3.90, 4.35],
      ['Z'],
    ]);
    ctx.fillStyle = gFin;
    ctx.fill();

    // Subtle geometric two-tone facet inside upper charcoal fin (visible in Photos 2 & 3!)
    traceZY([
      ['M', -7.55, 1.72],
      ['L', -9.45, 3.35],
      ['L', -8.85, 3.65],
      ['L', -6.85, 1.72],
      ['Z'],
    ]);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
  }

  // ---------------------------------------------------------------------------
  // 3. SIGNATURE PASSAREDO GOLDEN / AMBER / OCHRE SWOOPING TRIPLE RIBBONS
  // ---------------------------------------------------------------------------
  // Calibrated directly to Photos 1, 2 & 3:
  // - Starts as a razor-sharp forward point at z = +0.55, y = +0.86 (right above Emergency Exit Window #5!)
  // - Sweeps aft and DOWN across Windows 7..10 to a smooth trough around z = -2.55, y = +0.02..+0.42
  // - Rises over the aft baggage door to a crest at z = -4.75, y = +0.62..+1.35 (wrapping across the dorsal crown!)
  // - Lower branch arches gracefully DOWN behind "PT-SLE" (z = -6.25) to wrap under the aft tailcone at z = -8.70..-9.65, y = -0.35..+0.48!
  // - Upper branch sweeps UP and AFT from the dorsal fin (z = -5.60..-7.95, y = +0.98) in a bold curved J-swoop to the top-aft rudder tip (z = -11.45, y = +4.12)!

  // A) Deep Ochre/Bronze Under-Ribbon (warm lower shadow ribbon)
  if (BRAND) {
    const [gx0, gy0] = pt(0.5, 0.9);
    const [gx1, gy1] = pt(-9.5, 0.2);
    const gOchre = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
    gOchre.addColorStop(0.00, '#d59316');
    gOchre.addColorStop(0.45, '#c78312');
    gOchre.addColorStop(0.80, '#dca01a');
    gOchre.addColorStop(1.00, '#c48110');

    // Fuselage S-wave lower ochre ribbon -> tailcone wrap
    traceZY([
      ['M', -0.45, 0.72],
      ['C', -1.25, 0.42, -1.95, -0.02, -2.75, -0.02],
      ['C', -3.55, -0.02, -4.10, 0.56, -4.95, 0.68],
      ['C', -5.85, 0.80, -6.95, 0.58, -8.55, -0.28],
      ['L', -9.25, -0.28],
      ['C', -7.50, 0.72, -6.20, 1.02, -5.00, 0.90],
      ['C', -4.05, 0.80, -3.50, 0.14, -2.72, 0.14],
      ['C', -1.98, 0.14, -1.25, 0.52, -0.45, 0.72],
      ['Z'],
    ]);
    ctx.fillStyle = gOchre;
    ctx.fill();
  }

  // B) Main Broad Bright Golden-Yellow Wave (upper forward tip -> mid trough -> high dorsal crest -> tailcone arch)
  if (BRAND) {
    const [gx0, gy0] = pt(0.6, 0.9);
    const [gx1, gy1] = pt(-9.6, 0.5);
    const gGold = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
    gGold.addColorStop(0.00, '#f7cc1c');
    gGold.addColorStop(0.35, '#f2be16');
    gGold.addColorStop(0.68, '#fbd62a');
    gGold.addColorStop(1.00, '#e3a514');

    // Ribbon 1 (Main upper/aft sweeping golden band)
    traceZY([
      ['M', 0.58, 0.86],
      ['C', -0.35, 0.82, -1.25, 0.46, -2.25, 0.34],
      ['C', -3.05, 0.24, -3.75, 0.76, -4.78, 1.05],
      ['C', -5.85, 1.35, -7.30, 1.02, -9.58, 0.14],
      ['L', -9.85, 0.36],
      ['C', -7.55, 1.32, -6.00, 1.62, -4.75, 1.48],
      ['C', -3.65, 1.35, -3.00, 0.58, -2.22, 0.56],
      ['C', -1.35, 0.54, -0.40, 0.86, 0.58, 0.86],
      ['Z'],
    ]);
    ctx.fillStyle = gGold;
    ctx.fill();

    // Ribbon 2 (Middle golden-amber ribbon separated by crisp white Negative-Space Wave!)
    traceZY([
      ['M', -0.05, 0.79],
      ['C', -0.95, 0.62, -1.75, 0.16, -2.55, 0.16],
      ['C', -3.35, 0.16, -3.95, 0.68, -4.88, 0.88],
      ['C', -5.90, 1.10, -7.25, 0.82, -9.18, -0.08],
      ['L', -9.46, 0.06],
      ['C', -7.40, 0.98, -5.95, 1.26, -4.85, 1.02],
      ['C', -3.88, 0.82, -3.30, 0.28, -2.52, 0.28],
      ['C', -1.75, 0.28, -0.95, 0.68, -0.05, 0.79],
      ['Z'],
    ]);
    ctx.fillStyle = '#eab116';
    ctx.fill();
  }

  // C) Vertical Stabilizer & Rudder Sweeping Golden Triple J-Ribbons (flowing out of dorsal crest up to aft rudder top!)
  if (BRAND) {
    const [fx0, fy0] = pt(-5.8, 1.1);
    const [fx1, fy1] = pt(-11.5, 4.1);
    const gTailGold = ctx.createLinearGradient(fx0, fy0, fx1, fy1);
    gTailGold.addColorStop(0.00, '#f5c71a');
    gTailGold.addColorStop(0.55, '#eab215');
    gTailGold.addColorStop(1.00, '#d49412');

    // Broad primary golden fin swoop (stays strictly aft of T-tail bullet z < -11.10 at y = 4.10)
    traceZY([
      ['M', -5.15, 1.32],
      ['C', -6.35, 1.05, -7.65, 1.15, -8.72, 1.72],
      ['C', -9.75, 2.30, -10.58, 3.18, -11.30, 4.12],
      ['L', -11.62, 4.12],
      ['C', -10.85, 3.05, -9.95, 2.08, -8.85, 1.44],
      ['C', -7.68, 0.78, -6.25, 0.78, -4.82, 1.16],
      ['Z'],
    ]);
    ctx.fillStyle = gTailGold;
    ctx.fill();

    // Secondary parallel ochre-gold inner fin ribbon
    traceZY([
      ['M', -6.35, 1.35],
      ['C', -7.42, 1.28, -8.38, 1.62, -9.25, 2.25],
      ['C', -10.05, 2.85, -10.68, 3.48, -11.16, 4.12],
      ['L', -10.98, 4.12],
      ['C', -10.45, 3.45, -9.82, 2.82, -9.02, 2.26],
      ['C', -8.18, 1.68, -7.25, 1.42, -6.15, 1.46],
      ['Z'],
    ]);
    ctx.fillStyle = '#daa016';
    ctx.fill();

    // Forward accent golden crescent on lower fin leading fillet (visible in Photo 2!)
    traceZY([
      ['M', -6.85, 1.56],
      ['C', -7.58, 1.56, -8.22, 1.82, -8.82, 2.25],
      ['L', -8.62, 2.38],
      ['C', -8.06, 1.98, -7.46, 1.74, -6.65, 1.72],
      ['Z'],
    ]);
    ctx.fillStyle = '#c98c14';
    ctx.fill();
  }

  // ---------------------------------------------------------------------------
  // 4. BLACK VERTICAL FIN LEADING-EDGE DE-ICE BOOT & T-TAIL CAP ACCENT
  // ---------------------------------------------------------------------------
  {
    // Measured 3D leading edge of TRIPO_FIN: (z = -7.30, y = 2.02) -> (z = -7.84, y = 2.30) -> (z = -9.08, y = 4.12)
    traceZY([
      ...${JSON.stringify([['M', FRONT(2.06) + 0.3, 2.06], ['L', FRONT(4.16) + 0.3, 4.16], ...Array.from({ length: 43 }, (_, k) => 4.16 - 0.05 * k).map((y) => ['L', FRONT(y) - 0.19, y])])},   // an even strip behind the leading edge
      ['Z'],
    ]);
    ctx.fillStyle = RV(RAISE, '#1b1d20');
    ctx.fill();
  }

  // 4b. White T-Tail Horizontal Stabilizer Center Fairing Cap (y >= 3.92 m, matching Photo 3 continuous white T-tail top + black LE boot!)
  {
    traceZY([
      ['M', -9.52, 3.92],
      ['L', -11.88, 3.92],
      ['L', -11.88, 4.35],
      ['L', -9.52, 4.35],
      ['Z'],
    ]);
    ctx.fillStyle = '#eef1f5';
    ctx.fill();

    traceZY([
      ['M', -8.70, 3.92],
      ['L', -9.54, 3.92],
      ['L', -9.54, 4.35],
      ['L', -8.70, 4.35],
      ['Z'],
    ]);
    ctx.fillStyle = RV(RAISE, '#1c1e22');
    ctx.fill();
  }

  // ---------------------------------------------------------------------------
  // 5. SUBTLE AIRCRAFT ALUMINUM PANEL LINES, RADOME SEAM & STATIC PORTS
  // ---------------------------------------------------------------------------
  ctx.strokeStyle = RV(SEAM, 'rgba(40, 44, 50, 0.62)');
  ctx.lineWidth = 1.2;
  // Radome bulkhead ring at z = +7.80 m, forward of the nose gear doors as in the photos
  traceZY([['M', 7.80, -1.10], ['L', 7.80, 0.80]]);
  ctx.stroke();
  // The real skin is smooth: flush rivets under thick paint, not seen even from a metre. The sheet joints stay as
  // faint lines, without relief on the frames, and none ahead of the cockpit (Gustavo, 23/12/2026: too many rivets)
  ctx.strokeStyle = RV('none', 'rgba(58, 64, 72, 0.34)');
  // Fuselage station frame lines and longitudinal lap joints, broken where a door sits (a door's own gap is its outline, section 6)
  const HOLES = [[-5.32, -4.00, -0.42, 0.60], [-0.05, 0.53, -0.04, 0.82], [-2.62, -1.50, -0.90, -0.41]]   // the last: hidden under the wing fairing, whose covers are printed with this part of the sheet
    .concat(isPort ? [[3.17, 4.14, -0.60, 1.15]] : []);
  const gaps = (lo, hi, cut) => { let segs = [[lo, hi]]; for (const [a, b] of cut) segs = segs.flatMap(([u, v]) => (b <= u || a >= v ? [[u, v]] : [[u, a], [b, v]].filter(([x, y]) => y - x > 1e-3))); return segs; };
  for (const zf of [4.38, 3.28, 1.92, 0.58, -0.76, -2.10, -3.44, -4.78, -6.15, -7.55, -8.85]) {
    for (const [a, b] of gaps(-1.15, zf < -8.3 ? 0.88 : 1.25, HOLES.filter(([z0, z1]) => zf > z0 && zf < z1).map(([, , y0, y1]) => [y0, y1]))) { traceZY([['M', zf, a], ['L', zf, b]]); ctx.stroke(); }
  }
  ctx.strokeStyle = RV(SEAM, 'rgba(58, 64, 72, 0.36)'); ctx.lineWidth = 1;
  for (const yf of [0.92, 0.08, -0.52]) {
    for (const [a, b] of gaps(-8.90, 4.38, HOLES.filter(([, , y0, y1]) => yf > y0 && yf < y1).map(([z0, z1]) => [z0, z1]))) { traceZY([['M', b, yf], ['L', a, yf]]); ctx.stroke(); }
  }
  // Skin finish: a faint tone per skin panel (no two sheets of a real airframe reflect alike), then
  // the rivet rows along every frame and lap joint, two rows 12 mm either side of the line, 25 mm pitch (about 5 px at 192 px/m)
  {
    let seed = isPort ? 7 : 13; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const FR = [5.85, 4.38, 3.28, 1.92, 0.58, -0.76, -2.10, -3.44, -4.78, -6.15, -7.55, -8.85], LJ = [0.92, 0.08, -0.52];
    const zs = [7.80, ...FR], ys = [1.25, ...LJ, -1.15];
    for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const [x0, y0] = pt(zs[i], ys[j]), [x1, y1] = pt(zs[i + 1], ys[j + 1]), v = rnd();
      ctx.fillStyle = v < 0.5 ? 'rgba(70, 78, 90, ' + (0.025 + 0.06 * v).toFixed(3) + ')' : 'rgba(255, 255, 255, ' + (0.04 * (v - 0.5)).toFixed(3) + ')';
      ctx.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    }
    const DOORS = HOLES;   // baggage door, overwing exit (both sides), airstair door (port, lib/main-door.mjs)
    const dot = (z, y) => { if (z < -8.90 || (z < -7.6 && y > 0.95) || (z < -8.3 && y > 0.88) || DOORS.some(([a, b, c, d]) => z > a && z < b && y > c && y < d)) return; const [x, q] = pt(z, y); ctx.fillRect(x - 0.6, q - 0.6, 1.2, 1.2); };
    ctx.fillStyle = RV('none', 'rgba(58, 64, 74, 0.09)');   // flush heads: a hint of colour, no relief
    for (const yf of LJ) for (let z = -9.2; z <= 4.38; z += 0.025) for (const o of [-0.012, 0.012]) dot(z, yf + o);
    // grime: a soft darker band along the belly and a lighter wash on the crown
    const [, yb0] = pt(0, -0.55), [, yb1] = pt(0, -1.15), gB = ctx.createLinearGradient(0, yb0, 0, yb1); gB.addColorStop(0, 'rgba(80, 74, 66, 0)'); gB.addColorStop(1, 'rgba(80, 74, 66, 0.10)');
    const [xa] = pt(7.8, 0), [xb] = pt(-9.2, 0); ctx.fillStyle = gB; ctx.fillRect(Math.min(xa, xb), yb0, Math.abs(xb - xa), yb1 - yb0);
  }
  // Rudder hinge seam line on vertical fin
  ctx.strokeStyle = RV(GROOVE, 'rgba(20, 22, 26, 0.48)');
  ctx.lineWidth = 2.6;
  traceZY([['M', -9.45, 1.05], ['L', -10.95, 4.10]]);
  ctx.stroke();

  // Static ports, round windows and placards of the nose are geometry: lib/nose-sensors.mjs, lib/elec-bay.mjs, lib/hyd-bay.mjs

  // ---------------------------------------------------------------------------
  // 6. DOORS: PORT FORWARD AIRSTAIR DOOR, AFT BAGGAGE DOOR & OVERWING EXIT
  // ---------------------------------------------------------------------------
  function drawDoorOutline(zCenter, yBot, wM, hM, rM, labelText, handle = true) {
    const zL = isPort ? zCenter + wM / 2 : zCenter - wM / 2;
    const [x0, y0] = pt(zL, yBot + hM);
    const wPx = wM * m, hPx = hM * m, rPx = rM * m;

    ctx.save();
    // Outer recessed rubber seal
    ctx.beginPath();
    ctx.roundRect(x0, y0, wPx, hPx, rPx);
    ctx.strokeStyle = RV(GROOVE, '#555c64');
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Inner bevel highlight
    ctx.beginPath();
    ctx.roundRect(x0 + 3, y0 + 3, wPx - 6, hPx - 6, Math.max(2, rPx - 2));
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Rain gutter strip above door
    ctx.beginPath();
    ctx.moveTo(x0 - 4, y0 - 6);
    ctx.lineTo(x0 + wPx + 4, y0 - 6);
    ctx.strokeStyle = '#7c848d';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Door handle recess (the baggage door's red lever, labels and sill are geometry and prints: lib/skin-doors.mjs)
    if (handle) {
    const hx = isPort ? x0 + wPx * 0.76 : x0 + wPx * 0.24;
    const hy = y0 + hPx * 0.48;
    ctx.fillStyle = '#cfd5dc';
    ctx.strokeStyle = '#4e555d';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.roundRect(hx - 11, hy - 6, 22, 12, 3);
    ctx.fill();
    ctx.stroke();
    }

    // Red warning stencil mark at upper handle
    if (labelText) {
      ctx.fillStyle = '#c62828';
      ctx.fillRect(x0 + wPx / 2 - 14, y0 + 14, 28, 5);
    }
    ctx.restore();
  }

  if (isPort) {
    // The forward airstair door is geometry: lib/main-door.mjs
    // Aft Large Cargo / Baggage Door (z in [-5.30, -4.02], y in [-0.40, +0.58])
    drawDoorOutline(-4.66, -0.40, 1.26, 0.98, 0.14, false, false);   // no red mark over it in the photos
  }

  // Overwing Emergency Exit Hatch around Window #5 (z = +0.24 m, y in [-0.04, +0.80]) on BOTH sides!
  drawDoorOutline(0.24, -0.02, 0.54, 0.82, 0.09, true);

  // ---------------------------------------------------------------------------
  // 7. 10 REALISTIC TINTED CABIN WINDOWS PER SIDE (z = +2.92 down to -3.11)
  // ---------------------------------------------------------------------------
  const winStations = [2.92, 2.25, 1.58, 0.91, 0.24, -0.43, -1.10, -1.77, -2.44, -3.11];
  const winW = 0.265 * m, winH = 0.365 * m, winR = 0.088 * m;
  for (let idx = 0; idx < winStations.length; idx++) {
    const zw = winStations[idx];
    const [cx, cy] = pt(zw, 0.36);
    const x0 = cx - winW / 2, y0 = cy - winH / 2;

    // Painted skin right up to a thin dark rubber seal [Gustavo 22/12: the grey ring and the painted glint looked fake]; the glass is
    // plain dark smoked acrylic, almost black, and its shine comes from the sim's own reflections (roughness 0.03 in the COMP map)
    ctx.beginPath();
    ctx.roundRect(x0 - 3, y0 - 3, winW + 6, winH + 6, winR + 2);
    ctx.strokeStyle = RV(SEAM, 'rgba(90, 96, 104, 0.55)');
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(x0 - 2, y0 - 2, winW + 4, winH + 4, winR + 1.5);
    ctx.fillStyle = RV(SINK, '#1d2126');
    ctx.fill();
    const gGlass = ctx.createLinearGradient(x0, y0, x0, y0 + winH);
    gGlass.addColorStop(0.00, '#0b0f13');
    gGlass.addColorStop(0.60, '#10161c');
    gGlass.addColorStop(1.00, '#0d1216');
    ctx.beginPath();
    ctx.roundRect(x0, y0, winW, winH, winR);
    ctx.fillStyle = gGlass;
    ctx.fill();
    if (!RELIEF) (window.WINRECTS ||= []).push([x0, y0, winW, winH, winR]);   // see-through in the alpha (cabin, lib/cabin.mjs)
  }

  // ---------------------------------------------------------------------------
  // 8. TYPOGRAPHY, BRAZILIAN FLAG & "PAZ" EMBLEM (100% upright & left-to-right!)
  // ---------------------------------------------------------------------------
  // A) "PASSAREDO" title above Windows 1..4 (z in [+0.75, +3.05], y = +0.73 m)
  if (BRAND) {
    const zTextCenter = 1.90;
    const [tx, ty] = pt(zTextCenter, 0.73);
    ctx.save();
    ctx.font = '800 58px "Arial", "Helvetica Neue", sans-serif';
    ctx.fillStyle = '#3f454c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '7px';
    ctx.fillText('PASSAREDO', tx, ty);
    ctx.restore();
  }

  // B) "PT-SLE" registration on aft fuselage under the golden arch (z = -6.28 m, y = +0.17 m)
  if (BRAND) {
    const [rx, ry] = pt(-6.28, 0.17);
    ctx.save();
    ctx.font = '700 44px "Arial", "Helvetica Neue", sans-serif';
    ctx.fillStyle = '#363b40';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
    ctx.fillText('PT-SLE', rx, ry);
    ctx.restore();
  }

  // C) "LE" fleet code on Nose Landing Gear Door (z = +6.38 m, y = -1.29 m)
  if (BRAND) {
    const [nx, ny] = pt(6.38, -1.29);
    ctx.save();
    ctx.fillStyle = '#f5f7f9';
    ctx.fillRect(nx - 26, ny - 16, 52, 32);
    ctx.strokeStyle = '#7e8690';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(nx - 26, ny - 16, 52, 32);
    ctx.font = '700 24px "Arial", sans-serif';
    ctx.fillStyle = '#2c3136';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LE', nx, ny + 1);
    ctx.restore();
  }

  // D) Brazilian Flag below cockpit side window (z = +4.76 m, y = +0.06 m)
  if (BRAND) {
    const [fx, fy] = pt(4.76, 0.06);
    const fw = 0.25 * m, fh = 0.175 * m;
    const x0 = fx - fw / 2, y0 = fy - fh / 2;
    ctx.save();
    ctx.fillStyle = '#009b3a';
    ctx.fillRect(x0, y0, fw, fh);
    ctx.beginPath();
    ctx.moveTo(fx, y0 + 3.5);
    ctx.lineTo(x0 + fw - 4.5, fy);
    ctx.lineTo(fx, y0 + fh - 3.5);
    ctx.lineTo(x0 + 4.5, fy);
    ctx.closePath();
    ctx.fillStyle = '#fedf00';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(fx, fy, fh * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = '#002776';
    ctx.fill();
    // White equatorial band across blue globe
    ctx.beginPath();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.0;
    ctx.arc(fx - 1, fy + fh * 0.16, fh * 0.26, -Math.PI * 0.72, -Math.PI * 0.22);
    ctx.stroke();
    ctx.restore();
  }

  // E) "PAZ" + Golden Bird Swoosh emblem (below Window 1 on Port z=+2.92, y=-0.02; forward of Window 1 on Starboard z=+3.48, y=+0.22)
  if (BRAND) {
    const [px, py] = isPort ? pt(2.92, -0.03) : pt(3.48, 0.22);
    ctx.save();
    // Golden bird wings swoosh
    ctx.beginPath();
    ctx.moveTo(px - 22, py - 8);
    ctx.quadraticCurveTo(px - 5, py - 20, px + 3, py - 7);
    ctx.quadraticCurveTo(px + 12, py - 22, px + 26, py - 11);
    ctx.quadraticCurveTo(px + 11, py - 11, px + 2, py - 2);
    ctx.quadraticCurveTo(px - 7, py - 12, px - 22, py - 8);
    ctx.fillStyle = '#eab015';
    ctx.fill();
    // "PAZ" subtitle
    ctx.font = '700 15px "Arial", sans-serif';
    ctx.fillStyle = '#3e434a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('PAZ', px + 1, py + 1);
    ctx.restore();
  }

  ctx.restore();
}

drawFuselageAndTailProfile(true);  // Band 1: Port (Left)
drawFuselageAndTailProfile(false); // Band 2: Starboard (Right)

// =============================================================================
// BANDS 3A & 3B — UPPER & LOWER WINGS + FLAPS + AILERONS (Full 19.78 m span!)
// =============================================================================
// Box: px in [70..3050] (width 2980 px), X in [-9.95..+9.95] (span 19.90 m -> 149.75 px/m)
// Upper (Band 3A): py in [2410..2970] (height 560 px), Z in [-2.10..+1.64] (Nose/LE UP at py=2410!)
//   Looking from TOP with Nose UP: Port (+X) is on LEFT (px < 1560), Starboard (-X) is on RIGHT (px > 1560)!
//   => u = (9.95 - X) / 19.90!
// Lower (Band 3B): py in [3010..3570] (height 560 px), Z in [-2.10..+1.64] (Nose/LE UP at py=3010!)
//   Looking from BOTTOM with Nose UP: Starboard (-X) is on LEFT (px < 1560), Port (+X) is on RIGHT (px > 1560)!
//   => u = (X + 9.95) / 19.90!

function drawWingPlanform(isUpper) {
  const px0 = 70, pw = 2980;
  const py0 = isUpper ? 2410 : 3010, ph = 560;
  const X_MAX = 9.95, Z_LE_MAX = 1.64, Z_TE_MIN = -2.10;

  const wPt = (xGltf, zGltf) => [
    px0 + ((isUpper ? (X_MAX - xGltf) : (xGltf + X_MAX)) / (2 * X_MAX)) * pw,
    py0 + ((Z_LE_MAX - zGltf) / (Z_LE_MAX - Z_TE_MIN)) * ph,
  ];

  ctx.save();
  ctx.beginPath();
  ctx.rect(px0, py0, pw, ph);
  ctx.clip();

  // Base clean wing white-grey aircraft gloss
  ctx.fillStyle = isUpper ? '#f2f4f7' : '#eaedf1';
  ctx.fillRect(px0, py0, pw, ph);

  // Leading-edge contour of EMB-120 wing in glTF coords (|X| from 3.55 m outboard of nacelle to 9.89 m tip, plus inner root |X| in [1.15, 2.95]):
  // Note: at |X|=1.20 (inner wing root), LE is around Z = +0.55 m; at |X|=3.60 (outboard of nacelle), LE is around Z = +0.36 m; at |X|=9.89 (tip), LE is around Z = -0.14 m!
  // Black rubber pneumatic De-Ice Boot covers the forward ~22 cm of chord on BOTH inner wing (|X| in [1.25, 2.90]) and outer wing (|X| in [3.65, 9.55])!
  function drawBootSegment(sgn, xIn, zLeIn, xOut, zLeOut, bootChord) {
    const p1 = wPt(sgn * xIn, zLeIn + 0.30); // generous forward bleed over rounded LE nose!
    const p2 = wPt(sgn * xOut, zLeOut + 0.30);
    const p3 = wPt(sgn * xOut, zLeOut - bootChord);
    const p4 = wPt(sgn * xIn, zLeIn - bootChord);
    ctx.beginPath();
    ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.lineTo(...p3); ctx.lineTo(...p4);
    ctx.closePath();
    ctx.fillStyle = RV(RAISE, '#1e2024');
    ctx.fill();
  }

  for (const sgn of [1, -1]) {
    // Measured 3D outer wing LE: x=3.75 -> z=+0.405, x=6.50 -> z=+0.006, x=9.55 -> z=-0.195
    drawBootSegment(sgn, 3.70, 0.41, 6.50, 0.01, 0.21);
    drawBootSegment(sgn, 6.48, 0.01, 9.54, -0.19, 0.19);
    // Measured 3D inner wing LE: x=1.30 -> z=+0.674, x=2.86 -> z=+0.465
    drawBootSegment(sgn, 1.30, 0.67, 2.86, 0.46, 0.21);

    // Subtle dark metallic/charcoal nacelle-footprint & exhaust soot wash near |X| in [2.95, 3.65]
    if (BRAND && isUpper) {
      const [nx0, ny0] = wPt(sgn * 2.92, 0.55);
      const [nx1, ny1] = wPt(sgn * 3.68, -1.85);
      ctx.fillStyle = '#3e4349';
      ctx.fillRect(Math.min(nx0, nx1), Math.min(ny0, ny1), Math.abs(nx1 - nx0), Math.abs(ny1 - ny0));
    }

    // the two fueling hatches are plain sheets: no seams or rivets drawn across them
    ctx.save(); if (!isUpper && sgn < 0) { ctx.beginPath(); ctx.rect(0, 0, W, H); for (const [x0, x1] of [[-5.50, -5.18], [-5.03, -4.62]]) { const a = wPt(x0, -0.09), b = wPt(x1, -0.33); ctx.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); } ctx.clip('evenodd'); }
    // Wing rib & spar panel lines + flap/aileron hinge lines
    ctx.strokeStyle = RV(SEAM, 'rgba(58, 64, 74, 0.42)');
    ctx.lineWidth = 1;   // one texel on the grid: wider or off it, the seams came out woolly
    // Main front & rear spar lines
    for (const [zIn, zOut] of [[0.02, -0.34], [-0.72, -0.82], [-1.09, -1.04]]) {
      const [sx0, sy0] = wPt(sgn * 1.25, zIn);
      const [sx1, sy1] = wPt(sgn * 9.65, zOut);
      ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx1, sy1); ctx.stroke();
    }
    // Spanwise rib lines
    for (let xr = 1.6; xr <= 9.4; xr += 0.65) {
      const [rq, ry0] = wPt(sgn * xr, 0.35), rx0 = Math.round(rq) + 0.5;
      const [, ry1] = wPt(sgn * xr, -1.75), rx1 = rx0;
      ctx.beginPath(); ctx.moveTo(rx0, ry0); ctx.lineTo(rx1, ry1); ctx.stroke();
    }

    // rivet rows either side of every spar and rib line: flush on the wing, so colour only (as domes in the normal map they made the seams look like a zigzag)
    if (!RELIEF) {
      ctx.fillStyle = 'rgba(58, 64, 74, 0.34)';   // the wing is where rivets do show (Gustavo, 23/12/2026)
      for (let xr = 1.6; xr <= 9.4; xr += 0.65) { const [q, y0] = wPt(sgn * xr, 0.35), [, y1] = wPt(sgn * xr, -1.75), c = Math.round(q); for (let y = Math.round(y0); y <= y1; y += 6) for (const o of [-3, 3]) ctx.fillRect(c + o, y, 1, 1); }
      for (const [zIn, zOut] of [[0.02, -0.34], [-0.72, -0.82], [-1.09, -1.04]]) { const a = wPt(sgn * 1.25, zIn), b = wPt(sgn * 9.65, zOut), [l, r] = a[0] < b[0] ? [a, b] : [b, a]; for (let x = Math.round(l[0]); x <= r[0]; x += 6) { const y = Math.round(l[1] + ((r[1] - l[1]) * (x - l[0])) / (r[0] - l[0])); for (const o of [-3, 3]) ctx.fillRect(x, y + o, 1, 1); } }
    }

    // strap at the wing root, across the boot too, with its screws
    { const [q0, yA] = wPt(sgn * 1.62, 0.64), [, yB] = wPt(sgn * 1.62, -1.05), [, yBoot] = wPt(sgn * 1.62, 0.42), c = Math.round(q0) + 0.5; ctx.lineWidth = 1; ctx.strokeStyle = RV(SEAM, 'rgba(36, 40, 46, 0.62)'); for (const o of [-5, 5]) { ctx.beginPath(); ctx.moveTo(c + o, yA); ctx.lineTo(c + o, yB); ctx.stroke(); }
      for (let y = Math.min(yA, yB) + 8; y < Math.max(yA, yB); y += 19) { const boot = Math.abs(y - yA) < Math.abs(yBoot - yA); ctx.beginPath(); ctx.arc(c, y, 1.4, 0, Math.PI * 2); ctx.fillStyle = RV(RAISE, boot ? 'rgba(176, 170, 140, 0.9)' : 'rgba(70, 75, 82, 0.62)'); ctx.fill(); } }
    ctx.restore();
    // Wingtip Navigation Lights (Red on Port +X, Green on Starboard -X)
    const [lx, ly] = wPt(sgn * 9.80, -0.18);
    ctx.beginPath();
    ctx.arc(lx, ly, 9, 0, Math.PI * 2);
    ctx.fillStyle = sgn > 0 ? '#d62828' : '#1b9e4b';
    ctx.fill();
  }

  // Wing Registrations (ANAC / Photo 3 exact match!):
  // - Upper Wing (Photo 3): "PT-" on Port (+X, left side of chart) and "SLE" on Starboard (-X, right side of chart)!
  // - Lower Wing: "PT-SLE" under Port (+X, right side of lower chart)!
  ctx.save();
  ctx.font = '800 64px "Arial", "Helvetica Neue", sans-serif';
  ctx.fillStyle = '#383d43';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (!BRAND) { /* the registration belongs to the paint */ } else if (isUpper) {
    const [pLx, pLy] = wPt(+7.35, -0.58);
    ctx.save();
    ctx.translate(pLx, pLy);
    ctx.rotate(-0.04); // aligned parallel to wing spar!
    ctx.fillText('PT-', 0, 0);
    ctx.restore();

    const [pRx, pRy] = wPt(-7.35, -0.58);
    ctx.save();
    ctx.translate(pRx, pRy);
    ctx.rotate(0.04);
    ctx.fillText('SLE', 0, 0);
    ctx.restore();
  } else {
    const [pUx, pUy] = wPt(+6.95, -0.58);
    ctx.save();
    ctx.translate(pUx, pUy);
    ctx.rotate(0.04);
    ctx.font = '800 56px "Arial", "Helvetica Neue", sans-serif';
    ctx.fillText('PT-SLE', 0, 0);
    ctx.restore();
  }
  ctx.restore();

  ctx.restore();
}

drawWingPlanform(true);  // Band 3A: Upper Wings
drawWingPlanform(false); // Band 3B: Lower Wings

// Dedicated crisp yellow swatch for the raised Wing-Fence forward tip (px: 3058..3092, py: 2415..2465)
ctx.fillStyle = '#f2be16';
ctx.fillRect(3058, 2415, 34, 50);

// =============================================================================
// BANDS 4A & 4B — HORIZONTAL STABILIZER + ELEVATORS (X in [-3.52..+3.52], Z in [-12.00..-9.25])
// =============================================================================
function drawHorizTail(isUpper) {
  const px0 = 3100, pw = 940;
  const py0 = isUpper ? 2410 : 2830, ph = 380;
  const X_MAX = 3.52, Z_MAX = -9.25, Z_MIN = -12.00;
  const htPt = (xGltf, zGltf) => [
    px0 + ((isUpper ? (X_MAX - xGltf) : (xGltf + X_MAX)) / (2 * X_MAX)) * pw,
    py0 + ((Z_MAX - zGltf) / (Z_MAX - Z_MIN)) * ph,
  ];

  ctx.save();
  ctx.beginPath();
  ctx.rect(px0, py0, pw, ph);
  ctx.clip();

  ctx.fillStyle = isUpper ? '#eef1f5' : '#e5e9ee';
  ctx.fillRect(px0, py0, pw, ph);

  // Measured 3D swept leading edge of Horizontal Stabilizer: |X|=0.15 -> Z=-9.37, |X|=3.48 -> Z=-10.88
  for (const sgn of [1, -1]) {
    const p1 = htPt(sgn * 0.12, -9.15);
    const p2 = htPt(sgn * 3.48, -10.65);
    const p3 = htPt(sgn * 3.48, -11.08);
    const p4 = htPt(sgn * 0.12, -9.58);
    ctx.beginPath();
    ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.lineTo(...p3); ctx.lineTo(...p4);
    ctx.closePath();
    ctx.fillStyle = RV(RAISE, '#1c1e22');
    ctx.fill();

    // Elevator hinge line
    const [hx0, hy0] = htPt(sgn * 0.16, -10.76);
    const [hx1, hy1] = htPt(sgn * 3.42, -11.16);
    ctx.beginPath();
    ctx.moveTo(hx0, hy0); ctx.lineTo(hx1, hy1);
    ctx.strokeStyle = RV(GROOVE, 'rgba(50, 56, 64, 0.42)');
    ctx.lineWidth = 2.0;
    ctx.stroke();
  }
  ctx.restore();
}

drawHorizTail(true);
drawHorizTail(false);

// =============================================================================
// BANDS 5L & 5R — PW118 ENGINE NACELLES + CHIN + MAIN GEAR DOORS
// =============================================================================
// Look at Photos 1, 2, 3 & close-up Image 6 of PT-SLE:
// - Forward & mid nacelle cowling + chin + main gear doors (Z from +2.45 back to -1.12):
//   Dark metallic gunmetal/charcoal-slate grey (#43484e) with cowling panel seams & latches!
// - Pointed aft tailcone overhanging behind the wing trailing edge (Z < -1.12, below top exhaust shroud Y < -0.34):
//   GLOSS WHITE (#f2f4f7), matching the wing trailing-edge fairing!
// - Upper exhaust pipe shroud (Z in [-1.55, -0.55], Y > -0.34):
//   Dark brushed titanium / exhaust soot (#282b2f)!

function drawNacelleSide(isLeftChart) {
  const px0 = isLeftChart ? 70 : 2080, pw = 1940;
  const py0 = 3610, ph = 450;
  const Z_N_MAX = 2.45, Z_N_MIN = -2.32;
  const Y_N_MAX = 0.46, Y_N_MIN = -1.38;

  const nPt = (zGltf, yGltf) => [
    px0 + ((isLeftChart ? (Z_N_MAX - zGltf) : (zGltf - Z_N_MIN)) / (Z_N_MAX - Z_N_MIN)) * pw,
    py0 + ((Y_N_MAX - yGltf) / (Y_N_MAX - Y_N_MIN)) * ph,
  ];

  ctx.save();
  ctx.beginPath();
  ctx.rect(px0, py0, pw, ph);
  ctx.clip();

  // 1. Dark metallic charcoal-slate base across entire nacelle
  const [, nyTop] = nPt(0, 0.44);
  const [, nyBot] = nPt(0, -1.35);
  const gNac = ctx.createLinearGradient(0, nyTop, 0, nyBot);
  gNac.addColorStop(0.00, '#50565d');
  gNac.addColorStop(0.32, '#43484e');
  gNac.addColorStop(0.75, '#383d42');
  gNac.addColorStop(1.00, '#2e3237');
  ctx.fillStyle = BRAND ? gNac : '#f3f5f7';
  ctx.fillRect(px0, py0, pw, ph);

  // 2. the sheets between the ring seams (tools/lib/cowl.mjs) a shade apart, still the same dark paint; the keel strip darker
  for (const [zA, zB, yA, yB, c] of [[2.45, 1.925, 0.46, -1.38, 'rgba(255,255,255,0.045)'], [0.225, -0.475, 0.46, -1.38, 'rgba(255,255,255,0.05)'], [-0.475, -0.85, 0.46, -1.38, 'rgba(0,0,0,0.10)'], [-0.85, -1.15, 0.46, -1.38, 'rgba(255,255,255,0.03)'], [1.925, 0.225, -0.60, -1.38, 'rgba(0,0,0,0.09)']]) {
    const a = nPt(zA, yA), b = nPt(zB, yB); ctx.fillStyle = c; ctx.fillRect(Math.min(a[0], b[0]), a[1], Math.abs(a[0] - b[0]), b[1] - a[1]);
  }
  { // soot on the crown round the exhaust, fading out (it was a hard-edged dark block)
    const [cx, cy] = nPt(-1.30, -0.05), R = (0.85 / (Z_N_MAX - Z_N_MIN)) * pw, gr = ctx.createRadialGradient(cx, cy, R * 0.15, cx, cy, R);
    gr.addColorStop(0, 'rgba(24,26,29,0.75)'); gr.addColorStop(0.55, 'rgba(26,28,31,0.35)'); gr.addColorStop(1, 'rgba(28,30,33,0)'); ctx.fillStyle = gr; ctx.fillRect(px0, py0, pw, ph);
  }

  // 3. Gloss-white aft nacelle tailcone behind wing trailing edge & behind circular exhaust mouth (Z < -1.06 / -1.31)
  {
    // white from the joint of the nacelle flap aft
    const p1 = nPt(-1.15, 0.46), p2 = p1, p3 = p1, p4 = nPt(-2.32, 0.46), p5 = nPt(-2.32, -1.38), p6 = nPt(-1.15, -1.38);
    ctx.beginPath();
    ctx.moveTo(...p1); ctx.lineTo(...p2); ctx.lineTo(...p3);
    ctx.lineTo(...p4); ctx.lineTo(...p5); ctx.lineTo(...p6);
    ctx.closePath();
    ctx.fillStyle = BRAND ? '#f2f4f7' : '#f3f5f7';
    ctx.fill();
  }

  // the seams, latches and door outlines of the cowling are modelled (tools/lib/cowl.mjs): drawn here they crossed the doors and came out wavy in the bare metal
  ctx.restore();
}

drawNacelleSide(true);
drawNacelleSide(false);

// =============================================================================
// Export raw 4096x4096 RGBA bytes back to Node.js in binary chunks (fast & lossless!)
// =============================================================================
(async () => {
  { const imgData = ctx.getImageData(0, 0, W * K, H * K);
  const bytes = new Uint8Array(imgData.data.buffer);
  // Post raw 64 MiB RGBA buffer directly to local loopback Node server!
  await fetch('/rgba', { method: 'POST', body: bytes }); }
  // cabin windows: alpha 0 inside each one (the fuselage material is masked), 1 px inside the drawn glass
  { ctx.setTransform(K, 0, 0, K, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fff';
    for (const [x, y, w, h, r] of window.WINRECTS || []) { ctx.beginPath(); ctx.roundRect(x + 1, y + 1, w - 2, h - 2, r); ctx.fill(); }
    const md = ctx.getImageData(0, 0, W * K, H * K).data, mk = new Uint8Array(W * K * H * K); for (let i = 0; i < mk.length; i++) mk[i] = md[i * 4];
    await fetch('/mask', { method: 'POST', body: mk }); }
  cv.width = W; cv.height = H;   // everything below at 4096
  // baked ambient occlusion (tools/bake-livery-ao.py, 2048 px) stretched to the atlas; white when there is none yet
  { const im = new Image(); const ok = await new Promise((r) => { im.onload = () => r(true); im.onerror = () => r(false); im.src = '/ao.png'; });
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); if (ok) { ctx.imageSmoothingQuality = 'high'; ctx.filter = 'blur(6px)'; ctx.drawImage(im, 0, 0, W, H); ctx.filter = 'none'; }   // blurred: the bake's texels are 2 px here and jag where parts meet
    const ad = ctx.getImageData(0, 0, W, H).data, ao = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) ao[i] = ad[i * 4] || 255;   // 0 = never baked
    await fetch('/ao', { method: 'POST', body: ao }); }
  // airflow grime overlay made with Nano Banana (tools/data/nanobanana/grime.png), tiled every 4 m along the airplane
  { const im = new Image(); const ok = await new Promise((r) => { im.onload = () => r(true); im.onerror = () => r(false); im.src = '/grime.png'; });
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    if (ok) { const t = document.createElement('canvas'); t.width = t.height = 768; t.getContext('2d').drawImage(im, 0, 0, 768, 768); ctx.fillStyle = ctx.createPattern(t, 'repeat'); ctx.fillRect(0, 0, W, H); }
    const gd = ctx.getImageData(0, 0, W, H).data, g = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) g[i] = gd[i * 4];
    await fetch('/grime', { method: 'POST', body: g }); }
  // relief pass: the same drawing again, heights only
  enterRelief();
  drawFuselageAndTailProfile(true); drawFuselageAndTailProfile(false); drawWingPlanform(true); drawWingPlanform(false);
  drawHorizTail(true); drawHorizTail(false); drawNacelleSide(true); drawNacelleSide(false);
  const hd = ctx.getImageData(0, 0, W, H).data, h = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) h[i] = hd[i * 4];
  await fetch('/height', { method: 'POST', body: h });
  document.title = 'done';
})();
</script></body></html>`;

// =====================================================================================================================================
// Fast High-Quality DXT1 (BC1) Encoder with Full Mipmap Chain (4096 -> 4) + Lossless PNG Writer
// =====================================================================================================================================
function rgbTo565(r, g, b) {
  return ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
}

function encodeDxt1FromRgba(rgba0, size0) {
  const levels = [];
  let curRgba = rgba0;
  let curSize = size0;

  while (curSize >= 4) {
    const blocksCount = (curSize / 4) * (curSize / 4);
    const levelBuf = Buffer.allocUnsafe(blocksCount * 8);
    let off = 0;

    for (let by = 0; by < curSize; by += 4) {
      for (let bx = 0; bx < curSize; bx += 4) {
        let minR = 255, minG = 255, minB = 255;
        let maxR = 0, maxG = 0, maxB = 0;
        let minLum = 9999, maxLum = -1;

        for (let py = 0; py < 4; py++) {
          const rowOff = ((by + py) * curSize + bx) * 4;
          for (let px = 0; px < 4; px++) {
            const i = rowOff + px * 4;
            const r = curRgba[i], g = curRgba[i + 1], b = curRgba[i + 2];
            const lum = r * 2 + g * 4 + b;
            if (lum < minLum) { minLum = lum; minR = r; minG = g; minB = b; }
            if (lum > maxLum) { maxLum = lum; maxR = r; maxG = g; maxB = b; }
          }
        }

        let c0 = rgbTo565(maxR, maxG, maxB);
        let c1 = rgbTo565(minR, minG, minB);
        if (c0 < c1) {
          const tmp = c0; c0 = c1; c1 = tmp;
          const tr = maxR; maxR = minR; minR = tr;
          const tg = maxG; maxG = minG; minG = tg;
          const tb = maxB; maxB = minB; minB = tb;
        }

        let idxBits = 0;
        if (c0 === c1) {
          levelBuf.writeUInt16LE(c0, off);
          levelBuf.writeUInt16LE(c1, off + 2);
          levelBuf.writeUInt32LE(0, off + 4);
        } else {
          const dr = maxR - minR, dg = maxG - minG, db = maxB - minB;
          const lenSq = dr * dr + dg * dg + db * db || 1;
          let shift = 0;
          for (let py = 0; py < 4; py++) {
            const rowOff = ((by + py) * curSize + bx) * 4;
            for (let px = 0; px < 4; px++) {
              const i = rowOff + px * 4;
              const t3 = Math.round((((curRgba[i] - minR) * dr + (curRgba[i + 1] - minG) * dg + (curRgba[i + 2] - minB) * db) * 3) / lenSq);
              // DXT1 4-color table: 0 -> c0 (max, t3=3), 1 -> c1 (min, t3=0), 2 -> 2/3 c0 + 1/3 c1 (t3=2), 3 -> 1/3 c0 + 2/3 c1 (t3=1)
              const code = t3 >= 3 ? 0 : t3 <= 0 ? 1 : t3 === 2 ? 2 : 3;
              idxBits |= (code << shift);
              shift += 2;
            }
          }
          levelBuf.writeUInt16LE(c0, off);
          levelBuf.writeUInt16LE(c1, off + 2);
          levelBuf.writeUInt32LE(idxBits >>> 0, off + 4);
        }
        off += 8;
      }
    }
    levels.push(levelBuf);

    if (curSize === 4) break;
    const nextSize = curSize >> 1;
    const nextRgba = new Uint8Array(nextSize * nextSize * 4);
    for (let y = 0; y < nextSize; y++) {
      const r0 = (y * 2) * curSize * 4;
      const r1 = (y * 2 + 1) * curSize * 4;
      const dstRow = y * nextSize * 4;
      for (let x = 0; x < nextSize; x++) {
        const x0 = x * 8, x1 = x0 + 4;
        const d = dstRow + x * 4;
        nextRgba[d]     = (curRgba[r0 + x0]     + curRgba[r0 + x1]     + curRgba[r1 + x0]     + curRgba[r1 + x1]     + 2) >> 2;
        nextRgba[d + 1] = (curRgba[r0 + x0 + 1] + curRgba[r0 + x1 + 1] + curRgba[r1 + x0 + 1] + curRgba[r1 + x1 + 1] + 2) >> 2;
        nextRgba[d + 2] = (curRgba[r0 + x0 + 2] + curRgba[r0 + x1 + 2] + curRgba[r1 + x0 + 2] + curRgba[r1 + x1 + 2] + 2) >> 2;
        nextRgba[d + 3] = 255;
      }
    }
    curRgba = nextRgba;
    curSize = nextSize;
  }

  const header = Buffer.alloc(128);
  header.write('DDS ', 0, 'ascii');
  header.writeUInt32LE(124, 4);
  header.writeUInt32LE(0x1 | 0x2 | 0x4 | 0x1000 | 0x20000 | 0x80000, 8);
  header.writeUInt32LE(size0, 12);
  header.writeUInt32LE(size0, 16);
  header.writeUInt32LE((size0 / 4) * (size0 / 4) * 8, 20);
  header.writeUInt32LE(levels.length, 28);
  header.writeUInt32LE(32, 76);
  header.writeUInt32LE(0x4, 80);
  header.write('DXT1', 84, 'ascii');
  header.writeUInt32LE(0x1000 | 0x8 | 0x400000, 108);

  return Buffer.concat([header, ...levels]);
}

function writeRgbPngFromRgba(path, rgba, size, alpha = null) {
  const C = alpha ? 4 : 3, rowBytes = size * C + 1;
  const raw = Buffer.allocUnsafe(rowBytes * size);
  for (let y = 0; y < size; y++) {
    const dstOff = y * rowBytes;
    const srcOff = y * size * 4;
    raw[dstOff] = 0; // filter None
    for (let x = 0; x < size; x++) {
      raw[dstOff + 1 + x * C]     = rgba[srcOff + x * 4];
      raw[dstOff + 1 + x * C + 1] = rgba[srcOff + x * 4 + 1];
      raw[dstOff + 1 + x * C + 2] = rgba[srcOff + x * 4 + 2];
      if (alpha) raw[dstOff + 1 + x * C + 3] = alpha[y * size + x];
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = alpha ? 6 : 2;
  writeFileSync(path, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 3 })),
    chunk('IEND', Buffer.alloc(0)),
  ]));
}

// =====================================================================================================================================
// Run Headless Chrome to rasterize 4096x4096 vector canvas and capture RGBA pixels
// =====================================================================================================================================
let capturedRgba = null, capturedHeight = null, capturedAo = null, capturedGrime = null, capturedMask = null, resolveHeight;
const heightPromise = new Promise((r) => { resolveHeight = r; });
let resolveCapture;
const capturePromise = new Promise((r) => { resolveCapture = r; });

const srv = createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/grime.png') {
    const f = join(resolve(import.meta.dirname), 'data', 'nanobanana', 'grime.png');
    if (!existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': 'image/png' }); res.end(readFileSync(f)); return;
  }
  if (req.method === 'POST' && req.url === '/mask') {
    const chunks = []; req.on('data', (c) => chunks.push(c));
    req.on('end', () => { capturedMask = Buffer.concat(chunks); res.writeHead(200); res.end('ok'); });
    return;
  }
  if (req.method === 'POST' && req.url === '/grime') {
    const chunks = []; req.on('data', (c) => chunks.push(c));
    req.on('end', () => { capturedGrime = Buffer.concat(chunks); res.writeHead(200); res.end('ok'); });
    return;
  }
  if (req.method === 'GET' && req.url !== '/ao.png' && req.url.startsWith('/')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(LIVERY_HTML);
    return;
  }
  if (req.method === 'GET' && req.url === '/ao.png') {
    const f = join(resolve(import.meta.dirname), 'data', 'livery_ao.png');
    if (!existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': 'image/png' }); res.end(readFileSync(f)); return;
  }
  if (req.method === 'POST' && req.url === '/ao') {
    const chunks = []; req.on('data', (c) => chunks.push(c));
    req.on('end', () => { capturedAo = Buffer.concat(chunks); res.writeHead(200); res.end('ok'); });
    return;
  }
  if (req.method === 'POST' && req.url === '/height') {
    const chunks = []; req.on('data', (c) => chunks.push(c));
    req.on('end', () => { capturedHeight = Buffer.concat(chunks); res.writeHead(200); res.end('ok'); resolveHeight(); });
    return;
  }
  if (req.method === 'POST' && req.url === '/error') { const chunks = []; req.on('data', (c) => chunks.push(c)); req.on('end', () => { console.error(`error in the livery page: ${Buffer.concat(chunks)}`); process.exitCode = 1; res.end(); browser.kill(); }); return; }
  if (req.method === 'POST' && req.url === '/rgba') {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      capturedRgba = Buffer.concat(chunks);
      res.writeHead(200);
      res.end('ok');
      resolveCapture();
    });
    return;
  }
  res.writeHead(404);
  res.end();
});

await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const port = srv.address().port;

const browserCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);
const chrome = browserCandidates.find((p) => existsSync(p));
if (!chrome) {
  srv.close();
  throw new Error('No Chrome/Edge found to rasterize 4096x4096 vector livery.');
}

const tmpProfile = join(resolve(previewDir || simDir), '.chrome-livery-profile');
const dummyShot = join(tmpProfile, 'done.png');
rmSync(tmpProfile, { recursive: true, force: true });
mkdirSync(tmpProfile, { recursive: true });

// Chrome stays open until the page has sent everything: with --screenshot it left after 20 s of virtual time, and on a busy computer the page was not done, so this script waited for ever (23/12/2026)
const browser = execFile(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu-sandbox', '--disable-dev-shm-usage', `--user-data-dir=${tmpProfile}`, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--window-size=256,256', '--remote-debugging-port=0', `http://127.0.0.1:${port}/`]);
let timer; const left = new Promise((_, no) => { browser.once('exit', (c) => no(new Error(`Chrome closed (${c}) before the livery was drawn`))); timer = setTimeout(() => no(new Error('the livery page took more than 4 minutes')), 240000); });
try { await Promise.race([Promise.all([capturePromise, heightPromise]), left]); }
finally {
  clearTimeout(timer); left.catch(() => {}); const gone = new Promise((r) => (browser.exitCode === null ? browser.once('exit', r) : r())); browser.kill(); await gone; srv.closeAllConnections?.(); srv.close();
  for (let k = 0; k < 10; k++) { try { rmSync(tmpProfile, { recursive: true, force: true }); break; } catch { await new Promise((r) => setTimeout(r, 300)); } }
}

const BIG = 8192;
if (!capturedRgba || capturedRgba.length !== BIG * BIG * 4) {
  throw new Error(`Expected 268435456 RGBA bytes, got ${capturedRgba ? capturedRgba.length : 0}`);
}

// Weathering [Tu-154 study 22/12]: the baked occlusion shades the paint a little and gathers grime where the air does not wash the skin
// (wing roots, under the nacelles, round fairings), broken up by noise so it reads as dirt, not as a shadow
/** Skin of the fuselage charts (metres): what keeps a smooth white hull from looking like a plain block:
 * dust drawn aft from every frame joint and down from every lap joint, faint rain marks, gloss that differs from sheet to sheet, and sheets that are not quite flat. */
const FRAMES_Z = [5.85, 4.38, 3.28, 1.92, 0.58, -0.76, -2.10, -3.44, -4.78, -6.15, -7.55, -8.85], LAPS_Y = [0.92, 0.08, -0.52];
const skinAtPx = (x, y) => { if (y < 36 || y > 2356 || (y > 1176 && y < 1216) || x < 80 || x > 4016) return null; const port = y < 1200, z = port ? 8.65 - (x - 80) / 192 : -11.85 + (x - 80) / 192, v = 4.32 - (y - (port ? 36 : 1216)) / 192; return v < -1.2 || v > 1.45 || z < -9.2 || z > 8.45 ? null : { port, z, v }; };
const soilZ = (z) => { let m = 0; for (const f of FRAMES_Z) if (z <= f) m = Math.max(m, Math.exp(-(f - z) / 0.07)); return m; }, soilY = (v) => { let m = 0; for (const f of LAPS_Y) if (v <= f) m = Math.max(m, Math.exp(-(f - v) / 0.05)); return m; };
const sheetOf = (z, v) => { let i = 0, j = 0; while (i < FRAMES_Z.length && z < FRAMES_Z[i]) i++; while (j < LAPS_Y.length && v < LAPS_Y[j]) j++; const q = Math.sin((i * 7 + j * 13 + 1) * 12.9898) * 43758.5453; return q - Math.floor(q); };
const SOIL = new Float32Array(4096 * 4096);
const AO = capturedAo && capturedAo.length === 4096 * 4096 ? capturedAo : Buffer.alloc(4096 * 4096, 255), GRIME = new Float32Array(4096 * 4096);
AO.fill(255, 3600 * 4096);   // the nacelle charts are shared by both nacelles, the chins and the gear doors: their bakes overwrite each other in blocks
{
  const N = 4096, G = 64, lat = new Float32Array((G + 1) * (G + 1) * 4); let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < lat.length; i++) lat[i] = rnd();
  const vn = (x, y, o) => { const g = G >> o, fx = (x / N) * g, fy = (y / N) * g, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, at = (a, b) => lat[((b % (G + 1)) * (G + 1) + (a % (G + 1))) * 4 + o];
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty); return (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, ao = AO[i] / 255, n = 0.5 * vn(x * 4, y * 4, 0) + 0.3 * vn(x * 2, y * 2, 1) + 0.2 * vn(x, y, 2);
    const k = skinAtPx(x, y), soil = k ? Math.max(soilZ(k.z) * 0.9, k.z < 4.38 ? soilY(k.v) : 0) * Math.max(0, n - 0.22) * 0.30 + Math.max(0, vn(x * 9.7, y * 0.6, 0) - 0.62) * 0.17 * Math.min(1, Math.max(0, 4.4 - k.z)) * Math.min(1, Math.max(0, (0.5 - k.v) / 1.2)) : 0; SOIL[i] = soil;
    const gr = Math.min(1, Math.max(0, (1 - ao) * 1.6 - 0.05)) * (0.35 + 0.65 * n) * 0.55 + soil; GRIME[i] = gr;
    const gm = capturedGrime && capturedGrime.length === N * N ? Math.min(1, Math.max(0.92, 1 - (241 - capturedGrime[i]) / 241 * 1.5)) : 1;   // the overlay is ~241 grey: its streaks x1.5, never below 0.92
    const shade = (1 - 0.16 * (1 - ao)) * gm, S0 = ((y * 2) * BIG + x * 2) * 4, lo = Math.min(capturedRgba[S0], capturedRgba[S0 + 1], capturedRgba[S0 + 2]), white = 1 - 0.115 * Math.min(1, Math.max(0, (lo - 150) / 70));   // aircraft white reflects about 75 % of the light, not 92 %: brighter, sun and sky both clip and the hull loses its shape
    for (let q = 0; q < 4; q++) { const o = ((y * 2 + (q >> 1)) * BIG + x * 2 + (q & 1)) * 4; for (const [k, t] of [[0, 92], [1, 84], [2, 72]]) capturedRgba[o + k] = Math.round((capturedRgba[o + k] * shade * white) * (1 - gr) + t * gr); }
  }
}

const paint8 = capturedRgba; capturedRgba = Buffer.alloc(4096 * 4096 * 4, 255);   // half size, for the preview DDS and the surface map
for (let y = 0; y < 4096; y++) for (let x = 0; x < 4096; x++) { const a = (y * 2 * BIG + x * 2) * 4, b = a + BIG * 4, o = (y * 4096 + x) * 4; for (let k = 0; k < 3; k++) capturedRgba[o + k] = (paint8[a + k] + paint8[a + 4 + k] + paint8[b + k] + paint8[b + 4 + k] + 2) >> 2; }

const texDir = join(simDir, 'texture');
mkdirSync(texDir, { recursive: true });
const ddsPath = join(texDir, 'EMB120_LIVERY.PNG.DDS');
const ddsBuf = encodeDxt1FromRgba(capturedRgba, 4096);
writeFileSync(ddsPath, ddsBuf);
writeFileSync(`${ddsPath}.json`, JSON.stringify({
  Version: 2,
  SourceFileDate: 133688302360000000,
  Flags: ['FL_BITMAP_COMPRESSION', 'FL_BITMAP_MIPMAP'],
}));

if (previewDir) {
  mkdirSync(previewDir, { recursive: true });
  writeRgbPngFromRgba(join(previewDir, 'livery.png'), paint8, BIG, capturedMask && capturedMask.length === BIG * BIG ? capturedMask.map((v) => 255 - v) : null);
}

// Normal map and metal-rough-AO map from the relief pass [the Tu-154's own split: seams and rivets in the normal, not the colour]
if (!capturedHeight || capturedHeight.length !== 4096 * 4096) throw new Error(`Expected 16777216 height bytes, got ${capturedHeight ? capturedHeight.length : 0}`);
if (previewDir) {
  const N = 4096, h0 = capturedHeight, h = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {   // a 3x3 blur softens the hard 1-px edges into bevels
    let a = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = Math.min(N - 1, Math.max(0, x + dx)), yy = Math.min(N - 1, Math.max(0, y + dy)); a += h0[yy * N + xx] * (dx || dy ? (dx && dy ? 1 : 2) : 4); }
    h[y * N + x] = a / 16;
  }
  const gl = Buffer.alloc(N * N * 4), dx = Buffer.alloc(N * N * 4), comp = Buffer.alloc(N * N * 4), k = 0.022;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, hl = h[y * N + Math.max(0, x - 1)], hr = h[y * N + Math.min(N - 1, x + 1)], hu = h[Math.max(0, y - 1) * N + x], hd = h[Math.min(N - 1, y + 1) * N + x];
    // sheets between frames and stringers: under a degree, enough for the reflection to waver; dithered, as a degree is only two steps of the map
    const sk = skinAtPx(x, y), wv = sk && sk.z < 5.85 ? 0.011 * Math.min(1, (5.85 - sk.z) / 0.5) * Math.min(1, Math.max(0, (1.45 - sk.v) / 0.2)) * Math.min(1, Math.max(0, (sk.v + 1.2) / 0.2)) : 0, dith = wv ? (Math.random() - 0.5) / 127 : 0;
    const wx = wv ? wv * (Math.sin(sk.z * 13.9 + 1.3 * Math.sin(sk.v * 5.1)) + 0.5 * Math.sin(sk.z * 7.3 + sk.v * 3.1)) + dith : 0, wy = wv ? wv * (Math.sin(sk.v * 27 + 1.1 * Math.sin(sk.z * 3.7)) + 0.4 * Math.sin(sk.v * 11 + sk.z * 2.3)) + (Math.random() - 0.5) / 127 : 0;
    const sx = (hr - hl) * 0.5 * k + wx, sy = (hd - hu) * 0.5 * k + wy, l = 1 / Math.hypot(sx, sy, 1);
    const nx = -sx * l, ny = sy * l, nz = l;   // OpenGL: green is up the image
    gl[i * 4] = dx[i * 4] = Math.round((nx * 0.5 + 0.5) * 255); gl[i * 4 + 1] = Math.round((ny * 0.5 + 0.5) * 255); dx[i * 4 + 1] = 255 - gl[i * 4 + 1]; gl[i * 4 + 2] = dx[i * 4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
    gl[i * 4 + 3] = dx[i * 4 + 3] = 255;
    // AO darkens the grooves; roughness and metal by surface: gloss paint, nacelle paint, rubber boots (raised), window glass (sunk and dark)
    const H0 = h0[i], r = capturedRgba[i * 4], g = capturedRgba[i * 4 + 1], b = capturedRgba[i * 4 + 2], L = 0.3 * r + 0.59 * g + 0.11 * b;
    const nac = y >= 3600, boot = H0 >= 150 && H0 <= 190 && L < 60, glass = H0 >= 92 && H0 <= 108 && L < 70 && !nac;
    const rough = boot ? 0.72 : glass ? 0.03 : nac ? 0.32 : (sk ? 0.13 + 0.06 * sheetOf(sk.z, sk.v) + 0.9 * SOIL[i] : 0.20) + 0.10 * Math.max(0, (215 - L) / 215) * (L > 120 ? 1 : 0);
    const metal = boot || glass ? 0 : nac ? 0.20 : 0;   // paint is no metal: at 0.06 the white went chalky
    comp[i * 4] = Math.round(255 * Math.max(0.2, (1 - Math.max(0, 128 - h[i]) / 128 * 0.9) * (0.25 + 0.75 * AO[i] / 255))); comp[i * 4 + 1] = Math.round(255 * Math.min(1, rough + 0.45 * GRIME[i])); comp[i * 4 + 2] = Math.round(255 * metal); comp[i * 4 + 3] = 255;
  }
  writeRgbPngFromRgba(join(previewDir, 'livery_norm.png'), gl, N);
  writeRgbPngFromRgba(join(previewDir, 'livery_norm_dx.png'), dx, N);
  writeRgbPngFromRgba(join(previewDir, 'livery_comp.png'), comp, N);
}

console.log(`Generated 8192x8192 ${blank ? 'blank' : 'Passaredo PT-SLE'} Livery: DDS ${(ddsBuf.length / 1024 / 1024).toFixed(2)} MiB` + (previewDir ? ' + _preview/livery.png' : ''));
