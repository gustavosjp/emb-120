// Drawing kit of the liveries (runs in the page of draw.mjs). Everything is in metres of the airplane, z forward and y up, so one drawing serves both sides
// and only mirrors its shapes: text and flags are always set left to right. Places of the sheet: tools/generate-livery.mjs, UV charts: tools/apply-tripo-model.mjs.
const cv = document.getElementById('cv'), ctx = cv.getContext('2d'); ctx.scale(2, 2);   // drawn in units of 4096, comes out at 8192
const WHITE = '#f3f5f7', M = 192;
let METAL = '#e3e6e9', MIRROR = '#eceef0';   // bare metal, see draw.mjs
const FOOT = [[-3.62, 1.47], [-5.1, 1.45], [-6.1, 1.42], [-7.1, 1.33], [-7.6, 1.25], [-8.1, 1.12], [-8.6, 1.0], [-9.1, 0.90], [-9.6, 0.80], [-10.2, 0.64]];   // where fin and fuselage meet, as painted
const AFT = (y) => -9.985 - (y - 1.05) * 0.4133;   // trailing edge of the rudder
class Chart {
  constructor(x, y, w, h, pt, k) { Object.assign(this, { x, y, w, h, pt, k }); }
  on(f) { ctx.save(); ctx.beginPath(); ctx.rect(this.x, this.y, this.w, this.h); ctx.clip(); f(this); ctx.restore(); return this; }
  path(P, close = true) { ctx.beginPath(); P.forEach((p, i) => { const a = this.pt(p[0], p[1]); if (!i) ctx.moveTo(...a); else if (p.length === 6) ctx.bezierCurveTo(...this.pt(p[0], p[1]), ...this.pt(p[2], p[3]), ...this.pt(p[4], p[5])); else ctx.lineTo(...a); }); if (close) ctx.closePath(); return this; }
  fill(P, c) { this.path(P); ctx.fillStyle = c; ctx.fill(); return this; }
  line(P, c, w) { this.path(P, false); ctx.strokeStyle = c; ctx.lineWidth = w * this.k; ctx.lineJoin = 'round'; ctx.stroke(); return this; }
  all(c) { ctx.fillStyle = c; ctx.fillRect(this.x, this.y, this.w, this.h); return this; }
  grad(a, b, stops) { const g = ctx.createLinearGradient(...this.pt(...a), ...this.pt(...b)); stops.forEach(([t, c]) => g.addColorStop(t, c)); return g; }
  /** Closed smooth shape through points (Catmull-Rom). */
  blob(P, c) { this.path(smooth(P, true)); ctx.fillStyle = c; ctx.fill(); return this; }
  /** Text centred at (z, y), capitals `h` metres high, stretched to `w` metres when given, leaning forward by `skew`; it always reads left to right. */
  text(s, z, y, h, { w, font = 'Arial', weight = 700, color = '#1a1c20', skew = 0, space = 0, small = 0, rot = 0, colors } = {}) {
    ctx.save(); const [x, q] = this.pt(z, y); ctx.translate(x, q); ctx.rotate(rot); ctx.fillStyle = color; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.font = `${weight} 200px "${font}"`; const cap = ctx.measureText('H').actualBoundingBoxAscent / 200, px = (h * this.k) / cap; let runs = [[s, 1]];
    if (small) runs = [...s].map((c) => [c.toUpperCase(), c === c.toUpperCase() && c !== ' ' ? 1 : small]);   // small capitals
    if (colors) runs = colors.map(([t, col]) => [t, 1, col]);   // several colours in one text: [[part, colour], ...]
    const f = (k) => { ctx.font = `${weight} ${px * k}px "${font}"`; ctx.letterSpacing = space * this.k + 'px'; };
    let tot = 0; for (const [t, k] of runs) { f(k); tot += ctx.measureText(t).width; } tot -= space * this.k;
    const sx = w ? (w * this.k) / tot : 1; ctx.transform(sx, 0, -skew, 1, 0, 0); let X = -tot / 2; for (const [t, k, col] of runs) { f(k); if (col) ctx.fillStyle = col; ctx.fillText(t, X, (h * this.k) / 2); X += ctx.measureText(t).width; } ctx.restore(); return this;
  }
  /** Brush strokes in a box of their own: map(px, py) -> [z, y]; every point is [px, py, width]. */
  brush(strokes, map, c, k) { ctx.fillStyle = c; for (const S of strokes) { const P = smooth(S, false, 24).map((p) => [...this.pt(...map(p[0], p[1])), Math.max(0.35, p[2] * k * this.k / 2)]);
    for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.6)); for (let j = 0; j <= n; j++) { const t = j / n; ctx.beginPath(); ctx.arc(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, 0, 7); ctx.fill(); } } } return this; }
  frame(z, y, w, h, r, c, lw) { const [a, b] = this.pt(z, y); ctx.beginPath(); ctx.roundRect(a - w * M / 2, b - h * M / 2, w * M, h * M, r * M); ctx.strokeStyle = c; ctx.lineWidth = lw * M; ctx.stroke(); return this; }
  flag(z, y, w = 0.30, box) { const [x, q] = this.pt(z, y), W = w * this.k, H = W * 0.7; ctx.save(); ctx.translate(x, q); if (box) { ctx.fillStyle = box; ctx.fillRect(-W / 2 - 1.5, -H / 2 - 1.5, W + 3, H + 3); }
    ctx.fillStyle = '#009b3a'; ctx.fillRect(-W / 2, -H / 2, W, H); ctx.beginPath(); const u = W / 20; ctx.moveTo(0, -H / 2 + 1.7 * u); ctx.lineTo(W / 2 - 1.7 * u, 0); ctx.lineTo(0, H / 2 - 1.7 * u); ctx.lineTo(-W / 2 + 1.7 * u, 0); ctx.closePath(); ctx.fillStyle = '#fedf00'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 3.5 * u, 0, 7); ctx.fillStyle = '#002776'; ctx.fill(); ctx.clip(); ctx.beginPath(); ctx.arc(-2 * u, 7 * u, 8.25 * u, 0, 7); ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.5 * u; ctx.stroke(); ctx.restore(); return this; }
}
function smooth(P, closed, n = 14) { const L = P.length, at = (i) => (closed ? P[(i + L) % L] : P[Math.min(L - 1, Math.max(0, i))]), out = []; for (let i = 0; i < (closed ? L : L - 1); i++) for (let j = 0; j < n; j++) { const t = j / n, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))); } if (!closed) out.push(P[L - 1]); return out; }
const SIDE = { L: new Chart(0, 20, 4096, 1175, (z, y) => [80 + (8.65 - z) * M, 36 + (4.32 - y) * M], M), R: new Chart(0, 1200, 4096, 1190, (z, y) => [80 + (z + 11.85) * M, 1216 + (4.32 - y) * M], M) };
SIDE.L.port = true;
const KW = 2980 / 19.9, WING = { U: new Chart(70, 2410, 2980, 560, (x, z) => [70 + (9.95 - x) * KW, 2410 + (1.64 - z) * KW], KW), D: new Chart(70, 3010, 2980, 560, (x, z) => [70 + (x + 9.95) * KW, 3010 + (1.64 - z) * KW], KW) };
const KN = 1940 / 4.77, KV = 450 / 1.84, NAC = { L: new Chart(70, 3610, 1940, 450, (z, y) => [70 + (2.45 - z) * KN, 3610 + (0.46 - y) * KV], KV), R: new Chart(2080, 3610, 1940, 450, (z, y) => [2080 + (z + 2.32) * KN, 3610 + (0.46 - y) * KV], KV) };
const HT = { U: new Chart(3094, 2404, 1002, 392, null, 1), D: new Chart(3094, 2824, 1002, 392, null, 1) };
const both = (f) => { SIDE.L.on(f); SIDE.R.on(f); }, nac = (f) => { NAC.L.on(f); NAC.R.on(f); };
/** Text on a nacelle: its chart is stretched along the airplane, so letters are squeezed back. */
const nacText = (c, s, z, y, h, o) => { ctx.save(); const [x, q] = c.pt(z, y); ctx.translate(x, q); ctx.scale(KN / KV, 1); ctx.translate(-x, -q); c.text(s, z, y, h, o); ctx.restore(); };
const fin = (c, col, down = 0) => c.fill([...FOOT.map(([z, y]) => [z, y - down]), [-12, 0.6 - down], [-12, 4.4], [-3.62, 4.4]], col);
const cap = (c, col = WHITE) => c.fill([[-9.52, 3.92], [-12, 3.92], [-12, 4.4], [-9.52, 4.4]], col);
const exits = (c, col, w = 0.012, door) => { c.frame(0.24, 0.39, 0.57, 0.85, 0.10, col, w); if (!c.port) c.frame(-1.77, 0.13, 0.50, 1.25, 0.09, col, w); else if (door) c.frame(3.655, 0.275, 1.01, 1.79, 0.17, col, w); };
const plate = (c, s) => { const [x, y] = c.pt(6.38, -1.29); ctx.fillStyle = '#f5f7f9'; ctx.fillRect(x - 34, y - 16, 68, 32); ctx.strokeStyle = '#7e8690'; ctx.lineWidth = 1.5; ctx.strokeRect(x - 34, y - 16, 68, 32); c.text(s, 6.38, -1.29, 0.095, { color: '#22262b' }); };
const wings = (reg, col, o = {}) => { const [a, b] = reg.split('-'), h = 0.42; WING.U.on((c) => { c.text(a + '-', 7.35, -0.58, h, { color: col, rot: -0.04, ...o }); c.text(b, -7.35, -0.58, h, { color: col, rot: 0.04, ...o }); }); WING.D.on((c) => c.text(reg, 6.95, -0.58, h * 0.88, { color: col, rot: 0.04, ...o })); };
const base = (body = WHITE, nacelle = body, wing = WHITE, tail = WHITE) => { ctx.fillStyle = body; ctx.fillRect(0, 0, 4096, 4096); both((c) => c.all(body)); WING.U.all(wing); WING.D.all(wing); HT.U.all(tail); HT.D.all(tail); nac((c) => c.all(nacelle)); };
const brasilia = (c, z, y, col = '#3a3f47') => { c.text('EMB120', z + (c.port ? 0.2 : -0.2), y, 0.05, { weight: 400, color: col, w: 0.34 }); c.text('Brasilia', z - (c.port ? 0.2 : -0.2), y, 0.065, { font: 'Arial Black', weight: 400, color: col, w: 0.38, skew: 0.2 }); };
