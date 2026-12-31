import { failing } from '../failures';
import { C, Ctx, Unit, angDiff, band, circle, clamp, dialAngle, line, needle, poly, rad, text } from '../draw';
import { computer, preselected } from '../autoflight';
import { cb, gearLever } from '../breakers';
import { attMismatch, hdgMismatch } from '../efis';
import { attitude, heading, powered } from '../nav';
import { adfBearing } from '../radio-mode';
import { LV, Sim } from '../sim';
import { Aural } from './aural';
import { GPWS_WORDS, Gpws } from './gpws';
import { AUXMAP } from './auxmap';
import { totalizer } from './totalizer';
import { OverheadSys, RULES, brightness, flapBit, meters } from './overhead-sys';
import { deadFront, LAMPS, night, paintDialFace, panelLevel, withLamp } from '../lamp';
import { VoiceWord } from './voices';
import { CELL, FLAP_BARS, OVH_LIGHTS } from './ovhmap';
import { dotBar, dotText, flapDial, flapMessage } from './flap-unit';

const FACE = '#08090a', WHITE = '#eceee8', LCD = '#ff9a2e';
type Key = keyof typeof AUXMAP;
type Draw = (c: Ctx, w: number, h: number) => void;
/** Legend of a key or lamp that is out: engraved grey that can be read by day and, dimmer, at night. */
const IDLE = '#a3a093';
const CARD: Record<number, string> = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };

/** Scale marks and numbers of a round dial along an angle function. */
function scale(ctx: Ctx, c: number, r: number, ang: (v: number) => number, v0: number, v1: number, minor: number, major: number, label: (v: number) => string, size: number): void {
  for (let i = 0; v0 + i * minor <= v1 + 1e-6; i++) {
    const v = v0 + i * minor, a = rad(ang(v)), big = Math.abs(v / major - Math.round(v / major)) < 1e-6, q = r * (big ? 0.80 : 0.87);
    line(ctx, c + Math.sin(a) * r * 0.95, c - Math.cos(a) * r * 0.95, c + Math.sin(a) * q, c - Math.cos(a) * q, WHITE, big ? 3 : 1.5);
    if (big) text(ctx, label(v), c + Math.sin(a) * r * 0.63, c - Math.cos(a) * r * 0.63, WHITE, size, 'center');
  }
}
function hand(ctx: Ctx, c: number, r: number, a: number, w = 5): void { needle(ctx, c, c, a, r * 0.84, WHITE, w, r * 0.18); circle(ctx, c, c, r * 0.10, '#2a2c30', true); }
const hhmm = (sec: number): string => `${String(Math.floor(sec / 3600) % 24).padStart(2, '0')}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}`;

const A = (s: Sim, n: string, u = 'number'): number => s.get(n, u);
/**
 * Yoke clock, [figures, seconds counted, timer mode]. MODE changes between clock and timer; ST/SP starts, stops and goes on, RST zeroes (the clicks are in the cockpit's XML, tools/finish/func53.py).
 * Timer: minutes and seconds up to 59:59, the colon blinking every second, then hours and minutes up to 23:59 with a slower blink. Clock: UTC; ST/SP shows month and day for 1.5 s.
 */
export function chrono(s: Sim, side: 'L' | 'R'): [string, number, boolean] {
  const v = (k: string): number => s.get(`L:EMB120_CHR_${k}_${side}`, 'number'), now = s.get('E:SIMULATION TIME', 'second'), two = (n: number): string => String(Math.floor(n)).padStart(2, '0');
  if (v('M') > 0) {
    const run = v('RUN') > 0, e = Math.max(0, Math.min(86399, v('ACC') + (run ? now - v('T0') : 0))), long = e >= 3600, dot = !run || (long ? Math.floor(e / 10) % 2 === 0 : Math.floor(e * 2) % 2 === 0);
    return [(long ? [two(e / 3600), two((e / 60) % 60)] : [two(e / 60), two(e % 60)]).join(dot ? ':' : ' '), e, true];
  }
  const d = now - v('DT'); if (v('DT') > 0 && d >= 0 && d < 1.5) return [`${two(s.get('E:ZULU MONTH OF YEAR', 'number'))} ${two(s.get('E:ZULU DAY OF MONTH', 'number'))}`, 0, false];
  return [hhmm(s.get('E:ZULU TIME', 'seconds')), 0, false];
}
const is = (s: Sim, n: string): boolean => s.get(n, 'bool') > 0;
const flying = (s: Sim): boolean => !is(s, 'SIM ON GROUND');
const LEGS = ['LEFT', 'CENTER', 'RIGHT'];
const gearDown = (s: Sim): boolean => LEGS.every((g) => A(s, `GEAR ${g} POSITION`, 'percent') > 99);
const flap = (s: Sim, side: string): number => A(s, `TRAILING EDGE FLAPS ${side} ANGLE`, 'degrees');

const fuelSideLb = (s: Sim, i: 1 | 2): number => {
  const leg = A(s, i === 1 ? 'FUEL LEFT QUANTITY' : 'FUEL RIGHT QUANTITY', 'gallons');
  const mod = A(s, `FUELSYSTEM TANK QUANTITY:${i}`, 'gallons');
  return (leg > 0 ? leg : mod) * (A(s, 'FUEL WEIGHT PER GALLON', 'pounds') || 6.7);
};
const hydPsi = (s: Sim, i: 1 | 2): number => {
  const lv = A(s, i === 1 ? 'L:EMB120_HYD_GRN_PSI' : 'L:EMB120_HYD_BLU_PSI');
  return A(s, 'L:EMB120_HYD_READY') > 0 ? lv : A(s, `HYDRAULIC PRESSURE:${i}`, 'psi');
};
const rLit = (s: Sim, k: keyof typeof RULES): boolean => Boolean(RULES[k]?.[2]?.(s));

/** Gear warning: flap past 17 deg; a power lever below 46 deg PLA (66 with the EEC off) under 1,500 ft; or 200 ft in descent. Lever percent for degrees [EST].
 * Without the radio altimeter the lever warning works at any height. (158 kt and the minute after retraction are for older aircraft, without the 1,500 and 200 ft rules.) */
const gearWarning = (s: Sim): boolean => {
  if (!flying(s) || gearDown(s)) return false;
  const ra = A(s, 'RADIO HEIGHT', 'feet');
  const idle = [1, 2].some((i) => A(s, `GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent') < (A(s, `L:EMB120_SW_EEC${i}`) > 0 && A(s, `L:EMB120_EEC_FAULT_${i}`) <= 0 ? 46 : 66));
  const raOut = cb(s, 'H27');
  return flap(s, 'LEFT') > 17 || (idle && (raOut || ra < 1500)) || (!raOut && ra < 200 && A(s, 'VERTICAL SPEED', 'feet per minute') < -100);
};
/** Voice messages of the aircraft that have no legend on the panel: TAKEOFF BRAKES / FLAPS / TRIM / AUTOFEATHER, GPWS. Here they light MASTER WARNING. */
// Either power lever in the take-off range is enough, engines running or not: that is how the crew tests it before the start, words in this order.
const takeoff = (s: Sim): boolean => !flying(s) && [1, 2].some((i) => A(s, `GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent') > 62 || A(s, `TURB ENG MAX TORQUE PERCENT:${i}`, 'percent') > 60);
export const VOICES: [VoiceWord, (s: Sim) => boolean][] = [
  ['TAKEOFF BRAKES', (s) => takeoff(s) && is(s, 'BRAKE PARKING POSITION')],
  ['TAKEOFF TRIM', (s) => takeoff(s) && Math.abs(A(s, 'ELEVATOR TRIM PCT', 'percent')) > 45],
  ['TAKEOFF FLAPS', (s) => takeoff(s) && Math.abs(flap(s, 'LEFT') - 15) > 4],   // the take-off setting is 15
  ['TAKEOFF AUTOFEATHER', (s) => !flying(s) && A(s, 'L:EMB120_AFTHR_FAIL') > 0],
  ['ENGINE CONTROL', (s) => takeoff(s) && [1, 2].some((i) => is(s, `GENERAL ENG COMBUSTION:${i}`) && A(s, `GENERAL ENG PROPELLER LEVER POSITION:${i}`, 'percent') < 85)],
];
const any = (...keys: (keyof typeof RULES)[]) => (s: Sim): boolean => keys.some((k) => rLit(s, k)), fail = (id: string) => (s: Sim): boolean => A(s, `L:EMB120_${id}`) > 0;
/** WINDSHIELD test switch, 3 s: warning light and voice, as on a real aircraft. */
const wsTest = (s: Sim, k: string): boolean => { const t = A(s, `L:EMB120_SW_WST${k}_T`); return t > 0 && s.get('E:SIMULATION TIME', 'second') - t < 3 && !cb(s, k === 'L' ? 'B7' : 'B9'); };

/** What the aural warning says for each red legend; STALL WARN has the stick shaker instead. */
const SAYS: Record<string, VoiceWord> = {
  'ENG 1|FIRE': 'FIRE', 'ENG 2|FIRE': 'FIRE', 'FIRE|APU': 'FIRE', 'EFIS|OVERHEAT': 'INSTRUMENTS', 'OIL|PRESS 1': 'OIL', 'OIL|PRESS 2': 'OIL', 'CABIN|ALT': 'CABIN', SMOKE: 'SMOKE', 'L W/S|OVERHEAT': 'WINDSHIELD',
  'R W/S|OVERHEAT': 'WINDSHIELD', GEAR: 'LANDING GEAR', 'TRIM|FAIL': 'TRIM FAIL', 'DUCT|LEAK': 'DUCT LEAK', DOORS: 'DOORS', 'AUTO PLT|FAIL': 'AUTO PILOT', 'ELEC BAY|OVERTEMP': 'ELECTRONIC BAY', 'BATT|OVERHEAT': 'BATTERY',
};

/** Lights of the glareshield, in the order of glareLights() in tools/one-page.mjs. The legends of the fire panel are those of the filmed aircraft. */
const fireTest = (s: Sim): boolean => A(s, 'L:EMB120_FIRE_TEST') > 0, bagTest = (s: Sim): boolean => A(s, 'L:EMB120_BAGG_TEST') > 0, never = (): boolean => false;
const firePanel = (i: 1 | 2): [string, 'r' | 'a' | 'g' | 'w', (s: Sim) => boolean][] => {
  const det = `F${10 + 2 * i}`, ind = `F${11 + 2 * i}`, squib = i === 1 ? ['G12', 'G14', 'G13'] : ['G15', 'G17', 'G16'], hot = (s: Sim): boolean => (is(s, `ENG ON FIRE:${i}`) || fireTest(s)) && !cb(s, det), inop = (s: Sim): boolean => (cb(s, det) || fireTest(s)) && !cb(s, ind);
  const shut = (s: Sim): boolean => A(s, `L:EMB120_FIRE_HANDLE_${i}`) > 0 || fireTest(s);
  return [['FIRE|PIPE ZONE', 'r', (s) => fireTest(s) && !cb(s, det)], ['FIRE|ENG/WW', 'r', hot], ['DET|INOP', 'a', inop], ['DET|INOP', 'a', inop], ['CLOSED', 'a', (s) => shut(s) && !cb(s, 'E32')], ['CLOSED', 'a', shut],
    ['ABLE', 'g', (s) => fireTest(s) && !cb(s, squib[0], squib[1])], ['INOP', 'a', (s) => (fireTest(s) || cb(s, squib[0], squib[1]) || A(s, `L:EMB120_AGENT_${i === 1 ? 'A' : 'B'}`) > 0) && !cb(s, squib[2])]];
};
export const GSL_LIGHTS: [string, 'r' | 'a' | 'g' | 'w', (s: Sim) => boolean][] = [...firePanel(1), ...firePanel(2),
  ['EEC 1', 'a', (s) => rLit(s, 'EEC1')], ['EEC 2', 'a', (s) => rLit(s, 'EEC2')], ['BETA', 'a', (s) => A(s, 'L:EMB120_BETA_1') > 0], ['BETA', 'a', (s) => A(s, 'L:EMB120_BETA_2') > 0],   // EEC 1/2 and BETA/BETA side by side
  ['ABLE', 'g', (s) => bagTest(s) && !cb(s, 'D4')], ['INOP', 'a', (s) => bagTest(s) || cb(s, 'D4')], ['EXT', 'r', (s) => bagTest(s) || failing(s, 'SMOKE_BAG')],
  ['ON', 'w', (s) => A(s, 'L:EMB120_BKB_LIT') > 0]];   // BACK-UP BATT, on the main panel

/**
 * Multiple alarm panel, 10 x 4, legends and places of the Embraer drawing (Collins EFIS aircraft). The drawing has four blank caps; ours say
 * ENG 1/2 FIRE, EEC (either one; EEC 1 and EEC 2 are on the glareshield) and ICE CONDITION,  on this panel. Red or amber is not in the manual: [EST].
 * A legend with fail() only waits for a failure the aircraft does not simulate yet.
 */
export const ALARMS: [legend: string, on: (s: Sim) => boolean, red?: boolean][] = [
  ['ENG 1|FIRE', (s) => (is(s, 'ENG ON FIRE:1') || A(s, 'L:EMB120_FIRE_TEST') > 0) && !cb(s, 'F12'), true],
  ['ATTITUDE|DISPLAY', (s) => fail('ATT_FAIL')(s) || attMismatch(s) > 0 || hdgMismatch(s)],
  ['EFIS|OVERHEAT', fail('EFIS_OVHT'), true],
  ['OIL|PRESS 1', (s) => A(s, 'GENERAL ENG OIL PRESSURE:1', 'psi') < 40, true],
  ['CABIN|ALT', (s) => Math.max(A(s, 'PRESSURIZATION CABIN ALTITUDE', 'feet'), A(s, 'L:EMB120_CAB_ALT')) > 10000 && !cb(s, 'D34'), true],
  ['SMOKE', (s) => ((A(s, 'L:EMB120_SMOKE_DET') > 0 || A(s, 'L:EMB120_SW_SMKDET') >= 2) && !cb(s, 'E15')) || A(s, 'L:EMB120_BAGG_TEST') > 0, true],
  ['OIL|PRESS 2', (s) => A(s, 'GENERAL ENG OIL PRESSURE:2', 'psi') < 40, true],
  ['STEER|INOP', (s) => A(s, 'L:EMB120_STEER_FAIL') > 0 || cb(s, 'B34') || (!flying(s) && hydPsi(s, 1) < 1000)],   // steering lives on the green system
  ['AIR COND', any('PACK1', 'PACK2', 'DOH1', 'DOH2', 'BOH1', 'BOH2', 'BCL1', 'BCL2')],
  ['ENG 2|FIRE', (s) => (is(s, 'ENG ON FIRE:2') || A(s, 'L:EMB120_FIRE_TEST') > 0) && !cb(s, 'F14'), true],

  ['AHRS 1|TEST', fail('AHRS1_TEST')],
  ['FUEL', (s) => fuelSideLb(s, 1) < 300 || fuelSideLb(s, 2) < 300 || any('FPRS1', 'FPRS2', 'FTMP1', 'FTMP2', 'FILT1', 'FILT2')(s)],
  ['FLAP', (s) => any('FLP_ASY', 'FLP_CTL', 'FLP_DIS')(s) || flapBit(s) > 0],
  ['L W/S|OVERHEAT', (s) => A(s, 'L:EMB120_WSH_OVHT_1') > 0 || wsTest(s, 'L'), true],
  ['ICE|CONDITION', fail('ICE_COND')],
  ['GEAR', gearWarning, true],
  ['R W/S|OVERHEAT', (s) => A(s, 'L:EMB120_WSH_OVHT_2') > 0 || wsTest(s, 'R'), true],
  ['CONTR|DISENG', fail('CTL_DISENG')],
  ['DE-ICE', (s) => !is(s, 'PITOT HEAT') || A(s, 'L:EMB120_ICE_COND') > 0 || any('MON', 'PIT1', 'PIT2', 'PITX', 'AOA1', 'AOA2', 'TAT', 'SLIP', 'INL_F1', 'INL_F2', 'WS_F1', 'WS_F2', 'PRP_L', 'PRP_R')(s)],
  ['AHRS 2|TEST', fail('AHRS2_TEST')],

  ['RUDDER', any('RUD_G', 'RUD_B', 'RUD_OB')],
  ['HYD', any('HY1_LP', 'HY1_LL', 'HY1_MP', 'HY1_OH', 'HY2_LP', 'HY2_LL', 'HY2_MP', 'HY2_OH')],
  ['ELEC', any('GEN1', 'GEN2', 'BUS1', 'BUS2', 'CBUS', 'EMBUS', 'XFER', 'ESS115', 'EMG115')],
  ['TRIM|FAIL', (s) => Math.abs(A(s, 'ELEVATOR TRIM PCT', 'percent')) > 95 || A(s, 'L:EMB120_TRIM_FAIL') > 0, true],   // red
  ['DUCT|LEAK', any('DLK1', 'DLK2', 'APU_DUCT'), true],
  ['DOORS', (s) => ([0, 1].some((i) => A(s, `INTERACTIVE POINT OPEN:${i}`, 'percent') > 2) || ['DOOR_OPEN', 'FUEL_HATCH', 'ADAPTER_HATCH'].some((k) => A(s, `L:EMB120_${k}`) > 0)) && !cb(s, 'A32'), true],
  ['AUTO PLT|FAIL', (s) => A(s, 'L:EMB120_AP_FAIL') > 0 || A(s, 'L:EMB120_YD_FAIL') > 0, true],   // red; a failure or an automatic disengagement, not the pilot's button
  ['AURAL|WARNING', (s) => any('BUS1')(s) || cb(s, 'H8')],   // the aural warning unit is on DC bus 1
  ['CREW|OXY', (s) => A(s, 'L:EMB120_OXY_PSI') > 0 && A(s, 'L:EMB120_OXY_PSI') < 400],
  ['EMERG LT|NOT ARMED', (s) => A(s, 'L:EMB120_SW_EMLT') !== 1],

  ['RUDDER|SPEED SW', fail('RUD_SPD_SW')],
  ['APU', (s) => any('APU_OIL', 'APU_FUEL')(s) || A(s, 'L:EMB120_APU_OVHT') > 0],
  ['ELEC BAY|OVERTEMP', fail('EBAY_OVHT'), true],
  ['STALL|WARN', (s) => is(s, 'STALL WARNING') || A(s, 'L:EMB120_STALL_PUSHER') > 0 || A(s, 'L:EMB120_STALL_TEST') > 0, true],
  ['BATT|OVERHEAT', (s) => A(s, 'L:EMB120_BATT_TEMP') > 70 && !cb(s, 'G10'), true],
  ['FIRE|APU', (s) => (is(s, 'APU ON FIRE DETECTED') || A(s, 'L:EMB120_FIRE_TEST') > 0) && !cb(s, 'C9'), true],
  ['EEC', (s) => fail('EEC_FAULT_1')(s) || fail('EEC_FAULT_2')(s)],
  ['POWER|OFF', fail('MAP_PWR_OFF')],
  ['BRAKES', any('ASK_O', 'ASK_I', 'PARK_LP')],
  ['ADVANCED|S.W.S.', (s) => any('FLP_CTL', 'FLP_DIS')(s) || failing(s, 'SWS')],
];

/** Tracks active alarms and Master Warning / Master Caution acknowledge cycle. */
export { Aural, GPWS_WORDS, Gpws };
export class AlarmTracker {
  private acked = new Set<number>();
  private ackT = NaN;
  private before: number[] = [];
  on: number[] = [];
  /** For the aural warning: words still to be said, an amber alarm just came on, ALARM CANCEL was pressed. */
  words: VoiceWord[] = []; newAmber = false; cancelled = false;

  ack(): void { this.acked = new Set(this.on); this.pushed = true; }
  private pushed = false;

  step(s: Sim, pw: boolean): { mw: boolean; mc: boolean } {
    const t = A(s, 'L:EMB120_MASTER_ACK');
    if (t !== this.ackT) { if (!Number.isNaN(this.ackT)) this.ack(); this.ackT = t; }
    const n = ALARMS.length;   // past it: the voices
    this.on = pw ? [...ALARMS, ...VOICES].map((_, i) => i).filter((i) => (i < n ? ALARMS[i] : VOICES[i - n])[1](s)) : [];
    for (const k of [...this.acked]) if (!this.on.includes(k)) this.acked.delete(k);
    const red = (i: number): boolean => i >= n || !!ALARMS[i][2];
    const loud = this.on.filter((i) => red(i) && !this.acked.has(i)).map((i) => (i >= n ? VOICES[i - n][0] : SAYS[ALARMS[i][0]])).filter(Boolean);
    // flap past 17 deg with the gear up: ALARM CANCEL puts the light out, the voice goes on until the configuration is right
    if (this.on.some((i) => i < n && ALARMS[i][0] === 'GEAR') && flap(s, 'LEFT') > 17) loud.push('LANDING GEAR');
    this.words = loud.filter((v, k) => loud.indexOf(v) === k);
    this.newAmber = this.on.some((i) => !red(i) && this.before.indexOf(i) < 0); this.before = this.on; this.cancelled = this.pushed; this.pushed = false;
    return { mw: this.on.some((i) => red(i) && !this.acked.has(i)), mc: this.on.some((i) => !red(i) && !this.acked.has(i)) };
  }
}

/**
 * Small instruments of the panels on one 1024 x 1024 page (windows: auxmap.ts): standby VOR/RMI, radio altimeters, standby horizon, flap
 * position, clocks, pressurization, gear and alarm lights, value windows, standby compass.
 */
export class Aux implements Unit {
  readonly period = 50;
  private readonly alarms = new AlarmTracker();
  private readonly aural = new Aural(); private readonly gpws = new Gpws();
  private air = 0;
  private lastT = 0;
  constructor(private readonly sim: Sim) {}

  /** A push on MASTER WARNING or MASTER CAUTION puts both out until something new comes on. */
  click(x: number, y: number): void {
    for (const k of ['MW', 'MC'] as const) { const [a, b, w, h] = AUXMAP[k]; if (x >= a && x < a + w && y >= b && y < b + h) this.alarms.ack(); }
    for (const i of [1, 2] as const) {   // ADF/VOR switches of the RMI, left corner = single bar, right corner = double bar
      const [a, b, w, h] = AUXMAP[`RMI${i}`]; if (x < a || x >= a + w || y < b + h * 0.75 || y >= b + h) continue;
      const n = x < a + w * 0.3 ? 1 : x > a + w * 0.7 ? 2 : 0; if (n) this.sim.setL(`EMB120_RMI${i}_VOR${n}`, A(this.sim, `L:EMB120_RMI${i}_VOR${n}`) > 0 ? 0 : 1);
    }
  }

  draw(ctx: Ctx, w: number, h: number): void {
    ctx.fillStyle = '#040405'; ctx.fillRect(0, 0, w, h);
    const s = this.sim, pw = powered(s, 'emerg1'), t = s.get('E:ZULU TIME', 'seconds'), now = s.now() / 1000;
    if (flying(s) && this.lastT) this.air += clamp(now - this.lastT, 0, 1);
    this.lastT = now;
    const pressed = s.get('L:EMB120_LAMPTEST_T', 'number'), test = pressed > 0 && s.get('E:SIMULATION TIME', 'second') - pressed < 3;
    const at = (k: Key, f: Draw): void => { const [x, y, cw, ch] = AUXMAP[k]; ctx.save(); ctx.beginPath(); ctx.rect(x, y, cw, ch); ctx.clip(); ctx.translate(x, y); f(ctx, cw, ch); ctx.restore(); };
    this.dials(at, pw, t);
    this.windows(at, pw, t);
    this.lights(at, pw, test);
  }

  private dials(at: (k: Key, f: Draw) => void, pw: boolean, t: number): void {
    const s = this.sim, acPw = powered(s, 'ac_ess') || powered(s, 'ac_emerg');
    for (const i of [1, 2] as const) {
      at(`RMI${i}`, (c, q) => withLamp(s, i === 1 ? LAMPS.rmi1 : LAMPS.rmi2, (face, _l, g) => {
        paintDialFace(c, q / 2, q / 2, q * 0.49, face([8, 9, 10]), g);
        this.rmi(c, q / 2, pw && acPw && !cb(s, `F${18 + i}`), i);
      }, i));
      at(`RA${i}`, (c, q) => withLamp(s, LAMPS.warm, (face, _l, g) => {
        const m = q / 2, ang = (v: number): number => dialAngle(v, 0, 2500, -150, 150), ra = s.get('RADIO HEIGHT', 'feet');
        paintDialFace(c, m, m, m * 0.98, face([8, 9, 10]), g);
        scale(c, m, m, ang, 0, 2500, 100, 500, (v) => String(v / 100), 24); text(c, 'RADIO ALT', m, m + 44, C.grey, 15, 'center'); text(c, 'FT X100', m, m + 62, C.grey, 12, 'center');
        const raOn = pw && !cb(s, 'H27'); if (raOn && ra <= 2500) text(c, String(Math.round(ra / 10) * 10), m, m - 44, C.green, 22, 'center');
        hand(c, m, m, raOn && ra <= 2500 ? ang(ra) : 172, 6);   // above 2,500 ft the pointer parks beyond the end of the scale
      }, i));
      at(`CLK${i}`, (c, q) => withLamp(s, LAMPS.warm, (face, _l, g) => {
        paintDialFace(c, q / 2, q / 2, q * 0.47, face([8, 9, 10]), g);
        text(c, 'GMT', q / 2, 24, C.grey, 14, 'center'); c.fillStyle = '#120d07'; c.fillRect(24, 34, q - 48, 36); c.fillRect(24, 94, q - 48, 36);
        if (pw) { c.fillStyle = LCD; c.font = 'bold 30px "Roboto Mono", "Consolas", "DejaVu Sans Mono", monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(hhmm(t), q / 2, 53); c.fillText(hhmm(this.air), q / 2, 113); }
        text(c, 'FLT TIME', q / 2, 83, C.grey, 12, 'center'); circle(c, q / 2, q / 2, q * 0.46, '#3a3c3f', false, 2); needle(c, q / 2, q / 2, (t % 60) * 6, q * 0.46, '#c9c8c0', 3, -q * 0.40);
      }, i));
    }
    at('HOR', (c, q) => withLamp(s, LAMPS.warm, (_face, _l, g, dm) => {
      const m = q / 2, r = q * 0.44, { pitch, roll } = attitude(s), k = r / 28, y = clamp(pitch, -60, 60) * k, hOn = powered(s, 'backup') && !cb(s, 'F18');
      const ng = night(s), lit = 1 - ng + ng * (0.28 + 0.60 * dm);
      const sky = `rgb(${Math.round((63 * (1 - ng) + 46 * ng) * lit)},${Math.round((134 * (1 - ng) + 96 * ng) * lit)},${Math.round((192 * (1 - ng) + 128 * ng) * lit)})`;
      const gnd = `rgb(${Math.round((106 * (1 - ng) + 94 * ng) * lit)},${Math.round((69 * (1 - ng) + 54 * ng) * lit)},${Math.round((34 * (1 - ng) + 22 * ng) * lit)})`;
      c.save(); c.beginPath(); c.arc(m, m, r, 0, 7); c.clip(); c.translate(m, m);
      if (hOn) {
        c.rotate(rad(-roll));
        c.fillStyle = sky; c.fillRect(-q, y - 4 * q, 2 * q, 4 * q); c.fillStyle = gnd; c.fillRect(-q, y, 2 * q, 4 * q); line(c, -q, y, q, y, WHITE, 2.5);
        for (const p of [-20, -10, 10, 20]) { const l = p % 20 ? 14 : 24; line(c, -l, y - p * k, l, y - p * k, WHITE, 1.8); }
        for (const d of [-60, -30, 0, 30, 60]) { const a = rad(d); line(c, Math.sin(a) * r, -Math.cos(a) * r, Math.sin(a) * (r - 9), -Math.cos(a) * (r - 9), WHITE, 2); }
      } else { c.fillStyle = '#121316'; c.fillRect(-q, -q, 2 * q, 2 * q); text(c, 'OFF', 0, 0, '#d83830', 18, 'center'); }
      c.restore();
      // recessed shadow & warm incandescent bulb rim on the standby horizon sphere
      c.strokeStyle = 'rgba(0,0,0,0.28)'; c.lineWidth = r * 0.14; c.beginPath(); c.arc(m, m, r * 0.94, 0, Math.PI * 2); c.stroke();
      if (g > 0.03) { c.strokeStyle = `rgba(255,186,102,${(0.14 * g).toFixed(3)})`; c.lineWidth = r * 0.16; c.beginPath(); c.arc(m, m, r * 0.88, rad(-145), rad(-35)); c.stroke(); }
      for (const d of [-1, 1]) line(c, m + d * r * 0.22, m, m + d * r * 0.62, m, '#ffb020', 5);
      circle(c, m, m, 3.5, '#ffb020', true); poly(c, [[m, m - r + 11], [m - 6, m - r + 22], [m + 6, m - r + 22]], '#ffb020', true);
    }));
    at('FLAP', (c, q) => withLamp(s, LAMPS.warm, (face, _l, g) => {
      paintDialFace(c, q / 2, q / 2, q * 0.49, face([8, 9, 10]), g);
      flapDial(c, q / 2, pw ? flap(s, 'LEFT') : 0, WHITE, !pw || flapBit(s) > 0);   // the computer's BIT drives the pointer off the scale
    }));
    // Oxygen bottle: 1,800 psi nominal (L:EMB120_OXY_PSI)
    const oxyPsi = A(s, 'L:EMB120_ELEC_READY') > 0 ? A(s, 'L:EMB120_OXY_PSI') : (A(s, 'L:EMB120_OXY_PSI') || 1800);
    for (const k of ['OXY', 'O2C'] as const) at(k, (c, q) => withLamp(s, LAMPS.warm, (face, _l, g) => {
      const m = q / 2, ang = (v: number): number => dialAngle(v, 0, 2000, -135, 135);
      paintDialFace(c, m, m, m * 0.97, face([8, 9, 10]), g);
      band(c, m, m, m * 0.93, ang(0), ang(400), C.red, 5); band(c, m, m, m * 0.93, ang(400), ang(1850), C.green, 5);
      scale(c, m, m * 0.95, ang, 0, 2000, 100, 500, (v) => String(v / 100), q * 0.10); text(c, 'O2 PSI', m, m * 1.42, C.grey, q * 0.075, 'center'); text(c, 'X100', m, m * 1.58, C.grey, q * 0.06, 'center'); hand(c, m, m, ang(Math.max(0, oxyPsi - A(s, 'L:EMB120_O2_DIP'))), 4);
    }, k === 'OXY' ? 2 : 1));
    const cabAlt = A(s, 'L:EMB120_ELEC_READY') > 0 ? A(s, 'L:EMB120_CAB_ALT') : s.get('PRESSURIZATION CABIN ALTITUDE', 'feet');
    const dp = A(s, 'L:EMB120_ELEC_READY') > 0 && A(s, 'L:EMB120_PACKS_AIR_OK') <= 0 ? 0 : s.get('PRESSURIZATION PRESSURE DIFFERENTIAL', 'psi') + A(s, 'L:EMB120_CAB_PRE') * 0.00053;   // 0.53 psi for 1,000 ft
    at('PRESS', (c, q) => withLamp(s, LAMPS.warm, (face, _l, g) => {   // CABIN triple indicator [v3-15m36, v3-16m17]: rate on the left, altitude and differential pressure on one scale on the right
      const m = q / 2, R = m * 0.95, rate = (s.get('PRESSURIZATION CABIN ALTITUDE RATE', 'feet per minute') + A(s, 'L:EMB120_CAB_PRE_RATE')) / 1000, YEL = '#e2b23a';
      const right = (v: number): number => (v <= 10 ? dialAngle(v, 0, 10, 15, 140) : v <= 20 ? dialAngle(v, 10, 20, 140, 155) : dialAngle(v, 20, 40, 155, 172)), left = (v: number): number => (Math.abs(v) <= 1 ? 270 + v * 35 : 270 + Math.sign(v) * dialAngle(Math.abs(v), 1, 2, 35, 70));
      const pt = (a: number, k: number): [number, number] => [m + Math.sin(rad(a)) * R * k, m - Math.cos(rad(a)) * R * k], tick = (a: number, k: number, w: number): void => line(c, ...pt(a, 0.96), ...pt(a, k), WHITE, w);
      paintDialFace(c, m, m, m * 0.97, face([8, 9, 10]), g);
      band(c, m, m, R * 0.93, right(0), right(7), C.green, 7); band(c, m, m, R * 0.93, right(7), right(7.2), C.red, 7); band(c, m, m, R * 0.60, right(0), right(7), C.green, 4); band(c, m, m, R * 0.60, right(7), right(9.6), '#d8b030', 4); band(c, m, m, R * 0.60, right(9.6), right(10), C.red, 4);
      for (const v of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 40]) { const a = right(v); line(c, ...pt(a, 0.66), ...pt(a, 0.56), WHITE, 1.6); text(c, String(v), ...pt(a, 0.76), WHITE, v > 9 ? 12 : 15, 'center'); }
      for (let k = -10; k <= 10; k++) { const v = k / 5; tick(left(v), k % 5 ? 0.88 : 0.82, k % 5 ? 1.5 : 3); if (k % 5 === 0) text(c, String(Math.abs(v)), ...pt(left(v), 0.70), WHITE, 20, 'center'); }
      text(c, 'UP', ...pt(291, 0.52), WHITE, 10, 'center'); text(c, 'DN', ...pt(249, 0.52), WHITE, 10, 'center'); text(c, 'CABIN', m, m + R * 0.36, WHITE, 18, 'center'); text(c, 'RATE X1000', m - R * 0.40, m + 11, C.grey, 7, 'center'); text(c, 'DIFF PSI  ALT X1000', m, m + R * 0.54, C.grey, 7, 'center');
      needle(c, m, m, right(Math.max(0, Math.min(10, dp))), R * 0.50, WHITE, 3.5, 0); needle(c, m, m, right(Math.max(0, cabAlt) / 1000), R * 0.60, YEL, 5, 0); needle(c, m, m, left(Math.max(-2, Math.min(2, rate))), R * 0.80, YEL, 5, 0); circle(c, m, m, R * 0.09, '#2a2c30', true);
    }));
  }

  private windows(at: (k: Key, f: Draw) => void, pw: boolean, t: number): void {
    const s = this.sim, r = (v: number, q: number): string => String(Math.round(v / q) * q || 0);
    const v = (k: Key, str: string, ...brk: string[]): void => at(k, (c, cw, ch) => { c.fillStyle = '#0a0706'; c.fillRect(0, 0, cw, ch); if (pw && !cb(s, ...brk)) text(c, str, cw / 2, ch * 0.54, LCD, ch * 0.66, 'center'); });
    const cabAltW = A(s, 'L:EMB120_ELEC_READY') > 0 ? A(s, 'L:EMB120_CAB_ALT') : s.get('PRESSURIZATION CABIN ALTITUDE', 'feet');
    v('SETALT', r(preselected(s), 100), 'H31'); v('OAT', r(s.get('AMBIENT TEMPERATURE', 'celsius'), 1), 'F23'); v('CABALT', r(cabAltW, 50));
    const [mode, lb] = totalizer(s); v('TOTM', mode, 'F33'); v('TOTV', lb, 'F33');
    at('CABCT', (c, q) => withLamp(s, LAMPS.warm, (face, _l, g) => {   // cabin altitude selector [v3-17m59]: one turn of the outer scale = 10,000 ft, the flight altitude that goes with it on the inner one
      const m = q / 2, R = m * 0.95, goal = Math.max(0, s.get('PRESSURIZATION CABIN ALTITUDE GOAL', 'feet')) / 1000, pt = (a: number, k: number): [number, number] => [m + Math.sin(rad(a)) * R * k, m - Math.cos(rad(a)) * R * k];
      paintDialFace(c, m, m, m * 0.97, face([8, 9, 10]), g);
      for (let k = 0; k < 50; k++) { const a = k * 7.2; line(c, ...pt(a, 0.98), ...pt(a, k % 5 ? 0.91 : 0.86), WHITE, k % 5 ? 1 : 1.8); if (k % 5 === 0) text(c, String(k / 5), ...pt(a, 0.76), WHITE, 13, 'center'); }
      for (const [v, a] of [[20, 85], [25, 170], [30, 250], [35, 318]] as const) { line(c, ...pt(a, 0.58), ...pt(a, 0.50), WHITE, 1.4); text(c, String(v), ...pt(a, 0.39), WHITE, 9, 'center'); }
      band(c, m, m, R * 0.58, 60, 330, WHITE, 1); text(c, 'CABIN', m, m - R * 0.20, C.grey, 7, 'center'); text(c, '1000 FT', m, m + R * 0.24, C.grey, 7, 'center');
      needle(c, m, m, (goal % 10) * 36, R * 0.84, WHITE, 2.4, R * 0.1); circle(c, m, m, R * 0.08, '#2a2c30', true);
    }));
    for (const [win, side] of [['CHR', 'L'], ['CHR2', 'R']] as const) at(win, (c, w, h) => {   // yoke clocks, one window each
      const ng = night(s), q = panelLevel(s, 1), [word, , timer] = chrono(s, side), cw = 160, ch = 64; let ink = '';
      if (ng > 0.3 && pw) { const d = 0.22 + 0.78 * q; c.fillStyle = `rgb(${Math.round(212 * d)},${Math.round(146 * d)},${Math.round(74 * d)})`; ink = '#1a0d04'; }
      else { c.fillStyle = ng > 0.3 ? '#141612' : '#8f9679'; if (pw || ng <= 0.3) ink = '#15170f'; }
      c.save(); c.scale(w / cw, h / ch); c.fillRect(0, 0, cw, ch);
      if (ink) {   // a colon that is out leaves its place empty: the figures do not move
        const [a, b] = word.split(/[: ]/), y = ch * 0.44; text(c, a, 43, y, ink, 46, 'center'); text(c, b, 117, y, ink, 46, 'center'); if (word.indexOf(':') >= 0) text(c, ':', 80, y - 3, ink, 46, 'center');
        text(c, timer ? 'TIMER' : 'CLOCK', timer ? 122 : 38, 57, ink, 12, 'center');
      }
      c.restore();
    });
    at('CMP', (c, cw, ch) => withLamp(s, LAMPS.warm, (face, _l, g) => {
      const hd = s.get('WISKEY COMPASS INDICATION DEGREES', 'degrees');
      c.fillStyle = night(s) > 0.3 ? face([10, 10, 11]) : '#0c0d0e'; c.fillRect(0, 0, cw, ch);
      if (g > 0.03) { c.fillStyle = `rgba(255,186,102,${(0.10 * g).toFixed(3)})`; c.fillRect(0, 0, cw, ch * 0.32); }
      for (let d = 0; d < 360; d += 5) {   // seen from behind the card: higher headings to the LEFT
        const o = -angDiff(d, hd); if (Math.abs(o) > 50) continue;
        const x = cw / 2 + Math.sin(rad(o)) * 100; line(c, x, ch, x, ch - (d % 10 ? 9 : 15), WHITE, 1.8); if (d % 30 === 0) text(c, CARD[d] ?? String(d / 10), x, 26, WHITE, 27, 'center');
      }
      line(c, cw / 2, 0, cw / 2, ch, '#e04a30', 2.5);
    }, 'ovh'));
  }

  private tested = false; private trimPct = 0; private trimAt = -1e4;
  /** Lights of the autopilot and the EFIS outside their panels: annunciator strip of the aft pedestal, AP / YAW and autopilot transfer on the glareshield, CAT II REQUEST [6-18-10], XFR of the EFIS control panels [6-17-53]. */
  private flight(at: (k: Key, f: Draw) => void, cap: (k: Key, legend: string, hi: string, lo: string, lit: boolean, size: number, off?: string) => void, pw: boolean, ap: boolean, ng: number): void {
    const s = this.sim, slow = s.now() % 800 < 500, sync = is(s, 'L:EMB120_AP_SYNC'), pup = is(s, 'L:EMB120_AP_PUP') && slow, yd = is(s, 'AUTOPILOT YAW DAMPER'), on = is(s, 'AUTOPILOT MASTER'), t = s.get('ELEVATOR TRIM PCT', 'percent');
    if (Math.abs(t - this.trimPct) > 0.02) this.trimAt = s.now(); this.trimPct = t; const G = '#63e08c', Y = '#ffb43c', R = '#ff5a3c', bad = is(s, 'L:EMB120_TRIM_FAIL');
    // T, A, R and E: only by a failure set from the tablet
    const strip: [string, number, string, boolean][] = [['YAW', 27, G, yd || pup], ['DIS', 60, Y, (is(s, 'L:EMB120_YD_DISC_ALERT') && slow) || (sync && yd) || pup], ['AP', 99, G, (on && !sync) || pup], ['DIS', 131, Y, (is(s, 'L:EMB120_AP_DISC_ALERT') && (slow || sync)) || pup], ['T', 164, Y, failing(s, 'AP_TRIM')], ['AP', 190, R, is(s, 'L:EMB120_AP_FAIL')], ['A', 226, Y, failing(s, 'AP_SERVO', 1)], ['R', 246, Y, failing(s, 'AP_SERVO', 4)],
      ['E', 266, Y, failing(s, 'AP_SERVO', 2)], ['1/2φ', 326, G, A(s, 'AUTOPILOT MAX BANK ID') > 0], ['SR', 368, G, A(s, 'L:EMB120_AP_SR') > 0], ['TRIM', 410, R, bad], ['TRIM', 452, '#fff3d0', on && !bad && s.now() > 1000 && s.now() - this.trimAt < 700]];
    at('APNL', (c, cw, ch) => { c.fillStyle = '#050506'; c.fillRect(0, 0, cw, ch); for (const [n, x, col, l] of strip) text(c, n, x, ch / 2 + 0.5, ap && l ? col : deadFront(IDLE, ng, 0.4), 12.5, 'center'); });   // the whole strip in one window: the panel is 146 mm wide
    at('APYW', (c, cw, ch) => [['AP', on && !sync], ['YAW', yd]].forEach(([n, l], i) => { const q = ap && (l || pup); c.fillStyle = q ? '#15281c' : '#050506'; c.fillRect(0, i * ch / 2, cw, ch / 2 - 1); text(c, n as string, cw / 2, ch * (0.26 + i * 0.5), q ? G : deadFront(IDLE, ng, 0.4), 15, 'center'); }));
    const used = computer(s);
    for (const side of [1, 2] as const) {
      at(`APX${side}`, (c, cw, ch) => {   // the arrow down = the computer of this side, the other one points at the other side
        c.fillStyle = '#050506'; c.fillRect(0, 0, cw, ch); text(c, 'AP', cw / 2, ch * 0.27, ap ? '#fff3d0' : deadFront(IDLE, ng, 0.4), 16, 'center');
        const y = ch * 0.74, own = side === 1 ? cw * 0.27 : cw * 0.73, d = side === 1 ? 1 : -1, x = cw - own, a = (l: boolean): string => (ap && l ? G : '#141516');
        const p = a(used === side), q = a(used !== side);   // fat green arrows
        c.fillStyle = p; c.fillRect(own - 3, y - 9, 6, 10); poly(c, [[own - 8, y], [own + 8, y], [own, y + 9]], p, true); c.fillStyle = q; c.fillRect(Math.min(x - 9 * d, x + d), y - 3, 10, 6); poly(c, [[x, y - 8], [x, y + 8], [x + 9 * d, y]], q, true);
      });
      const k = A(s, `L:EMB120_CAT2_OK_${side}`); cap(`CAT${side}`, 'CAT II|REQUEST', k > 1 ? G : Y, k > 1 ? '#15281c' : '#2c2210', pw && k > 0, 16);
      cap(`DSX${side}`, 'X|F|R', Y, '#2c2210', pw && A(s, `L:${LV.dspXfr(side)}`) > 0, 19);
    }
  }
  private lights(at: (k: Key, f: Draw) => void, pw: boolean, test: boolean): void {
    const s = this.sim, down = gearLever(s), panel = pw && !cb(s, 'D14+D15'), ng = night(s), qL = panelLevel(s, 1);
    // two separate indication systems, A in the upper half of each cap and B in the lower, each with its breaker (B23, B24) and its test button; the test lights
    // them whatever the circuit does. Plain fills: the sim's engine draws nothing for a gradient (seen in the cockpit, 21/12/2026)
    const SYS = (['A', 'B'] as const).map((n, i) => { const t = s.get(`L:EMB120_GEARTEST_${n}_T`, 'number'), dt = s.get('E:SIMULATION TIME', 'second') - t; return { n, ok: !cb(s, i ? 'B24' : 'B23'), test: t > 0 && dt >= 0 && dt < 3 }; });
    const lamp = (k: Key, lit: boolean, hi: string, lo: string, off: string, letter: string): void => at(k, (c, cw, ch) => {
      c.fillStyle = '#050506'; c.fillRect(0, 0, cw, ch);
      SYS.forEach((q, i) => {
        const l = pw && ((lit && q.ok) || q.test), y = i * ch / 2 + 1.5, h = ch / 2 - 3; c.fillStyle = l ? lo : deadFront(off, ng, 0.22); c.fillRect(2, y, cw - 4, h); if (l) { c.fillStyle = hi; c.fillRect(cw * 0.16, y + h * 0.14, cw * 0.68, h * 0.72); }
        text(c, q.n, cw / 2, y + h / 2 + 1, l ? '#16100c' : deadFront(letter, ng, 0.22), 21, 'center');
      });
    });
    // gear: green = that leg down and locked, red = leg and lever disagree; gear up and locked = all dark
    LEGS.forEach((g, i) => {
      const p = s.get(`GEAR ${g} POSITION`, 'percent'), green = p > 99;
      lamp(`GRN${i}` as Key, green, '#b4ffbe', '#2fd058', '#1c211b', '#6d7360'); lamp(`RED${i}` as Key, down ? !green : p > 0.5, '#ff9a84', '#f02a18', '#260f0d', '#5a302a');
    });
    at('PBRK', (c, cw, ch) => { const q = pw && (is(s, 'BRAKE PARKING POSITION') || test) ? '#fff3d0' : deadFront(IDLE, ng, 0.4); c.fillStyle = '#050506'; c.fillRect(0, 0, cw, ch); text(c, 'PARKING', cw / 2, ch * 0.30, q, 20, 'center'); text(c, 'BRAKE', cw / 2, ch * 0.72, q, 20, 'center'); });

    // display of the flap computer on the overhead, 16 characters (its bars are on the page OVH)
    at('FLPTXT', (c, cw, ch) => { const own = pw && !cb(s, 'F26+F27+F28'); dotText(c, own ? flapMessage(s, pw) : '', cw, ch, (s.get('L:EMB120_FLP_BRT_SET', 'number') > 0 ? Math.max(0.15, s.get('L:EMB120_FLP_BRT', 'number')) : 1) * (1 - 0.28 * ng)); });
    // glareshield: fire panel (left, right), shutoff valves, bottles, EEC and yaw damper, baggage bay; cells of 84 x 42 in the order of tools/one-page.mjs
    at('GSL', (c) => GSL_LIGHTS.forEach(([t, col, on], i) => {
      const l = pw && ((test && i > 15 && i < GSL_LIGHTS.length - 1) || on(s)), x = (i % 12) * 84, y = Math.floor(i / 12) * 42, [hi, lo] = { r: ['#ff5a3c', '#3a1512'], a: ['#ffb43c', '#2c2210'], g: ['#63e08c', '#15281c'], w: ['#fff3d0', '#26262a'] }[col];
      c.fillStyle = l ? lo : '#050506'; c.fillRect(x, y, 84, 42); const q = t.split('|'); q.forEach((k, j) => text(c, k, x + 42, y + 21 + (j - (q.length - 1) / 2) * 17, l ? hi : deadFront(IDLE, ng, 0.4), Math.min(17, 128 / Math.max(3, k.length)), 'center'));
    }));
    // lights that stand alone: pedal steering (both glareshield ends), external power, crossfeed valve, and the autopilot panel of the aft pedestal
    const cap = (k: Key, legend: string, hi: string, lo: string, lit: boolean, size: number, off = IDLE): void => at(k, (c, cw, ch) => {
      c.fillStyle = lit ? lo : ng > 0.3 ? '#0b0b0d' : '#151618'; c.fillRect(0, 0, cw, ch); const q = legend.split('|'), step = size * 1.2; q.forEach((l, i) => text(c, l, cw / 2, ch / 2 + (i - (q.length - 1) / 2) * step, lit ? hi : deadFront(off, ng, 0.4), size, 'center')); });
    const ap = powered(s, 'dc2');
    cap('PSTR', 'PEDAL|STEER|INOP', '#ffb43c', '#2c2210', pw && (test || (!flying(s) && (A(s, 'L:EMB120_STEER_FAIL') > 0 || cb(s, 'B34') || hydPsi(s, 1) < 1000))), 16);
    cap('GPUA', 'GPU|AVAILABLE', '#63e08c', '#15281c', (pw && test) || is(s, 'EXTERNAL POWER AVAILABLE:1'), 14);   // fed by the unit itself, so it shows with the aircraft dead [Electrical power]
    cap('XFO', 'CROSS|FEED|OPEN', '#fff3d0', '#26262a', pw && (test || (s.get('FUELSYSTEM VALVE OPEN:3', 'percent over 100') > 0.99)), 10);
    cap('APY', 'YAW|ENG', '#63e08c', '#15281c', ap && is(s, 'AUTOPILOT YAW DAMPER'), 14); cap('APA', 'AP|ENG', '#63e08c', '#15281c', ap && is(s, 'AUTOPILOT MASTER'), 14);
    cap('APSR', 'SR', '#63e08c', '#15281c', ap && A(s, 'L:EMB120_AP_SR') > 0, 16); cap('APHB', '1/2φ', '#63e08c', '#15281c', ap && A(s, 'AUTOPILOT MAX BANK ID') > 0, 15);
    cap('LSPD', 'LOW|SPEED', '#ffb43c', '#5a4212', pw && (test || A(s, 'L:EMB120_LOWSPD') > 0), 19); cap('BGS', 'BELOW|G/S', '#ffb43c', '#2c2210', pw && (test || A(s, 'L:EMB120_GS_LT') > 0), 16);
    cap('GPWSL', 'GPWS', '#ff5a3c', '#3a1512', pw && (test || A(s, 'L:EMB120_GPWS_LT') > 0), 19);
    this.flight(at, cap, pw, ap, ng);
    const { mw, mc } = this.alarms.step(s, pw), blink = test && s.now() % 1000 < 600, chime = this.alarms.newAmber || (test && !this.tested); this.tested = test;   // ALARM TEST: these lights flash and one chime sounds
    this.aural.step(s, pw && !cb(s, 'H8'), this.alarms.words, chime, this.alarms.cancelled);   // the manual lists the unit on DC bus 1, but the filmed aircraft sounds with the battery alone: warnings at BATT on, and the fire test before the APU start
    this.gpws.step(s, pw && !cb(s, 'H8'), Math.max(s.get(`L:${LV.dh(1)}`, 'number'), s.get(`L:${LV.dh(2)}`, 'number')), this.alarms.words.length > 0);
    at('ALARM', (c, cw, ch) => ALARMS.forEach(([n, , red], i) => {
      // the flap computer makes its legends flash
      const bw = cw / 10, bh = ch / 4, x = (i % 10) * bw, y = Math.floor(i / 10) * bh, dark = /^(FLAP|ADVANCED)/.test(n) && !flapBit(s) && s.now() % 1000 > 600;
      const l = panel && ((this.alarms.on.includes(i) && !dark) || blink), q = n.split('|');
      c.fillStyle = ng > 0.3 ? '#050506' : '#17191b'; c.fillRect(x + 2, y + 1.5, bw - 4, bh - 3);
      const unlit = deadFront(red ? '#6a3530' : '#69562f', ng, 0.14);
      q.forEach((o, k) => text(c, o, x + bw / 2, y + bh / 2 + 1 + (k - (q.length - 1) / 2) * 14, l ? (red ? '#ff4a34' : '#ffb63c') : unlit, q.length > 1 ? 14.5 : 18, 'center'));
    }));
    const master = (k: Key, word: string, lit: boolean, c1: string, c0: string, bg: string): void => at(k, (c, cw, ch) => {
      const l = pw && (lit || blink), q = l ? '#1a0a06' : deadFront(c0, ng, 0.18); c.fillStyle = l ? c1 : deadFront(bg, ng, 0.25); c.fillRect(0, 0, cw, ch); text(c, 'MASTER', cw / 2, ch * 0.32, q, 27, 'center'); text(c, word, cw / 2, ch * 0.70, q, 27, 'center');
    });
    master('MW', 'WARNING', mw, '#ff3a24', '#4e2622', '#1c0b0a'); master('MC', 'CAUTION', mc, '#ffb02c', '#4e3d22', '#1c150a');
  }

  /**
   * RMI: turning compass card. Single bar = ADF 1 or VOR 1, double bar = ADF 2 or VOR 2, chosen on the two switches at the bottom corners; without a
   * signal they park at 3 o'clock. RMI 1 takes its heading from AHRS 2 and RMI 2 from AHRS 1.
   */
  private rmi(c: Ctx, m: number, pw: boolean, side: 1 | 2): void {
    const s = this.sim, align = A(s, `L:EMB120_AHRS${3 - side}_ALIGN`), bad = !pw || align > 0 || is(s, 'L:EMB120_AHRS_FAIL'), hd = align > 0 ? 360 * (1 - align) : heading(s);
    const turned = (d: number, f: () => void): void => { c.save(); c.translate(m, m); c.rotate(rad(d)); f(); c.restore(); };
    for (let d = 0; d < 360; d += 5) turned(d - hd, () => { line(c, 0, -m * 0.90, 0, -m * (d % 10 ? 0.84 : 0.79), WHITE, d % 10 ? 1.5 : 2.5); if (d % 30 === 0) text(c, CARD[d] ?? String(d / 10), 0, -m * 0.66, WHITE, 21, 'center'); });
    const brg = (n: 1 | 2): number => {
      if (!pw) return 90;
      if (A(s, `L:EMB120_RMI${side}_VOR${n}`) > 0) return is(s, `NAV HAS NAV:${n}`) && !is(s, `NAV HAS LOCALIZER:${n}`) ? s.get(`NAV RELATIVE BEARING TO STATION:${n}`, 'degrees') : 90;
      return s.get(`ADF SIGNAL:${n}`, 'number') > 0 && (n > 1 || adfBearing(s)) ? s.get(`ADF RADIAL:${n}`, 'degrees') : 90;
    };
    turned(brg(2), () => { for (const x of [-5, 5]) line(c, x, m * 0.74, x, -m * 0.58, '#6fbf45', 3); poly(c, [[0, -m * 0.76], [-11, -m * 0.56], [11, -m * 0.56]], '#6fbf45', true); });
    turned(brg(1), () => { line(c, 0, m * 0.76, 0, -m * 0.60, '#ffd23c', 4); poly(c, [[0, -m * 0.78], [-8, -m * 0.60], [8, -m * 0.60]], '#ffd23c', true); });
    poly(c, [[m, m * 0.17], [m - 8, 3], [m + 8, 3]], '#ff6a3a', true); circle(c, m, m, 7, '#2a2c30', true);
    for (const n of [1, 2] as const) text(c, A(s, `L:EMB120_RMI${side}_VOR${n}`) > 0 ? 'VOR' : 'ADF', n === 1 ? 4 : 2 * m - 4, 2 * m - 10, n === 1 ? '#ffd23c' : '#6fbf45', 15, n === 1 ? 'left' : 'right');
    if (bad) { c.fillStyle = C.red; c.fillRect(m * 1.28, m * 0.50, 40, 18); text(c, 'HDG', m * 1.28 + 20, m * 0.50 + 10, '#fff', 13, 'center'); }
  }
}

/** Two-inch gauges of the overhead, one 256 px cell each, in the order drawn by tools/overhead.mjs. */
/** EGT against rpm while the APU burns, no load, 15 C: light-up at 10 % rpm, peak near half speed, then back as the airflow grows. The shape is an
 * estimate; the manual only gives the limits (green to 680, maximum 732 C). */
const EGT: [number, number][] = [[10, 200], [30, 540], [50, 640], [70, 600], [90, 470], [96, 400], [110, 390]];
export class ApuEgt {
  private t = NaN; private last = 0;
  /** rpm in percent; gen and bleed = load on. Returns degrees Celsius. */
  step(now: number, rpm: number, on: boolean, gen: boolean, bleed: boolean, oat: number): number {
    const lit = on && rpm >= 10; let goal = oat;
    if (lit) {
      const i = Math.max(1, EGT.findIndex(([r]) => r >= rpm)), [r0, e0] = EGT[i - 1], [r1, e1] = EGT[i], k = clamp((rpm - r0) / (r1 - r0), 0, 1), ready = rpm >= 95;
      goal = e0 + (e1 - e0) * k + (oat - 15) + (ready && gen ? 60 : 0) + (ready && bleed ? 120 : 0);
    }
    if (Number.isNaN(this.t)) this.t = goal;   // loaded with the APU already running, or cold
    else this.t += (goal - this.t) * (1 - Math.exp(-clamp((now - this.last) / 1000, 0, 5) / (lit ? (goal > this.t ? 1.2 : 3) : rpm > 5 ? 20 : 180)));   // a stopped APU keeps its heat
    this.last = now; return this.t;
  }
}

export class Overhead implements Unit {
  readonly period = 200;
  private readonly egt = new ApuEgt();
  private readonly sys = new OverheadSys();
  constructor(private readonly sim: Sim) {}

  draw(ctx: Ctx, w: number, h: number): void {
    ctx.fillStyle = '#040405'; ctx.fillRect(0, 0, w, h);
    const s = this.sim; this.sys.step(s); const on = powered(s, 'emerg1'), ng = night(s);
    const g = (n: string, i: number, u: string): number => s.get(`${n}:${i}`, u);
    const cell = (i: number, f: () => void): void => { ctx.save(); ctx.translate((i % 4) * 256, Math.floor(i / 4) * 256); f(); ctx.restore(); };
    const G = '#2f9a55', Y = '#d9b12a', R = '#c5322a';
    withLamp(s, LAMPS.warm, (face, _l, glowAmt) => {
    const single = (i: number, n: string, u: string, v: number, top: number, minor: number, major: number, bands: [number, number, string][]): void => cell(i, () => {
      paintDialFace(ctx, 128, 128, 122, face([8, 9, 10]), glowAmt);
      const ang = (x: number): number => dialAngle(x, 0, top, -128, 128); for (const [a, b, q] of bands) band(ctx, 128, 128, 112, ang(a), ang(b), q, 12);
      scale(ctx, 128, 124, ang, 0, top, minor, major, String, 22);
      if (i) { text(ctx, n, 128, 186, WHITE, 19, 'center'); text(ctx, u, 128, 206, C.grey, 14, 'center'); } else { text(ctx, u, 128, 82, C.grey, 14, 'center'); text(ctx, 'BATT TEMP', 128, 102, WHITE, 13, 'center'); text(ctx, 'TEST', 128, 174, C.grey, 13, 'center'); }   // its TEST button stands in the lower part of the face
      hand(ctx, 128, 124, ang(on ? v : 0), 7);
    });
    interface Half { name: string; v: number; min: number; max: number; minor: number; major: number; bands: [number, number, string][]; lab?: (x: number) => string }
    const twin = (i: number, u: string, halves: Half[]): void => cell(i, () => {
      paintDialFace(ctx, 128, 128, 122, face([8, 9, 10]), glowAmt);
      halves.forEach((q, j) => {
        const sg = j ? 1 : -1, cx = 128 + sg * 26, ang = (x: number): number => sg * dialAngle(x, q.min, q.max, 132, 36);
        for (const [a, b, col] of q.bands) band(ctx, cx, 128, 94, Math.min(ang(a), ang(b)), Math.max(ang(a), ang(b)), col, 10);
        for (let k = 0, x = q.min; x <= q.max + 1e-6; x = q.min + ++k * q.minor) {
          const a = rad(ang(x)), e = (x - q.min) / q.major, big = Math.abs(e - Math.round(e)) < 1e-6, r0 = big ? 80 : 88; line(ctx, cx + Math.sin(a) * 99, 128 - Math.cos(a) * 99, cx + Math.sin(a) * r0, 128 - Math.cos(a) * r0, WHITE, big ? 3.5 : 2);
          if (big) text(ctx, (q.lab ?? String)(x), cx + Math.sin(a) * 62, 128 - Math.cos(a) * 62, WHITE, 17, 'center');
        }
        needle(ctx, cx, 128, ang(on ? q.v : q.min), 88, '#efe9cf', 6, 12); circle(ctx, cx, 128, 11, '#2a2c30', true); text(ctx, q.name, 128 + sg * 30, 226, C.grey, 13, 'center');
      });
      text(ctx, u, 128, 34, WHITE, 18, 'center');
    });
    single(0, 'BATT', '°C', cb(s, 'G10') ? 0 : this.sys.battTemp(), 85, 5, 20, [[15, 60, G], [60, 70, Y], [70, 85, R]]);   // NiCd thermal model [EST]
    meters(s).forEach(([volts, amps], k) => twin(k + 1, 'DC', [{ name: 'VOLTS', v: volts, min: 10, max: 35, minor: 1, major: 5, bands: [[26, 29.5, G]] }, { name: 'AMPS', v: amps / 100, min: 0, max: 6, minor: 0.5, major: 2, bands: [[0, 4, G]] }]));
    // both dead with the APU master OFF, as on the aircraft; bands and limits
    const rpm = s.get('APU PCT RPM', 'percent'), master = s.get('L:EMB120_APU_MASTER', 'number') > 0 && !cb(s, 'C16'), egt = this.egt.step(s.now(), rpm, is(s, 'APU SWITCH'), is(s, 'APU GENERATOR SWITCH:1'), is(s, 'BLEED AIR APU'), s.get('AMBIENT TEMPERATURE', 'celsius')); s.setL('EMB120_APU_EGT', Math.round(egt));
    single(3, 'EGT', '°C X100', master ? Math.max(0, (failing(s, 'APU_EGT') ? 745 : egt) / 100) : 0, 10, 0.5, 2, [[0, 6.8, G], [6.8, 7.32, Y], [7.32, 7.5, R]]);
    single(4, '% RPM', 'APU', master ? rpm : 0, 120, 5, 20, [[96, 104, G], [104, 110, Y], [110, 112, R]]);
    twin(5, 'QTY', ['GREEN', 'BLUE'].map((name, i) => ({ name, v: cb(s, `J${11 + i}`) ? 0 : g('HYDRAULIC RESERVOIR PERCENT', i + 1, 'percent'), min: 0, max: 100, minor: 25, major: 100, bands: [[0, 18.6, Y], [18.6, 100, G]] as [number, number, string][], lab: (x: number): string => (x ? 'F' : 'E') })));
    twin(6, 'PSI X1000', ['GREEN', 'BLUE'].map((name, i) => ({ name, v: cb(s, `J${9 + i}`) ? 0 : hydPsi(s, (i + 1) as 1 | 2) / 1000, min: 0, max: 5, minor: 0.5, major: 1, bands: [[1, 2.7, Y], [2.7, 3.1, G], [3.1, 3.7, Y], [3.8, 5, R]] as [number, number, string][] })));
    twin(7, '°C', ['CKPT', 'CABIN'].map((name, i) => ({ name, v: cb(s, 'C32') ? -40 : this.sys.temps()[i], min: -40, max: 60, minor: 10, major: 20, bands: [] })));
    }, 'ovh');

    // annunciators: faint grey by day so pilots can locate dark caps; dead-front black at night
    const t0 = s.get('L:EMB120_LAMPTEST_T', 'number'), test = t0 > 0 && s.get('E:SIMULATION TIME', 'second') - t0 < 3;
    ctx.fillStyle = '#030304'; ctx.fillRect(0, CELL.top, w, h - CELL.top);
    // flap computer: bars fill from the bottom, none at 0 deg and all nine at 45; COMD is the lever
    const left = s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees'), right = s.get('TRAILING EDGE FLAPS RIGHT ANGLE', 'degrees'), comd = [0, 15, 25, 45][Math.round(s.get('FLAPS HANDLE INDEX', 'number'))] ?? 0;
    // computer buttons: BIT lights every bar when it passes; a fault makes the bars flash until CFD is pressed
    const bit = flapBit(s), L = (n: string): boolean => s.get(`L:EMB120_${n}`, 'number') > 0, fault = Boolean(RULES.FLP_ASY[2]?.(s)) || L('FLP_CTL_FAULT') || L('FLP_DISAGREE'), dark = bit === 1 || (fault && !L('FLP_CFD') && s.now() % 1000 > 600);
    if (!fault && L('FLP_CFD')) s.setL('EMB120_FLP_CFD', 0);
    const lum = (L('FLP_BRT_SET') ? Math.max(0.15, s.get('L:EMB120_FLP_BRT', 'number')) : 1) * (1 - 0.28 * ng);
    const own = L('FLP_OVR_SHOW'), pair = (n: string): number[] => (own ? [s.get(`L:EMB120_FLP_${n}`, 'number'), s.get(`L:EMB120_FLP_${n}`, 'number')] : [left, right]);   // OVERRIDE keeps the true position in the bars
    const unlitBar = deadFront('#8d8a56', ng, 0.10), backBar = deadFront('#6f6c40', ng, 0.08), unlitCap = deadFront('#5f5e58', ng, 0.14);
    [...pair('O'), ...pair('N'), ...pair('I'), comd].forEach((deg, i) => {
      const n = !on || cb(s, 'F26+F27+F28') || (dark && i < 6) ? 0 : bit === 2 ? FLAP_BARS.seg : Math.round((clamp(deg, 0, 45) / 45) * FLAP_BARS.seg);
      dotBar(ctx, FLAP_BARS.x + i * FLAP_BARS.w, FLAP_BARS.y, FLAP_BARS.w, FLAP_BARS.h, FLAP_BARS.seg, n, unlitBar, backBar, lum);
    });
    ctx.globalAlpha = 1;
    OVH_LIGHTS.forEach((id, i) => {
      const [t, col, rule] = RULES[id], lit = on && ((test && !/^APU_(FIRE|DET|BTL|ABLE)$/.test(id)) || Boolean(rule?.(s)));   // ALARM TEST leaves out the fire panels, flap bars, gear, autopilot and back-up battery lights
      const x = (i % CELL.cols) * CELL.w, y = CELL.top + Math.floor(i / CELL.cols) * CELL.h, l = t.split('|'), size = Math.min(19, 150 / Math.max(...l.map((q) => q.length)));
      ctx.save(); ctx.globalAlpha = lit ? brightness(s) : 1; if (lit) { ctx.fillStyle = '#1c1a14'; ctx.fillRect(x, y, CELL.w, CELL.h); ctx.save(); ctx.globalAlpha *= 0.30; ctx.fillStyle = col; ctx.fillRect(x + 3, y + 3, CELL.w - 6, CELL.h - 6); ctx.restore(); }
      l.forEach((q, k) => text(ctx, q, x + CELL.w / 2, y + CELL.h / 2 + (k - (l.length - 1) / 2) * 20, lit ? col : unlitCap, id.startsWith('PMP') ? 17 : size, 'center')); ctx.restore();
    });
  }
}
