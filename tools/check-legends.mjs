// Legends of the overhead that a switch, knob, guard, light or another legend covers. Usage: node tools/check-legends.mjs
// HIDDEN = under the foot of the part (always wrong); lever = under the lever in one of its positions, seen square on.
import { drawOverhead, SWITCHES, ANNS, FOOT } from './overhead.mjs';
import { OVER } from './cockpit-layout.mjs';
const texts = [], face = (u0, v0, u1, v1) => new Proxy({ u0, v0, u1, v1, ppm: 3000, F: OVER.F, px: (u, v) => [u * 3000, -v * 3000], uv: () => [0, 0], text: (u, v, t, h = 0.0042, o = {}) => texts.push({ u, v, t, h, a: o.anchor ?? 'middle' }) }, { get: (t, k) => (k in t ? t[k] : () => {}) });
const V0 = -OVER.len / 2, o = face(-OVER.half, V0, OVER.half, -V0), sink = { push() {} };
drawOverhead(o, face(-0.35, 9, 0.35, 9.5), sink, sink, () => face(9, 9, 10, 10));
const NARROW = /[IJ1.,/ ]/g, box = (t) => { const n = t.t.length, w = (n * 1.12 - 0.45 * (t.t.match(NARROW) ?? []).length) * t.h * 0.93, x = t.a === 'start' ? t.u : t.a === 'end' ? t.u - w : t.u - w / 2; return [x, t.v - t.h / 2, x + w, t.v + t.h / 2]; };
const parts = [...FOOT.map((f) => (f.r ? { n: 'part', b: [f.u - f.r, f.v - f.r, f.u + f.r, f.v + f.r], c: f } : { n: 'guard', b: [f.u - f.hw, f.v - f.hh, f.u + f.hw, f.v + f.hh] })), ...ANNS.map((a) => ({ n: a.id, b: [a.u - a.bw / 2 - 0.0012, a.v - a.bh / 2 - 0.0012, a.u + a.bw / 2 + 0.0012, a.v + a.bh / 2 + 0.0012] }))];
const levers = []; for (const s of SWITCHES) if ((s.axis === 'u' || s.axis === 'v') && !s.id.startsWith('FLPOVR') && !['EMERG', 'APUSOV', 'FTHR1', 'FTHR2'].includes(s.id)) { parts.push({ n: s.id, c: { u: s.u, v: s.v, r: 0.0060 }, b: [s.u - 0.0060, s.v - 0.0060, s.u + 0.0060, s.v + 0.0060] }); const [a, b] = s.axis === 'u' ? [0.0022, 0.0082] : [0.0082, 0.0022]; levers.push({ n: s.id, b: [s.u - a, s.v - b, s.u + a, s.v + b] }); }
const cut = (p, q) => [Math.min(p[2], q[2]) - Math.max(p[0], q[0]), Math.min(p[3], q[3]) - Math.max(p[1], q[1])], E = 0.0003; let bad = 0;
const round = (b, c) => { const x = Math.max(b[0], Math.min(c.u, b[2])), y = Math.max(b[1], Math.min(c.v, b[3])); return c.r - Math.hypot(x - c.u, y - c.v); };
texts.forEach((t, i) => {
  if (/^(REFER TO|PROCEDURES|LIFT$)/.test(t.t)) return;   // printed on the lid, over the switches under it
  if (t.v < V0 || Math.abs(t.u) > 0.36) return; const b = box(t);
  for (const p of parts) { const [x, y] = cut(b, p.b); if (x > E && y > E && (!p.c || round(b, p.c) > E)) { bad++; console.log(`HIDDEN ${t.t} (${t.u.toFixed(4)}, ${t.v.toFixed(4)}) by ${p.n}: ${(p.c ? round(b, p.c) * 1000 : Math.min(x, y) * 1000).toFixed(1)} mm`); } }
  for (const p of levers) { const [x, y] = cut(b, p.b); if (x > E && y > E) console.log(`lever  ${t.t} (${t.u.toFixed(4)}, ${t.v.toFixed(4)}) by ${p.n}: ${(x * 1000).toFixed(1)} x ${(y * 1000).toFixed(1)} mm`); }
  texts.slice(i + 1).forEach((q) => { const [x, y] = cut(b, box(q)); if (x > E && y > E && q.v > V0) { bad++; console.log(`HIDDEN ${t.t} and ${q.t} overlap ${(x * 1000).toFixed(1)} x ${(y * 1000).toFixed(1)} mm`); } });
});
console.log(`${texts.length} legends, ${bad} covered`); process.exitCode = bad ? 1 : 0;
