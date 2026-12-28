import { EventBus, FacilityClient, FacilitySearchType, FacilityType, IcaoValue } from '@microsoft/msfs-sdk';
import { cb } from '../breakers';
import { C, Ctx, Unit, line, rad, text, wrap360 } from '../draw';
import { apprName, Dep, Arr, Fix, Fms, gcCourse, gcDist, HoldDef, isHold, Item } from '../fms';
import { fmc } from '../map';
import { crossTrack, powered } from '../nav';
import { RouteBusEvents, RouteLoad } from '../route-bus';
import { Sim } from '../sim';

/** Where the FMC gets its data: the navigation data base, the route planned on the world map, and the bus shared with the EFB. */
export interface NavDb { readonly client: FacilityClient; readonly bus: EventBus; planned(): Promise<Omit<RouteLoad, 'id'> | null> }

const W = 512, ROW = (i: number): number => 33 + i * 74.9;   // line keys sit at these heights of the 372 px page (tools/fmc.mjs)
const ll = (v: number, pos: string, neg: string, n: number): string => {
  const t = Math.round(Math.abs(v) * 600), d = Math.floor(t / 600);
  return `${v < 0 ? neg : pos}${String(d).padStart(n, '0')}\u00b0${((t % 600) / 10).toFixed(1).padStart(4, '0')}`;
};
const hm = (h: number): string => { if (!isFinite(h) || h > 99) return '--+--'; const m = Math.round(h * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}+${String(m % 60).padStart(2, '0')}`; };
const hdg = (d: number): string => String(Math.round(wrap360(d)) % 360 || 360).padStart(3, '0');
const ALT_MARK = { '': '', AT: '', A: 'A', B: 'B', AB: 'A' };
/** Speed and altitude limits of a leg: 220/A7000B9000. */
export const limits = (i: Item): string => `${i.spd ? `${i.spd}/` : ''}${i.altDesc ? (i.altDesc === 'AB' ? `A${Math.min(i.alt1, i.alt2)}B${Math.max(i.alt1, i.alt2)}` : `${ALT_MARK[i.altDesc]}${i.alt1}`) : ''}`;

type Page = 'MENU' | 'INIT' | 'ROUTE' | 'DEP' | 'ARR' | 'LEGS' | 'NAV' | 'HOLD' | 'VNAV' | 'DTO' | 'LIST' | 'SEL' | 'FUEL' | 'PERF' | 'TUNE' | 'MSG';
/** One side of a line; go = what its line key does, with the scratchpad text ('' = empty). */
interface Cell { label?: string; value?: string; color?: string; go?: (s: string) => void }
interface View { title: string; pages: number; rows: [Cell?, Cell?][]; enter?: (s: string) => void; art?: (c: Ctx) => void }
/** A list to pick from, eight a page. */
interface Pick { title: string; items: { text: string; note?: string; on?: boolean; go: () => void }[]; back: Page; none?: () => void }

/**
 * FMC control display unit of the lower centre panel (Universal type, 5 line keys a side): the pages over the route of fms.ts, which the autopilot's LNAV, the EHSI and the MFD follow. Runways, SIDs, STARs,
 * approaches and airways come from the sim's data base; the route can be typed in, or loaded from the EFB or the world map. VNAV is advisory. It also tunes the radios.
 */
export class Fmc implements Unit {
  private page: Page = 'INIT';
  private sub = 0;
  private pad = '';
  private msgs: string[] = [];
  private unread = false;
  private note = '';
  private wrong = false;   // the entry was refused: typing starts a new one, BACK corrects it
  private on = true;
  private bright = 0;
  private core: Fms | null = null;
  private pos: { lat: number; lon: number } | null = null;
  private reserve = 800;
  private readonly desc = { alt: 0, before: 0 };
  private readonly speeds: Record<string, number> = {};
  private busy = false;
  private pick: Pick | null = null;
  private clearing = false;
  private turn: '' | 'L' | 'R' = '';
  private holding: HoldDef & { fix: Item | null } = { fix: null, course: 0, turn: 'R', minutes: 1, miles: 0 };
  private seen = -1; private seenAt = 0; private told = -1; private toldAt = 0; private tod = 0;
  private readonly near: Record<number, { session?: any; found: Map<string, IcaoValue> }> = {};

  constructor(private readonly sim: Sim, private readonly db?: NavDb) {}

  /** The route, made when the unit first runs. */
  get fms(): Fms {
    if (this.core) return this.core; if (!this.db) throw new Error('no data base');
    const f = this.core = new Fms(this.sim, this.db.client, this.db.bus), on = this.db.bus.getSubscriber<RouteBusEvents>(), out = this.db.bus.getPublisher<RouteBusEvents>(); f.onMsg = (s) => this.msg(s);
    on.on('emb120_route_load').handle((r) => { void f.load(r).then((missing) => { this.loaded(missing); out.pub('emb120_route_load_result', { id: r.id, ok: missing.length === 0, missing }, true, false); }, () => out.pub('emb120_route_load_result', { id: r.id, ok: false, missing: ['DATA BASE'] }, true, false)); });
    on.on('emb120_route_get').handle(() => { this.told = -1; this.toldAt = 0; });
    on.on('emb120_vspeeds').handle((v) => { const n: Record<string, number> = { V1: v.v1, VR: v.vr, V2: v.v2, VFS: v.vfs, VREF: v.vref }; for (const k of Object.keys(n)) if (n[k]) this.speeds[k] = Math.round(n[k]); });
    return f;
  }
  private loaded(missing: string[]): void { this.msg(missing.length ? `NOT FOUND: ${missing.slice(0, 2).join(' ')}` : 'ROUTE LOADED'); }

  private gs(): number { return this.sim.get('GROUND VELOCITY', 'knots'); }
  private ete(d: number): number { const g = this.gs(); return g > 30 ? d / g : Infinity; }
  /** True to magnetic, as text. */
  private mag(t: number): string { return hdg(t - this.sim.get('MAGVAR', 'degrees')); }
  private utc(h: number): string { if (!isFinite(h)) return ''; const m = Math.round(this.sim.get('E:ZULU TIME', 'seconds') / 60 + h * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}Z`; }
  private toDest(): number { const f = this.fms; return f.loaded && f.dest && f.last >= f.act ? f.toGo(f.last) : NaN; }

  private msg(s: string): void { this.note = s; this.wrong = /^(INVALID|NOT |.* NOT (AT|ON) )/.test(s); if (this.msgs[0] !== s) { this.msgs = [s, ...this.msgs].slice(0, 4); this.unread = true; } }
  private open(p: Page): void { this.page = p; this.sub = 0; this.note = ''; this.clearing = false; }
  private choose(p: Pick): void { this.pick = p; this.open('SEL'); if (!p.items.length) this.note = 'NONE IN DATA BASE'; else { const k = p.items.findIndex((i) => i.on); if (k > 0) this.sub = Math.floor(k / 8); } }

  /** Runs something that waits for the data base; one at a time. */
  private run<T>(p: Promise<T>, then: (v: T) => void): void { if (this.busy) return; this.busy = true; p.then((v) => { this.busy = false; then(v); }, () => { this.busy = false; this.msg('DATA BASE FAIL'); }); }
  /** The fix meant by an entry; when there are several, a list to choose from, the nearest first. */
  private fix(entry: string, ref: { lat: number; lon: number } | null, put: (f: Fix) => void): void {
    const back = this.page; if (this.busy) return;
    this.run(this.fms.find(entry, ref ?? this.fms.here()), (all) => {
      if (!all.length) { this.msg(/^[A-Z0-9]{1,5}$/.test(entry) ? 'NOT IN DATA BASE' : 'INVALID ENTRY'); return; }
      const done = (f: Fix): void => { this.pad = ''; if (this.page === 'SEL') this.open(back); put(f); }; if (all.length === 1) { done(all[0]); return; }
      const o = ref ?? this.fms.here(); this.choose({ title: `WHICH ${entry}`, back, items: all.map((f) => ({ text: `${f.what}`, note: `${this.mag(gcCourse(o, f))}\u00b0 ${gcDist(o, f).toFixed(0)} NM`, go: () => done(f) })) });
    });
  }
  private port(entry: string, put: (a: any) => void): void { if (!/^[A-Z0-9]{2,5}$/.test(entry)) { this.msg('INVALID ENTRY'); return; } this.run(this.fms.airport(entry), (a) => { if (a) { this.pad = ''; put(a); } else this.msg('NOT IN DATA BASE'); }); }
  /** A number from the scratchpad within limits, or a message. */
  private num(s: string, lo: number, hi: number, put: (v: number) => void): void {
    const v = Number(s.replace(/^FL(\d{2,3})$/, '$100'));
    if (s === '' || !(v >= lo && v <= hi)) { this.msg('INVALID ENTRY'); return; }
    put(v); this.pad = '';
  }

  // ---- procedures ----
  private setDep(d: Dep, next?: () => void): void { this.run(this.fms.setDep(d), (m) => { if (m.length) this.msg(`NOT FOUND: ${m[0]}`); (next ?? (() => this.open('DEP')))(); }); }
  private setArr(a: Arr, next?: () => void): void { this.run(this.fms.setArr(a), (m) => { if (m.length) this.msg(`NOT FOUND: ${m[0]}`); (next ?? (() => this.open('ARR')))(); }); }
  private pickDepRwy(): void {
    const f = this.fms, L = f.runways(f.orig);
    this.choose({ title: `${f.orig?.icaoStruct.ident ?? ''} RUNWAY`, back: 'DEP', items: L.map((r) => { const d = r.designation.padStart(/\D$/.test(r.designation) ? 3 : 2, '0'); return { text: d, note: `${Math.round(r.length)} M`, on: f.dep.rwy === d, go: () => { const keep = f.sids(d).some((p) => p.name.trim() === f.dep.sid); this.setDep({ ...f.dep, rwy: d, ...(keep ? {} : { sid: '', trans: '' }) }, keep || !f.sids(d).length ? undefined : () => this.pickSid()); } }; }) });
  }
  private pickSid(): void {
    const f = this.fms; this.choose({ title: `SID ${f.dep.rwy ? `RW${f.dep.rwy}` : ''}`, back: 'DEP', none: () => this.setDep({ ...f.dep, sid: '', trans: '' }),
      items: f.sids().map((p) => { const n = p.name.trim(); return { text: n, on: f.dep.sid === n, go: () => this.setDep({ ...f.dep, sid: n, trans: '' }, p.enRouteTransitions.length ? () => this.pickSidTrans() : undefined) }; }) });
  }
  private pickSidTrans(): void {
    const f = this.fms, p = f.sids().find((x) => x.name.trim() === f.dep.sid); if (!p) { this.msg('SELECT SID'); return; }
    this.choose({ title: `${f.dep.sid} TRANSITION`, back: 'DEP', none: () => this.setDep({ ...f.dep, trans: '' }), items: p.enRouteTransitions.map((t) => ({ text: t.name.trim(), on: f.dep.trans === t.name.trim(), go: () => this.setDep({ ...f.dep, trans: t.name.trim() }) })) });
  }
  private pickStar(): void {
    const f = this.fms; this.choose({ title: `STAR ${f.arr.rwy ? `RW${f.arr.rwy}` : ''}`, back: 'ARR', none: () => this.setArr({ ...f.arr, star: '', trans: '' }),
      items: f.stars().map((p) => { const n = p.name.trim(); return { text: n, on: f.arr.star === n, go: () => this.setArr({ ...f.arr, star: n, trans: '' }, p.enRouteTransitions.length ? () => this.pickStarTrans() : undefined) }; }) });
  }
  private pickStarTrans(): void {
    const f = this.fms, p = f.stars().find((x) => x.name.trim() === f.arr.star); if (!p) { this.msg('SELECT STAR'); return; }
    this.choose({ title: `${f.arr.star} TRANSITION`, back: 'ARR', none: () => this.setArr({ ...f.arr, trans: '' }), items: p.enRouteTransitions.map((t) => ({ text: t.name.trim(), on: f.arr.trans === t.name.trim(), go: () => this.setArr({ ...f.arr, trans: t.name.trim() }) })) });
  }
  private pickAppr(): void {
    const f = this.fms; this.choose({ title: `${f.dest?.icaoStruct.ident ?? ''} APPROACH`, back: 'ARR', none: () => this.setArr({ ...f.arr, appr: '', apprTrans: '' }),
      items: f.approaches().map((a) => { const n = apprName(a); return { text: n, on: f.arr.appr === n, go: () => this.setArr({ ...f.arr, appr: n, apprTrans: '' }, a.transitions.some((t) => t.name.trim()) ? () => this.pickApprTrans() : undefined) }; }) });
  }
  private pickApprTrans(): void {
    const f = this.fms, a = f.findApproach(f.arr.appr); if (!f.arr.appr || !a) { this.msg('SELECT APPROACH'); return; }
    this.choose({ title: `${f.arr.appr} VIA`, back: 'ARR', none: () => this.setArr({ ...f.arr, apprTrans: '' }), items: a.transitions.filter((t) => t.name.trim()).map((t) => ({ text: t.name.trim(), on: f.arr.apprTrans === t.name.trim(), go: () => this.setArr({ ...f.arr, apprTrans: t.name.trim() }) })) });
  }
  private pickArrRwy(): void {
    const f = this.fms; this.choose({ title: `${f.dest?.icaoStruct.ident ?? ''} RUNWAY`, back: 'ARR', items: f.runways(f.dest).map((r) => { const d = r.designation.padStart(/\D$/.test(r.designation) ? 3 : 2, '0'); return { text: d, note: `${Math.round(r.length)} M`, on: f.arr.rwy === d, go: () => { const a = f.arr.appr && f.approaches(d).some((x) => apprName(x) === f.arr.appr), s = f.stars(d).some((p) => p.name.trim() === f.arr.star); this.setArr({ rwy: d, star: s ? f.arr.star : '', trans: s ? f.arr.trans : '', appr: a ? f.arr.appr : '', apprTrans: a ? f.arr.apprTrans : '' }); } }; }) });
  }
  /** Airways of a fix of the route, then the points of the one chosen: the points up to it go into the route. */
  private pickAirway(entry: string): void {
    const f = this.fms, L = f.list, named = entry ? L.findIndex((i) => i.name === entry && !i.gap) : -1; if (entry && named < 0) { this.msg('NOT IN ROUTE'); return; }
    let k = named; if (k < 0) { k = L.length - 1; while (k > 0 && (L[k].phase !== 'enr' || L[k].gap || isHold(L[k]))) k--; if (k <= 0) { k = L.length - 1; while (k > 0 && (L[k].phase !== 'dep' || L[k].gap)) k--; } }
    const at = L[k]; if (!at) { this.msg('NO ROUTE'); return; } this.pad = '';
    this.run(f.airways(at.leg.fixIcaoStruct), (names) => this.choose({ title: `AIRWAYS AT ${at.name}`, back: 'LIST', items: names.map((n) => ({ text: n, go: () => this.run(f.airway(at.leg.fixIcaoStruct, n), (w) => {
      const P = w?.waypoints ?? [], o = { lat: P[0]?.lat ?? 0, lon: P[0]?.lon ?? 0 }, here = P.findIndex((p) => p.icaoStruct.ident.trim() === at.name);
      this.choose({ title: `${n} EXIT`, back: 'LIST', items: P.filter((_p, i) => i !== here).map((p) => ({ text: p.icaoStruct.ident.trim(), note: `${gcDist(P[here] ?? o, p).toFixed(0)} NM`, go: () => this.run(f.addAirway(f.list.indexOf(at), n, p.icaoStruct.ident.trim()), (bad) => { this.open('LEGS'); if (bad) this.msg(bad); }) })) }); }) })) }));
  }
  private nearest(type: FacilitySearchType, title: string): void {
    const f = this.fms, h = f.here(), N = (this.near[type] ??= { found: new Map() });
    this.run((async () => {
      N.session ??= await f.db.startNearestSearchSessionWithIcaoStructs(type as any); const r = await N.session.searchNearest(h.lat, h.lon, 200 * 1852, 24), key = (i: IcaoValue): string => `${i.type}${i.region}${i.airport}${i.ident}`;
      for (const i of r.removed) N.found.delete(key(i)); for (const i of r.added) N.found.set(key(i), i); const T = type === FacilitySearchType.Airport ? FacilityType.Airport : type === FacilitySearchType.Vor ? FacilityType.VOR : FacilityType.NDB;
      return (await Promise.all([...N.found.values()].map((i) => f.db.tryGetFacility(T, i, 0)))).filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => gcDist(h, a) - gcDist(h, b)).slice(0, 24);
    })(), (L) => this.choose({ title, back: 'LIST', items: L.map((x) => ({ text: x.icaoStruct.ident.trim(), note: `${this.mag(gcCourse(h, x))}\u00b0 ${gcDist(h, x).toFixed(0)} NM`, go: () => { this.pad = x.icaoStruct.ident.trim(); this.note = ''; } })) }));
  }

  /** What an entry on a line of LEGS does: before that leg. */
  private editLeg(k: number, x: string): void {
    const f = this.fms, w = f.list[k]; if (!x) { if (w && !w.gap) this.pad = w.name.replace(/[()]/g, ''); return; }
    if (x === '-') { if (w && f.remove(k)) this.pad = ''; else this.msg('NOT ALLOWED'); return; }
    if (x === '.') { if (w && !w.gap) { f.overfly(w); this.pad = ''; } return; }
    if (x === 'GAP') { if (w && f.addGap(k)) this.pad = ''; else this.msg('NOT ALLOWED'); return; }
    const a = /^([A-Z]{1,2}\d{1,4}[A-Z]?)[/.]([A-Z0-9]{2,5})$/.exec(x);   // an airway and its exit: UZ21/NAXOP
    if (a) { let p = k - 1; while (p > 0 && f.list[p]?.gap) p--; this.run(f.addAirway(p, a[1], a[2]), (bad) => { if (bad) this.msg(bad); else this.pad = ''; }); return; }
    this.fix(x, k > 0 ? f.endOf(k - 1) : null, (p) => { const at = w ? f.list.indexOf(w) : f.list.length; f.insert(at < 0 ? f.list.length : at, [p]); });
  }
  /** 8000 at, A8000 at or above, B8000 at or below, A7000B9000 between, 220/ a speed, 220/A8000 both, - none. */
  private editLimit(i: Item, x: string): void {
    const f = this.fms, bad = (): void => this.msg('INVALID ENTRY'); if (!x) { this.pad = limits(i); return; } if (x === '-') { f.constrain(i, '', 0); f.limit(i, 0); this.pad = ''; return; }
    const m = /^(?:(\d{2,3})\/)?(.*)$/.exec(x) as RegExpExecArray, spd = Number(m[1] ?? 0), alt = (s: string): number => (/^FL/.test(s) ? Number(s.slice(2)) * 100 : Number(s)), q = /^([AB]?)((?:FL)?\d{2,5})(?:B((?:FL)?\d{2,5}))?$/.exec(m[2]);
    if ((m[2] && !q) || (m[1] && (spd < 90 || spd > 300)) || (q && (alt(q[2]) > 32000 || (q[3] && (q[1] !== 'A' || alt(q[3]) <= alt(q[2])))))) { bad(); return; }
    if (spd) f.limit(i, spd); if (q) { if (q[3]) f.constrain(i, 'AB', alt(q[3]), alt(q[2])); else f.constrain(i, q[1] === 'A' ? 'A' : q[1] === 'B' ? 'B' : 'AT', alt(q[2])); } this.pad = '';
  }

  /** The limit that calls for the earliest descent, or the target typed in: where it is, how far, and the way to it. */
  private descent(): { alt: number; dist: number; name: string } | null {
    const f = this.fms, now = this.sim.get('INDICATED ALTITUDE', 'feet'), all = this.toDest(); if (!f.loaded) return null; let best: { alt: number; dist: number; name: string } | null = null, slack = Infinity;
    const take = (alt: number, dist: number, name: string): void => { const s = dist - (now - alt) / 318.4; if (alt < now - 50 && dist > 0 && s < slack) { slack = s; best = { alt, dist, name }; } };
    if (this.desc.alt && isFinite(all)) { take(this.desc.alt, all - this.desc.before, 'TARGET'); return best; }
    for (let i = f.act; i <= f.last; i++) { const w = f.list[i]; if (w.phase === 'dep' || !w.altDesc || w.altDesc === 'A') continue; take(w.alt1, f.toGo(i), w.name); }
    if (!best && f.dest && isFinite(all)) take(Math.round(f.dest.runways[0]?.elevation * 3.28084 / 10) * 10 + 1500 || 1500, all - 5, 'DEST');
    return best;
  }

  // ---- pages ----
  private view(): View {
    const s = this.sim, f = this.fms, L = f.list, G = C.green, Y = C.cyan, box = '\u25a1\u25a1\u25a1\u25a1';
    const lk = (value: string, to: Page): Cell => ({ value, go: () => this.open(to) }), id = (a: { icaoStruct: IcaoValue } | null): string => a?.icaoStruct.ident.trim() ?? '';
    switch (this.page) {
      case 'MENU': return { title: 'INDEX', pages: 2, rows: this.sub === 0
        ? [[lk('<IDENT/POS', 'INIT'), lk('TUNE>', 'TUNE')], [lk('<ROUTE', 'ROUTE'), lk('LEGS>', 'LEGS')], [lk('<DEPART', 'DEP'), lk('ARRIVE>', 'ARR')], [lk('<NAV', 'NAV'), lk('VNAV>', 'VNAV')], [lk('<DIRECT', 'DTO'), lk('LIST>', 'LIST')]]
        : [[lk('<FUEL', 'FUEL'), lk('PERF>', 'PERF')], [{ value: '<HOLDING', go: () => this.openHold() }, lk('MSG>', 'MSG')]] };
      case 'INIT': {
        const p = f.here(), accept = (): void => { this.pos = { lat: p.lat, lon: p.lon }; this.msg('POSITION ACCEPTED'); };
        const z = s.get('E:ZULU TIME', 'seconds'), d2 = (v: number): string => String(Math.floor(v)).padStart(2, '0');
        return { title: 'IDENT / POS INIT', pages: 1, enter: accept, rows: [
          [{ label: 'AIRCRAFT', value: 'EMB-120ER' }, { label: 'ENGINES', value: '2 X PW118' }],
          [{ label: 'NAV DATA', value: 'SIM CURRENT' }, { label: 'UTC', value: `${d2(z / 3600)}:${d2((z / 60) % 60)}:${d2(z % 60)}` }],
          [{ label: 'GPS POSITION', value: `${ll(p.lat, 'N', 'S', 2)} ${ll(p.lon, 'E', 'W', 3)}`, color: G }],
          [{ label: 'FMC POSITION', value: this.pos ? `${ll(this.pos.lat, 'N', 'S', 2)} ${ll(this.pos.lon, 'E', 'W', 3)}` : `${box}${box}${box}`, color: this.pos ? G : C.amber }],
          [lk('<INDEX', 'MENU'), this.pos ? lk('ROUTE>', 'ROUTE') : { value: 'ACCEPT>', color: C.amber, go: accept }]] };
      }
      case 'ROUTE': {
        const put = (k: 'orig' | 'dest' | 'altn') => (x: string): void => {
          if (!x) { const w = f[k]; if (w) this.pad = id(w); return; } if (k === 'altn' && x === '-') { f.setAltn(null); this.pad = ''; return; }
          this.port(x, (a) => { if (k === 'orig') f.setOrig(a); else if (k === 'dest') f.setDest(a); else f.setAltn(a); });
        };
        let total = 0; for (let i = 1; i <= f.last; i++) total += f.length(i);
        if (this.sub === 1) return { title: 'ROUTE', pages: 2, enter: put('altn'), rows: [
          [{ label: 'ALTERNATE', value: f.altn ? id(f.altn) : '----', color: Y, go: put('altn') }, { label: 'DEST TO ALTN', value: f.altn && f.dest ? `${gcDist(f.dest, f.altn).toFixed(0)} NM` : '---' }],
          [{ label: 'ALTN NAME', value: (f.altn?.name ?? '').replace(/^TT:.*/, '').slice(0, 15) || '---' }], [], [], [lk('<INDEX', 'MENU'), lk('LEGS>', 'LEGS')]] };
        return { title: 'ROUTE', pages: 2, enter: (x) => put(f.orig ? 'dest' : 'orig')(x), rows: [
          [{ label: 'ORIGIN', value: f.orig ? id(f.orig) : box, color: f.orig ? G : C.amber, go: put('orig') }, { label: 'DEST', value: f.dest ? id(f.dest) : box, color: f.dest ? G : C.amber, go: put('dest') }],
          [{ label: 'CRUISE ALT', value: f.cruise ? (f.cruise >= 10000 ? `FL${Math.round(f.cruise / 100)}` : `${f.cruise} FT`) : '-----', color: Y, go: (x) => this.num(x, 0, 32000, (v) => { f.cruise = v <= 320 ? v * 100 : v; this.told = -1; }) },
            { label: 'FLIGHT NO', value: f.flight || '-------', color: Y, go: (x) => { f.flight = x.slice(0, 7); this.pad = ''; this.told = -1; } }],
          [{ label: 'DEPART', value: `<${[f.dep.rwy, f.dep.sid].filter(Boolean).join(' ') || '-----'}`, color: f.dep.rwy ? G : C.white, go: () => this.open('DEP') }, { label: 'ARRIVE', value: `${f.arr.appr || f.arr.star || f.arr.rwy || '-----'}>`, color: f.arr.appr || f.arr.star ? G : C.white, go: () => this.open('ARR') }],
          [{ label: 'WORLD MAP ROUTE', value: '<LOAD', go: () => this.load() }, { label: `${L.filter((i) => !i.gap && !i.ppos && i.phase !== 'miss').length} POINTS`, value: `${Math.round(total)} NM` }],
          [this.clearing ? { value: '<CONFIRM CLEAR', color: C.amber, go: () => { f.clear(); this.clearing = false; } } : { value: '<CLEAR', go: () => { this.clearing = L.length > 0; } }, lk('LEGS>', 'LEGS')]] };
      }
      case 'DEP': {
        const p = f.sids().find((x) => x.name.trim() === f.dep.sid), first = f.list.find((i) => i.phase === 'dep' && i.altDesc), need = (go: () => void) => (): void => { if (f.orig) go(); else this.msg('ENTER ORIGIN'); };
        return { title: `DEPART ${id(f.orig)}`, pages: 1, rows: [
          [{ label: 'RUNWAY', value: `<${f.dep.rwy || '---'}`, color: f.dep.rwy ? G : C.amber, go: need(() => this.pickDepRwy()) }, { label: 'FIRST LIMIT', value: first ? limits(first) : '---' }],
          [{ label: `SID (${f.sids().length})`, value: `<${f.dep.sid || '------'}`, color: f.dep.sid ? G : C.white, go: need(() => this.pickSid()) }, { label: 'TRANSITION', value: `${f.dep.trans || (p && !p.enRouteTransitions.length ? 'NONE' : '-----')}>`, color: f.dep.trans ? G : C.white, go: need(() => this.pickSidTrans()) }],
          [{ label: 'POINTS', value: L.filter((i) => i.phase === 'dep' && !i.gap && !i.ppos).slice(1).map((i) => i.name).join(' ').slice(0, 34) || '---', color: C.white }], [],
          [lk('<ROUTE', 'ROUTE'), lk('LEGS>', 'LEGS')]] };
      }
      case 'ARR': {
        const need = (go: () => void) => (): void => { if (f.dest) go(); else this.msg('ENTER DEST'); }, r = f.runways(f.dest).find((x) => x.designation.padStart(/\D$/.test(x.designation) ? 3 : 2, '0') === f.arr.rwy), mhz = r?.ilsFrequency?.freqMHz ?? 0, ils = /^(ILS|LOC)/.test(f.arr.appr) && mhz > 0;
        return { title: `ARRIVE ${id(f.dest)}`, pages: 1, rows: [
          [{ label: 'RUNWAY', value: `<${f.arr.rwy || '---'}`, color: f.arr.rwy ? G : C.white, go: need(() => this.pickArrRwy()) }, ils ? { label: 'ILS TO NAV 1 STBY', value: `${mhz.toFixed(2)}>`, color: Y, go: () => { this.tune('NAV', 1, mhz.toFixed(2)); this.msg('ILS IN NAV 1 STBY'); } } : { label: 'ELEV', value: r ? `${Math.round(r.elevation * 3.28084)} FT` : '---' }],
          [{ label: `STAR (${f.stars().length})`, value: `<${f.arr.star || '------'}`, color: f.arr.star ? G : C.white, go: need(() => this.pickStar()) }, { label: 'TRANSITION', value: `${f.arr.trans || '-----'}>`, color: f.arr.trans ? G : C.white, go: need(() => this.pickStarTrans()) }],
          [{ label: `APPROACH (${f.approaches().length})`, value: `<${f.arr.appr || '------'}`, color: f.arr.appr ? G : C.white, go: need(() => this.pickAppr()) }, { label: 'VIA', value: `${f.arr.apprTrans || '-----'}>`, color: f.arr.apprTrans ? G : C.white, go: need(() => this.pickApprTrans()) }],
          [{ label: 'POINTS', value: L.filter((i) => (i.phase === 'arr' || i.phase === 'app') && !i.ppos).map((i) => i.name).join(' ').slice(0, 34) || '---' }],
          [lk('<ROUTE', 'ROUTE'), lk('LEGS>', 'LEGS')]] };
      }
      case 'SEL': {
        const P = this.pick, n = P?.items.length ?? 0, pages = Math.max(1, Math.ceil(n / 8)), at = Math.min(this.sub, pages - 1) * 8;
        const cell = (k: number, right: boolean): Cell | undefined => { const i = P?.items[at + k]; return i && { label: i.note, value: right ? `${i.text}>` : `<${i.text}`, color: i.on ? C.magenta : G, go: i.go }; };
        return { title: P?.title ?? '', pages, rows: [...[0, 1, 2, 3].map((i): [Cell?, Cell?] => [cell(i, false), cell(i + 4, true)]), [{ value: '<RETURN', go: () => this.open(P?.back ?? 'ROUTE') }, P?.none && { value: 'NONE>', go: P.none }]] };
      }
      case 'LEGS': {
        const first = Math.max(0, f.act - 1), pages = Math.max(1, Math.ceil((L.length - first + 1) / 5)), from = first + Math.min(this.sub, pages - 1) * 5, rows: [Cell?, Cell?][] = [];
        for (let i = from; i < from + 5; i++) {
          const w = L[i]; if (!w) { if (i === L.length) rows.push([{ label: 'ADD', value: '-----', color: Y, go: (x) => { if (x) this.editLeg(i, x); } }]); continue; }
          const on = i === f.act && L.length > 1, col = on ? C.magenta : i < f.act ? C.grey : w.phase === 'miss' ? Y : G, t = f.track(i), d = f.length(i), go = (x: string): void => this.editLeg(i, x);
          if (w.gap) { rows.push([{ label: 'NO LINK - DELETE TO JOIN', value: '*GAP*', color: C.amber, go }]); continue; }
          const via = isHold(w) ? `HOLD ${w.leg.turnDirection === 1 ? 'L' : 'R'}` : w.phase === 'miss' ? 'MISSED' : w.via || (w.fixed ? 'DIRECT' : ''), far = i >= f.act && L.length > 1 ? f.toGo(i) : 0;
          rows.push([{ label: i <= first && !on ? 'FROM' : `${via ? `${via} ` : ''}${t === null ? '---' : hdg(t)}\u00b0 ${d ? `${d.toFixed(d < 10 ? 1 : 0)}NM` : ''}`, value: `${w.name}${w.leg.flyOver ? '*' : ''}`, color: col, go },
            { label: i >= f.act && L.length > 1 ? `${far.toFixed(0)} NM ${this.utc(this.ete(far))}`.trim() : '', value: limits(w) || '-----', color: limits(w) ? (on ? C.magenta : C.white) : C.dim, go: (x) => this.editLimit(w, x) }]);
        }
        return { title: 'LEGS', pages, rows, enter: (x) => { let k = L.findIndex((i, n) => n >= f.act && (i.phase === 'arr' || i.phase === 'app')); if (k < 0) k = L.length; this.editLeg(k, x); } };
      }
      case 'NAV': {
        const own = f.loaded, sims = !own && s.get('GPS IS ACTIVE FLIGHT PLAN', 'bool') > 0, a = own ? f.to : undefined, none = !own && !sims, n = f.nav;
        if (this.sub === 1) { const h = a && isHold(a), next = L[f.act + 1], ahead = !!next && isHold(next); return { title: 'NAV - MANEUVER', pages: 2, rows: [
          [{ value: '<HOLDING', go: () => this.openHold() }, h ? { label: n.suspended ? 'IN HOLDING' : 'LEAVING', value: n.suspended ? 'PROCEED>' : 'HOLD ON>', color: C.amber, go: () => f.proceed(n.suspended) } : ahead ? { label: `HOLDING AT ${next.name}`, value: 'CANCEL HOLD>', go: () => { f.remove(f.act + 1); } } : undefined],
          [lk('<DIRECT', 'DTO'), f.canMiss ? { label: f.missArmed ? 'ARMED' : f.arr.appr, value: 'MISSED APPR>', color: f.missArmed ? G : C.amber, go: () => { f.goMissed(); this.msg('MISSED APPROACH ARMED'); } } : undefined],
          [lk('<DEPART', 'DEP'), lk('ARRIVE>', 'ARR')], [], [lk('<INDEX', 'MENU'), lk('LEGS>', 'LEGS')]] }; }
        const to = a ? a.name : sims ? s.getString('GPS WP NEXT ID') : '', from = own ? f.from?.name ?? '' : sims ? s.getString('GPS WP PREV ID') : '', d = own ? n.dist : s.get('GPS WP DISTANCE', 'nautical miles'), xtk = crossTrack(s), all = this.toDest();
        return { title: own ? (a?.gap ? 'NAV - NEXT LEG UNDEFINED' : `NAV${a?.phase === 'miss' ? ' - MISSED APPROACH' : a?.phase === 'app' ? ` - ${f.arr.appr}` : ''}`) : sims ? 'NAV - SIM FLIGHT PLAN' : 'NAV', pages: 2, rows: [
          [{ label: 'FROM', value: from || '-----' }, { label: 'TO', value: `${to || '-----'}${a && isHold(a) ? ' HOLD' : ''}`, color: C.magenta }],
          [{ label: 'DIST / ETE', value: none ? '---' : `${d.toFixed(1)} ${hm(this.ete(d))}`, color: G }, { label: 'DTK / TRK', value: `${own ? this.mag(n.dtk) : sims ? hdg(s.get('GPS WP DESIRED TRACK', 'degrees')) : '---'}\u00b0 ${hdg(s.get('GPS GROUND MAGNETIC TRACK', 'degrees'))}\u00b0`, color: G }],
          [{ label: 'CROSS TRACK', value: none ? '---' : `${xtk < 0 ? 'L' : 'R'} ${Math.abs(xtk).toFixed(2)} NM` }, { label: 'GS / TAS', value: `${Math.round(this.gs())} ${Math.round(s.get('AIRSPEED TRUE', 'knots'))}`, color: G }],
          [{ label: 'DEST', value: f.dest ? `${id(f.dest)} ${isFinite(all) ? `${all.toFixed(0)} NM` : ''}` : '-----' }, { label: 'DEST ETE / ETA', value: isFinite(all) ? `${hm(this.ete(all))} ${this.utc(this.ete(all))}` : '--+--' }],
          [{ label: 'WIND', value: `${this.mag(s.get('AMBIENT WIND DIRECTION', 'degrees'))}\u00b0/${Math.round(s.get('AMBIENT WIND VELOCITY', 'knots'))}` }, { value: 'MNVR>', go: () => { this.sub = 1; } }]] };
      }
      case 'HOLD': {
        const h = this.holding, k = h.fix ? L.indexOf(h.fix) : -1, off = k < 0 ? 0 : ((f.inbound(k) - h.course) * (h.turn === 'R' ? 1 : -1) + 720) % 360, entry = k < 0 ? '---' : off <= 110 || off >= 290 ? 'DIRECT' : off < 180 ? 'TEARDROP' : 'PARALLEL';
        const setFix = (x: string): void => { const i = L.findIndex((w, n) => n >= f.act && !w.gap && w.name === x); if (!x) { this.openHold(); return; } if (i < 0) { this.msg('NOT IN ROUTE'); return; } h.fix = L[i]; h.course = Math.round(f.inbound(i)) % 360 || 360; this.pad = ''; };
        const arm = (): void => { if (k < 0) { this.msg('ENTER FIX'); return; } if (f.hold(k, { ...h })) { this.open('LEGS'); this.msg('HOLD ARMED'); } else this.msg('NOT ALLOWED'); };
        return { title: 'HOLDING', pages: 1, enter: setFix, art: (c) => drawHold(c, 256, 243, h.course, h.turn), rows: [
          [{ label: 'FIX', value: h.fix?.name ?? box, color: h.fix ? G : C.amber, go: setFix }, { label: 'INBOUND COURSE', value: `${hdg(h.course)}\u00b0`, color: Y, go: (x) => this.num(x, 1, 360, (v) => { h.course = v; }) }],
          [{ label: 'TURN', value: h.turn === 'R' ? '<RIGHT' : '<LEFT', color: Y, go: () => { h.turn = h.turn === 'R' ? 'L' : 'R'; } }, { label: 'ENTRY', value: entry }],
          [{ label: 'TIME', value: h.miles ? '---' : `${h.minutes.toFixed(1)} MIN`, color: Y, go: (x) => this.num(x, 0.5, 9, (v) => { h.minutes = v; h.miles = 0; }) }, { label: 'LEG DIST', value: h.miles ? `${h.miles.toFixed(1)} NM` : '---', color: Y, go: (x) => this.num(x, 0, 30, (v) => { h.miles = v; }) }],
          [], [lk('<NAV', 'NAV'), { value: 'ARM HOLD>', color: C.amber, go: arm }]] };
      }
      case 'VNAV': {
        const alt = s.get('INDICATED ALTITUDE', 'feet'), t = this.descent(), g = this.gs(), drop = t ? alt - t.alt : 0, need = drop / 318.4, D = t?.dist ?? 0, vs = t && g > 30 ? `${-Math.round(drop / ((D / g) * 60) / 10) * 10} FPM` : '---';   // 3 deg = 318 ft/NM
        const lim = L.slice(f.act, f.last + 1).find((i) => limits(i));
        return { title: 'VNAV - ADVISORY', pages: 1, rows: [
          [{ label: 'TARGET ALT', value: this.desc.alt ? `${this.desc.alt} FT` : 'AUTO', color: Y, go: (x) => { if (x === '-') { this.desc.alt = 0; this.pad = ''; } else this.num(x, 0, 32000, (v) => { this.desc.alt = v; }); } }, { label: 'NM BEFORE DEST', value: `${this.desc.before}`, color: Y, go: (x) => this.num(x, 0, 200, (v) => { this.desc.before = v; }) }],
          [{ label: 'DESCEND TO', value: t ? `${t.alt} FT` : '---', color: G }, { label: t ? `AT ${t.name}` : 'AT', value: t ? `${D.toFixed(0)} NM` : '---', color: G }],
          [{ label: 'TOP OF DESCENT 3\u00b0', value: !t ? '---' : D > need ? `IN ${(D - need).toFixed(1)} NM` : 'PASSED', color: t && D <= need ? C.amber : G }, { label: 'VS NOW', value: vs, color: G }],
          [{ label: 'NEXT LIMIT', value: lim ? `${lim.name} ${limits(lim)}` : '---' }], [lk('<INDEX', 'MENU'), lk('NAV>', 'NAV')]] };
      }
      case 'DTO': {
        const next = L.map((w, i): [Item, number] => [w, i]).filter(([w, i]) => i >= Math.max(1, f.act) && !w.gap && !isHold(w) && f.endOf(i) && !/^\(/.test(w.name)), pages = Math.max(1, Math.ceil(next.length / 4)), at = Math.min(this.sub, pages - 1) * 4, h = f.here();
        const rows: [Cell?, Cell?][] = [[{ label: 'DIRECT TO', value: '-----', color: Y, go: (x) => { if (x) this.direct(x); } }, { label: 'TURN', value: `${{ '': 'AUTO', L: 'LEFT', R: 'RIGHT' }[this.turn]}>`, color: Y, go: () => { this.turn = this.turn === '' ? 'L' : this.turn === 'L' ? 'R' : ''; } }]];
        for (const [w, i] of next.slice(at, at + 4)) { const e = f.endOf(i) as { lat: number; lon: number }; rows.push([{ label: `${this.mag(gcCourse(h, e))}\u00b0 ${gcDist(h, e).toFixed(1)} NM`, value: `<${w.name}`, color: i === f.act ? C.magenta : G, go: (x) => this.goTo(i, x) }, L[i - 1]?.gap ? undefined : { label: `FROM ${L[i - 1]?.name ?? ''}`, value: 'FLY LEG>', go: () => { if (f.activate(i)) this.open('NAV'); } }]); }
        return { title: 'DIRECT TO', pages, rows, enter: (x) => this.direct(x) };
      }
      case 'LIST': return { title: 'LIST', pages: 1, enter: (x) => this.pickAirway(x), rows: [
        [{ value: '<AIRWAYS', go: (x) => this.pickAirway(x) }, { value: 'ROUTE POINTS>', go: () => this.choose({ title: 'ROUTE POINTS', back: 'LIST', items: L.filter((w) => !w.gap && !w.ppos && !isHold(w) && !/^\(/.test(w.name)).map((w) => ({ text: w.name, note: w.via, go: () => { this.pad = w.name; } })) }) }],
        [{ value: '<NEAR AIRPORTS', go: () => this.nearest(FacilitySearchType.Airport, 'NEAREST AIRPORTS') }, { value: 'NEAR VOR>', go: () => this.nearest(FacilitySearchType.Vor, 'NEAREST VOR') }],
        [undefined, { value: 'NEAR NDB>', go: () => this.nearest(FacilitySearchType.Ndb, 'NEAREST NDB') }], [], [lk('<INDEX', 'MENU'), lk('LEGS>', 'LEGS')]] };
      case 'FUEL': {
        const lb = s.get('FUEL WEIGHT PER GALLON', 'pounds') || 6.7, l = s.get('FUEL LEFT QUANTITY', 'gallons') * lb, q = s.get('FUEL RIGHT QUANTITY', 'gallons') * lb;
        const f1 = s.get('TURB ENG FUEL FLOW PPH:1', 'pounds per hour'), f2 = s.get('TURB ENG FUEL FLOW PPH:2', 'pounds per hour'), ff = f1 + f2, all = this.toDest();
        const end = ff > 20 ? (l + q) / ff : Infinity, at = l + q - ff * (isFinite(all) ? this.ete(all) : Infinity), lbs = (v: number): string => `${Math.round(v / 10) * 10}`;
        return { title: 'FUEL - LB', pages: 1, rows: [
          [{ label: 'LEFT', value: lbs(l), color: G }, { label: 'RIGHT', value: lbs(q), color: G }],
          [{ label: 'TOTAL', value: lbs(l + q), color: G }, { label: 'FLOW 1 / 2 PPH', value: `${lbs(f1)} ${lbs(f2)}`, color: G }],
          [{ label: 'ENDURANCE', value: hm(end) }, { label: 'RANGE', value: isFinite(end) && this.gs() > 30 ? `${Math.round(end * this.gs())} NM` : '---' }],
          [{ label: 'RESERVE', value: `${this.reserve}`, color: Y, go: (x) => this.num(x, 0, 5700, (v) => { this.reserve = v; }) }, { label: 'AT DEST', value: isFinite(at) ? lbs(at) : '---', color: isFinite(at) && at < this.reserve ? C.amber : G }],
          [lk('<INDEX', 'MENU'), lk('PERF>', 'PERF')]] };
      }
      case 'PERF': {
        const gw = s.get('TOTAL WEIGHT', 'pounds'), fu = s.get('FUEL TOTAL QUANTITY WEIGHT', 'pounds'), ten = (v: number): string => `${Math.round(v / 10) * 10}`;
        const v = (k: string): Cell => ({ label: k, value: this.speeds[k] ? `${this.speeds[k]} KT` : '---', color: Y, go: (x) => this.num(x, 60, 250, (n) => { this.speeds[k] = n; }) });
        return { title: 'PERFORMANCE', pages: 1, rows: [
          [{ label: 'GROSS WT LB', value: ten(gw), color: G }, { label: 'ZERO FUEL WT', value: ten(gw - fu), color: G }],
          [v('V1'), v('VR')], [v('V2'), v('VFS')], [v('VREF'), { label: 'OAT / PRESS ALT', value: `${Math.round(s.get('AMBIENT TEMPERATURE', 'celsius'))}\u00b0C ${ten(s.get('PRESSURE ALTITUDE', 'feet'))}` }],
          [lk('<INDEX', 'MENU'), lk('FUEL>', 'FUEL')]] };
      }
      case 'TUNE': {
        const row = (n: 'COM' | 'NAV', i: number): [Cell, Cell] => {
          const q = (k: string): string => s.get(`${n} ${k} FREQUENCY:${i}`, 'MHz').toFixed(n === 'COM' ? 3 : 2);
          const swap = n === 'NAV' ? `NAV${i}_RADIO_SWAP` : i === 1 ? 'COM_STBY_RADIO_SWAP' : 'COM2_RADIO_SWAP';
          return [{ label: `${n} ${i} - SWAP`, value: `<${q('ACTIVE')}`, color: G, go: () => s.key(swap) }, { label: 'STANDBY', value: q('STANDBY'), color: Y, go: (x) => this.tune(n, i, x) }];
        };
        const code = (x: string): void => { if (/^[0-7]{4}$/.test(x)) { s.key('XPNDR_SET', parseInt(x, 16)); this.pad = ''; } else this.msg('INVALID ENTRY'); };   // the event takes BCD
        return { title: 'TUNE', pages: 1, enter: (x) => this.tune('COM', 1, x), rows: [row('COM', 1), row('COM', 2), row('NAV', 1), row('NAV', 2),
          [{ label: 'ATC CODE', value: String(Math.round(s.get('TRANSPONDER CODE:1', 'number'))).padStart(4, '0'), color: Y, go: code }, lk('INDEX>', 'MENU')]] };
      }
      case 'MSG': return { title: 'MESSAGES', pages: 1, rows: [
        ...[0, 1, 2, 3].map((i): [Cell?, Cell?] => [this.msgs[i] ? { value: this.msgs[i], color: C.amber } : i ? undefined : { value: 'NO MESSAGES' }]),
        [{ value: '<CLEAR', go: () => { this.msgs = []; } }, lk('INDEX>', 'MENU')]] };
    }
  }

  private load(): void { if (this.db && !this.busy) this.run(this.db.planned().then((r) => (r ? this.fms.load(r) : null)), (m) => { if (m) this.loaded(m); else this.msg('NO ROUTE ON WORLD MAP'); }); }
  private openHold(): void {
    const f = this.fms, L = f.list; let k = f.act; while (k < L.length && (L[k].gap || isHold(L[k]) || /^\(/.test(L[k].name))) k++; this.open('HOLD'); const w = f.loaded ? L[k] : undefined;
    this.holding.fix = w ?? null; if (w) this.holding.course = Math.round(f.inbound(k)) % 360 || 360;
  }
  /** Direct to a leg of the route; with a course in the scratchpad, along that course to it. */
  private goTo(i: number, x: string): void {
    const crs = /^\d{1,3}$/.test(x) ? Number(x) : NaN; if (x && !(crs >= 1 && crs <= 360)) { this.msg('INVALID ENTRY'); return; }
    if (this.fms.direct(i, this.turn, x ? crs : undefined)) { this.pad = ''; this.turn = ''; this.open('NAV'); } else this.msg('NOT ALLOWED');
  }
  private direct(x: string): void {
    const f = this.fms, i = f.list.findIndex((w, k) => k >= Math.max(1, f.act) && !w.gap && !isHold(w) && w.name === x); if (i >= 0) { this.pad = ''; this.goTo(i, ''); return; }
    this.fix(x, null, (p) => { const n = f.insert(Math.max(f.act, 0), [p])[0]; this.goTo(f.list.indexOf(n), ''); });
  }
  /** 1182, 11825, 118.25 or 118.255 to the standby side. */
  private tune(n: 'COM' | 'NAV', i: number, x: string): void {
    const d = x.replace('.', ''), mhz = /^\d{4,6}$/.test(d) ? Number(d) / 10 ** (d.length - 3) : 0;
    if (n === 'COM' ? mhz < 118 || mhz >= 137 : mhz < 108 || mhz >= 118) { this.msg('INVALID ENTRY'); return; }
    this.sim.key(n === 'NAV' ? `NAV${i}_STBY_SET_HZ` : i === 1 ? 'COM_STBY_RADIO_SET_HZ' : 'COM2_STBY_RADIO_SET_HZ', Math.round(mhz * 1e6)); this.pad = '';
  }

  // ---- input ----
  private get dark(): boolean { return !this.on || !powered(this.sim, 'radio') || cb(this.sim, 'J18', 'J26'); }
  /** A key of the keyboard or a line key: the id in tools/fmc.mjs. */
  public key(id: string): void {
    if (id === 'PWR') { this.on = !this.on; return; }
    if (this.dark) return;
    const open: Record<string, Page> = { DATA: 'INIT', NAV: 'NAV', VNAV: 'VNAV', DTO: 'DTO', LIST: 'LIST', FUEL: 'FUEL', TUNE: 'TUNE', PERF: 'PERF', MENU: 'MENU', MSG: 'MSG' };
    const sign: Record<string, string> = { HASH: '/', STAR: '.', SP: ' ', SIGN: '-' };
    if (open[id]) { if (id === 'NAV' && this.page === 'NAV') { this.sub = (this.sub + 1) % 2; return; } this.open(open[id]); if (id === 'MSG') this.unread = false; return; }
    if (id === 'FPL') { this.open(this.page === 'ROUTE' ? 'LEGS' : 'ROUTE'); return; }
    if (id === 'DIM') { this.bright = (this.bright + 1) % 3; return; }
    if (id === 'BACK') { this.wrong = false; if (this.note) this.note = ''; else if (this.pad) this.pad = this.pad.slice(0, -1); else if (this.page === 'SEL' && this.pick) this.open(this.pick.back); return; }
    const c = sign[id] ?? (/^[A-Z0-9]$/.test(id) ? id : '');
    if (c) { if (this.wrong) this.pad = ''; this.wrong = false; this.note = ''; if (this.pad.length < 17) this.pad += c; return; }
    const v = this.view(), at = Math.min(this.sub, v.pages - 1);
    if (id === 'NEXT') this.sub = (at + 1) % v.pages;
    if (id === 'PREV') this.sub = (at + v.pages - 1) % v.pages;
    if (id === 'ENTER' && v.enter && (this.pad || this.page === 'INIT')) { this.note = ''; v.enter(this.pad.trim()); }
    const k = /^LSK_([LR])([1-5])$/.exec(id), cell = k ? v.rows[Number(k[2]) - 1]?.[k[1] === 'L' ? 0 : 1] : undefined;
    if (cell?.go) { this.note = ''; cell.go(this.pad.trim()); }
  }

  /** Touching a line on the glass works like its line key. */
  public click(x: number, y: number): void {
    const i = Math.round((y - ROW(0) - 8) / 74.9);
    if (i >= 0 && i < 5) this.key(`LSK_${x < W / 2 ? 'L' : 'R'}${i + 1}`);
  }

  /** Tells the maps and the EFB about the route when it has changed. */
  private tell(now: number): void {
    const f = this.fms; if (f.version !== this.seen && now - this.seenAt > 500) {
      this.seen = f.version; this.seenAt = now; fmc.path = f.loaded ? f.path(8) : [];
      fmc.pts = f.loaded ? f.list.slice(f.act, Math.max(f.last, f.act) + 1).map((w, k) => ({ ident: w.gap ? '' : w.name.replace(/[()]/g, ''), ...(f.endOf(f.act + k) ?? { lat: 0, lon: 0 }) })).filter((p) => p.ident && (p.lat || p.lon)) : [];
    }
    if (f.version !== this.told && now - this.toldAt > 1000) { this.told = f.version; this.toldAt = now; this.db?.bus.getPublisher<RouteBusEvents>().pub('emb120_route', f.export(), true, true); }
    const t = f.loaded && this.sim.get('SIM ON GROUND', 'bool') <= 0 ? this.descent() : null, left = t ? t.dist - (this.sim.get('INDICATED ALTITUDE', 'feet') - t.alt) / 318.4 : 0;   // told once, two miles before
    if (t && left < 2 && this.tod >= 2 && Math.abs(this.sim.get('VERTICAL SPEED', 'feet per minute')) < 300) this.msg('TOP OF DESCENT'); this.tod = left;
  }

  public draw(ctx: Ctx, w: number, h: number): void {
    ctx.fillStyle = '#020303'; ctx.fillRect(0, 0, w, h); const now = this.sim.now();
    if (this.dark) { fmc.msg = false; if (this.core) this.core.step(now, false); return; }
    this.fms.step(now, true); this.tell(now); fmc.msg = this.unread;   // for the MSG annunciator of the EHSI
    const v = this.view();
    ctx.save(); ctx.globalAlpha = [1, 0.7, 0.4][this.bright];
    text(ctx, v.title, W / 2, 11, C.cyan, 18, 'center'); text(ctx, `${Math.min(this.sub, v.pages - 1) + 1}/${v.pages}`, W - 10, 11, C.white, 15, 'right');
    if (this.unread) text(ctx, 'MSG', 10, 11, C.amber, 15); v.art?.(ctx);
    v.rows.forEach((r, i) => r.forEach((c, k) => {
      if (!c) return;
      const x = k ? W - 10 : 10, al = k ? 'right' : 'left', y = ROW(i), other = r[1 - k]?.value ?? '', room = Math.max(9, 28 - other.length), n = c.value?.length ?? 0;   // a long value takes smaller letters rather than running into the other column or, on the last line, under the scratchpad
      if (c.label) text(ctx, c.label, x, y - 2, C.white, 17, al, 'normal');
      if (c.value) text(ctx, c.value, x, y + (c.label ? 21 : 10), c.color ?? C.white, i === 4 ? Math.min(30, Math.floor(128 / n / 0.55)) : n <= 13 && n <= room ? 30 : Math.max(17, Math.min(26, Math.floor((other ? 246 : 492) / n / 0.56))), al);
    }));
    const say = this.busy ? 'SEARCHING' : this.note;
    ctx.fillStyle = '#16211c'; ctx.fillRect(136, 347, 240, 24);
    if (say) text(ctx, say, W / 2, 359, C.amber, say.length > 19 ? 15 : 20, 'center'); else text(ctx, `${this.pad}${now % 1000 < 500 ? '_' : ''}`, 142, 359, C.white, 20);
    ctx.restore();
  }
}

/** The holding pattern, north up: the inbound leg ends at the star. */
function drawHold(c: Ctx, x: number, y: number, course: number, turn: 'L' | 'R'): void {
  const r = 16, l = 44, s = turn === 'R' ? 1 : -1; c.save(); c.translate(x, y); c.rotate(rad(course)); c.strokeStyle = C.green; c.lineWidth = 2; c.beginPath();
  c.moveTo(0, l / 2); c.lineTo(0, -l / 2); c.arc(s * r, -l / 2, r, s > 0 ? Math.PI : 0, s > 0 ? 0 : Math.PI, s < 0); c.lineTo(s * 2 * r, l / 2); c.arc(s * r, l / 2, r, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : 0, s < 0); c.stroke();
  line(c, -5, 6, 0, -4, C.green, 2); line(c, 5, 6, 0, -4, C.green, 2); c.fillStyle = C.magenta; c.beginPath(); c.arc(0, -l / 2, 4, 0, 7); c.fill(); c.restore();
}
