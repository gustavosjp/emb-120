// TCAS over a fake sky: aircraft on known courses, with and without a pilot who follows the advisory.   node tools/test-tcas.mjs   (after `npm run build` in instruments)
import { execSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = fileURLToPath(new URL('../instruments', import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'tcas-'));
const load = async (f) => { const t = join(dir, `${f.replace(/\W/g, '')}.mjs`); execSync(`npx rollup build/${f}.js -f es -o "${t}" -p node-resolve --silent`, { cwd: root, stdio: 'pipe' }); return import(pathToFileURL(t)); };
const [{ Tcas, tcasOf, TEST_S }, { TCAS_WORDS }, { VsiTa, sweep }] = await Promise.all([load('tcas'), load('units/tcas-words'), load('units/vsi-ta')]);
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };
const LAT = -23, LON = -46, C = Math.cos((LAT * Math.PI) / 180);
/** One flight. us: { alt, vs, kt, agl }, flown due north; others: { x, y (NM east, north), alt, vs, ve, vn (kt) }. fly = the pilot follows the advisory. */
async function flight({ us = {}, others = [], sec = 60, fly = false, V = {}, at }) {
  const o = { alt: 8000, vs: 0, kt: 240, ...us }, y0 = { v: 0 }, vars = { 'TRANSPONDER STATE:1': 4, ...V }; let ms = 0, first = null, minSep = 1e9, minAt = 0;
  const words = [], ras = [], levels = new Map();
  const s = { get: (k) => k === 'PLANE LATITUDE' ? LAT + y0.v / 60 : k === 'PLANE LONGITUDE' ? LON : k === 'PLANE ALTITUDE' ? o.alt : k === 'RADIO HEIGHT' ? (o.agl ?? o.alt) : k === 'VERTICAL SPEED' ? o.vs : k === 'VELOCITY WORLD Z' ? o.kt : k === 'E:SIMULATION TIME' ? ms / 1000 : /BUS VOLTAGE|_ELEC_V_/.test(k) ? 28 : vars[k] ?? 0,
    getString: () => '', setL: (k, v) => { vars[`L:${k}`] = v; if (k === 'EMB120_SND_TCAS' && v) words.push([+(ms / 1000).toFixed(1), TCAS_WORDS[v - 1]]); }, setA() {}, key() {}, now: () => 1e6 + ms,
    traffic: async () => [{ uId: 1, lat: LAT + y0.v / 60, lon: LON, alt: o.alt / 3.28084 }, ...others.map((q, i) => ({ uId: 10 + i, lat: LAT + q.y / 60, lon: LON + q.x / 60 / C, alt: q.alt / 3.28084 }))] };
  const t = new Tcas(s); let prev = '';
  for (; ms < sec * 1000; ms += 100) {
    const dt = 0.1; y0.v += (o.kt / 3600) * dt; o.alt += (o.vs / 60) * dt; if (o.agl !== undefined) o.agl += (o.vs / 60) * dt;
    for (const q of others) { q.x += ((q.ve ?? 0) / 3600) * dt; q.y += ((q.vn ?? 0) / 3600) * dt; q.alt += ((q.vs ?? 0) / 60) * dt; }
    at?.(ms / 1000, vars, o, others); t.step(); await null; await null;
    for (const q of t.targets) levels.set(q.id, Math.max(levels.get(q.id) ?? 0, q.lvl)); if (!first && t.targets.length) first = t.targets.map((q) => ({ ...q }));
    const k = JSON.stringify(t.ra); if (k !== prev) { prev = k; ras.push([+(ms / 1000).toFixed(1), t.ra]); }
    if (fly && t.ra && ras.length) { const want = t.ra.sense * t.ra.rate, bad = t.ra.rate ? t.ra.sense * o.vs < t.ra.rate : t.ra.sense * o.vs < 0; if (bad && ms / 1000 - ras.at(-1)[0] > (ras.length > 1 ? 2.5 : 5)) o.vs += Math.sign(want - o.vs) * Math.min(Math.abs(want - o.vs), 8 * 60 * dt); }
    for (const q of others) { const h = Math.hypot(q.x, q.y - y0.v); if (h < 0.15) { const z = Math.abs(q.alt - o.alt); if (z < minSep) { minSep = z; minAt = ms / 1000; } } }
  }
  return { t, words, ras, levels, first, minSep, minAt, vars, s, said: words.map((w) => w[1]) };
}
const head = (alt, o = {}) => ({ x: 0, y: 10, alt, vn: -240, ...o });
{ const f = await flight({ others: [head(8000)], sec: 90, fly: true }); ok(f.said[0] === 'TRAFFIC TRAFFIC', `head-on: TA first ${f.words}`); ok(/^(CLIMB CLIMB|DESCEND DESCEND)$/.test(f.said[1]), `then RA ${f.words}`); ok(f.said.at(-1) === 'CLEAR OF CONFLICT', `then clear ${f.words}`); ok(f.minSep > 300, `separation ${f.minSep | 0} ft`); ok(f.t.ra === null, 'RA gone');
  const ta = f.words[0][0], ra = f.words[1][0], hit = (10 / 480) * 3600; ok(hit - ta > 38 && hit - ta < 50, `TA ${(hit - ta).toFixed(0)} s before`); ok(hit - ra > 23 && hit - ra < 33, `RA ${(hit - ra).toFixed(0)} s before`); console.log('  head-on', JSON.stringify(f.words), 'sep', f.minSep | 0); }
{ const f = await flight({ others: [head(8300)], sec: 90, fly: true }); ok(f.said.includes('DESCEND DESCEND') || f.said.includes('MONITOR VERTICAL SPEED'), `300 ft above: down ${f.words}`); ok(!f.said.some((w) => /CLIMB/.test(w)), 'never up'); ok(f.minSep > 380, `sep ${f.minSep | 0}`); }
{ const f = await flight({ others: [head(7700)], sec: 90, fly: true }); ok(f.said.includes('CLIMB CLIMB') || f.said.includes('MONITOR VERTICAL SPEED'), `300 ft below: up ${f.words}`); ok(!f.said.some((w) => /DESCEN/.test(w)), 'never down'); }
{ const f = await flight({ others: [head(9000)], sec: 90 }); ok(!f.said.length, `1,000 ft apart, level: silent ${f.words}`); ok(f.levels.get(10) === 1, 'proximate'); }
{ const f = await flight({ others: [{ x: 4, y: 10, alt: 8000, vn: -240 }], sec: 90 }); ok(!f.ras.some((r) => r[1]), 'passes 4 NM abeam: no RA'); }
{ const f = await flight({ us: { vs: 2000, alt: 6000 }, others: [head(8700)], sec: 90, fly: true }); ok(f.said.some((w) => /LEVEL OFF|DESCEND/.test(w)), `climbing at him: ${f.words}`); ok(f.minSep > 380, `sep ${f.minSep | 0}`); console.log('  climbing', JSON.stringify(f.words), 'sep', f.minSep | 0); }
{ const f = await flight({ others: [head(8000)], sec: 90, V: { 'L:EMB120_TCAS_MD': 1 } }); ok(f.said.join() === 'TRAFFIC TRAFFIC', `TA ONLY: ${f.said}`); ok(f.t.state === 'TA ONLY', 'state'); }
{ const f = await flight({ others: [head(8000)], sec: 90, V: { 'TRANSPONDER STATE:1': 1 } }); ok(!f.said.length && f.t.state === 'STBY' && !f.t.targets.length, 'transponder on standby: TCAS standby'); }
{ const f = await flight({ others: [head(8000)], sec: 30, V: { 'L:EMB120_TCAS_MD': -2 } }); ok(f.t.state === 'OFF' && !f.t.targets.length, 'OFF'); }
{ const f = await flight({ others: [head(8000)], sec: 30, V: { 'L:EMB120_CB_F24': 1 } }); ok(f.t.state === 'FAIL', 'breaker F24 out'); }
{ const f = await flight({ us: { alt: 2800, agl: 800, kt: 130 }, others: [{ x: 0, y: 6, alt: 2800, vn: -130 }], sec: 80 }); ok(!f.ras.some((r) => r[1]), 'below 1,000 ft radio: no RA'); ok(f.said.includes('TRAFFIC TRAFFIC'), 'but TA'); }
{ const f = await flight({ us: { alt: 2300, agl: 300, kt: 130 }, others: [{ x: 0, y: 6, alt: 2300, vn: -130 }], sec: 80 }); ok(!f.said.length, 'below 500 ft: silent'); }
{ const f = await flight({ us: { alt: 3300, agl: 1300, kt: 130 }, others: [{ x: 0, y: 6, alt: 2050, vn: -20 }], sec: 60 }); ok(!f.levels.has(10), 'aircraft on the ground not shown'); }
{ const f = await flight({ others: [head(8000)], sec: 70, at: (s, V) => { V['L:EMB120_SND_GPWS'] = s > 20 && s < 65 ? 1 : 0; } }); ok(!f.said.length, `ground warning first ${f.words}`); }
{ const f = await flight({ others: [], sec: 40 }); ok(f.t.targets.length === 0, 'our own aircraft is not traffic'); }
{ const f = await flight({ others: [{ x: 3, y: 0, alt: 8500, vn: 240, vs: 0 }], sec: 6 }); ok(f.first && Math.abs(f.first[0].x - 3) < 0.05 && Math.abs(f.first[0].y) < 0.1, `3 NM to the right ${JSON.stringify(f.first)}`); ok(Math.abs(f.first[0].rel - 500) < 5, 'altitude tag'); }
{ const f = await flight({ others: [{ x: 3, y: 0, alt: 12000, vn: 240 }], sec: 6 }), g = await flight({ others: [{ x: 3, y: 0, alt: 12000, vn: 240 }], sec: 6, V: { 'L:EMB120_TCAS_AB': 1 } }); ok(!f.first && g.first, 'ABOVE shows 4,000 ft up, NORMAL does not'); }
{ const f = await flight({ sec: 20, at: (s, V) => { V['L:EMB120_TCAS_TEST_T'] = s >= 5 ? 5 : 0; } }); ok(f.said.join() === 'TCAS SYSTEM TEST OK', `test ${f.words}`); ok(Math.abs(f.words[0]?.[0] - 5 - TEST_S) < 0.6, 'at the end of it'); }
// many meetings at random, both with a pilot who follows: the advisory must be better than doing nothing
{ let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; let bad = 0, none = 0, worse = 0, tot = 0, flips = 0; const worst = [];
  for (let i = 0; i < 250; i++) {
    const T = 65, alt = 4000 + rnd() * 15000, vs = [0, 0, 1500, -1500][Math.floor(rnd() * 4)], hv = [0, 0, 1200, -1200, 2000, -2000][Math.floor(rnd() * 6)], a = rnd() * 6.283, kt = 180 + rnd() * 200, ve = Math.sin(a) * kt, vn = Math.cos(a) * kt, miss = (rnd() * 2 - 1) * 500;
    const o = () => ({ us: { alt, vs, kt: 240 }, sec: T + 25, others: [{ x: (-ve * T) / 3600, y: ((240 - vn) * T) / 3600, alt: alt + (vs * T) / 60 + miss - (hv * T) / 60, ve, vn, vs: hv }] });
    if (Math.hypot(ve, vn - 240) < 90) continue; tot++;
    const f = await flight({ ...o(), fly: true }); if (!f.ras.some((x) => x[1])) none++; if (f.minSep < 200) { bad++; worst.push([i, f.minSep | 0, miss | 0, vs, hv, JSON.stringify(f.words)]); } if (f.minSep < Math.abs(miss) - 60 && f.minSep < 300) worse++;
    if (f.ras.filter((x) => x[1]).length > 4) flips++;
  }
  console.log(`  ${tot} meetings: ${bad} under 200 ft, ${none} without RA, ${worse} made worse, ${flips} with more than four advisories`); worst.slice(0, 8).forEach((w) => console.log('   ', w.join(' ')));
  ok(bad <= tot * 0.05, 'under 200 ft in more than 5 %'); ok(worse <= tot * 0.03, 'made worse'); ok(none === 0, 'RA every time'); ok(flips <= tot * 0.03, 'steady'); }
// ---- the indicator
{ ok(sweep(0) === 0 && Math.abs(sweep(6000) - 178) < 1e-6 && sweep(-1000) === -66 && sweep(9000) === sweep(6000), 'scale');
  let txt = []; const ctx = new Proxy({ fillText: (t) => txt.push(t) }, { get: (t, k) => t[k] ?? (() => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const V = { 'TRANSPONDER STATE:1': 4 }; let volts = 28, ms = 1e6; const s = { get: (k) => (/BUS VOLTAGE|_ELEC_V_/.test(k) ? volts : V[k] ?? 0), getString: () => '', setL: (k, v) => { V[`L:${k}`] = v; }, setA() {}, key() {}, now: () => ms }, u = new VsiTa(s, 1), show = () => { ms += 300; txt = []; u.draw(ctx, 356, 356); return txt.join('|'); };
  ok(/5 NM/.test(show()) && /\.5/.test(show()), 'normal'); V['L:EMB120_TCAS_RNG'] = 2; ok(/20 NM/.test(show()), 'range'); V['L:EMB120_TCAS_MD'] = -2; ok(/TCAS\|OFF/.test(show()), 'OFF flag'); V['L:EMB120_TCAS_MD'] = 1; ok(/TA\|ONLY/.test(show()), 'TA ONLY'); V['L:EMB120_TCAS_PG'] = 1; ok(/VERTICAL\|SPEED/.test(show()), 'vertical speed page');
  V['L:EMB120_CB_H22'] = 1; ok(show() === '', 'breaker H22: dark'); V['L:EMB120_CB_H22'] = 0; volts = 0; ok(show() === '', 'no power: dark'); ok(tcasOf(s) === tcasOf(s), 'one TCAS for both'); }
console.log(fails ? `${fails} of ${n} failed` : `ok, ${n} checks`); process.exit(fails ? 1 : 0);
