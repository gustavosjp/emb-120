import { EMERGENCY, NORMAL } from '../units/checklists';
import { readTorquePct } from '../units/eng';
import type { RouteState } from '../route-bus';
import { Sim } from '../sim';
import { Balance, balance, descentNm, gc, kgOf, lbOf, pressureAlt, vByWeight, vTakeoff, windOn } from './calc';
import { BALANCE, LIMIT } from './data';
import { measured } from './measured';
import { metarTime, parseMetar } from './metar';
import { Ofp, OfpError } from './ofp';
import { FAILURES, TRIPS, clearFailures, discharge, failVar, failing } from '../failures';
import type { SysTab } from './screens/sys';
import { AirportInfo, Chart, ChartGroup, ChartPage, ChartProvider, Metar, Runway, Services, within } from './services';
import { MEASURES, SIDES, TROUBLES, Trouble } from './trouble';
import { WORDS } from './words';

export type Screen = 'now' | 'flight' | 'charts' | 'perf' | 'load' | 'lists' | 'emerg' | 'tables' | 'ground' | 'sys' | 'set';
export const PHASES = ['prep', 'board', 'out', 'fly', 'down', 'in'] as const;
export type Phase = (typeof PHASES)[number];
export type Lang = 'en' | 'pt' | 'fr' | 'de' | 'it' | 'es';
/** Languages of the tablet, by their own names. Those after Portuguese are columns of WORDS. */
export const LANGS: [Lang, string][] = [['en', 'English'], ['pt', 'Português'], ['fr', 'Français'], ['de', 'Deutsch'], ['it', 'Italiano'], ['es', 'Español']];
const THOUSANDS: Record<Lang, string> = { en: ',', pt: '.', fr: '\u00a0', de: '.', it: '.', es: '.' };

/** What the pilot chose and stays from one flight to the next. */
export interface Settings { theme: 'day' | 'night'; autoNight: boolean; unit: 'kg' | 'lb'; lang: Lang; user: string; autoPhase: boolean; todWarn: boolean; autoTick: boolean; gsx: boolean; dim: number; realTime: boolean }
export const DEFAULTS: Settings = { theme: 'day', autoNight: true, unit: 'kg', lang: 'en', user: '', autoPhase: true, todWarn: true, autoTick: true, gsx: true, dim: 0, realTime: true };

/** The aircraft as read four times a second. */
export interface Live {
  ground: boolean; gs: number; ias: number; alt: number; vs: number; lat: number; lon: number; hdg: number; utc: number; sim: number; tod: number;
  run: boolean[]; fuel: number; st: number[]; weight: number; mac: number; brake: boolean; oat: number; qnh: number; windDir: number; windKt: number; reg: string;
}

/** The on-screen keyboard: `num` shows digits only. */
export interface Keys { title: string; value: string; num: boolean; done: (v: string) => void }
export interface Ask { text: string; yes: string; go: () => void }
/** What came with an import: each line is a name, what it was, what it is and, if something is wrong, why. */
export interface Report { title: string; lines: { name: string; was: string; now: string; warn?: string }[]; foot: string }

export const RATE = { pax: 5, off: 8, bagKg: 150, fuelKg: 320 };   // passengers and kilograms a minute, at a small stand with one truck
const SEATS = 30, STOP_KT = 0.5, SETTLE_MS = 10000, JUMP_NM = 5;
/** Seat 0..29 = row * 3 + column (A alone, then B and C across the aisle) to payload station 1-based. */
export const stationOf = (seat: number): number => { const r = Math.floor(seat / 3); return r < 3 ? 4 : r < 7 ? 5 : 6; };

export class App {
  public readonly set: Settings;
  public screen: Screen = 'now';
  public phase: Phase = 'prep';
  public live!: Live;
  public keys: Keys | null = null;
  public ask: Ask | null = null;
  public report: Report | null = null;
  /** Message at the foot of the screen and when it goes. */
  public note: { text: string; warn: boolean; until: number } | null = null;

  // flight
  public ofp: Ofp | null = null; public ofpBusy = false; public ofpPage = -1; public ofpScroll = 0;
  public orig: AirportInfo | null = null; public dest: AirportInfo | null = null; public altn: AirportInfo | null = null;
  public metar: Record<string, Metar | null> = {}; public wxBusy = false;
  public fmc: RouteState | null = null; public sent: 'no' | 'wait' | 'ok' | 'part' | 'mute' = 'no'; public missing: string[] = [];
  public rwyDep = ''; public rwyArr = '';
  /** Speeds typed over the table, kept by weight in steps of 250 kg: "to" and "ld" + kg. */
  public speeds: Record<string, Record<string, number>>;
  public perfTab: 'to' | 'des' | 'ld' = 'to';
  public over: Record<string, number> = {};   // figures typed over the sim's on the performance screen
  public offAt = 0; public offFuel = 0; public onAt = 0; public touch = NaN; private wasGround = true; private warned = false;
  /** In the air long enough and fast enough to be a flight; the first moments of a load can look airborne. */ private flew = false; private upFor = 0;
  private settle = 0; private polled = 0;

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
  // emergencies: the page open, and the failures waiting for their time (seconds of sim)
  public em = { ch: 'air', id: 'depress', side: 1, page: 0, wait: 0 }; public armed: { x: Trouble; bit: number; at: number }[] = [];
  public sysTab: SysTab = 'eng'; public table = 'eng'; public tv: Record<string, number> = { nose: 45, stick: 3, read: 3, nm: 300, pay: 2500, fl: 250, zoom: 0 };
  public push: '' | 'back' | 'left' | 'right' = '';
  private nextWx = 0; private nextNear = 0; private nearest = '';

  constructor(public readonly sim: Sim, public readonly sv: Services) {
    this.set = { ...DEFAULTS, ...this.read<Partial<Settings>>('SET', {}) };
    this.speeds = this.read('SPD', {}); this.pins = this.read('PINS', []);
    this.sample(); this.syncLoad();
    sv.onRoute((r) => { this.fmc = r; }); sv.askRoute();
    sv.onRouteResult((r) => { if (r.id !== this.asked) return; this.missing = r.missing; this.sent = r.ok && !r.missing.length ? 'ok' : 'part'; });
    this.settle = sim.now() + SETTLE_MS; this.begin();
  }
  /** A tablet started in flight, or on the ground with the engines running, begins at that phase. */
  private begin(): void {
    const l = this.live; this.phase = !l.ground ? 'fly' : l.run.some(Boolean) ? 'out' : 'prep'; this.wasGround = l.ground; this.flew = false; this.upFor = 0;
    this.offAt = l.ground ? 0 : l.sim; this.offFuel = l.ground ? 0 : l.fuel; this.onAt = 0; this.touch = NaN; this.warned = false;
  }
  /** Forgets the flight that ended: plan, places, ticks and typed figures. What is on board and the settings stay. */
  public newFlight(): void {
    this.ofp = null; this.orig = this.dest = this.altn = null; this.rwyDep = this.rwyArr = ''; this.sent = 'no'; this.missing = []; this.over = {}; this.ticks = {}; this.armed = []; this.ofpPage = -1; this.metar = {}; this.stopLoad();
    this.begin(); this.syncLoad(); this.nextNear = 0; this.screen = 'now';
  }

  // ---- words and numbers ----
  /** The words in the chosen language, {0}, {1}... replaced by the values. English stands in for a missing one. */
  public t = (pt: string, en: string, ...v: (string | number)[]): string => {
    const l = this.set.lang, w = l === 'en' ? en : l === 'pt' ? pt : (WORDS[`${en}#${pt}`] ?? WORDS[en])?.[LANGS.findIndex((q) => q[0] === l) - 2] ?? en;
    return v.length ? w.replace(/\{(\d)\}/g, (_, i) => String(v[Number(i)])) : w;
  };
  /** 12345 as 12.345 or 12,345. */
  public n = (v: number, d = 0): string => {
    if (!isFinite(v)) return '---';
    const [a, b] = Math.abs(v).toFixed(d).split('.'), s = a.replace(/\B(?=(\d{3})+$)/g, THOUSANDS[this.set.lang]);
    return (v < 0 && Number(v.toFixed(d)) !== 0 ? '-' : '') + s + (b ? (this.set.lang === 'en' ? '.' : ',') + b : '');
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
    for (const q of this.armed.filter((k) => l.sim >= k.at)) this.startFailure(q.x, q.bit);
    this.watchSteps();
    if (this.note && now > this.note.until) this.note = null;
    if (this.set.autoNight && was.tod !== l.tod) this.set.theme = l.tod === 1 ? 'day' : 'night';
    this.load(this.lastSim < 0 ? 0 : Math.max(0, Math.min(5, l.sim - this.lastSim))); this.lastSim = l.sim;
    // a new flight loaded without starting the tablet again: the aircraft is suddenly somewhere else
    if (l.ground && this.polled && now - this.polled < SETTLE_MS && gc(was, l).nm > JUMP_NM) { this.newFlight(); this.settle = now + SETTLE_MS; }
    this.polled = now;
    // while a flight loads the sim's figures come in pieces
    if (now < this.settle && !this.ofp && !this.loading.pax && !this.loading.fuel) { this.begin(); this.syncLoad(); }
    this.upFor = l.ground ? 0 : this.upFor + Math.max(0, Math.min(5, l.sim - was.sim)); if (this.upFor > 60 && l.ias > 60) this.flew = true;
    if (this.wasGround && !l.ground) { this.offAt = l.sim; this.offFuel = l.fuel; this.onAt = 0; this.warned = false; }
    if (!this.wasGround && l.ground && this.flew) { this.onAt = l.sim; this.touch = this.sim.get('PLANE TOUCHDOWN NORMAL VELOCITY', 'feet per second') * 60; }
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
    else if (p === 'fly' || p === 'down') n = this.flew ? 'in' : run ? 'out' : 'prep';
    else if (p === 'in' && this.pushing()) n = 'out';
    else if ((p === 'prep' || p === 'board') && (run || this.pushing())) n = 'out';
    else if (p === 'prep' && (this.loading.pax || this.loading.fuel)) n = 'board';
    if (n !== p) { this.phase = n; }
  }
  public pick(p: Phase): void { this.phase = p; this.screen = 'now'; }

  // ---- emergencies ----
  public failed(x: Trouble, bit: number): boolean { return !!x.fail && failing(this.sim, x.fail, bit); }
  /** Those the aircraft has now, by the first page that tells of each. */
  public failures(): Trouble[] { return TROUBLES.filter((x, i) => x.fail && failing(this.sim, x.fail, 7) && TROUBLES.findIndex((q) => q.fail === x.fail) === i); }
  /** Seconds until a failure that waits; -1 = none waits. */
  public due(x: Trouble, bit: number): number { const q = this.armed.find((k) => k.x === x && k.bit === bit); return q ? Math.max(0, Math.ceil(q.at - this.live.sim)) : -1; }
  /** The side already failed, else the first. */
  public sideOf(x: Trouble): number { return (x.sides ? SIDES[x.sides].find(([b]) => this.failed(x, b)) : null)?.[0] ?? 1; }
  private failBits(x: Trouble): number { return Math.round(this.sim.get('L:' + failVar(x.fail as string), 'number')) & FAILURES[x.fail as string]; }
  private unarm(x: Trouble, bit: number): void { this.armed = this.armed.filter((q) => q.x !== x || q.bit !== bit); }
  public startFailure(x: Trouble, bit: number, secs = 0): void {
    if (!x.fail) return;
    this.unarm(x, bit); if (secs > 0) { this.armed.push({ x, bit, at: this.live.sim + secs }); return; }
    this.clearSteps(x); this.sim.setL(failVar(x.fail), this.failBits(x) | bit);
  }
  public endFailure(x: Trouble, bit: number): void { this.unarm(x, bit); if (x.fail) this.sim.setL(failVar(x.fail), this.failBits(x) & ~bit); }
  public endAll(): void { this.armed = []; clearFailures(this.sim); }
  /** What the crew does not mend: it stays until ended here. */
  public get stay(): boolean { return this.sim.get('L:EMB120_FAIL_STAY', 'bool') > 0; }
  public setStay(on: boolean): void { this.sim.setL('EMB120_FAIL_STAY', on ? 1 : 0); }
  /** The breaker that popped, once it has been pushed back or the list says to find it. */
  public tripped(x: Trouble): string { const n = Math.round(this.sim.get('L:EMB120_FAIL_CB', 'number')); return x.fail === 'CB_TRIP' && this.failed(x, 1) && n > 0 ? `(${TRIPS[n - 1]})` : ''; }
  public stepKey(x: Trouble, i: number): string { return `f${x.id}:${i}`; }
  /** Read from the sim itself: a dead box makes its switch look OFF to the units, not to the crew. */
  public stepDone(x: Trouble, i: number): boolean { return !!this.ticks[this.stepKey(x, i)]; }
  /** Ticks what the aircraft has done of the open list. A lever that has to go there and back is ticked in that order. */
  private watchSteps(): void {
    const x = TROUBLES.find((q) => q.id === this.em.id); if (!x || !this.set.autoTick || this.screen !== 'emerg') return;
    const s = this.sim.raw ?? this.sim, side = this.em.side === 2 ? 2 : 1, last: Record<string, boolean> = {};
    x.steps.forEach((q, i) => {
      if (/^[#-]/.test(q)) return;
      const step = q.replace(/^!/, ''), item = step.split('|')[0], k = this.stepKey(x, i), f = MEASURES[step] as ((typeof MEASURES)[string]) | undefined;
      if (f && last[item] !== false && !this.ticks[k] && f(s, side)) this.ticks[k] = true;
      if (f) last[item] = !!this.ticks[k];
    });
  }
  public clearSteps(x: Trouble): void { x.steps.forEach((_, i) => delete this.ticks[this.stepKey(x, i)]); }
  public discharge(bottle: string): void {
    if (!discharge(this.sim, bottle, this.em.side)) this.tell(bottle !== 'BAG' && this.sim.get(`L:EMB120_FIRE_HANDLE_${this.em.side}`, 'bool') <= 0 ? this.t('Puxe antes o punho de fogo na cabine', 'Pull the fire handle in the cockpit first') : this.t('Garrafa já vazia', 'The bottle is empty'), true);
  }

  // ---- places ----
  private locate(): void {
    void this.sv.nearest(this.live.lat, this.live.lon).then((id) => { this.nearest = id ?? ''; if (id && this.live.ground && !this.ofp && !this.orig) void this.airport(id, 'orig'); }, () => { /* tried again in a minute */ });
  }
  public async airport(id: string, as: 'orig' | 'dest' | 'altn'): Promise<void> {
    if (!id) { this[as] = null; return; }
    const a = await within(this.sv.airport(id)).catch(() => null);
    if (!a) { this.tell(this.t('{0} não está no banco do simulador', "{0} is not in the sim's database", id), true); return; }
    this[as] = a; void this.wx(id);
  }
  /** The latest report: the sim's, else the one in the SimBrief plan. */
  private async wx(id: string): Promise<Metar | null> {
    const m = await within(this.sv.metar(id)).catch(() => null), raw = this.ofp?.metars[id], old = !m && raw ? parseMetar(raw) : null;
    return (this.metar[id] = m ?? (old ? { ...old, from: 'SimBrief' } : this.metar[id] ?? null));
  }
  /** "12:00Z", and a warning when that is more than two hours from the sim's clock. */
  public wxTime(m: Metar): { at: string; far: boolean } {
    const v = metarTime(m.raw); if (v === null) return { at: '', far: false };
    const d = Math.abs(v - this.live.utc / 60) % 1440; return { at: `${this.hm(v * 60)}Z`, far: Math.min(d, 1440 - d) > 120 };
  }
  /** Asks for an airport on the keyboard. */
  public askAirport(as: 'orig' | 'dest', then?: () => void): void {
    this.keys = { title: as === 'orig' ? this.t('Aeroporto de saída (código ICAO)', 'Departure airport (ICAO code)') : this.t('Aeroporto de chegada (código ICAO)', 'Arrival airport (ICAO code)'), value: '', num: false, done: (v) => { const id = v.trim(); if (id) void this.airport(id, as).then(() => { if (this[as]?.id !== id) return; if (as === 'orig') this.rwyDep = ''; else this.rwyArr = ''; then?.(); }); } };
  }
  /** The button: brings the report now and puts its temperature, QNH and wind in the runway figures of that end, over what was typed. */
  public importMetar(ends: ('dep' | 'arr')[]): void {
    const has = ends.filter((e) => (e === 'dep' ? this.orig : this.dest));
    if (!has.length) { const e = ends[0]; this.askAirport(e === 'dep' ? 'orig' : 'dest', () => this.importMetar([e])); return; }
    if (this.wxBusy) return;
    this.wxBusy = true;
    Promise.all(has.map(async (e) => {
      const id = ((e === 'dep' ? this.orig : this.dest) as AirportInfo).id, before = this.metar[id]; this.metar[id] = null;
      const m = await this.wx(id); if (!m) { this.metar[id] = before ?? null; return { id, ok: false }; }
      for (const [k, v] of [['T', m.temp], ['Q', m.qnh]] as const) { if (v !== null) this.over[e + k] = v; else delete this.over[e + k]; }
      if (e === 'arr') { delete this.over.wind; delete this.over.gust; }
      return { id, ok: true };
    })).then((r) => {
      const good = r.filter((x) => x.ok).map((x) => x.id), none = r.filter((x) => !x.ok).map((x) => x.id), and = this.t(' e ', ' and ');
      this.tell([good.length ? this.t('METAR de {0} aplicado', '{0} METAR applied', good.join(and)) : '', none.length ? this.t('{0} não tem METAR agora', 'No METAR for {0} now', none.join(and)) : ''].filter(Boolean).join('. '), none.length > 0);
    }).then(() => { this.wxBusy = false; }, () => { this.wxBusy = false; });
  }
  /** Standing at the departure airport, or at one not chosen yet: the air around the aircraft is the air of the runway. */
  public atOrigin(): boolean { return this.live.ground && (!this.orig || gc(this.live, this.orig).nm < JUMP_NM); }
  /** Weather around the aircraft, straight from the sim: only for the airport it stands on. */
  public weatherHere(): void {
    const l = this.live; this.over.depT = Math.round(l.oat); this.over.depQ = Math.round(l.qnh);
    this.tell(this.t('Tempo do simulador: {0} °C, QNH {1}, vento {2}/{3} kt', 'Weather in the sim: {0} °C, QNH {1}, wind {2}/{3} kt', this.n(l.oat), this.n(l.qnh), String(Math.round(l.windDir) % 360).padStart(3, '0'), Math.round(l.windKt)));
  }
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
    this.fetchPlan((o) => { this.takePlan(o); this.report = this.takeLoad(o); });
  }
  /** Weights only, from the latest plan. When that plan is another flight, asks before it takes the whole of it. */
  public importLoad(): void {
    if (!this.set.user) { this.keys = { title: this.t('Usuário ou número do SimBrief', 'SimBrief name or number'), value: '', num: false, done: (v) => { this.change('user', v.trim()); if (v.trim()) this.importLoad(); } }; return; }
    this.fetchPlan((o) => {
      const old = this.ofp, whole = (): void => { this.takePlan(o); this.report = this.takeLoad(o); };
      if (!old) whole();
      else if (old.orig === o.orig && old.dest === o.dest) { this.ofp = { ...o, fixes: old.fixes, route: old.route, sid: old.sid, sidTrans: old.sidTrans, star: old.star, starTrans: old.starTrans }; delete this.over.toKg; delete this.over.ldKg; this.report = this.takeLoad(o); }
      else this.ask = { text: this.t('O plano mais novo do SimBrief é {0} a {1}, e aqui está {2} a {3}. Trocar o voo todo?', 'The latest SimBrief plan is {0} to {1}, and this is {2} to {3}. Change the whole flight?', o.orig, o.dest, old.orig, old.dest), yes: this.t('Trocar o voo', 'Change it'), go: whole };
    });
  }
  private fetchPlan(use: (o: Ofp) => void): void {
    if (this.ofpBusy) return;
    this.ofpBusy = true;
    within(this.sv.ofp(this.set.user), 30000).then(use).catch((e) => this.tell(e instanceof OfpError && e.message !== 'net' ? `SimBrief: ${e.message}` : this.t('Sem resposta do SimBrief', 'No answer from SimBrief'), true)).then(() => { this.ofpBusy = false; });
  }
  private takePlan(o: Ofp): void {
    if (this.phase === 'in' && this.still && !this.live.run.some(Boolean)) { this.ticks = {}; this.begin(); }   // the next flight of the day
    this.ofp = o; this.rwyDep = o.origRwy; this.rwyArr = o.destRwy; this.sent = 'no'; this.over = {};
    void this.airport(o.orig, 'orig'); void this.airport(o.dest, 'dest'); void this.airport(o.altn, 'altn');
  }
  /** Passengers, baggage and fuel of the plan into the weights screen, as far as they fit. Nothing goes on board yet. */
  private takeLoad(o: Ofp): Report {
    const { t, w } = this, pax = this.pax, bag = this.bagRear + this.bagFwd, fuel = this.fuelWant, max = lbOf(LIMIT.bagRear), top = lbOf(LIMIT.fuel);
    this.seats = this.spread(Math.min(SEATS, o.pax)); if (o.paxLb > 0) this.paxLb = o.paxLb;
    this.bagRear = Math.min(max, o.bagLb); this.bagFwd = Math.min(100, o.bagLb - this.bagRear); this.fuelWant = Math.min(top, o.block);
    const b = this.balance(), left = o.bagLb - this.bagRear - this.bagFwd, over = (v: number, kg: number): string | undefined => (v > lbOf(kg) + 1 ? t('Passa {0} do limite de {1}', '{0} over the limit of {1}', w(v - lbOf(kg)), w(lbOf(kg))) : undefined);
    const off = o.zfw > 0 && Math.abs(o.zfw - b.zfw) > lbOf(100) && left < 1 && o.pax <= SEATS ? t('O SimBrief conta {0}: usa outro peso vazio', 'SimBrief has {0}: another empty weight', w(o.zfw)) : undefined;
    return {
      title: t('SimBrief: {0} a {1}', 'SimBrief: {0} to {1}', o.orig, o.dest),
      lines: [
        { name: t('Passageiros', 'Passengers'), was: String(pax), now: String(this.pax), warn: o.pax > SEATS ? t('O plano tem {0}, cabem {1}', 'The plan has {0}, {1} fit', o.pax, SEATS) : undefined },
        { name: t('Bagagem', 'Baggage'), was: w(bag), now: w(this.bagRear + this.bagFwd), warn: left > 1 ? t('{0} do plano não cabem', '{0} of the plan do not fit', w(left)) : undefined },
        { name: t('Combustível', 'Fuel'), was: w(fuel), now: w(this.fuelWant), warn: o.block > top + 1 ? t('O plano pede {0}, cabem {1}', 'The plan wants {0}, {1} fit', w(o.block), w(top)) : undefined },
        { name: t('Zero combustível', 'Zero fuel'), was: '', now: w(b.zfw), warn: over(b.zfw, LIMIT.mzfw) ?? off }, { name: t('Decolagem', 'Takeoff'), was: '', now: w(b.tow), warn: over(b.tow, LIMIT.mtow) }, { name: t('Pouso', 'Landing'), was: '', now: w(b.ldw), warn: over(b.ldw, LIMIT.mlw) },
      ],
      foot: t('Nada subiu no avião ainda. Em Pesos, toque em Embarcar e em Abastecer.', 'Nothing is on board yet. In Weights, tap Board and Fuel.'),
    };
  }
  /** Reads the route of the sim's own planner (world map). */
  public importSim(): void {
    within(this.sv.planned()).then((r) => {
      if (!r) { this.tell(this.t('O simulador não tem rota planejada', 'The sim has no planned route'), true); return; }
      const all = r.legs; let nm = 0; for (let i = 1; i < all.length; i++) nm += gc(all[i - 1], all[i]).nm;
      this.ofp = { orig: r.orig, origName: '', origRwy: '', dest: r.dest, destName: '', destRwy: '', altn: '', route: all.map((x) => (x.via ? x.via + ' ' : '') + x.ident).join(' '), cruise: r.cruiseFt, nm, ete: 0, flight: '', made: 0,
        block: 0, trip: 0, taxi: 0, reserve: 0, altnFuel: 0, zfw: 0, tow: 0, ldw: 0, pax: 0, paxLb: 0, bagLb: 0, metars: {}, sid: r.sid, sidTrans: '', star: r.star, starTrans: '',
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
      this.ask = { text: f.orig ? this.t('O FMC já tem uma rota, {0} a {1}. A nova apaga essa.', 'The FMC already holds a route, {0} to {1}. The new one replaces it.', f.orig, f.dest || '----') : this.t('O FMC já tem uma rota. A nova apaga essa.', 'The FMC already holds a route. The new one replaces it.'), yes: this.t('Trocar a rota', 'Replace it'), go: () => this.sendRoute(true) };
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
  /** Speeds of a weight: the table's, and what the pilot typed over them. */
  public speedsFor(kind: 'to' | 'ld', kg: number): Record<string, number> {
    const f = this.field(kind === 'to' ? 'dep' : 'arr'), v = vTakeoff(kg, f.pa, f.oat), w = vByWeight(kg), out: Record<string, number> = { vfs: w.vfs };
    if (!('off' in v)) Object.assign(out, kind === 'to' ? v : { v2: v.v2 }); if (kind === 'ld') out.vref = w.vref;
    return { ...out, ...this.speeds[this.speedKey(kind, kg)] };
  }
  public clearSpeeds(key: string): void { delete this.speeds[key]; this.write('SPD', this.speeds); }
  public sendSpeeds(a: Record<string, number>, b: Record<string, number>): void {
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
    const a = which === 'dep' ? this.orig : this.dest, m = a ? this.metar[a.id] : null, here = which === 'dep' && this.atOrigin(), k = which, elev = a?.elev ?? 0;
    const oat = this.over[k + 'T'] ?? (here ? Math.round(this.live.oat) : m?.temp ?? 15), qnh = this.over[k + 'Q'] ?? m?.qnh ?? Math.round(this.live.qnh);
    return { oat, qnh, elev, pa: pressureAlt(elev, qnh) };
  }
  public torque(i: number): number { return readTorquePct(this.sim, i); }
}
