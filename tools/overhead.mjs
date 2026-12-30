// Overhead panel and circuit breakers of the EMB-120, v0.8. Positions and legends read off the owner's photos
//, cross-checked with the face-on colour of his textured overhead model.
// Four columns of 170 mm; v+ is aft, so the legends read upright looking up from the seats. Annunciators are blank, as in the
// photos (their legends only show when lit). Levers rest in the positions of the photos (power off).
// Legends that the photos do not resolve are marked (?) in the comments.
import { BREAKERS, LAST, NUMBERS, BOARD, boardHalf } from './breakers.mjs';
import { rectL, circL, octL } from './lib/solid.mjs';
import { uvOf as C } from './lib/palette.mjs';
import { toG } from './dims.mjs';

const FONT = 'Arial, Helvetica, sans-serif', WHITE = '#e4e7e5', GREY = '#46535e', BLUE = '#43535e', LINE = '#ced3d3', R2D = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;

/** Round gauges as drawn, in the order of their cells on the page OVH. */
export const GAUGES = [];
/** Switches that move: { id, u, v, w, make(S), axis, deg } drawn in their middle (toggles) or 12 o'clock (knobs) position; make-cockpit.mjs turns each into
 * a node of its own, animated through deg. axis u = tips up and down the panel, v = sideways, w = turns clockwise, lid = guard hinged at its aft edge. */
export const SWITCHES = [];
/** Annunciators that light: { id, u, v, bw, bh }, see instruments/src/units/ovhmap.ts. */
export const ANNS = [];
/** Footprints of the fixed round parts and knobs { u, v, r }: tools/check-legends.mjs keeps the legends clear of them. */
export const FOOT = [];
const TILT = [-20, 0, 20];
export function drawOverhead(o, brk, svg, hsvg, extraFace) {
  const W0 = 0.0030;   // panel plates stand 3 mm proud of the frame
  o.rect(o.u0, o.v0, o.u1, o.v1, '#25282a', { r: 0 });
  // the smallest legends are drawn larger than on the aircraft, so they can be read on a screen [Gustavo, 21/12/2026]
  const big = (h) => (h < 0.0024 ? Math.min(0.0024, h * 1.22) : h), tx = (u, v, t, h = 0.0024, opt = {}) => o.text(u, v, t, big(h), { font: FONT, weight: 600, col: WHITE, ...opt });

  // ---- panel helper: positions as fractions of the panel, from its top left corner ----
  const colW = 0.1695, U0 = (i) => -0.3445 + i * 0.1731;
  const panel = (col, top, h, bg = GREY) => {
    const u0 = U0(col), u1 = u0 + colW, v1 = o.v1 - 0.002 - top, v0 = v1 - h;
    o.sub(u0, v0, u1, v1, null, { col: bg, screws: false });
    const X = (f) => u0 + colW * f, Y = (f) => v1 - h * f, q = { X, Y, bg, h };
    q.tx = (x, y, t, hh, opt) => { const l = t.split('|'); l.forEach((s, i) => tx(X(x), Y(y) + ((l.length - 1) / 2 - i) * big(hh || 0.0024) * 1.34, s, hh, opt)); };
    q.L = (x, y, t, hh) => q.tx(x, y, t, hh, { anchor: 'start' });
    q.Rt = (x, y, t, hh) => q.tx(x, y, t, hh, { anchor: 'end' });
    /** Rounded white outline through fractional points (two = opposite corners), interrupted by its title. */
    q.box = (pts, title = null, tf = 0.5, th = 0.0031, r = 0.0052) => {
      const P = (pts.length === 2 ? [[pts[0][0], pts[0][1]], [pts[1][0], pts[0][1]], [pts[1][0], pts[1][1]], [pts[0][0], pts[1][1]]] : pts).map(([x, y]) => o.px(X(x), Y(y))), n = P.length, R = r * o.ppm;
      let d = '';
      P.forEach((p, i) => {
        const a = P[(i + n - 1) % n], b = P[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.min(R, la / 2, lb / 2);
        const s = [0, 1].map((j) => p[j] + ((a[j] - p[j]) * k) / la), e = [0, 1].map((j) => p[j] + ((b[j] - p[j]) * k) / lb); d += `${i ? 'L' : 'M'}${s} Q${p} ${e} `;
      });
      svg.push(`<path d="${d}Z" fill="none" stroke="${LINE}" stroke-width="${0.00055 * o.ppm}"/>`);
      if (title) q.title(tf, pts[0][1], title, th);
    };
    q.title = (x, y, t, th = 0.0031) => {
      const l = t.split('|'), w = Math.max(...l.map((s) => s.length)) * th * 0.50 + 0.0022;
      o.rect(X(x) - w, Y(y) - 0.0011, X(x) + w, Y(y) + 0.0011, bg, { r: 0 }); l.forEach((s, i) => tx(X(x), Y(y) - i * th * 1.36, s, th, { weight: 600 }));
    };
    q.ln = (...p) => { for (let i = 0; i < p.length - 2; i += 2) o.line(X(p[i]), Y(p[i + 1]), X(p[i + 2]), Y(p[i + 3]), LINE, 0.0005); };
    /** Bracket under a pair of lights with its name in the middle. */
    q.brk = (x0, x1, y, t) => {
      const d = 0.0016 / h, w = t.length * 0.0022 * 0.50 + 0.0012, m = (X(x0) + X(x1)) / 2;
      q.ln(x0, y - d, x0, y, x1, y, x1, y - d); o.rect(m - w, Y(y) - 0.001, m + w, Y(y) + 0.001, bg, { r: 0 }); tx(m, Y(y), t, 0.0022);
    };
    q.s = (x, y, r = 0.0025) => {
      o.circle(X(x), Y(y), r * 1.5, '#1a1c1d'); o.circle(X(x), Y(y), r, '#33373a', '#6a7073', 0.0003); o.hcirc(X(x), Y(y), r * 1.5, 70); o.hcirc(X(x), Y(y), r, 104);
      o.circle(X(x), Y(y), r * 0.42, '#0b0c0d'); o.hcirc(X(x), Y(y), r * 0.42, 40);
    };
    q.hole = (x, y, r = 0.0040) => { o.circle(X(x), Y(y), r, '#0a0b0c', '#7b8184', 0.0004); o.hcirc(X(x), Y(y), r, 20); };
    q.A = (x, y, opt) => ann(X(x), Y(y), opt);
    q.T = (x, y, kind, opt) => tog(X(x), Y(y), kind, opt);
    q.fer = (x, y) => ferrule(X(x), Y(y));
    q.pb = (x, y, r) => pbtn(X(x), Y(y), r);
    q.K = (x, y, a, marks, r, node, deg) => ptr(X(x), Y(y), a, marks, r, node, deg);
    q.IK = (x, y, a, r, node, deg) => iknob(X(x), Y(y), a, r, node, deg);
    q.CV = (x, y, striped, node) => cover(X(x), Y(y), striped, node);
    q.G = (x, y, kind, lug) => gauge(X(x), Y(y), kind, lug);
    return q;
  };

  // ---- hardware ----
  const ann = (u, v, { bw = 0.0236, bh = 0.0132, id } = {}) => {
    if (!id) throw new Error(`annunciator without id at ${u}, ${v}`); ANNS.push({ id, u, v, bw, bh });
    o.rect(u - bw / 2 - 0.0009, v - bh / 2 - 0.0009, u + bw / 2 + 0.0009, v + bh / 2 + 0.0009, '#08090a', { r: 0.0007 });
    o.rect(u - bw / 2 + 0.0005, v - bh / 2 + 0.0005, u + bw / 2 - 0.0005, v + bh / 2 - 0.0005, '#1b1e22', { r: 0.0006 });
    o.rect(u - bw / 2 + 0.0016, v - bh / 2 + 0.0016, u + bw / 2 - 0.0016, v + bh / 2 - 0.0016, '#23272c', { r: 0.0004, stroke: '#3b4046', sw: 0.0003 });
    o.add((S) => {
      const L = (a, r) => rectL(u - bw / 2 - a, v - bh / 2 - a, u + bw / 2 + a, v + bh / 2 + a, r, 1);
      S.gloss.bezel(o.F, L(0.0008, 0.0008), L(-0.0003, 0.0005), W0 - 0.001, W0 + 0.0042, 0.0004, -W0, C('ckBlack'));
      S.tex.prism(o.F, L(-0.0004, 0.0005), W0 - 0.001, W0 + 0.0056, 0.0006, o.uv(u - bw / 2 + 0.0008, v - bh / 2 + 0.0008), { top: o.uv });
    });
  };
  // slim and short, as in the owner's photo of the real overhead: they used to hide the legends under them
  const SLIM = 0.74;
  /** Toggle switch. kind: bat (slim), ball (heavy, domed), lock (pull to unlock, conical), cyl (flat), pad (wide oval, LANDING LIGHTS); boot = coloured seal. */
  const tog = (u, v, kind = 'bat', { up = false, mid = false, boot = null, node = null, side = false } = {}) => {
    o.circle(u, v, 0.0060, '#191b1c'); o.hcirc(u, v, 0.0057, 84);
    const seat = (S) => {
      const F = o.F, w = W0;
      S.gloss.bezel(F, circL(u, v, 0.0054, 3), circL(u, v, 0.0039, 3), w - 0.001, w + 0.0020, 0.0005, -w, C('ckBlack'));
      S.gloss.lathe(F, u, v, [[0.0040, w], [0.0035, w + 0.0014], [0.0020, w + 0.0028]], C(boot || 'ckBlack'), { seg: 18, smooth: true });
    };
    const lever = (S) => {
      const F = o.F, L = { bat: 0.0170, ball: 0.0165, lock: 0.0195, cyl: 0.0190, pad: 0.0170 }[kind], dv = mid || node ? 0 : (up ? 0.36 : -0.36) * L, w = W0;
      const tube = (q, col, m = S.metal) => m.tube(q.map(([t]) => F.at(u, v + dv * t, w + 0.0005 + L * t)), q.map((x) => x[1] * SLIM), C(col), 14);
      if (kind === 'bat') { tube([[0.05, 0.0016], [0.55, 0.0020], [0.80, 0.0024], [0.86, 0.0025]], 'ckNickel'); tube([[0.84, 0.0026], [0.93, 0.0029], [1.0, 0.0025]], 'ckChrome'); }
      if (kind === 'ball') { tube([[0.05, 0.0022], [0.40, 0.0025]], 'ckNickel'); tube([[0.38, 0.0034], [0.50, 0.0041], [0.82, 0.0045], [0.93, 0.0040], [1.0, 0.0026]], 'ckChrome'); }
      if (kind === 'lock') { tube([[0.05, 0.0022], [0.50, 0.0025]], 'ckNickel'); tube([[0.46, 0.0031], [0.66, 0.0035]], 'ckNickel'); tube([[0.65, 0.0034], [0.72, 0.0046], [0.84, 0.0046], [1.0, 0.0017]], 'ckChrome'); }
      if (kind === 'cyl') { tube([[0.05, 0.0021], [0.62, 0.0024]], 'ckNickel'); tube([[0.60, 0.0040], [0.62, 0.0044], [0.97, 0.0044], [0.985, 0.0040]], 'ckChrome'); }
      // wide oval paddle across a slim chrome shaft, three pale dots in a row on its end
      if (kind === 'pad') {
        const at = (z) => w + 0.0005 + z, oval = (d) => { const a = 0.0074 - d, b = 0.0048 - d, r = Math.min(b, 0.0044 - d * 0.6); return rectL(u - a, v - b, u + a, v + b, r, 6)(0); };
        tube([[0.05, 0.0021], [0.30, 0.0023]], 'ckChrome'); tube([[0.28, 0.0027], [0.62, 0.0036]], 'ckBlack', S.gloss);
        S.gloss.prism(F, oval, at(0.0095), at(0.0168), 0.0011, C('ckKnob'), { round: 3, bottom: true });
        for (const x of [-0.0036, 0, 0.0036]) S.paint.lathe(F, u + x, v, [[0.00105, at(0.0164)], [0.00105, at(0.0170)], [0.0008, at(0.0172)]], C('ckWhite'), { seg: 14 });
      }
    };
    o.add(seat); if (node) SWITCHES.push({ id: node, u, v, w: W0, make: lever, axis: side ? 'v' : 'u', deg: TILT }); else o.add(lever);
  };
  /** Push button down a deep grey ferrule. */
  const ferrule = (u, v) => {
    FOOT.push({ u, v, r: 0.0114 });
    o.circle(u, v, 0.0120, '#2a2d2f');
    o.add((S) => {
      const F = o.F, w = W0;
      S.paint.bezel(F, circL(u, v, 0.0114, 9), circL(u, v, 0.0088, 9), w - 0.001, w + 0.0150, 0.0009, -(w - 0.002), C('ckFer'), { inner: C('ckFrame') });
      S.gloss.lathe(F, u, v, [[0.0090, w - 0.002], [0.0078, w + 0.0040], [0.0066, w + 0.0050], [0.0046, w + 0.0042]], C('ckBlack'), { seg: 30 });
    });
  };
  const pbtn = (u, v, r = 0.0056) => FOOT.push({ u, v, r: r * 1.18 }) && o.add((S) => {
    const F = o.F, w = W0;
    S.gloss.lathe(F, u, v, [[r * 1.18, w - 0.001], [r * 1.18, w + 0.0016], [r * 1.04, w + 0.0024]], C('ckBezel'), { seg: 30 });
    S.gloss.lathe(F, u, v, [[r * 0.96, w + 0.001], [r * 0.94, w + 0.0082], [r * 0.78, w + 0.0092]], C('ckBlack'), { seg: 30 });
  });
  const turned = (u, v, a) => { const t = -a * R2D; return { at: (x, y, z) => o.F.at(u + x * Math.cos(t) - y * Math.sin(t), v + x * Math.sin(t) + y * Math.cos(t), z) }; };
  /** Pointer knob: round skirt, tall ridge that widens into a flat nose past the skirt on the far side, and the index: a white line in a
   * black band from the rim, at the mark, up over the ridge. a = degrees clockwise from 12 of the index. */
  const ptr = (u, v, a, marks = [], r = 0.0102, node = null, deg = null) => {
    FOOT.push({ u, v, r });
    if (node) a = 0;
    marks.forEach(([q, m, dy = 0]) => {
      const s = Math.sin(q * R2D), c = Math.cos(q * R2D); o.line(u + (r + 0.0010) * s, v + (r + 0.0010) * c, u + (r + 0.0032) * s, v + (r + 0.0032) * c, WHITE, 0.0012);
      if (m) tx(u + (r + 0.0052 + m.length * 0.0009) * s, v + (r + 0.0060) * c + dy, m, 0.0022);
    });
    const make = (S) => {
      const F = o.F, w = W0, K = turned(u, v, a), I = C('ckWiper'), H = Math.min(1, r / 0.0084);   // the small ones are lower too
      S.gloss.lathe(F, u, v, [[r, w - 0.001], [r, w + 0.0050 * H], [r * 0.95, w + 0.0066 * H], [r * 0.80, w + 0.0082 * H], [r * 0.45, w + 0.0092 * H]], I, { seg: 44, smooth: true });
      const TOP = [[0.94, 0.0070], [0.70, 0.0118], [0.35, 0.0165], [-0.10, 0.0196], [-0.60, 0.0212], [-1.32, 0.0206]].map(([y, z]) => [y, z * H]), hgt = (y) => { const t = y / r; for (let i = 0; i < TOP.length - 1; i++) { const [p, z] = TOP[i], [q, k] = TOP[i + 1]; if (t >= q) return lerp(z, k, Math.min(1, Math.max(0, (p - t) / (p - q)))); } return TOP[TOP.length - 1][1]; };
      // sections from the index end to the nose: half widths at the foot and at the top, both x r
      const SEC = [[0.94, 0.30, 0.16], [0.70, 0.46, 0.24], [0.35, 0.60, 0.33], [-0.10, 0.70, 0.40], [-0.60, 0.72, 0.44], [-1.05, 0.60, 0.42], [-1.32, 0.40, 0.32]];
      const rows = SEC.map(([y, f, t]) => { const z = w + hgt(y * r), b = w + 0.0036 * H, m = lerp(b, z, 0.72); return [[-t, z], [-t * 0.5, z + 0.0004], [t * 0.5, z + 0.0004], [t, z], [lerp(f, t, 0.5), m], [f, b], [-f, b], [-lerp(f, t, 0.5), m]].map(([x, h]) => toG(K.at(x * r, y * r, h))); });
      S.gloss.grid(rows, I); S.gloss.cap([...rows[rows.length - 1]], I); S.gloss.cap([...rows[0]].reverse(), I);
      const band = (hw, lift, col, y0, y1) => { const n = 10, R = []; for (let i = 0; i <= n; i++) { const y = lerp(y0, y1, i / n) * r, z = w + hgt(y) + 0.0004 + lift; R.push([toG(K.at(-hw, y, z)), toG(K.at(hw, y, z))]); } S.paint.grid(R, C(col), false); };
      band(0.00145, 0.00020, 'ckBlack', 0.93, -0.46); band(0.00052, 0.00036, 'ckWhite', 0.92, -0.38);
    };
    if (node) SWITCHES.push({ id: node, u, v, w: W0, make, axis: 'w', deg, ...(r < 0.008 && { hit: [u, v - 0.0005, 0.0085, 0.0085] }) }); else o.add(make);
  };
  /** Pale round fluted knob (temperature, panel light). */
  const iknob = (u, v, a = 0, r = 0.0125, node = null, deg = null) => {
    FOOT.push({ u, v, r });
    if (node) a = 0;
    const make = (S) => {
    const F = o.F, w = W0, I = C('ckBone'), K = turned(u, v, a);
    S.gloss.lathe(F, u, v, [[r, w - 0.001], [r, w + 0.0035], [r * 0.92, w + 0.0050]], I, { seg: 44 });
    S.gloss.lathe(F, u, v, [[r * 0.74, w + 0.0045], [r * 0.68, w + 0.0215]], I, { seg: 32, flutes: 0.10 });
    S.gloss.lathe(F, u, v, [[r * 0.70, w + 0.0210], [r * 0.70, w + 0.0235], [r * 0.60, w + 0.0248]], I, { seg: 36 });
    for (const x of [-0.0011, 0.0011]) S.paint.prism(K, rectL(x - 0.00035, r * 0.05, x + 0.00035, r * 0.56, 0.0001, 1), w + 0.0245, w + 0.0251, 0.0001, C('ckBlack'));
    };
    if (node) SWITCHES.push({ id: node, u, v, w: W0, make, axis: 'w', deg }); else o.add(make);
  };
  /** Hinged switch guard: a strip of worn red (or striped) metal out of a black hinge block, arched
   * over the switch and down to its tip, where the ball of the switch shows through a rectangular window. */
  const cover = (u, v, striped = false, node = null) => {
    FOOT.push({ u, v: v - 0.0022, hw: 0.0076, hh: 0.0168 });
    const hw = 0.0064, v0 = v - 0.0180, v1 = v + 0.0135; o.rect(u - hw - 0.0012, v - 0.0070, u + hw + 0.0012, v1 + 0.0035, '#0d0e0f', { r: 0.001 });
    // the paint of the strip is drawn on the sheet where the strip lies; a plate in the panel's colour hides it there
    const [x0, y0] = o.px(u - hw, v1), k = o.ppm, w = hw * 2 * k, h = (v1 - v0) * k, id = `g${Math.round(x0)}_${Math.round(y0)}`, rnd = (n) => { const q = Math.sin(n * 12.9898 + u * 911 + v * 377) * 43758.5453; return q - Math.floor(q); };
    const per = h * 0.265, bands = striped ? [-3, -2, -1, 0, 1, 2, 3].map((i) => { const y = y0 + i * per + per * 0.30, e = () => (rnd(i * 7 + y) - 0.5) * per * 0.10; return `<path d="M${x0 - 2} ${y + e()} L${x0 + w + 2} ${y + w * 0.80 + e()} v${per * 0.47 + e()} L${x0 - 2} ${y + per * 0.47 + e()} Z" fill="#1d1e20"/>`; }).join('') : '';
    const chips = Array.from({ length: 26 }, (_, i) => { const edge = i % 3 !== 0, x = x0 + (edge ? (rnd(i) < 0.5 ? rnd(i + 50) * 0.07 : 1 - rnd(i + 50) * 0.07) : rnd(i + 50)) * w, y = y0 + rnd(i + 90) * h, q = (edge ? 0.0004 : 0.00022) * k * (0.5 + rnd(i + 130)); return `<ellipse cx="${x}" cy="${y}" rx="${q}" ry="${q * (1 + 2 * rnd(i + 170))}" fill="${striped ? '#8f8a78' : '#c08a80'}" opacity="${0.35 + 0.35 * rnd(i + 210)}"/>`; }).join('');
    svg.push(`<clipPath id="${id}"><rect x="${x0}" y="${y0}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})"><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="${striped ? '#bd8c1c' : '#9a322c'}"/>${bands}<rect x="${x0}" y="${y0 + h * 0.42}" width="${w}" height="${h * 0.20}" fill="${striped ? '#d8b45a' : '#b8625a'}" opacity="0.28"/>${chips}</g>`);
    o.add((S) => {
      S.paint.prism(o.F, rectL(u - hw - 0.0002, v0 - 0.0002, u + hw + 0.0002, v1, 0.0004, 1), W0 - 0.0006, W0 + 0.0004, 0.0001, C('ckOverhead'));
      S.gloss.prism(o.F, rectL(u - hw - 0.0008, v - 0.0060, u + hw + 0.0008, v1 + 0.0032, 0.001, 2), W0 - 0.001, W0 + 0.0026, 0.0005, C('ckBlack'));
      for (const x of [-1, 1]) S.gloss.prism(o.F, rectL(u + x * (hw + 0.0002) - 0.0009, v1 - 0.0105, u + x * (hw + 0.0002) + 0.0009, v1 + 0.0032, 0.0006, 2), W0, W0 + 0.0072, 0.0010, C('ckBlack'));   // cheeks that hold the pin
    });
    const make = (S) => {
      const F = o.F, L = v1 - v0, T = 0.0014, half = (t) => lerp(hw - 0.0004, hw - 0.0011, t);
      const top = (t) => { const P = [[0, 0.0088], [0.12, 0.0112], [0.28, 0.0140], [0.45, 0.0150], [0.62, 0.0141], [0.80, 0.0117], [1, 0.0086]]; let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const [a, b] = [P[i], P[i + 1]], q = (t - a[0]) / (b[0] - a[0]), m = (k) => { const p = P[Math.max(0, k - 1)], n = P[Math.min(P.length - 1, k + 1)]; return (n[1] - p[1]) / (n[0] - p[0]); }, d = b[0] - a[0]; return W0 + (2 * q ** 3 - 3 * q * q + 1) * a[1] + (q ** 3 - 2 * q * q + q) * d * m(i) + (-2 * q ** 3 + 3 * q * q) * b[1] + (q ** 3 - q * q) * d * m(i + 1); };
      /** Piece of the strip between two edges (fractions of the half width) and two stations. */
      const strip = (e0, e1, t0, t1, n) => {
        const ts = Array.from({ length: n + 1 }, (_, i) => lerp(t0, t1, i / n)), X = (e, t) => u + e * half(t), Y = (t) => v1 - L * t, G = (e, t, d) => toG(F.at(X(e, t), Y(t), top(t) - d)), side = o.uv(u + 0.8 * hw, v1 - (striped ? 0.02 : 0.5) * L);
        S.tex.grid(ts.map((t) => [G(e0, t, 0), G(e1, t, 0)]), (i, q) => o.uv(X(q ? e1 : e0, ts[i]), Y(ts[i])), false);
        S.tex.grid(ts.map((t) => [G(e1, t, T), G(e0, t, T)]), side, false);
        S.tex.grid(ts.map((t) => [G(e0, t, T), G(e0, t, 0)]), side, false); S.tex.grid(ts.map((t) => [G(e1, t, 0), G(e1, t, T)]), side, false);
        S.tex.cap([G(e0, t1, 0), G(e0, t1, T), G(e1, t1, T), G(e1, t1, 0)], side); S.tex.cap([G(e1, t0, 0), G(e1, t0, T), G(e0, t0, T), G(e0, t0, 0)], side);
      };
      const a = 0.60, b = 0.90; strip(-1, 1, 0, a, 14); strip(-1, -0.52, a, b, 5); strip(0.52, 1, a, b, 5); strip(-1, 1, b, 1, 2);
      S.gloss.prism(F, rectL(u - hw + 0.0010, v1 - 0.0048, u + hw - 0.0010, v1 + 0.0022, 0.0012, 3), W0 + 0.0030, W0 + 0.0092, 0.0012, C('ckBlack'));   // hinge block
      S.metal.tube([F.at(u - hw - 0.0010, v1 - 0.0010, W0 + 0.0050), F.at(u + hw + 0.0010, v1 - 0.0010, W0 + 0.0050)], 0.0011, C('ckSteel'), 10);
    };
    // the guard turns about its aft edge; the switch under it is a short toggle whose ball shows in the window of the guard
    SWITCHES.push({ id: `${node}_LID`, u, v: v1 - 0.0010, w: W0 + 0.0050, make, axis: 'lid', deg: [0, 100], hit: [u, v + 0.009, 0.0078, 0.0065] });
    SWITCHES.push({ id: node, u, v: v - 0.0035, w: W0, axis: 'u', deg: TILT, hit: [u, v - 0.009, 0.0078, 0.0085], make: (S) => S.metal.tube([[0.002, 0.0015], [0.0095, 0.0016], [0.0115, 0.0022], [0.0135, 0.0025], [0.0150, 0.0017]].map(([z]) => o.F.at(u, v - 0.0035, W0 + z)), [0.0015, 0.0016, 0.0022, 0.0025, 0.0017], C('ckChrome'), 14) });
  };

  // ---- two-inch round gauges with the clamp lug beside them ----
  const gauge = (u, v, kind, lug = 45) => {
    GAUGES.push({ kind, u, v, r: 0.0208 });
    const r = 0.0208, k = o.ppm, pol = (a, q, c = [u, v]) => [c[0] + q * Math.sin(a * R2D), c[1] + q * Math.cos(a * R2D)];
    const gt = (p, t, h, opt = {}) => o.text(p[0], p[1], t, h, { font: FONT, weight: 500, col: '#eceee8', ...opt });
    const arc = (a, b, q, col, w, c) => { let d = ''; for (let i = 0; i <= 20; i++) d += `${i ? 'L' : 'M'}${o.px(...pol(lerp(a, b, i / 20), q, c))}`; svg.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${w * k}"/>`); };
    const needle = (a, q0, q1, c, w = 0.0021, col = '#efe9cf') => {
      const tip = pol(a, q1, c), tail = pol(a, q0, c), b = pol(a, q1 * 0.62, c), n = [w * Math.cos(a * R2D), -w * Math.sin(a * R2D)];
      svg.push(`<polygon points="${[tip, [b[0] + n[0], b[1] + n[1]], tail, [b[0] - n[0], b[1] - n[1]]].map((z) => o.px(...z)).join(' ')}" fill="${col}"/>`);
    };
    const lu = pol(lug, r + 0.0062); o.circle(u, v, r + 0.0035, '#2b2e30'); o.circle(lu[0], lu[1], 0.0054, '#131415'); o.circle(u, v, r + 0.0002, '#0b0c0e');
    const G = '#2f9a55', Yl = '#d9b12a', Rd = '#c5322a';
    if (kind === 'batt' || kind === 'egt' || kind === 'rpm') {
      const [n, mj, mn, lab, a0] = { batt: [80, 10, 5, [0, 40, 80], -128], egt: [10, 1, 0.2, [2, 4, 6, 8, 10], -130], rpm: [120, 10, 5, [0, 20, 40, 60, 80, 100, 120], -125] }[kind], A = (x) => lerp(a0, -a0, x / n);
      const bands = { batt: [[20, 57, G], [57, 68, Yl], [68, 80, Rd]], egt: [[0, 6.6, '#57a86e'], [6.6, 7.1, Yl], [7.1, 7.5, Rd]], rpm: [[95, 104, G], [104, 109, Yl], [109, 111, Rd]] }[kind];
      for (const [a, b, c] of bands) arc(A(a), A(b), r * 0.865, c, kind === 'egt' ? 0.0020 : 0.0034);
      for (let i = 0; i <= Math.round(n / mn); i++) { const x = i * mn, big = Math.abs(x / mj - Math.round(x / mj)) < 1e-6; o.line(...pol(A(x), r * (big ? 0.74 : 0.82)), ...pol(A(x), r * 0.94), '#f0f1ea', big ? 0.0006 : 0.00035); }
      for (const x of lab) gt(pol(A(x), r * 0.58), String(x), 0.0032);
      if (kind === 'batt') { gt([u, v + r * 0.30], '\u00b0C', 0.0021); gt([u, v + r * 0.12], 'BATT TEMP', 0.0019); } else if (kind === 'egt') { gt([u, v - r * 0.40], 'EGT', 0.0032); gt([u, v - r * 0.62], '\u00b0C X100', 0.0020); } else gt([u, v - r * 0.60], '%RPM', 0.0032);
      o.circle(u, v, r * 0.17, '#202225'); needle(A(0) + 2, r * 0.18, r * 0.86);
    } else {   // two movements side by side: scales on the outer rims, pointers resting at their low ends
      for (const s of [-1, 1]) {
        const c = [u + s * r * 0.20, v], R1 = r * 0.76, A = (f) => s * lerp(128, 38, f);   // f = 0 at the bottom, 1 at the top
        const set = { va: s < 0 ? { n: 25, big: 5, lab: ['', '15', '20', '25', '30', '35'] } : { n: 12, big: 4, lab: ['0', '2', '4', '6'] }, temp: { n: 20, big: 5, lab: ['', '15', '20', '25', '30'] }, qty: { n: 0, lab: [] }, psi: { n: 12, big: 3, lab: ['0', '1', '2', '3', '4'] } }[kind];
        if (kind === 'qty') {
          arc(A(0.16), A(0.98), R1, G, 0.0030, c); arc(A(0.0), A(0.14), R1, Yl, 0.0034, c); gt(pol(A(1.0), R1 * 0.80, c), 'F', 0.0024); gt(pol(A(0.02), R1 * 0.72, c), 'R', 0.0020, { col: Yl });
          for (const f of [0, 0.14, 1]) o.line(...pol(A(f), R1 * 0.90, c), ...pol(A(f), R1 * 1.10, c), '#f0f1ea', 0.0005);
        }
        if (kind === 'psi') arc(A(0.42), A(0.72), R1 * 1.02, Yl, 0.0032, c);
        if (set.n) for (let i = 0; i <= set.n; i++) { const f = i / set.n, b = i % set.big === 0; o.line(...pol(A(f), R1 * (b ? 0.86 : 0.95), c), ...pol(A(f), R1 * 1.10, c), '#f0f1ea', b ? 0.00055 : 0.00035); if (b && set.lab[i / set.big]) gt(pol(A(f), R1 * 0.64, c), set.lab[i / set.big], 0.0023); }
        o.circle(...c, r * 0.11, '#202225'); needle(A(0.03), r * 0.16, R1 * 0.98, c, 0.0017);
        const side = { va: s < 0 ? 'VOLTS' : 'AMPS', temp: s < 0 ? 'CKPT' : 'CABIN', qty: s < 0 ? 'GREEN' : 'BLUE', psi: '' }[kind]; side.split('').forEach((q, i) => gt([u + s * r * 0.13, v - r * 0.16 - i * 0.0021], q, 0.0015, { col: '#c8ccc8' }));
      }
      gt([u, v + r * (kind === 'psi' ? -0.66 : 0.74)], { va: 'DC', temp: '\u00b0C', qty: 'QTY', psi: 'PSI X1000' }[kind], 0.0022);
    }
    o.add((S) => {
      const F = o.F, w = W0, q = pol(lug, r + 0.0062); S.gloss.lathe(F, q[0], q[1], [[0.0052, w - 0.001], [0.0052, w + 0.0030], [0.0046, w + 0.0038]], C('ckBlack'), { seg: 26 }); S.metal.lathe(F, q[0], q[1], [[0.0024, w + 0.0036], [0.0020, w + 0.0046]], C('ckFrame'), { seg: 14 });
      S.gloss.bezel(F, circL(u, v, r + 0.0030, 13), circL(u, v, r + 0.0002, 13), w - 0.001, w + 0.0050, 0.0012, -w - 0.0002, C('ckBezel'), { inner: C('ckBlack') });
    });
  };
  const ONOFF = (p, x, y0, y1, side = 'L', t = ['ON', 'OFF']) => t.forEach((s, i) => p[side](x, lerp(y0, y1, t.length > 1 ? i / (t.length - 1) : 0), s, 0.0022));

  // ==== column 1: ELECTRICAL ====
  {
    const E = panel(0, 0, 0.250);
    E.box([[0.025, 0.030], [0.975, 0.975]], 'ELECTRICAL', 0.42, 0.0038); E.box([[0.045, 0.062], [0.645, 0.262]], 'AC POWER', 0.30, 0.0025);
    for (const [x, y, id] of [[0.128, 0.105, 'INV1'], [0.275, 0.105, 'ESS115'], [0.275, 0.160, 'ESS26'], [0.422, 0.105, 'EMG115'], [0.422, 0.160, 'EMG26'], [0.568, 0.105, 'INV2']]) E.A(x, y, { id });
    E.tx(0.275, 0.200, 'ESSENTIAL', 0.0022); E.tx(0.422, 0.200, 'EMERGENCY', 0.0022);
    E.T(0.115, 0.190, 'lock', { node: 'INV1' }); E.T(0.545, 0.190, 'lock', { node: 'INV2' }); ONOFF(E, 0.160, 0.175, 0.212); ONOFF(E, 0.592, 0.175, 0.212); E.tx(0.130, 0.240, 'INVERTER 1', 0.0022); E.tx(0.560, 0.240, 'INVERTER 2', 0.0022);
    E.G(0.822, 0.150, 'batt'); E.s(0.945, 0.262); E.s(0.060, 0.295); E.tx(0.485, 0.288, 'DC POWER', 0.0026);
    E.G(0.170, 0.405, 'va'); E.G(0.830, 0.405, 'va'); E.IK(0.500, 0.400, 0, 0.0120, 'VSEL', [-70, -12, 58]);
    E.tx(0.480, 0.333, 'AUX GEN|BATTERY', 0.0020); E.tx(0.635, 0.345, 'CENTRAL BUS|APU GEN', 0.0018); E.Rt(0.418, 0.375, 'GEN 1|GEN 2', 0.0020); E.tx(0.385, 0.470, 'GEN 1|AUX GEN|CENTRAL BUS', 0.0018); E.tx(0.625, 0.470, 'GEN 2|BATTERY|APU GEN', 0.0018);
    E.ln(0.170, 0.545, 0.170, 0.520, 0.830, 0.520, 0.830, 0.545); E.A(0.170, 0.560, { id: 'AUXG1' }); E.A(0.500, 0.560, { id: 'EMBUS' }); E.A(0.830, 0.560, { id: 'AUXG2' }); E.ln(0.170, 0.590, 0.170, 0.625); E.ln(0.830, 0.590, 0.830, 0.625);
    E.T(0.170, 0.650, 'ball', { node: 'AUXG1' }); E.T(0.830, 0.650, 'ball', { node: 'AUXG2' }); ONOFF(E, 0.225, 0.628, 0.680, 'L', ['RESET', 'ON', 'OFF']); ONOFF(E, 0.775, 0.628, 0.680, 'Rt', ['RESET', 'ON', 'OFF']); E.tx(0.185, 0.715, 'AUX GEN 1', 0.0022); E.tx(0.835, 0.715, 'AUX GEN 2', 0.0022);
    E.CV(0.500, 0.650, false, 'EMERG'); E.L(0.558, 0.628, 'EMERG', 0.0021); E.L(0.558, 0.672, 'NORMAL', 0.0021);
    for (const [y, id] of [[0.752, 'XFER'], [0.807, 'CBUS'], [0.862, 'BATT']]) E.A(0.500, y, { id });
    for (const [x, i] of [[0.150, 1], [0.850, 2]]) for (const [y, id] of [[0.790, 'BUS'], [0.845, 'GEN']]) E.A(x, y, { id: id + i });
    E.ln(0.150, 0.762, 0.150, 0.740, 0.425, 0.740); E.ln(0.225, 0.807, 0.425, 0.807); E.ln(0.575, 0.807, 0.775, 0.807); E.ln(0.425, 0.850, 0.385, 0.850, 0.385, 0.880); E.tx(0.385, 0.895, 'APU', 0.0021);
    E.T(0.325, 0.800, 'ball', { node: 'TIE1' }); E.T(0.675, 0.800, 'ball', { node: 'TIE2' });
    for (const x of [0.290, 0.712]) { E[x < 0.5 ? 'Rt' : 'L'](x, 0.775, 'ON', 0.0021); E[x < 0.5 ? 'Rt' : 'L'](x, 0.830, 'OFF', 0.0021); }
    E.tx(0.315, 0.862, 'BUS TIE 1', 0.0020); E.tx(0.685, 0.862, 'BUS TIE 2', 0.0020);
    E.ln(0.150, 0.875, 0.150, 0.900); E.ln(0.500, 0.892, 0.500, 0.905); E.ln(0.850, 0.875, 0.850, 0.900);
    E.T(0.150, 0.925, 'lock', { node: 'GEN1' }); E.T(0.500, 0.925, 'lock', { node: 'SELECT' }); E.T(0.850, 0.925, 'lock', { node: 'GEN2' });
    ONOFF(E, 0.205, 0.902, 0.946, 'L', ['RESET', 'ON', 'OFF']); ONOFF(E, 0.555, 0.902, 0.946, 'L', ['BATT', 'OFF', 'EXT PWR']); ONOFF(E, 0.795, 0.902, 0.946, 'Rt', ['RESET', 'ON', 'OFF']); E.tx(0.250, 0.966, 'GEN 1', 0.0020); E.tx(0.600, 0.966, 'SELECT', 0.0020); E.tx(0.745, 0.966, 'GEN 2', 0.0020);
    E.s(0.050, 0.955); E.s(0.955, 0.955); E.s(0.955, 0.045); E.hole(0.048, 0.700);

    const L = panel(0, 0.252, 0.107);   // PANEL LT ... EXTERNAL LIGHTS
    L.box([[0.035, 0.050], [0.315, 0.360]], 'PANEL LT', 0.175); L.IK(0.165, 0.195, -145, 0.0125); L.L(0.250, 0.200, 'BRT', 0.0020); L.tx(0.235, 0.325, 'OVHD', 0.0020); L.s(0.060, 0.085);
    L.box([[0.545, 0.055], [0.785, 0.385]], 'ALARM LT', 0.665); L.T(0.640, 0.200, 'ball', { node: 'ALARM' }); ONOFF(L, 0.695, 0.135, 0.290, 'L', ['TEST', 'BRT', 'DIM']);
    L.box([[0.800, 0.055], [0.975, 0.700]], 'DOORS', 0.8875); ['DR_ACT', 'DR_FWD', 'DR_CRG', 'DR_SVC'].forEach((id, i) => L.A(0.8875, 0.185 + i * 0.128, { id })); L.s(0.955, 0.085, 0.0020);
    L.box([[0.035, 0.430], [0.295, 0.695]], 'PAX SIGNS', 0.165, 0.0029); L.T(0.082, 0.535, 'bat', { node: 'NOSMK' }); L.T(0.203, 0.535, 'bat', { node: 'BELTS' }); ['ON', 'AUTO', 'OFF'].forEach((t, i) => L.L(0.1160, 0.480 + i * 0.050, t, 0.0017)); ONOFF(L, 0.243, 0.490, 0.570); L.tx(0.095, 0.650, 'NO|SMOKING', 0.0017); L.tx(0.220, 0.650, 'FASTEN|BELTS', 0.0017);
    // COCKPIT with the dark red seal: dome light; CABIN: passenger cabin. Levers a little higher and names a little lower than on the photo, to be read under them
    L.box([[0.305, 0.430], [0.574, 0.695]], 'INTERNAL LIGHTS', 0.4375, 0.0027); L.T(0.386, 0.515, 'bat', { boot: 'ckDarkRed', node: 'CKPT' }); L.Rt(0.346, 0.485, 'ON', 0.0019); L.Rt(0.346, 0.555, 'OFF', 0.0019); L.tx(0.386, 0.672, 'COCKPIT', 0.0021);
    L.T(0.484, 0.515, 'bat', { node: 'CABLT' }); ONOFF(L, 0.519, 0.470, 0.570, 'L', ['BRT', 'DIM', 'OFF']); L.tx(0.497, 0.672, 'CABIN', 0.0021);
    L.box([[0.586, 0.430], [0.790, 0.695]], 'EMERG LT', 0.685, 0.0029); L.T(0.655, 0.540, 'ball', { node: 'EMLT' }); ONOFF(L, 0.710, 0.490, 0.630, 'L', ['ON', 'ARM', 'OFF']);
    L.box([[0.035, 0.760], [0.975, 0.965]], 'EXTERNAL LIGHTS', 0.50, 0.0029);   // names 3 to 8 partly (?)
    ['LDG 1', 'LDG 2', 'TAXI', 'NAV', 'BCN', 'STRB', 'INSP', 'LOGO'].forEach((t, i) => {
      const x = 0.095 + i * 0.116; L.T(x, 0.850, i < 2 ? 'pad' : 'bat', { boot: i > 2 ? 'ckDarkRed' : null, node: ['LDG1', 'LDG2', 'TAXI', 'NAV', 'BCN', 'STRB', 'INSP', 'LOGO'][i] }); L.tx(x, 0.941, t, 0.0018);
      if (i % 2 === 0) { L.tx(x + 0.058, 0.815, 'ON', 0.0017); L.tx(x + 0.058, i ? 0.888 : 0.902, 'OFF', 0.0017); }
    });
  }

  // ==== column 2: APU, FUEL, POWER PLANT, START ====
  {
    const U = panel(1, 0, 0.146);
    U.box([[0.025, 0.035], [0.975, 0.035], [0.975, 0.500], [0.555, 0.500], [0.555, 0.665], [0.025, 0.665]], 'APU CONTROL', 0.5, 0.0038); U.s(0.050, 0.075); U.s(0.955, 0.060);
    U.G(0.170, 0.290, 'egt'); U.G(0.465, 0.290, 'rpm'); U.A(0.885, 0.150, { id: 'APU_START' }); U.fer(0.715, 0.355); U.tx(0.715, 0.472, 'STOP', 0.0024); U.T(0.905, 0.355, 'ball', { node: 'APU_SW_MASTER' }); ONOFF(U, 0.858, 0.305, 0.425, 'Rt', ['START', 'ON', 'OFF']);
    [0.130, 0.280, 0.430].forEach((x, i) => { U.A(x, 0.565, { id: ['APU_OIL', 'APU_FUEL', 'APU_FSOV'][i] }); U.tx(x, 0.632, ['OIL', 'FUEL', 'FUEL SHUTOFF'][i], 0.0020); });
    U.box([[0.570, 0.530], [0.765, 0.975]], 'APU|GEN', 0.6675, 0.0030); U.A(0.6675, 0.670, { id: 'APU_GEN' }); U.T(0.690, 0.850, 'ball', { node: 'APU_SW_GEN' }); ONOFF(U, 0.642, 0.800, 0.915, 'Rt', ['RESET', 'ON', 'OFF']); U.s(0.735, 0.945, 0.0021);
    U.box([[0.780, 0.530], [0.975, 0.975]], 'APU|BLEED', 0.8775, 0.0030); U.A(0.8775, 0.660, { id: 'APU_DUCT' }); U.A(0.8775, 0.754, { id: 'APU_BLD' }); U.T(0.900, 0.865, 'bat', { node: 'APU_SW_BLEED' }); U.Rt(0.858, 0.838, 'OPEN', 0.0021); U.Rt(0.858, 0.905, 'CLOSE', 0.0021); U.tx(0.882, 0.947, 'SHUTOFF', 0.0021);
    U.box([[0.025, 0.700], [0.555, 0.975]], 'APU FIRE DET/EXTG', 0.29, 0.0029); U.CV(0.085, 0.830, false, 'APUSOV'); ONOFF(U, 0.135, 0.780, 0.890, 'L', ['EXTG', 'CLOSE', 'OPEN']); U.L(0.140, 0.938, 'FIRE|EXTG', 0.0018); U.s(0.210, 0.948, 0.0021);
    for (const [y, t, a, b] of [[0.765, 'FIRE DET', 'APU_FIRE', 'APU_DET'], [0.895, 'BOTTLE', 'APU_BTL', 'APU_ABLE']]) { U.A(0.320, y, { id: a }); U.A(0.470, y, { id: b }); U.brk(0.290, 0.500, y + 0.066, t); }

    const F = panel(1, 0.148, 0.211), PX = [0.250, 0.365, 0.635, 0.750], PN = ['PMP_LF', 'PMP_LR', 'PMP_RR', 'PMP_RF'];
    F.box([[0.025, 0.030], [0.975, 0.240]], 'FUEL', 0.5, 0.0034); for (const [x, n] of [[0.105, 1], [0.895, 2]]) ['FILT', 'FTMP', 'FPRS'].forEach((id, i) => F.A(x, 0.072 + i * 0.0645, { id: id + n }));
    F.tx(0.3075, 0.0445, 'LEFT PUMPS', 0.0020); F.tx(0.6925, 0.0445, 'RIGHT PUMPS', 0.0020); F.A(0.500, 0.082, { id: 'XFEED' }); PX.forEach((x, i) => F.A(x, 0.1095, { bw: 0.0136, bh: 0.0190, id: PN[i] }));
    F.ln(0.180, 0.161, 0.820, 0.161); for (const x of PX) F.ln(x, 0.156, x, 0.161); F.ln(0.500, 0.115, 0.500, 0.161);
    PX.forEach((x, i) => F.T(x, 0.186, 'bat', { node: PN[i] })); F.T(0.500, 0.186, 'bat', { boot: 'ckRed', node: 'XFEED' });
    for (const x of [0.3075, 0.6925]) ['ON', 'AUT', 'OFF'].forEach((t, i) => F.tx(x, 0.1735 + i * 0.0155, t, 0.0018));
    F.tx(0.236, 0.2315, 'FRONT', 0.0017); F.tx(0.372, 0.2315, 'REAR', 0.0017); F.tx(0.500, 0.2315, 'CROSSFEED', 0.0017); F.tx(0.628, 0.2315, 'REAR', 0.0017); F.tx(0.764, 0.2315, 'FRONT', 0.0017); F.L(0.537, 0.173, 'OPEN', 0.0017); F.L(0.537, 0.199, 'CLOSE', 0.0017);
    for (const [a, b, c, id] of [[0.025, 0.165, 0.095, 'FTHR1'], [0.835, 0.975, 0.905, 'FTHR2']]) { F.box([[a, 0.268], [b, 0.470]], 'ELEC|FEATHER', c, 0.0024); F.CV(c, 0.385, true, id); }
    F.box([[0.175, 0.268], [0.825, 0.470]], 'POWER PLANT', 0.40, 0.0034); F.tx(0.330, 0.301, 'SECONDARY|LOW PITCH STOP', 0.0019); F.fer(0.255, 0.392); F.fer(0.405, 0.392); F.pb(0.565, 0.312); F.pb(0.755, 0.312); F.tx(0.660, 0.300, 'PROP AUX|PUMP', 0.0019); F.tx(0.660, 0.341, 'NP|OVERSPEED', 0.0017); F.fer(0.573, 0.412); F.fer(0.747, 0.412);
    F.box([[0.025, 0.500], [0.575, 0.618]], 'AUTO FEATHER', 0.30, 0.0029); F.A(0.110, 0.550, { id: 'AFTHR' }); F.T(0.270, 0.545, 'lock', { node: 'AFTHR' }); F.Rt(0.226, 0.521, 'ON', 0.0018); F.Rt(0.226, 0.591, 'OFF', 0.0018); F.T(0.385, 0.550, 'bat', { node: 'AFT1' }); F.T(0.528, 0.550, 'bat', { node: 'AFT2' }); F.tx(0.4565, 0.522, 'TEST', 0.0020); F.tx(0.417, 0.600, '1', 0.0018); F.tx(0.558, 0.600, '2', 0.0018);
    F.box([[0.330, 0.645], [0.575, 0.785]], 'PROP SYNC', 0.4525, 0.0027); F.T(0.440, 0.705, 'bat', { node: 'PSYNC' }); ONOFF(F, 0.490, 0.685, 0.748); F.hole(0.205, 0.680, 0.0026);
    F.box([[0.583, 0.500], [0.975, 0.785]], 'EEC', 0.7825, 0.0031); for (const [x, id] of [[0.696, 'EEC1'], [0.876, 'EEC2']]) { F.A(x, 0.548, { id }); F.K(x, 0.700, 0, [[-68, 'MAN', -0.0036], [0, 'TO'], [36, 'CL'], [68, 'CR']], 0.0084, id, [-68, 0, 36, 68]); }
    F.box([[0.025, 0.820], [0.975, 0.975]], 'START/IGNITION', 0.47, 0.0029); F.T(0.085, 0.880, 'cyl', { node: 'START1' }); F.T(0.915, 0.880, 'cyl', { node: 'START2' }); F.A(0.235, 0.880, { id: 'IGN1' }); F.A(0.765, 0.880, { id: 'IGN2' }); F.T(0.400, 0.880, 'lock', { node: 'IGN1' }); F.T(0.600, 0.880, 'lock', { node: 'IGN2' }); ['ON', 'AUTO', 'OFF'].forEach((t, i) => F.tx(0.500, 0.862 + i * 0.020, t, 0.0020));
    F.L(0.112, 0.838, 'START', 0.0017); F.Rt(0.888, 0.838, 'START', 0.0017); F.tx(0.165, 0.935, 'ABORT', 0.0017); F.tx(0.835, 0.935, 'ABORT', 0.0017); F.brk(0.235, 0.400, 0.948, '1'); F.brk(0.600, 0.765, 0.948, '2');
    F.s(0.045, 0.955, 0.0021); F.s(0.955, 0.955, 0.0021); F.s(0.045, 0.252, 0.0021); F.s(0.955, 0.252, 0.0021);
  }

  // ==== column 3: FLAP computer, RUDDER, BRAKES, HYDRAULIC POWER ====
  {
    const R = panel(2, 0, 0.160), a = [0.045, 0.045], b = [0.955, 0.605], OX = (f) => lerp(a[0], b[0], f), OY = (f) => lerp(a[1], b[1], f), X = (f) => R.X(OX(f)), Y = (f) => R.Y(OY(f));
    const oct = octL(R.X(a[0]), R.Y(b[1]), R.X(b[0]), R.Y(a[1]), 0.0165, 1), pts = (d) => oct(d).map((q) => o.px(...q).join()).join(' ');
    svg.push(`<polygon points="${pts(0)}" fill="#0c0d0e"/><polygon points="${pts(0.0011)}" fill="#666d71"/>`); hsvg.push(`<polygon points="${pts(0)}" fill="rgb(50,50,50)"/><polygon points="${pts(0.0011)}" fill="rgb(150,150,150)"/>`);
    for (const [x, y] of [[0.045, 0.060], [0.955, 0.060], [0.045, 0.590], [0.955, 0.590]]) R.hole(x, y, 0.0030);
    [['OUTBD', 0.270], ['NAC', 0.430], ['INBD', 0.590], ['COMD', 0.765]].forEach(([t, x], i) => {
      const w = i === 3 ? 0.0040 : 0.0084, u = X(x), v0 = Y(0.590), v1 = Y(0.200);
      tx(u, Y(0.125), t, 0.0034); o.rect(u - w - 0.0005, v0 - 0.0005, u + w + 0.0005, v1 + 0.0005, '#1a1a17', { r: 0.0008 }); o.rect(u - w, v0, u + w, v1, '#a8925a', { r: 0.0006 });
      for (let k = 0; k < 9; k++) for (const q of i === 3 ? [0] : [-0.0055, 0.0055]) { const yy = lerp(v0, v1, (k + 0.5) / 9); o.rect(u + q - 0.0027, yy - 0.0014, u + q + 0.0027, yy + 0.0014, '#b9a468', { r: 0.0012 }); }
      if (i < 3) o.rect(u - 0.0016, v0, u + 0.0016, v1, '#2a2116', { r: 0 }); o.hrect(u - w, v0, u + w, v1, 70, 0.0006);
    });
    ['RST', 'CFD', 'BIT'].forEach((t, i) => {
      const u = X(0.130), v = Y(0.285 + i * 0.245), s = 0.0058; o.rect(u - s, v - s, u + s, v + s, '#191b1d', { r: 0.001 }); tx(u, v, t, 0.0036, { col: '#f1f2ee' });
      o.add((S) => S.tex.prism(o.F, rectL(u - s, v - s, u + s, v + s, 0.0010, 2), W0 - 0.001, W0 + 0.0050, 0.0008, o.uv(u - s + 0.0008, v - s + 0.0008), { top: o.uv }));
    });
    'FLAP'.split('').forEach((c, i) => tx(X(0.045), Y(0.460 + i * 0.070), c, 0.0030)); R.hole(OX(0.052), OY(0.330), 0.0036); R.hole(OX(0.052), OY(0.790), 0.0036); R.s(OX(0.925), OY(0.250), 0.0030); R.s(OX(0.925), OY(0.735), 0.0030); tx(X(0.925), Y(0.395), 'BRT', 0.0030); R.pb(OX(0.925), OY(0.500), 0.0052);
    o.rect(X(0.205), Y(0.735), X(0.850), Y(0.640), '#08090a', { r: 0.0005 }); o.hrect(X(0.205), Y(0.735), X(0.850), Y(0.640), 15, 0.0005); tx(X(0.800), Y(0.830), 'OVERRIDE', 0.0026); tx(X(0.800), Y(0.895), 'CONTROL', 0.0026);
    {   // hinged metal lid over the three spring-centred override switches; the names under it are EST, no photo shows it open
      const u0 = X(0.235), u1 = X(0.670), v0 = Y(0.985), v1 = Y(0.765), m = (u0 + u1) / 2, hinge = W0 + 0.0030;
      o.rect(u0, v0, u1, v1, '#797e80', { r: 0.0008 }); o.rect(lerp(u0, u1, 0.11), Y(0.860), lerp(u0, u1, 0.89), Y(0.785), '#26292b', { r: 0.0008, stroke: '#cfd2d0', sw: 0.0003 }); tx(m, Y(0.806), 'REFER TO THE ABNORMAL', 0.0019); tx(m, Y(0.839), 'PROCEDURES BEFORE USING', 0.0019);
      o.rect(lerp(u0, u1, 0.34), Y(0.975), lerp(u0, u1, 0.66), Y(0.890), '#6e7477', { r: 0.0004 }); tx(m, Y(0.932), 'LIFT', 0.0029);
      const E = extraFace(u0, v0, u1, v1), us = [0.20, 0.50, 0.80].map((f) => lerp(u0, u1, f)), vs = lerp(v0, v1, 0.44);
      E.rect(u0, v0, u1, v1, '#141517', { r: 0 }); ['OUTBD', 'NAC', 'INBD'].forEach((t, i) => { E.text(us[i], v1 - 0.0021, t, 0.0023, { font: FONT, col: WHITE }); E.text(us[i] - 0.0066, vs + 0.0042, 'UP', 0.0017, { font: FONT, col: WHITE }); E.text(us[i] - 0.0066, vs - 0.0042, 'DN', 0.0017, { font: FONT, col: WHITE }); });
      o.add((S) => {
        S.tex.prism(o.F, rectL(u0 + 0.0004, v0 + 0.0004, u1 - 0.0004, v1 - 0.0004, 0.0006, 1), W0 - 0.001, W0 + 0.0008, 0.0002, E.uv(m, v0 + 0.001), { top: E.uv });
        for (const u of us) S.gloss.bezel(o.F, circL(u, vs, 0.0036, 3), circL(u, vs, 0.0024, 3), W0, W0 + 0.0022, 0.0004, -W0, C('ckSteel'));
        S.metal.tube([o.F.at(u0 - 0.0040, v1 + 0.0006, hinge), o.F.at(u1 + 0.0040, v1 + 0.0006, hinge)], 0.0024, C('ckSteel'), 12);
      });
      const H = 0.0135, B = { at: (x, y, z) => o.F.at(x, y, W0 + H + z) }, lid = (S) => {   // a thin cover with three walls, open towards the panel
        S.tex.prism(B, rectL(u0, v0, u1, v1, 0.0010, 2), -0.0012, 0, 0.0004, o.uv(u0 + 0.001, v0 + 0.001), { top: o.uv, bottom: true });
        for (const q of [[u0, v0, u0 + 0.0010, v1], [u1 - 0.0010, v0, u1, v1], [u0, v0, u1, v0 + 0.0010], [u0, v1 - 0.0010, u1, v1]]) S.metal.prism(B, rectL(...q, 0.0002, 1), -H + 0.0014, -0.0008, 0.0001, C('ckAlu'), { bottom: true });
      };
      SWITCHES.push({ id: 'FLPOVR_LID', u: m, v: v1 + 0.0006, w: hinge, make: lid, axis: 'lid', deg: [0, 100], hit: [m, v1 - 0.0020, (u1 - u0) / 2, 0.0034] });
      ['O', 'N', 'I'].forEach((id, i) => SWITCHES.push({ id: `FLPOVR_${id}`, u: us[i], v: vs, w: W0, axis: 'u', deg: TILT, hit: [us[i], vs - 0.0016, (u1 - u0) * 0.145, 0.0066], make: (S) => S.metal.tube([0.001, 0.006, 0.0095, 0.0115].map((z) => o.F.at(us[i], vs, W0 + z)), [0.0011, 0.0013, 0.0017, 0.0013], C('ckChrome'), 12) }));
    }
    R.box([[0.025, 0.665], [0.470, 0.975]], 'RUDDER', 0.2475, 0.0030); for (const [x, id] of [[0.100, 'RUD_G'], [0.2475, 'RUD_OB'], [0.395, 'RUD_B']]) R.A(x, 0.730, { id }); R.T(0.135, 0.850, 'ball', { node: 'RUD1' }); R.T(0.360, 0.850, 'ball', { node: 'RUD2' }); ONOFF(R, 0.190, 0.825, 0.885); ONOFF(R, 0.305, 0.825, 0.885, 'Rt'); R.tx(0.165, 0.947, 'GREEN', 0.0021); R.tx(0.365, 0.947, 'BLUE', 0.0021);
    R.box([[0.480, 0.665], [0.975, 0.800]], 'FLAP WARNING INDICATION', 0.7275, 0.0028); for (const [x, id] of [[0.575, 'FLP_ASY'], [0.7275, 'FLP_CTL'], [0.880, 'FLP_DIS']]) R.A(x, 0.735, { id }); R.s(0.050, 0.950, 0.0021); R.s(0.950, 0.950);

    const B = panel(2, 0.162, 0.076, BLUE);
    B.box([[0.020, 0.060], [0.595, 0.060], [0.595, 0.960], [0.280, 0.960], [0.280, 0.578], [0.020, 0.578]], 'BRAKES', 0.27, 0.0034); B.tx(0.300, 0.118, 'LINE PRESSURE', 0.0021); B.ln(0.040, 0.118, 0.180, 0.118); B.ln(0.420, 0.118, 0.575, 0.118);
    for (const [x, id] of [[0.097, 'BRK_LO'], [0.240, 'BRK_LI'], [0.385, 'BRK_RI'], [0.528, 'BRK_RO']]) B.A(x, 0.262, { id }); B.brk(0.085, 0.255, 0.392, 'LEFT'); B.brk(0.370, 0.540, 0.392, 'RIGHT'); B.pb(0.085, 0.455, 0.0042); B.pb(0.225, 0.455, 0.0042); B.tx(0.155, 0.455, 'TEST', 0.0020); B.tx(0.095, 0.553, 'OUTBD', 0.0015); B.tx(0.232, 0.553, 'INBD', 0.0015);
    B.box([[0.020, 0.625], [0.265, 0.955]], 'EMERG/PARK BRAKE', 0.1425, 0.0020, 0.004); B.A(0.1425, 0.795, { id: 'PARK_LP' }); B.tx(0.4375, 0.455, 'ANTI-SKID', 0.0021); B.ln(0.295, 0.455, 0.355, 0.455); B.ln(0.520, 0.455, 0.580, 0.455); B.A(0.365, 0.590, { id: 'ASK_O' }); B.A(0.510, 0.590, { id: 'ASK_I' }); B.T(0.365, 0.805, 'ball', { node: 'ASK_O' }); B.T(0.515, 0.805, 'ball', { node: 'ASK_I' });
    B.tx(0.440, 0.755, 'ON', 0.0020); B.tx(0.440, 0.865, 'OFF', 0.0020); B.tx(0.345, 0.925, 'OUTBD', 0.0017); B.tx(0.535, 0.925, 'INBD', 0.0017);
    B.box([[0.612, 0.060], [0.978, 0.960]], 'ICE DETECTOR', 0.795, 0.0031); B.A(0.795, 0.440, { id: 'ICE_INOP' }); B.pb(0.795, 0.715, 0.0054); B.tx(0.795, 0.860, 'TEST', 0.0024); B.s(0.950, 0.330, 0.0021); B.s(0.950, 0.890, 0.0021);

    const H = panel(2, 0.240, 0.119);
    H.box([[0.025, 0.045], [0.975, 0.965]], 'HYDRAULIC POWER', 0.5, 0.0033); H.G(0.500, 0.290, 'qty'); H.G(0.500, 0.705, 'psi');
    for (const s of [0, 1]) {
      const x = (f) => (s ? 1 - f : f), l = s ? 'Rt' : 'L';
      const hy = `HY${s + 1}_`; H.A(x(0.110), 0.150, { id: hy + 'LP' }); H.A(x(0.110), 0.263, { id: hy + 'LL' }); H[l](x(0.192), 0.215, 'RESERVOIR', 0.0021); H.A(x(0.110), 0.405, { id: hy + 'OH' }); H.A(x(0.110), 0.518, { id: hy + 'FL' }); H.A(x(0.258), 0.405, { id: hy + 'MP' }); H.ln(x(0.258), 0.470, x(0.258), 0.545);
      H.T(x(0.258), 0.590, 'lock', { node: `HYD${s + 1}` }); ONOFF(H, x(0.308), 0.540, 0.655, l, ['ON', 'AUTO', 'OFF']); H.ln(x(0.055), 0.640, x(0.200), 0.640); H.ln(x(0.055), 0.640, x(0.055), 0.930); H.tx(x(0.135), 0.700, 'ELEC PUMP', 0.0019); H.A(x(0.274), 0.810, { id: hy + 'EP' });
      H[l](x(0.061), 0.822, s ? 'INBD/EMERG BRK|INBD/NAC FLAP|RUD' : 'OUTBD BRK|OUTBD FLAP|GEAR/RUD|STEER/FWD ACT', 0.0013); H.tx(x(0.274), 0.920, s ? 'BLUE' : 'GREEN', 0.0021);
    }
    H.s(0.048, 0.075, 0.0021); H.s(0.952, 0.075, 0.0021);
  }

  // ==== column 4: ICE/RAIN PROTECTION, PNEUMATIC/AIR CONDITIONING ====
  {
    const I = panel(3, 0, 0.234);
    I.title(0.5, 0.024, 'ICE/RAIN PROTECTION', 0.0040); I.ln(0.030, 0.024, 0.235, 0.024); I.ln(0.765, 0.024, 0.970, 0.024); I.box([[0.020, 0.052], [0.980, 0.300]], 'LEADING EDGE', 0.5, 0.0027);
    [[0.232, 0.103], [0.410, 0.103], [0.590, 0.103], [0.768, 0.103], [0.410, 0.175], [0.590, 0.175], ...[0.092, 0.250, 0.410, 0.590, 0.750, 0.908].map((x) => [x, 0.247])].forEach(([x, y], i) => I.A(x, y, { id: `LE${i}` }));
    I.T(0.085, 0.140, 'bat', { node: 'LETMR' }); I.tx(0.085, 0.092, 'TIMER 1', 0.0023); I.L(0.125, 0.149, 'OFF', 0.0021); I.tx(0.085, 0.200, 'TIMER 2', 0.0023); I.T(0.905, 0.130, 'bat', { node: 'LEHVY' }); I.tx(0.905, 0.080, 'HEAVY', 0.0023); I.tx(0.905, 0.187, 'LIGHT', 0.0023);
    I.box([[0.020, 0.335], [0.315, 0.575]], 'PROPELLER', 0.1675, 0.0027); I.A(0.094, 0.380, { id: 'PRP_L' }); I.A(0.241, 0.380, { id: 'PRP_R' }); I.A(0.1675, 0.442, { id: 'PRP_N' }); I.T(0.090, 0.520, 'bat', { node: 'PRTMR' }); I.T(0.245, 0.520, 'bat', { node: 'PRCOLD' }); I.tx(0.083, 0.483, 'TIMER 1', 0.0019); I.L(0.126, 0.520, 'OFF', 0.0018); I.tx(0.083, 0.557, 'TIMER 2', 0.0019); I.tx(0.262, 0.483, 'COLD', 0.0020); I.tx(0.262, 0.558, 'NORM', 0.0020);
    I.box([[0.325, 0.335], [0.640, 0.575]], 'ENG AIR INLET', 0.4825, 0.0027); for (const [x, i] of [[0.408, 1], [0.557, 2]]) { I.A(x, 0.380, { id: `INL_N${i}` }); I.A(x, 0.442, { id: `INL_F${i}` }); I.T(x, 0.520, 'bat', { node: `INL${i}` }); } I.tx(0.4825, 0.493, 'ON', 0.0021); I.tx(0.4825, 0.545, 'OFF', 0.0021); I.tx(0.395, 0.563, 'LEFT', 0.0018); I.tx(0.572, 0.563, 'RIGHT', 0.0018);
    I.box([[0.650, 0.335], [0.807, 0.555]], 'MONITOR', 0.7285, 0.0026); I.A(0.7285, 0.380, { id: 'MON' }); I.T(0.715, 0.480, 'bat', { boot: 'ckRed', node: 'MON' }); I.L(0.748, 0.448, 'TEST', 0.0019); I.L(0.755, 0.520, 'ON', 0.0019);
    I.box([[0.817, 0.335], [0.980, 0.555]], 'TAT', 0.8985, 0.0026); I.A(0.8985, 0.380, { id: 'TAT' }); I.T(0.885, 0.480, 'bat', { boot: 'ckRed', node: 'TAT' }); I.L(0.924, 0.448, 'ON', 0.0019); I.L(0.924, 0.520, 'OFF', 0.0019);
    I.box([[0.020, 0.605], [0.485, 0.775]], 'PITOT/STATIC', 0.2525, 0.0027); [0.098, 0.2525, 0.407].forEach((x, i) => { const id = ['PIT1', 'PIT2', 'PITX'][i]; I.A(x, 0.648, { id }); I.T(x, 0.718, 'bat', { node: id }); I.tx(x + 0.030, 0.763, ['1', '2', 'AUX'][i], 0.0019); }); for (const x of [0.175, 0.330]) { I.tx(x, 0.700, 'ON', 0.0020); I.tx(x, 0.742, 'OFF', 0.0020); }
    I.box([[0.495, 0.605], [0.640, 0.775]], 'SLIP', 0.5675, 0.0027); I.A(0.5675, 0.648, { id: 'SLIP' }); I.T(0.555, 0.718, 'bat', { node: 'SLIP' }); I.L(0.595, 0.697, 'ON', 0.0019); I.L(0.595, 0.748, 'OFF', 0.0019);
    I.box([[0.650, 0.585], [0.980, 0.755]], 'AOA SENSOR', 0.815, 0.0027); for (const [x, id] of [[0.735, 'AOA1'], [0.895, 'AOA2']]) { I.A(x, 0.628, { id }); I.T(x, 0.698, 'bat', { node: id }); } I.tx(0.815, 0.680, 'ON', 0.0020); I.tx(0.815, 0.722, 'OFF', 0.0020); I.tx(0.720, 0.743, 'LEFT', 0.0018); I.tx(0.912, 0.743, 'RIGHT', 0.0018);
    I.box([[0.020, 0.805], [0.245, 0.975]], 'SMOKE DET', 0.1325, 0.0024);
    {
      const u = I.X(0.1325), v = I.Y(0.892);
      [[-52, 'OFF'], [0, 'ON'], [52, '1'], [118, '2'], [180, '3'], [242, '4']].forEach(([q, t]) => { const s = Math.sin(q * R2D), c = Math.cos(q * R2D); o.line(u + 0.0098 * s, v + 0.0098 * c, u + 0.0122 * s, v + 0.0122 * c, WHITE, 0.0007); if (q !== 180) tx(u + 0.0150 * s, v + 0.0140 * c, t, 0.0019); }); tx(u, v - 0.0152, 'TEST', 0.0019);
      SWITCHES.push({ id: 'SMKDET', u, v, w: W0, axis: 'w', deg: [-52, 0, 52, 118, 180, 242], make: (S) => { const F = o.F, w = W0; S.gloss.lathe(F, u, v, [[0.0088, w - 0.001], [0.0088, w + 0.0030], [0.0080, w + 0.0040]], C('ckKnob'), { seg: 40 }); S.gloss.lathe(F, u, v, [[0.0064, w + 0.003], [0.0058, w + 0.0130], [0.0046, w + 0.0142]], C('ckBlack'), { seg: 30, flutes: 0.07 }); S.paint.prism(F, rectL(u - 0.0004, v + 0.0005, u + 0.0004, v + 0.0044, 0.0001, 1), w + 0.0136, w + 0.0145, 0.0001, C('ckWhite')); } });
    }
    I.box([[0.255, 0.805], [0.640, 0.975]], 'WINDSHIELD WIPER', 0.4475, 0.0025); for (const [x, t, id] of [[0.344, 'LEFT', 'WIP1'], [0.531, 'RIGHT', 'WIP2']]) { I.K(x, 0.902, 0, [[-42, 'OFF'], [0, 'TIMER'], [42, 'LOW'], [84, 'HI']], 0.0084, id, [-42, 0, 42, 84]); I.tx(x - 0.045, 0.962, t, 0.0017); }
    I.box([[0.650, 0.785], [0.980, 0.978]], 'WINDSHIELD', 0.815, 0.0027); for (const [x, i] of [[0.735, 1], [0.895, 2]]) { I.A(x, 0.8165, { bh: 0.0084, id: `WS_ON${i}` }); I.A(x, 0.8535, { bh: 0.0084, id: `WS_F${i}` }); } I.T(0.722, 0.908, 'bat', { node: 'WSH1' }); I.T(0.908, 0.908, 'bat', { node: 'WSH2' }); I.T(0.815, 0.947, 'bat', { node: 'WSTEST', side: true }); I.tx(0.815, 0.886, 'ON', 0.0018); I.tx(0.815, 0.908, 'OFF', 0.0018); I.tx(0.690, 0.953, 'LEFT', 0.0017); I.tx(0.942, 0.953, 'RIGHT', 0.0017);
    I.s(0.955, 0.036); I.s(0.040, 0.036); I.s(0.035, 0.590, 0.0021); I.s(0.965, 0.770, 0.0021);

    const N = panel(3, 0.236, 0.123), tri = (p, up) => svg.push(`<path d="M${p[0] - 4.5} ${p[1] + (up ? 3 : -2)} l9 0 l-4.5 ${up ? -12 : 11} Z" fill="${LINE}"/>`);
    N.box([[0.025, 0.045], [0.975, 0.965]], 'PNEUMATIC/AIR CONDITIONING', 0.5, 0.0031); N.A(0.275, 0.135, { id: 'DOH1' }); N.A(0.725, 0.135, { id: 'DOH2' }); N.G(0.500, 0.275, 'temp', 135); N.s(0.045, 0.070, 0.0026); N.s(0.955, 0.070, 0.0021);
    for (const s of [0, 1]) {
      const x = (f) => (s ? 1 - f : f), l = s ? 'Rt' : 'L', r = s ? 'L' : 'Rt', c = [N.X(x(0.110)), N.Y(0.215)], q = (a) => o.px(c[0] + 0.0142 * Math.sin(a * R2D), c[1] + 0.0142 * Math.cos(a * R2D));
      N.IK(x(0.110), 0.215, 0, 0.0120, `TEMP${s + 1}`, [-140, -70, 0, 70, 140]); N.tx(x(0.110), 0.085, 'COLD', 0.0019);
      svg.push(`<path d="${Array.from({ length: 15 }, (_, i) => `${i ? 'L' : 'M'}${q(lerp(24, s ? 104 : 80, i / 14))}`).join('')}" fill="none" stroke="${LINE}" stroke-width="${0.0005 * o.ppm}"/>`); tri(q(s ? 104 : 80), false);
      N.T(x(0.275), 0.275, 'bat', { node: `TMODE${s + 1}` }); (s ? ['AUTO', 'MAN', 'CAB AT'] : ['AUTO', 'MAN']).forEach((t, i) => N[r](x(0.232), (s ? 0.240 : 0.266) + i * (s ? 0.037 : 0.045), t, 0.0017)); N.tx(x(0.205), 0.368, s ? 'CABIN|TEMP CONTROL' : 'COCKPIT|TEMP CONTROL', 0.0016);
      N.T(x(0.117), 0.435, 'bat', { node: s ? 'GASP' : 'WSDEF' }); (s ? ['MIX', 'AUTO', 'OFF'] : ['ON', 'OFF']).forEach((t, i) => N[r](x(0.079), (s ? 0.402 : 0.410) + i * (s ? 0.036 : 0.055), t, 0.0016)); N.tx(x(0.104), 0.514, s ? 'GASPER' : 'W/S DEFOG', 0.0016); N.T(x(0.275), 0.455, 'bat', { node: `RECIRC${s + 1}` }); ['HIGH', 'LOW', 'OFF'].forEach((t, i) => N[r](x(0.232), 0.425 + i * 0.038, t, 0.0017)); N.tx(x(0.290), 0.545, 'RECIRC', 0.0018);
      N.ln(x(0.320), 0.455, x(0.355), 0.455); N.ln(x(0.355), 0.600, x(0.355), 0.390); tri(o.px(N.X(x(0.355)), N.Y(0.385)), true); N.ln(x(0.275), 0.600, x(0.500), 0.600); N.ln(x(0.385), 0.804, x(0.430), 0.804);
      ['PACK', 'BOH', 'DLK'].forEach((id, i) => N.A(x(0.104), 0.590 + i * 0.112, { id: id + (s + 1) })); N.A(x(0.110), 0.925, { id: `BCL${s + 1}` }); N.K(x(0.300), 0.735, 0, [[-58, 'OFF'], [-20, 'LOW'], [20, 'NORM'], [58, 'HI']], 0.0072, `PACK${s + 1}`, [-58, -20, 20, 58]); N.T(x(0.290), 0.885, 'bat', { node: `BLD${s + 1}` }); { const q = SWITCHES[SWITCHES.length - 1]; q.hit = [q.u, q.v - 0.0015, 0.0078, 0.0085]; };
      ['AUTO', 'LOW', 'CLOSE'].forEach((t, i) => N[l](x(0.335), 0.860 + i * 0.037, t, 0.0016)); N.tx(x(0.235), 0.947, s ? 'BLEED 2' : 'BLEED 1', 0.0018);   // AUTO / LOW / CLOSE
    }
    N.ln(0.500, 0.600, 0.500, 0.630); N.T(0.500, 0.660, 'lock', { node: 'RAM' }); N.L(0.547, 0.625, 'OPEN', 0.0016); N.L(0.547, 0.659, 'CLOSE', 0.0015); N.tx(0.500, 0.725, 'RAM AIR INLET', 0.0016);
    N.A(0.500, 0.804, { id: 'XBLD' }); N.T(0.500, 0.907, 'bat', { node: 'XBLD' }); N.L(0.547, 0.884, 'OPEN', 0.0016); N.L(0.547, 0.923, 'CLOSE', 0.0015); N.Rt(0.453, 0.905, 'CROSS|BLEED', 0.0016);   // the light is the crossbleed valve's
  }

  // ==== circuit breakers: rows, names, ratings and supplies (tools/breakers.mjs) ====
  const PH = 0.0500, SP = 0.01950, ROWS = 'ABCDEFGHJ', cu = (c) => (c <= 17 ? c - 18.24 : c - 16.76) * SP, INK = '#d8dbd6';
  const T = (u, v, t, h, opt = {}) => brk.text(u, v, t, h, { font: FONT, weight: 600, col: INK, ...opt }), bl = (...p) => { for (let i = 0; i < p.length - 2; i += 2) brk.line(p[i], p[i + 1], p[i + 2], p[i + 3], INK, 0.0004); };
  /** Bracket from u a to b: ticks go to y + d, its name breaks the line. */
  const group = (a, b, y, d, t, h, gap = 0.0014) => { const w = t.length * h * 0.44 + gap, m = (a + b) / 2; if (m - w > a) bl(a, y + d, a, y, m - w, y); if (m + w < b) bl(m + w, y, b, y, b, y + d); T(m, y, t, h); };
  const v0 = brk.v0 + 0.008;
  brk.rect(brk.u0, brk.v0, brk.u1, brk.v1, '#33383b', { r: 0 });   // the board narrows towards the door, one column a row from F to J
  const EDGE = BOARD.map(([r, u]) => [u - 0.0004, v0 + r * PH]), poly = [...EDGE, ...[...EDGE].reverse().map(([u, v]) => [-u, v])];
  svg.push(`<polygon points="${poly.map(([u, v]) => brk.px(u, v).join()).join(' ')}" fill="#53585c" stroke="#202426" stroke-width="${0.0008 * brk.ppm}"/>`); hsvg.push(`<polygon points="${poly.map(([u, v]) => brk.px(u, v).join()).join(' ')}" fill="rgb(150,150,150)"/>`);
  [...ROWS].forEach((name, r) => {
    const q = BREAKERS[name], y = v0 + r * PH, vc = y + 0.0125, end = LAST[name], a1 = boardHalf(r + 0.42) - 0.0030, a0 = -a1;   // the slot runs on to the edge
    brk.rect(a0, vc - 0.0082, a1, vc + 0.0082, '#0e1011', { r: 0 }); brk.hrect(a0, vc - 0.0082, a1, vc + 0.0082, 40, 0); { const w = boardHalf(r) - 0.0008; brk.line(-w, y - 0.0005, w, y - 0.0005, '#2a2e30', 0.0005); }
    for (const u of [0, cu(9.5), cu(25.5)]) brk.screw(u, y + PH - 0.0060, 0.0019); for (const u of [cu(q.c) - SP * 0.45 - 0.0062, cu(end) + SP * 0.45 + 0.0062]) if (Math.abs(u) < boardHalf(r + 0.72) - 0.0030) brk.screw(u, y + 0.0355, 0.0023);
    T(0, vc + 0.0135, name, 0.0032); for (const u of [cu(q.c) - SP * 0.45 - 0.0036, cu(end) + SP * 0.45 + 0.0036]) T(u, vc + 0.0112, name, 0.0026);
    for (const [a, b, t] of q.g) {   // group: a frame open at the bottom
      const x0 = cu(a) - SP * 0.45, x1 = cu(b) + SP * 0.45, top = y + 0.0368, w = t.length * 0.0029 * 0.46 + 0.0016, m = (x0 + x1) / 2;
      if (m - w > x0) bl(x0, vc + 0.0092, x0, top, m - w, top); else bl(x0, vc + 0.0092, x0, top - 0.002); if (m + w < x1) bl(m + w, top, x1, top, x1, vc + 0.0092); else bl(x1, vc + 0.0092, x1, top - 0.002); T(m, top, t, 0.0029, { weight: 700 });
    }
    const base = vc + 0.0104, two = q.s.map((s) => (s[3] ? s : null)).filter(Boolean);
    for (const [a, b, t, level = 0, br = 0] of q.s) {
      const h = Math.min(0.0021, ((b - a + 1) * SP * 0.94) / (t.length * 0.70)), v = base + 0.0042 + level * 0.0040; void two;
      if (br) group(cu(a), cu(b), v + 0.0002, -0.0014, t, h); else T((cu(a) + cu(b)) / 2, v, t, h);
    }
    for (const [a, b, t] of q.e) group(cu(a) - SP * 0.36, cu(b) + SP * 0.36, vc - 0.0104, 0.0013, t, 0.0018);
    (NUMBERS[name] || []).forEach((c) => T(cu(c), vc - (r ? 0.0152 : 0.0140), String(c), 0.0023));
    q.k.forEach(([label, amp], i) => {
      const c = q.c + i, u = cu(c), l = label.split('|'); l.forEach((t, k) => t && T(u, base + (l.length - 1 - k) * 0.0030, t, Math.min(0.0021, (SP * 0.96) / (Math.max(3, t.length) * 0.70))));
      if (!amp) { brk.circle(u, vc, 0.0040, '#050606', '#2c3032', 0.0004); brk.hcirc(u, vc, 0.0040, 20); return; }   // hole without a breaker
      { const [x, z] = brk.px(u, vc), k = brk.ppm; svg.push(`<circle cx="${x}" cy="${z}" r="${0.0046 * k}" fill="#1d2022"/><text x="${x}" y="${z}" font-family="${FONT}" font-size="${(amp.length > 1 ? 0.0046 : 0.0056) * k}" font-weight="700" fill="#e4e6e1" text-anchor="middle" dominant-baseline="central">${amp}</text>`); }
      brk.add((S) => {   // collar, black stem with a pale ring, cap with the rating
        const n = r < 5 ? 12 : 10;
        S.metal.lathe(brk.F, u, vc, [[0.0070, -0.001], [0.0070, 0.0016], [0.0060, 0.0024]], C('ckBezel'), { seg: 8, cap: false });
        S.gloss.lathe(brk.F, u, vc, [[0.0052, 0.002], [0.0052, 0.0064], [0.0058, 0.0070], [0.0058, 0.0100], [0.0050, 0.0110]], C('ckBlack'), { seg: n });
        S.metal.lathe(brk.F, u, vc, [[0.0052, 0.0107], [0.0052, 0.0113], [0.0046, 0.0114]], C('ckSteel'), { seg: n, cap: false });
        const L = circL(u, vc, 0.0046, 2)(0); S.tex.cap(L.map(([a, b]) => { const p = brk.F.at(a, b, 0.0112); return [-p[1], p[2], p[0]]; }), (k) => brk.uv(...L[k]));
      });
    });
  });
}
