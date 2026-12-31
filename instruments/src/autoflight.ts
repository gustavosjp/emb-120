import { failing } from './failures';
import { cb } from './breakers';
import { altMissed, powered, preselected } from './nav';
import { LV, type Sim } from './sim';

/**
 * What the sim's autopilot does not have of the Collins one: two computers with a transfer switch, ALT SEL as a mode of its own, CLIMB and DSC, the turn knob, the vertical trim switch in every
 * mode, SYNC on the control wheel, and the electric trim switch that lets the autopilot go. The sim flies the modes; this only sends it references.
 * Local variables: EMB120_AP_CLM / _DSC (mode in use), EMB120_AP_ALTSEL (0 off, 1 armed, 2 capturing), EMB120_ALT_PRE (altitude preselector), EMB120_AP_TURN (turn knob, degrees, right +), EMB120_AP_WHL
 * (a counter: every notch of the pedestal switch adds or takes one), EMB120_AP_HOLD (+1 / -1 while that switch is held), EMB120_AP_SYNC (1 = the servos are let go), EMB120_AP_XFR (computer in use), EMB120_AP_PUP (the lights flash after power-up), EMB120_AP_COLD (no vertical modes yet).
 */
const on = (s: Sim, n: string): boolean => s.get(n, 'bool') > 0;
const lv = (s: Sim, n: string): number => s.get(`L:EMB120_${n}`, 'number');
const FLC = 'AUTOPILOT FLIGHT LEVEL CHANGE', VSH = 'AUTOPILOT VERTICAL HOLD', ALT = 'AUTOPILOT ALTITUDE LOCK', GS = 'AUTOPILOT GLIDESLOPE ACTIVE', AP = 'AUTOPILOT MASTER', GA = 'AUTOPILOT TAKEOFF POWER ACTIVE', PIT = 'AUTOPILOT PITCH HOLD';
const HDG = 'AUTOPILOT HEADING LOCK', NAV = 'AUTOPILOT NAV1 LOCK', APR = 'AUTOPILOT APPROACH HOLD', BC = 'AUTOPILOT BACKCOURSE HOLD';
const ias = (s: Sim): number => s.get('AIRSPEED INDICATED', 'knots'), vs = (s: Sim): number => s.get('VERTICAL SPEED', 'feet per minute');
const alt = (s: Sim): number => s.get('INDICATED ALTITUDE', 'feet'), slot = (s: Sim): number => s.get('AUTOPILOT ALTITUDE LOCK VAR', 'feet');
const lateral = (s: Sim): boolean => [HDG, NAV, APR, BC].some((v) => on(s, v));
export { altMissed, preselected };
/** A flight guidance computer with its supplies in: 1 = D19 to D21, 2 = D22 to D24. */
export const fgcOk = (s: Sim, k: number): boolean => !failing(s, 'AP_COMP', k) && !(k === 1 ? cb(s, 'D19', 'D20', 'D21') : cb(s, 'D22', 'D23', 'D24'));
/** Computer in use, chosen with the AP transfer switches of the glareshield; without the breaker of the transfer box it is always the pilot's [EST]. */
export const computer = (s: Sim): 1 | 2 => (s.get(`L:${LV.apXfr}`, 'number') > 0 && !cb(s, 'D18') ? 2 : 1);

/** Speed of CLIMB: 170 KIAS at sea level, 155 at 20,000 ft and above (computer P/N 622-8135-402 MOD 71). */
export const climbSpeed = (ft: number): number => 170 - 15 * Math.min(1, Math.max(0, ft / 20000));
export const DSC_VS = -2000;   // average rate of DSC

const clear = (s: Sim): void => { s.setL('EMB120_AP_CLM', 0); s.setL('EMB120_AP_DSC', 0); };
/** Vertical modes wait for a flight director lateral mode or the autopilot, for the glideslope to be let go and for the 3 minutes after power-up. */
const locked = (s: Sim): boolean => on(s, GS) || lv(s, 'AP_COLD') > 0 || (!on(s, AP) && !lateral(s) && !on(s, GA));
const HIGH = 99900, LOW = 0;   // selected altitudes the aircraft never reaches
/**
 * ALT of the sim flies to its selected altitude whatever that is, also when it changes later (seen in flight, 29 Dec 2026). So while ALT is on that altitude is the one held, not the preselector's, and it is
 * moved before a mode is changed: on to the altitude of now, off to the preselected one or out of reach, or the sim would capture again at once. `told` is what was sent here, for Autoflight to know.
 */
let told: number | null = null, altAsked = false;
function setSlot(s: Sim, v: number): void { told = v; s.key('AP_ALT_VAR_SET_ENGLISH', v); }
function leaveAlt(s: Sim): void { if (on(s, ALT)) setSlot(s, lv(s, 'AP_ALTSEL') > 0 ? preselected(s) : vs(s) < 0 ? LOW : HIGH); }
function dropVertical(s: Sim): void { leaveAlt(s); clear(s); if (on(s, FLC)) s.key('FLIGHT_LEVEL_CHANGE'); if (on(s, VSH)) s.key('AP_PANEL_VS_HOLD'); if (on(s, ALT)) s.key('AP_ALT_HOLD'); }
export function pressIas(s: Sim): void {
  if (locked(s)) return; leaveAlt(s); const was = lv(s, 'AP_CLM') > 0; clear(s); s.key('AP_SPD_VAR_SET', Math.round(ias(s))); if (!(was && on(s, FLC))) s.key('FLIGHT_LEVEL_CHANGE');   // from CLM the sim's mode is already the right one
}
export function pressVs(s: Sim): void {
  if (locked(s)) return; leaveAlt(s); const was = lv(s, 'AP_DSC') > 0; clear(s); s.key('AP_VS_VAR_SET_ENGLISH', Math.round(vs(s) / 100) * 100); if (!(was && on(s, VSH))) s.key('AP_PANEL_VS_HOLD');
}
export function pressAlt(s: Sim): void { if (locked(s)) return; clear(s); if (lv(s, 'AP_ALTSEL') > 1) s.setL('EMB120_AP_ALTSEL', 0); if (on(s, ALT)) leaveAlt(s); else { setSlot(s, Math.round(alt(s))); altAsked = true; } s.key('AP_ALT_HOLD'); }
export function pressAltSel(s: Sim): void { if (on(s, GS) || lv(s, 'AP_COLD') > 0) return; s.setL('EMB120_AP_ALTSEL', lv(s, 'AP_ALTSEL') > 0 ? 0 : 1); }
export function pressClimb(s: Sim): void {
  if (locked(s)) return; const was = lv(s, 'AP_CLM') > 0; clear(s);
  if (was) { if (on(s, FLC)) s.key('FLIGHT_LEVEL_CHANGE'); return; }
  s.setL('EMB120_AP_CLM', 1); s.setL('EMB120_AP_ALTSEL', 1); if (on(s, ALT)) setSlot(s, preselected(s)); s.key('AP_SPD_VAR_SET', Math.round(climbSpeed(alt(s)))); if (!on(s, FLC)) s.key('FLIGHT_LEVEL_CHANGE');   // CLIMB and DSC arm ALT SEL by themselves
}
export function pressDescent(s: Sim): void {
  if (locked(s)) return; const was = lv(s, 'AP_DSC') > 0; clear(s);
  if (was) { if (on(s, VSH)) s.key('AP_PANEL_VS_HOLD'); return; }
  s.setL('EMB120_AP_DSC', 1); s.setL('EMB120_AP_ALTSEL', 1); if (on(s, ALT)) setSlot(s, preselected(s)); s.key('AP_VS_VAR_SET_ENGLISH', Math.min(0, Math.round(vs(s) / 100) * 100)); if (!on(s, VSH)) s.key('AP_PANEL_VS_HOLD');
}
/** NAV and APPR: until the course is captured the selected heading is flown, so HDG comes on with them. */
export function pressNav(s: Sim, event: 'AP_NAV1_HOLD' | 'AP_APR_HOLD'): void {
  if (!on(s, event === 'AP_NAV1_HOLD' ? NAV : APR) && !on(s, HDG) && Math.abs(s.get('NAV CDI:1', 'number')) > 60) s.key('AP_PANEL_HEADING_HOLD');
  s.key(event);
}
export const wheel = (s: Sim, dir: number): void => s.setL('EMB120_AP_WHL', lv(s, 'AP_WHL') + dir);

export class Autoflight {
  private seen: number | null = null;
  private since = 0;      // when the mode in use was selected: the sim takes a moment to report it
  private mode = '';
  private offset = 0;     // knots added to the climb profile by the trim switch
  private rate = 0; private goal = DSC_VS; private stepAt = 0; private sent = 0;
  private held: number | null = null; private lockAt = -1e9; private altKeyAt = -1e9;   // altitude held, since when, and when ALT was last asked for by a key
  private slotSent: number | null = null; private slotAt = 0; private slotOld = NaN; private slotIs = 0; private slotOk = true;   // sent, when, what stood there before, what the sim reads back for it, and whether it has
  private far = HIGH; private pre = 0; private lockWas = false; private capAt = 0;
  private sync = 0; private wasOn = false; private resumeAt = 0; private modes: [string, string][] = []; private vsNow = 0; private iasNow = 0;
  private heard = false; private trimmed = false;
  private apWas: boolean | null = null; private xfr: number | null = null; private okWas: boolean | null = null; private pupUntil = 0; private coldUntil = 0;
  private bank: number | null = null; private bankAt = 0; private sign = -1; private wrongAt = 0; private dropAt = 0; private holdAt = 0; private slewAt = 0; private dropped = false; private navWant = '';
  /** True while the servos are off only because SYNC is pressed: no disconnect warning. */
  syncing = false;

  step(s: Sim, now: number, ground: boolean): void {
    if (!this.heard) { this.heard = true; s.onKey?.(['ELEV_TRIM_UP', 'ELEV_TRIM_DN'], () => { this.trimmed = true; }); s.onKey?.(['AP_ALT_HOLD', 'AP_ALT_HOLD_ON', 'AP_PANEL_ALTITUDE_HOLD', 'AP_PANEL_ALTITUDE_ON'], () => { altAsked = true; }); }
    if (this.trimmed) { this.trimmed = false; if (on(s, AP)) s.key('AUTOPILOT_OFF'); }   // the electric trim switch lets the autopilot go
    this.computers(s, now); this.engage(s, now);
    this.basicPitch(s, now); this.vertical(s, now); this.altitude(s, now); this.preselector(s, now); this.turnWheel(s, now); this.syncButton(s, now, ground); this.turnKnob(s, now);
  }

  /** Transfer switch, loss of the computer in use, and what follows its power-up. */
  private computers(s: Sim, now: number): void {
    const k = computer(s), ok = fgcOk(s, k) && powered(s, 'dc2');
    if (this.okWas === null) { this.okWas = ok; this.xfr = k; }
    if (k !== this.xfr) { this.xfr = k; if (on(s, AP)) s.key('AUTOPILOT_OFF'); }
    if (ok && !this.okWas) { this.pupUntil = now + 5000; this.coldUntil = now + 180000; }
    if (!ok && this.okWas) { if (on(s, AP)) s.key('AUTOPILOT_OFF'); s.key('YAW_DAMPER_OFF');   // ON and OFF, never the toggle: the sim moves the yaw damper by itself when the autopilot changes
    }
    this.okWas = ok; s.setL('EMB120_AP_PUP', now < this.pupUntil ? 1 : 0); s.setL('EMB120_AP_COLD', now < this.coldUntil ? 1 : 0);
    // the autopilot follows the navigation source of the side whose computer is in use
    const src = s.get(`L:${LV.navSource(k)}`, 'number'), gps = src === 2, rx = gps ? 0 : src === 1 ? 3 - k : k, want = `${rx}`;
    if (want !== this.navWant) { const first = this.navWant === ''; this.navWant = want; if (!first || rx !== 1) { if (gps !== on(s, 'GPS DRIVES NAV1')) s.key('TOGGLE_GPS_DRIVES_NAV1'); if (rx) s.key('AP_NAV_SELECT_SET', rx); } }
  }
  /** What engaging and letting go do to the modes. */
  private engage(s: Sim, now: number): void {
    const ap = on(s, AP); if (this.apWas === null) this.apWas = ap;
    if (ap && !this.apWas && !this.syncing) {   // engaging cancels the vertical modes and go-around, brings the yaw damper on, and keeps the bank of the moment
      dropVertical(s); if (on(s, GA)) s.key('AUTO_THROTTLE_TO_GA'); s.key('YAW_DAMPER_ON');
      if (!lateral(s)) this.holdBank(s, now);
    }
    if (!ap && this.apWas && !this.syncing && !lateral(s)) dropVertical(s);   // let go in the basic lateral mode: the flight director loses its vertical modes too
    if (!ap && !this.syncing) this.bank = null;
    this.apWas = ap;
  }

  /**
   * Basic vertical mode: engaged without a vertical mode, the autopilot holds the pitch attitude of the moment. systems.cfg asks the sim for it (default_pitch_mode = 1); if the sim comes out of another mode
   * without it, nothing would command the elevator, so it is asked for here, three times at most.
   */
  private basicPitch(s: Sim, now: number): void {
    if (!on(s, AP) || this.syncing || [VSH, FLC, ALT, GS, GA, PIT].some((v) => on(s, v))) { this.noPitchAt = 0; if (!on(s, AP) || on(s, PIT)) this.pitchAsked = 0; return; }
    if (!this.noPitchAt) { this.noPitchAt = now; return; }
    if (now - this.noPitchAt < 1000 || this.pitchAsked >= 3) return;
    this.pitchAsked++; this.noPitchAt = now; s.key('AP_PITCH_LEVELER_ON'); s.key('SYNC_FLIGHT_DIRECTOR_PITCH');   // the first takes 0 deg as its reference, the second the attitude of now
  }
  private noPitchAt = 0; private pitchAsked = 0;

  private holdBank(s: Sim, now: number): void { const b = -s.get('PLANE BANK DEGREES', 'degrees'); this.bank = Math.abs(b) < 5 ? 0 : Math.max(-30, Math.min(30, b)); this.bankAt = now; this.wrongAt = 0; }
  /**
   * Turn knob: up to 30 deg of bank. Out of its detent it takes HDG, NAV and B/C off; it does nothing in APPR, nor while SYNC is pressed. Back in the detent the wings are levelled; a bank flown with SYNC or
   * found on engaging is kept until the knob moves or a lateral mode is chosen. The sign of the sim's bank reference is checked against what the aircraft does.
   */
  private turnKnob(s: Sim, now: number): void {
    const k = lv(s, 'AP_TURN'), apr = on(s, APR);
    if (!on(s, AP) || this.syncing || apr) { if (apr) this.bank = null; return; }
    if (k !== 0) {
      if (this.bank !== k) { this.bank = k; this.bankAt = now; this.wrongAt = 0; }
      if (lateral(s) && now - this.dropAt > 1000) { this.dropAt = now; if (on(s, HDG)) s.key('AP_PANEL_HEADING_HOLD'); if (on(s, BC)) s.key('AP_BC_HOLD'); if (on(s, NAV)) s.key('AP_NAV1_HOLD'); }
    } else if (lateral(s)) { this.bank = null; return; } else if (this.bank !== null && this.knobWas !== 0) { this.bank = 0; this.bankAt = now; }
    this.knobWas = k; if (this.bank === null) return;
    if (!on(s, 'AUTOPILOT BANK HOLD') && now - this.dropAt > 500) { this.dropAt = now; s.key('AP_BANK_HOLD_ON'); }
    const real = -s.get('PLANE BANK DEGREES', 'degrees');
    if (Math.abs(this.bank) >= 10 && real * this.bank < 0 && Math.abs(real) > 5 && now - this.bankAt > 5000) { if (!this.wrongAt) this.wrongAt = now; else if (now - this.wrongAt > 2000) { this.sign = -this.sign; this.bankAt = now; this.wrongAt = 0; } } else this.wrongAt = 0;
    s.setA?.('AUTOPILOT BANK HOLD REF', 'degrees', this.sign * this.bank);
  }
  private knobWas = 0;

  private vertical(s: Sim, now: number): void {
    const clm = lv(s, 'AP_CLM') > 0, dsc = lv(s, 'AP_DSC') > 0, m = clm ? 'CLM' : dsc ? 'DSC' : '';
    if (m !== this.mode) { this.mode = m; this.since = now; this.offset = 0; this.goal = DSC_VS; this.rate = Math.min(0, Math.round(vs(s) / 100) * 100); this.stepAt = now; this.sent = 0; }
    if (!m || this.syncing) return;
    if (now - this.since > 1500 && !on(s, clm ? FLC : VSH)) { clear(s); return; }   // captured the altitude, or another mode was selected
    if (clm) { const v = Math.round(climbSpeed(alt(s)) + this.offset); if (v !== this.sent) { this.sent = v; s.key('AP_SPD_VAR_SET', v); } }
    else if (this.rate !== this.goal && now - this.stepAt >= 1000) { this.stepAt = now; const d = this.goal - this.rate; this.rate += Math.sign(d) * Math.min(100, Math.abs(d)); s.key('AP_VS_VAR_SET_ENGLISH', this.rate); }   // a gradual descent: 100 ft/min more each second [EST]
  }

  /** The altitude held: the preselected one after a capture, else the one at which ALT was pressed; the trim switch moves it by 25 ft. */
  private altitude(s: Sim, now: number): void {
    const lock = on(s, ALT);
    if (altAsked) { altAsked = false; this.altKeyAt = now; }
    const rise = lock && !this.lockWas, asked = now - this.altKeyAt < 1500;
    // ALT SEL: capture when the sim levels off for the preselected altitude; ALT ARM stays lit until it is held
    const sel = lv(s, 'AP_ALTSEL'), capture = sel === 1 && rise && !asked && Math.abs(preselected(s) - alt(s)) < 1500;
    if (capture) { s.setL('EMB120_AP_ALTSEL', 2); this.capAt = now; }
    else if (sel === 2 && (!lock || now - this.capAt > 30000 || (now - this.capAt > 2000 && Math.abs(preselected(s) - alt(s)) < 40 && Math.abs(vs(s)) < 200))) s.setL('EMB120_AP_ALTSEL', lock ? 0 : 1);
    if (sel && on(s, GS)) s.setL('EMB120_AP_ALTSEL', 0);
    this.lockWas = lock;
    if (!lock) this.held = null; else if (rise || this.held === null) { this.held = capture || (sel === 2 && !rise) ? preselected(s) : Math.round(alt(s)); this.lockAt = now; }
  }

  /** Keeps the sim's selected altitude: the one held while ALT is on, else the preselected one, or out of reach while a vertical mode flies with ALT SEL off, since the sim would arm it by itself. A change from outside (a key, a hardware panel) moves the preselector. */
  private preselector(s: Sim, now: number): void {
    const cur = slot(s); if (this.slotSent === null) { this.slotSent = this.slotIs = cur; if (!lv(s, 'ALT_PRE')) s.setL('EMB120_ALT_PRE', Math.round(cur / 100) * 100); this.pre = preselected(s); return; }
    if (told !== null) { this.slotSent = this.slotIs = told; told = null; this.slotOk = false; this.slotAt = now; this.slotOld = cur; }
    if (Math.abs(cur - this.slotIs) <= 1) this.slotOk = true;
    else if (now - this.slotAt > 1500 && !this.slotOk) { if (cur !== this.slotOld) { this.slotIs = cur; this.slotOk = true; } else if (now - this.slotAt > 5000) this.slotSent = this.slotIs = cur; }   // the sim made another value of it, or did not take it: then once more
    else if (this.slotOk) {
      const d = cur - this.slotIs, fake = this.slotSent === HIGH || this.slotSent === LOW, step = fake ? Math.abs(d) <= 5000 : this.held !== null && Math.abs(d) <= 1000 && d % 100 === 0; this.slotSent = this.slotIs = cur;   // a step counts from the preselector
      if (now - this.lockAt > 2000 && (step || cur <= 45000)) s.setL('EMB120_ALT_PRE', Math.max(0, step ? preselected(s) + d : cur));   // as ALT comes on the sim may write the altitude of the moment itself
    }
    const pre = preselected(s);
    if (pre !== this.pre) { this.pre = pre; if (lv(s, 'AP_ALTSEL') === 2) { s.setL('EMB120_AP_ALTSEL', 1); if (on(s, ALT)) { this.held = null; leaveAlt(s); s.key('AP_ALT_HOLD'); } } }   // the knob turned while capturing: back to armed, without a vertical mode
    const v = vs(s), ref = s.get('AUTOPILOT AIRSPEED HOLD VAR', 'knots'), flc = on(s, FLC);
    if (this.far === HIGH ? v < -300 || (flc && v < 100 && ias(s) < ref - 5) : v > 300 || (flc && v > -100 && ias(s) > ref + 5)) this.far = this.far === HIGH ? LOW : HIGH;
    const free = (on(s, AP) || on(s, 'AUTOPILOT FLIGHT DIRECTOR ACTIVE')) && !on(s, ALT) && lv(s, 'AP_ALTSEL') <= 0 && !this.syncing, want = this.held !== null ? this.held : free ? this.far : pre;
    if (told === null && want !== this.slotSent && now - this.slotAt > 300) this.select(s, now, want);
  }

  private select(s: Sim, now: number, v: number): void { this.slotOld = slot(s); this.slotSent = this.slotIs = v; this.slotOk = false; this.slotAt = now; s.key('AP_ALT_VAR_SET_ENGLISH', v); }

  private limitAt = 0;
  private turnWheel(s: Sim, now: number): void {
    const n = lv(s, 'AP_WHL'), d = this.seen === null ? 0 : n - this.seen, h = Math.sign(lv(s, 'AP_HOLD')); this.seen = n;
    // basic pitch mode: 15 deg up, 10 down; the sim's own limit is the same both ways. Beyond them it comes back
    const nose = -s.get('PLANE PITCH DEGREES', 'degrees'), room = (up: boolean): boolean => (up ? nose < 15 : nose > -10);
    if (on(s, AP) && !this.syncing && ![VSH, FLC, ALT, GS, GA].some((v) => on(s, v)) && (nose > 15.5 || nose < -10.5) && now - this.limitAt > 500) { this.limitAt = now; s.key(nose > 0 ? 'AP_PITCH_REF_INC_DN' : 'AP_PITCH_REF_INC_UP'); }
    if (on(s, GS)) return;   // dead after glideslope capture
    if (!h) { this.holdAt = 0; this.dropped = false; } else {   // held for more than a second: the vertical mode goes off, and the pitch attitude moves 1 deg/s until it is released
      if (!this.holdAt) this.holdAt = now;
      if (now - this.holdAt > 1000) { if (!this.dropped) { this.dropped = true; if (!on(s, GA)) dropVertical(s); this.slewAt = now; } if (now - this.slewAt >= 500) { this.slewAt = now; if (room(h > 0)) s.key(h > 0 ? 'AP_PITCH_REF_INC_UP' : 'AP_PITCH_REF_INC_DN'); } }
    }
    if (!d) return;
    if (on(s, ALT) && this.held !== null) this.held += 25 * d;
    else if (this.mode === 'CLM') this.offset -= d;                     // nose up = slower
    else if (this.mode === 'DSC') { this.goal = Math.min(0, this.goal + 200 * d); this.rate = this.goal; s.key('AP_VS_VAR_SET_ENGLISH', this.rate); }
    else if (on(s, VSH)) s.key('AP_VS_VAR_SET_ENGLISH', Math.round(s.get('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute') / 200) * 200 + d * 200);
    else if (on(s, FLC)) s.key('AP_SPD_VAR_SET', Math.round(s.get('AUTOPILOT AIRSPEED HOLD VAR', 'knots')) - d);
    else if (room(d > 0)) for (let k = 0; k < Math.min(10, Math.abs(d)); k++) s.key(d > 0 ? 'AP_PITCH_REF_INC_UP' : 'AP_PITCH_REF_INC_DN');
  }

  private syncButton(s: Sim, now: number, ground: boolean): void {
    const q = lv(s, 'AP_SYNC') > 0 ? 1 : 0;
    if (q && !this.sync) {
      if (on(s, GS) || ground) { s.setL('EMB120_AP_SYNC', 0); return; }   // no effect while the glideslope is tracked
      if (on(s, GA)) s.key('AUTO_THROTTLE_TO_GA');   // SYNC cancels go-around
      this.wasOn = on(s, AP);
      if (this.wasOn) {
        this.syncing = true; const M: [string, string][] = [[HDG, 'AP_PANEL_HEADING_HOLD'], [NAV, 'AP_NAV1_HOLD'], [APR, 'AP_APR_HOLD'], [VSH, 'AP_PANEL_VS_HOLD'], [FLC, 'FLIGHT_LEVEL_CHANGE'], [ALT, 'AP_ALT_HOLD']];
        this.modes = M.filter(([v]) => on(s, v)); s.key('AUTOPILOT_OFF');
      }
    }
    if (!q && this.sync) {
      if (this.wasOn) s.key('AUTOPILOT_ON');
      this.resumeAt = now + 600; this.vsNow = Math.round(vs(s) / 100) * 100; this.iasNow = Math.round(ias(s));
    }
    this.sync = q;
    if (this.resumeAt && now >= this.resumeAt) {   // the modes stay, their references become those of the moment
      this.resumeAt = 0; const had = (v: string): boolean => (this.wasOn ? this.modes.some(([n]) => n === v) : on(s, v));
      if (had(VSH)) { this.rate = this.goal = Math.min(0, this.vsNow); s.key('AP_VS_VAR_SET_ENGLISH', this.vsNow); }
      if (had(FLC)) { this.offset = Math.round(this.iasNow - climbSpeed(alt(s))); s.key('AP_SPD_VAR_SET', this.iasNow); }
      if (this.wasOn) for (const [v, k] of this.modes) if (!on(s, v)) s.key(k);
      if (!had(VSH) && !had(FLC) && !had(ALT)) s.key('SYNC_FLIGHT_DIRECTOR_PITCH');
      if (had(ALT) && on(s, ALT)) { s.key('AP_ALT_HOLD'); s.key('AP_ALT_HOLD'); this.held = Math.round(alt(s)); }   // off and on again: holds the altitude of now
      if (this.wasOn && ![HDG, NAV, APR].some(had)) this.holdBank(s, now);
      this.since = now; this.wasOn = false; this.modes = [];
    }
    if (!q && !this.resumeAt) this.syncing = false;
  }
}
