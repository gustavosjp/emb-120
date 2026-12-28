import { cb } from '../breakers';
import { C, Ctx, Unit, rad, text, wrap360 } from '../draw';
import { fmc } from '../map';
import { heading, powered } from '../nav';
import { Sim } from '../sim';

/** A point of the FMC's route. via = airway, '' = direct. */
export interface Wpt { ident: string; lat: number; lon: number; via: string }
export interface Route { orig: Wpt | null; dest: Wpt | null; legs: Wpt[]; cruise: number; dep: string; arr: string }
export interface NavDb {
  /** The nearest airport, navaid or fix with this ident. */
  find(ident: string, lat: number, lon: number): Promise<Wpt | null>;
  /** The route planned on the EFB / world map. */
  planned(): Promise<Route | null>;
}

const W = 512, ROW = (i: number): number => 33 + i * 74.9;   // line keys sit at these heights of the 372 px page (tools/fmc.mjs)
const R_NM = 3440.065;

export function distance(a: Wpt, b: Wpt): number {
  const p = rad(a.lat), q = rad(b.lat), s = Math.sin((q - p) / 2) ** 2 + Math.cos(p) * Math.cos(q) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * R_NM * Math.asin(Math.min(1, Math.sqrt(s)));
}
/** True initial course. */
export function course(a: Wpt, b: Wpt): number {
  const p = rad(a.lat), q = rad(b.lat), d = rad(b.lon - a.lon);
  return wrap360(Math.atan2(Math.sin(d) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(d)) * 180 / Math.PI);
}
const ll = (v: number, pos: string, neg: string, n: number): string => {
  const t = Math.round(Math.abs(v) * 600), d = Math.floor(t / 600);
  return `${v < 0 ? neg : pos}${String(d).padStart(n, '0')}\u00b0${((t % 600) / 10).toFixed(1).padStart(4, '0')}`;
};
const hm = (h: number): string => { if (!isFinite(h) || h > 99) return '--+--'; const m = Math.round(h * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}+${String(m % 60).padStart(2, '0')}`; };
const hdg = (d: number): string => String(Math.round(wrap360(d)) % 360 || 360).padStart(3, '0');

type Page = 'MENU' | 'INIT' | 'ROUTE' | 'LEGS' | 'NAV' | 'VNAV' | 'DTO' | 'LIST' | 'FUEL' | 'PERF' | 'TUNE' | 'MSG';
/** One side of a line; go = what its line key does, with the scratchpad text ('' = empty). */
interface Cell { label?: string; value?: string; color?: string; go?: (s: string) => void }
interface View { title: string; pages: number; rows: [Cell?, Cell?][]; enter?: (s: string) => void }
const EMPTY = (): Route => ({ orig: null, dest: null, legs: [], cruise: 0, dep: '', arr: '' });

/**
 * FMC control display unit of the lower centre panel (Universal type, 5 line keys a side). It keeps its own route (typed in or loaded
 * from the EFB), gives position, progress, fuel and descent figures and tunes the radios. It does not steer: the autopilot
 * and the EHSI's LNAV follow the sim's active flight plan.
 */
export class Fmc implements Unit {
  private page: Page = 'INIT';
  private sub = 0;
  private pad = '';
  private msgs: string[] = [];
  private unread = false;
  private note = '';
  private on = true;
  private bright = 0;
  private route: Route = EMPTY();
  private act = 1;   // index in track() of the point we fly to
  private left: Wpt | null = null;   // where a direct-to was started
  private pos: { lat: number; lon: number } | null = null;
  private flight = '';
  private reserve = 800;
  private readonly desc = { alt: 0, before: 0 };
  private readonly speeds: Record<string, number> = {};
  private busy = false;

  constructor(private readonly sim: Sim, private readonly db?: NavDb) {}

  // ---- route ----
  private here(): Wpt { return { ident: 'PPOS', lat: this.sim.get('PLANE LATITUDE', 'degrees'), lon: this.sim.get('PLANE LONGITUDE', 'degrees'), via: '' }; }
  private track(): Wpt[] { const r = this.route; return [...(r.orig ? [r.orig] : []), ...r.legs, ...(r.dest ? [r.dest] : [])]; }

  /** Moves on to the next point when the active one is close or behind. */
  private sequence(): void {
    const t = this.track();
    if (this.act >= t.length) this.act = Math.max(0, t.length - 1);
    if (this.act >= t.length - 1 || this.sim.get('SIM ON GROUND', 'bool') > 0) return;
    const p = this.here(), a = t[this.act], n = t[this.act + 1], d = distance(p, a);
    const off = Math.abs(((course(p, a) - course(a, n) + 540) % 360) - 180);
    if (d < 1 || (d < 6 && off > 90 && distance(p, n) < distance(a, n))) { this.act++; this.left = null; }
  }

  /** Distance from here to track()[i] along the legs. */
  private toGo(i: number): number {
    const t = this.track(); let d = 0, a = this.here();
    for (let k = this.act; k <= i && k < t.length; k++) { d += distance(a, t[k]); a = t[k]; }
    return d;
  }
  private gs(): number { return this.sim.get('GROUND VELOCITY', 'knots'); }
  private ete(d: number): number { const g = this.gs(); return g > 30 ? d / g : Infinity; }
  /** True to magnetic, as text. */
  private mag(t: number): string { return hdg(t + heading(this.sim) - this.sim.get('PLANE HEADING DEGREES TRUE', 'degrees')); }

  private msg(s: string): void { this.note = s; if (this.msgs[0] !== s) { this.msgs = [s, ...this.msgs].slice(0, 4); this.unread = true; } }
  private open(p: Page): void { this.page = p; this.sub = 0; this.note = ''; }

  private find(ident: string, put: (w: Wpt) => void): void {
    if (!/^[A-Z0-9]{1,5}$/.test(ident)) { this.msg('INVALID ENTRY'); return; }
    if (!this.db || this.busy) return;
    const t = this.track(), ref = this.page === 'LEGS' && t.length ? t[t.length - 1] : this.here();
    this.busy = true;
    this.db.find(ident, ref.lat, ref.lon)
      .then((w) => { if (w) { put(w); this.pad = ''; } else this.msg('NOT IN DATA BASE'); }, () => this.msg('DATA BASE FAIL'))
      .then(() => { this.busy = false; });
  }
  private load(): void {
    if (!this.db || this.busy) return;
    this.busy = true;
    this.db.planned()
      .then((r) => { if (r) { this.route = r; this.first(); this.msg('EFB ROUTE LOADED'); } else this.msg('NO EFB ROUTE'); }, () => this.msg('EFB ROUTE FAIL'))
      .then(() => { this.busy = false; });
  }
  private first(): void { this.left = null; this.act = this.route.orig ? 1 : 0; }

  /** A number from the scratchpad within limits, or a message. */
  private num(s: string, lo: number, hi: number, put: (v: number) => void): void {
    const v = Number(s.replace(/^FL(\d{2,3})$/, '$100'));
    if (s === '' || !(v >= lo && v <= hi)) { this.msg('INVALID ENTRY'); return; }
    put(v); this.pad = '';
  }

  // ---- pages ----
  private view(): View {
    const s = this.sim, r = this.route, t = this.track(), p = this.here(), G = C.green, Y = C.cyan, box = '\u25a1\u25a1\u25a1\u25a1';
    const lk = (value: string, to: Page): Cell => ({ value, go: () => this.open(to) });
    switch (this.page) {
      case 'MENU': return { title: 'INDEX', pages: 1, rows: [[lk('<IDENT/POS', 'INIT'), lk('TUNE>', 'TUNE')], [lk('<ROUTE', 'ROUTE'), lk('LEGS>', 'LEGS')], [lk('<NAV', 'NAV'), lk('VNAV>', 'VNAV')], [lk('<FUEL', 'FUEL'), lk('PERF>', 'PERF')], [lk('<DIRECT', 'DTO'), lk('MSG>', 'MSG')]] };
      case 'INIT': {
        const accept = (): void => { this.pos = { lat: p.lat, lon: p.lon }; this.msg('POSITION ACCEPTED'); };
        const z = s.get('E:ZULU TIME', 'seconds'), d2 = (v: number): string => String(Math.floor(v)).padStart(2, '0');
        return { title: 'IDENT / POS INIT', pages: 1, enter: accept, rows: [
          [{ label: 'AIRCRAFT', value: 'EMB-120ER' }, { label: 'ENGINES', value: '2 X PW118' }],
          [{ label: 'NAV DATA', value: 'SIM CURRENT' }, { label: 'UTC', value: `${d2(z / 3600)}:${d2((z / 60) % 60)}:${d2(z % 60)}` }],
          [{ label: 'GPS POSITION', value: `${ll(p.lat, 'N', 'S', 2)} ${ll(p.lon, 'E', 'W', 3)}`, color: G }],
          [{ label: 'FMC POSITION', value: this.pos ? `${ll(this.pos.lat, 'N', 'S', 2)} ${ll(this.pos.lon, 'E', 'W', 3)}` : `${box}${box}${box}`, color: this.pos ? G : C.amber }],
          [lk('<INDEX', 'MENU'), this.pos ? lk('ROUTE>', 'ROUTE') : { value: 'ACCEPT>', color: C.amber, go: accept }]] };
      }
      case 'ROUTE': {
        const put = (k: 'orig' | 'dest') => (x: string): void => {
          const w = r[k]; if (!x) { if (w) this.pad = w.ident; return; }
          this.find(x, (n) => { r[k] = n; if (k === 'orig') this.first(); });
        };
        const total = t.slice(1).reduce((a, w, i) => a + distance(t[i], w), 0);
        return { title: 'ROUTE', pages: 1, enter: (x) => put(r.orig ? 'dest' : 'orig')(x), rows: [
          [{ label: 'ORIGIN', value: r.orig ? r.orig.ident : box, color: r.orig ? G : C.amber, go: put('orig') }, { label: 'DEST', value: r.dest ? r.dest.ident : box, color: r.dest ? G : C.amber, go: put('dest') }],
          [{ label: 'CRUISE ALT', value: r.cruise ? (r.cruise >= 10000 ? `FL${Math.round(r.cruise / 100)}` : `${r.cruise} FT`) : '-----', color: Y, go: (x) => this.num(x, 0, 32000, (v) => { r.cruise = v <= 320 ? v * 100 : v; }) },
            { label: 'FLIGHT NO', value: this.flight || '-------', color: Y, go: (x) => { this.flight = x.slice(0, 7); this.pad = ''; } }],
          [{ label: 'DEPARTURE', value: r.dep || '-----' }, { label: 'ARRIVAL', value: r.arr || '-----' }],
          [{ label: 'EFB / WORLD MAP', value: '<LOAD', go: () => this.load() }, { label: `${t.length} POINTS`, value: `${Math.round(total)} NM` }],
          [{ value: '<CLEAR', go: () => { this.route = EMPTY(); this.first(); } }, lk('LEGS>', 'LEGS')]] };
      }
      case 'LEGS': {
        const pages = Math.max(1, Math.ceil((t.length + 1) / 5)), from = Math.min(this.sub, pages - 1) * 5, o = r.orig ? 1 : 0, rows: [Cell?, Cell?][] = [];
        const add = (n: Wpt): void => { r.legs.push(n); };
        for (let i = from; i < from + 5; i++) {
          const w = t[i];
          if (!w) { if (i === t.length) rows.push([{ label: 'ADD', value: '-----', color: Y, go: (x) => { if (x) this.find(x, add); } }]); continue; }
          const on = i === this.act, leg = i >= o && i - o < r.legs.length;
          const edit = (x: string): void => {   // empty = copy the ident, '-' = delete, an ident = insert before this one
            if (!x) this.pad = w.ident;
            else if (i < o || (x === '-' && !leg)) this.msg('NOT ALLOWED');
            else if (x === '-') { r.legs.splice(i - o, 1); this.pad = ''; } else this.find(x, (n) => { r.legs.splice(i - o, 0, n); });
          };
          rows.push([{ label: i ? `${w.via || 'DIRECT'}  ${this.mag(course(t[i - 1], w))}\u00b0` : 'START', value: w.ident, color: on ? C.magenta : i < this.act ? C.grey : G, go: edit },
            { label: i >= this.act ? `TO GO ${this.toGo(i).toFixed(0)}` : 'PASSED', value: i ? `${distance(t[i - 1], w).toFixed(1)} NM` : '', color: on ? C.magenta : C.white }]);
        }
        return { title: 'LEGS', pages, rows, enter: (x) => this.find(x, add) };
      }
      case 'NAV': {
        const gps = s.get('GPS IS ACTIVE FLIGHT PLAN', 'bool') > 0, a = t[this.act] as Wpt | undefined, prev = this.left ?? (t[this.act - 1] as Wpt | undefined), none = !a && !gps;
        const to = a ? a.ident : gps ? s.getString('GPS WP NEXT ID') : '', from = a ? (prev ? prev.ident : 'PPOS') : gps ? s.getString('GPS WP PREV ID') : '';
        const d = a ? distance(p, a) : s.get('GPS WP DISTANCE', 'nautical miles');
        const xtk = a ? (prev ? Math.asin(Math.sin(distance(prev, p) / R_NM) * Math.sin(rad(course(prev, p) - course(prev, a)))) * R_NM : 0) : s.get('GPS WP CROSS TRK', 'nautical miles');
        const all = r.dest ? this.toGo(t.length - 1) : 0;
        return { title: a ? 'NAV - FMC ROUTE' : gps ? 'NAV - SIM FLIGHT PLAN' : 'NAV', pages: 1, rows: [
          [{ label: 'FROM', value: from || '-----' }, { label: 'TO', value: to || '-----', color: C.magenta }],
          [{ label: 'DIST / ETE', value: none ? '---' : `${d.toFixed(1)} ${hm(this.ete(d))}`, color: G }, { label: 'BRG / TRK', value: `${a ? this.mag(course(p, a)) : gps ? hdg(s.get('GPS WP BEARING', 'degrees')) : '---'}\u00b0 ${hdg(s.get('GPS GROUND MAGNETIC TRACK', 'degrees'))}\u00b0`, color: G }],
          [{ label: 'CROSS TRACK', value: none ? '---' : `${xtk < 0 ? 'L' : 'R'} ${Math.abs(xtk).toFixed(2)} NM` }, { label: 'GS / TAS', value: `${Math.round(this.gs())} ${Math.round(s.get('AIRSPEED TRUE', 'knots'))}`, color: G }],
          [{ label: 'DEST', value: r.dest ? `${r.dest.ident} ${all.toFixed(0)} NM` : '-----' }, { label: 'DEST ETE', value: r.dest ? hm(this.ete(all)) : '--+--' }],
          [{ label: 'WIND', value: `${this.mag(s.get('AMBIENT WIND DIRECTION', 'degrees'))}\u00b0/${Math.round(s.get('AMBIENT WIND VELOCITY', 'knots'))}` }, lk('LEGS>', 'LEGS')]] };
      }
      case 'VNAV': {
        const alt = s.get('INDICATED ALTITUDE', 'feet'), D = r.dest ? this.toGo(t.length - 1) - this.desc.before : NaN, drop = alt - this.desc.alt, need = drop / 318.4, g = this.gs();   // 3 deg = 318 ft/NM
        const ok = D > 0.5 && drop > 0, vs = ok && g > 30 ? `${-Math.round(drop / ((D / g) * 60) / 10) * 10} FPM` : '---';
        return { title: 'VNAV - ADVISORY', pages: 1, rows: [
          [{ label: 'TARGET ALT', value: `${this.desc.alt} FT`, color: Y, go: (x) => this.num(x, 0, 32000, (v) => { this.desc.alt = v; }) }, { label: 'NM BEFORE DEST', value: `${this.desc.before}`, color: Y, go: (x) => this.num(x, 0, 200, (v) => { this.desc.before = v; }) }],
          [{ label: 'PRESENT ALT', value: `${Math.round(alt / 10) * 10} FT`, color: G }, { label: 'DIST TO GO', value: r.dest ? `${Math.max(0, D).toFixed(0)} NM` : '---', color: G }],
          [{ label: 'TOP OF DESCENT 3\u00b0', value: !ok ? '---' : D > need ? `IN ${(D - need).toFixed(1)} NM` : 'PASSED', color: ok && D <= need ? C.amber : G }, { label: 'VS NOW', value: vs, color: G }],
          [], [lk('<INDEX', 'MENU'), lk('NAV>', 'NAV')]] };
      }
      case 'DTO': {
        const a = t[this.act] as Wpt | undefined;
        const rows: [Cell?, Cell?][] = [[{ label: 'DIRECT TO', value: '-----', color: Y, go: (x) => { if (x) this.direct(x); } }, a && { label: 'ACTIVE', value: a.ident, color: C.magenta }]];
        t.slice(this.act, this.act + 4).forEach((w, i) => rows.push([{ value: `<${w.ident}`, color: G, go: () => { this.act += i; this.left = this.here(); this.open('NAV'); } }, { label: `${this.mag(course(p, w))}\u00b0`, value: `${distance(p, w).toFixed(1)} NM` }]));
        return { title: 'DIRECT TO', pages: 1, rows, enter: (x) => this.direct(x) };
      }
      case 'LIST': {
        const pages = Math.max(1, Math.ceil(t.length / 10)), f = Math.min(this.sub, pages - 1) * 10;
        const c = (w: Wpt | undefined, right: boolean): Cell | undefined => w && { value: right ? `${w.ident}>` : `<${w.ident}`, color: G, go: () => { this.pad = w.ident; } };
        return { title: 'LIST - ROUTE POINTS', pages, rows: t.length ? [0, 1, 2, 3, 4].map((i): [Cell?, Cell?] => [c(t[f + i], false), c(t[f + 5 + i], true)]) : [[], [{ value: 'NO ROUTE' }]] };
      }
      case 'FUEL': {
        const lb = s.get('FUEL WEIGHT PER GALLON', 'pounds') || 6.7, l = s.get('FUEL LEFT QUANTITY', 'gallons') * lb, q = s.get('FUEL RIGHT QUANTITY', 'gallons') * lb;
        const f1 = s.get('TURB ENG FUEL FLOW PPH:1', 'pounds per hour'), f2 = s.get('TURB ENG FUEL FLOW PPH:2', 'pounds per hour'), ff = f1 + f2;
        const end = ff > 20 ? (l + q) / ff : Infinity, at = l + q - ff * (r.dest ? this.ete(this.toGo(t.length - 1)) : Infinity), lbs = (v: number): string => `${Math.round(v / 10) * 10}`;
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
          [v('V1'), v('VR')], [v('V2'), v('VREF')],
          [{ label: 'OAT', value: `${Math.round(s.get('AMBIENT TEMPERATURE', 'celsius'))}\u00b0C` }, { label: 'PRESS ALT', value: ten(s.get('PRESSURE ALTITUDE', 'feet')) }],
          [lk('<INDEX', 'MENU'), lk('FUEL>', 'FUEL')]] };
      }
      case 'TUNE': {
        const row = (n: 'COM' | 'NAV', i: number): [Cell, Cell] => {
          const f = (k: string): string => s.get(`${n} ${k} FREQUENCY:${i}`, 'MHz').toFixed(n === 'COM' ? 3 : 2);
          const swap = n === 'NAV' ? `NAV${i}_RADIO_SWAP` : i === 1 ? 'COM_STBY_RADIO_SWAP' : 'COM2_RADIO_SWAP';
          return [{ label: `${n} ${i} - SWAP`, value: `<${f('ACTIVE')}`, color: G, go: () => s.key(swap) }, { label: 'STANDBY', value: f('STANDBY'), color: Y, go: (x) => this.tune(n, i, x) }];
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

  private direct(x: string): void {
    const o = this.route.orig ? 1 : 0, i = this.track().findIndex((w, k) => w.ident === x && k >= o);
    if (i >= 0) { this.act = i; this.left = this.here(); this.pad = ''; this.open('NAV'); return; }
    this.find(x, (w) => { const at = Math.max(0, Math.min(this.act - o, this.route.legs.length)); this.route.legs.splice(at, 0, w); this.act = at + o; this.left = this.here(); this.open('NAV'); });
  }
  /** 1182, 11825, 118.25 or 118.255 to the standby side. */
  private tune(n: 'COM' | 'NAV', i: number, x: string): void {
    const d = x.replace('.', ''), mhz = /^\d{4,6}$/.test(d) ? Number(d) / 10 ** (d.length - 3) : 0;
    if (n === 'COM' ? mhz < 118 || mhz >= 137 : mhz < 108 || mhz >= 118) { this.msg('INVALID ENTRY'); return; }
    this.sim.key(n === 'NAV' ? `NAV${i}_STBY_SET_HZ` : i === 1 ? 'COM_STBY_RADIO_SET_HZ' : 'COM2_STBY_RADIO_SET_HZ', Math.round(mhz * 1e6)); this.pad = '';
  }

  // ---- input ----
  /** A key of the keyboard or a line key: the id in tools/fmc.mjs. */
  public key(id: string): void {
    if (id === 'PWR') { this.on = !this.on; return; }
    if (!this.on || !powered(this.sim, 'radio') || cb(this.sim, 'J18', 'J26')) return;
    const open: Record<string, Page> = { DATA: 'INIT', NAV: 'NAV', VNAV: 'VNAV', DTO: 'DTO', LIST: 'LIST', FUEL: 'FUEL', TUNE: 'TUNE', PERF: 'PERF', MENU: 'MENU', MSG: 'MSG' };
    const sign: Record<string, string> = { HASH: '/', STAR: '.', SP: ' ', SIGN: '-' };
    if (open[id]) { this.open(open[id]); if (id === 'MSG') this.unread = false; return; }
    if (id === 'FPL') { this.open(this.page === 'ROUTE' ? 'LEGS' : 'ROUTE'); return; }
    if (id === 'DIM') { this.bright = (this.bright + 1) % 3; return; }
    if (id === 'BACK') { if (this.note) this.note = ''; else this.pad = this.pad.slice(0, -1); return; }
    const c = sign[id] ?? (/^[A-Z0-9]$/.test(id) ? id : '');
    if (c) { this.note = ''; if (this.pad.length < 14) this.pad += c; return; }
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

  public draw(ctx: Ctx, w: number, h: number): void {
    ctx.fillStyle = '#020303'; ctx.fillRect(0, 0, w, h);
    if (!this.on || !powered(this.sim, 'radio') || cb(this.sim, 'J18', 'J26')) { fmc.msg = false; return; }
    this.sequence(); fmc.pts = this.track().slice(this.act); fmc.msg = this.unread;   // for the map and the MSG annunciator of the EHSI
    const v = this.view();
    ctx.save(); ctx.globalAlpha = [1, 0.7, 0.4][this.bright];
    text(ctx, v.title, W / 2, 11, C.cyan, 18, 'center'); text(ctx, `${Math.min(this.sub, v.pages - 1) + 1}/${v.pages}`, W - 10, 11, C.white, 15, 'right');
    if (this.unread) text(ctx, 'MSG', 10, 11, C.amber, 15);
    v.rows.forEach((r, i) => r.forEach((c, k) => {
      if (!c) return;
      const x = k ? W - 10 : 10, al = k ? 'right' : 'left', y = ROW(i);
      if (c.label) text(ctx, c.label, x, y - 2, C.white, 17, al, 'normal');
      if (c.value) text(ctx, c.value, x, y + (c.label ? 21 : 10), c.color ?? C.white, c.value.length > 18 ? 25 : 30, al);
    }));
    const say = this.busy ? 'SEARCHING' : this.note;
    ctx.fillStyle = '#16211c'; ctx.fillRect(136, 347, 240, 24);
    if (say) text(ctx, say, W / 2, 359, C.amber, 20, 'center'); else text(ctx, `${this.pad}${this.sim.now() % 1000 < 500 ? '_' : ''}`, 142, 359, C.white, 20);
    ctx.restore();
  }
}
