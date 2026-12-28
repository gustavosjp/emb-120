import { cb } from './breakers';
import { Sim, Traffic } from './sim';
import { TCAS_WORDS, TcasWord } from './units/tcas-words';

/**
 * Collision avoidance over the aircraft the sim reports around ours: tracks, traffic advisories (TA) and resolution advisories (RA). The limits by altitude and the inhibits near the ground are
 * the published ones of TCAS II version 7.1; the choice of the manoeuvre is a simplification of its logic.
 */
export type Level = 0 | 1 | 2 | 3;   // other, proximate, TA, RA
export interface Target { id: number; x: number; y: number; rel: number; vs: number; lvl: Level }   // NM right and ahead of us, ft above us, ft/min
/** What the pilot must do: sense 1 up, -1 down; no less than `rate` ft/min that way (0 = do not go the other way). `fix`: he has to change something. */
export interface Advisory { sense: 1 | -1; rate: number; fix: boolean; keep: boolean }
export type State = 'OFF' | 'FAIL' | 'STBY' | 'TA ONLY' | 'AUTO' | 'TEST';
interface Track { id: number; lat: number; lon: number; alt: number; at: number; ve: number; vn: number; vs: number; n: number; x: number; y: number; z: number; r: number; close: number; lvl: Level; taAt: number; brg: [number, number] }

// from height or altitude (ft): TA tau (s), radius (NM), height (ft); RA tau, radius, height, separation wanted (ft), miss distance that needs nothing (NM)
const SL: number[][] = [[0, 20, 0.30, 850, 0, 0, 0, 0, 0], [1000, 25, 0.33, 850, 15, 0.20, 600, 300, 0.2], [2350, 30, 0.48, 850, 20, 0.35, 600, 300, 0.35], [5000, 40, 0.75, 850, 25, 0.55, 600, 350, 0.55], [10000, 45, 1.0, 850, 30, 0.80, 600, 400, 0.80], [20000, 48, 1.3, 850, 35, 1.10, 700, 600, 1.10]];
export const TEST_S = 8;
const TEST: Target[] = [{ id: -1, x: 2, y: 0, rel: 200, vs: 0, lvl: 3 }, { id: -2, x: -2, y: 0, rel: -200, vs: 600, lvl: 2 }, { id: -3, x: 1.9, y: 2.9, rel: -1000, vs: -600, lvl: 1 }, { id: -4, x: -1.9, y: 2.9, rel: 1000, vs: 0, lvl: 0 }];

export class Tcas {
  state: State = 'OFF'; targets: Target[] = []; ra: Advisory | null = null;
  private readonly tracks = new Map<number, Track>();
  private busy = false; private polled = -1e9; private stepped = -1e9;
  private raAt = 0; private raTurned = false; private raLow = false; private threats = new Set<number>();
  private queue: TcasWord[] = []; private saying = 0; private until = 0; private quiet = -1e9; private testT = NaN; private testing = false;
  constructor(private readonly s: Sim) {}

  /** Called by both indicators; works about five times a second whoever calls. */
  step(): void {
    const s = this.s, now = s.now(); if (now - this.stepped < 180) return; this.stepped = now;
    const t = s.get('E:SIMULATION TIME', 'second'), md = s.get('L:EMB120_TCAS_MD', 'number'), xp = s.get('TRANSPONDER STATE:1', 'enum'), dead = cb(s, 'F24');
    const p = s.get('L:EMB120_TCAS_TEST_T', 'number'); if (Number.isNaN(this.testT)) this.testT = p; if (p !== this.testT) { this.testT = p; this.testing = !dead && md > -2; }
    const since = t - this.testT; if (this.testing && (since < 0 || since >= TEST_S || dead || md <= -2)) { if (since >= TEST_S && !dead && md > -2) this.say('TCAS SYSTEM TEST OK'); this.testing = false; this.ra = null; }
    this.state = md <= -2 ? 'OFF' : dead ? 'FAIL' : this.testing ? 'TEST' : md < 0 || xp < 3 ? 'STBY' : md > 0 ? 'TA ONLY' : 'AUTO';
    if (this.state === 'TEST') { this.targets = TEST; this.ra = { sense: 1, rate: 0, fix: true, keep: false }; this.threats.clear(); }
    else if (this.state !== 'AUTO' && this.state !== 'TA ONLY') { this.tracks.clear(); this.targets = []; this.drop(); }
    else { this.poll(now, t); this.watch(t, this.state === 'AUTO'); }
    this.voice(now);
  }

  private poll(now: number, t: number): void {
    if (this.busy || now - this.polled < 950 || !this.s.traffic) return; this.polled = now; this.busy = true;
    void this.s.traffic().then((l) => { this.busy = false; if (l) this.take(l, t); }, () => { this.busy = false; });
  }

  /** Positions once a second; speeds from one to the next, smoothed. */
  take(list: Traffic[], t: number): void {
    for (const c of list) {
      const alt = c.alt * 3.28084, k = this.tracks.get(c.uId);
      if (![c.lat, c.lon, alt].every(Number.isFinite)) continue;
      const fresh: Track = { id: c.uId, lat: c.lat, lon: c.lon, alt, at: t, ve: 0, vn: 0, vs: 0, n: 0, x: 0, y: 0, z: 0, r: 99, close: 0, lvl: 0, taAt: -99, brg: [0, 0] };
      if (!k) { this.tracks.set(c.uId, fresh); continue; }
      const dt = t - k.at; if (dt < 0.4) continue;
      const vn = ((c.lat - k.lat) * 60) / dt, ve = ((c.lon - k.lon) * 60 * Math.cos((c.lat * Math.PI) / 180)) / dt, vs = ((alt - k.alt) / dt) * 60;
      if (dt > 6 || Math.hypot(vn, ve) > 0.4) { this.tracks.set(c.uId, fresh); continue; }   // lost for a while, or moved by the sim
      const g = k.n ? 0.5 : 1; k.vn += (vn - k.vn) * g; k.ve += (ve - k.ve) * g; k.vs += (vs - k.vs) * g; k.lat = c.lat; k.lon = c.lon; k.alt = alt; k.at = t; k.n++;
    }
    for (const [id, k] of this.tracks) if (t - k.at > 6) this.tracks.delete(id);
  }

  private watch(t: number, auto: boolean): void {
    const s = this.s, A = (n: string, u: string): number => s.get(n, u), lat = A('PLANE LATITUDE', 'degrees'), lon = A('PLANE LONGITUDE', 'degrees'), alt = A('PLANE ALTITUDE', 'feet'), agl = A('RADIO HEIGHT', 'feet'), vs = A('VERTICAL SPEED', 'feet per minute');
    const hd = (A('PLANE HEADING DEGREES TRUE', 'degrees') * Math.PI) / 180, sin = Math.sin(hd), cos = Math.cos(hd), oe = A('VELOCITY WORLD X', 'knots') / 3600, on = A('VELOCITY WORLD Z', 'knots') / 3600, ground = A('SIM ON GROUND', 'bool') > 0;
    const low = agl < 2500 && agl > -50, h = low && agl < 2350 ? agl : Math.max(2350, alt), L = SL.reduce((a, q) => (h >= q[0] ? q : a)), [, tauT, dT, zT, tauR, dR, zR, alim, miss] = L;
    if (agl < 900 || !low) this.raLow = agl < 900 && low; else if (agl > 1100) this.raLow = false;   // no RA below 1,000 ft
    const g = A('L:EMB120_SND_GPWS', 'number'); if (g > 0 && g < 12) this.quiet = s.now();   // stall, wind shear and ground warnings go first
    const hush = s.now() - this.quiet < 8000 && this.quiet > 0, raOk = auto && !ground && !this.raLow && !hush && tauR > 0, up = A('L:EMB120_TCAS_AB', 'number'), out: Target[] = []; let news = false; const hot: Track[] = [];
    for (const k of this.tracks.values()) {
      const dt = t - k.at, e = ((k.lon - lon) * 60 * Math.cos((lat * Math.PI) / 180)) + k.ve * dt, n = (k.lat - lat) * 60 + k.vn * dt, z = k.alt + (k.vs * dt) / 60 - alt, r = Math.hypot(e, n);
      if (r > 40 || !k.n) { k.lvl = 0; continue; } if (r < 0.08 && Math.abs(z) < 60 && Math.hypot(k.ve - oe, k.vn - on) < 0.006) continue;   // ourselves, should the list have us
      if (low && agl < 1700 && k.alt < alt - agl + 380) { k.lvl = 0; continue; }   // on the ground
      const re = k.ve - oe, rn = k.vn - on, rr = (e * re + n * rn) / Math.max(r, 0.01), vz = (k.vs - vs) / 60, v2 = re * re + rn * rn, tc = v2 > 1e-9 ? Math.max(0, -(e * re + n * rn) / v2) : 0, md = Math.hypot(e + re * tc, n + rn * tc);
      k.x = e * cos - n * sin; k.y = e * sin + n * cos; k.z = z; k.r = r; k.close = rr < 0 && r > 0.05 ? Math.min(60, tc) : 0; k.brg = [re, rn];
      const tz = z * vz < 0 ? -z / vz : 999, near = (tau: number, d: number): boolean => r < d || (rr < 0 && -(r * r - d * d) / (r * rr) < tau), level = (tau: number, zt: number): boolean => Math.abs(z) < zt || tz < tau;
      const was = k.lvl, known = k.n > 1, ta = known && near(tauT, dT) && level(tauT, zT) && !(rr > 0 && r > dT), ra = raOk && known && near(tauR, dR) && level(tauR, zR) && (md < Math.max(miss, dR) || r < dR) && (this.threats.has(k.id) || Math.abs(z + vz * tc) < zR);
      if (ta || ra) k.taAt = t;
      k.lvl = ra || (this.threats.has(k.id) && raOk && rr < 0) ? 3 : ta || (was >= 2 && t - k.taAt < 8) ? 2 : r < 6 && Math.abs(z) < 1200 ? 1 : 0;
      if (k.lvl === 3) hot.push(k); if (k.lvl === 2 && was < 2) news = true;
      if (k.lvl >= 2 || (z > (up === 2 ? -9900 : -2700) && z < (up === 1 ? 9900 : 2700))) out.push({ id: k.id, x: k.x, y: k.y, rel: z, vs: k.vs, lvl: k.lvl });
    }
    this.targets = out.sort((a, b) => a.lvl - b.lvl);
    if (news && !hot.length && !this.ra && !hush && !(agl < 500 && low)) this.say('TRAFFIC TRAFFIC');
    if (raOk) this.resolve(t, hot, vs, agl, low, alim); else this.drop();
  }

  /** Distance (ft) the closest threat would be left on our side `sense`, if from now + `wait` s we go at least `rate` ft/min that way. */
  private room(hot: Track[], vs: number, sense: number, rate: number, wait: number): number {
    return Math.min(...hot.map((k) => {
      const T = Math.max(2, k.close), v0 = (sense * vs) / 60, v1 = Math.max(v0, rate / 60), a = 8, tr = (v1 - v0) / a, T1 = Math.max(0, T - wait), own = v0 * Math.min(T, wait) + (T1 < tr ? v0 * T1 + (a * T1 * T1) / 2 : v0 * tr + (a * tr * tr) / 2 + v1 * (T1 - tr));
      return own - sense * (k.z + (k.vs / 60) * T);
    }));
  }

  private resolve(t: number, hot: Track[], vs: number, agl: number, low: boolean, alim: number): void {
    const now = this.ra; if (!now && !hot.length) return;
    if (!hot.length) { if (t - this.raAt < 5) return; this.drop(); this.say('CLEAR OF CONFLICT'); return; }
    const noDown = low && agl < 1100, age = t - this.raAt; this.threats = new Set(hot.map((k) => k.id));
    if (!now) {
      const cross = (q: number): boolean => hot.some((k) => q * k.z > 100), full = (q: number): number => (q < 0 && noDown ? -1e9 : this.room(hot, vs, q, 1500, 5)), rank = (q: number): number => full(q) + (full(q) >= alim && !cross(q) ? 1e5 : 0), sense: 1 | -1 = rank(1) >= rank(-1) ? 1 : -1;
      this.raAt = t; this.raTurned = false;
      if (this.room(hot, vs, sense, 0, 5) >= alim) { const fix = sense * vs < -300; this.ra = { sense, rate: 0, fix, keep: false }; this.say(fix ? 'LEVEL OFF' : 'MONITOR VERTICAL SPEED'); }
      else { const keep = sense * vs >= 1500; this.ra = { sense, rate: 1500, fix: true, keep }; this.say(keep ? 'MAINTAIN VERTICAL SPEED' : cross(sense) ? (sense > 0 ? 'CROSSING CLIMB' : 'CROSSING DESCEND') : sense > 0 ? 'CLIMB CLIMB' : 'DESCEND DESCEND'); }
      return;
    }
    const q = now.sense, set = (a: Partial<Advisory>, w: TcasWord): void => { this.ra = { ...now, keep: false, fix: true, ...a }; this.raAt = t; this.say(w); };
    if (q < 0 && noDown) { set({ sense: 1, rate: 1500 }, 'CLIMB NOW'); this.raTurned = true; return; }
    const T = Math.min(...hot.map((k) => k.close)), clear = hot.every((k) => -q * k.z >= alim);
    if (now.rate === 0) { if (age > 3 && T > 3 && !clear && this.room(hot, vs, q, 0, 2.5) < alim * 0.8) set({ rate: 1500 }, q > 0 ? 'CLIMB CLIMB' : 'DESCEND DESCEND'); return; }
    if (clear && age > 5 && this.room(hot, vs, q, 0, 2.5) >= alim) { set({ rate: 0 }, 'LEVEL OFF'); return; }
    if (age < 5 || T < 4) return;
    if (!this.raTurned && this.room(hot, vs, q, 2500, 2.5) < 100 && this.room(hot, vs, -q, 1500, 2.5) > 200 && !(q > 0 && noDown)) { this.raTurned = true; set({ sense: -q as 1 | -1, rate: 1500 }, q > 0 ? 'DESCEND NOW' : 'CLIMB NOW'); return; }
    if (now.rate < 2500 && this.room(hot, vs, q, 1500, 2.5) < alim * 0.6 && !(q < 0 && low && agl < 1550)) set({ rate: 2500 }, q > 0 ? 'INCREASE CLIMB' : 'INCREASE DESCENT');
  }
  private drop(): void { this.ra = null; this.threats.clear(); }

  private say(w: TcasWord): void { this.queue = /TRAFFIC|TEST/.test(w) ? this.queue.concat(w) : [w]; if (this.queue[0] === w && w !== 'TRAFFIC TRAFFIC') this.until = Math.min(this.until, this.s.now()); }
  private voice(now: number): void {
    const prev = this.saying, hush = now - this.quiet < 1500 && this.quiet > 0;
    if (hush || this.state === 'OFF' || this.state === 'FAIL') { this.queue = []; this.saying = 0; }
    else if (now >= this.until) { const w = prev ? undefined : this.queue.shift(); this.saying = w ? TCAS_WORDS.indexOf(w) + 1 : 0; if (w) this.until = now + (/VERTICAL|CROSSING|CLEAR|TEST/.test(w) ? 2400 : 1700); }
    if (this.saying !== prev) this.s.setL('EMB120_SND_TCAS', this.saying);
  }
}
const all = new WeakMap<Sim, Tcas>();
/** The one TCAS of the aircraft, shared by the two indicators. */
export function tcasOf(s: Sim): Tcas { let t = all.get(s); if (!t) { t = new Tcas(s); all.set(s, t); } return t; }
