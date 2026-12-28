import { EMERGENCY, NORMAL } from '../units/checklists';
import { readTorquePct } from '../units/eng';
import type { RouteState } from '../route-bus';
import { Sim } from '../sim';
import { Balance, balance, descentNm, gc, kgOf, lbOf, pressureAlt, windOn } from './calc';
import { BALANCE, LIMIT } from './data';
import { measured } from './measured';
import { Ofp, OfpError } from './ofp';
import { AirportInfo, Chart, ChartGroup, ChartPage, ChartProvider, Metar, Runway, Services, within } from './services';

export type Screen = 'now' | 'flight' | 'charts' | 'perf' | 'load' | 'lists' | 'tables' | 'ground' | 'sys' | 'set';
export const PHASES = ['prep', 'board', 'out', 'fly', 'down', 'in'] as const;
export type Phase = (typeof PHASES)[number];
export type Lang = 'pt' | 'en';

/** What the pilot chose and stays from one flight to the next. */
interface Settings { theme: 'day' | 'night'; autoNight: boolean; unit: 'kg' | 'lb'; lang: Lang; user: string; autoPhase: boolean; todWarn: boolean; autoTick: boolean; gsx: boolean; dim: number; realTime: boolean }
const DEFAULTS: Settings = { theme: 'day', autoNight: true, unit: 'kg', lang: 'pt', user: '', autoPhase: true, todWarn: true, autoTick: true, gsx: true, dim: 0, realTime: true };

/** The aircraft as read four times a second. */
export interface Live {
  ground: boolean; gs: number; ias: number; alt: number; vs: number; lat: number; lon: number; hdg: number; utc: number; sim: number; tod: number;
  run: boolean[]; fuel: number; st: number[]; weight: number; mac: number; brake: boolean; oat: number; qnh: number; windDir: number; windKt: number; reg: string;
}

/** The on-screen keyboard: `num` shows digits only. */
export interface Keys { title: string; value: string; num: boolean; done: (v: string) => void }
export interface Ask { text: string; yes: string; go: () => void }

export const RATE = { pax: 5, off: 8, bagKg: 150, fuelKg: 320 };   // passengers and kilograms a minute, at a small stand with one truck
const SEATS = 30, STOP_KT = 0.5;
/** Seat 0..29 = row * 3 + column (A alone, then B and C across the aisle) to payload station 1-based. */
export const stationOf = (seat: number): number => { const r = Math.floor(seat / 3); return r < 3 ? 4 : r < 7 ? 5 : 6; };

export class App {
  public readonly set: Settings;
  public screen: Screen = 'now';
  public phase: Phase = 'prep';
  public live!: Live;
  public keys: Keys | null = null;
  public ask: Ask | null = null;
  /** Message at the foot of the screen and when it goes. */
  public note: { text: string; warn: boolean; until: number } | null = null;

  // flight
  public ofp: Ofp | null = null; public ofpBusy = false; public ofpPage = -1; public ofpScroll = 0;
  public orig: AirportInfo | null = null; public dest: AirportInfo | null = null; public altn: AirportInfo | null = null;
  public metar: Record<string, Metar | null> = {};
  public fmc: RouteState | null = null; public sent: 'no' | 'wait' | 'ok' | 'part' | 'mute' = 'no'; public missing: string[] = [];
  public rwyDep = ''; public rwyArr = '';
  /** Typed speeds, kept by weight in steps of 250 kg: "to" and "ld" + kg. */
  public speeds: Record<string, Record<string, number>>;
  public perfTab: 'to' | 'des' | 'ld' = 'to';
  public over: Record<string, number> = {};   // figures typed over the sim's on the performance screen
  public offAt = 0; public offFuel = 0; public onAt = 0; public touch = NaN; private wasGround = true; private warned = false;

  // charts
  public ch = { apt: '', group: 'apt' as ChartGroup, from: 'LIDO' as ChartProvider, list: [] as Chart[], state: 'idle' as 'idle' | 'busy' | 'ok' | 'none' | 'fail', open: null as Chart | null, pages: [] as ChartPage[], page: 0,
    src: '', zoom: 1, x: 0, y: 0, follow: false, full: false, map: false, nm: 20, draw: false, first: 0, night: true };
  public pins: { apt: string; c: Chart }[] = [];
  /** Lines drawn on a chart, by page, in fractions of it. */
  public ink: Record<string, [number, number][][]> = {};
  private asked = 0;

  // weights: what the pilot wants on board
  public seats: boolean[] = Array(SEATS).fill(true); public bagRear = 600; public bagFwd = 100; public fuelWant = 0;
  public loading: { pax: boolean; fuel: boolean } = { pax: false, fuel: false };
  private aboard: boolean[] = Array(SEATS).fill(true); private carry = 0; private paxLb = BALANCE.paxLb; private lastSim = -1;

  // checklists: "n0:3" = normal list 0, item 3
  public list = { emerg: false, i: 0, page: 0 }; public ticks: Record<string, boolean> = {};
  public table = 'eng'; public tv: Record<string, number> = { nose: 45, stick: 3, read: 3, nm: 300, pay: 2500, fl: 250, zoom: 0 };
  public push: '' | 'back' | 'left' | 'right' = '';
  private nextWx = 0; private nextNear = 0; private nearest = '';

  constructor(public readonly sim: Sim, public readonly sv: Services) {
    this.set = { ...DEFAULTS, ...this.read<Partial<Settings>>('SET', {}) };
    this.speeds = this.read('SPD', {}); this.pins = this.read('PINS', []);
    this.sample(); this.syncLoad();
    sv.onRoute((r) => { this.fmc = r; }); sv.askRoute();
    sv.onRouteResult((r) => { if (r.id !== this.asked) return; this.missing = r.missing; this.sent = r.ok && !r.missing.length ? 'ok' : 'part'; });
    // a tablet started in flight, or on the ground with the engines running, begins at that phase
    this.phase = !this.live.ground ? 'fly' : this.live.run.some(Boolean) ? 'out' : 'prep'; this.wasGround = this.live.ground;
    if (!this.live.ground) { this.offAt = this.live.sim; this.offFuel = this.live.fuel; }
  }

  // ---- words and numbers ----
  public t = (pt: string, en: string): string => (this.set.lang === 'pt' ? pt : en);
  /** 12345 as 12.345 or 12,345. */
  public n = (v: number, d = 0): string => {
    if (!isFinite(v)) return '---';
    const [a, b] = Math.abs(v).toFixed(d).split('.'), pt = this.set.lang === 'pt', s = a.replace(/\B(?=(\d{3})+$)/g, pt ? '.' : ',');
    return (v < 0 && Number(v.toFixed(d)) !== 0 ? '-' : '') + s + (b ? (pt ? ',' : '.') + b : '');
  };
  /** Pounds in the chosen unit, to 10. */
  public w = (lb: number, unit = true): string => this.n(Math.round((this.set.unit === 'kg' ? kgOf(lb) : lb) / 10) * 10) + (unit ? ' ' + this.set.unit : '');
  public hm = (s: number): string => { const m = Math.max(0, Math.floor(s / 60)); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  public tell(text: string, warn = false): void { this.note = { text, warn, until: this.sim.now() + (warn ? 9000 : 5000) }; }

  private read<T>(k: string, d: T): T { try { const s = this.sv.load('EMB120_EFB_' + k); return s ? (JSON.parse(s) as T) : d; } catch { return d; } }
  private write(k: string, v: unknown): void { this.sv.save('EMB120_EFB_' + k, JSON.stringify(v)); }
  public change<K extends keyof Settings>(k: K, v: Settings[K]): void { this.set[k] = v; this.write('SET', this.set); }
  public go(s: Screen): void {
    this.screen = s; this.ch.full = false;
    if (s === 'charts' && !this.ch.apt) void this.openAirport(this.live.ground && this.phase !== 'in' ? this.orig?.id ?? this.nearest : this.dest?.id ?? this.nearest);
  }

  // ---- the aircraft ----
  private sample(): void {
    const s = this.sim, on = (n: string): boolean => s.get(n, 'bool') > 0;
    this.live = {
      ground: on('SIM ON GROUND'), gs: s.get('GROUND VELOCITY', 'knots'), ias: s.get('AIRSPEED INDICATED', 'knots'), alt: s.get('INDICATED ALTITUDE', 'feet'), vs: s.get('VERTICAL SPEED', 'feet per minute'),
      lat: s.get('PLANE LATITUDE', 'degrees'), lon: s.get('PLANE LONGITUDE', 'degrees'), hdg: s.get('PLANE HEADING DEGREES TRUE', 'degrees'), utc: s.get('E:ZULU TIME', 'seconds'), sim: s.get('E:SIMULATION TIME', 'seconds'),
      tod: s.get('E:TIME OF DAY', 'enum'), run: [1, 2].map((i) => on(`GENERAL ENG COMBUSTION:${i}`)), fuel: this.fuelLb(), st: BALANCE.arm.map((_, i) => s.get(`PAYLOAD STATION WEIGHT:${i + 1}`, 'pounds')),
      weight: s.get('TOTAL WEIGHT', 'pounds'), mac: s.get('CG PERCENT', 'percent'), brake: on('BRAKE PARKING POSITION'), oat: s.get('AMBIENT TEMPERATURE', 'celsius'), qnh: s.get('SEA LEVEL PRESSURE', 'millibars') || 1013.25,
      windDir: s.get('AMBIENT WIND DIRECTION', 'degrees'), windKt: s.get('AMBIENT WIND VELOCITY', 'knots'), reg: s.getString('ATC ID') || 'PT-SLE',
    };
  }
  private perGal(): number { return this.sim.get('FUEL WEIGHT PER GALLON', 'pounds') || 6.7; }
  private fuelLb(): number { return (this.sim.get('FUELSYSTEM TANK QUANTITY:1', 'gallons') + this.sim.get('FUELSYSTEM TANK QUANTITY:2', 'gallons')) * this.perGal(); }
  public get still(): boolean { return this.live.ground && this.live.gs < STOP_KT; }

  /** Four times a second. */
  public poll(): void {
    const was = this.live; this.sample();
    const l = this.live, now = this.sim.now();
    if (this.note && now > this.note.until) this.note = null;
    if (this.set.autoNight && was.tod !== l.tod) this.set.theme = l.tod === 1 ? 'day' : 'night';
    this.load(this.lastSim < 0 ? 0 : Math.max(0, Math.min(5, l.sim - this.lastSim))); this.lastSim = l.sim;
    if (this.wasGround && !l.ground) { this.offAt = l.sim; this.offFuel = l.fuel; this.onAt = 0; this.warned = false; }
    if (!this.wasGround && l.ground) { this.onAt = l.sim; this.touch = this.sim.get('PLANE TOUCHDOWN NORMAL VELOCITY', 'feet per second') * 60; }
    this.wasGround = l.ground;
    if (this.set.autoPhase) this.follow();
    const d = this.toDest(), tod = this.tod();
    if (this.set.todWarn && !this.warned && !l.ground && this.phase === 'fly' && d > 0 && tod > 0 && d < tod + 5 && l.alt > 8000 && l.vs > -300) { this.warned = true; this.tell(this.t('Descida em 5 NM. Prepare a aproximação.', 'Descent in 5 NM. Prepare the approach.'), true); }
    if (this.push && (!this.pushing() || !l.ground)) this.push = '';
    if (now > this.nextNear) { this.nextNear = now + 60000; this.locate(); }
    if (now > this.nextWx) { this.nextWx = now + 120000; this.weather(); }
    this.sv.map.awake(this.screen === 'charts' && this.ch.map);
  }

  /** The phase follows what the aircraft does, and only forward, except after a new departure. */
  private follow(): void {
    const l = this.live, run = l.run.some(Boolean), p = this.phase, d = this.toDest(), tod = this.tod();
    let n: Phase = p;
    if (!l.ground) { if (p !== 'down') n = (tod > 0 && d > 0 && d < tod + 1 && (l.vs < -300 || this.offAt + 600 < l.sim)) || (l.vs < -700 && l.sim - this.offAt > 600) ? 'down' : 'fly'; }
    else if (p === 'fly' || p === 'down') n = 'in';
    else if ((p === 'prep' || p === 'board') && (run || this.pushing())) n = 'out';
    else if (p === 'prep' && (this.loading.pax || this.loading.fuel)) n = 'board';
    if (n !== p) { this.phase = n; }
  }
  /** A tap on a phase; the last one, once at rest, starts a new flight. */
  public pick(p: Phase): void { this.phase = p; this.screen = 'now'; }

  // ---- places ----
  private locate(): void {
    void this.sv.nearest(this.live.lat, this.live.lon).then((id) => { this.nearest = id ?? ''; if (id && this.live.ground && !this.ofp && !this.orig) void this.airport(id, 'orig'); }, () => { /* tried again in a minute */ });
  }
  public async airport(id: string, as: 'orig' | 'dest' | 'altn'): Promise<void> {
    if (!id) { this[as] = null; return; }
    const a = await within(this.sv.airport(id)).catch(() => null);
    if (!a) { this.tell(this.t(`${id} não está no banco do simulador`, `${id} is not in the sim's database`), true); return; }
    this[as] = a; void this.wx(id);
  }
  private async wx(id: string): Promise<void> { this.metar[id] = await within(this.sv.metar(id)).catch(() => this.metar[id] ?? null); }
  private weather(): void { for (const a of [this.orig, this.dest, this.altn]) if (a) void this.wx(a.id); }
  /** The runway chosen, else the plan's, else the one most into the wind among the paved ones. */
  public runway(which: 'dep' | 'arr'): Runway | null {
    const a = which === 'dep' ? this.orig : this.dest, want = which === 'dep' ? this.rwyDep : this.rwyArr; if (!a) return null;
    const m = this.metar[a.id], all = a.runways.filter((r) => r.paved).length ? a.runways.filter((r) => r.paved) : a.runways, same = (x: string): string => x.replace(/^0/, '');
    const score = (r: Runway): number => (m && m.dir !== null ? windOn(r.crs, m.dir, m.kt).head * 100 : 0) + r.m / 100;
    return a.runways.find((r) => want && same(r.id) === same(want)) ?? [...all].sort((x, y) => score(y) - score(x))[0] ?? null;
  }
  /** Points of the route in order, from the FMC when it has one, else from the plan. Gaps are left out: the line runs on over them. */
  public points(): { ident: string; lat: number; lon: number; act: boolean }[] {
    if (this.fmc?.legs.length) { const i = this.fmc.act; return this.fmc.legs.filter((p) => p.phase !== 'miss' && !p.disc && (p.lat !== 0 || p.lon !== 0)).map((p) => ({ ident: p.ident, lat: p.lat, lon: p.lon, act: this.fmc?.legs[i] === p })); }
    return (this.ofp?.fixes ?? []).map((f) => ({ ident: f.ident, lat: f.lat, lon: f.lon, act: false }));
  }
  /** Miles to go: along the FMC's route from its active point, else along the plan from the nearest leg, else straight; -1 = no destination. */
  public toDest(): number {
    const l = this.live, end = this.dest; if (!end && !this.ofp) return -1;
    const p = this.points(); if (p.length < 2) return end ? gc(l, end).nm : -1;
    let k = p.findIndex((x) => x.act);
    if (k < 0) { let best = Infinity; for (let i = 1; i < p.length; i++) { const over = gc(p[i - 1], l).nm + gc(l, p[i]).nm - gc(p[i - 1], p[i]).nm; if (over < best) { best = over; k = i; } } }
    let d = gc(l, p[k]).nm; for (let i = k + 1; i < p.length; i++) d += gc(p[i - 1], p[i]).nm;
    return d + (end ? gc(p[p.length - 1], end).nm : 0);
  }
  public cruise(): number { return this.over.crz ?? (this.ofp?.cruise || this.fmc?.cruiseFt || 0); }
  public appAlt(): number { return this.over.app ?? Math.ceil(((this.dest?.elev ?? 0) + 2500) / 500) * 500; }
  public tod(): number { const c = this.cruise(); return c ? descentNm(this.live.ground || this.phase === 'fly' ? c : this.live.alt, this.appAlt()) : 0; }

  // ---- the plan ----
  public importOfp(): void {
    if (!this.set.user) { this.keys = { title: this.t('Usuário ou número do SimBrief', 'SimBrief name or number'), value: '', num: false, done: (v) => { this.change('user', v.trim()); if (v.trim()) this.importOfp(); } }; return; }
    if (this.ofpBusy) return;
    this.ofpBusy = true;
    within(this.sv.ofp(this.set.user), 30000).then((o) => {
      this.ofp = o; this.rwyDep = o.origRwy; this.rwyArr = o.destRwy; this.sent = 'no'; this.over = {}; this.fuelWant = Math.min(lbOf(LIMIT.fuel), o.block);
      this.seats = this.spread(Math.min(SEATS, o.pax)); if (o.paxLb > 0) this.paxLb = o.paxLb;
      const max = lbOf(LIMIT.bagRear); this.bagRear = Math.min(max, o.bagLb); this.bagFwd = Math.min(100, o.bagLb - this.bagRear);
      void this.airport(o.orig, 'orig'); void this.airport(o.dest, 'dest'); void this.airport(o.altn, 'altn');
      this.tell(this.t(`Voo ${o.orig} a ${o.dest} importado`, `Flight ${o.orig} to ${o.dest} imported`));
    }, (e) => this.tell(e instanceof OfpError && e.message !== 'net' ? `SimBrief: ${e.message}` : this.t('Sem resposta do SimBrief', 'No answer from SimBrief'), true)).then(() => { this.ofpBusy = false; });
  }
  /** Reads the route of the sim's own planner (world map). */
  public importSim(): void {
    within(this.sv.planned()).then((r) => {
      if (!r) { this.tell(this.t('O simulador não tem rota planejada', 'The sim has no planned route'), true); return; }
      const all = r.legs; let nm = 0; for (let i = 1; i < all.length; i++) nm += gc(all[i - 1], all[i]).nm;
      this.ofp = { orig: r.orig, origName: '', origRwy: '', dest: r.dest, destName: '', destRwy: '', altn: '', route: all.map((x) => (x.via ? x.via + ' ' : '') + x.ident).join(' '), cruise: r.cruiseFt, nm, ete: 0, flight: '', made: 0,
        block: 0, trip: 0, taxi: 0, reserve: 0, altnFuel: 0, zfw: 0, tow: 0, ldw: 0, pax: 0, paxLb: 0, bagLb: 0, sid: r.sid, sidTrans: '', star: r.star, starTrans: '',
        fixes: all.map((x) => ({ ident: x.ident, type: 'wpt', via: x.via, lat: x.lat, lon: x.lon, sidStar: false, alt: r.cruiseFt, nm: 0, sec: 0, fuel: 0, windDir: 0, windKt: 0 })), pages: [] };
      this.sent = 'no'; this.over = {}; void this.airport(r.orig, 'orig'); void this.airport(r.dest, 'dest'); this.altn = null;
      this.tell(this.t('Rota do simulador lida', "The sim's route was read"));
    }, () => this.tell(this.t('O simulador não respondeu', 'The sim did not answer'), true));
  }
  /** Sends the route to the FMC, which drops the one it had: asked first when there is one. */
  public sendRoute(sure = false): void {
    const o = this.ofp; if (!o) return;
    if (this.fmc && (this.fmc.legs.length > 0 || this.fmc.orig || this.fmc.dest) && !sure) {
      const f = this.fmc;
      this.ask = { text: this.t(`O FMC já tem uma rota${f.orig ? `, ${f.orig} a ${f.dest || '----'}` : ''}. A nova apaga essa.`, `The FMC already holds a route${f.orig ? `, ${f.orig} to ${f.dest || '----'}` : ''}. The new one replaces it.`), yes: this.t('Trocar a rota', 'Replace it'), go: () => this.sendRoute(true) };
      return;
    }
    const id = (this.asked = Date.now());
    this.sent = 'wait'; this.missing = [];
    this.sv.sendRoute({
      id, orig: o.orig, dest: o.dest, altn: o.altn, cruiseFt: o.cruise, flight: o.flight, depRwy: this.rwyDep, sid: o.sid, sidTrans: o.sidTrans, star: o.star, starTrans: o.starTrans, arrRwy: this.rwyArr, appr: '', apprTrans: '',
      legs: o.fixes.filter((f) => f.type !== 'apt' && f.ident && f.ident !== 'TOC' && f.ident !== 'TOD' && !(f.sidStar && (f.via === o.sid || f.via === o.star))).map((f) => ({ ident: f.ident, lat: f.lat, lon: f.lon, via: f.sidStar || f.via === 'DCT' ? '' : f.via })),
    });
    window.setTimeout(() => { if (this.sent === 'wait' && this.asked === id) this.sent = 'mute'; }, 20000);
  }

  // ---- speeds ----
  public speedKey(kind: 'to' | 'ld', kg: number): string { return kind + Math.round(kg / 250) * 250; }
  public setSpeed(key: string, name: string, v: number): void { this.speeds[key] = { ...this.speeds[key], [name]: v }; if (!v) delete this.speeds[key][name]; this.write('SPD', this.speeds); }
  public sendSpeeds(to: string, ld: string): void {
    const a = this.speeds[to] ?? {}, b = this.speeds[ld] ?? {};
    this.sv.sendSpeeds({ v1: a.v1 ?? 0, vr: a.vr ?? 0, v2: a.v2 ?? 0, vfs: a.vfs ?? 0, vref: b.vref ?? 0 }); this.tell(this.t('Velocidades enviadas ao FMC', 'Speeds sent to the FMC'));
  }

  // ---- weights ----
  private spread(n: number): boolean[] {   // evenly over the rows, so the balance stays about the middle
    const s = Array(SEATS).fill(false) as boolean[]; for (let k = 0; k < n; k++) s[Math.floor((k * SEATS) / n)] = true; return s;
  }
  public get pax(): number { return this.seats.filter(Boolean).length; }
  public get paxAboard(): number { return this.aboard.filter(Boolean).length; }
  /** Takes what is on board as the plan: at the start, or when asked. */
  public syncLoad(): void {
    const st = this.live.st; this.aboard = Array(SEATS).fill(false);
    for (const k of [4, 5, 6]) { const seats = [...Array(SEATS).keys()].filter((i) => stationOf(i) === k), n = Math.min(seats.length, Math.round(st[k - 1] / this.paxLb)); for (let i = 0; i < n; i++) this.aboard[seats[Math.floor((i * seats.length) / n)]] = true; }
    this.seats = [...this.aboard]; this.bagRear = st[6]; this.bagFwd = st[7]; this.fuelWant = this.live.fuel;
  }
  /** Weights and balance of the plan, or of what is on board now. */
  public balance(now = false): Balance {
    const z = [0, 0, 0]; this.seats.forEach((on, i) => { if (on) z[stationOf(i) - 4] += this.paxLb; });
    return balance(now ? { st: this.live.st, fuel: this.live.fuel } : { st: [...BALANCE.crewLb, ...z, this.bagRear, this.bagFwd], fuel: this.fuelWant }, this.live.ground ? this.ofp?.taxi || 100 : 0, this.tripLb());
  }
  public tripLb(): number { return this.live.ground ? this.ofp?.trip || 0 : this.toDest() > 0 && this.live.gs > 60 ? (this.toDest() / this.live.gs) * this.flow() : 0; }
  public flow(): number { return this.sim.get('TURB ENG FUEL FLOW PPH:1', 'pounds per hour') + this.sim.get('TURB ENG FUEL FLOW PPH:2', 'pounds per hour'); }
  private blocked(): boolean {
    if (this.still) return false;
    this.tell(this.t('Só com o avião parado no solo', 'Only at rest on the ground'), true); return true;
  }
  public board(real: boolean): void {
    if (this.blocked()) return;
    if (!real) { this.aboard = [...this.seats]; this.loading.pax = false; this.writeLoad(this.bagRear, this.bagFwd); return; }
    if (this.live.run[0]) { this.tell(this.t('Corte o motor esquerdo antes de embarcar', 'Shut the left engine down before boarding'), true); return; }
    this.door(0, true); this.door(1, true); this.loading.pax = true; this.carry = 0;
  }
  public refuel(real: boolean): void { if (this.blocked()) return; if (real) this.loading.fuel = true; else { this.loading.fuel = false; this.writeFuel(this.fuelWant); } }
  public stopLoad(): void { this.loading = { pax: false, fuel: false }; }
  private writeLoad(rear: number, fwd: number): void {
    const z = [0, 0, 0]; this.aboard.forEach((on, i) => { if (on) z[stationOf(i) - 4] += this.paxLb; });
    [...z, rear, fwd].forEach((lb, i) => this.sim.setA?.(`PAYLOAD STATION WEIGHT:${i + 4}`, 'pounds', Math.round(lb)));
  }
  private writeFuel(lb: number): void { const g = lb / this.perGal() / 2; for (const i of [1, 2]) this.sim.setA?.(`FUELSYSTEM TANK QUANTITY:${i}`, 'gallons', Math.min(441, g)); }
  /** A step of loading at real pace, on the sim's clock. */
  private load(dt: number): void {
    if (!this.loading.pax && !this.loading.fuel) return;
    if (!this.still) { this.stopLoad(); this.tell(this.t('Carregamento parado: o avião se moveu', 'Loading stopped: the aircraft moved'), true); return; }
    if (dt <= 0) return;
    const toward = (v: number, to: number, step: number): number => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));
    if (this.loading.pax && this.sim.get('INTERACTIVE POINT OPEN:0', 'percent') > 90) {
      this.carry += (dt * (this.pax >= this.paxAboard ? RATE.pax : RATE.off)) / 60;
      while (this.carry >= 1) {   // one passenger at a time: first off, then on, from the front
        this.carry -= 1; let i = this.aboard.findIndex((on, k) => on && !this.seats[k]); if (i < 0) i = this.seats.findIndex((on, k) => on && !this.aboard[k]);
        if (i >= 0) this.aboard[i] = !this.aboard[i];
      }
      const step = (dt * lbOf(RATE.bagKg)) / 60, rear = toward(this.live.st[6], this.bagRear, step), fwd = toward(this.live.st[7], this.bagFwd, step);
      this.writeLoad(rear, fwd);
      if (Math.abs(rear - this.bagRear) < 1 && Math.abs(fwd - this.bagFwd) < 1 && this.aboard.every((on, k) => on === this.seats[k])) { this.loading.pax = false; this.tell(this.pax ? this.t('Embarque completo', 'Boarding complete') : this.t('Desembarque completo', 'Everyone is off')); }
    }
    if (this.loading.fuel) {
      const f = toward(this.live.fuel, this.fuelWant, (dt * lbOf(RATE.fuelKg)) / 60); this.writeFuel(f);
      if (Math.abs(f - this.fuelWant) < 1) { this.loading.fuel = false; this.tell(this.t('Abastecimento completo', 'Fuelling complete')); }
    }
  }
  public occupied(i: number): boolean { return this.loading.pax ? this.aboard[i] : this.seats[i]; }

  // ---- on the stand ----
  public doorOpen(i: number): number { return this.sim.get(`INTERACTIVE POINT OPEN:${i}`, 'percent'); }
  /** The entry door shuts with its own motor, so it needs power. */
  public door(i: number, open: boolean): void {
    if (this.blocked()) return;
    if (i === 0 && !open && this.sim.get('L:EMB120_DOOR_PWR', 'bool') <= 0) { this.tell(this.t('Sem energia para fechar a porta', 'No power to shut the door'), true); return; }
    this.sim.setA?.(`INTERACTIVE POINT GOAL:${i}`, 'percent', open ? 100 : 0);
  }
  public gpu(): { there: boolean; on: boolean } { return { there: this.sim.get('EXTERNAL POWER AVAILABLE:1', 'bool') > 0, on: this.sim.get('L:EMB120_SW_EXT', 'number') > 0 && this.sim.get('EXTERNAL POWER ON:1', 'bool') > 0 }; }
  public toggleGpu(): void {
    const g = this.gpu(); if (this.blocked()) return;
    if (!g.there) { this.sim.key('REQUEST_POWER_SUPPLY'); this.tell(this.t('Fonte pedida', 'Power unit requested')); return; }
    this.sim.setL('EMB120_SW_EXT', g.on ? 0 : 1);
  }
  public gsxOn(): boolean { return this.set.gsx && this.sim.get('L:FSDT_GSX_COUATL_STARTED', 'number') === 1; }
  public pushing(): boolean { const s = this.sim.get('PUSHBACK STATE', 'enum'); return this.sim.get('PUSHBACK ATTACHED', 'bool') > 0 || (s >= 0 && s < 3 && this.push !== ''); }
  public tug(way: 'back' | 'left' | 'right' | 'stop'): void {
    if (this.gsxOn()) { this.sim.setL('FSDT_GSX_MENU_OPEN', 1); return; }
    if (way === 'stop') { if (this.pushing()) this.sim.key('TOGGLE_PUSHBACK'); this.push = ''; return; }
    if (!this.live.ground) return;
    if (this.doorOpen(0) > 2 || this.doorOpen(1) > 2 || this.gpu().on) { this.tell(this.t('Feche as portas e tire a fonte antes', 'Shut the doors and take the power unit off first'), true); return; }
    if (this.live.brake) { this.tell(this.t('Solte o freio de estacionamento', 'Release the parking brake'), true); return; }
    if (!this.pushing()) this.sim.key('TOGGLE_PUSHBACK');
    this.push = way;
    // the tug is told where the nose must point, as a fraction of a full circle in 32 bits; the tail goes the other way
    const mag = this.sim.get('PLANE HEADING DEGREES MAGNETIC', 'degrees'), to = (((mag + (way === 'left' ? 90 : way === 'right' ? -90 : 0)) % 360) + 360) % 360;
    this.sim.key('TUG_HEADING', Math.round((to / 360) * 4294967295));
  }

  // ---- charts ----
  public async openAirport(id: string): Promise<void> {
    const c = this.ch, was = id; if (!id) return;
    Object.assign(c, { apt: id, list: [], open: null, pages: [], src: '', first: 0, state: 'busy' });
    const list = await within(this.sv.charts(id, c.from)).catch((e) => (e === 1 ? [] : null));
    if (c.apt !== was) return;
    c.list = list ?? []; c.state = !list ? 'fail' : list.length ? 'ok' : 'none';
    const f = c.list.find((x) => x.group === c.group); if (f) void this.openChart(f);
  }
  public async openChart(x: Chart): Promise<void> {
    const c = this.ch; Object.assign(c, { open: x, group: x.group, pages: [], page: 0, src: '', zoom: 1, x: 0, y: 0, map: false });
    const p = await within(this.sv.pages(x.guid)).catch(() => null);
    if (c.open !== x) return;
    if (!p?.length) { this.tell(this.t('A carta não abriu', 'The chart did not open'), true); return; }
    c.pages = p; this.showPage(0);
  }
  public showPage(i: number): void {
    const c = this.ch, p = c.pages[i]; if (!p) return;
    c.page = i; const night = c.night && this.set.theme === 'night' && p.night !== '';
    this.sv.picture(night ? p.night : p.day, (s) => { c.src = s; });
  }
  public pinned(): boolean { const g = this.ch.open?.guid; return !!g && this.pins.some((p) => p.c.guid === g); }
  public pin(): void {
    const c = this.ch.open; if (!c) return;
    this.pins = this.pinned() ? this.pins.filter((p) => p.c.guid !== c.guid) : [...this.pins, { apt: this.ch.apt, c }].slice(-8); this.write('PINS', this.pins);
  }

  // ---- checklists ----
  public lists(): typeof NORMAL { return this.list.emerg ? EMERGENCY : NORMAL; }
  public tickKey(i: number, l = this.list.i): string { return `${this.list.emerg ? 'e' : 'n'}${l}:${i}`; }
  /** true = the aircraft itself shows this item done; null = it cannot tell. */
  public seen(i: number, l = this.list.i): boolean | null { if (this.list.emerg || !this.set.autoTick) return null; const c = NORMAL[l], q = c.lines[i]; return measured(this.sim, c.title, q[0], q[1] ?? ''); }
  public done(i: number, l = this.list.i): boolean { return this.ticks[this.tickKey(i, l)] || this.seen(i, l) === true; }
  public openList(title: string): void { this.list = { emerg: false, i: Math.max(0, NORMAL.findIndex((c) => c.title === title)), page: 0 }; this.screen = 'lists'; }

  // ---- figures for the runway ----
  public field(which: 'dep' | 'arr'): { oat: number; qnh: number; elev: number; pa: number } {
    const a = which === 'dep' ? this.orig : this.dest, m = a ? this.metar[a.id] : null, here = which === 'dep' && this.live.ground, k = which, elev = a?.elev ?? 0;
    const oat = this.over[k + 'T'] ?? (here ? Math.round(this.live.oat) : m?.temp ?? 15), qnh = this.over[k + 'Q'] ?? m?.qnh ?? Math.round(this.live.qnh);
    return { oat, qnh, elev, pa: pressureAlt(elev, qnh) };
  }
  public torque(i: number): number { return readTorquePct(this.sim, i); }
}
