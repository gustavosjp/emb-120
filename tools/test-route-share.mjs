// The tablet and the FMC together, as two pages of the sim: each with its own bus, joined only by the data listener, which passes text.   node tools/test-route-share.mjs   (after `npm run build` in instruments)
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = fileURLToPath(new URL('../instruments', import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'share-'));
const g = globalThis, lines = [], frames = []; let passed = 0;
g.window ??= g; g.Coherent ??= { on: () => ({ clear() {} }), call: () => new Promise(() => {}), trigger() {} }; g.GetStoredData ??= () => null; g.SetStoredData ??= () => null;
g.RegisterViewListener ??= () => ({ on() {}, off() {}, call: () => new Promise(() => {}), unregister() {} });
g.requestAnimationFrame = (f) => frames.push(f);
g.RegisterGenericDataListener = (ready) => { const l = { on: {}, onDataReceived(k, f) { l.on[k] = f; }, send(k, d) { const t = JSON.stringify(d); passed++; for (const o of lines) o.on[k]?.(JSON.parse(t)); } }; lines.push(l); setImmediate(() => ready?.()); return l; };
const entry = join(root, 'build/_testshare.js'); writeFileSync(entry, "import './fake-globals';\nexport { fakeClient } from './fake-db'; export { Fmc } from './units/fmc'; export { App } from './efb/app'; export { realServices } from './efb/real'; export { EventBus } from '@microsoft/msfs-sdk';\n");
const out = join(dir, 't.mjs'); execSync(`npx rollup "${entry}" -f es -o "${out}" -p node-resolve --silent`, { cwd: root, stdio: 'pipe' }); rmSync(entry);
const M = await import(pathToFileURL(out)); let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } };

let ms = 1e6; const V = { 'PLANE LATITUDE': -23.435, 'PLANE LONGITUDE': -46.49, 'PLANE HEADING DEGREES TRUE': 74.6, 'SIM ON GROUND': 1, 'INDICATED ALTITUDE': 2461, MAGVAR: -21.5, 'ELECTRICAL MAIN BUS VOLTAGE': 28 }, S = {};
for (let i = 0; i < 13; i++) { V[`ELECTRICAL MAIN BUS VOLTAGE:${i}`] = 28; V[`L:EMB120_ELEC_V_${i}`] = 28; }
const sim = { get: (k) => V[k] ?? 0, getString: (k) => S[k] ?? '', setA: (k, _u, v) => { V[k] = v; }, setS: (k, v) => { S[k] = v; }, setL: (k, v) => { V[`L:${k}`] = v; }, key: () => {}, now: () => ms };
const ctx = new Proxy({}, { get: (t, k) => t[k] ?? (k === 'measureText' ? () => ({ width: 9 }) : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const fmc = new M.Fmc(sim, { client: M.fakeClient, bus: new M.EventBus(), planned: () => Promise.resolve(null) }), names = () => fmc.fms.list.map((i) => i.name).join(' ');
const run = async (k = 12) => { for (let i = 0; i < k; i++) { ms += 300; fmc.fms.step(ms, true); fmc.draw(ctx, 512, 372); for (const f of frames.splice(0)) f(); for (let j = 0; j < 6; j++) await new Promise((r) => setImmediate(r)); } };
await run();
const app = new M.App(sim, M.realServices()); await run(20);
ok(passed > 0, 'the two buses talk'); ok(app.fmc && !app.fmc.legs.length, `the tablet hears of an empty FMC: ${JSON.stringify(app.fmc)}`);

const fx = (ident, via = 'DCT', sidStar = false, type = 'wpt') => ({ ident, type, via, lat: 0, lon: 0, sidStar, alt: 0, nm: 0, sec: 0, fuel: 0, windDir: 0, windKt: 0 });
app.ofp = { orig: 'SBGR', dest: 'SBGL', altn: 'SBKP', cruise: 15000, flight: 'PTN5120', sid: 'UKBE1A', sidTrans: 'BUREV', star: 'ILMA2B', starTrans: '', fixes: [fx('BUREV', 'UKBE1A', true), fx('TOC', 'UZ21', false, 'ltlg'), fx('PARAT', 'UZ21'), fx('NAXOP', 'UZ21'), fx('SBGL', 'DCT', false, 'apt')], pages: [] };
app.rwyDep = '10L'; app.rwyArr = '10'; app.sendRoute(); ok(!app.ask, 'an empty FMC takes the route without a question'); ok(app.sent === 'wait', 'waiting'); await run(30);
const f = fmc.fms; ok(app.sent === 'ok', `answer: ${app.sent} ${app.missing}`); ok(f.dep.sid === 'UKBE1A' && f.dep.rwy === '10L' && f.dep.trans === 'BUREV' && f.arr.star === 'ILMA2B', `procedures: ${JSON.stringify(f.dep)} ${JSON.stringify(f.arr)}`);
ok(/BUREV.* PARAT.* NAXOP/.test(names()), `points: ${names()}`); ok(app.fmc?.orig === 'SBGR' && app.fmc.dest === 'SBGL' && app.fmc.legs.length === f.list.length, 'the tablet shows the route of the FMC'); ok(app.fmc?.legs.every((l) => typeof l.lat === 'number' && typeof l.alt1 === 'number'), 'every figure survives the trip');
const say = async (...keys) => { for (const k of keys) { fmc.key(k); fmc.draw(ctx, 512, 372); } await run(8); }, before = app.fmc.legs.length;
f.direct(f.list.findIndex((i) => i.name === 'NAXOP')); await run(20); ok(app.fmc.legs[app.fmc.act]?.ident === 'NAXOP', `a direct to made on the FMC reaches the tablet: ${app.fmc.act} of ${before}`);
app.sendRoute(); ok(app.ask && app.sent === 'ok', 'a full FMC: asked first'); app.ofp = { ...app.ofp, star: 'NONE9Z', dest: 'SBGL' }; app.ask.go(); await run(30); ok(app.sent === 'part' && app.missing.some((m) => /NONE9Z/.test(m)), `what is missing is told: ${app.sent} ${app.missing}`);
app.speeds = { to: { v1: 103, vr: 106, v2: 112, vfs: 135 }, ld: { vref: 118 } }; app.sendSpeeds('to', 'ld'); await say('PERF'); const rows = JSON.stringify(fmc.view().rows); ok(['103 KT', '106 KT', '112 KT'].every((x) => rows.includes(x)), `speeds: ${rows.slice(0, 300)}`);
{ const late = new M.App(sim, M.realServices()); await run(20); ok(late.fmc?.orig === 'SBGR', 'a tablet that starts later gets the route'); }
console.log(`${n - fails}/${n} ok`); process.exit(fails ? 1 : 0);
