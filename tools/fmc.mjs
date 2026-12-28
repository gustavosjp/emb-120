// FMC control display unit (Universal type, 146 x 114 mm) and the cockpit voice recorder strip above it, on the right half of the
// lower centre panel. Layout read off a photo (key legends that it does not resolve: function row and
// left column, marked (?)). The screen itself is a cut-out; its page is the unit FMC of cockpit-layout.mjs.
import { rectL, circL } from './lib/solid.mjs';
import { uvOf as C } from './lib/palette.mjs';

/** Every key: id (the H event is EMB120_FMC_<id>), centre as a fraction of the face, legend, size and letter height in metres. */
export const FMC_KEYS = (() => {
  const K = [], key = (id, x, y, t, w, h, th, col) => K.push({ id, x, y, t, w, h, th, ...(col ? { col } : {}) });
  // ten function keys (?); the seventh is blank on the photo and carries BACK (erase) here
  ['DATA', 'NAV', 'VNAV', 'DTO', 'LIST', 'PREV', 'BACK', 'FUEL', 'FPL', 'TUNE'].forEach((t, i) => key(t, 0.125 + i * 0.0806, 0.048, t, 0.0096, 0.0058, 0.0020, i === 0 ? '#9fd0e6' : null));
  ['NEXT', 'PERF', 'DIM', '\u25cf'].forEach((t, i) => key(i === 3 ? 'PWR' : t, 0.060, 0.255 + i * 0.1005, t, 0.0082, 0.0084, i === 3 ? 0.0040 : 0.0018));   // (?)
  for (let i = 0; i < 5; i++) for (const [s, x] of [['L', 0.130], ['R', 0.746]]) key(`LSK_${s}${i + 1}`, x, 0.175 + i * 0.1015, '\u2013', 0.0056, 0.0040, 0.0030);
  key('MENU', 0.826, 0.105, 'MENU', 0.0110, 0.0056, 0.0021);
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '#', '0', '\u00b1'].forEach((t, i) => key({ '#': 'HASH', '\u00b1': 'SIGN' }[t] || t, 0.818 + (i % 3) * 0.0665, 0.196 + Math.floor(i / 3) * 0.1015, t, 0.0086, 0.0094, 0.0046));
  key('MSG', 0.836, 0.600, 'MSG', 0.0110, 0.0060, 0.0024);
  const rows = [0.742, 0.838, 0.934], kx = (i) => 0.112 + i * 0.0862;
  ['A', 'B', 'C', 'D'].forEach((t, i) => key(t, kx(i), rows[0], t, 0.0108, 0.0092, 0.0046)); key('ENTER', kx(4.5), rows[0], 'ENTER', 0.0190, 0.0092, 0.0030); ['E', 'F', 'G', 'H'].forEach((t, i) => key(t, kx(6 + i), rows[0], t, 0.0108, 0.0092, 0.0046));
  ['IJKLMNOPQR', 'STUVWXYZ*'].forEach((r, j) => r.split('').forEach((t, i) => key(t === '*' ? 'STAR' : t, kx(i), rows[1 + j], t, 0.0108, 0.0092, t === '*' ? 0.0060 : 0.0046))); key('SP', kx(9), rows[2], 'SP', 0.0108, 0.0092, 0.0036);
  return K;
})();

export function drawFmc(f, P, scr) {
  const H = 0.012, U = (x) => f.u0 + x * (f.u1 - f.u0), V = (y) => f.v1 - y * (f.v1 - f.v0);
  const GREY = '#63686b', KEY = '#17181a', INK = '#e6e6df', FONT = 'Arial, Helvetica, sans-serif';
  f.rect(f.u0, f.v0, f.u1, f.v1, GREY, { r: 0 });
  f.rect(f.u0 + 0.0008, f.v0 + 0.0008, f.u1 - 0.0008, f.v1 - 0.0008, 'none', { r: 0.0012, stroke: '#50565a', sw: 0.0005 });
  f.groove(U(0.02), V(0.685), U(0.98), V(0.685), 0.0006);
  f.rect(U(0.100), V(0.645), U(0.166), V(0.115), '#23272a', { r: 0.0008 });   // strips under the line keys; the right one is pale
  f.rect(U(0.712), V(0.645), U(0.780), V(0.115), '#a9b0b6', { r: 0.0008 });
  f.keys = [];
  for (const { id, x, y, t, w, h, th, col = INK } of FMC_KEYS) {
    const u = U(x), v = V(y); f.rect(u - w / 2 - 0.0009, v - h / 2 - 0.0009, u + w / 2 + 0.0009, v + h / 2 + 0.0009, '#34383a', { r: 0.0009 }); f.hrect(u - w / 2 - 0.0007, v - h / 2 - 0.0007, u + w / 2 + 0.0007, v + h / 2 + 0.0007, 80, 0.0008);
    f.rect(u - w / 2, v - h / 2, u + w / 2, v + h / 2, KEY, { r: 0.0009 }); f.rect(u - w / 2 + 0.0007, v - h / 2 + 0.0007, u + w / 2 - 0.0007, v + h / 2 - 0.0007, 'none', { r: 0.0006, stroke: '#33363a', sw: 0.00035 });
    if (t) f.text(u, v, t, th, { font: FONT, weight: 700, col });
    // a node of its own per key: clicked and pressed by the behaviours (make-cfgs.mjs)
    f.keys.push({ id, u, v, make: (S) => S.tex.prism(f.F, rectL(u - w / 2, v - h / 2, u + w / 2, v + h / 2, 0.0011, 2), -0.0015, 0.0034, 0.0007, f.uv(u - w / 2 + 0.0006, v - h / 2 + 0.0006), { top: f.uv }) });
  }
  for (const [x, y] of [[0.030, 0.050], [0.955, 0.050], [0.065, 0.655], [0.955, 0.625], [0.030, 0.780], [0.970, 0.780]]) f.screw(U(x), V(y), 0.0017);
  const s = [scr.u - scr.size[0] / 2, scr.v - scr.size[1] / 2, scr.u + scr.size[0] / 2, scr.v + scr.size[1] / 2];
  f.rect(s[0] - 0.0022, s[1] - 0.0022, s[2] + 0.0022, s[3] + 0.0022, '#0c0d0f', { r: 0.0020 });
  f.add((S) => {
    S.gloss.bezel(f.F, rectL(s[0] - 0.0020, s[1] - 0.0020, s[2] + 0.0020, s[3] + 0.0020, 0.0020, 4), rectL(s[0], s[1], s[2], s[3], 0.0016, 4), -0.0005, 0.0016, 0.0006, 0.0045, C('ckBlack'));
    // quarter-turn fasteners in their ears, and the body shadow gap around the unit
    for (const [x, y] of [[0.012, 0.125], [0.985, 0.095], [0.022, 0.885], [0.985, 0.865]]) S.metal.lathe(f.F, U(x), V(y), [[0.0046, -0.004], [0.0046, 0.0012], [0.0038, 0.0024]], C('ckNickel'), { seg: 24 });
  });

  // ---- voice recorder control strip above the unit, on the lower centre panel itself ----
  const p = (x) => 0.003 + x * 0.147;
  P.sub(0.003, 0.0845, 0.150, 0.1285, null, { col: '#626a70', screws: false });
  for (const [x, y] of [[0.030, 0.1195], [0.965, 0.0985], [0.030, 0.0940]]) P.screw(p(x), y, 0.0024); for (const [x, y] of [[0.115, 0.1215], [0.120, 0.0895], [0.880, 0.1085], [0.885, 0.0925]]) P.screw(p(x), y, 0.0014);
  const tx = (u, v, t) => P.text(u, v, t, 0.0025, { font: FONT, weight: 600 });
  for (const x of [0.205, 0.490]) P.add((S) => {   // black fluted volume knobs with grey caps
    const u = p(x), v = x < 0.3 ? 0.1040 : 0.1105, w = 0.003;
    S.gloss.lathe(P.F, u, v, [[0.0142, w - 0.001], [0.0142, w + 0.0030], [0.0134, w + 0.0042]], C('ckBlack'), { seg: 40 }); S.gloss.lathe(P.F, u, v, [[0.0126, w + 0.0038], [0.0112, w + 0.0200], [0.0100, w + 0.0212]], C('ckBlack'), { seg: 40, flutes: 0.08 });
    S.metal.lathe(P.F, u, v, [[0.0090, w + 0.0205], [0.0090, w + 0.0216], [0.0084, w + 0.0220]], C('ckTrim'), { seg: 36 });
  });
  for (const [x, c, t] of [[0.670, 'ckGreen', 'TEST'], [0.830, 'ckRed', 'ERASE']]) { const u = p(x); tx(u, 0.1085, t); P.add((S) => { S.metal.lathe(P.F, u, 0.1195, [[0.0076, 0.002], [0.0076, 0.0058], [0.0066, 0.0070]], C('ckSteel'), { seg: 6 }); S.metal.lathe(P.F, u, 0.1195, [[0.0058, 0.0066], [0.0058, 0.0092]], C('ckSteel'), { seg: 24 }); S.gloss.lathe(P.F, u, 0.1195, [[0.0048, 0.0080], [0.0046, 0.0130], [0.0036, 0.0140]], C(c), { seg: 24 }); }); }
  tx(p(0.755), 0.0895, 'HEADSET'); P.add((S) => { S.metal.bezel(P.F, circL(p(0.755), 0.1000, 0.0066, 5), circL(p(0.755), 0.1000, 0.0032, 5), 0.002, 0.0078, 0.0010, -0.0030, C('ckSteel'), { inner: C('ckBlack') }); });
  // blank plate below the unit
  P.sub(0.003, -0.146, 0.150, -0.0345, null, { col: '#59616a', screws: false }); for (const [u, v] of [[0.012, -0.136], [0.141, -0.136]]) P.screw(u, v, 0.0030);
  void H;
}
