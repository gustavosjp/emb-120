// The liveries. Drawn from scratch in vectors; `id` is the folder texture.<id>, `cfg` goes to aircraft.cfg (build.py).
const LIVERIES = [];
const add = (id, cfg, draw) => LIVERIES.push({ id, ...cfg, draw });

add('PP-ISE', { name: 'InterBrasil Star', reg: 'PP-ISE', airline: 'INTERBRASIL', icao: 'ITB' }, () => {
  const NAVY = '#1c2a78', NAC_BLUE = '#1f3796'; base(WHITE, NAC_BLUE, WHITE, WHITE);
  both((c) => {
    exits(c, 'rgba(90,96,104,.55)', 0.007);
    ctx.save(); c.path([[-7.15, 2.35], [-6.85, 1.35], [-6.0, -0.75], [-5.75, -1.45], [-12, -1.45], [-12, 4.4], [-7.15, 4.4]]); ctx.fillStyle = NAVY; ctx.fill(); ctx.clip();
    // rainbow in small tiles, frayed towards the tail
    const B = [[[-11.1, 3.60], [-8.35, 2.45], [-6.15, -1.45], '#c9242b'], [[-11.1, 3.22], [-8.62, 2.10], [-6.62, -1.45], '#e8632a'], [[-11.0, 2.80], [-8.80, 1.72], [-6.98, -1.45], '#f6c321'], [[-10.9, 2.28], [-8.95, 1.28], [-7.30, -1.45], '#2f8f3a'], [[-10.8, 1.72], [-9.12, 0.84], [-7.68, -1.45], '#4bb7e2'], [[-10.7, 1.10], [-9.36, 0.42], [-8.15, -1.45], '#a596d2'], [[-10.6, 0.40], [-9.80, -0.02], [-9.1, -1.45]]].map(([a, m, d, c]) => [a, m.map((v, i) => 2 * v - (a[i] + d[i]) / 2), d, c]);   // ends and middle of every arc
    const Q = (k, t) => { const [a, b, d] = B[k], u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * d[0], u * u * a[1] + 2 * u * t * b[1] + t * t * d[1]]; }; let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const g = 4, tiles = new Map(), mid = (k, t, f) => { const p = Q(k, t), q = Q(k + 1, t); return c.pt(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f); };   // every tile belongs to one place of one arc
    for (let k = 0; k < 6; k++) for (let t = -0.02; t < 1.02; t += 0.0016) { const p = Q(k, t), q = Q(k + 1, t), n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 0.008); for (let j = 0; j < n; j++) { const [x, y] = mid(k, t, j / n), key = Math.floor(x / g) + ',' + Math.floor(y / g); if (!tiles.has(key)) tiles.set(key, [k, j / n, t]); } }
    for (const [key, [k0, f, t]] of tiles) { const wide = Math.min(1.12, 0.56 + 0.95 * Math.max(0, t - 0.12)), a = rnd(), b = rnd(), low = t > 0.52; let k = k0;
      if (f > wide + (a - 0.5) * 0.24) { if (!low || k === 5) continue; k++; } else if (low && f > 0.86 && a < 0.5 && k < 5) k++;
      if (k0 > 0 && f < b * 0.16) { if (!low) continue; k = k0 - 1; } if (k0 === 0 && f < 0.14) continue;   // the front of the red is a clean line, drawn below
      if (low && k > 1 && rnd() < 0.035) continue; const [i, j] = key.split(','); ctx.fillStyle = B[k][3]; ctx.fillRect(i * g, j * g, g + 0.3, g + 0.3); }
    ctx.beginPath(); for (let n = 0; n <= 80; n++) ctx.lineTo(...mid(0, -0.02 + n * 0.013, 0)); for (let n = 80; n >= 0; n--) ctx.lineTo(...mid(0, -0.02 + n * 0.013, 0.24)); ctx.closePath(); ctx.fillStyle = B[0][3]; ctx.fill();
    ctx.restore(); cap(c, '#22262c');
    const S = { font: 'Candara', weight: '700', color: '#20307f', skew: 0.24, small: 0.80 };
    c.text('InterBrasil', 1.84, 0.80, 0.29, { ...S, w: 2.55 }); c.text('TransBrasil', c.port ? 5.44 : 4.72, c.port ? -0.24 : -0.12, 0.12, { ...S, w: c.port ? 0.98 : 1.25 });
    c.text('PP-ISE', -3.35, 0.80, 0.19, { font: 'Gill Sans MT', color: '#20307f', w: 1.05 }); plate(c, 'ISE');
  });
  wings('PP-ISE', '#20307f');
});

const ROSE = (c, z, y, r) => { const [X, Y] = c.pt(z, y), R = r * M; ctx.save(); ctx.translate(X, Y); ctx.strokeStyle = '#f4f5f8'; ctx.lineCap = 'round'; ctx.lineWidth = R * 0.045; for (let k = 0; k < 48; k++) { const a = ((k + 0.5) * Math.PI) / 24; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.74, Math.sin(a) * R * 0.74); ctx.lineTo(Math.cos(a) * R * 0.88, Math.sin(a) * R * 0.88); ctx.stroke(); }
  for (const [off, len, w] of [[Math.PI / 4, 0.90, 0.36], [0, 1.0, 0.36]]) for (let k = 0; k < 4; k++) { const a = off + (k * Math.PI) / 2 - Math.PI / 2, tip = [Math.cos(a) * R * len, Math.sin(a) * R * len]; for (const s of [-1, 1]) { const b = a + (s * Math.PI) / 8, lit = (s < 0) !== (Math.cos(a) < -0.1 && off !== 0); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(...tip); ctx.lineTo(Math.cos(b) * R * w, Math.sin(b) * R * w); ctx.closePath(); ctx.fillStyle = lit ? '#f7cf2c' : '#c9930f'; ctx.fill(); } } ctx.restore(); };
const varig = (reg, tail, script) => () => { base(); both((c) => { exits(c, 'rgba(120,126,134,.55)', 0.007); fin(c, c.grad([0, 4.2], [0, 1.0], [[0, '#1b2374'], [1, '#232c8c']])); cap(c); ROSE(c, -9.42, 2.72, 0.86); script(c);
  c.flag(-5.08, 0.56, 0.34, '#23262b'); c.text(reg, -6.45, 0.56, 0.25, { font: 'Gill Sans MT', weight: 400, color: '#262b36', w: 1.55 }); brasilia(c, 4.62, -0.46); c.text('VARIG', 2.52, -0.42, 0.13, { font: 'Lucida Sans', color: '#1d2027', w: 1.05, skew: 0.12, space: 0.05 }); plate(c, tail); }); wings(reg, '#262b36'); };

add('PT-SLD', { name: 'Rio-Sul, Varig', reg: 'PT-SLD', airline: 'RIO SUL', icao: 'RSL' }, varig('PT-SLD', 'LD', (c) => c.brush([
  [[48, 22, 1], [55, 40, 3], [57, 62, 1]], [[114, 26, 2], [97, 60, 6], [76, 95, 7], [50, 128, 3], [28, 150, 1]], [[72, 14, 9], [100, 17, 5], [122, 26, 4], [131, 38, 6], [122, 51, 4], [98, 62, 3]], [[98, 60, 4], [92, 85, 8], [105, 115, 11], [135, 135, 9], [168, 143, 2]],
  [[176, 66, 4], [167, 98, 8], [178, 116, 3]], [[214, 70, 4], [198, 84, 6], [202, 110, 6], [222, 106, 4], [228, 82, 5], [213, 70, 4]],
  [[266, 52, 1], [276, 32, 3], [302, 24, 4], [322, 27, 5]], [[322, 27, 6], [296, 30, 9], [286, 48, 10], [302, 72, 11], [312, 92, 9], [298, 109, 6], [268, 112, 2]],
  [[342, 74, 4], [333, 100, 8], [347, 113, 4], [364, 98, 3], [373, 74, 4], [366, 104, 7], [382, 111, 2]], [[398, 110, 2], [440, 82, 4], [488, 50, 5], [496, 36, 5], [478, 38, 4], [450, 65, 6], [431, 96, 7], [446, 111, 4], [484, 92, 1]]],
  (x, y) => [c.port ? 2.92 - (x - 32) * 0.00937 : -1.43 + x * 0.0104, 0.36 - (y - 70) * 0.0101], '#c4722a', 0.0118)));

add('PT-MNG', { name: 'Nordeste, Varig', reg: 'PT-MNG', airline: 'NORDESTE', icao: 'NES' }, varig('PT-MNG', 'NG', (c) => c.brush([
  [[12, 84, 1], [24, 98, 3], [40, 86, 4], [53, 50, 5], [59, 24, 3], [50, 17, 2], [43, 30, 1]], [[52, 21, 3], [70, 45, 7], [95, 80, 10], [112, 93, 3]], [[112, 93, 3], [119, 68, 5], [129, 46, 4], [143, 36, 3], [154, 43, 1]],
  [[146, 60, 3], [131, 72, 6], [138, 90, 5], [154, 82, 4], [157, 66, 5], [146, 60, 3]], [[168, 60, 3], [175, 68, 5], [169, 90, 6]], [[174, 70, 3], [187, 58, 4], [199, 63, 3]],
  [[226, 66, 3], [210, 70, 5], [208, 88, 6], [222, 90, 4], [234, 70, 4]], [[238, 90, 3], [236, 64, 6], [224, 40, 5], [202, 24, 3], [180, 19, 2], [160, 26, 2], [148, 44, 1]],
  [[245, 80, 2], [263, 67, 3], [260, 56, 3], [247, 66, 5], [247, 84, 6], [262, 90, 3], [277, 80, 1]], [[296, 60, 3], [283, 69, 5], [294, 81, 6], [284, 92, 4], [270, 88, 1]],
  [[322, 32, 3], [311, 64, 7], [308, 87, 6], [321, 92, 2]], [[292, 57, 2], [314, 54, 3], [338, 48, 2]], [[336, 82, 2], [370, 64, 3], [380, 49, 3], [367, 45, 4], [352, 62, 7], [354, 88, 8], [385, 103, 6], [430, 109, 4], [470, 105, 3], [491, 93, 2], [478, 84, 1]]],
  (x, y) => [c.port ? 2.95 - (x - 12) * 0.00985 : -1.25 + (x - 27) * 0.01055, 0.36 - (y - 55) * 0.0105], '#26282e', 0.0124)));

add('PT-SRC', { name: 'Rio-Sul, 1990', reg: 'PT-SRC', airline: 'RIO SUL', icao: 'RSL' }, () => {
  const T = '#45a3c4', B = '#1d4fa8', N = '#161f58'; base();
  both((c) => {
    exits(c, '#4a5058', 0.012, true);
    { let d = 0; for (const [col, w] of [[T, 0.84], [B, 0.80], [N, 1.42]]) { const E = [[-5.62, -1.45], [-6.95, 1.25], [-9.42, 4.42]], u = d + w; c.fill([...E.map(([z, y]) => [z - d, y]), ...E.slice().reverse().map(([z, y]) => [z - u, y])], col); d = u + 0.07; } } cap(c);
    { const [X, Y] = c.pt(-9.63, 2.75), R = 0.70 * M; ctx.save(); ctx.translate(X, Y); ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fillStyle = '#0c1338'; ctx.fill(); ctx.save(); ctx.clip();
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const q = R * 0.68, g = ctx.createRadialGradient(a * q, b * q, 0, a * q, b * q, R * 0.62); g.addColorStop(0, '#b9dbe6'); g.addColorStop(0.32, '#5f9fd0'); g.addColorStop(0.62, '#2450a6'); g.addColorStop(1, '#0c1338'); ctx.fillStyle = g; ctx.fillRect(Math.min(0, a * R), Math.min(0, b * R), R, R); }
      ctx.beginPath(); for (let k = 0; k < 4; k++) { const p = (r, t) => [Math.cos((k * Math.PI) / 2 + t) * r * R, Math.sin((k * Math.PI) / 2 + t) * r * R]; if (!k) ctx.moveTo(...p(1.02, -0.035)); else ctx.lineTo(...p(1.02, -0.035)); ctx.lineTo(...p(1.02, 0.035)); ctx.lineTo(...p(0.62, 0.05)); ctx.quadraticCurveTo(...p(0.26, Math.PI / 4), ...p(0.62, Math.PI / 2 - 0.05)); } ctx.closePath(); ctx.fillStyle = '#eef1f5'; ctx.fill(); ctx.restore(); ctx.strokeStyle = '#eef1f5'; ctx.lineWidth = R * 0.055; ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.stroke(); ctx.restore(); }
    c.flag(2.98, 0.78, 0.24, '#23262b'); c.text('RIO-SUL', 1.68, 0.78, 0.27, { font: 'Arial Black', weight: 400, color: '#1c4f9c', w: 2.16 });
    c.text('PT-SRC', -4.62, 0.76, 0.19, { font: 'Bahnschrift', weight: 400, color: '#2b3038', w: 1.35 }); c.text('EMB 120', -5.3, 1.38, 0.07, { color: '#2b3038', skew: 0.15 }); plate(c, 'RC');
  });
  nac((c) => { let z = 1.95; for (const [col, w] of [[T, 0.42], [B, 0.46], [N, 0.52]]) { c.fill([[z, -1.4], [z - 1.4, 0.48], [z - w - 1.4, 0.48], [z - w, -1.4]], col); z -= w + 0.05; } }); wings('PT-SRC', '#1c3f86');
});

const faixa = (c, w, col, up = 0) => { const P = smooth([[8.4, -0.62], [7.2, -0.42], [5.8, -0.17], [4.3, -0.02], [2.5, 0.04], [0, 0.05], [-3, 0.10], [-5.5, 0.24], [-7.5, 0.44], [-9, 0.62], [-10.1, 0.74]], false); c.path([...P.map(([z, y]) => [z, y + up + w(z) / 2]), ...P.slice().reverse().map(([z, y]) => [z, y + up - w(z) / 2])]); ctx.fillStyle = col; ctx.fill(); };
add('FAB-2008', { name: 'Força Aérea Brasileira C-97, branco', reg: 'FAB2008', airline: 'BRAZILIAN AIR FORCE', icao: 'BRS', military: 1 }, () => {
  base(); both((c) => {
    faixa(c, (z) => (z > 4 ? 0.05 + 0.13 * Math.max(0, (8.4 - z) / 4.4) : z < -4 ? 0.18 - 0.018 * (-4 - z) : 0.18), '#1f2c55'); exits(c, '#7c2a2c', 0.016);
    c.fill([[AFT(1.0) - 0.3, 1.0], [AFT(1.0) + 0.41, 1.0], [AFT(3.74) + 0.41, 3.74], [AFT(3.74) - 0.3, 3.74]], '#e59a18'); c.fill([[AFT(1.0) + 0.41, 1.0], [AFT(1.0) + 0.80, 1.0], [AFT(3.74) + 0.80, 3.74], [AFT(3.74) + 0.41, 3.74]], '#1f5a3f');
    for (const [t, y] of [['C-97', 3.46], ['2008', 3.20]]) c.text(t, -9.52, y, 0.155, { font: 'Bahnschrift', weight: 400, color: '#1d2230' });
    { const E = [[0, 0.40], [0.06, 0.10], [0.24, -0.16], [0.20, -0.20], [0.09, -0.17], [0, -0.25], [-0.09, -0.17], [-0.20, -0.20], [-0.24, -0.16], [-0.06, 0.10]]; c.fill(E.map(([a, b]) => [-8.98 + a, 2.45 + b]), '#2458a8'); const [x, y] = c.pt(-8.98, 2.33); ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.strokeStyle = '#16356b'; ctx.lineWidth = 4; ctx.stroke(); }
    c.text('FORÇA AÉREA BRASILEIRA', 0.42, 0.90, 0.17, { font: 'Bahnschrift', weight: 600, color: '#35416e', w: 3.6, space: 0.03 }); c.flag(2.86, 0.80, 0.30); brasilia(c, -6.25, 1.62, '#2d5a35');
    c.text('08', 6.95, -0.62, 0.14, { font: 'Bahnschrift', weight: 600, color: '#1d2230' }); c.line([[2.58, 0.02], [2.58, -1.2]], '#8e2a2a', 0.03);
  });
});
add('FAB-2020', { name: 'Força Aérea Brasileira C-97, cinza', reg: 'FAB2020', airline: 'BRAZILIAN AIR FORCE', icao: 'BRS', military: 1 }, () => {
  const G = '#b3bec2', K = '#16181b'; base(G, G, G, G); both((c) => {
    exits(c, K, 0.026); for (const [t, y] of [['C-97', 3.46], ['2020', 3.20]]) c.text(t, -9.52, y, 0.155, { font: 'Bahnschrift', weight: 600, color: K });
    c.text('FORÇA AÉREA BRASILEIRA', 0.36, 0.92, 0.17, { font: 'Bahnschrift', weight: 700, color: K, w: 3.6, space: 0.03 }); c.flag(2.86, 0.80, 0.30, K); c.text('20', 7.05, -0.62, 0.13, { font: 'Bahnschrift', weight: 600, color: K });
    { const [x, y] = c.pt(-6.0, 0.42), S = []; for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5 - Math.PI / 2, r = (k % 2 ? 0.095 : 0.24) * M; S.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } ctx.strokeStyle = '#4a5054'; ctx.lineWidth = 2; ctx.beginPath(); S.forEach((p, k) => (k ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 0.07 * M, 0, 7); ctx.stroke(); }
    // small mascot under a board, drawn freely
    { const [x, y] = c.pt(-8.50, 2.16), S = c.port ? -1 : 1; ctx.save(); ctx.translate(x, y); ctx.scale(S * 1.15, 1.15); ctx.lineJoin = 'round'; ctx.strokeStyle = K; ctx.fillStyle = '#8b979b'; ctx.fillRect(-20, -62, 42, 32); ctx.lineWidth = 1.6; ctx.strokeRect(-20, -62, 42, 32);
      const E = (X, Y, a, b, f) => { ctx.beginPath(); ctx.ellipse(X, Y, a, b, 0, 0, 7); ctx.fillStyle = f; ctx.fill(); ctx.stroke(); }; ctx.beginPath(); ctx.moveTo(-10, 24); ctx.quadraticCurveTo(-30, 32, -34, 14); ctx.quadraticCurveTo(-22, 20, -10, 12); ctx.closePath(); ctx.fillStyle = K; ctx.fill();
      E(0, 12, 13, 17, '#c9d2d5'); E(6, -14, 16, 12, '#c9d2d5'); E(22, -10, 7, 5, '#c9d2d5'); E(12, -17, 2.6, 3.4, K); E(-6, 30, 9, 4, K); E(8, 30, 9, 4, K); E(-6, -20, 4, 9, K); ctx.restore(); }
    c.text('◄ PERIGO ►', 2.58, -0.02, 0.055, { color: K, w: 0.62 }); for (const z of c.port ? [0.24] : [0.24, -1.77]) c.text('SAÍDA', z, 0.665, 0.04, { color: '#a02525' });
  });
});

const oceanSwoosh = (c, a, b) => { const P = (L) => L.map(([x, y]) => [-10.54 + (x - 912) * 0.0077, 2.45 - (y - 590) * 0.0075]); c.fill(P([[960, 553], [1010, 556], [1050, 558], [1070, 556], [1120, 566], [1190, 575], [1212, 588], [1222, 604], [1243, 625], [1200, 606], [1180, 604], [1130, 588], [1075, 580], [1080, 575], [1030, 570], [1035, 566], [985, 560]]), a); c.fill(P([[930, 582], [1000, 586], [1040, 588], [1060, 586], [1130, 600], [1200, 616], [1225, 630], [1252, 645], [1190, 638], [1130, 630], [1070, 614], [1075, 608], [1010, 598], [1020, 594], [965, 588]]), b); };
const ocean = (reg, body, band, a, b, col, regCol) => () => { base(body, body, body, body); both((c) => {
  exits(c, col, 0.026, true); c.fill([[-6, 3.02], [-12, 3.02], [-12, 1.98], [-6, 1.98]], c.grad([0, 3.02], [0, 1.98], band)); oceanSwoosh(c, a, b);
  c.text(reg.slice(-2), -9.12, 3.52, 0.15, { font: 'Bahnschrift', weight: 600, color: regCol }); c.text('OceanAir', 1.85, 0.80, 0.30, { font: 'Eras Bold ITC", "Eras ITC', weight: 700, color: col, w: 2.48, skew: 0.17 });
  c.flag(c.port ? -0.52 : -0.62, 0.74, 0.30, '#23262b'); c.text(reg, -6.4, 0.56, 0.24, { font: 'Gill Sans MT', color: regCol, w: 1.5 }); brasilia(c, 4.55, -0.28); plate(c, reg.slice(-2)); }); wings(reg, regCol); };
add('PT-SLC', { name: 'OceanAir, letras azuis', reg: 'PT-SLC', airline: 'OCEANAIR', icao: 'ONE' }, ocean('PT-SLC', '#eceedd', [[0, '#a9c5de'], [0.49, '#b9cfe2'], [0.5, '#d9dcea'], [1, '#dfe0ec']], '#b2282c', '#1f2338', '#2359a6', '#2b59a0'));
add('PT-SRF', { name: 'OceanAir, letras vermelhas', reg: 'PT-SRF', airline: 'OCEANAIR', icao: 'ONE' }, ocean('PT-SRF', WHITE, [[0, '#cfd1d2'], [1, '#d3d5d6']], '#cf2027', '#17181b', '#cc1f26', '#1b1d21'));

const sete = (c, z, y, h, w, col) => { const [X, Y] = c.pt(z, y), H = h * M, W = w * M; ctx.save(); ctx.translate(X, Y); ctx.transform(1, 0, -0.42, 1, 0, 0); ctx.strokeStyle = col; ctx.lineWidth = H * 0.165; ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; const p = (x, q) => [(x - 0.5) * W, (0.5 - q) * H];
  const L = (P) => { ctx.beginPath(); P.forEach((q, i) => (!i ? ctx.moveTo(...p(...q)) : q.length === 4 ? ctx.quadraticCurveTo(...p(q[0], q[1]), ...p(q[2], q[3])) : ctx.lineTo(...p(...q)))); ctx.stroke(); };
  L([[-0.02, 0.0825], [0.16, 0.0825], [0.235, 0.0825, 0.235, 0.24], [0.235, 0.40, 0.165, 0.49], [0.08, 0.58, 0.08, 0.74], [0.08, 0.9175, 0.17, 0.9175], [1.0, 0.9175]]); L([[0.315, 0.74], [0.315, 0.0825], [0.52, 0.0825]]); L([[0.30, 0.47], [0.50, 0.47]]); L([[0.625, 0.88], [0.625, 0]]); L([[0.755, 0.74], [0.755, 0.0825], [0.97, 0.0825]]); L([[0.74, 0.47], [0.95, 0.47]]); L([[0.30, 0.68], [0.55, 0.68]]); L([[0.74, 0.68], [0.98, 0.68]]); ctx.restore(); };
add('PR-STE', { name: 'SETE Linhas Aéreas', reg: 'PR-STE', airline: 'SETE', icao: 'SLX' }, () => { const G = '#94999c', R = '#d2263f'; base(WHITE, G, WHITE, WHITE); both((c) => { exits(c, '#838b90', 0.014, true); fin(c, G); cap(c, G); sete(c, 2.02, 0.42, 0.88, 1.75, R); sete(c, -9.42, 2.55, 0.45, 1.10, '#c41f35');
  c.text('PR-STE', -6.4, 0.56, 0.24, { font: 'Gill Sans MT', color: '#3d4247', w: 1.5 }); brasilia(c, 3.0, -0.62); plate(c, 'STE'); }); wings('PR-STE', '#3d4247'); });

add('PT-WJG', { name: 'Rico Linhas Aéreas', reg: 'PT-WJG', airline: 'RICO', icao: 'RLE' }, () => { const R = '#b3101f', D = '#a3112a'; base(WHITE, '#a7abad', WHITE, WHITE); both((c) => {
  exits(c, D, 0.026, true); ctx.save(); c.path([...FOOT.map(([z, y]) => [z, y]), [-12, 0.55], [-12, 4.4], [-3.4, 4.4]]); ctx.fillStyle = R; ctx.fill(); ctx.clip();
  const q = (x, y) => { const Y = 3.9 - (y - 1075) * 0.0149; return [AFT(Y) + (1550 - (y - 1075) * 0.326 - x) * 0.0153, Y]; };
  c.blob([[1155, 1236], [1230, 1243], [1300, 1235], [1345, 1210], [1372, 1180], [1378, 1150], [1368, 1128], [1385, 1110], [1425, 1101], [1480, 1098], [1580, 1096], [1580, 1130], [1530, 1142], [1508, 1160], [1490, 1190], [1490, 1212], [1512, 1232], [1560, 1245], [1550, 1290], [1484, 1285], [1448, 1276], [1420, 1262], [1414, 1238], [1430, 1212], [1468, 1188], [1486, 1165], [1478, 1148], [1455, 1142], [1425, 1147], [1407, 1162], [1408, 1188], [1392, 1217], [1350, 1243], [1290, 1254], [1220, 1250]].map((p) => q(...p)), WHITE); ctx.restore();
  c.text('RI', c.port ? 2.52 : 1.18, 0.46, 0.76, { font: 'Bookman Old Style', color: R, w: 1.05, skew: 0.10 }); c.text('CO', c.port ? 1.27 : 2.44, 0.46, 0.76, { font: 'Bookman Old Style', color: R, w: 1.36, skew: 0.16 });
  c.text('www.voerico.com.br', c.port ? -1.95 : -2.35, 0.84, 0.15, { font: 'Verdana', weight: 400, color: '#5b6484', w: 2.5 }); c.text('PT-WJG', -6.35, 0.58, 0.22, { font: 'Gill Sans MT', color: D, w: 1.4 }); c.text('(92)3652-1696', c.port ? 5.44 : 5.0, -0.24, 0.11, { color: D, w: c.port ? 0.98 : 1.4 }); c.flag(4.31, 0.56, 0.18); c.text('Brasilia', -4.95, 1.52, 0.07, { color: '#f0dfe0', skew: 0.2 }); plate(c, 'JG'); }); wings('PT-WJG', D); });

add('PP-PSC', { name: 'Embraer, demonstração', reg: 'PP-PSC', airline: 'EMBRAER', icao: 'EMB' }, () => {
  const GOLD = '#d9a03a', INK = '#1d2f7d', LOW = [[8.3, -0.70], [6.5, -0.62], [4.5, -0.54], [2.9, -0.48], [0, -0.40], [-3.1, -0.28], [-5.5, -0.10], [-8, 0.18], [-10.2, 0.45]], TOP = [[8.3, -0.70], [6.5, -0.42], [4.6, -0.16], [3.0, 0.02], [1.8, 0.20], [0.7, 0.45], [-0.3, 0.82], [-1.2, 1.18], [-2.0, 1.50]]; base(); both((c) => {
    exits(c, 'rgba(190,200,220,.75)', 0.014); const low = smooth(LOW), top = smooth(TOP);
    c.path([...top, [-2.6, 1.9], [-12, 1.9], ...low.slice().reverse()]); ctx.fillStyle = c.grad([0, 1.45], [0, -0.55], [[0, '#2149b4'], [0.45, '#1f3f9f'], [0.62, '#182a6c'], [1, '#131c46']]); ctx.fill(); c.line(low.map(([z, y]) => [z, y - 0.035]), GOLD, 0.045);
    exits(c, 'rgba(190,200,220,.55)', 0.012);
    ctx.save(); fin(c, c.grad([0, 4.2], [0, 1.0], [[0, '#172660'], [1, '#1b2f7c']])); c.path([...FOOT, [-12, 0.6], [-12, 3.86], [-3.4, 3.86]]); ctx.clip();
    const TIP = [-8.26, 2.22], CH = [[-9.89, 3.54], TIP, [-9.67, 0.98], [-10.02, 0.98], [-9.0, 2.2], [-10.16, 3.54]];
    for (let y = 0.72; y < 3.8; y += 0.115) { const front = y > TIP[1] ? TIP[0] + ((y - TIP[1]) / (3.54 - TIP[1])) * (-9.89 - TIP[0]) : -3.4; c.line([[-12, y], [Math.min(front, -3.4), y]], 'rgba(203,184,150,.85)', 0.016); }
    ctx.save(); c.path(CH); ctx.clip(); for (let y = 0.72; y < 3.8; y += 0.115) c.line([[-12, y], [-7, y]], '#e2a02c', 0.062); ctx.restore(); c.fill([[-8.72, 2.60], [-8.95, 2.63], [-9.25, 2.66], [-9.0, 2.57]], '#e2a02c'); ctx.restore(); cap(c);
    c.text('EMB 120', c.port ? 1.90 : 1.98, 0.80, 0.31, { font: 'Arial Black', weight: 400, color: INK, w: c.port ? 2.4 : 2.5, skew: c.port ? 0 : 0.22 }); c.text('PP-PSC', -2.75, 0.84, 0.20, { font: 'Bahnschrift', weight: 700, color: '#f4f6fa', w: 1.25, skew: c.port ? 0 : 0.2 }); });
  nac((c) => { const F = [[2.5, -0.62], [1.4, -0.60], [0.2, -0.50], [-1.0, -0.36], [-2.4, -0.18]], P = smooth(F); c.path([...P, [-2.4, 0.5], [2.5, 0.5]]); ctx.fillStyle = c.grad([0, 0.4], [0, -0.6], [[0, '#2149b4'], [0.6, '#1d3890'], [1, '#141f50']]); ctx.fill(); c.line(P, GOLD, 0.04);
    const L = c === NAC.L, a = L ? 2.0 : 1.12 + 0.84, s = -0.27; for (const k of [1, -1]) c.fill([[a, s], [a - 0.20, s + 0.17 * k], [a - 0.30, s + 0.17 * k], [a - 0.13, s + 0.02 * k], [a - 0.13, s]], '#f4f6fa'); c.fill([[a - 0.05, s + 0.022], [a - 0.34, s + 0.022], [a - 0.38, s], [a - 0.34, s - 0.022], [a - 0.05, s - 0.022]], '#f4f6fa'); nacText(c, 'EMBRAER', L ? 1.17 : 1.12, s, 0.12, { font: 'Arial Black', weight: 400, color: '#f4f6fa' }); });
  wings('PP-PSC', INK);
});

// ---- second set. METAL and MIRROR (paint.js) are bare metal: polished skin and mirror finish. draw.mjs finds where they are used and writes assets/livery/paint/<id>.metal.png.
const shift = (E, d) => E.map(([z, y]) => [z + d, y]);

add('PT-MFB', { name: 'Pantanal', reg: 'PT-MFB', airline: 'PANTANAL', icao: 'PTN' }, () => { const B = '#1f55a0', O = '#c8552c'; base(); both((c) => {
  const band = (a, b, col) => c.fill([[a + 0.68 * 1.3, 0], [a, 1.3], [a - 0.14, 1.5], [b - 0.14, 1.5], [b, 1.3], [b + 0.68 * 1.3, 0], [b + 0.68 * 1.3 + 0.75, -1.45], [a + 0.68 * 1.3 + 0.75, -1.45]], col);
  band(0.42, -1.61, O); band(-1.75, -3.65, B); exits(c, WHITE, 0.03); if (c.port) c.frame(3.655, 0.275, 1.01, 1.79, 0.17, '#2b4f96', 0.022);
  c.text('PANTANAL', 2.03, 0.83, 0.25, { color: B, w: 1.92 }); c.text('PT-MFB', -7.35, 0.58, 0.25, { font: 'Bahnschrift', weight: 400, color: '#2b3a78', w: 1.4 }); brasilia(c, -6.3, 1.52);
  // the bird of the marsh in front of the sun
  { const [Z, Y] = [-9.42, 2.42], r = 0.63, P = (L) => L.map(([a, b]) => [Z - a * r, Y + b * r]), D = smooth(P([[1, 0], [0.7, 0.7], [0, 1], [-0.7, 0.7], [-1, 0], [-0.7, -0.7], [0, -1], [0.7, -0.7]]), true); ctx.save(); c.path(D); ctx.fillStyle = c.grad([Z + r, Y + r], [Z - r, Y - r], [[0, '#e0922c'], [0.55, '#cf6a2a'], [1, '#b9482a']]); ctx.fill(); ctx.clip();
    c.blob(P([[-0.66, 0.02], [-0.42, 0.18], [-0.10, -0.12], [0.06, -0.46], [-0.02, -0.92], [-0.30, -1.1], [-0.72, -0.72], [-0.80, -0.30]]), '#ece6d8');
    c.blob(P([[-0.36, 0.80], [-0.12, 0.96], [0.12, 0.78], [0.40, 0.44], [0.62, 0.32], [0.88, 0.24], [0.60, 0.17], [0.27, 0.20], [0.16, 0.00], [-0.02, 0.02], [-0.22, 0.14], [-0.34, 0.24], [-0.36, 0.50]]), '#17171a'); c.blob(P([[-0.03, 0.06], [0.12, 0.02], [0.17, -0.08], [0.06, -0.20], [-0.03, -0.10]]), '#c3202c'); ctx.restore(); }
  plate(c, 'FB'); }); wings('PT-MFB', '#2b3a78'); });

add('PT-FLY', { name: 'META', reg: 'PT-FLY', airline: 'META', icao: 'MSQ', metal: 1 }, () => { const N = '#1f2a5c'; base(WHITE, MIRROR); both((c) => { exits(c, 'rgba(110,116,126,.6)', 0.010, true);
  fin(c, c.grad([0, 4], [0, 1.2], [[0, '#19214a'], [1, '#222e66']])); cap(c, '#19214a'); c.text('META', -9.22, 2.28, 0.43, { font: 'Arial Black', weight: 400, color: '#f4f5f8', w: 1.66 }); c.text('◄ BRASILIA', -6.1, 1.52, 0.075, { color: '#e8eaf0', w: 0.55 });
  const L = (P) => P.map(([x, y]) => [8.2 - (470 + (x - 990) / 5.82) / 46.6 + 1.08, 1.3 - ((y - 605) / 5.82 - 3) / 46]);
  const S = [[[1046, 1108], [1062, 1040], [1105, 945], [1160, 852], [1190, 812], [1235, 795], [1200, 850], [1130, 945], [1080, 1040], [1060, 1112]], [[1050, 1122], [1066, 1130], [1090, 1100], [1125, 1045], [1190, 972], [1200, 1060], [1206, 1150], [1216, 1200], [1238, 1206], [1262, 1160], [1300, 1060], [1350, 960], [1415, 890], [1380, 880], [1325, 882], [1296, 930], [1268, 1000], [1257, 1032], [1251, 960], [1256, 880], [1272, 822], [1268, 788], [1240, 800], [1232, 850], [1215, 898], [1180, 920], [1130, 962], [1085, 1030], [1058, 1090]],
    [[1365, 820], [1400, 770], [1450, 720], [1500, 692], [1540, 689], [1553, 710], [1540, 765], [1514, 830], [1498, 900], [1502, 955], [1517, 1000], [1545, 950], [1565, 905], [1600, 902], [1637, 908], [1600, 945], [1560, 1012], [1532, 1080], [1510, 1112], [1480, 1096], [1455, 1040], [1436, 960], [1430, 890], [1432, 835], [1400, 815]], [[1665, 795], [1720, 773], [1775, 783], [1830, 825], [1870, 848], [1908, 856], [1870, 878], [1800, 882], [1740, 876], [1680, 862], [1650, 830]], [[1772, 918], [1830, 915], [1880, 895], [1908, 880], [1908, 920], [1860, 942], [1810, 936]]];
  for (const P of S) c.blob(L(P), N);
  c.text('www.voemeta.com', 0.62, 0.92, 0.17, { font: 'Arial', color: '#1b1d22', w: 2.2, skew: 0.18 }); c.flag(4.83, 0.02, 0.29); c.text('PT-FLY', -7.35, 0.58, 0.25, { font: 'Bahnschrift', weight: 400, color: '#2a2f3a', w: 1.35 }); plate(c, 'LY'); }); wings('PT-FLY', '#2a2f3a'); });

const TRIPS = { airline: 'TRIP', icao: 'TIB', reg: 'PP-PTA' };
add('PP-PTA', { name: 'TRIP, quadrados', ...TRIPS }, () => { const N = '#23266f', B = '#2e86e6', G = '#a3a8ad'; base(WHITE, N); both((c) => { exits(c, 'rgba(150,156,164,.8)', 0.012, true);
  const q = (z0, z1, y0, y1, col) => c.fill([[z0, y0], [z1, y0], [z1, y1], [z0, y1]], col);
  c.fill([[-7.55, 1.6], [-7.72, 1.05], [-7.92, 0.60], [-9.20, 0.60], [-9.20, 1.6]], G); ctx.save(); c.path([...FOOT, [-12, 0.6], [-12, 4.4], [-3.62, 4.4]]); ctx.fillStyle = WHITE; ctx.fill(); ctx.clip();
  q(-6, -9.7, 3.59, 4.4, N); q(-9.7, -10.3, 3.12, 4.4, G); q(-10.33, -12, 3.5, 4.4, N); q(-6, -10.0, 2.80, 3.59, B); q(-9.7, -10.03, 3.12, 3.59, N); q(-9.22, -10.0, 0, 2.80, N); q(-10.0, -12, 0, 2.80, G);
  q(-7.18, -7.64, 0, 2.6, G); q(-7.64, -8.17, 0, 2.14, N); q(-8.17, -8.72, 1.53, 2.14, G); q(-8.17, -8.72, 0, 1.53, N); q(-8.72, -9.22, 0, 1.53, B); ctx.restore();
  const ring = (z, y, s, t, col) => { q(z, z - s, y, y + s, col); q(z - t, z - s + t, y + t, y + s - t, WHITE); }; ring(-7.42, 0.02, 0.80, 0.16, B); ring(-6.82, 0.02, 0.55, 0.12, '#1c1f5c');
  const S = { font: 'Arial Black', weight: 400, color: N }; c.text('TRIP', 3.62, -0.24, 0.45, { ...S, w: 2.62, space: 0.03, colors: [['TR', N], ['I', B], ['P', N]] });
  c.text('voetrip.com.br', 0.4, 0.92, 0.18, { font: 'Verdana', color: '#4a92d8', w: 2.0, space: 0.02 }); c.text('PP-PTA', -4.1, 0.88, 0.22, { weight: 400, color: N, w: 1.35, skew: 0.18 }); c.flag(3.1, 0.88, 0.32); plate(c, 'PTA'); }); wings('PP-PTA', N); });

add('PP-PTA-2', { name: 'TRIP, pinceladas', title: 'PP-PTA 2', ...TRIPS }, () => { const N = '#222a68', R = '#c8323f'; base(); both((c) => { exits(c, 'rgba(120,126,134,.55)', 0.010, true);
  const E = smooth([[-6.35, 1.86], [-6.60, 1.74], [-7.40, 1.48], [-7.92, 1.28], [-8.40, 1.05], [-8.77, 0.70], [-8.95, 0.20], [-9.02, -0.6]]), all = (d) => [...shift(E, d), [-12, -0.6], [-12, 4.4], [-6.35 + d, 4.4]];
  c.fill(all(0.10), R); c.fill(all(0), N); cap(c, N);
  const m = (x, y) => [-6.02 - (x - 100) * 0.00575 - (y - 480) * 0.0004, 1.30 - (y - 410) * 0.0072], T = [[[215, 402, 14], [262, 425, 40], [300, 470, 56], [335, 530, 50], [362, 580, 44], [345, 612, 16]], [[320, 400, 14], [380, 420, 34], [425, 460, 46], [452, 520, 44], [462, 580, 16]], [[400, 402, 14], [450, 425, 40], [482, 480, 52], [492, 560, 50], [478, 620, 34], [440, 634, 8]],
    [[172, 418, 10], [212, 436, 42], [236, 490, 52], [236, 545, 46], [212, 592, 16]], [[106, 462, 6], [140, 480, 34], [170, 520, 30], [200, 570, 34], [214, 594, 14]], [[120, 480, 14], [146, 520, 24], [146, 570, 30], [122, 625, 28], [82, 660, 18], [38, 664, 3]]];
  const off = (S, dx, dy, k) => S.map(([x, y, w]) => [x - dx, y + dy, w * k]);
  for (const S of T) c.brush([off(S, 13, 4, 1)], m, R, 0.0068); for (const S of T) c.brush([S], m, N, 0.0068);
  for (const [a, b] of [[[88, 462], [126, 474]], [[90, 474], [130, 486]], [[104, 448], [132, 472]], [[112, 444], [140, 470]]]) c.brush([[[...a, 1], [...b, 9]]], m, N, 0.0068);
  for (const S of [[[186, 432, 1], [206, 480, 5], [204, 540, 1]], [[262, 440, 1], [306, 512, 4], [322, 556, 1]], [[432, 452, 1], [440, 500, 4], [446, 540, 1]], [[140, 500, 1], [150, 540, 4], [138, 590, 1]]]) c.brush([S], m, WHITE, 0.0068);
  c.text('TRIP', -9.36, 1.98, 0.50, { font: 'Rockwell', weight: 800, color: '#f6f6f4', w: 1.50 });
  { const s = c.port ? -1 : 1, o = -9.36 + s * 0.22; for (const [dz, dy] of [[0, 0], [0.16, 0.07]]) c.blob([[o + s * (dz - 0.24), 2.36 + dy], [o + s * (dz - 0.12), 2.47 + dy], [o + s * (dz + 0.02), 2.46 + dy], [o + s * (dz + 0.08), 2.36 + dy], [o + s * (dz + 0.01), 2.39 + dy], [o + s * (dz - 0.10), 2.39 + dy]], '#f6f6f4'); }
  const F = (z) => (c.port ? z : 9.3 - z), S = { font: 'Trebuchet MS', skew: 0.2 }; c.text('www.', F(5.82), 0.02, 0.12, { ...S, color: R, w: 0.45, small: 0.8 }); c.text('VOETRIP', F(4.76), 0.05, 0.26, { ...S, color: N, w: 1.80, weight: 900 }); c.text('.COM.BR', F(3.47), 0.02, 0.12, { ...S, color: R, w: 0.70 });
  c.flag(2.92, 0.84, 0.36, '#23262b'); c.text('PP-PTA', -2.45, 0.86, 0.17, { font: 'Arial', color: '#2b2f45', w: 1.45 }); plate(c, 'TA'); }); wings('PP-PTA', '#1d2030'); });

add('PP-ISA', { name: 'InterBrasil Star, listras', reg: 'PP-ISA', airline: 'INTERBRASIL', icao: 'ITB' }, () => { const N = '#1d2360', L = '#6cb9dd'; base(WHITE, WHITE, WHITE, N); both((c) => { exits(c, '#1d2026', 0.020, true);
  ctx.save(); c.path([...FOOT, [-12, 0.6], [-12, 4.4], [-3.62, 4.4]]); ctx.fillStyle = N; ctx.fill(); ctx.clip(); const y = (h, z) => h + 0.2115 * (-9 - z);
  for (const [a, b, col] of [[2.50, 2.46, '#4a86c4'], [2.40, 2.33, '#56a4d4'], [2.28, 2.00, L], [2.001, 1.955, '#ddd8f0'], [1.956, 1.86, L], [1.861, 1.80, '#ddd8f0'], [1.801, 1.74, '#7fb4e0'], [1.741, 1.60, '#d3cbea'], [1.601, 1.50, '#f3f2f8'], [1.501, 1.40, '#dc8238'], [1.401, 1.33, '#d9a199'], [1.331, 1.21, '#b3262e'], [1.211, -1, '#4a1f2a']]) c.fill([[-3, y(a, -3)], [-12, y(a, -12)], [-12, y(b, -12)], [-3, y(b, -3)]], col);
  { const Z = -9.52, Y = 3.36, P = [[-0.02, 0.10], [-0.22, 0.14], [-0.10, 0.02], [-0.14, -0.17], [0.0, -0.08], [0.20, -0.23], [0.10, -0.03], [0.17, 0.10], [0.03, 0.10], [-0.08, 0.27]], S = P.map(([a, b]) => [Z + a * 1.05, Y + b * 1.05]); c.fill(S, '#f5f6fa'); c.fill([S[0], S[1], S[2], [Z, Y + 0.02]], '#8d93b8'); c.fill([S[0], S[9], S[8], [Z, Y + 0.02]], '#8d93b8'); }
  ctx.restore(); brasilia(c, -6.2, 1.62, '#1d2360'); const s = c.port ? 1 : -1, z0 = c.port ? 5.15 : 3.18, T = { font: 'Arial', weight: 900, skew: 0.14 }; c.text('InterBrasil', z0 - s * 0.44, -0.40, 0.23, { ...T, w: 1.62, colors: [['Inter', '#4d93cb'], ['Brasil', N]] }); c.text('Star', z0 - s * 1.48, -0.62, 0.34, { font: 'Mistral', weight: 400, color: '#17181d', w: 0.80, rot: 0.06 });
  c.text('PP-ISA', -7.55, 0.42, 0.27, { font: 'Bahnschrift', weight: 400, color: '#20242e', w: 1.25 }); plate(c, 'ISA'); }); wings('PP-ISA', '#20242e'); });

add('PP-PSA', { name: 'Passaredo, PAZ', reg: 'PP-PSA', airline: 'PASSAREDO', icao: 'PTB' }, () => { const G = '#124a28', B = '#2f5fc4', Y = '#dcaa35', K = '#1d2740'; base(WHITE, WHITE, WHITE, '#123f24'); both((c) => {
  const E = smooth([[-8.75, 3.1], [-8.25, 2.25], [-7.93, 1.65], [-7.74, 1.20], [-7.58, 0.75], [-7.36, 0.20], [-7.02, -0.43], [-6.55, -1.10], [-6.15, -1.6]]), st = (a, b, col) => c.fill([...shift(E, a), ...shift(E, b).reverse()], col);
  st(1.63, 1.59, K); st(1.50, 0.93, B); st(0.93, 0.87, K); st(0.87, 0.80, '#d9dcd6'); st(0.80, 0.18, Y); st(0.18, 0.13, K); st(0.13, 0.05, Y); st(0.05, -0.1, K); c.fill([...E, [-12, -1.6], [-12, 4.4], [-8.75, 4.4]], c.grad([0, 1.5], [0, -0.2], [[0, G], [0.35, '#185c2f'], [1, '#0b2f1a']])); c.fill([[-8.27, 2.25], [-7.4, 2.42], [-7.4, 4.4], [-12, 4.4], [-12, 2.25]], G); cap(c, G);
  const dove = [[125, 1080], [187, 1080], [172, 1124], [158, 1120], [143, 1134], [139, 1156], [158, 1170], [143, 1205], [126, 1235], [131, 1290], [88, 1288], [62, 1240], [79, 1194], [69, 1190], [71, 1183], [100, 1181], [95, 1160], [80, 1152], [77, 1136], [92, 1127], [108, 1131]];
  const doves = (f, bw) => [['#e9ebf0', 0], ['#3f62c8', 62], ['#b8882c', 126]].forEach(([col, dx]) => { ctx.save(); c.path(dove.map(([x, y]) => f(x + dx, y))); ctx.fillStyle = col; ctx.fill(); ctx.clip(); if (bw) for (let k = 0; k < 9; k++) c.line([f(120 + dx + k * 9, 1080), f(28 + dx + k * 9, 1292)], 'rgba(10,20,40,.30)', bw); ctx.restore(); });
  doves((x, y) => [-9.30 - (x - 125) * 0.0064, 3.50 - (y - 1080) * 0.0072], 0.012); c.text('PAZ', -9.02, 1.68, 0.27, { font: 'Times New Roman', weight: 700, color: '#f1f2f0', w: 0.60, skew: 0.2 });
  { const z = 4.93, y = -0.22; c.fill([[z + 0.35, y + 0.42], [z - 0.35, y + 0.42], [z - 0.35, y - 0.42], [z + 0.35, y - 0.42]], '#a98a3a'); c.fill([[z + 0.32, y + 0.39], [z - 0.32, y + 0.39], [z - 0.32, y - 0.39], [z + 0.32, y - 0.39]], '#132218'); doves((x, q) => [z + 0.24 - (x - 62) * 0.0019, y + 0.32 - (q - 1080) * 0.00215]); c.text('PAZ', z, y - 0.26, 0.11, { font: 'Times New Roman', color: '#f1f2f0', w: 0.26, skew: 0.2 }); }
  exits(c, '#23282b', 0.022, true); c.fill([[7.5, 1], [9, 1], [9, -1.6], [7.5, -1.6]], '#17191c'); c.text('Passaredo', 1.30, 0.86, 0.22, { font: 'Bahnschrift', weight: 700, color: '#22372a', w: 3.0, space: 0.02 }); c.text('PP-PSA', -4.4, 0.80, 0.22, { font: 'Bahnschrift', weight: 400, color: '#3a3d33', w: 1.55 }); plate(c, 'SA'); }); wings('PP-PSA', '#22372a'); });

add('PR-UHT', { name: 'Air Minas', reg: 'PR-UHT', airline: 'AIR MINAS', icao: 'AMG', metal: 1 }, () => { const N = '#1f3f86', R = '#d8262f', G = '#b9c0c6'; base(METAL, MIRROR, G, G); both((c) => {
  const up = (z) => (z > -2 ? 0 : 0.0062 * (-2 - z) ** 2), Z = []; for (let z = 4.7; z > -10.6; z -= 0.25) Z.push(z); const band = (a, b, col) => c.fill([...Z.map((z) => [z, a + up(z)]), ...Z.slice().reverse().map((z) => [z, b + up(z)])], col);
  band(-0.07, 0.66, WHITE); band(0.47, 0.64, R); band(-0.045, 0.445, N); c.fill([[4.72, -0.07], [4.72, 0.47], [4.4, 0.47], [4.4, -0.07]], N); c.fill([[4.41, -0.07], [4.41, 0.62], [9, 0.62], [9, -0.07]], WHITE); c.fill([[4.41, -0.045], [4.41, 0.60], [9, 0.60], [9, -0.045]], N);
  fin(c, G); ctx.save(); c.path([...FOOT, [-12, 0.6], [-12, 4.4], [-3.62, 4.4]]); ctx.clip(); c.fill([[-7.62, 0.6], [-9.32, 3.95], [-10.86, 3.95], [-9.52, 0.6]], N); ctx.restore(); cap(c, G);
  { const O = -9.48, Y = 2.86, r = 0.46, P = (L) => L.map(([a, b]) => [O - a * r, Y + b * r]), D = smooth(P([[1, 0], [0.707, 0.707], [0, 1], [-0.707, 0.707], [-1, 0], [-0.707, -0.707], [0, -1], [0.707, -0.707]]), true); c.path(D); ctx.fillStyle = '#f3f4f5'; ctx.fill(); ctx.strokeStyle = '#6a6455'; ctx.lineWidth = 0.02 * M; ctx.stroke();
    c.fill(P([[-0.66, 0.60], [-0.20, 0.76], [0.42, 0.74], [0.10, 0.30], [-0.10, -0.12], [-0.46, -0.68], [-0.36, -0.10], [-0.14, 0.46], [-0.30, 0.58]]), '#17264f'); c.fill(P([[-0.08, 0.20], [0.30, 0.18], [0.36, -0.04], [0.86, -0.12], [0.62, -0.50], [0.44, -0.80], [0.56, -0.28], [0.18, -0.16], [0.24, 0.08]]), '#4b4a44'); }
  c.text('AIR MINAS', -9.03, 2.08, 0.19, { font: 'Arial Black', weight: 400, color: R, w: 1.12, skew: 0.14 });
  const S = { font: 'Arial', weight: 700, skew: 0.12 }; c.text('www.airminas.com.br', -1.05, 0.92, 0.235, { ...S, w: 5.2, colors: [['www.', N], ['airminas', R], ['.com.br', N]] });
  { const a = c.port ? -0.07 : 0.07; c.flag(-6.9, 0.37, 0.36); c.text('PR-UHT', -7.95, 0.44, 0.21, { font: 'Segoe UI', weight: 700, color: '#f5f6f8', w: 1.25, rot: a }); }
  exits(c, N, 0.045, true); c.fill([[7.52, 1], [9, 1], [9, -1.6], [7.40, -1.6]], '#1b1d21');
  if (c.port) { c.line([[5.06, -0.10], [4.72, -0.48]], '#24272c', 0.012); c.line([[4.80, -0.08], [5.08, -0.48]], '#24272c', 0.012); const fl = (z, y, rot, f) => { const [x, q] = c.pt(z, y); ctx.save(); ctx.translate(x, q); ctx.rotate(rot); ctx.translate(-x, -q); f(x, q); ctx.restore(); };
    fl(5.22, -0.06, -0.42, (x, q) => { const w = 0.36 * M, h = 0.24 * M; ctx.fillStyle = '#eef0f2'; ctx.fillRect(x - w / 2, q - h / 2, w, h); ctx.beginPath(); ctx.moveTo(x, q - h * 0.32); ctx.lineTo(x + h * 0.34, q + h * 0.26); ctx.lineTo(x - h * 0.34, q + h * 0.26); ctx.closePath(); ctx.fillStyle = '#d3202b'; ctx.fill(); }); fl(4.64, -0.05, 0.42, () => c.flag(4.64, -0.05, 0.34)); }
  plate(c, 'UHT'); }); wings('PR-UHT', N); });

add('PR-STZ', { name: 'Bala de Prata, metal polido', reg: 'PR-STZ', airline: '', icao: '', metal: 1 }, () => { const K = '#16181c', G = '#979593', W = '#f2f3f4', A = '#c3c7ca'; base(METAL, MIRROR, A, A); both((c) => {
  const top = smooth([[4.9, 0.66], [2, 0.70], [-3, 0.76], [-7, 0.82], [-10.6, 0.90]]), bot = smooth([[4.9, 0.55], [2, 0.57], [-3, 0.60], [-7, 0.66], [-10.6, 0.74]]), low = smooth([[7.9, -0.40], [6, -0.26], [4, -0.20], [0, -0.16], [-4, -0.08], [-7, 0.08], [-10.6, 0.40]]), rv = (P) => P.slice().reverse();
  c.fill([...bot, ...rv(low)], G); c.fill([[4.88, 0.62], [5.6, 0.66], [6.3, 0.62], [9, 0.62], [9, -0.42], [7.9, -0.40], [6, -0.26], [4.88, -0.22]], G); c.fill([...top, ...rv(bot)], K); c.line(bot, W, 0.026); c.line(top, W, 0.014); c.line(low, W, 0.026);
  ctx.save(); fin(c, K); c.path([...FOOT, [-12, 0.6], [-12, 4.4], [-3.62, 4.4]]); ctx.clip(); c.fill([[-9.62, 0.7], [-10.86, 3.72], [-12, 3.72], [-12, 0.6]], METAL); ctx.restore(); cap(c, K);
  exits(c, W, 0.020, true); c.fill([[7.52, 1], [9, 1], [9, -1.6], [7.40, -1.6]], '#b7b9ba'); c.flag(4.42, 0.88, 0.26); c.text('PR-STZ', -6.55, 0.38, 0.29, { font: 'Bahnschrift', weight: 700, color: '#f5f6f7', w: 1.35, space: 0.02 }); plate(c, 'STZ'); }); wings('PR-STZ', '#2a2d31'); });

add('BLANK', { name: 'White', reg: 'PT-ZZZ', airline: '', icao: '', kit: 1 }, () => { base(); both((c) => plate(c, '')); });
if (typeof module !== 'undefined') module.exports = LIVERIES;
