import './fake-globals';
import { EventBus } from '@microsoft/msfs-sdk';
import { setCrt } from './draw';
import { fakeClient } from './fake-db';
import { Sim } from './sim';
import { NavDb } from './units/fmc';
import { createUnit } from './units/index';

/**
 * Browser preview of every unit with a fake sim (dist/preview.html): an ILS approach (?s=appr) or cruise on a GPS leg (?s=cruise).
 * Used to check the drawings without the sim; tools/preview/render-instruments.mjs screenshots it.
 */
const scen = new URLSearchParams(location.search).get('s') ?? 'appr';
const appr = scen === 'appr';
const GEAR: Record<string, number[]> = { down: [1, 100, 100, 100], unlock: [0, 99.6, 99.6, 99.6], moving: [0, 45, 60, 40], up: [0, 0, 0, 0], extending: [1, 45, 60, 40] };   // ?g=: lever, left, nose, right
const gear = GEAR[new URLSearchParams(location.search).get('g') ?? 'down'];
const V: Record<string, number> = {
  'APU SWITCH': 1, 'L:EMB120_APU_MASTER': 1, 'APU PCT RPM': 100, 'APU GENERATOR SWITCH:1': 1,
  'GENERAL ENG COMBUSTION:1': 1, 'GENERAL ENG COMBUSTION:2': 1, 'ELECTRICAL MASTER BATTERY:1': 1, 'E:SIMULATION TIME': 100,
  'GEAR HANDLE POSITION': gear[0], 'GEAR LEFT POSITION': gear[1], 'GEAR CENTER POSITION': gear[2], 'GEAR RIGHT POSITION': gear[3],
  'TRAILING EDGE FLAPS LEFT ANGLE': appr ? 25 : 0, 'TRAILING EDGE FLAPS RIGHT ANGLE': appr ? 25 : 0, 'PRESSURIZATION CABIN ALTITUDE': appr ? 900 : 6400, 'PRESSURIZATION CABIN ALTITUDE GOAL': appr ? 800 : 6400,
  'PRESSURIZATION CABIN ALTITUDE RATE': appr ? -300 : 0, 'PRESSURIZATION PRESSURE DIFFERENTIAL': appr ? 0.4 : 6.2, 'WISKEY COMPASS INDICATION DEGREES': appr ? 96 : 222, 'NAV RELATIVE BEARING TO STATION:1': 4,
  'HYDRAULIC PRESSURE:1': 2950, 'HYDRAULIC PRESSURE:2': 2900, 'HYDRAULIC RESERVOIR PERCENT:1': 85, 'HYDRAULIC RESERVOIR PERCENT:2': 80, 'ELECTRICAL GENALT BUS VOLTAGE:1': 28.4, 'ELECTRICAL GENALT BUS VOLTAGE:2': 28.3,
  'ELECTRICAL GENALT BUS AMPS:1': 140, 'ELECTRICAL GENALT BUS AMPS:2': 150, 'GENERAL ENG GENERATOR ACTIVE:1': 1, 'GENERAL ENG GENERATOR ACTIVE:2': 1, 'PITOT HEAT': 1, 'GENERAL ENG FUEL USED SINCE START:1': 410, 'GENERAL ENG FUEL USED SINCE START:2': 415,
  'ELECTRICAL MAIN BUS VOLTAGE': 28, 'ELECTRICAL MAIN BUS VOLTAGE:1': 28.4, 'ELECTRICAL MAIN BUS VOLTAGE:2': 28.4, 'ELECTRICAL MAIN BUS VOLTAGE:3': 28.4,
  'ELECTRICAL MAIN BUS VOLTAGE:4': 28.4, 'ELECTRICAL MAIN BUS VOLTAGE:5': 28.4, 'ELECTRICAL MAIN BUS VOLTAGE:6': 28.4, 'ELECTRICAL MAIN BUS VOLTAGE:7': 28.4,
  'ELECTRICAL MAIN BUS VOLTAGE:8': 24.5, 'ELECTRICAL MAIN BUS VOLTAGE:9': 24.5, 'ELECTRICAL MAIN BUS VOLTAGE:10': 28.4, 'ELECTRICAL MAIN BUS VOLTAGE:11': 28.4, 'ELECTRICAL MAIN BUS VOLTAGE:12': 28.4,
  'ELECTRICAL BATTERY VOLTAGE:1': 24.5, 'ELECTRICAL BATTERY LOAD:1': 12, 'ELECTRICAL TOTAL LOAD AMPS': 290, 'PLANE PITCH DEGREES': appr ? 1.5 : -2.5, 'PLANE BANK DEGREES': appr ? -6 : 0, 'TURN COORDINATOR BALL': 10,
  'PLANE HEADING DEGREES MAGNETIC': appr ? 96 : 222, 'PLANE HEADING DEGREES TRUE': appr ? 75 : 201, 'AUTOPILOT HEADING LOCK DIR': appr ? 100 : 230,
  'AUTOPILOT FLIGHT DIRECTOR ACTIVE': 1, 'AUTOPILOT FLIGHT DIRECTOR PITCH': appr ? -0.5 : 2.5, 'AUTOPILOT FLIGHT DIRECTOR BANK': appr ? -2 : 0,
  'AUTOPILOT MASTER': 1, 'AUTOPILOT YAW DAMPER': 1, 'AUTOPILOT APPROACH HOLD': appr ? 1 : 0, 'AUTOPILOT APPROACH CAPTURED': appr ? 1 : 0,
  'AUTOPILOT GLIDESLOPE HOLD': appr ? 1 : 0, 'AUTOPILOT GLIDESLOPE ACTIVE': appr ? 1 : 0, 'AUTOPILOT NAV1 LOCK': appr ? 0 : 1, 'GPS DRIVES NAV1': appr ? 0 : 1,
  'AUTOPILOT ALTITUDE LOCK': appr ? 0 : 1, 'AUTOPILOT ALTITUDE LOCK VAR': appr ? 3000 : 25000,
  'NAV HAS NAV:1': 1, 'NAV HAS LOCALIZER:1': appr ? 1 : 0, 'NAV LOCALIZER:1': 100, 'NAV OBS:1': appr ? 100 : 215, 'NAV CDI:1': 30, 'NAV TOFROM:1': 1,
  'NAV HAS GLIDE SLOPE:1': appr ? 1 : 0, 'NAV GSI:1': -25, 'NAV HAS DME:1': 1, 'NAV DME:1': appr ? 4.2 : 38.5, 'NAV RADIAL:1': appr ? 275 : 30,
  'NAV HAS NAV:2': 1, 'NAV RADIAL:2': 140, 'NAV OBS:2': 320, 'ADF SIGNAL:1': 1, 'ADF RADIAL:1': 12,
  'L:EMB120_BRG_1': 1, 'L:EMB120_ALT_PRE': appr ? 3000 : 25000, 'L:EMB120_CRSPRE_1': appr ? 3 : 1, 'L:EMB120_MFD_FMT': 1, 'L:EMB120_SW_RMN': 1, 'L:EMB120_DH_1': 200, 'L:EMB120_EHSI_FMT_2': 2, 'L:EMB120_EHSI_RNG_2': 2, 'L:EMB120_NAVSRC_2': appr ? 0 : 2,
  'L:EMB120_NAVSRC_1': appr ? 0 : 2, 'L:EMB120_MFD_RNG': 3,
  'RADIO HEIGHT': appr ? 640 : 25000, 'INCIDENCE ALPHA': appr ? 6.2 : 2, 'MARKER BEACON STATE': appr ? 1 : 0,
  'GROUND VELOCITY': appr ? 118 : 285, 'AIRSPEED TRUE': appr ? 124 : 292, 'AIRSPEED INDICATED': appr ? 122 : 205, 'VERTICAL SPEED': appr ? -680 : 0,
  'INDICATED ALTITUDE:1': appr ? 1460 : 25010, 'INDICATED ALTITUDE:2': appr ? 1460 : 25010, 'KOHLSMAN SETTING MB:1': 1013, 'KOHLSMAN SETTING HG:1': 29.92,
  'KOHLSMAN SETTING MB:2': 1013, 'KOHLSMAN SETTING HG:2': 29.92, 'AMBIENT WIND DIRECTION': 250, 'AMBIENT WIND VELOCITY': 18,
  'GPS IS ACTIVE FLIGHT PLAN': 1, 'PLANE LATITUDE': -23.43, 'PLANE LONGITUDE': -46.47, 'GPS WP NEXT LAT': -23.62, 'GPS WP NEXT LON': -46.62,
  'GPS WP PREV LAT': -23.2, 'GPS WP PREV LON': -46.3, 'GPS WP DISTANCE': 14.2, 'GPS WP DESIRED TRACK': 214, 'GPS WP CROSS TRK': 0.4,
  'TURB ENG MAX TORQUE PERCENT:1': appr ? 38 : 72, 'TURB ENG MAX TORQUE PERCENT:2': appr ? 37 : 72, 'TURB ENG ITT:1': appr ? 560 : 742, 'TURB ENG ITT:2': appr ? 552 : 748,
  'PROP RPM:1': appr ? 1300 : 1105, 'PROP RPM:2': appr ? 1298 : 1105, 'TURB ENG N1:1': appr ? 82 : 93.5, 'TURB ENG N1:2': appr ? 81.6 : 93.2,
  'TURB ENG FUEL FLOW PPH:1': appr ? 420 : 640, 'TURB ENG FUEL FLOW PPH:2': appr ? 415 : 645, 'GENERAL ENG OIL PRESSURE:1': 60, 'GENERAL ENG OIL PRESSURE:2': 61,
  'GENERAL ENG OIL TEMPERATURE:1': 72, 'GENERAL ENG OIL TEMPERATURE:2': 74, 'FUEL TOTAL QUANTITY WEIGHT': 3420, 'AUTOPILOT MAX BANK ID': 0, 'FUEL LEFT QUANTITY': 255, 'FUEL RIGHT QUANTITY': 255, 'FUEL WEIGHT PER GALLON': 6.7,
  'COM ACTIVE FREQUENCY:1': 118.2, 'COM STANDBY FREQUENCY:1': 121.7, 'COM ACTIVE FREQUENCY:2': 131.4, 'COM STANDBY FREQUENCY:2': 121.95,
  'NAV ACTIVE FREQUENCY:1': 111.3, 'NAV STANDBY FREQUENCY:1': 112.9, 'NAV ACTIVE FREQUENCY:2': 111.8, 'NAV STANDBY FREQUENCY:2': 112.9,
  'ADF ACTIVE FREQUENCY:1': 266, 'ADF STANDBY FREQUENCY:1': 350, 'TRANSPONDER CODE:1': 5211,
  'INDICATED ALTITUDE': appr ? 1460 : 25010, 'PRESSURE ALTITUDE': appr ? 1460 : 25000, 'TOTAL WEIGHT': 24650, 'AMBIENT TEMPERATURE': appr ? 22 : -34, 'E:ZULU TIME': 52335, MAGVAR: -21.5, 'GPS GROUND MAGNETIC TRACK': 139,
};
const fixed = new Set<string>();   // the systems logic does not write over them
// ?o=NAME:value;... overrides any variable, e.g. ?o=L:EMB120_LAMPTEST_T=1
for (const kv of (new URLSearchParams(location.search).get('o') ?? '').split(';').filter(Boolean)) { const i = kv.lastIndexOf('='); V[kv.slice(0, i)] = Number(kv.slice(i + 1)); fixed.add(kv.slice(0, i)); }
const S: Record<string, string> = { 'NAV IDENT:1': appr ? 'IGRU' : 'SCB', 'GPS WP NEXT ID': appr ? 'GRU' : 'BUREV', 'GPS WP PREV ID': 'TOKAL' };
// ?t=1: five aircraft around, one of them coming at us; the clock runs eight times faster
const t0 = Date.now(), sky = new URLSearchParams(location.search).get('t') ? () => { const t = ((Date.now() - t0) * 8) / 1000, la = V['PLANE LATITUDE'], lo = V['PLANE LONGITUDE'], h = V['PLANE ALTITUDE'] ?? 0;
  return [[1.3, 3.1, 300, -0.02, -0.075, 0], [-3, 1.2, 900, 0, 0, 0], [2.6, -1.4, -1700, 0, 0, 0], [-1.6, 3.6, 2300, 0, 0, -13], [3.3, 2.4, -1100, 0, 0, 0]].map(([x, y, z, vx, vy, vz], i) => ({ uId: i + 1, lat: la + (y + vy * t) / 60, lon: lo + (x + vx * t) / 60 / Math.cos((la * Math.PI) / 180), alt: (h + z + vz * t) / 3.28084 })); } : null;
const sim: Sim = {
  get: (n) => sky && n === 'E:SIMULATION TIME' ? ((Date.now() - t0) * 8) / 1000 : V[n.replace(/^A:/, '')] ?? 0,
  getString: (n) => S[n] ?? '',
  setA: (n, _u, v) => { if (!fixed.has(n)) V[n] = /TRACK|BEARING|COURSE|HEADING/.test(n) && !/CROSS/.test(n) ? v * 180 / Math.PI : /DISTANCE|CROSS/.test(n) ? v / 1852 : v; },   // the units it is read in
  setS: (n, v) => { S[n] = v; },
  setL: (n, v) => { if (!fixed.has(`L:${n}`)) V[`L:${n}`] = v; },
  key: (n, v) => console.log('key', n, v ?? ''),
  now: () => (sky ? Date.now() * 8 : Date.now()),
  traffic: () => Promise.resolve(sky ? sky() : null),
};
const db: NavDb = {
  client: fakeClient, bus: new EventBus(),
  planned: () => Promise.resolve({ orig: 'SBGR', dest: 'SBGL', altn: 'SBKP', cruiseFt: 17000, flight: 'BRB120', depRwy: '10L', sid: 'UKBE1A', sidTrans: 'BUREV', star: 'ILMA2B', starTrans: '', arrRwy: '10', appr: 'ILS 10', apprTrans: 'EDPOT', legs: [{ ident: 'NAXOP', lat: 0, lon: 0, via: 'UZ21' }] }),
};
const units: [string, number, number, number][] = [
  ['EADI', 1, 512, 400], ['EHSI', 1, 512, 400], ['EADI', 2, 512, 400], ['EHSI', 2, 512, 400], ['MFD', 0, 512, 400], ['ENG', 0, 416, 1024], ['FUEL', 0, 424, 424], ['RAD', 0, 512, 336], ['AUX', 0, 1024, 1024], ['OVH', 0, 1024, 1200], ['FMC', 0, 512, 372],
  ['ASI', 1, 256, 256], ['ALT', 1, 256, 256], ['VSI', 1, 356, 356], ['ASI', 2, 256, 256], ['ALT', 2, 256, 256], ['VSI', 2, 356, 356],
  ['AP', 0, 512, 192], ['DCP', 1, 480, 192], ['DCP', 2, 480, 192], ['WXP', 0, 768, 160],
];
const root = document.getElementById('root') as HTMLElement;
for (const [name, side, w, h] of units) {
  const box = document.createElement('div'); box.className = 'u';
  const c = document.createElement('canvas'); c.width = w; c.height = h; box.appendChild(c);
  const l = document.createElement('div'); l.textContent = `${name}${side || ''}`; box.appendChild(l);
  root.appendChild(box);
  const u = createUnit(name, side, sim, db);
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  // keys to press on the FMC for pictures and checks: ?k=FPL,LSK_L4,'SBGR,ENTER,SNAP ('... types it, SNAP keeps a copy of the page as it is)
  if (name === 'FMC') void (async () => {
    let n = 0; for (const k of (new URLSearchParams(location.search).get('k') ?? '').split(',').filter(Boolean)) {
      if (k === 'SNAP') { const b = document.createElement('div'), d = document.createElement('canvas'), t = document.createElement('div'); b.className = 'u'; d.width = w; d.height = h; d.getContext('2d')?.drawImage(c, 0, 0); t.textContent = `FMC_${String(++n).padStart(2, '0')}`; b.append(d, t); root.appendChild(b); continue; }
      for (const x of k[0] === "'" ? [...k.slice(1)].map((q) => ({ '/': 'HASH', '.': 'STAR', '-': 'SIGN', ' ': 'SP' } as Record<string, string>)[q] ?? q) : [k]) u.key?.(x);
      for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 0)); u.draw(ctx, w, h); }
    }
  })();
  if (name === 'MFD') for (const k of (new URLSearchParams(location.search).get('m') ?? '').split(',').filter(Boolean)) u.key?.(k);   // ?m=PGE,LS1,DN
  c.addEventListener('mousedown', (e) => { u.click?.(e.offsetX, e.offsetY); });
  const once = new URLSearchParams(location.search).get('once');   // ?once=EADI,EHSI: only these, drawn three times, for quick pictures
  if (once !== null) { if (once && !once.split(',').includes(name)) { box.remove(); continue; } setCrt(/^E(ADI|HSI)/.test(name)); for (let i = 0; i < 3; i++) u.draw(ctx, w, h); setCrt(false); continue; }
  const tick = (): void => { setCrt(/^E(ADI|HSI)/.test(name)); u.draw(ctx, w, h); setCrt(false); requestAnimationFrame(tick); };
  tick();
}
document.title = 'ready';
