import type { Sim } from '../sim';
import { preselected } from '../autoflight';
import { cb } from '../breakers';
import { GPWS_WORDS, GpwsWord } from './gpws-words';

export { GPWS_WORDS };
/** Height of each call-out, ft of radio altimeter. */
const CALLS: [GpwsWord, number][] = [['TEN', 10], ['TWENTY', 20], ['THIRTY', 30], ['FORTY', 40], ['FIFTY', 50], ['ONE HUNDRED', 100], ['FIVE HUNDRED', 500], ['ONE THOUSAND', 1000], ['TWENTY FIVE HUNDRED', 2500]];
const table = (T: [number, number][], x: number): number => {
  if (x <= T[0][0]) return T[0][1];
  for (let i = 1; i < T.length; i++) if (x <= T[i][0]) return T[i - 1][1] + ((T[i][1] - T[i - 1][1]) * (x - T[i - 1][0])) / (T[i][0] - T[i - 1][0]);
  return T[T.length - 1][1];
};
/** Ends (s) after which a warning that still holds is said again. */
const AGAIN: Partial<Record<GpwsWord, number>> = { STALL: 1.2, WINDSHEAR: 1.6, 'PULL UP': 2.0, TERRAIN: 1.6, 'TOO LOW TERRAIN': 3, 'TOO LOW GEAR': 3, 'TOO LOW FLAPS': 3, 'SINK RATE': 2.5, 'DONT SINK': 2.5, GLIDESLOPE: 3, 'BANK ANGLE': 3 };

/**
 * Ground proximity warning, stall and wind shear voices, minimums and height call-outs, altitude alert and autopilot disconnect tones. The EMB-120 manuals at hand name none of these words: the list
 * comes from recordings, the limits are those published for units of the Mark V class, rounded [EST]. One word at a time, the most urgent first.
 */
export class Gpws {
  private saying = 0; private until = 0; private readonly last: Partial<Record<GpwsWord, number>> = {}; private queue: GpwsWord[] = [];
  private t = 0; private ra = 0; private closure = 0; private wind = [0, 0]; private lost: [number, number][] = [];
  private inhT = NaN; private inhibit = false;
  private air = false; private climbed = false; private top = 0;
  private apPrev = false; private apAt = -1e9; private altSel = 0; private near: '' | 'far' | 'close' | 'held' = ''; private altAt = -1e9;
  private readonly sent: Record<string, number> = {};

  /** `on`: aural unit alive; `dh`: decision height set, 0 = none; `busy`: the aural warning is speaking (fire and red alarms go before call-outs). */
  step(s: Sim, on: boolean, dh: number, busy: boolean): void {
    const now = s.now(), dt = this.t ? (now - this.t) / 1000 : 0; this.t = now;
    const A = (n: string, u = 'number'): number => s.get(n, u), ground = A('SIM ON GROUND', 'bool') > 0, ra = A('RADIO HEIGHT', 'feet'), vs = A('VERTICAL SPEED', 'feet per minute'), ias = A('AIRSPEED INDICATED', 'knots');
    const jump = dt <= 0 || dt > 2 || Math.abs(ra - this.ra) > 1500, prev = this.ra, k = Math.min(1, dt / 1.5);
    const wd = (A('AMBIENT WIND DIRECTION', 'degrees') * Math.PI) / 180, wv = A('AMBIENT WIND VELOCITY', 'knots'), hd = (A('PLANE HEADING DEGREES TRUE', 'degrees') * Math.PI) / 180, wind = [wv * Math.cos(wd), wv * Math.sin(wd)];
    if (jump) { this.closure = 0; this.lost = []; } else {
      this.closure += (((this.ra - ra) / dt) * 60 - this.closure) * k;
      // F = head wind lost (kt/s over 19.07 = g; heading held, so a turn does not count) plus air going down over airspeed. A jump of 15 kt between two frames is new weather, not wind.
      const fall = (this.wind[0] - wind[0]) * Math.cos(hd) + (this.wind[1] - wind[1]) * Math.sin(hd);
      this.lost.push([dt, Math.abs(fall) > 15 ? 0 : fall / 19.07 - (dt * A('AMBIENT WIND Y', 'feet per second')) / Math.max(100, A('AIRSPEED TRUE', 'knots') * 1.688)]);
      for (let t = this.lost.reduce((a, q) => a + q[0], 0); t > 10; ) t -= (this.lost.shift() as [number, number])[0];
    }
    this.ra = ra; this.wind = wind;
    if (ground) { this.air = false; this.climbed = false; this.top = 0; } else { if (!this.air) { this.air = true; if (ra > 1000) this.climbed = true; } if (ra > 1000) this.climbed = true; this.top = Math.max(this.top, A('INDICATED ALTITUDE', 'feet')); }

    const raOk = !cb(s, 'H27'), unit = on && raOk && !cb(s, 'J25', 'J26') && !ground, gear = ['LEFT', 'CENTER', 'RIGHT'].every((g) => A(`GEAR ${g} POSITION`, 'percent') > 99), flap = A('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees'), sink = -vs;
    const W: Partial<Record<GpwsWord, boolean>> = {};
    W.STALL = on && ((!ground && !cb(s, 'D27+D28') && !(A('L:EMB120_SW_STLS1') > 0 && A('L:EMB120_SW_STLS2') > 0) && A('STALL WARNING', 'bool') > 0) || A('L:EMB120_STALL_TEST') === 3);
    if (unit) {
      // mode 7: a mean F of 0.105 over 10 s, or twice that over 5 s, between 50 and 1,500 ft: the hazard limit of the reactive systems [EST]
      W.WINDSHEAR = ra < 1500 && ra > 50 && this.lost.reduce((a, q) => a + q[1], 0) > 1.05;
      if (ra > 10 && ra < 2450) { W['PULL UP'] = sink > table([[10, 1500], [284, 1710], [2450, 7125]], ra); W['SINK RATE'] = !W['PULL UP'] && ra < 0.6035 * sink - 572; }   // mode 1
      const config = gear && flap > 20, near = !config && ra > 30 && ra < (gear ? 789 : 1650) && this.closure > 2000 + 1.7 * ra; W.TERRAIN = near; if (near && this.closure > 3000 + 2.2 * ra) W['PULL UP'] = true;   // mode 2
      if (!this.climbed && ra > 30 && ra < 1500 && !config && this.top - A('INDICATED ALTITUDE', 'feet') > 10 + 0.092 * ra) W['DONT SINK'] = true;   // mode 3
      if (this.climbed && ra > 30) {   // mode 4
        const high = table([[190, 500], [250, 1000]], ias);
        if (!gear && ra < high) W[ias < 190 ? 'TOO LOW GEAR' : 'TOO LOW TERRAIN'] = true; else if (gear && flap < 20 && ra < table([[159, 245], [250, 1000]], ias)) W[ias < 159 ? 'TOO LOW FLAPS' : 'TOO LOW TERRAIN'] = true;
      }
      W.GLIDESLOPE = gear && ra > 50 && ra < 1000 && [1, 2].some((i) => A(`NAV HAS GLIDE SLOPE:${i}`, 'bool') > 0 && Math.abs(A(`NAV CDI:${i}`)) < 120 && (A(`NAV GSI:${i}`) / 119) * 2 > 1.3) && vs < 0 && !this.inhibit;   // mode 5
      W['BANK ANGLE'] = Math.abs(A('PLANE BANK DEGREES', 'degrees')) > table([[5, 10], [30, 10], [150, 40], [2450, 40]], ra) && ra > 5;
      if (!jump && prev > ra) {   // going down through a height
        const down = (h: number): boolean => prev > h && ra <= h;
        if (dh > 0 && down(dh)) this.queue.push('MINIMUMS'); else if (dh > 0 && down(dh + 80)) this.queue.push('APPROACHING MINIMUMS');
        else { const c = CALLS.find(([, h]) => down(h)); if (c) this.queue = this.queue.filter((q) => /MINIMUMS/.test(q)).concat(c[0]); }
      }
    }
    // GPWS TEST, on the ground or above 1,000 ft: BELOW G/S and GLIDESLOPE once, a second of silence, GPWS and WHOOP WHOOP PULL UP again and again; a short push runs 7 s of it
    const p = A('L:EMB120_SW_GPWST_T'), since = A('E:SIMULATION TIME', 'second') - p, test = on && raOk && !cb(s, 'J25', 'J26') && (ground || ra > 1000) && p > 0 && since >= 0 && since < (A('L:EMB120_SW_GPWST_DN') > 0 ? 30 : 7);
    if (test) { for (const k of GPWS_WORDS) W[k] = false; W.GLIDESLOPE = since < 1; W['PULL UP'] = since > 2.2; this.queue = []; }
    // a push on BELOW G/S keeps the glide slope voice quiet until the aircraft is on the ground or back above 1,000 ft
    const push = A('L:EMB120_SW_GSINH_T'); if (push !== this.inhT) { if (!Number.isNaN(this.inhT) && !ground && ra < 1000) this.inhibit = true; this.inhT = push; } if (ground || ra > 1000) this.inhibit = false;
    s.setL('EMB120_GS_LT', test ? (since < 2.2 ? 1 : 0) : W.GLIDESLOPE ? 1 : 0);
    s.setL('EMB120_GPWS_LT', test ? (since >= 2.2 ? 1 : 0) : (['PULL UP', 'TERRAIN', 'SINK RATE', 'DONT SINK', 'TOO LOW TERRAIN', 'TOO LOW GEAR', 'TOO LOW FLAPS'] as GpwsWord[]).some((k) => W[k]) ? 1 : 0);
    if (!on || ground) this.queue = [];
    // tones: autopilot off (not while SYNC is pressed); 1,000 ft before the selected altitude, and 250 ft away from it once held
    const ap = A('AUTOPILOT MASTER', 'bool') > 0; if (this.apPrev && !ap && A('L:EMB120_AP_DISC_ALERT') > 0 && A('L:EMB120_AP_SYNC') <= 0) this.apAt = now; if (ap || A('L:EMB120_AP_DISC_ALERT') > 0) this.apPrev = ap;
    const sel = preselected(s), off = Math.abs(sel - A('INDICATED ALTITUDE', 'feet')), was = this.near;
    if (sel !== this.altSel || ground || sel <= 0) { this.altSel = sel; this.near = off > 1000 ? 'far' : off > 250 ? 'close' : 'held'; }
    else if (off > 1000) this.near = 'far'; else if (off < 200) this.near = 'held'; else if (was === 'far' || (was === 'held' && off > 250)) { this.near = 'close'; if (!(gear && flap > 20) && !cb(s, 'H31')) this.altAt = now; }
    this.set(s, 'APDISC', on && now - this.apAt < 1500 ? 1 : 0); this.set(s, 'ALTALERT', on && now - this.altAt < 1000 ? 1 : 0);

    // one word at a time
    if (!on) { this.saying = 0; this.until = 0; } else if (now >= this.until) {
      this.saying = 0; const w = GPWS_WORDS.find((x) => W[x] && now - (this.last[x] ?? -1e9) >= (AGAIN[x] ?? 0) * 1000), next = w && !(busy && w !== 'STALL' && w !== 'PULL UP' && w !== 'WINDSHEAR') ? w : !w && !busy ? this.queue.shift() : undefined;
      if (next && now >= this.until + 120) { this.saying = GPWS_WORDS.indexOf(next) + 1; this.last[next] = now; this.until = now + (next === 'PULL UP' ? 1700 : /^(TEN|TWENTY|THIRTY|FORTY|FIFTY)$/.test(next) ? 450 : / /.test(next) ? 1150 : 850); }
    }
    this.set(s, 'GPWS', this.saying);
  }
  private set(s: Sim, k: string, v: number): void { if (this.sent[k] !== v) { this.sent[k] = v; s.setL(`EMB120_SND_${k}`, v); } }
}
