import { failing } from './failures';
import { cb } from './breakers';
import { C, angDiff, clamp, rad } from './draw';
import { adfBearing } from './radio-mode';
import { LV, Sim } from './sim';

/** Attitude in display conventions: pitch up +, roll right-wing-down +. The sim's PLANE PITCH/BANK are the other way round
 * (to confirm on the first flight: if the horizon turns the wrong way, flip ROLL_SIGN / PITCH_SIGN). */
export const PITCH_SIGN = -1, ROLL_SIGN = -1;

export function attitude(sim: Sim): { pitch: number; roll: number; slip: number } {
  return {
    pitch: PITCH_SIGN * sim.get('PLANE PITCH DEGREES', 'degrees'),
    roll: ROLL_SIGN * sim.get('PLANE BANK DEGREES', 'degrees'),
    slip: sim.get('TURN COORDINATOR BALL', 'position 128') / 127,   // -1..1, + = ball right
  };
}

export function heading(sim: Sim): number { return sim.get('PLANE HEADING DEGREES MAGNETIC', 'degrees'); }

/** EMB-120 electrical bus indices matching systems.cfg [ELECTRICAL] (1..12). */
export const BUS = { central: 1, dc1: 2, dc2: 3, dc3: 4, aux: 5, emerg1: 6, emerg2: 7, hot: 8, backup: 9, ac_ess: 10, ac_emerg: 11, radio: 12, rm1a: 13, rm2c: 14 } as const;
export type BusId = keyof typeof BUS;

/** Voltage on a specific EMB-120 bus: reads the sim's multi-bus voltage, or OverheadSys's mirror L: var when the sim/test only populates legacy vars. */
export function busVolts(sim: Sim, bus: BusId): number {
  const idx = BUS[bus], v = idx <= 12 ? sim.get(`ELECTRICAL MAIN BUS VOLTAGE:${idx}`, 'volts') : 0;
  // the solver decides whether the bus is alive, the sim gives its volts (13 and 14 exist only in the solver)
  if (sim.get('L:EMB120_ELEC_READY', 'bool') > 0) { const lv = sim.get(`L:EMB120_ELEC_V_${idx}`, 'volts'); return lv > 0 && v > 0.5 ? v : lv; }
  if (v > 0.5) return v;
  // Pre-init / legacy fallback (e.g. browser preview before first OverheadSys tick)
  if (bus === 'backup') return 24;
  return Math.max(sim.get('ELECTRICAL MAIN BUS VOLTAGE:1', 'volts'), sim.get('ELECTRICAL MAIN BUS VOLTAGE', 'volts'));
}

/** Whether the given EMB-120 bus (or any main/emergency DC bus if omitted) has usable power (> 18 V). */
export function powered(sim: Sim, bus?: BusId): boolean {
  if (bus) return busVolts(sim, bus) > 18;
  const v = (n: string): number => sim.get(n, 'volts');
  return Math.max(
    busVolts(sim, 'central'), busVolts(sim, 'dc1'), busVolts(sim, 'dc2'), busVolts(sim, 'emerg1'),
    v('ELECTRICAL MAIN BUS VOLTAGE'), v('ELECTRICAL GENALT BUS VOLTAGE:1'), v('ELECTRICAL GENALT BUS VOLTAGE:2'),
    sim.get('ELECTRICAL MASTER BATTERY:1', 'bool') > 0 ? v('ELECTRICAL BATTERY VOLTAGE:1') : 0,
  ) > 18;
}

export type Kind = 'VOR' | 'LOC' | 'LRN' | 'ADF';
/** The navigation source an EHSI/EADI shows, selected on its DCP (on-side VOR/LOC, cross-side, or LRN from the GPS). */
export interface Nav {
  label: string; kind: Kind; color: string; course: number; valid: boolean; loc: boolean;
  /** Lateral deviation in dots (-2..2), + = course is to the right (needle right). */
  dev: number;
  /** The two dots are miles, not degrees. */
  lin: boolean;
  /** Back course: a localizer with the course arrow more than 105 deg from the lubber line. */
  bc: boolean;
  toFrom: 0 | 1 | 2;
  gs: boolean;
  /** Vertical deviation in dots, + = glideslope above (fly up). */
  gsDev: number;
  dme: number;   // NM, -1 = none
  ident: string;
  /** Bearing to the station or waypoint relative to the nose, null = unknown. */
  rel: number | null;
  /** Receiver behind it, 0 = GPS. */
  rx: 0 | 1 | 2;
}
/** NM off the active leg, + = right of it. The FMC gives it with its sign; for the sim's own flight plan the side comes from the two points of the leg. */
export function crossTrack(sim: Sim): number {
  if (sim.get('L:EMB120_FMS_ACT', 'number') > 0) return sim.get('L:EMB120_FMS_XTK', 'number');
  const g = (n: string): number => sim.get(n, 'degrees'), size = Math.abs(sim.get('GPS WP CROSS TRK', 'nautical miles')), la = g('GPS WP PREV LAT'), lo = g('GPS WP PREV LON'), k = Math.cos(rad(la)); if (!la && !lo) return size;
  const e = (g('GPS WP NEXT LON') - lo) * k, n = g('GPS WP NEXT LAT') - la, x = (g('PLANE LONGITUDE') - lo) * k, y = g('PLANE LATITUDE') - la; return n * x - e * y < 0 ? -size : size;
}
/** Receiver behind a source of this side: 0 on-side, 1 cross-side, 2 LRN. */
export const receiver = (side: number, src: number): 0 | 1 | 2 => (src === 2 ? 0 : ((src === 1 ? 3 - side : side) as 1 | 2));

export function nav(sim: Sim, side: number, source?: number): Nav {   // source: another one than the active (the preselected course)
  const sel = source ?? sim.get(`L:${LV.navSource(side)}`, 'number'), hdg = heading(sim);
  if (sel === 2) {
    const xtk = crossTrack(sim);
    const valid = sim.get('GPS IS ACTIVE FLIGHT PLAN', 'bool') > 0;
    return {
      label: 'LRN', kind: 'LRN', color: side === 2 ? C.yellow : C.white, course: sim.get('GPS WP DESIRED TRACK', 'degrees'), valid, loc: false, lin: true, bc: false, rx: 0,
      dev: clamp(-xtk / 2.5, -2.5, 2.5), toFrom: valid ? 1 : 0, gs: false, gsDev: 0,
      dme: valid ? sim.get('GPS WP DISTANCE', 'nautical miles') : -1, ident: sim.getString('GPS WP NEXT ID'), rel: valid ? angDiff(sim.get('GPS WP BEARING', 'degrees'), hdg) : null,
    };
  }
  const i = receiver(side, sel) as 1 | 2;
  const loc = sim.get(`NAV HAS LOCALIZER:${i}`, 'bool') > 0, valid = sim.get(`NAV HAS NAV:${i}`, 'bool') > 0;
  const course = sim.get(`NAV OBS:${i}`, 'degrees'), dme = sim.get(`NAV HAS DME:${i}`, 'bool') > 0 && !(i === 1 && cb(sim, 'H23')) ? sim.get(`NAV DME:${i}`, 'nautical miles') : -1;   // the arrow is where the CRS knob put it, also on a localizer
  const radial = sim.get(`NAV RADIAL:${i}`, 'degrees'), toFrom = sim.get(`NAV TOFROM:${i}`, 'number') as 0 | 1 | 2;
  let dev = (sim.get(`NAV CDI:${i}`, 'number') / 127) * 2, lin = false;
  if (!loc && valid && dme >= 0 && sim.get(`L:${LV.devLin(side)}`, 'number') > 0) {   // 10 miles for the two dots: distance times the sine of the angle off the radial
    lin = true; dev = clamp((dme * Math.sin(rad(toFrom === 2 ? angDiff(course, radial) : angDiff(radial, course + 180)))) / 5, -2.5, 2.5);
  }
  return {
    label: `${loc ? 'LOC' : 'VOR'}${i}`, kind: loc ? 'LOC' : 'VOR', color: i === side ? C.green : C.yellow, course, valid, loc, dev, lin, rx: i, bc: loc && Math.abs(angDiff(course, hdg)) > 105,
    toFrom: loc ? 0 : toFrom, gs: loc && sim.get(`NAV HAS GLIDE SLOPE:${i}`, 'bool') > 0, gsDev: (sim.get(`NAV GSI:${i}`, 'number') / 119) * 2,
    dme, ident: sim.getString(`NAV IDENT:${i}`), rel: valid && !loc ? angDiff(radial + 180, hdg) : null,
  };
}

/** A red flag flashes for 10 s, then stays. */
export class Flag {
  private since = 0;
  show(sim: Sim, bad: boolean): boolean {
    const t = sim.now();
    if (!bad) { this.since = 0; return false; }
    if (!this.since) this.since = t;
    return t - this.since > 10000 || t % 800 < 500;
  }
}
/** A comparator warning flashes until ATT/HDG MONITOR or ALARM CANCEL is pushed, then stays until the difference is gone. */
export class Caution {
  private since = 0;
  show(sim: Sim, bad: boolean): boolean {
    if (!bad) { this.since = 0; return false; }
    const t = sim.get('E:SIMULATION TIME', 'second');
    if (!this.since) this.since = t || 1e-6;
    return sim.get(`L:${LV.monitor}`, 'number') > this.since || sim.now() % 800 < 500;
  }
}
/** Share of the alignment of this side's AHRS still to go (0 = aligned), overhead-sys.ts. */
export const aligning = (sim: Sim, side: number): number => sim.get(`L:EMB120_AHRS${side}_ALIGN`, 'number');

/** An AHRS that gives valid data: powered, aligned, not failed. */
export const ahrsOk = (sim: Sim, k: number): boolean => aligning(sim, k) <= 0 && sim.get('L:EMB120_AHRS_FAIL', 'bool') <= 0 && sim.get(`L:EMB120_AHRS_FAIL_${k}`, 'bool') <= 0;
/** AHRS this side takes its attitude or heading from, chosen on the EFIS CONTROL PANEL. */
export const attSource = (sim: Sim, side: number): 1 | 2 => (sim.get(`L:${LV.attXfr(side)}`, 'number') > 0 ? 3 - side : side) as 1 | 2;
export const hdgSource = (sim: Sim, side: number): 1 | 2 => (sim.get(`L:${LV.hdgXfr(side)}`, 'number') > 0 ? 3 - side : side) as 1 | 2;

/** State of one tube: 'off' (no power), the unit that fails to feed it, or 'ok'. Each side has a DPU; with DISPLAY SOURCE at XFR the MPU of the MFD takes over. */
export function tube(sim: Sim, side: number, which: 'EADI' | 'EHSI'): 'off' | 'DPU' | 'MPU' | 'ok' {
  const dc = powered(sim, side === 1 ? 'rm1a' : 'rm2c') && sim.get('L:EMB120_SW_RMN', 'number') > 0;   // RADIO MASTER NORMAL
  const ac = powered(sim, 'ac_ess') || (side === 1 && powered(sim, 'ac_emerg'));
  if (!dc || !ac || cb(sim, `G${(which === 'EADI' ? 21 : 23) + side}`) || (which === 'EADI' && failing(sim, 'TUBE', side))) return 'off';
  if (sim.get(`L:${LV.dspXfr(side)}`, 'number') > 0) return cb(sim, 'G30+G31') ? 'MPU' : 'ok';
  return cb(sim, `G${27 + side}`) || failing(sim, 'DISPLAY', side) ? 'DPU' : 'ok';
}
/** The display control panel of this side answers (its breaker is in). */
export const dcpOk = (sim: Sim, side: number): boolean => !cb(sim, `G${25 + side}`);

export const BRG_SRC = ['ADF1', 'ADF2', 'VOR1', 'VOR2', 'LRN'] as const;   // the order of the menu; no VLF on board
/** The bearing pointer: its source, and the relative bearing (null = no signal: the source turns red and the pointer goes). */
export function bearing(sim: Sim, side: number): { rel: number | null; label: string; kind: Kind; color: string } | null {
  const sel = sim.get(`L:${LV.brg(side)}`, 'number'); if (sel < 1 || sel > BRG_SRC.length) return null;
  const label = BRG_SRC[sel - 1], k = sel <= 2 ? sel : sel - 2;
  if (sel === 5) { const n = nav(sim, side, 2); return { rel: n.rel, label, kind: 'LRN', color: n.color }; }
  const color = k === side ? C.green : C.yellow;
  if (sel <= 2) return { rel: sim.get(`ADF SIGNAL:${k}`, 'number') > 0 && (k > 1 || adfBearing(sim)) ? sim.get(`ADF RADIAL:${k}`, 'degrees') : null, label, kind: 'ADF', color };
  const ok = sim.get(`NAV HAS NAV:${k}`, 'bool') > 0 && sim.get(`NAV HAS LOCALIZER:${k}`, 'bool') <= 0;   // radial FROM the station; bearing TO it = radial + 180
  return { rel: ok ? sim.get(`NAV RADIAL:${k}`, 'degrees') + 180 - heading(sim) : null, label, kind: 'VOR', color };
}

/** Altitude on the preselector. The sim's own selected altitude is another thing: autoflight.ts puts it out of reach while ALT SEL is not armed. */
export const preselected = (s: Sim): number => s.get(`L:${LV.altPre}`, 'number') || s.get('AUTOPILOT ALTITUDE LOCK VAR', 'feet');
/** The aircraft moves away from the armed altitude: ALT ARM flashes. */
export const altMissed = (s: Sim): boolean => { const d = preselected(s) - s.get('INDICATED ALTITUDE', 'feet'), v = s.get('VERTICAL SPEED', 'feet per minute'); return Math.abs(d) > 100 && Math.abs(v) > 200 && d * v < 0; };

/** Autopilot / flight director modes as the EFIS-85 annunciates them (green active, white armed). */
export function apModes(sim: Sim): { lat: string; latArm: string; vert: string; vertArm: string; ap: boolean; yd: boolean; fd: boolean; halfBank: boolean; sr: boolean; altArm: boolean; altMiss: boolean } {
  const b = (n: string): boolean => sim.get(n, 'bool') > 0;
  const appr = b('AUTOPILOT APPROACH HOLD'), apprArm = b('AUTOPILOT APPROACH ARM'), loc = b('AUTOPILOT APPROACH ACTIVE') || b('AUTOPILOT APPROACH CAPTURED');
  const bc = b('AUTOPILOT BACKCOURSE HOLD'), navHold = b('AUTOPILOT NAV1 LOCK'), hdg = b('AUTOPILOT HEADING LOCK');
  const ga = b('AUTOPILOT TAKEOFF POWER ACTIVE');
  let lat = '', latArm = '';
  if (ga) lat = 'GA';
  else if (bc) lat = 'BC';
  else if (appr && loc) lat = 'LOC';
  else if (navHold && !hdg) lat = b('GPS DRIVES NAV1') ? 'LNAV' : 'VOR';
  else if (hdg) { lat = 'HDG'; if (navHold || appr) latArm = appr ? 'LOC' : (b('GPS DRIVES NAV1') ? 'LNAV' : 'VOR'); }
  if (apprArm && !lat) latArm = 'LOC';
  const gsHold = b('AUTOPILOT GLIDESLOPE HOLD') && b('AUTOPILOT GLIDESLOPE ACTIVE');
  const sel = sim.get('L:EMB120_AP_ALTSEL', 'number'); let vert = '', vertArm = '';
  if (ga) vert = 'GA';
  else if (gsHold) vert = 'GS';
  else if (b('AUTOPILOT ALTITUDE LOCK')) vert = sel === 2 ? 'ALTS' : 'ALT';   // ALTS = capturing the preselected altitude
  else if (b('AUTOPILOT FLIGHT LEVEL CHANGE')) vert = b('L:EMB120_AP_CLM') ? 'CLM' : 'IAS';
  else if (b('AUTOPILOT VERTICAL HOLD')) vert = b('L:EMB120_AP_DSC') ? 'DSC' : 'VS';
  else if (b('AUTOPILOT PITCH HOLD') && b('AUTOPILOT MASTER')) vert = 'PIT';
  if (b('AUTOPILOT GLIDESLOPE ARM') && !gsHold) vertArm = 'GS';
  else if (sel === 1) vertArm = 'ALTS';
  return {
    lat, latArm, vert, vertArm, ap: b('AUTOPILOT MASTER'), yd: b('AUTOPILOT YAW DAMPER'), fd: b('AUTOPILOT FLIGHT DIRECTOR ACTIVE'),
    halfBank: sim.get('AUTOPILOT MAX BANK ID', 'number') > 0, sr: sim.get(`L:${LV.softRide}`, 'number') > 0, altArm: sel > 0, altMiss: sel === 1 && altMissed(sim),
  };
}
