import { EMERGENCY, NORMAL } from '../units/checklists';
import { Sim } from '../sim';
import { App, DEFAULTS, LANGS } from './app';
import { AirportInfo, ChartPage, Services } from './services';
import { Ofp } from './ofp';
import * as calc from './calc';
import { parseMetar } from './metar';
import { DIALS, SERVICE, TURNAROUND } from './data';
import { ALL, BUSES, TABLES } from './screens/tables';
import { SYSTEMS, TABS } from './screens/sys';
import { NAV, PH } from './shell';
import { CHAPTERS, MEASURES, NOTES, SIDES, TROUBLES } from './trouble';
import { KINDS } from './screens/emerg';
import { withFailures } from '../failures';
import { WORDS } from './words';
import { shell } from './shell';
import { View } from './vdom';

/** Browser preview of the tablet with a made-up sim: `window.efb` is the app, `window.V` the variables. Not shipped. */
const V: Record<string, number> = {
  'SIM ON GROUND': 1, 'E:ZULU TIME': 45720, 'E:SIMULATION TIME': 100, 'E:TIME OF DAY': 1, 'PLANE LATITUDE': -21.1364, 'PLANE LONGITUDE': -47.7767, 'PLANE HEADING DEGREES TRUE': 160, 'PLANE HEADING DEGREES MAGNETIC': 181, 'BRAKE PARKING POSITION': 1, 'AMBIENT TEMPERATURE': 21,
  'SEA LEVEL PRESSURE': 1021, 'INDICATED ALTITUDE': 1806, 'FUEL WEIGHT PER GALLON': 6.7, 'FUELSYSTEM TANK QUANTITY:1': 90, 'FUELSYSTEM TANK QUANTITY:2': 90, 'PAYLOAD STATION WEIGHT:1': 190, 'PAYLOAD STATION WEIGHT:2': 190, 'PAYLOAD STATION WEIGHT:3': 150, 'TOTAL WEIGHT': 17500, 'CG PERCENT': 24.5,
  'L:EMB120_DOOR_PWR': 1, 'EXTERNAL POWER AVAILABLE:1': 1, 'PUSHBACK STATE': 3, 'ELECTRICAL BATTERY VOLTAGE:1': 24.4, 'TOTAL AIR TEMPERATURE': 21, 'L:EMB120_ELEC_V_8': 24.4, 'L:EMB120_SW_LETMR': 1, 'L:EMB120_SW_PRTMR': 1, 'GEAR HANDLE POSITION': 1, 'GEAR LEFT POSITION': 100, 'GEAR CENTER POSITION': 100, 'GEAR RIGHT POSITION': 100,
};
const FLY: Record<string, number> = {
  'GEAR HANDLE POSITION': 0, 'GEAR LEFT POSITION': 0, 'GEAR CENTER POSITION': 0, 'GEAR RIGHT POSITION': 0,
  'SIM ON GROUND': 0, 'PLANE LATITUDE': -22.2, 'PLANE LONGITUDE': -47.1, 'INDICATED ALTITUDE': 16000, 'GROUND VELOCITY': 268, 'AIRSPEED INDICATED': 210, 'AMBIENT TEMPERATURE': -14, 'TOTAL AIR TEMPERATURE': -6, 'BRAKE PARKING POSITION': 0, 'GENERAL ENG COMBUSTION:1': 1, 'GENERAL ENG COMBUSTION:2': 1,
  'TURB ENG MAX TORQUE PERCENT:1': 82, 'TURB ENG MAX TORQUE PERCENT:2': 81, 'TURB ENG ITT:1': 742, 'TURB ENG ITT:2': 748, 'TURB ENG N1:1': 93.5, 'TURB ENG N1:2': 93.2, 'PROP RPM:1': 1105, 'PROP RPM:2': 1105, 'GENERAL ENG OIL PRESSURE:1': 60, 'GENERAL ENG OIL PRESSURE:2': 61, 'GENERAL ENG OIL TEMPERATURE:1': 72, 'GENERAL ENG OIL TEMPERATURE:2': 74,
  'L:EMB120_HYD_GRN_PSI': 2950, 'L:EMB120_HYD_BLU_PSI': 2980, 'GENERAL ENG MASTER ALTERNATOR:1': 1, 'GENERAL ENG MASTER ALTERNATOR:2': 1, 'L:EMB120_GEN1_LINE': 1, 'L:EMB120_GEN2_LINE': 1, 'L:EMB120_SW_AUXG1': 1, 'L:EMB120_SW_AUXG2': 1, 'L:EMB120_SW_TIE1': 1, 'L:EMB120_SW_TIE2': 1, 'ELECTRICAL MASTER BATTERY:1': 1,
  'TURB ENG FUEL FLOW PPH:1': 640, 'TURB ENG FUEL FLOW PPH:2': 645, 'FUELSYSTEM TANK QUANTITY:1': 142, 'FUELSYSTEM TANK QUANTITY:2': 140, 'PRESSURIZATION CABIN ALTITUDE': 1100, 'APU PCT RPM': 0, 'E:SIMULATION TIME': 2000,
  'GENERAL ENG GENERATOR ACTIVE:1': 1, 'GENERAL ENG GENERATOR ACTIVE:2': 1, 'ELECTRICAL GENALT BUS VOLTAGE:1': 28.5, 'ELECTRICAL GENALT BUS VOLTAGE:2': 28.5, 'ELECTRICAL GENALT BUS AMPS:1': 142, 'ELECTRICAL GENALT BUS AMPS:2': 155, 'L:EMB120_BATT_TEMP': 24, 'L:EMB120_ELEC_READY': 1,
  'L:EMB120_SW_INV1': 1, 'L:EMB120_SW_INV2': 1, 'L:EMB120_SW_EEC1': 1, 'L:EMB120_SW_EEC2': 1, 'L:EMB120_FUEL_READY': 1, 'L:EMB120_FUEL_PSI_1': 14, 'L:EMB120_FUEL_PSI_2': 14, 'L:EMB120_SW_PMP_LF': 1, 'L:EMB120_SW_PMP_LR': 1, 'L:EMB120_SW_PMP_RF': 1, 'L:EMB120_SW_PMP_RR': 1,
  'L:EMB120_HYD_READY': 1, 'L:EMB120_HYD_RES_PSI': 30, 'L:EMB120_HYD_GRN_MAIN': 1, 'L:EMB120_HYD_BLU_MAIN': 1, 'L:EMB120_SW_HYD1': 1, 'L:EMB120_SW_HYD2': 1, 'HYDRAULIC RESERVOIR PERCENT:1': 92, 'HYDRAULIC RESERVOIR PERCENT:2': 90, 'L:EMB120_SW_RUD1': 1, 'L:EMB120_SW_RUD2': 1,
  'L:EMB120_SW_BLD1': 2, 'L:EMB120_SW_BLD2': 2, 'L:EMB120_SW_PACK1': 2, 'L:EMB120_SW_PACK2': 2, 'L:EMB120_CAB_ALT': 1100, 'PRESSURIZATION PRESSURE DIFFERENTIAL': 6.1, 'PRESSURIZATION CABIN ALTITUDE RATE': 0,
  'L:EMB120_SW_LETMR': 2, 'L:EMB120_BOOT_STAGE': 2, 'L:EMB120_SW_PRTMR': 2, 'L:EMB120_PROP_ICE_STEP': 1, 'L:EMB120_SW_INL1': 1, 'L:EMB120_SW_INL2': 1, 'L:EMB120_SW_PIT1': 1, 'L:EMB120_SW_PIT2': 1, 'L:EMB120_SW_PITX': 1, 'L:EMB120_SW_SLIP': 1, 'L:EMB120_SW_AOA1': 1, 'L:EMB120_SW_TAT': 1, 'STRUCTURAL ICE PCT': 3,
  'L:EMB120_SW_ASK_O': 1, 'L:EMB120_SW_ASK_I': 1, 'ELEVATOR TRIM PCT': 6, 'AUTOPILOT MASTER': 1, 'AUTOPILOT YAW DAMPER': 1,
};
for (let i = 1; i <= 12; i++) FLY[`L:EMB120_ELEC_V_${i}`] = i === 8 ? 27.9 : 28.4;
const q = new URLSearchParams(location.search); if (q.get('fly')) Object.assign(V, FLY);
let skew = 0; const sent: string[] = [];
const sim: Sim = { get: (n) => V[n] ?? 0, getString: () => 'PT-SLE', setL: (n, v) => { V['L:' + n] = v; sent.push(`L:${n}=${v}`); }, setA: (n, _u, v) => { V[n] = v; if (n.startsWith('INTERACTIVE POINT GOAL')) V[n.replace('GOAL', 'OPEN')] = v; }, key: (n, v) => { sent.push(`${n} ${v ?? ''}`); }, now: () => Date.now() + skew };
const rw = (id: string, m: number, crs: number, elev: number) => ({ id, m, thr: 0, crs, elev, paved: true });
const APT: Record<string, AirportInfo> = {
  SBRP: { id: 'SBRP', name: 'Ribeirão Preto', elev: 1806, lat: -21.1364, lon: -47.7767, runways: [rw('18', 2100, 160, 1806), rw('36', 2100, 340, 1790)] }, SBKP: { id: 'SBKP', name: 'Campinas', elev: 2170, lat: -23.0069, lon: -47.1344, runways: [rw('15', 3240, 128, 2170), rw('33', 3240, 308, 2100)] },
  SBGR: { id: 'SBGR', name: 'Guarulhos', elev: 2461, lat: -23.4356, lon: -46.4731, runways: [rw('10L', 3700, 74, 2461), rw('28R', 3700, 254, 2461), rw('10R', 3000, 74, 2461), rw('28L', 3000, 254, 2461)] },
};
const fx = (ident: string, lat: number, lon: number, alt: number, nm: number, fuel: number, via = 'DCT', sidStar = false) => ({ ident, type: ident === 'TOC' || ident === 'TOD' ? 'ltlg' : 'wpt', via, lat, lon, sidStar, alt, nm, sec: nm * 14, fuel, windDir: 285, windKt: 22 });
const OFP: Ofp = {
  orig: 'SBRP', origName: 'Leite Lopes', origRwy: '18', dest: 'SBGR', destName: 'Guarulhos', destRwy: '10R', altn: 'SBKP', route: 'DCT', cruise: 16000, nm: 156, ete: 2520, flight: 'PTN5120', made: 0, block: 2650, trip: 890, taxi: 100, reserve: 700, altnFuel: 420, zfw: 22100, tow: 24650, ldw: 23760, pax: 25, paxLb: 190, bagLb: 700,
  metars: {}, sid: 'EDMU1A', sidTrans: '', star: 'BGE2A', starTrans: '', fixes: [fx('EDMUR', -21.45, -47.6, 8200, 22, 2300, 'EDMU1A', true), fx('TOC', -21.8, -47.35, 16000, 26, 2150), fx('PIRAS', -22.0, -47.2, 16000, 14, 2080, 'W6'), fx('ISOPA', -22.45, -46.95, 16000, 31, 1920, 'W6'), fx('TOD', -22.75, -46.8, 16000, 22, 1810), fx('BGE', -23.0, -46.6, 9500, 21, 1760, 'BGE2A', true), fx('SBGR', -23.4356, -46.4731, 2461, 20, 1700)],
  pages: [{ text: Array.from({ length: 60 }, (_, i) => `LINHA ${i + 1}   PLANO DE VOO DE EXEMPLO DA PREVIA`).join('\n'), images: [] }],
};
const paint = (night: boolean): string => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="600" height="800"><rect width="600" height="800" fill="${night ? '#10171d' : '#fff'}"/><g stroke="${night ? '#889' : '#333'}" fill="none" stroke-width="2"><rect x="20" y="20" width="560" height="760"/><path d="M20 90H580M20 640H580M300 120V620M280 160H320M280 580H320"/></g><text x="40" y="66" font-size="26" fill="${night ? '#dde' : '#111'}" font-family="Arial">DESENHO NO LUGAR DA CARTA</text></svg>`)}`;
const page: ChartPage = { day: paint(false), night: paint(true), w: 600, h: 800, hasPlace: true, place: () => ({ x: 330, y: 420, deg: 160 }) };
let route: Parameters<Services['onRoute']>[0] | null = null, result: Parameters<Services['onRouteResult']>[0] | null = null;
const CH: ['apt' | 'dep' | 'arr' | 'app', string][] = [['apt', 'Ground chart'], ['apt', 'Parking chart'], ['dep', 'SID 18'], ['dep', 'SID 36'], ['arr', 'STAR 10'], ['arr', 'STAR 28']];
for (let i = 1; i < 10; i++) CH.push(['app', `ILS ${i} RWY 10R`]);
const store: Record<string, string> = { EMB120_EFB_SET: JSON.stringify({ user: 'demo', theme: q.get('night') ? 'night' : 'day', autoNight: false, lang: q.get('lang') ?? 'pt', unit: q.get('unit') ?? 'kg' }) };
const sv: Services = {
  load: (k) => store[k] ?? null, save: (k, v) => { store[k] = v; }, ofp: () => Promise.resolve(OFP), airport: (id) => Promise.resolve(APT[id] ?? null), nearest: () => Promise.resolve('SBRP'),
  metar: (id) => Promise.resolve(id === 'SBRP' ? { raw: 'SBRP 281200Z 14004KT CAVOK 21/08 Q1021', dir: 140, kt: 4, gust: 0, temp: 21, qnh: 1021 } : { raw: `${id} 281200Z 10006KT 9999 SCT030 17/12 Q1020`, dir: 100, kt: 6, gust: 0, temp: 17, qnh: 1020 }),
  charts: (id) => Promise.resolve(CH.map(([g, name], i) => ({ guid: id + i, group: g, name }))),
  pages: () => Promise.resolve([page, page]), picture: (u, put) => put(u), planned: () => Promise.resolve(null),
  sendRoute: (r) => { sent.push(JSON.stringify(r)); window.setTimeout(() => result?.({ id: r.id, ok: false, missing: ['STAR BGE2A'] }), 50); }, askRoute: () => { /* no FMC */ }, onRoute: (f) => { route = f; }, onRouteResult: (f) => { result = f; }, sendSpeeds: (v) => { sent.push(JSON.stringify(v)); },
  map: { attach: (el) => { el.textContent = 'Mapa do simulador'; }, size: () => { /**/ }, range: () => { /**/ }, route: () => { /**/ }, awake: () => { /**/ }, update: () => { /**/ } },
};
const app = new App(withFailures(sim), sv), view = new View(document.getElementById('root') as HTMLElement, () => show()), show = (): void => view.show(shell(app));
/** Words kept in lists, Portuguese and English, for the test that none lacks a translation. The others are read from the source. */
const LISTED: [string, string][] = [];
const list = (pt = '', en = ''): void => { if (en) LISTED.push([pt, en]); };
NAV.forEach((q) => list(q[1], q[2])); Object.values(PH).forEach((q) => list(...q)); ALL.forEach((q) => list(q[1], q[2])); BUSES.forEach((q) => { list(q[0], q[1]); list(q[3], q[4]); });
TABS.forEach((q) => { list(q.pt, q.en); q.watch.forEach((w) => list(w[1], w[2])); }); TURNAROUND.forEach((q) => list(q.pt, q.en)); [...DIALS, ...SERVICE].forEach((q) => { list(q.pt, q.en); list(q.notePt, q.noteEn); });
CHAPTERS.forEach((q) => list(q[1], q[2])); Object.values(SIDES).forEach((x) => x.forEach((q) => list(q[1], q[2]))); Object.values(NOTES).forEach((q) => list(q[0], q[1])); TROUBLES.forEach((q) => list(...q.name)); Object.values(KINDS).forEach((q) => list(q[0], q[1]));
Object.assign(window, { TROUBLES, MEASURES, SIDES, LISTED, WORDS, LANGS, DEFAULTS, efb: app, calc, V, sent, show, NORMAL, EMERGENCY, TABLE_IDS: TABLES, SYSTEMS, services: sv, parseMetar, route: (r: never) => route?.(r), /** Lets s seconds of sim pass. */ pass: (s: number) => { for (let i = 0; i < s * 4; i++) { V['E:SIMULATION TIME'] += 0.25; skew += 250; app.poll(); } show(); } });
app.poll(); show();
