// The tablet: its figures against known points, and its pages run in headless Chrome with a made-up sim (instruments/dist/efb-preview.js).
// Usage: node tools/test-efb.mjs     (after npm run build in instruments; proves the script, not what MSFS draws)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
let bad = 0;
const ok = (name, pass, got = '') => { if (!pass) bad++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name} ${pass ? '' : got}`); };

const tmp = mkdtempSync(join(tmpdir(), 'emb120-efb-')), page = join(tmp, 'p.html');
writeFileSync(page, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${pathToFileURL(join(root, 'instruments/html/efb/EMB120Efb.css'))}"><div id="root"></div><pre id="out"></pre><script>const errs = []; onerror = (m) => { errs.push(String(m)); };</script>
<script src="${pathToFileURL(join(root, 'instruments/dist/efb-preview.js'))}"></script><script>
const R = [], T = (n, p, g) => R.push([n, !!p, String(g ?? '')]), wait = (ms) => new Promise((r) => setTimeout(r, ms)), text = () => document.querySelector('.efb').textContent, tapOn = (s) => { const e = [...document.querySelectorAll('.tap')].filter((x) => x.textContent.trim() === s).pop(); if (!e) throw new Error('no button ' + s); for (const t of ['mousedown', 'mouseup', 'click']) e.dispatchEvent(new MouseEvent(t, { bubbles: true, clientX: 5, clientY: 5 })); };
(async () => { try {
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
near('cabin at FL250', C.cabinAlt(25000), 4500, 100); near('cabin at FL100', C.cabinAlt(10000), 0, 1);
near('full payload distance', C.fuelFor(1700, 3272) === Infinity || Number.isNaN(C.fuelFor(1700, 3272)) ? 1 : 0, 1, 0);
near('reach falls with payload', Math.sign(C.reach(1000, false) - C.reach(3000, false)), 1, 0);
T('empty and heavy ends of the envelope', C.cgOk(24000, 27) && !C.cgOk(24000, 5) && !C.cgOk(24000, 45));
near('great circle SBRP to SBGR', C.gc({ lat: -21.1364, lon: -47.7767 }, { lat: -23.4356, lon: -46.4731 }).nm, 156, 1);
}
  efb.importOfp(); await wait(30); efb.poll(); await wait(30); efb.poll(); show();
  T('plan read', efb.ofp && efb.ofp.orig === 'SBRP' && efb.pax === 25, efb.pax);
  for (const lang of ['pt', 'en']) for (const s of ['now', 'flight', 'charts', 'perf', 'load', 'lists', 'tables', 'ground', 'sys', 'set']) { efb.change('lang', lang); efb.go(s); await wait(5); show(); T(s + ' ' + lang + ' draws', text().length > 150 && !/undefined|NaN|Infinity/.test(text()), text().match(/.{20}(undefined|NaN|Infinity).{20}/)); }
  for (const id of TABLE_IDS) { efb.go('tables'); efb.table = id; show(); T('table ' + id, !/undefined|NaN|Infinity/.test(text())); }
  efb.change('lang', 'pt');
  route({ orig: 'SBRP', dest: 'SBKP', points: [], legs: [], active: false }); sent.length = 0; efb.go('flight'); show(); tapOn('Mandar a rota ao FMC'); show();
  T('asks before it replaces a route', efb.ask && !sent.some((x) => x.includes('"orig"')), sent.join()); tapOn('Cancelar'); show(); T('cancel sends nothing', !efb.ask && !sent.some((x) => x.includes('"orig"')));
  tapOn('Mandar a rota ao FMC'); show(); efb.ask.go(); efb.ask = null; const r = JSON.parse(sent.find((x) => x.includes('"orig"')) ?? 'null');
  T('route sent with SID, STAR and runways', r && r.orig === 'SBRP' && r.dest === 'SBGR' && /EDMU1A/.test(JSON.stringify(r)) && /BGE2A/.test(JSON.stringify(r)), JSON.stringify(r)); T('no fix of the SID or STAR as a leg', r && !JSON.stringify(r.legs).includes('EDMUR'), JSON.stringify(r && r.legs)); await wait(80); T('says what the FMC lacked', efb.sent === 'part' && efb.missing.length === 1, efb.sent);
  T('payload is not touched by the plan', !V['PAYLOAD STATION WEIGHT:4'] || V['PAYLOAD STATION WEIGHT:4'] === 0);
  efb.syncLoad && 0; efb.board(false); pass(3); const pay = [4, 5, 6, 7, 8].reduce((s, i) => s + (V['PAYLOAD STATION WEIGHT:' + i] || 0), 0); T('boarding at once loads people and bags', Math.abs(pay - 25 * 190 - 700) < 60, pay);
  { const leg = (ident, lat, lon, disc = false) => ({ ident, lat, lon, via: '', phase: 'enr', disc, fix: !disc, altDesc: '', alt1: 0, alt2: 0, spd: 0 });   // the FMC after a direct-to: a gap, then where the aircraft was
    for (const at of [[0, 0], [-21.5, -47.5]]) { route({ orig: 'SBRP', dest: 'SBGR', act: 3, cruiseFt: 16000, legs: [leg('EDMUR', -21.45, -47.6), leg('', at[0], at[1], true), leg('PPOS', V['PLANE LATITUDE'], V['PLANE LONGITUDE']), leg('ISOPA', -22.45, -46.95), leg('SBGR', -23.4356, -46.4731)] });
      const pts = efb.points(), d = efb.toDest(); T('direct-to from the FMC', pts.length === 4 && pts.find((q) => q.act).ident === 'ISOPA' && d > 155 && d < 165, d + JSON.stringify(pts)); for (const s of ['now', 'flight', 'charts']) { efb.go(s); show(); T('direct-to, ' + s, !/undefined|NaN/.test(text())); } }
    route({ orig: 'SBRP', dest: 'SBGR', act: 0, cruiseFt: 0, legs: [leg('', 0, 0, true)] }); efb.go('flight'); show(); T('a route of gaps only', !/undefined|NaN/.test(text())); }
  V['SIM ON GROUND'] = 0; V['GROUND VELOCITY'] = 150; efb.poll(); const f = V['FUELSYSTEM TANK QUANTITY:1']; efb.refuel(false); pass(3); T('no refuelling in flight', V['FUELSYSTEM TANK QUANTITY:1'] === f); efb.toggleGpu(); T('no power unit in flight', !sent.some((x) => /EXTERNAL_POWER/.test(x)), sent.join());
} catch (e) { errs.push(String(e && e.stack || e)); } T('no script error', !errs.length, errs.join(' | ')); document.getElementById('out').textContent = 'RESULT' + JSON.stringify(R) + 'END'; })();
</script>`);
const chrome = process.env.CHROME ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome');
const dom = execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-sandbox', '--allow-file-access-from-files', `--user-data-dir=${join(tmp, 'u')}`, '--virtual-time-budget=6000', '--dump-dom', pathToFileURL(page).href], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] });
const m = dom.match(/RESULT(\[.*\])END/s); if (!m) ok('page ran', false, dom.slice(-400)); else for (const [n, p, g] of JSON.parse(m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'))) ok(n, p, g);
rmSync(tmp, { recursive: true, force: true }); console.log(bad ? `${bad} failed` : 'all passed'); process.exitCode = bad ? 1 : 0;
