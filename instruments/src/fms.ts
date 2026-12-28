import {
  AirportFacility, AirwayData, ApproachProcedure, ApproachUtils, EventBus, FacilityClient, FacilitySearchType, FacilityType, FixTypeFlags, FlightPathAirplaneSpeedMode, FlightPathAirplaneWindMode, FlightPathCalculator, FlightPathUtils,
  FlightPathVector, FlightPlan, FlightPlanLeg, FlightPlanner, FlightPlanUtils, GeoCircle, GeoPoint, ICAO, IcaoValue, IntersectionFacility, LNavComputer, LNavTrackingState, LNavTransitionMode, LNavUtils, LegDefinitionFlags, LegTurnDirection, LegType, OneWayRunway,
  Procedure, RunwayUtils, Value,
} from '@microsoft/msfs-sdk';
import { clamp, rad, wrap360 } from './draw';
import { RouteLeg, RouteLoad, RouteState } from './route-bus';
import { Sim } from './sim';

/**
 * The route of the FMC: airports, runways, SID, airways, STAR, approach, holdings and gaps, kept as lists of legs. The flight path (turns, arcs, procedure turns, holds) and the steering
 * along it come from the flight plan and LNAV parts of @microsoft/msfs-sdk; the result is written to the sim's GPS variables, so the autopilot's LNAV, the EHSI and the MFD all follow this
 * route. Without a route the sim's own flight plan stays in charge.
 */
export type Phase = RouteLeg['phase'];
export interface Fix { ident: string; lat: number; lon: number; icao: IcaoValue | null; what: string }
export interface Item {
  leg: FlightPlanLeg; readonly native: number;   // native = the leg type it was made with: an initial fix that follows another leg is flown as a track to it
  name: string; phase: Phase; via: string; pos: { lat: number; lon: number } | null;
  altDesc: RouteLeg['altDesc']; alt1: number; alt2: number; spd: number;
  gap?: boolean; ppos?: boolean; fixed?: boolean; auto?: boolean;
}
export interface Dep { rwy: string; sid: string; trans: string }
export interface Arr { rwy: string; star: string; trans: string; appr: string; apprTrans: string }
export interface HoldDef { course: number; turn: 'L' | 'R'; minutes: number; miles: number }   // course magnetic; miles 0 = timed
/** What is being flown, for the pages. True degrees, NM; xtk + = right of the track. */
export interface Nav { dtk: number; xtk: number; dist: number; brg: number; steer: number; tracking: boolean; suspended: boolean; heading: boolean }

const R_NM = 3440.065, FT = 3.28084;
export const gcDist = (a: { lat: number; lon: number }, b: { lat: number; lon: number }): number => {
  const p = rad(a.lat), q = rad(b.lat), s = Math.sin((q - p) / 2) ** 2 + Math.cos(p) * Math.cos(q) * Math.sin(rad(b.lon - a.lon) / 2) ** 2; return 2 * R_NM * Math.asin(Math.min(1, Math.sqrt(s)));
};
/** True initial course. */
export const gcCourse = (a: { lat: number; lon: number }, b: { lat: number; lon: number }): number => {
  const p = rad(a.lat), q = rad(b.lat), d = rad(b.lon - a.lon); return wrap360(Math.atan2(Math.sin(d) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(d)) * 180 / Math.PI);
};
export const offset = (a: { lat: number; lon: number }, crs: number, nm: number): { lat: number; lon: number } => { const g = new GeoPoint(a.lat, a.lon).offset(crs, nm / R_NM); return { lat: g.lat, lon: g.lon }; };

let count = 0;   // the planners of the SDK are shared by name; only the tests make more than one
const LETTER = ['', 'L', 'R', 'C', 'W', 'A', 'B'];
const rwyName = (n: number, d: number): string => (n ? `${String(n).padStart(2, '0')}${LETTER[d] ?? ''}` : '');
const pad2 = (r: string): string => (/^\d(\D|$)/.test(r) ? `0${r}` : r);
export const apprName = (a: ApproachProcedure): string => [ApproachUtils.typeToName(a.approachType) || 'APPR', a.approachSuffix, rwyName(a.runwayNumber, a.runwayDesignator)].filter(Boolean).join(' ');
const same = (a: Item | undefined, b: Item | undefined): boolean => !!a && !!b && !a.gap && !b.gap && toFix(a) && toFix(b) && a.name === b.name;
/** The leg ends at a point known beforehand. */
const toFix = (i: Item): boolean => FlightPlanUtils.isToFixLeg(i.leg.type) || isHold(i) || i.leg.type === LegType.HF;
export const isHold = (i: Item): boolean => i.leg.type === LegType.HM || i.leg.type === LegType.HA;
const manual = (i: Item): boolean => i.leg.type === LegType.FM || i.leg.type === LegType.VM;
export const ALT_WORD = ['', 'AT', 'A', 'B', 'AB'] as const;

/** Name of a leg on the pages: its fix, or what ends it. */
function legName(l: FlightPlanLeg): string {
  const f = l.fixIcaoStruct.ident.trim(), o = l.originIcaoStruct.ident.trim(), nm = (l.distance / 1852).toFixed(1), crs = String(Math.round(l.course) || 360).padStart(3, '0');
  switch (l.type) {
    case LegType.CA: case LegType.FA: case LegType.HA: case LegType.VA: return `(${Math.round(l.altitude1 * FT)}FT)`;
    case LegType.FM: case LegType.VM: return '(VECTOR)';
    case LegType.FC: return `D${crs}${f.slice(0, 3)}`;
    case LegType.CD: case LegType.FD: case LegType.VD: return `${o || f}${nm}`;
    case LegType.CR: case LegType.VR: return `${o}R${String(Math.round(l.theta)).padStart(3, '0')}`;
    case LegType.CI: case LegType.VI: case LegType.PI: return '(INTCPT)';
    case LegType.HM: return `${f || 'PPOS'}`;
    default: return f || 'PPOS';
  }
}

export class Fms {
  readonly bus: EventBus;
  orig: AirportFacility | null = null; dest: AirportFacility | null = null; altn: AirportFacility | null = null;
  dep: Dep = { rwy: '', sid: '', trans: '' };
  arr: Arr = { rwy: '', star: '', trans: '', appr: '', apprTrans: '' };
  cruise = 0; flight = '';
  /** The legs as they are flown, and the one being flown. */
  list: Item[] = []; act = 0;
  version = 0;   // counts every change of the route or of its path
  readonly nav: Nav = { dtk: 0, xtk: 0, dist: 0, brg: 0, steer: 0, tracking: false, suspended: false, heading: false };
  onMsg: (s: string) => void = () => undefined;
  onChange: () => void = () => undefined;

  private readonly sec: Record<'dep' | 'enr' | 'arr' | 'app', Item[]> = { dep: [], enr: [], arr: [], app: [] };
  private start: Item | null = null; private end: Item | null = null; private readonly joint: Item; private readonly after = new WeakMap<Item, Item>(); private readonly closed = new WeakSet<Item>();
  private readonly planner: FlightPlanner; private readonly lnav: LNavComputer; private readonly built: { item: Item; leg: FlightPlanLeg; miss: boolean }[] = [];
  private readonly pos = Value.create(new GeoPoint(NaN, NaN)); private readonly gs = Value.create<number | null>(0); private readonly trk = Value.create<number | null>(0); private readonly hdg = Value.create<number | null>(0);
  private readonly mv = Value.create<number | null>(0); private readonly tas = Value.create<number | null>(0);
  private state: LNavTrackingState | null = null; private steer: number | null = null; private awaiting = false; private calcAt = 0; private wrote = new Map<string, string | number>(); private over = false; private saidGap = -1;

  constructor(private readonly sim: Sim, readonly db: FacilityClient, bus?: EventBus) {
    this.bus = bus ?? new EventBus();
    this.joint = this.newGap('app'); const id = `emb120${count++ || ''}`;
    const s = sim, d = (n: string, u = 'degrees'): number => s.get(n, u);
    const calculator = new FlightPathCalculator(db, {
      id: 'emb120', defaultClimbRate: 1200, defaultSpeed: 160, bankAngle: 22, holdBankAngle: 25, courseReversalBankAngle: 25, turnAnticipationBankAngle: 20, maxBankAngle: 25,
      airplaneSpeedMode: FlightPathAirplaneSpeedMode.TrueAirspeedPlusWind, airplaneWindMode: FlightPathAirplaneWindMode.Automatic,
      dataProvider: {
        getPlanePosition: () => ({ lat: d('PLANE LATITUDE'), lon: d('PLANE LONGITUDE') }), getPlaneTrueAirspeed: () => d('AIRSPEED TRUE', 'knots'), getPlaneGroundSpeed: () => d('GROUND VELOCITY', 'knots'), getPlaneWindDirection: () => d('AMBIENT WIND DIRECTION'),
        getPlaneWindSpeed: () => d('AMBIENT WIND VELOCITY', 'knots'), getPlaneAltitude: () => d('INDICATED ALTITUDE', 'feet'), getPlaneVerticalSpeed: () => d('VERTICAL SPEED', 'feet per minute'), getPlaneTrueHeading: () => d('PLANE HEADING DEGREES TRUE'),
      },
    }, this.bus);
    this.planner = FlightPlanner.getPlanner(id, this.bus, { calculator, getLegName: legName });
    if (!this.planner.hasFlightPlan(0)) this.planner.createFlightPlan(0);
    this.planner.setActivePlanIndex(0); if (this.plan.segmentCount === 0) this.plan.addSegment(0);
    this.lnav = new LNavComputer(0, this.bus, this.planner, undefined, {
      maxBankAngle: 25, hasVectorAnticipation: true, dataProvider: { planePos: this.pos, gs: this.gs, track: this.trk, heading: this.hdg, magVar: this.mv, tas: this.tas },
    });
    const on = this.bus.getSubscriber<any>();
    on.on('lnav_dtk').handle((v: number) => { if (this.nav.tracking) this.nav.dtk = v; }); on.on('lnav_xtk').handle((v: number) => { this.nav.xtk = v; }); on.on('lnav_leg_distance_remaining').handle((v: number) => { this.nav.dist = v; });
    on.on('lnav_course_to_steer').handle((v: number | null) => { this.steer = v; }); on.on('lnav_is_steer_heading').handle((v: boolean) => { this.nav.heading = v; }); on.on('lnav_is_suspended').handle((v: boolean) => { this.nav.suspended = v; });
    on.on('lnav_is_tracking').handle((v: boolean) => { this.nav.tracking = v; }); on.on('lnav_tracking_state').handle((v: LNavTrackingState) => { this.state = v; }); on.on('lnav_is_awaiting_calc').handle((v: boolean) => { this.awaiting = v; });
    this.planner.onEvent('fplCalculated').handle(() => { this.version++; });
  }

  private get plan(): FlightPlan { return this.planner.getFlightPlan(0); }
  here(): { lat: number; lon: number } { return { lat: this.sim.get('PLANE LATITUDE', 'degrees'), lon: this.sim.get('PLANE LONGITUDE', 'degrees') }; }
  get loaded(): boolean { return this.list.length > 1; }
  /** The leg being flown and the one before it. */
  get to(): Item | undefined { return this.list[this.act]; }
  get from(): Item | undefined { return this.list[this.act - 1]; }

  // ---- data base ----
  /** Every airport, navaid and fix with this ident, the nearest first; also a position (S2330.5W04628.1) or a fix with radial and distance (GRU/090/10). */
  async find(text: string, ref = this.here()): Promise<Fix[]> {
    const p = /^([NS])(\d{2})(\d{2}(?:\.\d+)?)?([EW])(\d{3})(\d{2}(?:\.\d+)?)?$/.exec(text), r = /^([A-Z0-9]{1,5})\/(\d{1,3})\/(\d{1,3}(?:\.\d+)?)$/.exec(text);
    if (p) { const lat = (Number(p[2]) + Number(p[3] ?? 0) / 60) * (p[1] === 'S' ? -1 : 1), lon = (Number(p[5]) + Number(p[6] ?? 0) / 60) * (p[4] === 'W' ? -1 : 1); return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [{ ident: `${p[1]}${p[2]}${p[4]}${p[5]}`, lat, lon, icao: null, what: 'POSITION' }] : []; }
    if (r) { const b = (await this.find(r[1], ref))[0]; if (!b) return []; const q = offset(b, Number(r[2]) + this.sim.get('MAGVAR', 'degrees'), Number(r[3])); return [{ ident: `${r[1].slice(0, 3)}${r[3].split('.')[0].padStart(2, '0')}`, ...q, icao: null, what: `${r[1]} ${r[2]}/${r[3]}` }]; }
    if (!/^[A-Z0-9]{1,5}$/.test(text)) return [];
    const all = await this.db.findNearestFacilitiesByIdent(FacilitySearchType.AllExceptVisual as any, text, ref.lat, ref.lon, 12) as any[], out: Fix[] = [];
    const WHAT: Record<string, string> = { A: 'AIRPORT', V: 'VOR', N: 'NDB', W: 'FIX' };
    for (const f of all) {
      if (!f || f.icaoStruct.ident.trim() !== text) continue;
      const w: Fix = { ident: text, lat: f.lat, lon: f.lon, icao: f.icaoStruct, what: WHAT[f.icaoStruct.type] ?? 'FIX' };
      if (!out.some((o) => gcDist(o, w) < 1.5)) out.push(w);
    }
    return out.sort((a, b) => gcDist(ref, a) - gcDist(ref, b));
  }
  /** An airport with its runways and procedures. */
  async airport(ident: string): Promise<AirportFacility | null> {
    const here = this.here(), all = (await this.db.findNearestFacilitiesByIdent(FacilitySearchType.Airport, ident, here.lat, here.lon, 4)).filter((f) => f && f.icaoStruct.ident.trim() === ident); if (!all.length) return null;
    return (await this.db.tryGetFacility(FacilityType.Airport, all[0].icaoStruct)) ?? null;
  }
  /** Airways through a fix, by name. */
  async airways(icao: IcaoValue): Promise<string[]> {
    const f = await this.crossing(icao); return f ? [...new Set(f.routes.map((r) => r.name.trim()))].filter(Boolean).sort() : [];
  }
  private async crossing(icao: IcaoValue): Promise<IntersectionFacility | null> { return ICAO.isValueFacility(icao) && /^[WVN]$/.test(icao.type) ? this.db.tryGetFacility(FacilityType.Intersection, icao) : null; }
  async airway(icao: IcaoValue, name: string): Promise<AirwayData | null> {
    const f = await this.crossing(icao), r = f?.routes.find((x) => x.name.trim() === name); return r ? this.db.tryGetAirway(r.name, r.type, icao) : null;
  }

  // ---- procedures on offer ----
  runways(a: AirportFacility | null): OneWayRunway[] { return a ? RunwayUtils.getOneWayRunwaysFromAirport(a) : []; }
  private static serves(p: Procedure, rwy: string): boolean { return !rwy || !p.runwayTransitions.length || p.runwayTransitions.some((t) => rwyName(t.runwayNumber, t.runwayDesignation) === pad2(rwy)); }
  sids(rwy = this.dep.rwy): Procedure[] { return (this.orig?.departures ?? []).filter((p) => Fms.serves(p, rwy)); }
  stars(rwy = this.arr.rwy): Procedure[] { return (this.dest?.arrivals ?? []).filter((p) => Fms.serves(p, rwy)); }
  approaches(rwy = ''): ApproachProcedure[] { return (this.dest?.approaches ?? []).filter((a) => !rwy || rwyName(a.runwayNumber, a.runwayDesignator) === pad2(rwy)); }
  findApproach(name: string): ApproachProcedure | undefined { const k = (s: string): string => s.split(/[\s-]+/).sort().join(' '); return this.approaches().find((a) => k(apprName(a)) === k(name)); }

  // ---- building legs ----
  private item(leg: FlightPlanLeg, phase: Phase, via = ''): Item {
    const a = leg.altDesc, two = a === 4, runway = leg.fixIcaoStruct.type === 'R';
    return { leg, native: leg.type, name: legName(leg), phase, via, pos: leg.lat !== undefined && leg.lon !== undefined ? { lat: leg.lat, lon: leg.lon } : null, altDesc: runway && !a ? '' : ALT_WORD[a] ?? '', alt1: a ? Math.round(leg.altitude1 * FT) : 0, alt2: two ? Math.round(leg.altitude2 * FT) : 0, spd: Math.round(leg.speedRestriction) || 0 };
  }
  private point(f: Fix, phase: Phase, via = ''): Item {
    const leg = FlightPlan.createLeg(f.icao ? { type: LegType.TF, fixIcaoStruct: f.icao } : { type: LegType.TF, lat: f.lat, lon: f.lon, fixIcaoStruct: ICAO.value('U', '', '', f.ident) });
    const i = this.item(leg, phase, via); i.name = f.ident; i.pos = { lat: f.lat, lon: f.lon }; return i;
  }
  private newGap(phase: Phase): Item { const i = this.item(FlightPlan.createLeg({ type: LegType.Discontinuity }), phase); i.gap = true; i.name = '*GAP*'; return i; }
  private runwayStart(a: AirportFacility, r: OneWayRunway): Item {
    const i = this.item(FlightPlan.createLeg({ type: LegType.IF, fixIcaoStruct: RunwayUtils.getRunwayFacilityIcaoValue(a, r) }), 'dep'); i.pos = { lat: r.latitude, lon: r.longitude }; return i;
  }
  private airportPoint(a: AirportFacility, phase: Phase, type: LegType): Item { const i = this.item(FlightPlan.createLeg({ type, fixIcaoStruct: a.icaoStruct }), phase); i.pos = { lat: a.lat, lon: a.lon }; return i; }

  /** Legs of a procedure as the data base has them, made ready to be joined to others. */
  private async procedure(legs: readonly Readonly<FlightPlanLeg>[], phase: Phase, tag: string): Promise<Item[]> {
    const L = legs.filter((l) => l.type !== LegType.Unknown).map((l) => FlightPlanUtils.convertLegRunwayIcaosToSdkFormat(FlightPlan.createLeg(l))), out: FlightPlanLeg[] = [];
    const at = async (i: IcaoValue): Promise<{ lat: number; lon: number } | null> => (ICAO.isValueFacility(i) ? (await this.db.getFacilities([i]))[0] : null);
    for (let i = 0; i < L.length; i++) {
      const l = L[i], p = out[out.length - 1], fx = l.fixIcaoStruct;
      if (p && l.type === LegType.IF && FlightPlanUtils.isToFixLeg(p.type) && p.fixIcaoStruct.ident === fx.ident) { if (l.altDesc && !p.altDesc) Object.assign(p, { altDesc: l.altDesc, altitude1: l.altitude1, altitude2: l.altitude2 }); if (l.speedRestriction && !p.speedRestriction) Object.assign(p, { speedRestriction: l.speedRestriction, speedRestrictionDesc: l.speedRestrictionDesc }); continue; }   // the join of two parts of a procedure
      if (p && l.type === LegType.IF && p.type === LegType.HF && p.fixIcaoStruct.ident === fx.ident) continue;
      if (p && l.type === LegType.IF && (p.type === LegType.CI || p.type === LegType.VI) && L[i + 1]?.type === LegType.TF) {   // an intercept of the track between two fixes: flown as a course to the second one
        const a = await at(fx), b = await at(L[i + 1].fixIcaoStruct);
        if (a && b) { const n = L[++i]; out.push(FlightPlan.createLeg({ ...n, type: LegType.CF, course: gcCourse(b, a) + 180, trueDegrees: true, originIcaoStruct: ICAO.emptyValue(), originIcao: undefined as any })); continue; }
      }
      if (!p) {
        const start = [LegType.HA, LegType.HF, LegType.HM, LegType.PI, LegType.FD, LegType.FC, LegType.FA, LegType.FM].includes(l.type) ? fx : l.type === LegType.AF || l.type === LegType.RF ? null : undefined;
        if (start && ICAO.isValueFacility(start)) out.push(FlightPlan.createLeg({ type: LegType.IF, fixIcaoStruct: start }));
      }
      out.push(l);
    }
    const items = out.map((l) => this.item(l, phase, tag));
    if (items.length && phase !== 'dep' && phase !== 'miss' && [LegType.CF, LegType.DF, LegType.TF].includes(items[0].leg.type)) { const f = items[0], g = this.item({ ...f.leg, type: LegType.IF }, phase, tag); items[0] = g; }
    const fac = await this.db.getFacilities(items.map((i) => i.leg.fixIcaoStruct)).catch(() => []);
    items.forEach((i, k) => { const f = fac[k]; if (f && !i.pos) i.pos = { lat: f.lat, lon: f.lon }; });
    return items;
  }

  // ---- the route ----
  clear(): void {
    this.orig = this.dest = this.altn = null; this.dep = { rwy: '', sid: '', trans: '' }; this.arr = { rwy: '', star: '', trans: '', appr: '', apprTrans: '' }; this.cruise = 0; this.flight = '';
    this.start = this.end = null; for (const k of ['dep', 'enr', 'arr', 'app'] as const) this.sec[k] = []; this.apply(null);
  }
  setOrig(a: AirportFacility | null): void { this.orig = a; this.dep = { rwy: '', sid: '', trans: '' }; this.sec.dep = []; this.start = a ? this.airportPoint(a, 'dep', LegType.IF) : null; this.apply(this.onGround() ? this.first() : undefined); }
  setDest(a: AirportFacility | null): void { this.dest = a; this.arr = { rwy: '', star: '', trans: '', appr: '', apprTrans: '' }; this.sec.arr = []; this.sec.app = []; this.end = a ? this.airportPoint(a, 'arr', LegType.TF) : null; this.apply(); }
  setAltn(a: AirportFacility | null): void { this.altn = a; this.changed(); }
  private onGround(): boolean { return this.sim.get('SIM ON GROUND', 'bool') > 0; }
  private first(): Item | null { return this.sec.dep[0] ?? this.sec.enr[0] ?? null; }

  /** Runway, SID and transition. False when a name is not in the data base (the rest is done). */
  async setDep(d: Dep): Promise<string[]> {
    const miss: string[] = [], a = this.orig; if (!a) return ['ORIGIN'];
    const r = d.rwy ? this.runways(a).find((x) => x.designation === d.rwy || pad2(x.designation) === pad2(d.rwy)) : undefined; if (d.rwy && !r) miss.push(`RW${d.rwy}`);
    const p = d.sid ? a.departures.find((x) => x.name.trim() === d.sid) : undefined; if (d.sid && !p) miss.push(d.sid);
    const t = p && d.trans ? p.enRouteTransitions.find((x) => x.name.trim() === d.trans) : undefined; if (p && d.trans && !t) miss.push(d.trans);
    const legs = p ? [...(p.runwayTransitions.find((x) => !!r && rwyName(x.runwayNumber, x.runwayDesignation) === pad2(r.designation))?.legs ?? []), ...p.commonLegs, ...(t?.legs ?? [])] : [];
    const items = await this.procedure(legs, 'dep', d.sid); if (a !== this.orig) return miss;
    this.dep = { rwy: r ? pad2(r.designation) : '', sid: p ? d.sid : '', trans: t ? d.trans : '' }; const flown = !this.onGround() && !!this.to && this.to.phase !== 'dep';
    this.start = r ? this.runwayStart(a, r) : this.airportPoint(a, 'dep', LegType.IF); this.sec.dep = items; this.apply(flown ? undefined : this.first()); return miss;
  }
  /** Runway, STAR, approach and their transitions. */
  async setArr(d: Arr): Promise<string[]> {
    const miss: string[] = [], a = this.dest; if (!a) return ['DEST'];
    const ap = d.appr ? this.findApproach(d.appr) : undefined; if (d.appr && !ap) miss.push(d.appr);
    const rwy = (ap && rwyName(ap.runwayNumber, ap.runwayDesignator)) || d.rwy, r = rwy ? this.runways(a).find((x) => pad2(x.designation) === pad2(rwy)) : undefined; if (rwy && !r) miss.push(`RW${rwy}`);
    const p = d.star ? a.arrivals.find((x) => x.name.trim() === d.star) : undefined; if (d.star && !p) miss.push(d.star);
    const t = p && d.trans ? p.enRouteTransitions.find((x) => x.name.trim() === d.trans) : undefined; if (p && d.trans && !t) miss.push(d.trans);
    const at = ap && d.apprTrans ? ap.transitions.find((x) => x.name.trim() === d.apprTrans) : undefined; if (ap && d.apprTrans && !at) miss.push(d.apprTrans);
    const star = p ? await this.procedure([...(t?.legs ?? []), ...p.commonLegs, ...(p.runwayTransitions.find((x) => !!r && rwyName(x.runwayNumber, x.runwayDesignation) === pad2(r.designation))?.legs ?? [])], 'arr', d.star) : [];
    let app: Item[] = [];
    if (ap) {
      let fin = [...ap.finalLegs]; const last = at?.legs[at.legs.length - 1];
      if (last) { const faf = fin.findIndex((l) => l.fixTypeFlags & FixTypeFlags.FAF), k = fin.findIndex((l) => l.type !== LegType.HF && l.fixIcaoStruct.ident === last.fixIcaoStruct.ident); if (k > 0 && (faf < 0 || k <= faf)) fin = fin.slice(k); }
      const tr = [...(at?.legs ?? [])], f0 = fin[0]; if (tr.length && f0 && f0.fixIcaoStruct.ident === last?.fixIcaoStruct.ident && FlightPlanUtils.isToFixLeg(f0.type)) fin[0] = { ...f0, type: LegType.IF };   // merged with the end of the transition
      app = await this.procedure([...tr, ...fin], 'app', apprName(ap)); const end = app[app.length - 1];
      if (end && !app.some((i) => i.leg.fixTypeFlags === FixTypeFlags.MAP)) end.leg = { ...end.leg, fixTypeFlags: FixTypeFlags.MAP };
      const m = await this.procedure(ap.missedLegs, 'miss', 'MISSED'); app = [...app, ...m];
    }
    if (a !== this.dest) return miss;
    this.arr = { rwy: r ? pad2(r.designation) : '', star: p ? d.star : '', trans: t ? d.trans : '', appr: ap ? apprName(ap) : '', apprTrans: at ? d.apprTrans : '' };
    this.sec.arr = star; this.sec.app = app; this.closed.delete(this.joint); this.end = r && !ap ? Object.assign(this.airportPoint(a, 'arr', LegType.TF), { leg: FlightPlan.createLeg({ type: LegType.TF, fixIcaoStruct: RunwayUtils.getRunwayFacilityIcaoValue(a, r) }), name: `RW${r.designation}`, pos: { lat: r.latitude, lon: r.longitude } }) : this.airportPoint(a, 'arr', LegType.TF);
    this.apply(); return miss;
  }

  /** All the parts joined into one list. A fix that ends one part and begins the next is there once; legs that end on vectors, and an approach that does not begin where the route ends, leave a gap. */
  private flat(): Item[] {
    const out: Item[] = [], S = this.sec, last = (): Item | undefined => out[out.length - 1];
    const gapAfter = (i: Item): Item => { let g = this.after.get(i); if (!g) { g = this.newGap(i.phase); g.auto = true; this.after.set(i, g); } return g; };
    const add = (i: Item): void => { const p = last(); if (p && manual(p) && !i.gap) { const g = gapAfter(p); if (!this.closed.has(g)) out.push(g); } out.push(i); };
    if (this.start) add(this.start);
    S.dep.forEach((i, k) => { if (!(k === 0 && same(last(), i) && i.native === LegType.IF)) add(i); });
    let enr = S.enr; const d = S.dep[S.dep.length - 1];
    if (d) { const k = enr.findIndex((i) => same(d, i)); if (k >= 0) enr = enr.slice(k + 1); }
    const nextFirst = S.arr[0] ?? S.app[0]; if (nextFirst) { let k = enr.findIndex((i) => same(nextFirst, i)); if (k >= 0) { while (enr[k + 1] && isHold(enr[k + 1]) && same(enr[k + 1], nextFirst)) k++; enr = enr.slice(0, k + 1); } }
    enr.forEach(add);
    const join = (L: Item[], gap: boolean): void => L.forEach((i, k) => {
      if (k === 0) { const p = last(); if (same(p, i) && p !== this.start) { this.merge(p as Item, i); return; } if (gap && p && !p.gap && p !== this.start && !this.closed.has(this.joint)) { this.joint.auto = true; out.push(this.joint); } }
      add(i);
    });
    join(S.arr, false); join(S.app, S.arr.length + enr.length + S.dep.length > 0);
    if (!S.app.length && this.end && !same(last(), this.end) && last() !== this.start) add(this.end); else if (!S.app.length && this.end && last() === this.start) out.push(this.end);
    if (out.length && !this.start && !out[0].ppos) out.unshift(this.origin());
    // an initial fix after another leg is flown to: a track from a fix, or direct from a leg that ends elsewhere
    out.forEach((i, k) => { if (i.gap || i.fixed || (i.native !== LegType.IF && i.native !== LegType.TF)) return;
      const p = out[k - 1], want = !p || p.gap || (i.ppos ?? false) ? LegType.IF : toFix(p) ? (i.native === LegType.IF || i.phase === 'enr' || i === this.end ? LegType.TF : i.native) : LegType.DF; if (i.leg.type !== want) i.leg = { ...i.leg, type: want, course: 0 }; });
    return out;
  }
  private merge(p: Item, i: Item): void { if (!p.altDesc && i.altDesc) { p.altDesc = i.altDesc; p.alt1 = i.alt1; p.alt2 = i.alt2; } if (!p.spd) p.spd = i.spd; }
  private pposItem: Item | null = null;
  private origin(): Item { if (!this.pposItem) this.pposItem = this.pposHere('enr'); return this.pposItem; }
  private pposHere(phase: Phase): Item { const h = this.here(), i = this.point({ ident: 'PPOS', ...h, icao: null, what: '' }, phase); i.leg = { ...i.leg, type: LegType.IF }; i.ppos = true; return i; }

  /** Rebuilds the flight plan from the first leg that changed on. want = the leg to fly; undefined = the same as before, null = the first. */
  private apply(want?: Item | null): void {
    const old = this.to; this.list = this.flat(); const L = this.list, P = this.plan, B = this.built; if (!L.some((i) => i === this.pposItem)) this.pposItem = null;
    let k = 0; while (k < L.length && k < B.length && B[k].item === L[k] && B[k].leg === L[k].leg) k++;
    while (B.length > k) { P.removeLeg(0, B.length - 1); B.pop(); }
    for (let i = k; i < L.length; i++) { const miss = L[i].phase === 'miss'; P.addLeg(0, L[i].leg, i, miss ? LegDefinitionFlags.MissedApproach : 0); B.push({ item: L[i], leg: L[i].leg, miss }); }
    let a = want === null ? 1 : want ? L.indexOf(want) : old ? L.indexOf(old) : 1;
    if (a < 0 && old) a = L.findIndex((i) => same(i, old)); if (a < 0) a = Math.min(this.act, L.length - 1); a = clamp(a, Math.min(1, Math.max(0, L.length - 1)), Math.max(0, L.length - 1));
    const moved = a !== P.activeLateralLeg || k <= a || want !== undefined;
    if (L.length) {
      void P.calculate(Math.max(0, Math.min(k, a) - 1));
      if (moved) { P.setCalculatingLeg(a); if (want !== undefined || !L[a] || L[a].phase !== 'miss') this.bus.getPublisher<any>().pub('activate_missed_approach', false); this.unsuspend(); P.setLateralLeg(a); }
    }
    this.act = a; this.saidGap = -1; this.changed();
  }
  private changed(): void { this.version++; this.onChange(); }
  private unsuspend(): void { this.bus.getPublisher<any>().pub('suspend_sequencing', false); }

  private where(i: Item | undefined): [Item[], number] | null { if (i) for (const k of ['dep', 'enr', 'arr', 'app'] as const) { const n = this.sec[k].indexOf(i); if (n >= 0) return [this.sec[k], n]; } return null; }

  /** Puts points into the route before list[index]; past the end, before the destination. */
  insert(index: number, points: Fix[], via = ''): Item[] {
    const at = this.list[index], w = this.where(at), S = this.sec, front = !w || ((w[0] === S.arr || w[0] === S.app) && w[1] === 0), to = !front && w ? w[0] : at === this.joint && S.arr.length ? S.arr : S.enr, n = !front && w ? w[1] : to.length;
    const items = points.map((f) => this.point(f, to === S.dep ? 'dep' : to === S.enr ? 'enr' : to === S.arr ? 'arr' : 'app', via)); if (w && at?.phase === 'miss') items.forEach((i) => { i.phase = 'miss'; });
    to.splice(n, 0, ...items); this.apply(); return items;
  }
  /** Deletes a leg, or closes a gap. */
  remove(index: number): boolean {
    const i = this.list[index], w = this.where(i); if (!i) return false;
    if (i.auto) { this.closed.add(i); this.apply(); return true; }
    if (!w || index === this.act - 1) return false;
    w[0].splice(w[1], 1); this.apply(); return true;
  }
  addGap(index: number): boolean { const w = this.where(this.list[index]); if (!w || this.list[index].gap || this.list[index - 1]?.gap) return false; w[0].splice(w[1], 0, this.newGap(this.list[index].phase)); this.apply(); return true; }
  /** An airway from the fix list[index] to its exit. '' or what is wrong. */
  async addAirway(index: number, name: string, exit: string): Promise<string> {
    const from = this.list[index]; if (!from || !toFix(from)) return 'NO ENTRY FIX';
    const w = await this.airway(from.leg.fixIcaoStruct, name); if (!w) return `${name} NOT AT ${from.name}`;
    const L = w.waypoints, id = (f: IntersectionFacility): string => f.icaoStruct.ident.trim(), a = L.findIndex((f) => id(f) === from.name), b = L.findIndex((f) => id(f) === exit); if (a < 0 || b < 0 || a === b) return `${exit} NOT ON ${name}`;
    const part = a < b ? L.slice(a + 1, b + 1) : L.slice(b, a).reverse(), next = this.list.indexOf(from); if (next < 0) return 'ROUTE CHANGED';
    this.insert(next + 1, part.map((f) => ({ ident: id(f), lat: f.lat, lon: f.lon, icao: f.icaoStruct, what: 'FIX' })), name); return '';
  }
  constrain(i: Item, desc: RouteLeg['altDesc'], alt1: number, alt2 = 0): void { i.altDesc = desc; i.alt1 = alt1; i.alt2 = alt2; this.changed(); }
  limit(i: Item, kt: number): void { i.spd = kt; this.changed(); }
  /** Overflown before turning, or passed inside the turn. */
  overfly(i: Item): void { i.leg = { ...i.leg, flyOver: !i.leg.flyOver }; this.apply(); }

  /** Direct to a leg of the list: from here, turning the short way or as told, or along a course (magnetic) to it. */
  direct(index: number, turn: '' | 'L' | 'R' = '', crs?: number): boolean {
    const t = this.list[index]; if (!t || t.gap || !(toFix(t) || t.leg.type === LegType.IF)) return false;
    const S = this.sec, w = this.where(t), hdg = this.sim.get('PLANE HEADING DEGREES TRUE', 'degrees'), p = this.pposHere(t.phase), fast = !this.onGround(), cut = this.newGap(t.phase); cut.ppos = true;   // without the gap the path would run from the leg before to here, with a turn cut into it
    const leg: FlightPlanLeg = { ...FlightPlan.createLeg({ type: crs === undefined ? LegType.DF : LegType.CF, fixIcaoStruct: t.leg.fixIcaoStruct, lat: t.leg.lat, lon: t.leg.lon }), flyOver: t.leg.flyOver, fixTypeFlags: t.leg.fixTypeFlags, course: crs ?? ((fast || !t.pos ? hdg : gcCourse(p.pos as { lat: number; lon: number }, t.pos)) || 360), trueDegrees: crs === undefined, turnDirection: turn === 'L' ? LegTurnDirection.Left : turn === 'R' ? LegTurnDirection.Right : LegTurnDirection.None };
    const n: Item = { ...t, leg, fixed: true };
    if (w) w[0].splice(w[1], 1, cut, p, n); else if (t === this.end) { this.end = n; (S.arr.length ? S.arr : S.enr).push(cut, p); } else return false;
    for (const k of ['dep', 'enr', 'arr', 'app'] as const) S[k] = S[k].filter((i) => !i.ppos || i === p || i === cut);   // the start of the direct-to before this one
    this.apply(n); return true;
  }
  /** Flies the leg that ends at list[index], from the point before it. */
  activate(index: number): boolean { const t = this.list[index]; if (!t || index < 1 || t.gap || this.list[index - 1].gap) return false; this.apply(t); return true; }

  /** A holding at the fix list[index]; the inbound course defaults to the one the route arrives with. */
  hold(index: number, h: HoldDef): boolean {
    const t = this.list[index]; if (!t || !toFix(t) || isHold(t)) return false;
    let w = this.where(t); if (!w) return false;
    const next = this.list[index + 1]; if (next && isHold(next) && next.name === t.name) { const q = this.where(next); if (q) { q[0].splice(q[1], 1); w = this.where(t); } } if (!w) return false;
    const leg = FlightPlan.createLeg({ type: LegType.HM, fixIcaoStruct: t.leg.fixIcaoStruct, lat: t.leg.lat, lon: t.leg.lon, course: h.course || 360, turnDirection: h.turn === 'L' ? LegTurnDirection.Left : LegTurnDirection.Right, distanceMinutes: !h.miles, distance: h.miles ? h.miles * 1852 : h.minutes });
    const i = this.item(leg, t.phase); i.name = t.name; i.pos = t.pos; w[0].splice(w[1] + 1, 0, i); this.apply(); return true;
  }
  /** Course the route arrives with at a leg, magnetic. */
  inbound(index: number): number { const c = this.calc(index), v = c?.flightPath[c.flightPath.length - 1]; return v ? wrap360(FlightPathUtils.getVectorFinalCourse(v) - c.courseMagVar) || 360 : 360; }
  /** Out of the holding at the end of this circuit, or on holding after all. */
  proceed(go: boolean): void { this.bus.getPublisher<any>().pub('suspend_sequencing', !go); }
  get canMiss(): boolean { return this.list.some((i, k) => i.phase === 'miss' && k > this.act) && this.to?.phase === 'app'; }
  get missed(): boolean { return this.to?.phase === 'miss'; }
  private armed = false;
  /** The missed approach: the route goes on past the runway by itself. */
  goMissed(): void { this.armed = true; this.bus.getPublisher<any>().pub('activate_missed_approach', true); this.unsuspend(); this.changed(); }
  get missArmed(): boolean { return this.armed; }

  // ---- geometry for the pages and the maps ----
  private calc(index: number) { return this.plan.length > index && index >= 0 ? this.plan.getLeg(index).calculated : undefined; }
  /** Where a leg ends. */
  endOf(index: number): { lat: number; lon: number } | null { const i = this.list[index], c = this.calc(index); return i?.pos ?? (c && c.endLat !== undefined && c.endLon !== undefined ? { lat: c.endLat, lon: c.endLon } : null); }
  /** Length of a leg; across a gap, the straight line. */
  length(index: number): number {
    const i = this.list[index], c = this.calc(index); if (!i || i.gap || i.ppos || index === 0) return 0;
    if (c && c.flightPath.length && !(isHold(i))) return c.distanceWithTransitions / 1852; if (isHold(i)) return 0;
    let p = index - 1; while (p > 0 && this.list[p].gap) p--; const a = this.endOf(p), b = this.endOf(index); return a && b ? gcDist(a, b) : 0;
  }
  /** Track of a leg at its start, magnetic; null when it has none. */
  track(index: number): number | null { const c = this.calc(index), i = this.list[index]; if (c?.initialDtk !== undefined && !isHold(i)) return c.initialDtk; const a = this.endOf(index - 1), b = this.endOf(index); return i && isHold(i) ? i.leg.course : a && b && !i.gap ? wrap360(gcCourse(a, b) - this.sim.get('MAGVAR', 'degrees')) : null; }
  /** Along the route from here to the end of a leg. */
  toGo(index: number): number { let d = this.nav.dist; for (let i = this.act + 1; i <= index && i < this.list.length; i++) d += this.length(i); return d; }
  /** Index of the runway or the destination. */
  get last(): number { for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].phase !== 'miss') return i; return -1; }
  /** The path from the active leg on as points, for the maps. */
  path(max: number): { lat: number; lon: number }[][] {
    const out: { lat: number; lon: number }[][] = [];
    for (let i = Math.max(1, this.act); i < Math.min(this.list.length, this.act + max); i++) {
      const c = this.calc(i); if (!c || this.list[i].gap) continue; const V: FlightPathVector[] = isHold(this.list[i]) ? [...c.ingress, ...c.flightPath] : [...c.ingress, ...c.ingressToEgress, ...c.egress], L: { lat: number; lon: number }[] = [];
      for (const v of V) {
        if (!L.length) L.push({ lat: v.startLat, lon: v.startLon });
        if (!FlightPathUtils.isVectorGreatCircle(v)) {
          const g = FlightPathUtils.setGeoCircleFromVector(v, new GeoCircle(new Float64Array(3), 0)), n = Math.min(24, Math.max(2, Math.ceil(v.distance / 1852 / 0.4))), a = new GeoPoint(v.startLat, v.startLon), b = new GeoPoint(0, 0);
          for (let k = 1; k < n; k++) { g.offsetDistanceAlong(a, (v.distance / 1852 / R_NM) * (k / n), b, Math.PI); L.push({ lat: b.lat, lon: b.lon }); }
        }
        L.push({ lat: v.endLat, lon: v.endLon });
      }
      if (L.length) out.push(L);
    }
    return out;
  }

  // ---- flying it ----
  /** Called several times a second. on = the unit has power. */
  step(now: number, on: boolean): void {
    const s = this.sim; if (!this.loaded || !on) { this.release(on); return; }
    const h = this.here(); this.pos.get().set(h.lat, h.lon); this.gs.set(s.get('GROUND VELOCITY', 'knots')); this.hdg.set(s.get('PLANE HEADING DEGREES TRUE', 'degrees')); this.mv.set(s.get('MAGVAR', 'degrees')); this.tas.set(s.get('AIRSPEED TRUE', 'knots'));
    this.trk.set(this.groundTrack()); const P = this.plan, ground = this.onGround();
    if (now - this.calcAt > 2000) { this.calcAt = now; if (!this.awaiting) void P.calculate(Math.max(0, this.act - 1)); }   // legs that end at an altitude move with the climb, and turns with the speed
    if (!ground) {
      this.lnav.update();
      if (P.activeLateralLeg !== this.act) { this.act = P.activeLateralLeg; this.armed = false; this.changed(); }
    }
    this.output(ground);
  }

  private output(ground: boolean): void {
    const n = this.nav, t = this.to as Item, h = this.here(), c = this.calc(this.act), end = this.endOf(this.act), prev = this.endOf(this.act - 1), mv = this.mv.get() as number;
    if (ground) { n.dtk = c?.flightPath.length ? wrap360((c.initialDtk ?? 0) + c.courseMagVar) : end ? gcCourse(h, end) : 0; n.xtk = 0; n.dist = end ? gcDist(h, end) : 0; n.steer = n.dtk; n.suspended = false; n.heading = false; }
    else if (this.steer !== null) n.steer = this.lead(this.steer);   // otherwise a gap: straight on along the last track
    else { n.steer = n.dtk; n.xtk = 0; n.dist = 0; }
    n.brg = end ? gcCourse(h, end) : n.dtk;
    if (!ground && (t.gap || (manual(t) && n.suspended)) && this.saidGap !== this.act) { this.saidGap = this.act; if (t.gap) this.onMsg('NEXT LEG UNDEFINED'); }
    const w = (name: string, unit: string, v: number): void => { const k = Math.abs(v) < 1e-9 ? 0 : v; if (this.wrote.get(name) !== k) { this.wrote.set(name, k); this.sim.setA?.(name, unit, k); } };
    const txt = (name: string, v: string): void => { if (this.wrote.get(name) !== v) { this.wrote.set(name, v); this.sim.setS?.(name, v); } }, r = Math.PI / 180, gs = Math.max(1, this.gs.get() as number), z = this.sim.get('E:ZULU TIME', 'seconds');
    if (!this.over || this.sim.get('GPS OVERRIDDEN', 'bool') <= 0) { this.over = true; this.wrote.clear(); this.sim.setA?.('GPS OVERRIDDEN', 'bool', 1); }   // from here on the sim leaves these variables to us
    w('GPS IS ACTIVE FLIGHT PLAN', 'bool', 1); w('GPS IS ACTIVE WAY POINT', 'bool', 1); w('GPS IS DIRECTTO FLIGHTPLAN', 'bool', this.from?.ppos ? 1 : 0);
    if (end) { w('GPS WP NEXT LAT', 'degrees', end.lat); w('GPS WP NEXT LON', 'degrees', end.lon); } txt('GPS WP NEXT ID', t.name.replace(/[()*]/g, ''));
    w('GPS WP PREV VALID', 'bool', prev ? 1 : 0); if (prev) { w('GPS WP PREV LAT', 'degrees', prev.lat); w('GPS WP PREV LON', 'degrees', prev.lon); } txt('GPS WP PREV ID', (this.from?.name ?? '').replace(/[()*]/g, ''));
    w('GPS WP DESIRED TRACK', 'radians', wrap360(n.dtk - mv) * r); w('GPS WP CROSS TRK', 'meters', -n.xtk * 1852); w('GPS WP DISTANCE', 'meters', n.dist * 1852); w('GPS WP BEARING', 'radians', wrap360(n.brg - mv) * r); w('GPS COURSE TO STEER', 'radians', wrap360(n.steer) * r);
    w('GPS WP ETE', 'seconds', Math.round(n.dist / gs * 3600)); w('GPS WP ETA', 'seconds', Math.round(z + n.dist / gs * 3600)); const all = this.last >= this.act ? this.toGo(this.last) : 0; w('GPS ETE', 'seconds', Math.round(all / gs * 3600)); w('GPS ETA', 'seconds', Math.round(z + all / gs * 3600));
    w('GPS GROUND SPEED', 'meters per second', this.sim.get('GROUND VELOCITY', 'meters per second')); w('GPS POSITION LAT', 'degrees', h.lat); w('GPS POSITION LON', 'degrees', h.lon); w('GPS POSITION ALT', 'meters', this.sim.get('PLANE ALTITUDE', 'meters'));
    const trk = this.groundTrack(); w('GPS GROUND TRUE TRACK', 'radians', trk * r); w('GPS GROUND MAGNETIC TRACK', 'radians', wrap360(trk - mv) * r); w('GPS GROUND TRUE HEADING', 'radians', (this.hdg.get() as number) * r); w('GPS MAGVAR', 'radians', mv * r);
    w('GPS IS APPROACH LOADED', 'bool', this.arr.appr ? 1 : 0); w('GPS IS APPROACH ACTIVE', 'bool', t.phase === 'app' ? 1 : 0); w('GPS APPROACH MODE', 'number', t.phase === 'miss' ? 3 : t.phase === 'app' ? 2 : 0);
    this.sim.setL('EMB120_FMS_ACT', 1); this.sim.setL('EMB120_FMS_XTK', n.xtk);
  }
  private groundTrack(): number { const e = this.sim.get('VELOCITY WORLD X', 'knots'), n = this.sim.get('VELOCITY WORLD Z', 'knots'); return Math.hypot(e, n) > 3 ? wrap360(Math.atan2(e, n) * 180 / Math.PI) : (this.hdg.get() as number); }
  /** In a turn of the route the autopilot's bank lags: it is told the course a few seconds ahead. */
  private lead(steer: number): number {
    const st = this.state, c = st && this.calc(st.globalLegIndex); if (!st || !c || this.nav.heading) return steer;
    const v = LNavUtils.getVectorsForTransitionMode(c, st.transitionMode ?? LNavTransitionMode.None, st.isSuspended)[st.vectorIndex]; if (!v || FlightPathUtils.isVectorGreatCircle(v)) return steer;
    const nm = FlightPathUtils.getVectorTurnRadius(v) * R_NM, rate = clamp(((this.gs.get() as number) / 3600 / Math.max(nm, 0.1)) * 180 / Math.PI, 0, 4); return wrap360(steer + (FlightPathUtils.getVectorTurnDirection(v) === 'right' ? 1 : -1) * rate * 3);
  }
  /** Gives the GPS back to the sim's flight plan; without power, no plan at all. */
  private release(on: boolean): void {
    if (on && this.over) { this.over = false; this.wrote.clear(); this.sim.setA?.('GPS OVERRIDDEN', 'bool', 0); this.sim.setL('EMB120_FMS_ACT', 0); }
    else if (!on && this.over && this.wrote.get('GPS IS ACTIVE FLIGHT PLAN') !== 0) { this.wrote.set('GPS IS ACTIVE FLIGHT PLAN', 0); this.sim.setA?.('GPS IS ACTIVE FLIGHT PLAN', 'bool', 0); }
  }

  // ---- loading and telling ----
  /** A whole route from the EFB or the world map; returns what the data base does not have. */
  async load(r: Omit<RouteLoad, 'id'>): Promise<string[]> {
    const miss: string[] = [], port = async (id: string): Promise<AirportFacility | null> => { if (!id) return null; const a = await this.airport(id); if (!a) miss.push(id); return a; };
    const [o, d, x] = [await port(r.orig), await port(r.dest), await port(r.altn)]; this.clear(); this.setOrig(o); this.setDest(d); this.altn = x; this.cruise = r.cruiseFt; this.flight = r.flight;
    if (o && (r.depRwy || r.sid)) miss.push(...await this.setDep({ rwy: r.depRwy, sid: r.sid, trans: r.sidTrans }));
    if (d && (r.arrRwy || r.star || r.appr)) miss.push(...await this.setArr({ rwy: r.arrRwy, star: r.star, trans: r.starTrans, appr: r.appr, apprTrans: r.apprTrans }));
    let prev: Fix | null = null; const sidEnd = this.sec.dep[this.sec.dep.length - 1]; if (sidEnd && toFix(sidEnd) && sidEnd.pos) prev = { ident: sidEnd.name, ...sidEnd.pos, icao: sidEnd.leg.fixIcaoStruct, what: '' };
    const L: [Fix, string][] = [];
    for (const p of r.legs) {
      const known = p.lat !== 0 || p.lon !== 0, all = await this.find(p.ident, known ? p : this.here()).catch(() => []), near = known ? all.find((f) => gcDist(f, p) < 3) : all[0], f: Fix | null = near ?? (known ? { ident: p.ident, lat: p.lat, lon: p.lon, icao: null, what: 'POSITION' } : null);
      if (!f) { miss.push(p.ident); prev = null; continue; }
      const via = p.via && p.via !== 'DCT' ? p.via : '';
      if (via && prev?.icao) { const w = await this.airway(prev.icao, via).catch(() => null), W = w?.waypoints ?? [], id = (k: IntersectionFacility): string => k.icaoStruct.ident.trim(), a = W.findIndex((k) => id(k) === prev?.ident), b = W.findIndex((k) => id(k) === f.ident);
        if (a >= 0 && b >= 0 && a !== b) for (const k of a < b ? W.slice(a + 1, b) : W.slice(b + 1, a).reverse()) L.push([{ ident: id(k), lat: k.lat, lon: k.lon, icao: k.icaoStruct, what: 'FIX' }, via]); }
      L.push([f, via]); prev = f;
    }
    this.sec.enr = L.map(([f, via]) => this.point(f, 'enr', via)); this.apply(this.first()); return miss;
  }

  export(): RouteState {
    const id = (a: AirportFacility | null): string => a?.icaoStruct.ident.trim() ?? '';
    return { orig: id(this.orig), dest: id(this.dest), altn: id(this.altn), cruiseFt: this.cruise, flight: this.flight, depRwy: this.dep.rwy, sid: this.dep.sid, sidTrans: this.dep.trans, star: this.arr.star, starTrans: this.arr.trans, arrRwy: this.arr.rwy, appr: this.arr.appr, apprTrans: this.arr.apprTrans, act: this.act,
      legs: this.list.map((i, k) => { const e = this.endOf(k); return { ident: i.name, lat: e?.lat ?? 0, lon: e?.lon ?? 0, via: i.via, phase: i.phase, disc: !!i.gap, fix: !i.gap && (toFix(i) || i.leg.type === LegType.IF), altDesc: i.altDesc, alt1: i.alt1, alt2: i.alt2, spd: i.spd }; }) };
  }
}
