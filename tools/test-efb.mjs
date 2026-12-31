// The tablet: its figures against known points, and its pages run in headless Chrome with a made-up sim (instruments/dist/efb-preview.js).
// Usage: node tools/test-efb.mjs     (after npm run build in instruments; proves the script, not what MSFS draws)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
let bad = 0;
const ok = (name, pass, got = '') => { if (!pass) bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name} ${pass ? '' : got}`); };

// every t('...', '...') of the source, to look up in the page's dictionary; a sentence with a value inside must use {0}
const ts = createRequire(join(root, 'instruments/package.json'))('typescript'), src = join(root, 'instruments/src/efb'), said = [], odd = [];
for (const f of readdirSync(src, { recursive: true }).filter((x) => x.endsWith('.ts') && !x.endsWith('preview.ts'))) { const sf = ts.createSourceFile(f, readFileSync(join(src, f), 'utf8'), ts.ScriptTarget.Latest, true), visit = (n) => {
  if (ts.isCallExpression(n) && /(^|\.)t$/.test(n.expression.getText()) && n.arguments.length > 1) { const [p, e] = n.arguments; if (ts.isStringLiteral(p) && ts.isStringLiteral(e)) said.push([p.text, e.text, n.arguments.length - 2]); else if (ts.isTemplateExpression(p) || ts.isTemplateExpression(e)) odd.push(n.getText().slice(0, 80)); } ts.forEachChild(n, visit); }; visit(sf); }
ok(`words read from the source (${said.length})`, said.length > 600 && !odd.length, odd.join(' | '));

const tmp = mkdtempSync(join(tmpdir(), 'emb120-efb-')), page = join(tmp, 'p.html');
writeFileSync(page, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${pathToFileURL(join(root, 'instruments/html/efb/EMB120Efb.css'))}"><div id="root"></div><pre id="out"></pre><script>const errs = []; onerror = (m) => { errs.push(String(m)); };</script>
<script src="${pathToFileURL(join(root, 'instruments/dist/efb-preview.js'))}"></script><script>
const R = [], T = (n, p, g) => R.push([n, !!p, String(g ?? '')]), wait = (ms) => new Promise((r) => setTimeout(r, ms)), text = () => document.querySelector('.efb').textContent, tapOn = (s) => { const e = [...document.querySelectorAll('.tap')].filter((x) => x.textContent.trim() === s).pop(); if (!e) throw new Error('no button ' + s); for (const t of ['mousedown', 'mouseup', 'click']) e.dispatchEvent(new MouseEvent(t, { bubbles: true, clientX: 5, clientY: 5 })); };
const SAID = ${JSON.stringify(said).replace(/</g, '\\u003c')};
(async () => { try {
{ const all = [...SAID, ...LISTED.map(([p, e]) => [p, e, 0])], word = (p, e) => WORDS[e + '#' + p] ?? WORDS[e], marks = (x) => (x.match(/\\{\\d\\}/g) ?? []).sort().join('');
  const none = all.filter(([p, e]) => !word(p, e) || word(p, e).length !== 4 || word(p, e).some((x) => !x)), off = all.filter(([p, e, n]) => [p, ...(word(p, e) ?? [])].some((x) => marks(x) !== marks(e)) || new Set(marks(e).match(/\\d/g)).size !== n);
  T('every word in six languages', !none.length, JSON.stringify(none)); T('the same values in every language', !off.length, JSON.stringify(off));
  const used = new Set(all.map(([p, e]) => (WORDS[e + '#' + p] ? e + '#' + p : e))), idle = Object.keys(WORDS).filter((k) => !used.has(k)); T('no word left over', !idle.length, idle.join(' | '));
  T('English unless chosen', DEFAULTS.lang === 'en'); T('six languages', LANGS.map((q) => q[0]).join() === 'en,pt,fr,de,it,es');
  const n = (l) => { efb.change('lang', l); return efb.n(12345.6, 1); }; T('figures as each language writes them', [n('en'), n('pt'), n('fr'), n('de')].join('|') === '12,345.6|12.345,6|12\\u00a0345,6|12.345,6', [n('en'), n('pt'), n('fr'), n('de')].join('|')); efb.change('lang', 'pt'); }
{ const C = calc, near = (name, v, want, tol) => T(name, Math.abs(v - want) <= tol, v + ', wanted ' + want);
near('takeoff 11,000 kg, sea level, ISA', C.takeoffRunway(11000, 0, 15).v, 1312, 1);
near('takeoff 11,000 kg, 8,000 ft, ISA', C.takeoffRunway(11000, 8000, C.isaTemp(8000)).v, 1934, 1);
T('takeoff grows with weight, height and heat', C.takeoffRunway(11500, 2000, 25).v > C.takeoffRunway(11000, 2000, 25).v && C.takeoffRunway(11000, 3000, 20).v > C.takeoffRunway(11000, 2000, 20).v && C.takeoffRunway(11000, 2000, 25).v > C.takeoffRunway(11000, 2000, 15).v);
T('no figure past the table', !!C.takeoffRunway(11000, 9500, 10).off && !!C.takeoffRunway(13000, 0, 15).off);
near('landing 12,000 kg, sea level', C.landingRunway(12000, 0).v, 1403, 1);
T('climb limit falls with heat', C.climbLimit(4000, 35).v < C.climbLimit(4000, 25).v);
near('descent FL160 to 5,000 ft', C.descentNm(16000, 5000), 38, 0.01);
near('half the headwind and all the gust', C.windAdd(10, 7), 12, 0);
{ const w = C.windOn(180, 270, 20); near('crosswind', Math.abs(w.cross), 20, 0.01); near('no headwind', w.head, 0, 0.01); }
{ const V3 = (kg, pa, oat) => { const v = C.vTakeoff(kg, pa, oat); return v.off ?? [v.v1, v.vr, v.v2].join('/'); }, same = (n, a, b) => T('speeds ' + n, a === b, a + ' for ' + b);
  same('on a line', V3(11000, 0, 30), '107/110/113'); same('at 4,000 ft', V3(10000, 4000, 15), '100/103/108'); same('between weights', V3(9500, 0, 30), '99/105/113'); same('between altitudes, each at its own temperature', V3(10000, 3000, 18.5), '100/103/109');
  same('below sea level', V3(11000, -300, 30), '107/110/113'); same('colder than the table', V3(8000, 0, -60), '107/113/132'); same('too hot', V3(9000, 0, 51), 'temp'); same('too high', V3(9000, 10100, 0), 'alt'); same('too heavy', V3(12100, 0, 15), 'weight'); same('no column for that weight', V3(11500, 10000, 30), 'weight'); same('hottest line', V3(9000, 10000, 30), '106/106/102');
  const r = C.vByWeight(11500), l = C.vByWeight(9250); same('by weight', [r.vfs, r.vref25, r.vref].join(), '146,124,115'); same('by weight, between', [l.vfs, l.vref25, l.vref].join(), '134,112,104'); }
near('cabin at FL250', C.cabinAlt(25000), 4500, 100); near('cabin at FL100', C.cabinAlt(10000), 0, 1);
near('full payload distance', C.fuelFor(1700, 3272) === Infinity || Number.isNaN(C.fuelFor(1700, 3272)) ? 1 : 0, 1, 0);
near('reach falls with payload', Math.sign(C.reach(1000, false) - C.reach(3000, false)), 1, 0);
T('empty and heavy ends of the envelope', C.cgOk(24000, 27) && !C.cgOk(24000, 5) && !C.cgOk(24000, 45));
near('great circle SBRP to SBGR', C.gc({ lat: -21.1364, lon: -47.7767 }, { lat: -23.4356, lon: -46.4731 }).nm, 156, 1);
}
  efb.importOfp(); await wait(30); efb.poll(); await wait(30); efb.poll(); show();
  T('plan read', efb.ofp && efb.ofp.orig === 'SBRP' && efb.pax === 25, efb.pax);
  for (const [lang] of LANGS) for (const s of ['now', 'flight', 'charts', 'perf', 'load', 'lists', 'emerg', 'tables', 'ground', 'sys', 'set']) { efb.change('lang', lang); efb.go(s); await wait(5); show(); T(s + ' ' + lang + ' draws', text().length > 150 && !/undefined|NaN|Infinity/.test(text()), text().match(/.{20}(undefined|NaN|Infinity).{20}/)); }
  for (const id of TABLE_IDS) { efb.go('tables'); efb.table = id; show(); T('table ' + id, !/undefined|NaN|Infinity/.test(text())); }
  efb.go('emerg'); for (const x of TROUBLES) for (const [lang] of LANGS) { efb.change('lang', lang); efb.em = { ch: x.ch, id: x.id, side: 1, page: 0, wait: 0 }; show(); const p = document.querySelector('.emsteps'), b = p.getBoundingClientRect(), foot = [...document.querySelectorAll('.bar')].pop().getBoundingClientRect();
    const wide = [...document.querySelectorAll('.emch .btn, .emls .btn, .emgo .btn, .title .tag, .item.slim span')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth); if (/undefined|NaN/.test(text()) || b.bottom > foot.top + 1 || foot.bottom > 800 || wide.length || document.querySelector('.emgo')?.scrollWidth > document.querySelector('.emgo')?.clientWidth + 1) T('page ' + x.id + ' ' + lang, false, [b.bottom, foot.top, foot.bottom, ...wide.map((e) => e.textContent)].join('|')); }
  T('every emergency has a page', TROUBLES.length > 100 && TROUBLES.every((x) => x.steps.length)); { const col = document.querySelector('.emls'); efb.em.ch = 'eng'; show(); const last = [...document.querySelectorAll('.emls .btn')].pop().getBoundingClientRect(); T('the longest chapter fits', last.bottom <= 800, last.bottom); }
  { efb.change('lang', 'pt'); efb.em = { ch: 'air', id: 'bleedhot', side: 1, page: 0, wait: 0 }; const S = 'L:EMB120_SW_BLD1', y = TROUBLES.find((q) => q.id === 'bleedhot'), done = () => y.steps.map((_, i) => +efb.stepDone(y, i)).join(''); efb.clearSteps(y); V[S] = 2; pass(1); T('there and back is ticked in order', done() === '00000000', done()); V[S] = 0; pass(1); T('there', done()[1] === '1' && done()[3] === '0', done()); V[S] = 2; pass(1); T('and back', done()[1] === '1' && done()[3] === '1', done()); V[S] = 0; }
  { const x = TROUBLES.find((q) => q.id === 'fire'), F = 'L:EMB120_FAIL_FIRE'; efb.em = { ch: 'eng', id: 'fire', side: 2, page: 0, wait: 0 }; show(); tapOn('Simular'); show(); T('a tap starts it on its side', V[F] === 2 && /Ativa/.test(text()), V[F]);
    efb.discharge('A'); T('no discharge before the handle', !V['L:EMB120_AGENT_A'] && efb.note.warn); V['L:EMB120_FIRE_HANDLE_2'] = 1; efb.discharge('A'); pass(1); T('the bottle goes, and its line is ticked', V['L:EMB120_AGENT_A'] === 2 && efb.stepDone(x, x.steps.indexOf('BOTTLE A|DISCHARGE'))); efb.discharge('A'); T('a bottle is used once', efb.note.text === 'Garrafa já vazia', efb.note.text);
    tapOn('Encerrar a pane'); show(); T('and ends it', V[F] === 0); efb.em.wait = 1; show(); tapOn('Simular'); pass(30); T('a delayed one waits', V[F] === 0 && efb.due(x, 2) > 25, efb.due(x, 2)); pass(32); T('and comes', V[F] === 2 && efb.due(x, 2) === -1); efb.endAll(); T('all ended', V[F] === 0 && !efb.failures().length); V['L:EMB120_FIRE_HANDLE_2'] = 0; V['L:EMB120_AGENT_A'] = 0; efb.note = null; }
  efb.change('lang', 'pt');
  route({ orig: 'SBRP', dest: 'SBKP', points: [], legs: [], active: false }); sent.length = 0; efb.go('flight'); show(); tapOn('Mandar a rota ao FMC'); show();
  T('asks before it replaces a route', efb.ask && !sent.some((x) => x.includes('"orig"')), sent.join()); tapOn('Cancelar'); show(); T('cancel sends nothing', !efb.ask && !sent.some((x) => x.includes('"orig"')));
  tapOn('Mandar a rota ao FMC'); show(); efb.ask.go(); efb.ask = null; const r = JSON.parse(sent.find((x) => x.includes('"orig"')) ?? 'null');
  T('route sent with SID, STAR and runways', r && r.orig === 'SBRP' && r.dest === 'SBGR' && /EDMU1A/.test(JSON.stringify(r)) && /BGE2A/.test(JSON.stringify(r)), JSON.stringify(r)); T('no fix of the SID or STAR as a leg', r && !JSON.stringify(r.legs).includes('EDMUR'), JSON.stringify(r && r.legs)); await wait(80); T('says what the FMC lacked', efb.sent === 'part' && efb.missing.length === 1, efb.sent);
  { efb.over = { toKg: 11000, depT: 15, depQ: 1013.25, ldKg: 9500 }; efb.go('perf'); efb.perfTab = 'to'; show(); const kg = 11000, f = efb.field('dep'), want = calc.vTakeoff(kg, f.pa, f.oat), v = efb.speedsFor('to', kg);
    T('speeds from the table on the page', v.v1 === want.v1 && v.vfs === 143 && text().includes('Da tabela') && text().includes((want.v2 + 20) + ' kt'), JSON.stringify(v)); efb.setSpeed(efb.speedKey('to', kg), 'v1', 99); show();
    T('a typed speed wins over the table', efb.speedsFor('to', kg).v1 === 99 && efb.speedsFor('to', kg).vr === want.vr && text().includes('Digitadas')); tapOn('Usar a tabela'); show(); T('back to the table', efb.speedsFor('to', kg).v1 === want.v1 && text().includes('Da tabela'));
    efb.perfTab = 'ld'; show(); T('landing speeds', efb.speedsFor('ld', 9500).vref === 105 && efb.speedsFor('ld', 9500).v1 === undefined && /Na final, flap 25/.test(text())); efb.over = {}; }
  T('payload is not touched by the plan', !V['PAYLOAD STATION WEIGHT:4'] || V['PAYLOAD STATION WEIGHT:4'] === 0);
  efb.syncLoad && 0; efb.board(false); pass(3); const pay = [4, 5, 6, 7, 8].reduce((s, i) => s + (V['PAYLOAD STATION WEIGHT:' + i] || 0), 0); T('boarding at once loads people and bags', Math.abs(pay - 25 * 190 - 700) < 60, pay);
  { const leg = (ident, lat, lon, disc = false) => ({ ident, lat, lon, via: '', phase: 'enr', disc, fix: !disc, altDesc: '', alt1: 0, alt2: 0, spd: 0 });   // the FMC after a direct-to: a gap, then where the aircraft was
    for (const at of [[0, 0], [-21.5, -47.5]]) { route({ orig: 'SBRP', dest: 'SBGR', act: 3, cruiseFt: 16000, legs: [leg('EDMUR', -21.45, -47.6), leg('', at[0], at[1], true), leg('PPOS', V['PLANE LATITUDE'], V['PLANE LONGITUDE']), leg('ISOPA', -22.45, -46.95), leg('SBGR', -23.4356, -46.4731)] });
      const pts = efb.points(), d = efb.toDest(); T('direct-to from the FMC', pts.length === 4 && pts.find((q) => q.act).ident === 'ISOPA' && d > 155 && d < 165, d + JSON.stringify(pts)); for (const s of ['now', 'flight', 'charts']) { efb.go(s); show(); T('direct-to, ' + s, !/undefined|NaN/.test(text())); } }
    route({ orig: 'SBRP', dest: 'SBGR', act: 0, cruiseFt: 0, legs: [leg('', 0, 0, true)] }); efb.go('flight'); show(); T('a route of gaps only', !/undefined|NaN/.test(text())); }
  for (const [lang] of LANGS) for (const id of SYSTEMS) { efb.change('lang', lang); efb.go('sys'); efb.sysTab = id; show(); T('system ' + id + ' ' + lang, text().length > 200 && !/undefined|NaN|Infinity/.test(text()), text().match(/.{20}(undefined|NaN|Infinity).{0,20}/)); }
  efb.go('set'); show(); tapOn('Deutsch'); show(); T('a tap changes the language', efb.set.lang === 'de' && /Einstellungen/.test(text()));
  efb.change('lang', 'pt'); efb.go('sys'); efb.sysTab = 'eng'; show(); tapOn('Trem'); show(); T('a tap changes the system', efb.sysTab === 'gear' && /Trem de pouso/.test(text()));
  { const m = parseMetar('METAR LFPG 281230Z 24015G27KT 210V270 9999 M02/M05 Q0998 NOSIG'), u = parseMetar('KJFK 281251Z VRB03KT 10SM FEW250 07/M04 A3012 RMK AO2 T00721039'), r = parseMetar('UUEE 281230Z 27005MPS CAVOK 01/M01 Q1009'); T('METAR read', m.dir === 240 && m.kt === 15 && m.gust === 12 && m.temp === -2 && m.qnh === 998 && u.dir === null && u.kt === 3 && u.temp === 7 && u.qnh === 1020 && r.kt === 10, JSON.stringify([m, u, r])); T('not a METAR', parseMetar('hello') === null); }
  { const real = services.metar; efb.over = { depT: 3, depQ: 990, wind: 9 }; efb.go('perf'); efb.perfTab = 'to'; show(); tapOn('Importar METAR'); await wait(40); show(); T('METAR into the takeoff figures', efb.field('dep').oat === 21 && efb.field('dep').qnh === 1021 && efb.over.wind === 9, JSON.stringify(efb.over));
    services.metar = () => Promise.resolve(null); efb.ofp.metars = { SBGR: 'SBGR 281100Z 09008KT 9999 19/12 Q1016' }; efb.importMetar(['dep', 'arr']); await wait(40); show(); T('no METAR in the sim: the SimBrief one, and a warning for the other', efb.metar.SBGR.from === 'SimBrief' && efb.field('arr').qnh === 1016 && efb.over.wind === undefined && /SBRP não tem METAR/.test(efb.note.text), JSON.stringify([efb.metar.SBGR, efb.note])); T('the report before stays', efb.metar.SBRP && efb.metar.SBRP.qnh === 1021);
    services.metar = real; V['E:ZULU TIME'] = 3600 * 20; efb.poll(); efb.go('now'); show(); T('says when the report is of another hour', /longe da hora/.test(text())); V['E:ZULU TIME'] = 45720; efb.over = {}; }
  { const real = services.ofp, o = efb.ofp; let next = { ...o, pax: 34, bagLb: 2000, block: 7000, paxLb: 190 }; services.ofp = () => Promise.resolve(next); efb.go('load'); efb.note = null; efb.report = null; show(); const before = V['FUELSYSTEM TANK QUANTITY:1']; tapOn('Trazer do SimBrief'); await wait(40); show();
    T('weights from SimBrief, held to the limits', efb.pax === 30 && Math.abs(efb.bagRear - 550 * 2.204623) < 1 && efb.bagFwd === 100 && Math.abs(efb.fuelWant - 2600 * 2.204623) < 1, [efb.pax, efb.bagRear, efb.bagFwd, efb.fuelWant].join()); T('says what did not fit', efb.report && efb.report.lines.filter((l) => l.warn).length >= 4 && /cabem 30/.test(text()), JSON.stringify(efb.report)); T('nothing on board before it is asked', V['FUELSYSTEM TANK QUANTITY:1'] === before);
    efb.report = null; next = { ...o, orig: 'SBKP' }; efb.importLoad(); await wait(40); T('another flight in SimBrief is asked first', efb.ask && efb.ofp.orig === 'SBRP'); efb.ask = null; services.ofp = real; efb.importLoad(); await wait(40); efb.report = null; T('weights again', efb.pax === 25); }
  { efb.phase = 'fly'; efb.wasGround = false; efb.flew = false; efb.poll(); T('a moment airborne while loading is not a flight', efb.phase === 'prep', efb.phase);
    V['SIM ON GROUND'] = 0; V['AIRSPEED INDICATED'] = 180; V['GENERAL ENG COMBUSTION:1'] = 1; pass(70); T('in flight', efb.phase === 'fly' || efb.phase === 'down', efb.phase); V['SIM ON GROUND'] = 1; V['AIRSPEED INDICATED'] = 40; pass(1); T('arrives after a flight', efb.phase === 'in', efb.phase); V['GENERAL ENG COMBUSTION:1'] = 0; V['AIRSPEED INDICATED'] = 0; pass(1); T('stays there after shutdown', efb.phase === 'in');
    const plan = efb.ofp; efb.ticks['n0:1'] = true; V['PLANE LATITUDE'] -= 1; pass(1); T('a flight loaded elsewhere starts over', efb.phase === 'prep' && !efb.ofp && !efb.ticks['n0:1'], efb.phase); V['PLANE LATITUDE'] += 1; pass(1); efb.importOfp(); await wait(40); efb.report = null; }
  V['SIM ON GROUND'] = 0; V['GROUND VELOCITY'] = 150; efb.poll(); const f = V['FUELSYSTEM TANK QUANTITY:1']; efb.refuel(false); pass(3); T('no refuelling in flight', V['FUELSYSTEM TANK QUANTITY:1'] === f); efb.toggleGpu(); T('no power unit in flight', !sent.some((x) => /EXTERNAL_POWER/.test(x)), sent.join());
} catch (e) { errs.push(String(e && e.stack || e)); } T('no script error', !errs.length, errs.join(' | ')); document.getElementById('out').textContent = 'RESULT' + JSON.stringify(R) + 'END'; })();
</script>`);
const chrome = process.env.CHROME ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');
const dom = execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-sandbox', '--allow-file-access-from-files', `--user-data-dir=${join(tmp, 'u')}`, '--virtual-time-budget=6000', '--dump-dom', pathToFileURL(page).href], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
const m = dom.match(/RESULT(\[.*\])END/s); if (!m) ok('page ran', false, dom.slice(-400)); else for (const [n, p, g] of JSON.parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'))) ok(n, p, g);
rmSync(tmp, { recursive: true, force: true }); console.log(bad ? `${bad} failed` : 'all passed'); process.exitCode = bad ? 1 : 0;
