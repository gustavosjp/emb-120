// The FMC's route flown by a simple aircraft: instruments/src/fms.ts with the real flight path and LNAV code of the SDK and a made-up data base.   node tools/test-fmc.mjs [-v]   (after `npm run build` in instruments)
import { execSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = fileURLToPath(new URL('../instruments', import.meta.url)), dir = mkdtempSync(join(tmpdir(), 'fmc-')), verbose = process.argv.includes('-v');
const entry = join(root, 'build/_testfmc.js'); writeFileSync(entry, "import './fake-globals';\nexport * from './fms'; export { fakeClient } from './fake-db'; export { Fmc } from './units/fmc'; export { waypoints } from './map'; export { nav, crossTrack } from './nav'; export { EventBus } from '@microsoft/msfs-sdk';\n");
const out = join(dir, 't.mjs'); execSync(`npx rollup "${entry}" -f es -o "${out}" -p node-resolve --silent`, { cwd: root, stdio: 'pipe' });
const M = await import(pathToFileURL(out)), { Fms, fakeClient, gcDist, gcCourse, offset, isHold } = M;
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL', m); } else if (verbose) console.log('ok  ', m); };
const idle = async (k = 6) => { for (let i = 0; i < k; i++) await new Promise((r) => setImmediate(r)); };

/** An aircraft that banks towards GPS COURSE TO STEER, as the sim's NAV hold does. */
export function world(at, hdg, ground = true, route = null) {
  const V = { 'PLANE LATITUDE': at.lat, 'PLANE LONGITUDE': at.lon, 'PLANE HEADING DEGREES TRUE': hdg, 'SIM ON GROUND': ground ? 1 : 0, 'INDICATED ALTITUDE': 2461, 'VERTICAL SPEED': 0, MAGVAR: -21.5, 'AIRSPEED TRUE': 0, 'GROUND VELOCITY': 0 }, S = {}; let ms = 1e6, bank = 0;
  const s = { get: (k, u) => { const v = V[k] ?? 0; return u === 'nautical miles' ? v / 1852 : u === 'degrees' && /^GPS/.test(k) && !/LAT|LON/.test(k) ? v * 180 / Math.PI : v; }, getString: (k) => S[k] ?? '', setA: (k, _u, v) => { V[k] = v; }, setS: (k, v) => { S[k] = v; }, setL: (k, v) => { V[`L:${k}`] = v; }, key: () => {}, now: () => ms };
  const fms = route ? route(s) : new Fms(s, fakeClient), track = [];
  const fly = async (sec, { tas = 220, vs = 0, until, wind = [0, 0] } = {}) => { const dt = 0.2;
    for (let t = 0; t < sec; t += dt) {
      ms += dt * 1000; V['SIM ON GROUND'] = 0; V['AIRSPEED TRUE'] = tas; V['VERTICAL SPEED'] = vs; V['INDICATED ALTITUDE'] += vs / 60 * dt; let h = V['PLANE HEADING DEGREES TRUE']; const we = -wind[1] * Math.sin(wind[0] * Math.PI / 180), wn = -wind[1] * Math.cos(wind[0] * Math.PI / 180);
      const e = tas * Math.sin(h * Math.PI / 180) + we, nn = tas * Math.cos(h * Math.PI / 180) + wn, gs = Math.hypot(e, nn), tr = Math.atan2(e, nn) * 180 / Math.PI; V['GROUND VELOCITY'] = gs; V['VELOCITY WORLD X'] = e; V['VELOCITY WORLD Z'] = nn; V['AMBIENT WIND DIRECTION'] = wind[0]; V['AMBIENT WIND VELOCITY'] = wind[1];
      const p = offset({ lat: V['PLANE LATITUDE'], lon: V['PLANE LONGITUDE'] }, tr, gs * dt / 3600); V['PLANE LATITUDE'] = p.lat; V['PLANE LONGITUDE'] = p.lon;
      fms.step(ms, true); await idle(1);
      const err = ((V['GPS COURSE TO STEER'] * 180 / Math.PI - tr + 540) % 360) - 180, want = Math.max(-25, Math.min(25, err * 1.5)); bank += Math.max(-5 * dt, Math.min(5 * dt, want - bank));
      V['PLANE HEADING DEGREES TRUE'] = (h + 1091 * Math.tan(bank * Math.PI / 180) / tas * dt + 360) % 360; track.push([p.lat, p.lon, fms.act, fms.nav.xtk]);
      if (until?.()) return t; }
    return Infinity; };
  return { V, S, fms, fly, s, track, tick: async (k = 5) => { for (let i = 0; i < k; i++) { ms += 200; fms.step(ms, true); await idle(); } } };
}
const names = (f) => f.list.map((i) => i.name).join(' ');
const pos = (w) => ({ lat: w.V['PLANE LATITUDE'], lon: w.V['PLANE LONGITUDE'] });

const w = world({ lat: -23.4350, lon: -46.490 }, 74.6), f = w.fms;
f.onMsg = (m) => { if (verbose) console.log('MSG', m); };
f.setOrig(await f.airport('SBGR')); f.setDest(await f.airport('SBGL')); await w.tick();
ok(names(f) === 'SBGR SBGL', `two airports: ${names(f)}`);
ok(f.sids('10L').map((p) => p.name).join() === 'UKBE1A,RADAR1' && f.sids('28L').map((p) => p.name).join() === 'KOGB2B', 'SIDs of the runway only');
ok((await f.setDep({ rwy: '10L', sid: 'UKBE1A', trans: 'BUREV' })).length === 0, 'SID'); await w.tick();
ok(await f.addAirway(f.list.findIndex((i) => i.name === 'BUREV'), 'UZ21', 'NAXOP') === '', 'airway'); await w.tick();
ok((await f.setArr({ rwy: '10', star: 'ILMA2B', trans: '', appr: 'ILS 10', apprTrans: 'EDPOT' })).length === 0, 'STAR and approach'); await w.tick(); ok(names(f) === 'RW10L (3500FT) BGC UKBEV BUREV TOKAL PARAT NAXOP ILMAR EDPOT GL401 GL402 GL403 RW10 (900FT) GL501 GL501', names(f));
if (verbose) for (let i = 0; i < f.list.length; i++) console.log(String(i).padStart(2), f.list[i].name.padEnd(9), 'type', String(f.list[i].leg.type).padStart(2), f.list[i].phase, f.track(i)?.toFixed(0) ?? '---', f.length(i).toFixed(1), f.list[i].altDesc, f.list[i].alt1 || '', f.list[i].alt2 || '', f.list[i].spd || '');
const seq = []; let last = -1, worst = 0;
const watch = () => { if (f.act !== last) { last = f.act; seq.push(`${f.to.name}@${Math.round(w.V['INDICATED ALTITUDE'])}`); worst = 0; } return false; };
await w.fly(150, { tas: 170, vs: 1500, until: watch }); await w.fly(3000, { tas: 240, vs: 0, wind: [250, 30], until: () => { watch(); return f.to.phase === 'app' && f.to.name === 'GL403'; } });
if (verbose) console.log(seq.join(' ')); { const m = Object.entries(w.track.reduce((o, [, , a, x]) => { o[a] = Math.max(o[a] ?? 0, Math.abs(x)); return o; }, {})).map(([a, x]) => [f.list[a].name, x]); ok(seq.length === 12 && m.every(([, x]) => x < 0.6), `every leg in turn, off the track by at most ${m.map(([a, x]) => `${a}:${x.toFixed(2)}`).join(' ')}`); }
await w.fly(600, { tas: 130, vs: -700, until: () => f.nav.suspended }); ok(f.to.name === 'RW10' && gcDist(pos(w), f.endOf(f.act)) < 0.3, `flies over the runway: ${f.to.name} ${gcDist(pos(w), f.endOf(f.act)).toFixed(2)}`);
f.goMissed(); await w.fly(400, { tas: 160, vs: 1200, until: () => isHold(f.to) }); ok(isHold(f.to), `missed approach to the holding: ${f.to.name}`);
await w.fly(900, { tas: 170 }); ok(isHold(f.to) && gcDist(pos(w), f.endOf(f.act)) < 8, `goes on holding, ${gcDist(pos(w), f.endOf(f.act)).toFixed(1)} NM from the fix, xtk ${f.nav.xtk.toFixed(2)}`);

// enroute: direct to, holding, gap, deleting while flying, vectors, a procedure turn, a route from the EFB
{ const w = world({ lat: -23.3, lon: -46.2 }, 60, false), f = w.fms, said = []; f.onMsg = (m) => said.push(m);
  const miss = await f.load({ orig: 'SBGR', dest: 'SBGL', altn: 'SBKP', cruiseFt: 17000, flight: 'TST1', depRwy: '10R', sid: 'UKBE1A', sidTrans: '', star: 'ILMA2B', starTrans: '', arrRwy: '10', appr: 'ILS 10', apprTrans: 'ILMAR', legs: [{ ident: 'ILMAR', lat: -22.98, lon: -43.98, via: 'W45' }, { ident: 'NADA', lat: 0, lon: 0, via: '' }] });
  await w.tick(); ok(miss.join() === 'NADA', `missing: ${miss}`); ok(names(f) === 'RW10R (3500FT) BGC UKBEV BUREV ANGRA NAXOP ILMAR EDPOT *GAP* ILMAR GL401 GL402 GL403 RW10 (900FT) GL501 GL501', `EFB route with the airway filled in: ${names(f)}`);
  const x = f.export(); ok(x.orig === 'SBGR' && x.altn === 'SBKP' && x.legs.length === f.list.length && x.legs.some((l) => l.disc) && x.legs[5].via === 'W45' && x.act === f.act, 'export');
  const at = (nm) => f.list.findIndex((i) => i.name === nm), len = f.list.length;
  ok(f.direct(at('BUREV')), 'direct to'); await w.fly(40); ok(f.to.name === 'BUREV' && f.from.name === 'PPOS' && Math.abs(f.nav.xtk) < 0.3, `direct: ${f.from.name} ${f.to.name} xtk ${f.nav.xtk.toFixed(2)}`); ok(f.list.length === len + 2, 'direct adds the start only');
  const S = w.V; ok(Math.abs(S['GPS WP NEXT LAT'] + 23.02) < 1e-6 && w.S['GPS WP NEXT ID'] === 'BUREV' && S['GPS OVERRIDDEN'] === 1 && S['GPS IS ACTIVE FLIGHT PLAN'] === 1, 'the sim gets the route');
  const a = f.act; f.remove(at('ANGRA')); await w.fly(5); ok(f.to.name === 'BUREV' && f.act === a && at('ANGRA') < 0, 'delete a later leg'); await w.fly(1500, { until: () => f.to.name === 'NAXOP' }); ok(f.to.name === 'NAXOP', 'goes on to the next');
  ok(f.hold(at('NAXOP'), { course: 60, turn: 'L', minutes: 1, miles: 0 }), 'holding'); await w.fly(1500, { until: () => isHold(f.to) }); await w.fly(500); ok(isHold(f.to) && gcDist(pos(w), f.endOf(f.act)) < 8, `holds ${f.to.name} ${gcDist(pos(w), f.endOf(f.act)).toFixed(1)}`); let far = 0; for (let i = 0; i < 6; i++) { await w.fly(50); far = Math.max(far, Math.abs(f.nav.xtk)); } ok(far < 0.35, `stays on the pattern ${far.toFixed(2)}`);
  f.proceed(true); const t = await w.fly(500, { until: () => f.to.name === 'ILMAR' }); ok(t < 400, `leaves the holding after ${Math.round(t)} s`);
  await w.fly(2000, { until: () => f.to.gap }); ok(f.to.gap && said.includes('NEXT LEG UNDEFINED'), `stops at the gap: ${f.to.name} ${f.act} ${said}`); const h0 = S['GPS COURSE TO STEER']; await w.fly(30); ok(Math.abs(S['GPS COURSE TO STEER'] - h0) < 0.02, 'keeps its track at the gap');
  f.direct(at('GL401')); await w.fly(2000, { until: () => f.to.name === 'GL402' }); ok(f.to.name === 'GL402', 'and on after a direct to'); ok(f.list.filter((i) => i.ppos && !i.gap).length === 1 && f.list.filter((i) => i.ppos).length === 2, 'one start point only');
  f.clear(); await w.tick(); f.step(1, true); ok(S['GPS OVERRIDDEN'] === 0 && f.list.length === 0, 'cleared: the sim has its GPS back'); }
{ const w = world({ lat: -23.4350, lon: -46.490 }, 74.6), f = w.fms; f.setOrig(await f.airport('SBGR')); await f.setDep({ rwy: '10R', sid: 'RADAR1', trans: '' }); f.setDest(await f.airport('SBGL')); f.insert(99, await f.find('BUREV')); await w.tick(); ok(names(f) === 'RW10R (4000FT) (VECTOR) *GAP* BUREV SBGL', `vectors leave a gap: ${names(f)}`);
  await w.fly(400, { tas: 180, vs: 1200 }); ok(f.to.name === '(VECTOR)' && f.nav.heading, `on the vector heading: ${f.to.name}`); f.remove(3); await w.tick(); ok(names(f) === 'RW10R (4000FT) (VECTOR) BUREV SBGL', 'closes the gap'); }
{ const w = world({ lat: -22.55, lon: -43.1 }, 120, false), f = w.fms; f.setDest(await f.airport('SBGL')); await f.setArr({ rwy: '', star: '', trans: '', appr: 'VOR 28', apprTrans: 'CXI' }); await w.tick(); ok(names(f) === 'PPOS CXI (INTCPT) CXI RW28 CXI CXI' && f.arr.rwy === '28', `no origin: from here. ${names(f)}`);
  await w.fly(3000, { tas: 150, until: () => f.to.name === 'RW28' }); ok(f.to.name === 'RW28', `procedure turn flown: ${f.to.name}`); await w.fly(1000, { tas: 120, until: () => f.nav.suspended }); ok(gcDist(pos(w), f.endOf(f.act)) < 0.3, `to the runway ${f.to.name} ${gcDist(pos(w), f.endOf(f.act)).toFixed(2)} ${f.nav.suspended}`); }
{ const w = world({ lat: -23.4, lon: -46.4 }, 90, false), f = w.fms; ok((await f.find('S2330.5W04628'))[0].lat.toFixed(4) === '-23.5083' && (await f.find('BGC/090/10')).length === 1 && (await f.find('S9930W04628')).length === 0, 'positions and radials'); ok((await f.airways((await f.find('BUREV'))[0].icao)).join() === 'UM782,UZ21,W45', 'airways of a fix');
  f.insert(0, await f.find('BUREV')); f.insert(99, await f.find('NAXOP')); await w.tick(); f.constrain(f.list[1], 'AT', 9000); const r = await f.addAirway(1, 'UM782', 'NAXOP'); ok(r === 'NAXOP NOT ON UM782', r); f.overfly(f.list[1]); await w.tick(); ok(f.list[1].leg.flyOver && f.list[1].alt1 === 9000, 'overfly keeps the altitude'); ok(f.addGap(2) && names(f) === 'PPOS BUREV *GAP* NAXOP', names(f)); }

{ const w = world({ lat: -22.985, lon: -45.16 }, 95, false), f = w.fms; await f.load({ orig: 'SBGR', dest: 'SBGL', altn: '', cruiseFt: 0, flight: '', depRwy: '10L', sid: 'UKBE1A', sidTrans: 'BUREV', star: '', starTrans: '', arrRwy: '', appr: '', apprTrans: '', legs: [{ ident: 'NAXOP', lat: 0, lon: 0, via: 'UZ21' }] }); await w.fly(1); f.direct(f.list.findIndex((i) => i.name === 'PARAT')); await w.fly(1); const h = w.V['PLANE HEADING DEGREES TRUE']; let lo = 999; await w.fly(30, { until: () => { lo = Math.min(lo, w.V['PLANE HEADING DEGREES TRUE']); return false; } }); ok(lo > h - 1.5, `a direct to in mid route turns the short way at once: ${h.toFixed(1)} ${lo.toFixed(1)} ${w.V['PLANE HEADING DEGREES TRUE'].toFixed(1)}`); }
// the pages, by their keys, and the bus shared with the EFB
{ const bus = new M.EventBus(), db = { client: fakeClient, bus, planned: () => Promise.resolve(null) }, ctx = new Proxy({}, { get: (t, k) => t[k] ?? (k === 'measureText' ? () => ({ width: 9 }) : () => ctx), set: (t, k, v) => { t[k] = v; return true; } }); let u;
  const w = world({ lat: -23.4350, lon: -46.490 }, 74.6, true, (s) => (u = new M.Fmc(s, db)).fms), f = w.fms, V = w.V; for (let i = 0; i < 13; i++) V[`ELECTRICAL MAIN BUS VOLTAGE:${i}`] = 28; V['ELECTRICAL MAIN BUS VOLTAGE'] = 28;
  const CH = { '/': 'HASH', '.': 'STAR', '-': 'SIGN', ' ': 'SP' }, say = async (keys) => { for (const k of keys.split(',')) for (const x of k[0] === "'" ? [...k.slice(1)].map((q) => CH[q] ?? q) : [k]) { u.key(x); u.draw(ctx, 512, 372); await idle(3); } await w.tick(3); u.draw(ctx, 512, 372); };
  ok(!u.dark, 'powered'); const got = [], res = []; bus.getSubscriber().on('emb120_route').handle((r) => got.push(r)); bus.getSubscriber().on('emb120_route_load_result').handle((r) => res.push(r));
  await say("FPL,'SBGR,LSK_L1,'SBGL,ENTER"); ok(names(f) === 'SBGR SBGL', `typed: ${names(f)}`);
  await say("LSK_L3,LSK_L1,LSK_L1"); ok(f.dep.rwy === '10L' && u.page === 'SEL', 'runway, then the SIDs'); await say('LSK_L1,LSK_L1'); ok(f.dep.sid === 'UKBE1A' && f.dep.trans === 'BUREV' && u.page === 'DEP', `SID ${f.dep.sid} ${f.dep.trans}`);
  await say("LIST,LSK_L1"); ok(u.view().title === 'AIRWAYS AT BUREV', u.view().title); await say('BACK,LSK_L1'); const uz = u.pick.items.findIndex((i) => i.text === 'UZ21'); await say(`LSK_L${uz + 1}`); const ex = u.pick.items.findIndex((i) => i.text === 'NAXOP'); await say(ex < 4 ? `LSK_L${ex + 1}` : `LSK_R${ex - 3}`); ok(names(f).includes('BUREV TOKAL PARAT NAXOP SBGL') && u.page === 'LEGS', `airway by the lists: ${names(f)}`);
  await say("FPL,LSK_R3,LSK_L3,LSK_L1"); ok(f.arr.appr === 'ILS 10' && f.arr.rwy === '10', 'approach'); await say('BACK,LSK_L2'); const st = u.pick.items.findIndex((i) => i.text === 'ILMA2B'); await say(`LSK_L${st + 1}`); ok(f.arr.star === 'ILMA2B' && f.arr.appr === 'ILS 10', `STAR keeps the approach: ${f.arr.star} ${f.arr.appr}`);
  await say("FPL,FPL,'QQQQQ,LSK_L3"); ok(u.note === 'NOT IN DATA BASE', u.note); await say("'A"); ok(u.pad === 'A', 'typing after a refused entry starts anew'); await say('BACK');
  await say("'220/A7000B9000,LSK_R3"); ok(f.list[2].spd === 220 && f.list[2].altDesc === 'AB' && u.pad === '', 'limits typed'); await say("'A9000B7000,LSK_R3"); ok(u.note === 'INVALID ENTRY', 'the wrong way round'); await say("BACK,BACK,'-,LSK_R3");
  await w.tick(8); const last = got[got.length - 1]; ok(last && last.orig === 'SBGR' && last.sid === 'UKBE1A' && last.legs.length === f.list.length, 'the EFB hears of the route');
  bus.getPublisher().pub('emb120_vspeeds', { v1: 103, vr: 106, v2: 112, vfs: 135, vref: 0 }); await say('PERF'); ok(u.view().rows[1][0].value === '103 KT' && u.view().rows[3][0].value === '---', 'speeds from the EFB');
  bus.getPublisher().pub('emb120_route_load', { id: 7, orig: 'SBGL', dest: 'SBGR', altn: '', cruiseFt: 16000, flight: 'AB1', depRwy: '', sid: '', sidTrans: '', star: '', starTrans: '', arrRwy: '', appr: '', apprTrans: '', legs: [{ ident: 'NAXOP', lat: 0, lon: 0, via: '' }, { ident: 'XXXXX', lat: 0, lon: 0, via: '' }] }); await w.tick(6); ok(res[0]?.id === 7 && !res[0].ok && res[0].missing.join() === 'XXXXX' && names(f) === 'SBGL NAXOP SBGR', `route from the EFB: ${names(f)} ${JSON.stringify(res[0])}`);
  // sides: north of an eastbound leg is left of it
  V['L:EMB120_FMS_ACT'] = 0; Object.assign(V, { 'GPS WP PREV LAT': -23, 'GPS WP PREV LON': -46, 'GPS WP NEXT LAT': -23, 'GPS WP NEXT LON': -45, 'PLANE LATITUDE': -22.95, 'PLANE LONGITUDE': -45.5, 'GPS WP CROSS TRK': 3 * 1852 }); ok(M.crossTrack(w.s) < 0, 'left is negative'); V['PLANE LATITUDE'] = -23.05; ok(M.crossTrack(w.s) > 0, 'right is positive');
  // anybody pressing anything, in flight
  V['SIM ON GROUND'] = 0; V['GROUND VELOCITY'] = 200; const K = ['FPL', 'NAV', 'DTO', 'LIST', 'VNAV', 'FUEL', 'PERF', 'TUNE', 'MENU', 'DATA', 'MSG', 'NEXT', 'PREV', 'BACK', 'ENTER', ...[1, 2, 3, 4, 5].flatMap((i) => [`LSK_L${i}`, `LSK_R${i}`, `LSK_L${i}`, `LSK_R${i}`, `LSK_L${i}`, `LSK_R${i}`]), "'SBGR", "'SBGL", "'BUREV", "'-", "'090", "'GAP", "'.", "'UZ21/PARAT", "'A5000", "'5"]; let r = 7, bad = ''; const rnd = (k) => (r = (r * 16807) % 2147483647) % k;
  process.on('unhandledRejection', (e) => { bad ||= String(e.stack); }); let p = ''; for (let i = 0; i < 2500 && !bad; i++) { const k = K[rnd(K.length)]; p = `${p.slice(-120)},${k}`; try { for (const x of k[0] === "'" ? [...k.slice(1)].map((q) => CH[q] ?? q) : [k]) u.key(x); u.draw(ctx, 512, 372); await idle(1); if (i % 25 === 0) await w.fly(3, { tas: 200 }); } catch (e) { bad = `${e.stack}\nafter ${p}`; } } ok(!bad, `random keys: ${bad.slice(0, 900)}`); ok(!u.busy, 'not left waiting'); }
console.log(`${n - fails}/${n} ok`); process.exit(fails ? 1 : 0);
