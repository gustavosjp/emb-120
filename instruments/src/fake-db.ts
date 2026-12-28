import {
  AirportFacility, FacilityClient, FixTypeFlags, FlightPlan, FlightPlanLeg, ICAO, IcaoValue, IntersectionFacility, LegTurnDirection, LegType, RunwayUtils,
} from '@microsoft/msfs-sdk';

/**
 * A small made-up navigation data base for the browser preview and the tests: the airports are where they are, the fixes, airways and procedures between them are invented. Not shipped, not for navigation.
 */
declare const ApproachType: Record<string, number>;
const FT = 0.3048, NM = 1852;
type P = [number, number];
const FIX: Record<string, P> = { UKBEV: [-23.18, -46.12], BUREV: [-23.02, -45.72], TOKAL: [-23.3, -45.2], NAXOP: [-23.05, -44.4], ILMAR: [-22.98, -43.98], EDPOT: [-22.72, -43.72], GL401: [-22.88163, -43.5819], GL402: [-22.85952, -43.47791], GL403: [-22.83365, -43.35634], GL501: [-22.95, -43.05], ISOPO: [-23.1, -45.95], ANGRA: [-23.0, -44.8], PARAT: [-23.25, -44.7], VUREP: [-22.6, -44.9] };
const VOR: Record<string, [number, number, number]> = { BGC: [-23.4, -46.383, 116.0], CXI: [-22.7, -42.85, 113.0], SCB: [-23.49, -47.43, 113.9], PAI: [-22.45, -44.35, 114.4] };
const AIRWAYS: Record<string, string[]> = { UZ21: ['BUREV', 'TOKAL', 'PARAT', 'NAXOP'], W45: ['UKBEV', 'BUREV', 'ANGRA', 'NAXOP', 'ILMAR'], UM782: ['ISOPO', 'BUREV', 'VUREP', 'PAI'] };
const RWY: Record<string, { at: P; elev: number; mv: number; name: string; r: [string, number, number, P][] }> = {
  SBGR: { at: [-23.4356, -46.4731], elev: 2461, mv: -21.5, name: 'GUARULHOS', r: [['10L-28R', 74.6, 3700, [-23.4307, -46.4722]], ['10R-28L', 74.6, 3000, [-23.4345, -46.4672]]] },
  SBGL: { at: [-22.81, -43.2506], elev: 28, mv: -23, name: 'GALEAO', r: [['10-28', 77, 4000, [-22.8101, -43.2457]], ['15-33', 126, 3180, [-22.8042, -43.2495]]] },
  SBRJ: { at: [-22.9105, -43.1631], elev: 11, mv: -23, name: 'SANTOS DUMONT', r: [['02L-20R', -4, 1260, [-22.9107, -43.1635]], ['02R-20L', -4, 1323, [-22.9102, -43.1625]]] },
  SBKP: { at: [-23.0074, -47.1345], elev: 2170, mv: -21, name: 'VIRACOPOS', r: [['15-33', 125, 3240, [-23.0074, -47.1345]]] },
};
const icao = (id: string): IcaoValue => (FIX[id] ? ICAO.value('W', 'SB', '', id) : VOR[id] ? ICAO.value('V', 'SB', '', id) : RWY[id] ? ICAO.value('A', '', '', id) : /^RW/.test(id) ? ICAO.value('R', '', id.split('@')[1], id.split('@')[0]) : ICAO.emptyValue());
interface O { alt?: [number, number, number?]; spd?: number; crs?: number; o?: string; th?: number; rho?: number; d?: number; min?: boolean; t?: 'L' | 'R'; over?: boolean; f?: number; c?: string }
const leg = (type: LegType, id = '', q: O = {}): FlightPlanLeg => FlightPlan.createLeg({
  type, fixIcaoStruct: icao(id), originIcaoStruct: icao(q.o ?? ''), arcCenterFixIcaoStruct: icao(q.c ?? ''), course: q.crs ?? 0, theta: q.th ?? 0, rho: (q.rho ?? 0) * NM, distance: q.min ? q.d ?? 0 : (q.d ?? 0) * NM, distanceMinutes: !!q.min, flyOver: !!q.over, fixTypeFlags: q.f ?? 0,
  turnDirection: q.t === 'L' ? LegTurnDirection.Left : q.t === 'R' ? LegTurnDirection.Right : LegTurnDirection.None, altDesc: q.alt?.[0] ?? 0, altitude1: (q.alt?.[1] ?? 0) * FT, altitude2: (q.alt?.[2] ?? 0) * FT, speedRestriction: q.spd ?? 0, speedRestrictionDesc: q.spd ? 3 : 0,
});
const AT = 1, ABOVE = 2, BELOW = 3, BETWEEN = 4, T = LegType;

function procedures(id: string): object {
  if (id === 'SBGR') return { arrivals: [], approaches: [], departures: [
    { name: 'UKBE1A', rnpAr: false, commonLegs: [leg(T.TF, 'UKBEV', { alt: [ABOVE, 8000] })],
      runwayTransitions: [1, 2].map((d) => ({ runwayNumber: 10, runwayDesignation: d, legs: [leg(T.CA, '', { crs: 96, alt: [ABOVE, 3500], spd: 200 }), leg(T.DF, 'BGC', { alt: [ABOVE, 5000], over: true }), leg(T.IF, 'BGC')] })),
      enRouteTransitions: [{ name: 'BUREV', legs: [leg(T.IF, 'UKBEV'), leg(T.TF, 'BUREV', { alt: [ABOVE, 12000] })] }, { name: 'ISOPO', legs: [leg(T.IF, 'UKBEV'), leg(T.TF, 'ISOPO')] }] },
    { name: 'RADAR1', rnpAr: false, commonLegs: [], enRouteTransitions: [], runwayTransitions: [1, 2].map((d) => ({ runwayNumber: 10, runwayDesignation: d, legs: [leg(T.VA, '', { crs: 96, alt: [ABOVE, 4000] }), leg(T.VM, '', { crs: 130 })] })) },
    { name: 'KOGB2B', rnpAr: false, commonLegs: [leg(T.TF, 'SCB')], enRouteTransitions: [], runwayTransitions: [1, 2].map((d) => ({ runwayNumber: 28, runwayDesignation: d, legs: [leg(T.CA, '', { crs: 276, alt: [ABOVE, 3200] }), leg(T.DF, 'SCB', { t: 'L' })] })) },
  ] };
  if (id !== 'SBGL') return { departures: [], arrivals: [], approaches: [] };
  const missed = [leg(T.CA, '', { crs: 100, alt: [ABOVE, 900] }), leg(T.DF, 'GL501', { t: 'R', alt: [ABOVE, 4000] }), leg(T.HM, 'GL501', { crs: 280, t: 'R', d: 1, min: true, alt: [AT, 4000] })];
  const fin = [leg(T.CF, 'GL402', { crs: 100, d: 6.9, alt: [ABOVE, 3000], f: FixTypeFlags.IF, o: 'CXI' }), leg(T.CF, 'GL403', { crs: 100, d: 7.8, alt: [AT, 1900], f: FixTypeFlags.FAF, o: 'CXI' }), leg(T.CF, 'RW10@SBGL', { crs: 100, d: 5.2, over: true, f: FixTypeFlags.MAP, alt: [AT, 78] })];
  const trs = [{ name: 'EDPOT', legs: [leg(T.IF, 'EDPOT', { alt: [ABOVE, 6000], spd: 200, f: FixTypeFlags.IAF }), leg(T.TF, 'GL401', { alt: [ABOVE, 4000] }), leg(T.TF, 'GL402', { alt: [ABOVE, 3000] })] }, { name: 'ILMAR', legs: [leg(T.IF, 'ILMAR', { f: FixTypeFlags.IAF }), leg(T.TF, 'GL401', { alt: [ABOVE, 4000] }), leg(T.TF, 'GL402', { alt: [ABOVE, 3000] })] }];
  const ap = (approachType: number, approachSuffix: string, runwayNumber: number, transitions: object[], finalLegs: FlightPlanLeg[], missedLegs: FlightPlanLeg[]): object => ({ name: '', runway: String(runwayNumber), icaos: [], transitions, finalLegs, missedLegs, approachType, approachSuffix, runwayDesignator: 0, runwayNumber, rnavTypeFlags: 1, rnpAr: false, missedApproachRnpAr: false });
  return { departures: [], arrivals: [
    { name: 'ILMA2B', rnpAr: false, runwayTransitions: [{ runwayNumber: 10, runwayDesignation: 0, legs: [leg(T.IF, 'ILMAR'), leg(T.TF, 'EDPOT', { alt: [BETWEEN, 9000, 7000], spd: 220 })] }], commonLegs: [leg(T.IF, 'NAXOP', { alt: [ABOVE, 13000] }), leg(T.TF, 'ILMAR', { alt: [BELOW, 12000], spd: 250 })], enRouteTransitions: [{ name: 'PARAT', legs: [leg(T.IF, 'PARAT'), leg(T.TF, 'NAXOP')] }] },
    { name: 'VUNO1C', rnpAr: false, runwayTransitions: [], commonLegs: [leg(T.IF, 'PAI'), leg(T.TF, 'EDPOT', { alt: [ABOVE, 7000] }), leg(T.FM, 'EDPOT', { crs: 120 })], enRouteTransitions: [] },
  ], approaches: [
    ap(ApproachType.APPROACH_TYPE_ILS, '', 10, trs, fin, missed), ap(ApproachType.APPROACH_TYPE_RNAV, 'Y', 10, trs, fin, missed),
    ap(ApproachType.APPROACH_TYPE_VOR, '', 28, [{ name: 'CXI', legs: [leg(T.IF, 'CXI', { f: FixTypeFlags.IAF }), leg(T.PI, 'CXI', { crs: 53, d: 10, t: 'L', alt: [ABOVE, 3000] })] }], [leg(T.CF, 'CXI', { crs: 278, alt: [ABOVE, 2500], f: FixTypeFlags.FAF, d: 6, o: 'CXI' }), leg(T.CF, 'RW28@SBGL', { crs: 278, over: true, f: FixTypeFlags.MAP, alt: [AT, 78], o: 'CXI', d: 20 })], [leg(T.HM, 'CXI', { crs: 278, t: 'L', d: 1, min: true })]),
  ] };
}

const FAC = new Map<string, any>(), key = (i: IcaoValue): string => `${i.type}${i.airport}${i.ident}`;
function build(): void {
  if (FAC.size) return;
  const base = (id: string, lat: number, lon: number): object => ({ icaoStruct: icao(id), icao: ICAO.valueToStringV1(icao(id)), name: id, region: 'SB', city: '', lat, lon });
  const routes = (id: string): object[] => Object.entries(AIRWAYS).filter(([, w]) => w.includes(id)).map(([name, w]) => ({ name, type: 1, prevIcaoStruct: icao(w[w.indexOf(id) - 1] ?? ''), nextIcaoStruct: icao(w[w.indexOf(id) + 1] ?? '') }));
  for (const [id, [lat, lon]] of Object.entries(FIX)) FAC.set(key(icao(id)), { ...base(id, lat, lon), __Type: 'JS_FacilityIntersection', routes: routes(id) });
  for (const [id, [lat, lon, freqMHz]] of Object.entries(VOR)) FAC.set(key(icao(id)), { ...base(id, lat, lon), __Type: 'JS_FacilityVOR', routes: routes(id), freqMHz, magneticVariation: 21.5, magvar: 21.5 });
  for (const [id, a] of Object.entries(RWY)) {
    const none = { freqMHz: 0 }, runways = a.r.map(([n, dir, length, [latitude, longitude]]) => { const [p, s] = n.split('-'), des = (x: string): number => ['', 'L', 'R', 'C'].indexOf(x.replace(/\d/g, '')); return { designation: `${parseInt(p, 10)}-${parseInt(s, 10)}`, designatorCharPrimary: des(p), designatorCharSecondary: des(s), direction: dir, length, width: 45, latitude, longitude, elevation: a.elev * FT, primaryElevation: a.elev * FT, secondaryElevation: a.elev * FT, primaryThresholdLength: 0, secondaryThresholdLength: 0, primaryILSFrequency: id === 'SBGL' && p === '10' ? { freqMHz: 109.3 } : none, secondaryILSFrequency: none, surface: 0, lighting: 2 }; });
    const f = { ...base(id, a.at[0], a.at[1]), name: a.name, __Type: 'JS_FacilityAirport', altitude: a.elev * FT, magvar: a.mv, frequencies: [], holdingPatterns: [], runways, ...procedures(id) } as unknown as AirportFacility;
    FAC.set(key(icao(id)), f); for (const r of RunwayUtils.getOneWayRunwaysFromAirport(f)) { const w = RunwayUtils.createRunwayFacility(f, r); FAC.set(key({ ...w.icaoStruct, ident: w.icaoStruct.ident }), w); }
  }
}
const near = (la: number, lo: number, f: any): number => Math.hypot(f.lat - la, (f.lon - lo) * Math.cos((la * Math.PI) / 180)) * 60;
const get = (i: IcaoValue): any => { build(); return FAC.get(key(i)) ?? null; };
export const fakeClient = {
  awaitInitialization: () => Promise.resolve(),
  tryGetFacility: (_t: unknown, i: IcaoValue) => Promise.resolve(get(i)), getFacility: (_t: unknown, i: IcaoValue) => { const f = get(i); return f ? Promise.resolve(f) : Promise.reject(new Error('no facility')); },
  getFacilities: (l: IcaoValue[]) => Promise.resolve(l.map(get)),
  findNearestFacilitiesByIdent: (filter: number, id: string, la: number, lo: number) => { build(); return Promise.resolve([...FAC.values()].filter((f) => f.icaoStruct.ident === id && (filter === 1 ? f.icaoStruct.type === 'A' : f.icaoStruct.type !== 'R')).sort((a, b) => near(la, lo, a) - near(la, lo, b))); },
  tryGetAirway: (name: string, type: number, i: IcaoValue) => { const w = AIRWAYS[name]; return Promise.resolve(w && w.includes(i.ident) ? { name, type, waypoints: w.map((x) => get(icao(x)) as IntersectionFacility) } : null); },
  startNearestSearchSessionWithIcaoStructs: (type: number) => { build(); const L = [...FAC.values()].filter((f) => f.icaoStruct.type === ({ 1: 'A', 2: 'W', 3: 'V', 4: 'N' } as Record<number, string>)[type]); return Promise.resolve({ searchNearest: (la: number, lo: number, m: number, n: number) => Promise.resolve({ added: L.filter((f) => near(la, lo, f) * NM < m).sort((a, b) => near(la, lo, a) - near(la, lo, b)).slice(0, n).map((f) => f.icaoStruct), removed: [] }) }); },
} as unknown as FacilityClient;
