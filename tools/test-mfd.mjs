// Checklist pages of the MFD (instruments/src/units/mfd.ts, checklists.ts): line lengths, and every key as page 6-17-62 to 64 of the Navigation manual has it.
// Usage: node tools/test-mfd.mjs   (after `npm run build` in instruments)
import { execSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { MFD_KEYS } from './lib/mfd-keys.mjs';
const root = fileURLToPath(new URL('..', import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'mfd-'));
for (const n of ['mfd', 'checklists']) execSync(`npx rollup build/units/${n}.js -f es -o "${join(dir, `${n}.mjs`)}" -p node-resolve --silent`, { cwd: join(root, 'instruments'), stdio: 'pipe' });
const { Pages, Mfd } = await import(pathToFileURL(join(dir, 'mfd.mjs'))), { NORMAL, EMERGENCY } = await import(pathToFileURL(join(dir, 'checklists.mjs')));
let n = 0, fails = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };

for (const c of [...NORMAL, ...EMERGENCY]) {
  ok(c.title.length <= 12, `title ${c.title}`); ok(c.lines.some((l) => l[1] !== undefined), `${c.title}: no items`);
  for (const [a, b] of c.lines) ok(b === undefined ? a.length <= 20 : a.length <= 12 && b.length > 0 && b.length <= 7, `${c.title}: ${a}|${b}`);
}
const go = (...k) => { const p = new Pages(); const press = (...q) => q.forEach((x) => p.press(x)); press(...k); return [p, press]; }, name = (p) => p.lines[p.cur][0];
{ const [p, press] = go('PGE'); ok(p.menu && p.first === 0, 'PGE opens on the titles'); press('JU'); ok(p.first === 4, 'joystick up: next four'); press('JD', 'JD'); ok(p.first === 8, 'down: the four before, rolling over'); press('JU'); ok(p.first === 0, 'and up rolls over too');
  press('LS1'); ok(!p.menu && p.chapters[p.ch].title === 'BEFORE START' && p.cur === 0 && !p.done(0) && p.pages === 4, 'LS1 opens the first chapter at its first line'); }
{ const [p, press] = go('PGE', 'JU', 'LS4'); ok(p.chapters[p.ch].title === 'APPROACH', p.chapters[p.ch].title); press('DN'); ok(p.done(0) && p.cur === 1, 'DN acknowledges and moves on'); press('SKP'); ok(!p.done(1) && p.cur === 2, 'SKP moves on without it'); press('DN', 'SKP', 'DN');
  ok(p.cur === 1, `after the last line the first one left over (${name(p)})`); press('RCL'); ok(p.cur === 1, 'RCL: first skipped line'); press('SKP'); ok(p.cur === 3 && !p.done(1), 'recall, SKP: next skipped one'); press('DN'); ok(p.done(3), 'recall, DN: acknowledged'); press('RCL', 'DN'); ok([0, 1, 2, 3, 4].every((i) => p.done(i)) && p.cur === 0, 'all done: back to page 1');
  press('RCL'); ok(p.cur === 0, 'nothing to recall: page 1'); press('CLR'); ok([0, 1, 2, 3, 4].every((i) => !p.done(i)) && p.cur === 0, 'CLR: all to do again'); press('DN', 'DN', 'UP'); ok(p.cur === 1 && p.done(0) && p.done(1) && !p.done(2), 'UP: one line back'); }
{ const [p, press] = go('PGE', 'LS1'); for (let i = 0; i < 11; i++) press('DN'); ok(p.page === 1 && p.cur === 11, 'last line of a page: next page'); press('UP'); ok(p.page === 0 && p.cur === 10, 'UP on the first line: bottom of the page before'); press('JD'); ok(p.page === 1, 'joystick down: next page'); press('JU', 'JU'); ok(p.page === 3, 'up twice: rolls over'); press('JD'); ok(p.page === 0 && p.cur === 0, 'and down again, to the top of a page with nothing left to do');
  press('JR'); ok(p.ch === 1 && p.cur === 0, 'right: next chapter'); press('JL', 'JL'); ok(p.chapters[p.ch].title === 'LEAVING', 'left: the one before, rolling over'); press('JR'); ok(p.done(0), 'what was acknowledged stays'); }
{ const [p, press] = go('PGE', 'LS4'); for (let i = 0; i < 8; i++) press('DN'); ok(name(p) === 'EXT LIGHTS', `remarks are passed over (${name(p)})`); press('UP'); ok(name(p) === 'CONTAM CHECK', 'upwards as well');
  press('EMG'); ok(p.menu && p.set === 'EMG' && p.first === 0, 'EMG directly from PGE'); press('LS1'); ok(p.chapters[p.ch].title === 'ENG FAIL T/O' && name(p) === 'POWER LEVERS', 'first item after a remark'); press('EMG', 'JD', 'LS4'); ok(p.menu === (EMERGENCY.length % 4 !== 0), 'no title beside the key: nothing'); press('PGE', 'LS4'); ok(p.done(0) && name(p) === 'T/O BRIEFING', 'back to the normal ones, kept'); }
{ // every chapter can be worked through with DN alone
  for (const set of ['PGE', 'EMG']) { const p = new Pages(); p.press(set); p.press('LS1'); for (let c = 0; c < p.chapters.length; c++) { const items = p.lines.filter((l) => l[1] !== undefined).length; for (let i = 0; i < items; i++) p.press('DN'); ok(p.lines.every((l, i) => l[1] === undefined || p.done(i)) && p.page === 0, `${p.chapters[p.ch].title} complete`); p.press('JR'); } } }
{ // the unit: keys to formats and ranges, dead without power, off with PWR
  const V = { 'L:EMB120_MFD_FMT': 1, 'L:EMB120_MFD_RNG': 3, 'NAV HAS NAV:1': 1, 'NAV HAS DME:1': 1, 'NAV DME:1': 12, 'NAV RADIAL:1': 190, 'NAV OBS:1': 10, 'GPS IS ACTIVE FLIGHT PLAN': 1 }; let volts = 28, drawn = [];
  const sim = { get: (q) => (/BUS VOLTAGE|_ELEC_V_/.test(q) ? volts : V[q] ?? 0), getString: () => '', setL: (q, v) => { V[`L:${q}`] = v; }, key() {}, now: () => 0 };
  const ctx = new Proxy({ fillText: (s, x, y) => drawn.push([s, x, y, ctx.fillStyle]) }, { get: (t, k) => t[k] ?? (() => {}), set: (t, k, v) => { t[k] = v; return true; } }), m = new Mfd(sim), show = () => { drawn = []; m.draw(ctx, 512, 400); return drawn; };
  show(); m.key('DN'); ok(V['L:EMB120_MFD_RNG'] === 2, 'NAV: DN takes the range down'); m.key('UP'); m.key('UP'); ok(V['L:EMB120_MFD_RNG'] === 4, 'UP takes it up'); const F = () => V['L:EMB120_MFD_FMT'], has = (x) => show().some((q) => q[0] === x);
  ok(has('NAV') && !has('RDR') && has('50') && has('CRS 010'), 'NAV: half range and the course of VOR 1'); m.key('RDR'); ok(F() === 2 && has('RDR') && has('NAV'), 'RDR adds the radar'); m.key('UP'); ok(V['L:EMB120_MFD_RNG'] === 4, 'the range is then of the radar panel'); m.key('NAV'); ok(F() === 0 && has('RDR') && !has('NAV'), 'NAV takes the navigation off'); m.key('RDR'); ok(F() === 0, 'one layer always stays'); m.key('NAV'); m.key('RDR'); ok(F() === 1, 'and back');
  m.key('LS1'); ok(F() === 4 && has('SELECT') && has('VOR 2') && has('HDG'), 'the upper line key opens the sources'); m.key('LS2'); m.key('NAV'); ok(F() === 1 && !has('CRS 010') && !has('VOR1'), 'a third source takes the place of the first'); m.key('LS1'); m.key('LS1'); m.key('LS4'); m.key('NAV'); ok(has('HDG 360'), 'selected heading as a source');
  m.key('JU'); ok(show().some((q) => /^\d{3}\/\d/.test(q[0])), 'joystick: bearing and distance'); m.key('CLR'); ok(!show().some((q) => /^\d{3}\/\d/.test(q[0])), 'CLR takes the symbol away'); V['L:EMB120_CB_G30'] = V['L:EMB120_CB_G31'] = 1; ok(has('MPU FAIL'), 'processor without power'); V['L:EMB120_CB_G30'] = 0; ok(!has('MPU FAIL'), 'one of its two breakers is enough'); m.key('RDR'); m.key('NAV');
  m.key('RMT'); ok(F() === 0, 'RMT is inoperative on the EMB-120'); m.key('PGE'); ok(V['L:EMB120_MFD_FMT'] === 3 && show().some((q) => q[0] === 'BEFORE START'), 'PGE draws the titles');
  m.key('LS2'); m.key('DN'); m.key('SKP'); const q = show(), col = (s) => q.find((x) => x[0] === s)?.[3]; ok(col('EXT INSPECT') === '#3cf05a' && col('BELTS') === '#ffe14a' && col('BACKUP BATT') === '#3fe6ff', `green, yellow, cyan: ${[col('EXT INSPECT'), col('BELTS'), col('BACKUP BATT')]}`); ok(q.filter((x) => x[1] === 78).length === 12, 'twelve lines'); ok(q.every((x) => x[2] > 8 && x[2] < 392), 'all inside the tube');
  m.key('PWR'); ok(show().length === 0, 'PWR off: dark'); m.key('NAV'); ok(F() === 3, 'and deaf'); m.key('PWR'); ok(show().length > 10, 'on again'); volts = 0; ok(show().length === 0, 'no power: dark'); m.key('NAV'); ok(V['L:EMB120_MFD_FMT'] === 3, 'no power: deaf'); }
ok(MFD_KEYS.length === 14 && new Set(MFD_KEYS.map((k) => k[0])).size === 14, 'fourteen keys');
console.log(fails ? `${fails} of ${n} failed` : `mfd: all ${n} checks passed`); process.exit(fails ? 1 : 0);
