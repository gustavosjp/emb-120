import { Autoflight, computer as fgc, fgcOk } from '../autoflight';
import { Cat2 } from '../cat2';
import { radarStep } from '../radar';
import { ahrsOk } from '../nav';
import { DARK, GATE, REST, breakerIds, cb, gearLever, gearLoose } from '../breakers';
import { FailSys, failing } from '../failures';
import { Sim, vmoAt } from '../sim';
import { readTorquePct } from './eng';
import { Light } from './ovhmap';
import { Totalizer } from './totalizer';

/** Seconds the packs of the emergency lights last: 17 minutes. */
const EM_PACK = 17 * 60;

/**
 * Systems behind the overhead switches. The levers write L:EMB120_SW_<id> (tools/overhead-switches.mjs); this sets them at load, passes them on to the sim
 * and works out the annunciators. Legends, colours and conditions unless marked [EST]; which of the blank caps carries which legend is
 * inferred from the lines and groups on the panel, since the photos only show them dark.
 */
const is = (s: Sim, n: string): boolean => s.get(n, 'bool') > 0;
/** Position of a lever as its system sees it: OFF with the breaker out. */
const sw = (s: Sim, id: string): number => {
  if (GATE[id] && cb(s, ...GATE[id])) return REST[id] ?? 0;
  if (id === 'XFEED' && cb(s, 'E28')) return s.get('FUELSYSTEM VALVE SWITCH:3', 'bool') > 0 ? 1 : 0;   // a motor valve stays where it was
  return s.get(`L:EMB120_SW_${id}`, 'number');
};
const held = (s: Sim, id: string, secs = 0.7): boolean => { const t = s.get(`L:EMB120_SW_${id}_T`, 'number'); return t > 0 && s.get('E:SIMULATION TIME', 'second') - t < secs; };
/** Since the last push of a button, s; a button held down (L:EMB120_SW_<id>_DN) counts from the push. 1e9 = not pushed. */
const since = (s: Sim, id: string): number => { const t = s.get(`L:EMB120_SW_${id}_T`, 'number'), d = s.get('E:SIMULATION TIME', 'second') - t; return t > 0 && d >= 0 ? d : 1e9; };
/** TEST buttons that act for as long as they are held; a short click runs the whole test [EST]. Their click code lets T go to 0 when a long push ends (tools/make-cfgs.mjs). */
const pressed = (s: Sim, id: string, secs: number): boolean => since(s, id) < (is(s, `L:EMB120_SW_${id}_DN`) ? 30 : secs);
const nh = (s: Sim, i: number): number => s.get(`TURB ENG N1:${i}`, 'percent');
const np = (s: Sim, i: number): number => s.get(`PROP RPM:${i}`, 'rpm') / 13;
const ias = (s: Sim): number => s.get('AIRSPEED INDICATED', 'knots');
const ENG = [1, 2];
/** Switch of a stall warning system on the aft pedestal, under its red guard: 0 = ON, 1 = OFF. */
const stallSys = (s: Sim, i: number): boolean => s.get(`L:EMB120_SW_STLS${i}`, 'number') <= 0;

/** A lever tied to a sim switch. A lever moved here is sent to the sim; a sim switch moved elsewhere (key binding) moves the lever. */
interface Link { want: (s: Sim) => boolean; get: string; toggle: [string, number?]; back?: (s: Sim, on: boolean) => void }
const simple = (id: string, get: string, key: string, arg?: number): Link => ({ want: (s) => sw(s, id) > 0, get, toggle: [key, arg], back: (s, on) => s.setL(`EMB120_SW_${id}`, on ? 1 : 0) });
const PUMPS = [['PMP_LF', 'PMP_LR'], ['PMP_RF', 'PMP_RR']] as const;
const PUMP_LIST: [string, 1 | 2, number][] = [['PMP_LF', 1, 1], ['PMP_LR', 1, 2], ['PMP_RF', 2, 3], ['PMP_RR', 2, 4]];
/** Fuel AUTO: electric boost pump runs below 9 psi (or NH < 50 % when sim line pressure is unavailable). */
const fuelLinePsi = (s: Sim, i: 1 | 2): number => {
  const lineIdx = i === 1 ? 14 : 16;
  const kpa = s.get(`FUELSYSTEM LINE FUEL PRESSURE:${lineIdx}`, 'kilopascals');
  if (kpa > 0.5) return kpa * 0.145038;
  return s.get('L:EMB120_FUEL_READY', 'bool') > 0 ? s.get(`L:EMB120_FUEL_PSI_${i}`, 'number') : (nh(s, i) >= 50 ? 14 : 0);
};
const fuelAuto = (s: Sim, id: string, i: 1 | 2): boolean => {
  const p = sw(s, id);
  if (p === 2) return true;
  if (p !== 1) return false;
  if (nh(s, i) < 50) return true;
  // engine running and low pressure: the pump and its light cycle until the crew puts the switch at ON; 3 s on, 3 s off [EST]
  return s.get('L:EMB120_FUEL_READY', 'bool') > 0 && fuelLinePsi(s, i) < 9 && s.get('E:SIMULATION TIME', 'second') % 6 < 3;
};
/** Electric hydraulic pumps on the opposite side's bus: green on DC bus 2, blue on DC bus 1. */
const hydBus = (i: number): number => (i === 1 ? 3 : 2);
/** Hydraulic AUTO: electric standby pump runs when Green/Blue system pressure drops below 1,500 psi (fallback NH < 50 %). */
const hydAuto = (s: Sim, i: number): boolean => {
  const p = sw(s, `HYD${i}`);
  if (p === 2) return busV(s, hydBus(i)) > 18;
  if (p !== 1 || busV(s, hydBus(i)) <= 18) return false;
  if (s.get('L:EMB120_HYD_READY', 'bool') > 0) return s.get(i === 1 ? 'L:EMB120_HYD_GRN_PSI' : 'L:EMB120_HYD_BLU_PSI', 'number') < 1500;
  return nh(s, i) < 50;
};
/** Bleed valve of an engine: closed by its selector, by the fire handle and by BLEED OVERHEAT, 315 C. */
const engBleed = (s: Sim, i: number): boolean => sw(s, `BLD${i}`) > 0 && !is(s, `L:EMB120_FIRE_HANDLE_${i}`) && !is(s, `L:EMB120_BLEED_OVHT_${i}`);
/** Bleed valve of the APU: open 4 s after 95 % rpm. The engines have priority: it shuts when the left engine feeds the line, and with the crossbleed open when the right one does. */
const apuBleed = (s: Sim): boolean => is(s, 'BLEED AIR APU') && is(s, 'L:EMB120_APU_READY') && ![1, 2].some((k) => (k === 1 || sw(s, 'XBLD') > 0) && engBleed(s, k) && is(s, `GENERAL ENG COMBUSTION:${k}`));
const timer = (id: string, get: string, key: string): Link => ({ want: (s) => sw(s, id) !== 1, get, toggle: [key], back: (s, on) => s.setL(`EMB120_SW_${id}`, on ? 2 : 1) });
/** The electrical feathering of a propeller is commanded and has its breaker, ELEC FEATHER, in. */
const elecFeather = (s: Sim, i: number): boolean => !cb(s, `C${6 + i}`) && (sw(s, `FTHR${i}`) > 0 || is(s, `L:EMB120_FIRE_HANDLE_${i}`) || is(s, `L:EMB120_AF_FTHR_${i}`) || failing(s, 'FEATHER', i));
/** A hydraulic system without fluid. */
const dry = (s: Sim, i: number): boolean => failing(s, i === 1 ? 'GREEN' : 'BLUE') || failing(s, 'HYD_BOTH');
const LINKS: Link[] = [
  simple('BELTS', 'CABIN SEATBELTS ALERT SWITCH', 'CABIN_SEATBELTS_ALERT_SWITCH_TOGGLE'),
  ...PUMP_LIST.map(([id, eng, pumpIdx]): Link => ({
    want: (s) => fuelAuto(s, id, eng) && !is(s, `L:EMB120_FIRE_HANDLE_${eng}`),
    get: `FUELSYSTEM PUMP SWITCH:${pumpIdx}`,
    toggle: ['FUELSYSTEM_PUMP_TOGGLE', pumpIdx],
  })),
  ...(([] as Link[]).concat(...ENG.map((i): Link[] => [
    // The sim's HYDRAULIC SWITCH is the whole pump of that side, engine-driven too: keep ON while engine runs or electric pump runs (avoids 0.8.2 gear-stuck bug).
    { want: (s) => !dry(s, i) && (failing(s, 'HYD_PUMP', i) ? s.get(`L:EMB120_HYD_${i === 1 ? 'GRN' : 'BLU'}_PSI`, 'number') > 1000 : nh(s, i) >= 50 || hydAuto(s, i)), get: `HYDRAULIC SWITCH:${i}`, toggle: ['HYDRAULIC_SWITCH_TOGGLE', i] },
    { want: (s) => engBleed(s, i), get: `BLEED AIR ENGINE:${i}`, toggle: ['ENGINE_BLEED_AIR_SOURCE_TOGGLE', i] },
    simple(`INL${i}`, `ENG ANTI ICE:${i}`, `ANTI_ICE_TOGGLE_ENG${i}`), 
    // electrical feathering: ELEC FEATHER, the fire handle or the auto feather, without moving the guarded lever
    { ...simple(`FTHR${i}`, `PROP FEATHER SWITCH:${i}`, `TOGGLE_FEATHER_SWITCH_${i}`), want: (s) => elecFeather(s, i) },
  ]))),
  { want: (s) => sw(s, 'XFEED') > 0, get: 'FUELSYSTEM VALVE SWITCH:3', toggle: ['FUELSYSTEM_VALVE_TOGGLE', 3] },
  { want: (s) => sw(s, 'NOSMK') === 2 || (sw(s, 'NOSMK') === 1 && gearLever(s)), get: 'CABIN NO SMOKING ALERT SWITCH', toggle: ['CABIN_NO_SMOKING_ALERT_SWITCH_TOGGLE'] },
  { want: (s) => sw(s, 'EXT') > 0 && is(s, 'EXTERNAL POWER AVAILABLE:1') && !cb(s, 'NB4'), get: 'EXTERNAL POWER ON:1', toggle: ['TOGGLE_EXTERNAL_POWER', 1] },
  { want: (s) => sw(s, 'WSH1') + sw(s, 'WSH2') > 0, get: 'WINDSHIELD DEICE SWITCH', toggle: ['WINDSHIELD_DEICE_TOGGLE'] },
  { want: (s) => antiskid(s, 'O') || antiskid(s, 'I'), get: 'ANTISKID BRAKES ACTIVE', toggle: ['ANTISKID_BRAKES_TOGGLE'] },
  timer('LETMR', 'STRUCTURAL DEICE SWITCH', 'TOGGLE_STRUCTURAL_DEICE'), timer('PRTMR', 'PROP DEICE SWITCH:1', 'TOGGLE_PROPELLER_DEICE'),
  simple('PIT1', 'PITOT HEAT', 'PITOT_HEAT_TOGGLE'), simple('AFTHR', 'PROP AUTO FEATHER ARMED:1', 'TOGGLE_AUTOFEATHER_ARM'), // it lets go by itself below 80 % Np or with more than 2.5 % between the two, and takes hold again inside those limits
  { ...simple('PSYNC', 'PROP SYNC ACTIVE:1', 'TOGGLE_PROPELLER_SYNC'), want: (s) => { const [a, b] = ENG.map((i) => np(s, i)); return sw(s, 'PSYNC') > 0 && a > 80 && b > 80 && Math.abs(a - b) <= 2.5; } },
  { want: (s) => sw(s, 'PRSYS') === 2 && s.get('PRESSURIZATION CABIN ALTITUDE', 'feet') < 13000, get: 'PRESSURIZATION DUMP SWITCH', toggle: ['PRESSURIZATION_PRESSURE_DUMP_SWITCH'] },   // DUMP: the cabin stops at 13,000 ft
];

export class OverheadSys {
  private ready = false;
  private readonly st = LINKS.map((): { want: boolean | null; cur: boolean; hold: number } => ({ want: null, cur: false, hold: 0 }));
  private from = 0;
  private temp = [NaN, NaN];
  private bTemp = NaN;
  private hydPsi = [0, 0]; private brkAcc = NaN; private brkWas = false;
  private hydLatch = [false, false];
  private cabAlt = NaN; private cabOff = false;
  private readonly fail = new FailSys();
  private startSince = [0, 0];
  private bootTimer = 0;
  private apPrev = false;
  private ydPrev = false; private ydDiscUntil = 0; private readonly af = new Autoflight(); private readonly cat2 = new Cat2();
  private apDiscUntil = 0;
  private apFailUntil = 0; private ydOffSent = 0;
  private apOffSent = 0;
  private apuPanel = 0;
  private ahrs = [{ until: -1, seen: 0, off: 0 }, { until: -1, seen: 0, off: 0 }];
  private last = 0;
  private hadGen = false;
  private lostAt = 0;
  private autoEmerg = false;
  private afArmed = false;
  private afDone = false;
  private afDrop = 0;
  private afWait = 0;
  private prop = ENG.map(() => ({ cmd: true, pump: 0, dip: 0 }));
  private epsTemp = NaN; private epsWarm = false;   // its own temperature and thermostat
  private bkb = 1800;   // seconds of standby horizon left in the back-up battery
  private resAir = NaN;
  private ec = ENG.map(() => ({ on: false, seen: false, out: 50, sent: NaN, hold: 0 }));
  private ice = { ref: NaN, until: -1 }; private lowSpd = { was: false, quiet: false, ack: NaN };
  private tot = new Totalizer();
  private batTest = 0; private propT = 0; private pumpLow = [true, true]; private hydT = [NaN, NaN]; private hydHot = [false, false];
  private apuUp = 0; private apuBad = 0; private call = { t: 0, left: 0, at: -1e9 }; private manAt = 0; private pre = 0; private airSince = 0;
  private gov = ENG.map(() => ({ back: -1, sent: 0, at: 0 })); private duct = [40, 40]; private ductHot = [false, false];
  private flap = [0, 1, 2].map(() => ({ deg: 0, own: false, back: false }));   // outboard, nacelle, inboard pair; own = let go by the computer

  /** OVERRIDE switches of the flap computer: each moves its pair while held (0.7 s a click), without the electronic control, which lets go of that pair until
   * RST. Outboard on green pressure, inboard on blue, nacelle on either; 6 deg/s, so a click is about 4 deg [EST]. The sim has one flap
   * system: the bars and the surfaces show the pair, the lift and drag stay those of the lever. */
  private flapOverride(s: Sim, dt: number): void {
    const ang = (s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees') + s.get('TRAILING EDGE FLAPS RIGHT ANGLE', 'degrees')) / 2, [grn, blu] = this.hydPsi.map((p) => p > 1000), step = 6 * dt;
    const reset = s.get('L:EMB120_FLP_OVR_RST', 'bool') > 0; if (reset) s.setL('EMB120_FLP_OVR_RST', 0);
    (['O', 'N', 'I'] as const).forEach((id, i) => {
      const f = this.flap[i], ok = [grn, grn || blu, blu][i], dn = held(s, `FLPOVR_${id}D`), up = held(s, `FLPOVR_${id}U`);
      if (reset && f.own) { f.own = false; f.back = true; }
      if (up || dn) { f.own = true; f.back = false; if (ok) f.deg = Math.max(0, Math.min(45, f.deg + (dn ? step : -step))); }
      else if (f.back) { const d = ang - f.deg; if (Math.abs(d) <= step) f.back = false; else if (ok) f.deg += Math.sign(d) * step; }   // after RST the pair runs back to the lever's position
      if (!f.own && !f.back) f.deg = ang;
      s.setL(`EMB120_FLP_${id}`, Math.round(f.deg * 10) / 10);
    });
    s.setL('EMB120_FLP_OVR_ON', this.flap.some((f) => f.own) ? 1 : 0); s.setL('EMB120_FLP_OVR_SHOW', this.flap.some((f) => f.own || f.back) ? 1 : 0);
  }

  private startWas = 0; private bootAt = 0; private cold = false; private supply = false;
  private readonly jet = [5, 6].map(() => ({ at: 0, tries: 0 }));

  /** Sets the switches at load, and again when the .flt or the engines report only after the first pass. */
  private starting(s: Sim, now: number): void {
    const start = s.get('L:EMB120_START', 'number');
    if (!this.ready) { this.ready = true; this.bootAt = this.last = now; this.init(s, start); this.gearKeys(s); }
    else if (start > 0 && start !== this.startWas) this.init(s, start);
    // no start cycle gets an engine to 50 % NH in 15 s: it was running already
    else if (this.cold && now - this.bootAt < 15000 && ENG.some((i) => is(s, `GENERAL ENG COMBUSTION:${i}`) && nh(s, i) >= 50 && !is(s, `GENERAL ENG STARTER:${i}`))) this.init(s, 0);
    this.startWas = start;
  }

  /** Ready for flight: battery and generators ON, once. The engine-driven jet pumps have no switch: ON, always. */
  private supplies(s: Sim, now: number): void {
    if (this.supply) {
      this.supply = false; if (!is(s, 'ELECTRICAL MASTER BATTERY:1')) s.key('TOGGLE_MASTER_BATTERY', 1);
      for (const i of ENG) if (!is(s, `GENERAL ENG MASTER ALTERNATOR:${i}`)) s.key('ALTERNATOR_ON', i);
    }
    this.jet.forEach((q, j) => { if (is(s, `FUELSYSTEM PUMP SWITCH:${5 + j}`)) q.tries = 0; else if (q.tries < 5 && now - q.at > 2000) { q.at = now; q.tries++; s.key('FUELSYSTEM_PUMP_ON', 5 + j); } });
  }

  /** Cold and dark: ALL switches OFF. Engines running (runway/flight): everything ready for flight. */
  private init(s: Sim, start: number): void {
    this.fail.init(s); this.tot.init(s);   // no failure outlives its flight
    // L:EMB120_START comes from the .flt of the start: 1 cold and dark (gate), 2 ready for flight (runway, air). 0 = none of ours, a saved flight: the engines tell.
    // The engines alone were not enough: when this ran before the sim had them alight, a runway start got every switch OFF, the fuel pumps too.
    const ready = start === 2, run = ready || (start !== 1 && ENG.some((i) => is(s, `GENERAL ENG COMBUSTION:${i}`))) ? 1 : 0, set = (o: Record<string, number>): void => { for (const k in o) s.setL(`EMB120_SW_${k}`, o[k]); };
    // Every time the aircraft loads: L: variables outlive a flight, and a cold start left behind used to leave the next flight (engines running)
    // with heaters, pumps and hydraulics off, INOP lights and a master caution.
    set({
      INIT: 1, INV1: run, INV2: run, AUXG1: run, AUXG2: run, TIE1: run, TIE2: run, ALARM: run, NOSMK: run, CABLT: run ? 2 : 0, EMLT: run,
      APUSOV: 0, EEC1: run, EEC2: run, RUD1: run, RUD2: run, ASK_O: run, ASK_I: run, SMKDET: 0, LEHVY: run,
      PMP_LF: run, PMP_LR: run, PMP_RF: run, PMP_RR: run, HYD1: run, HYD2: run, PIT2: run, PITX: run, SLIP: run, AOA1: run, AOA2: run, TAT: run, WSH1: run, WSH2: run,
      TEMP1: 50, TEMP2: 50, TMODE1: run, TMODE2: run * 2, WSDEF: 0, GASP: run, RECIRC1: run, RECIRC2: run,
      PACK1: run ? 2 : 0, PACK2: run ? 2 : 0, BLD1: run ? 2 : 0, BLD2: run ? 2 : 0,
      BKB: run, BKBT_T: 0, BELTS: is(s, 'CABIN SEATBELTS ALERT SWITCH') ? 1 : 0,
      RMN: run, RME: run,   // RADIO MASTER NORMAL and EMERG on the main panel
      PRSYS: 0, PRMAN: 0, PRATE: 0, XBLD: 0, RAM: 0, XFEED: 0, EMERG: 0, EXT: 0, VSEL: 0, WIP1: 0, WIP2: 0,
      LETMR: run && is(s, 'STRUCTURAL DEICE SWITCH') ? 2 : 1,
      PRTMR: run && is(s, 'PROP DEICE SWITCH:1') ? 2 : 1,
      INL1: run && is(s, 'ENG ANTI ICE:1') ? 1 : 0,
      INL2: run && is(s, 'ENG ANTI ICE:2') ? 1 : 0,
      PIT1: ready || (run && is(s, 'PITOT HEAT')) ? 1 : 0,
      AFTHR: ready || (run && is(s, 'PROP AUTO FEATHER ARMED:1')) ? 1 : 0,
      PSYNC: run && is(s, 'PROP SYNC ACTIVE:1') ? 1 : 0,
    });
    for (const id of breakerIds()) if (cb(s, id)) s.setL(`EMB120_CB_${id}`, 0);   // every breaker in
    // left behind by the flight before, each of these stops an engine, or a generator, of the next one
    for (const i of ENG) for (const k of [`FIRE_HANDLE_${i}`, `COND_CUT_${i}`, `CUT_ARM_${i}`, `EEC_FAULT_${i}`, `GEN${i}_TRIP`, `AUXG${i}_TRIP`]) s.setL(`EMB120_${k}`, 0);
    s.setL('EMB120_GUST_LOCK', 0); s.setL('EMB120_START', 0);
    this.supply = ready; this.cold = !run && start === 0; this.from = s.now() + 1000; this.st.forEach((q) => { q.want = null; });
    s.setL('EMB120_PANEL_BRT', 1); s.setL('EMB120_RUDTRIM_KEPT', 0);
    for (const k of ['AIL_DISC', 'ELEV_DISC', 'AF_FTHR_1', 'AF_FTHR_2', 'FF_LEVER', 'FF_SEL', 'FF_NOSE', 'FF_L', 'FF_R', 'FF_LID', 'FF_GUARD', 'GEAR_OVRD', 'GEAR_FDOOR_0', 'GEAR_FDOOR_1', 'GEAR_FDOOR_2']) s.setL(`EMB120_${k}`, 0);
    const floodInit = run && s.get('E:TIME OF DAY', 'enum') === 3 ? 0.22 : 0;   // subtle warm glareshield wash at night when spawning ready to fly
    for (const k of ['L', 'R']) { s.setL(`EMB120_LT_PANEL_${k}`, 1); s.setL(`EMB120_LT_FLOOD_${k}`, floodInit); for (const n of ['CHART', 'MAP']) s.setL(`EMB120_LT_${n}_${k}`, 0); }   // dimmers at the ends of the glareshield
    s.setL('EMB120_OXY_PSI', 1800); s.setL('EMB120_O2_FLOW', 0.5); s.setL('EMB120_MIC_VOL', 0.5); s.setL('EMB120_SW_SPKR', 1);
    s.setL('EMB120_HYD_GRN_PSI', run ? 3000 : 0);
    s.setL('EMB120_HYD_BLU_PSI', run ? 3000 : 0);
    s.setL('EMB120_HYD_READY', 1); s.setL('EMB120_BRK_ACC_PSI', 3000);
    s.setL('EMB120_FUEL_PSI_1', run ? 14 : 0);
    s.setL('EMB120_FUEL_PSI_2', run ? 14 : 0);
    s.setL('EMB120_FUEL_READY', 1);
    this.emPack = EM_PACK; this.emDead = 0; this.eltAge = 0; this.eltOn = false;
    for (const k of ['EMLT_LIT', 'ELT_TX', 'ELT_LID', 'SW_ELT']) s.setL(`EMB120_${k}`, 0);
    for (const t of ['L', 'R']) for (const k of ['M', 'RUN', 'T0', 'ACC', 'DT']) s.setL(`EMB120_CHR_${k}_${t}`, 0);   // yoke clocks (chrono in aux-page.ts)
    this.syncElec(s);
  }

  /**
   * Crew oxygen, panel OXYGEN / MIC of the left console [EST]. MASK on: the bottle feeds the crew, 1,800 psi lasting
   * two hours at full O2 FLOW. TEST or PRESS TO TEST: the needles dip 150 psi while the flow is tested. HOT MIC, SPKR and MIC VOL have nothing to act on in the sim.
   */
  private oxygen(s: Sim, now: number): void {
    const dt = this.o2Last ? Math.min(1, Math.max(0, (now - this.o2Last) / 1000)) : 0; this.o2Last = now;
    const flow = Math.max(0, Math.min(1, s.get('L:EMB120_O2_FLOW', 'number'))), t = s.get('E:SIMULATION TIME', 'second') - s.get('L:EMB120_O2_PRESS_T', 'number');
    const pressed = s.get('L:EMB120_O2_PRESS_T', 'number') > 0 && t >= 0 && t < 1.5, test = sw(s, 'O2_TEST') > 0 || pressed;
    const use = (sw(s, 'O2_MASK') > 0 ? flow : 0) + (test ? 1 : 0), psi = s.get('L:EMB120_OXY_PSI', 'number');
    if (use > 0 && psi > 0) s.setL('EMB120_OXY_PSI', Math.max(0, psi - use * dt * 0.25));
    s.setL('EMB120_O2_DIP', test ? 150 : 0);
  }
  private o2Last = 0;

  /**
   * Emergency lights, EMERG LT switch: OFF (0) they are apart from their packs, ARM (1) they come on by themselves when EMERGENCY DC BUS 1 dies or the electrical system goes into emergency mode, ON (2) they burn. The packs last 17 minutes
   * and that bus recharges them whenever the lights are out, in about an hour [EST]. A second without the bus, so that the transfer of a contactor does not flash them [EST].
   */
  private emergencyLights(s: Sim, dt: number): void {
    const k = sw(s, 'EMLT'), bus = s.get('L:EMB120_ELEC_V_6', 'number') > 18; this.emDead = bus && !is(s, 'L:EMB120_ELEC_EMERG') ? 0 : this.emDead + dt;
    const lit = (k > 1 || (k === 1 && this.emDead > 1)) && this.emPack > 0;
    this.emPack = Math.max(0, Math.min(EM_PACK, this.emPack + (lit ? -dt : bus ? dt * 0.28 : 0)));
    s.setL('EMB120_EMLT_LIT', lit ? 1 : 0);
  }
  private emPack = EM_PACK; private emDead = 0;

  /** Emergency locator transmitter, on its own battery: ON transmits; in ARM a longitudinal deceleration of 5 G or more starts it, and only ON and back to ARM (reset) stops it. The red light burns while it transmits. */
  private elt(s: Sim, dt: number): void {
    const on = s.get('L:EMB120_SW_ELT', 'number') > 0, was = s.get('L:EMB120_ELT_TX', 'bool') > 0; this.eltAge += dt;   // the first seconds of a flight may jolt
    const hit = this.eltAge > 10 && !is(s, 'IS SLEW ACTIVE') && s.get('ACCELERATION BODY Z', 'feet per second squared') < -5 * 32.174;
    const tx = on || hit || (was && !this.eltOn); this.eltOn = on; s.setL('EMB120_ELT_TX', tx ? 1 : 0);
  }
  private eltAge = 0; private eltOn = false;

  /**
   * Multi-bus electrical topology solver. Writes contactor commands (L:EMB120_BUS_*_CMD) for ElecLogic in the interior XML
   * and mirrors solved bus voltages (L:EMB120_ELEC_V_1..12) so displays and tests agree even before/without sim bus feedback.
   */
  private syncElec(s: Sim): void {
    const g1 = gen(s, 1), g2 = gen(s, 2), apuG = apuGen(s), ext = is(s, 'EXTERNAL POWER ON:1'), bat = is(s, 'ELECTRICAL MASTER BATTERY:1') && !cb(s, 'NB2');   // NB1 to NB6: breakers in the nose compartment
    const aux = auxGen(s, 1) || auxGen(s, 2), genSw = ENG.map((i) => is(s, `GENERAL ENG MASTER ALTERNATOR:${i}`));
    const emg = this.emergencyMode(s, g1, g2, bat && !ext && !apuG, genSw);
    const shortC = failing(s, 'SHORT_C'), short1 = failing(s, 'SHORT_DC1'), short2 = failing(s, 'SHORT_DC2');   // a shorted bus is cut off from the others and stays dead
    const tie1 = !emg && !shortC && !short1 && sw(s, 'TIE1') > 0, tie2 = !emg && !shortC && !short2 && sw(s, 'TIE2') > 0;
    const bv = bat ? (s.get('ELECTRICAL BATTERY VOLTAGE:1', 'volts') || 24.2) : 0;
    const gv = (i: number, on: boolean): number => (on ? (s.get(`ELECTRICAL GENALT BUS VOLTAGE:${i}`, 'volts') || 28.5) : 0);
    // Source voltages per primary bus
    let v1 = shortC ? 0 : Math.max(emg ? 0 : bv, ext ? 28.5 : 0, gv(3, apuG));   // bus.1 CENTRAL_BUS (emergency mode: battery contactor open, the battery feeds the emergency buses)
    let v2 = gv(1, g1);                                             // bus.2 DC_BUS_1
    let v3 = gv(2, g2);                                             // bus.3 DC_BUS_2
    // Propagate through closed bus ties (two passes cover DC1 <-> Central <-> DC2)
    for (let k = 0; k < 2; k++) {
      if (tie1) { const m = Math.max(v1, v2); v1 = m; v2 = m; }
      if (tie2) { const m = Math.max(v1, v3); v1 = m; v3 = m; }
    }
    const v5 = aux ? 28.5 : 0;                                      // bus.5 AUX_BUS: auxiliary generators only
    const v4 = aux && !emg ? v5 : v3;                               // bus.4 DC_BUS_3: auxiliary bus, otherwise DC bus 2
    // Both emergency buses are one network: from DC bus 2 (emergency bus contactor 2), else DC bus 1 (contactor 1), in emergency mode from the
    // auxiliary generators and the battery. GEN 1 OFF + BUS TIE 1 OFF takes them off line on purpose (smoke procedure). Central as last source is ours.
    const smoke = (!genSw[0] && !(sw(s, 'TIE1') > 0) && g2) || failing(s, 'EMERG_BUS'), src = emg || smoke ? 0 : v3 > 18 ? 3 : v2 > 18 ? 2 : 1;
    const v6 = emg ? Math.max(cb(s, 'NB3') ? 0 : bv, v5) : [0, v1, v2, v3][src], v7 = v6;
    const v8 = cb(s, 'NB5') ? 0 : s.get('ELECTRICAL BATTERY VOLTAGE:1', 'volts') || (bat ? 24.2 : 24.0); // bus.8 HOT_BATT_BUS
    // bus.9, standby horizon: emergency DC bus 1; below 19 V, or in TEST, the back-up battery if BACK-UP BATT is not OFF. Thirty minutes of charge, taken back
    // from emergency DC bus 2 in ARM, in an hour [EST]
    const now = s.now(), dts = this.last ? Math.min(5, Math.max(0, (now - this.last) / 1000)) : 0, arm = sw(s, 'BKB') > 0, bkbTest = arm && held(s, 'BKBT', 3), onBkb = arm && this.bkb > 0 && (bkbTest || v6 < 19);
    this.bkb = Math.max(0, Math.min(1800, this.bkb + (onBkb ? -dts : arm && v7 > 19 ? dts / 2 : 0)));
    const v9 = onBkb ? s.get('ELECTRICAL BATTERY VOLTAGE:2', 'volts') || 24.2 : v6 >= 19 ? v6 : 0; s.setL('EMB120_BKB_LIT', onBkb ? 1 : 0);
    this.emergencySupply(s, v7, dts);
    // Static inverters: INV 1 (DC bus 2) feeds all AC buses, INV 2 (emergency bus 1) stands by and takes over. On the battery alone INV 2 feeds only the emergency AC buses.
    const inv1Ok = sw(s, 'INV1') > 0 && v3 > 18, inv2Ok = !inv1Ok && sw(s, 'INV2') > 0 && v6 > 18, inv2Ess = inv2Ok && !(emg && !aux);
    const v10 = inv1Ok ? v3 : inv2Ess ? v6 : 0;                     // bus.10 AC_ESS_BUS (115/26 VAC)
    const v11 = inv1Ok ? v3 : inv2Ok ? v6 : 0;                      // bus.11 AC_EMERG_BUS (115/26 VAC)
    // RADIO MASTER, centre of the main panel: NORMAL feeds the radio master buses 1A, 1B, 1C, 2A, 2B and 2C, EMERG the radio master emergency bus (ADF 1, TDR 1)
    const rmN = sw(s, 'RMN') > 0;
    const v12 = cb(s, 'H18') || !rmN ? 0 : v2;                                         // bus.12 RADIO_MASTER_BUS (1B, 1C)
    // 13, 14: Radio Master 1A and 2C with AHRS 1 and 2, the primary navigation: on the emergency buses while an auxiliary generator is on line
    // 13 and 14 also feed AHRS 1 and 2, which the RADIO MASTER does not switch: the EFIS checks EMB120_SW_RMN itself
    const v13 = aux ? v6 : v2, v14 = aux ? v7 : v3; s.setL('EMB120_GEN3_LINE', cb(s, 'C15') ? 0 : 1);
    // Commands for ElecLogic (EMB120ER_INTERIOR.xml)
    for (const i of [1, 2]) s.setL(`EMB120_GEN${i}_LINE`, genReady(s, i) && s.get(`L:EMB120_GEN${i}_TRIP`, 'bool') <= 0 ? 1 : 0);
    const cmd: Record<string, boolean> = { TIE1: tie1, TIE2: tie2, EM1_NORM: src === 2, EM2_NORM: src === 3, EM1_BATT: (emg && !cb(s, 'NB3')) || src === 1, INV1: inv1Ok, INV2_ESS: inv2Ess, INV2_EMG: inv2Ok, AC_TIE: inv1Ok, RM: v12 > 0 };
    for (const k in cmd) s.setL(`EMB120_BUS_${k}_CMD`, cmd[k] ? 1 : 0);
    [v1, v2, v3, v4, v5, v6, v7, v8, v9, v10, v11, v12, v13, v14].forEach((v, i) => s.setL(`EMB120_ELEC_V_${i + 1}`, Math.round(v * 10) / 10));
    s.setL('EMB120_ELEC_EMERG', emg ? 1 : 0);
    // the entry door's motor and lamp: from the hot battery bus (it is on its list) or from external power, each with its breaker
    s.setL('EMB120_DOOR_PWR', (v8 > 18 && !cb(s, 'NB6')) || (ext && !cb(s, 'NB1')) ? 1 : 0);
    // emergency mode with no auxiliary generator on the emergency buses: they live on the battery alone
    s.setL('EMB120_ELEC_XFER_FAIL', emg && !aux ? 1 : 0);
    s.setL('EMB120_ELEC_READY', 1);
  }

  /**
   * Panel of the back-up battery in the nose, J.E.T. PS-835 [L-3 SL-80 and CMM TP-329]. Its voltage lamps show the 28 V input when there is one; with none they are dark until TEST is
   * held, which puts the battery on its own heater (7.5 ohm): 24 VDC flashes above half charge, 20 VDC goes out when it is flat. The heater keeps the cells at 19 to 27 C
   * and is locked out above 55 C. Volts under load, warming and cooling rates are ours [EST]; the pages at hand do not describe the 25 and 27 VDC lamps, which follow their labels.
   */
  private emergencySupply(s: Sim, input: number, dt: number): void {
    const oat = s.get('AMBIENT TEMPERATURE', 'celsius'), since = s.get('E:SIMULATION TIME', 'second') - s.get('L:EMB120_SW_EPST_T', 'number'), test = held(s, 'EPST', 5), fed = input > 19;
    if (Number.isNaN(this.epsTemp)) this.epsTemp = oat;
    const hot = this.epsTemp > 55; this.epsWarm = this.epsTemp <= 19 || (this.epsWarm && this.epsTemp < 27);
    const heat = !hot && (test || (fed && this.epsWarm));
    this.epsTemp += (heat ? 0.0075 * dt : 0) - (this.epsTemp - oat) * (1 - Math.exp(-dt / 10800));
    if (test && !fed && heat) this.bkb = Math.max(0, this.bkb - dt);
    const c = this.bkb / 1800, rest = c < 0.1 ? 19 + 38.8 * c : 22.6 + 2.8 * c, v = fed ? input : test ? rest - (heat ? 1.8 * (1 - Math.exp(-since / 1.2)) : 0) : 0;
    s.setL('EMB120_EPS_V', Math.round(v * 100) / 100); s.setL('EMB120_EPS_HEAT', heat ? 1 : 0); s.setL('EMB120_EPS_HOT', hot && (fed || test) ? 1 : 0);
    s.setL('EMB120_EPS_CELLS', test && sw(s, 'EPSC') > 0 && this.bkb > 0 ? 1 : 0);
  }

  /**
   * Emergency mode: by the EMERG switch, or by itself 2 s after both main generators are lost, with a main generator switch ON and the battery on the
   * Central bus. It stays until both generator switches are OFF and EMERG is NORMAL; on the ground both generators back on line also end it [ours].
   */
  private emergencyMode(s: Sim, g1: boolean, g2: boolean, battOnly: boolean, genSw: boolean[]): boolean {
    const now = s.now(), any = genSw[0] || genSw[1];
    if (g1 || g2) { this.hadGen = true; this.lostAt = 0; }
    else if (this.hadGen && any && battOnly) { if (!this.lostAt) this.lostAt = now; else if (now - this.lostAt >= 2000 && !cb(s, 'G9')) this.autoEmerg = true; }
    else this.lostAt = 0;
    if (!any) this.autoEmerg = this.hadGen = false;
    if (g1 && g2 && is(s, 'SIM ON GROUND')) this.autoEmerg = false;
    return this.autoEmerg || sw(s, 'EMERG') > 0;
  }

  /**
   * Auto feather: armed with the switch ON, both power levers past 62 deg and both torques above 62 % (a TEST button stands for lever and torque of its side).
   * A torque below 23.6 % for 0.5 s feathers that propeller; the light goes out and the other side is locked out, as it is by ELEC FEATHER or a fire handle.
   */
  private autofeather(s: Sim, now: number): void {
    const on = sw(s, 'AFTHR') > 0, test = ENG.map((i) => sw(s, `AFT${i}`) > 0);
    const lever = ENG.every((i, j) => test[j] || s.get(`GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent') > 62);   // percent of the lever for degrees PLA [EST]
    const tq = ENG.map((i, j) => (test[j] ? 100 : readTorquePct(s, i))), high = tq.every((q) => q > 62);
    const locked = ENG.some((i) => sw(s, `FTHR${i}`) > 0 || is(s, `L:EMB120_FIRE_HANDLE_${i}`));
    if (!on) for (const i of ENG) if (is(s, `L:EMB120_AF_FTHR_${i}`)) s.setL(`EMB120_AF_FTHR_${i}`, 0);   // after it has acted, only AUTO FEATHER OFF lets the blades come back
    if (!on || !lever) { this.afArmed = this.afDone = false; this.afDrop = 0; } else if (high && !this.afDone && !locked) this.afArmed = true;
    if (this.afArmed) {
      const j = tq.findIndex((q) => q < 23.6);
      if (j < 0 || tq[1 - j] < 23.6) this.afDrop = 0;
      else if (!this.afDrop) this.afDrop = now;
      else if (now - this.afDrop >= 500) {
        if (!is(s, `PROP FEATHERED:${j + 1}`) && s.get(`PROP BETA:${j + 1}`, 'degrees') <= 65) s.setL(`EMB120_AF_FTHR_${j + 1}`, 1);
        this.afArmed = false; this.afDone = true; this.afDrop = 0;
      }
    }
    if (!(on && lever && !this.afArmed && !this.afDone)) this.afWait = 0; else if (!this.afWait) this.afWait = now;
    s.setL('EMB120_AFTHR_ARMED', this.afArmed ? 1 : 0); s.setL('EMB120_AFTHR_FAIL', this.afWait && now - this.afWait >= 8000 ? 1 : 0);
  }

  /**
   * Propellers. Auxiliary feathering pump: 20 s for every electrical feathering or push on PROP AUX PUMP. BETA light: blade at 12.6 deg or less.
   * SECONDARY LOW PITCH STOP test, blades in the ground range: the feathering solenoid cycles about 12.6 deg, the light goes on and off and Np dips. NP OVERSPEED test: the
   * overspeed governor takes the propeller over and Np falls. The manual gives no figures for the tests: 3 s a push, 4 and 6 % Np, on the gauge only [EST].
   */
  private propellers(s: Sim, now: number, dt: number): void {
    const live = busV(s, 6) > 18;   // breakers BETA and AUX PUMP are on the emergency buses
    ENG.forEach((i, j) => {
      const p = this.prop[j], cmd = elecFeather(s, i);
      if ((cmd && !p.cmd) || held(s, `PAUX${i}`, 0.3)) p.pump = now + 20000; p.cmd = cmd;
      s.setL(`EMB120_FTH_PUMP_${i}`, now < p.pump && live && !cb(s, `C${4 + i}`) ? 1 : 0);
      const low = live && !cb(s, `C${1 + i}`) && s.get(`PROP BETA:${i}`, 'degrees') <= 12.6, stop = low && held(s, `SLPS${i}`, 3), over = held(s, `NPOS${i}`, 3) && !cb(s, `E${10 + i}`) && s.get(`PROP RPM:${i}`, 'rpm') > 1040, up = stop && now % 1000 < 500;
      p.dip += ((over ? 6 : up ? 4 : 0) - p.dip) * (1 - Math.exp(-dt / 0.4)); if (p.dip < 0.05) p.dip = 0;
      s.setL(`EMB120_NP_DIP_${i}`, Math.round(p.dip * 10) / 10); s.setL(`EMB120_BETA_${i}`, low && !up ? 1 : 0);
    });
    s.setL('EMB120_CTL_DISENG', is(s, 'L:EMB120_AIL_DISC') || is(s, 'L:EMB120_ELEV_DISC') ? 1 : 0);
  }

  /**
   * Overspeed governor: from 103 % Np it takes more pitch, from 108 % it also takes fuel away; it does nothing with the power lever below FLT IDLE. The sim's governor stops at
   * 100 %, so this waits for a failure or a dive: here it pulls the propeller command back in steps and gives it back below 100.5 % [EST]. A lever moved meanwhile by the pilot wins.
   */
  private overspeed(s: Sim, now: number): void {
    ENG.forEach((i, j) => {
      const q = this.gov[j], n = np(s, i), cond = s.get(`GENERAL ENG PROPELLER LEVER POSITION:${i}`, 'percent'), ok = s.get(`GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent') >= 0 && !is(s, 'SIM ON GROUND') && cond > 2 && !failing(s, 'OVERSPEED', i);
      const send = (v: number): void => { q.sent = v; q.at = now; s.key(`PROP_PITCH${i}_SET`, Math.round(v * 163.83)); };
      if (q.back >= 0 && now - q.at > 1000 && Math.abs(cond - q.sent) > 3) q.back = -1;
      if (ok && n >= 103 && now - q.at > 500) { if (q.back < 0) { q.back = cond; q.sent = cond; } const v = Math.max(q.back - 30, 10, q.sent - (n >= 108 ? 8 : 4)); if (v < q.sent) send(v); }
      else if (q.back >= 0 && (n < 100.5 || !ok) && now - q.at > 1500) { send(Math.min(q.back, q.sent + 4)); if (q.sent >= q.back) q.back = -1; }
      s.setL(`EMB120_OVSPD_${i}`, ok && n >= 103 ? 1 : 0);
    });
  }

  /**
   * EEC. On, it holds a lowest Np while the power lever is between FLT IDLE and GND IDLE: 65 % with the condition lever
   * at MAX, 50 % between MAX and MIN, rising to 80 % at full reverse. In MAN, or after it tripped (NH over 103 %), idle NH is lower and Np goes where the air takes it. Once off it takes
   * over again only from 56 % NH up; below 50 % the solenoid of the fuel control is locked. The sim has no EEC: its mixture stands for the trim of the idle, 58 to 66 % NH (engines.cfg) [EST].
   * Never written with the fuel cut, nor within 1 s of a lever moved by the pilot.
   */
  private eecs(s: Sim, now: number, dt: number): void {
    ENG.forEach((i, j) => {
      const q = this.ec[j], n = nh(s, i), want = sw(s, `EEC${i}`) > 0 && !is(s, `L:EMB120_EEC_FAULT_${i}`);
      if (!want) q.on = false; else if (!q.seen || n < 50 || n >= 56) q.on = true;
      q.seen = true; s.setL(`EMB120_EEC_OFF_${i}`, q.on ? 0 : 1);
      const mix = s.get(`GENERAL ENG MIXTURE LEVER POSITION:${i}`, 'percent'), lever = s.get(`GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent'), cond = s.get(`GENERAL ENG PROPELLER LEVER POSITION:${i}`, 'percent');
      if (mix < 5 || !is(s, `GENERAL ENG COMBUSTION:${i}`)) { q.sent = NaN; q.out = 50; q.hold = now + 1000; return; }
      if (now > q.hold && Math.abs(mix - q.sent) > 3) { q.sent = NaN; q.hold = now + 1000; }   // someone else moved it
      const governs = q.on && is(s, 'SIM ON GROUND') && lever < 3 && cond > 2 && !this.prop[j].cmd, floor = lever < -1 ? 65 + 15 * Math.min(1, -lever / 25) : cond >= 95 ? 65 : 50;
      if (!q.on) q.out = 8; else q.out = Math.max(50, Math.min(100, Math.max(q.out, 50) + (governs ? Math.max(-3, Math.min(3, (floor + 1 - np(s, i)) * 0.6)) : -3) * dt));
      if (now > q.hold && !(Math.abs(q.out - q.sent) <= 2)) { s.key(`MIXTURE${i}_SET`, Math.round(q.out * 163.83)); q.sent = q.out; q.hold = now + 700; }
    });
  }

  /**
   * Ice detector and LOW SPEED ALARM. The probe gives a 60 s signal each time it finds ice, without a break while ice keeps building. The alarm
   * box on top of the glareshield: in flight with the right gear up, flap 0 and less than 160 KIAS while ice is detected or the boots are on. ALARM CANCEL stops the buzzer, not the light.
   */
  private icing(s: Sim, now: number): void {
    const live = busV(s, 3) > 18, pct = s.get('STRUCTURAL ICE PCT', 'percent'), q = this.ice, L = this.lowSpd;
    if (Number.isNaN(q.ref) || pct < q.ref) q.ref = pct;
    if (pct > q.ref + 0.3 || pct > 99) { q.ref = pct; q.until = now + 60000; }
    const iced = live && now < q.until; s.setL('EMB120_ICE_COND', iced || (live && held(s, 'ICETEST', 3)) ? 1 : 0);
    const ack = s.get('L:EMB120_MASTER_ACK', 'number'), test = live && pressed(s, 'LSTEST', 3);
    const low = live && !is(s, 'SIM ON GROUND') && s.get('GEAR RIGHT POSITION', 'percent') < 1 && ias(s) > 30 && ias(s) < 160 && s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees') < 2 && (iced || sw(s, 'LETMR') !== 1);
    const on = low || test || (live && failing(s, 'LOW_SPEED')); if (on !== L.was) L.quiet = false; else if (!Number.isNaN(L.ack) && ack !== L.ack) L.quiet = true;
    L.was = on; L.ack = ack; s.setL('EMB120_LOWSPD', on ? 1 : 0); s.setL('EMB120_SND_LOWSPD', on && !L.quiet ? 1 : 0);
  }

  /** Propeller deicing: NORM 10 s on in 60 s, COLD 20 s on; blades 1 and 3 of the left propeller, of the right one, then 2 and 4. Needs 40 psi of oil. */
  private propIce(s: Sim, dt: number): void {
    const on = sw(s, 'PRTMR') !== 1, len = sw(s, 'PRCOLD') > 0 ? 20 : 10; this.propT = on ? this.propT + dt : 0;
    const k = Math.floor(this.propT / len) % (4 + Math.round(60 / len)); s.setL('EMB120_PROP_ICE_STEP', on && k < 4 ? k + 1 : 0);
    for (const i of ENG) s.setL(`EMB120_PROP_ICE_OIL_${i}`, on && is(s, `GENERAL ENG COMBUSTION:${i}`) && s.get(`GENERAL ENG OIL PRESSURE:${i}`, 'psi') < 40 ? 1 : 0);
  }

  /** Stall warning test, once started it runs by itself: 2.5 s of nothing, then the pointer to SLOW with the shaker, the voice and the pusher in turn, 5 s in all. */
  private stallTest(s: Sim): number { const t = Math.min(...ENG.map((i) => (stallSys(s, i) ? since(s, `STLT${i}`) : 1e9))); return t >= 7.5 || cb(s, 'D27+D28') ? 0 : t < 2.5 ? 1 : t < 4.2 ? 2 : t < 5.8 ? 3 : 4; }

  /** Calls to the cabin from the audio panels: CAB one hi-lo (its light is in the cabin, on the attendant's panel), ATDT CALL two. */
  private calls(s: Sim, now: number): void {
    const q = this.call, cab = s.get('L:EMB120_SW_CABCALL_T', 'number'), atd = s.get('L:EMB120_SW_ATDCALL_T', 'number'), t = Math.max(cab, atd);
    if (t > q.t) { if (q.t || s.get('E:SIMULATION TIME', 'second') - t < 2) q.left = atd > cab ? 2 : 1; q.t = t; }
    if (q.left > 0 && now - q.at > 2000) { q.at = now; q.left--; }
    s.setL('EMB120_SND_HILO', now - q.at < 1500 ? 1 : 0);
  }

  /** APU: ready for load 4 s after 95 % rpm; its control unit shuts it down for overspeed (110 %) and, on the ground only, for low oil pressure, hot oil and an EGT over 732 C. */
  private apu(s: Sim, now: number): void {
    const rpm = apuRpm(s); if (rpm <= 95) this.apuUp = 0; else if (!this.apuUp) this.apuUp = this.last === now ? now - 4000 : now;
    s.setL('EMB120_APU_READY', this.apuUp && now - this.apuUp >= 4000 ? 1 : 0);
    const bad = rpm > 110 || (is(s, 'SIM ON GROUND') && rpm > 95 && (is(s, 'L:EMB120_APU_OIL_FAIL') || is(s, 'L:EMB120_APU_OVHT') || s.get('L:EMB120_APU_EGT', 'number') > 732));
    if (!bad || !is(s, 'APU SWITCH')) this.apuBad = 0; else if (!this.apuBad) this.apuBad = now; else if (rpm > 110 || now - this.apuBad > 10000) { s.key('APU_OFF_SWITCH'); this.apuBad = 0; }
  }

  /** Breakers IGNITION 1 and 2: the exciter is dead, so the sim's switch goes to OFF and L:EMB120_IGN_LEVER_n holds the pilot's lever (tools/overhead-switches.mjs). */
  private ignition(s: Sim, now: number): void {
    ENG.forEach((i, j) => {
      const q = this.ign[j], out = cb(s, `D${11 + i}`), pos = s.get(`TURB ENG IGNITION SWITCH EX1:${i}`, 'enum'), send = (v: number): void => { s.key(`TURBINE_IGNITION_SWITCH_SET${i}`, v); q.at = now; };
      if (out !== q.out) { q.out = out; if (out) { s.setL(`EMB120_IGN_LEVER_${i}`, pos); send(0); } else send(s.get(`L:EMB120_IGN_LEVER_${i}`, 'number')); }
      else if (out && pos > 0 && now - q.at > 1000) { s.setL(`EMB120_IGN_LEVER_${i}`, pos); send(0); }   // a key of the pilot's moves the lever only
    });
  }
  private readonly ign = ENG.map(() => ({ out: false, at: 0 }));

  /** Breaker STEER: no nose wheel steering, by tiller or pedals; the wheel stays centred. The limit of the sim goes down to next to nothing and back to the 50 deg of flight_model.cfg. */
  private steering(s: Sim, now: number): void {
    const lim = s.get('NOSEWHEEL MAX STEERING ANGLE', 'degrees'), out = cb(s, 'B34') || is(s, 'L:EMB120_STEER_FAIL');
    if (now - this.steerAt > 1000 && (out ? lim > 1 : lim > 0 && lim < 1)) { this.steerAt = now; s.setA?.('NOSEWHEEL MAX STEERING ANGLE', 'degrees', out ? 0.1 : 50); }
  }
  private steerAt = 0;

  /**
   * Mechanical reversion of the rudder: both sides off, by switch, breaker or lost pressure. The trim works through the power unit, so there is none: the sim's goes to zero, while
   * L:EMB120_RUDTRIM_KEPT holds the wheel, which can still be turned, and gives it back with the power. The sim has no way to limit the rudder's travel, so that part is missing.
   */
  private rudderTrim(s: Sim, now: number): void {
    const man = rudInop(s, 1) && rudInop(s, 2), kept = s.get('L:EMB120_RUDTRIM_KEPT', 'number'), t = s.get('RUDDER TRIM PCT', 'percent');
    if (now - this.trimAt < 1000) return;   // what was just written takes a moment to read back
    if (man && Math.abs(t) > 0.2) { s.setL('EMB120_RUDTRIM_KEPT', Math.max(-100, Math.min(100, kept + t))); s.setA?.('RUDDER TRIM PCT', 'percent', 0); this.trimAt = now; }
    else if (!man && kept) { s.setL('EMB120_RUDTRIM_KEPT', 0); s.setA?.('RUDDER TRIM PCT', 'percent', Math.max(-100, Math.min(100, kept + t))); this.trimAt = now; }
  }
  private trimAt = 0;

  /** The pilot's own gear keys with B25 out or the free fall selector in EMERG: only the lever moves (the lever of the cockpit does the same by its click code). On the ground its latch keeps it DOWN. */
  private gearKeys(s: Sim): void {
    s.onKey?.(['GEAR_TOGGLE', 'GEAR_UP', 'GEAR_DOWN'], (k) => {
      if (!gearLoose(s)) return;
      const down = k === 'GEAR_TOGGLE' ? !gearLever(s) : k === 'GEAR_DOWN'; if (down || !is(s, 'SIM ON GROUND')) s.setL('EMB120_GEAR_LEVER', down ? 1 : 0);
    });
  }

  step(s: Sim): void {
    const now = s.now();
    this.starting(s, now);
    this.fail.step(s, Math.min(5, Math.max(0, (now - this.last) / 1000)));
    this.syncElec(s);
    // NiCd main battery thermal model [EST]: warms above OAT with current load, cools slowly toward ambient
    const dt = Math.min(5, Math.max(0, (now - this.last) / 1000)), oatRaw = s.get('AMBIENT TEMPERATURE', 'celsius'), oat = Math.max(10, Math.min(30, oatRaw));
    const batAmps = Math.abs(s.get('ELECTRICAL BATTERY LOAD:1', 'amperes'));
    const bGoal = Math.max(15, oatRaw + 4) + Math.min(38, batAmps * 0.14);
    this.bTemp = Number.isNaN(this.bTemp) ? Math.max(15, oatRaw + 4) : this.bTemp + (bGoal - this.bTemp) * (1 - Math.exp(-dt / 240));
    if (failing(s, 'BATT_HOT') && is(s, 'ELECTRICAL MASTER BATTERY:1')) this.bTemp = Math.min(92, this.bTemp + 1.5 * dt);   // it runs hot for as long as it is charged or drawn from
    // TEST of the gauge: the needle climbs while it is held, past 70 C with light and voice, and comes back when released; 9 C a second [EST]
    this.batTest = Math.max(0, Math.min(Math.max(0, 80 - this.bTemp), this.batTest + (pressed(s, 'BATTT', 8) ? 9 : -12) * dt));
    s.setL('EMB120_BATT_TEMP', Math.round(this.battTemp() * 10) / 10);

    // Pacote 4 — Engines: starter 30 s duty cycle / 50 % NH cutoff, EEC > 103 % NH trip & manual disengage
    ENG.forEach((i, j) => {
      const starting = is(s, `GENERAL ENG STARTER:${i}`), noStart = is(s, 'L:EMB120_ELEC_EMERG') && (sw(s, 'EMERG') > 0 || !is(s, 'SIM ON GROUND'));   // no start in emergency mode
      if (starting) {
        if (!this.startSince[j]) this.startSince[j] = now;
        if (noStart || nh(s, i) >= 50 || now - this.startSince[j] > 30000) {
          if (now - this.startSince[j] > 30000) s.setL(`EMB120_START_OVERTIME_${i}`, 1);
          s.key(`TOGGLE_STARTER${i}`);
          this.startSince[j] = 0;
        }
      } else {
        this.startSince[j] = 0;
        if (nh(s, i) < 10) s.setL(`EMB120_START_OVERTIME_${i}`, 0);
      }
      if (nh(s, i) > 103) s.setL(`EMB120_EEC_FAULT_${i}`, 1);
      else if (sw(s, `EEC${i}`) > 0 && nh(s, i) <= 101 && nh(s, i) >= 56 && s.get(`L:EMB120_EEC_FAULT_${i}`, 'bool') > 0 && held(s, `EEC${i}`, 1)) s.setL(`EMB120_EEC_FAULT_${i}`, 0);
    });

    // Pacote 5 — Dual hydraulics: Green (engine 1) & Blue (engine 2), 3,000 psi nominal, elec pump AUTO < 1,500 psi
    ENG.forEach((i, j) => {
      const busOk = busV(s, hydBus(i)) > 18;
      const res = s.get(`HYDRAULIC RESERVOIR PERCENT:${i}`, 'percent');
      const resOk = res > 10 || (res === 0 && !s.get('L:EMB120_HYD_RES_SIM', 'bool'));
      const mainPump = (nh(s, i) >= 50 || s.get(`PROP RPM:${i}`, 'rpm') > 650) && resOk && !failing(s, 'HYD_PUMP', i) && !is(s, `L:EMB120_FIRE_HANDLE_${i}`);   // the handle shuts the fluid off ahead of the engine pump
      const hSw = sw(s, `HYD${i}`);
      const prev = this.hydPsi[j] || (mainPump ? 3000 : 0);
      if (hSw === 2 && busOk && resOk) this.hydLatch[j] = true;
      else if (hSw === 1 && busOk && resOk) { if (prev < 1500) this.hydLatch[j] = true; else if (prev >= 2800) this.hydLatch[j] = false; }
      else this.hydLatch[j] = false;
      const elecDemand = this.hydLatch[j];
      const target = mainPump ? 3000 : elecDemand ? 2850 : 0;
      const stepPsi = dt > 0 ? prev + (target - prev) * (1 - Math.exp(-dt / (target > prev ? 0.6 : 1.5))) : target;
      this.hydPsi[j] = target > 0 && stepPsi > target - 20 ? target : stepPsi;
      // MAIN PUMP LOW PRESS: on below 1,500 psi, off above 1,950; it stays with the electric pump alone. Fluid: FLUID OVERHEAT at 120 C, off at 110; its temperature is [EST]
      const main = mainPump ? this.hydPsi[j] : 0; if (main < 1500) this.pumpLow[j] = true; else if (main > 1950) this.pumpLow[j] = false; s.setL(`EMB120_HYD${i}_MPL`, this.pumpLow[j] ? 1 : 0);
      const hot = oatRaw + (mainPump ? 40 : 0) + (elecDemand ? 25 : 0) + ((mainPump || elecDemand) && res > 0 && res < 18.6 ? 70 : 0); this.hydT[j] = Number.isNaN(this.hydT[j]) ? hot : this.hydT[j] + (hot - this.hydT[j]) * (1 - Math.exp(-dt / 400));
      if (this.hydT[j] > 120) this.hydHot[j] = true; else if (this.hydT[j] < 110) this.hydHot[j] = false; s.setL(`EMB120_HYD${i}_HOT`, this.hydHot[j] ? 1 : 0);
      s.setL(i === 1 ? 'EMB120_HYD_GRN_ELEC' : 'EMB120_HYD_BLU_ELEC', elecDemand ? 1 : 0);
      s.setL(i === 1 ? 'EMB120_HYD_GRN_MAIN' : 'EMB120_HYD_BLU_MAIN', mainPump ? 1 : 0);
    });
    s.setL('EMB120_HYD_GRN_PSI', Math.round(this.hydPsi[0]));
    s.setL('EMB120_HYD_BLU_PSI', Math.round(this.hydPsi[1]));
    s.setL('EMB120_HYD_READY', 1);
    // accumulator of the emergency / parking brake: the blue system charges it through a check valve, so it keeps its pressure without the system; each time the handle is
    // pulled takes a tenth of a full charge, 9 applications down to the LOW PRESS light. Found charged at the start of a flight [EST]
    if (Number.isNaN(this.brkAcc)) this.brkAcc = 3000;
    const parked = is(s, 'BRAKE PARKING POSITION');
    if (parked && !this.brkWas) this.brkAcc = Math.max(0, this.brkAcc - 165);
    this.brkWas = parked;
    if (this.hydPsi[1] > this.brkAcc) this.brkAcc += (this.hydPsi[1] - this.brkAcc) * (1 - Math.exp(-dt / 4));
    s.setL('EMB120_BRK_ACC_PSI', Math.round(this.brkAcc)); s.setL('EMB120_PARK_BRK_PSI', parked ? Math.round(Math.min(1300, this.brkAcc)) : 0);
    // either engine or the APU keeps both reservoirs at 30 psi, light below 12 psi; the slow leak is [EST]
    const airGoal = bleedOk(s, 1) || bleedOk(s, 2) ? 30 : 0; if (Number.isNaN(this.resAir)) this.resAir = airGoal;
    this.resAir += (airGoal - this.resAir) * (1 - Math.exp(-dt / (airGoal ? 5 : 1800))); s.setL('EMB120_HYD_RES_PSI', Math.round(this.resAir * 10) / 10);

    // Pacote 6 — Fuel manifold pressure: 14 psi motive jet pump when NH >= 50 % & fuel available; 18 psi electric boost pump
    const totalW = s.get('FUEL TOTAL QUANTITY WEIGHT', 'pounds');
    ENG.forEach((i) => {
      const tankGal = Math.max(s.get(i === 1 ? 'FUEL LEFT QUANTITY' : 'FUEL RIGHT QUANTITY', 'gallons'), s.get(`FUELSYSTEM TANK QUANTITY:${i}`, 'gallons'));
      const starved = s.get('L:EMB120_FUEL_STARVED', 'bool') > 0 || (totalW > 0 && tankGal <= 3);
      const elecOn = PUMP_LIST.some(([id, e]) => e === i && sw(s, id) === 2) || (sw(s, 'XFEED') > 0 && PUMP_LIST.some(([id]) => sw(s, id) === 2));
      const motiveOn = nh(s, i) >= 50 && sw(s, 'XFEED') === 0;
      const psi = starved || is(s, `L:EMB120_FIRE_HANDLE_${i}`) ? 0 : elecOn ? 18 : motiveOn ? 14 : 0;
      s.setL(`EMB120_FUEL_PSI_${i}`, psi);
    });
    s.setL('EMB120_FUEL_READY', 1);

    // Pacotes 8, 9, 10, 11, 12, 13 — Pressurization, Boots, Fire/Smoke, Panel Light, Rudder/Pusher, AP disconnect
    for (const i of ENG) if (is(s, `L:EMB120_PACK_FAIL_${i}`) && sw(s, `PACK${i}`) === 0) s.setL(`EMB120_PACK_FAIL_${i}`, 0);   // 218 C shut the pack; only its selector at OFF resets it
    const packsRunning = ENG.some((i) => packOn(s, i));
    // PRESS SYS at MAN: the DN / UP knob moves the cabin, here through the altitude the sim's controller aims at
    const man = sw(s, 'PRSYS') === 1 ? sw(s, 'PRMAN') : 0; if (man && now - this.manAt > 500) { this.manAt = now; s.key(man > 0 ? 'PRESSURIZATION_PRESSURE_ALT_INC' : 'PRESSURIZATION_PRESSURE_ALT_DEC'); }
    const pressAlt = s.get('PRESSURE ALTITUDE', 'feet'), simCab = s.get('PRESSURIZATION CABIN ALTITUDE', 'feet');
    // Pre-pressurization: power levers up for takeoff, the cabin goes down at 450 fpm, to 300 ft below the field at most; 15 s after rotation it climbs again, at 650 fpm. The sim's
    // controller knows none of it: the gauges show the difference.
    const ground = is(s, 'SIM ON GROUND'); if (ground) this.airSince = 0; else if (!this.airSince) this.airSince = this.last ? now : now - 15000;
    const to = packsRunning && sw(s, 'PRSYS') === 0 && (ground ? ENG.some((i) => s.get(`GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent') > 62) : now - this.airSince < 15000 && this.pre > 0);
    const pre0 = this.pre; this.pre = to ? Math.min(300, this.pre + (ground || this.pre < 300 ? 7.5 : 0) * dt) : Math.max(0, this.pre - (650 / 60) * dt); s.setL('EMB120_CAB_PRE', Math.round(this.pre)); s.setL('EMB120_CAB_PRE_RATE', dt > 0 ? Math.round(((pre0 - this.pre) / dt) * 60) : 0);
    const cur = Number.isNaN(this.cabAlt) ? simCab : this.cabAlt, climbs = sw(s, 'PRSYS') > 0 ? 0 : failing(s, 'CABIN_ALT') ? 3000 : failing(s, 'AUTO_PRESS') ? 800 : 0;   // the automatic control lets the cabin climb, the manual one holds it
    if (failing(s, 'DEPRESS')) { this.cabAlt = cur + (pressAlt - cur) * (1 - Math.exp(-dt / 15)); this.cabOff = true; }
    else if (climbs) { this.cabAlt = Math.max(cur, Math.min(pressAlt, cur + (climbs / 60) * dt)); this.cabOff = true; }
    else if (packsRunning) {
      const goal = simCab - this.pre, d = goal - cur; if (Math.abs(d) <= 30 * dt) this.cabOff = false;
      this.cabAlt = this.cabOff ? cur + Math.sign(d) * 30 * dt : goal;   // back to the sim's cabin at 1,800 fpm
    } else {
      this.cabAlt = cur + (pressAlt - cur) * (1 - Math.exp(-dt / 12));
    }
    s.setL('EMB120_CAB_ALT', Math.round(this.cabAlt));
    s.setL('EMB120_PACKS_AIR_OK', packsRunning ? 1 : 0);

    // De-ice boot timer cycle (60 s cycle HEAVY / 180 s LIGHT; 4 steps of 6 s, then flat until the next cycle)
    if (sw(s, 'LETMR') !== 1 && boots(s)) {
      const period = sw(s, 'LEHVY') > 0 ? 60 : 180;
      this.bootTimer = (this.bootTimer + dt) % period;
    } else {
      this.bootTimer = 0;
    }
    s.setL('EMB120_BOOT_STAGE', this.bootStage());
    this.icing(s, now); this.propIce(s, dt); this.calls(s, now);
    ENG.forEach((i) => s.setL(`EMB120_WIPER_SPEED_${i}`, sw(s, `WIP${i}`)));

    // Smoke / Fire test & APU extinguisher
    s.setL('EMB120_FIRE_TEST', sw(s, 'SMKDET') === 5 || pressed(s, 'FIRETEST', 2.5) ? 1 : 0);   // TEST button in the middle of the glareshield
    if (is(s, 'L:EMB120_SW_FIRETEST_DN') && since(s, 'FIRETEST') > 10 && is(s, 'APU SWITCH')) s.key('APU_OFF_SWITCH');   // held for more than 10 s it shuts the APU down
    s.setL('EMB120_BAGG_TEST', held(s, 'BAGTEST', 2.5) && !cb(s, 'D5') ? 1 : 0);
    const computer = !cb(s, 'D27+D28') && ENG.some((i) => stallSys(s, i)), shaker = computer && !cb(s, 'D29+D30');
    const stall = this.stallTest(s); s.setL('EMB120_STALL_TEST', stall);
    for (const i of ENG) s.setL(`EMB120_STALL_LT_${i}`, (stall && since(s, `STLT${i}`) < 7.5) || !stallSys(s, i) || cb(s, 'D27+D28') ? 1 : 0);   // the TEST buttons are the lights of the systems: they go out when the test ends well; lit with the switch at OFF [EST]
    s.setL('EMB120_SND_SHAKER', shaker && (stall === 2 || is(s, 'STALL WARNING')) ? 1 : 0);
    if (cb(s, 'C14') && is(s, 'APU SWITCH')) s.key('APU_OFF_SWITCH');   // the control unit shuts the APU down without power
    if (sw(s, 'APUSOV') === 2 && !cb(s, 'C11') && is(s, 'APU ON FIRE DETECTED')) s.setL('EMB120_APU_EXTG', 1);
    if (is(s, 'APU ON FIRE DETECTED') && is(s, 'SIM ON GROUND') && is(s, 'APU SWITCH')) s.key('APU_OFF_SWITCH');   // automatic shutdown, on the ground only
    if (apuOn(s)) this.apuPanel = now + 20000;   // master OFF: the two CLOSED lights stay 20 s, then the panel is dark
    s.setL('EMB120_APU_PNL', now < this.apuPanel ? 1 : 0);
    this.apu(s, now);
    this.ahrsAlign(s, now);
    this.flapOverride(s, dt);
    this.oxygen(s, now); this.emergencyLights(s, dt); this.elt(s, dt);

    // Tandem rudder Green disconnect > 120 KIAS & Stall stick pusher (< 153 KIAS, inhibited > 173 KIAS, releases < 0.5 G)
    this.autofeather(s, now); this.propellers(s, now, dt); this.eecs(s, now, dt); this.overspeed(s, now);
    s.setL('EMB120_SND_VMO', is(s, 'OVERSPEED WARNING') || (!is(s, 'SIM ON GROUND') && ias(s) > vmoAt(s) + 2) ? 1 : 0);
    s.setL('EMB120_RUD_GRN_DIS', ias(s) > 120 ? 1 : 0);
    const spd = ias(s), gLoad = s.get('G FORCE', 'Gforce') || 1;
    const pusher = !is(s, 'SIM ON GROUND') && spd < 153 && is(s, 'STALL WARNING') && gLoad >= 0.5 && ENG.every((i) => stallSys(s, i)) && !cb(s, 'D27+D28', 'D31+D32');   // both computers must agree to push [EST]
    s.setL('EMB120_STALL_PUSHER', pusher || stall === 4 ? 1 : 0);

    // Autopilot: drops by itself past 45 deg of bank or 30 of pitch, with the stick shaker or without attitude; DIS flashes for 7 s
    const apOn = is(s, 'AUTOPILOT MASTER');
    const upset = Math.abs(s.get('PLANE BANK DEGREES', 'degrees')) > 45 || Math.abs(s.get('PLANE PITCH DEGREES', 'degrees')) > 30 || is(s, 'STALL WARNING') || !ENG.every((i) => ahrsOk(s, i)) || !fgcOk(s, fgc(s));   // the last two: either AHRS, or the computer in use without power
    if (apOn && upset && now > this.apOffSent) { s.key('AUTOPILOT_OFF'); this.apOffSent = now + 2000; this.apFailUntil = now + 7000; }
    if (is(s, 'AUTOPILOT YAW DAMPER') && now > this.ydOffSent && !ENG.every((i) => ahrsOk(s, i))) { s.key('YAW_DAMPER_OFF'); this.ydOffSent = now + 2000; }   // a lost AHRS lets the yaw damper go too
    s.setL('EMB120_AP_FAIL', now < this.apFailUntil ? 1 : 0);
    this.af.step(s, now, is(s, 'SIM ON GROUND')); this.cat2.step(s, now); radarStep(s);
    if (this.apPrev && !apOn && !this.af.syncing) this.apDiscUntil = now + 7000;
    this.apPrev = apOn;
    s.setL('EMB120_AP_DISC_ALERT', (!apOn && now < this.apDiscUntil) || this.af.syncing ? 1 : 0);   // DIS also shows while SYNC is pressed
    const ydOn = is(s, 'AUTOPILOT YAW DAMPER'); if (this.ydPrev && !ydOn) this.ydDiscUntil = now + 7000; this.ydPrev = ydOn;
    s.setL('EMB120_YD_DISC_ALERT', !ydOn && now < this.ydDiscUntil ? 1 : 0);

    if (now < this.from) { this.last = now; return; }   // the variables just set take a moment to read back; after that every link is sent once
    this.supplies(s, now); this.tot.step(s); this.ignition(s, now); this.steering(s, now); this.rudderTrim(s, now);
    LINKS.forEach((k, n) => {
      const q = this.st[n], want = k.want(s), cur = is(s, k.get);
      if (want !== q.want && (q.want === null || now > q.hold || !k.back)) { if (cur !== want) s.key(...k.toggle); q.hold = now + 1500; q.want = want; } else if (cur !== q.cur && cur !== want && now > q.hold && k.back) { k.back(s, cur); q.want = cur; q.hold = now + 1500; }
      q.cur = cur;
    });
    // Supply ducts: in MAN the knob moves the mixing valve itself, and full hot leads to DUCT OVERHEAT at 118 C; the limiter then shuts the hot air until 107 C. Duct temperatures and times [EST]
    // CAB AT hands the cabin to the attendant's selector, which is not modelled: AUTO with the knob in the middle [EST]
    const knob = (i: number): number => (i === 2 && sw(s, 'TMODE2') === 0 ? 50 : sw(s, `TEMP${i}`)), manual = (i: number): boolean => sw(s, `TMODE${i}`) === i - 1;
    ENG.forEach((i, j) => {
      const on = packOn(s, i), goal = !on || this.ductHot[j] ? 30 : manual(i) ? 5 + knob(i) * 1.3 : 15 + knob(i) * 0.6;
      this.duct[j] += (goal - this.duct[j]) * (1 - Math.exp(-dt / 40)); if (this.duct[j] > 118) this.ductHot[j] = true; else if (this.duct[j] < 107) this.ductHot[j] = false; s.setL(`EMB120_DUCT_HOT_${i}`, this.ductHot[j] ? 1 : 0);
    });
    // cockpit and cabin temperature: 15.5 to 32.2 C on the knobs with air to the packs, otherwise slowly to the outside air [EST]
    this.last = now;
    ENG.forEach((i, j) => { const airOk = packOn(s, i), goal = airOk ? 15.5 + knob(i) * 0.167 : oat; this.temp[j] = Number.isNaN(this.temp[j]) ? goal : this.temp[j] + (goal - this.temp[j]) * (1 - Math.exp(-dt / (airOk ? 90 : 900))); });
  }

  /** Each AHRS takes 70 s to align on the ground, 18 s in the air, from the moment it gets power. L:EMB120_AHRSn_ALIGN = share still to go, 1 to 0. */
  private ahrsAlign(s: Sim, now: number): void {
    this.ahrs.forEach((q, k) => {
      const out = k ? cb(s, 'G20', 'G21') : cb(s, 'G18', 'G19'), on = !busDead(s, 13 + k) && !out, time = is(s, 'SIM ON GROUND') ? 70000 : 18000;
      // Only power that was seen to be off counts: a menu of the sim stops this script for as long as it is open, and that is no power cut.
      if (!on && !q.off) q.off = now;
      if (on && (!q.seen || (q.off && now - q.off > 2000))) q.until = q.until < 0 && ENG.some((i) => is(s, `GENERAL ENG COMBUSTION:${i}`)) ? now : now + time;   // a flight that starts with the engines running has it aligned
      if (on) { q.seen = now; q.off = 0; }
      s.setL(`EMB120_AHRS${k + 1}_ALIGN`, on ? Math.max(0, Math.min(1, (q.until - now) / time)) : out ? 1 : 0);
    });
  }

  /** Boots inflated now: 1 outboard wings, 2 middle wings, 3 inboard wings and stabilizers, 4 outboard stabilizers and fin, 0 none. */
  bootStage(): number { return this.bootTimer > 0 && this.bootTimer < 24 ? Math.floor(this.bootTimer / 6) + 1 : 0; }

  /** Cockpit, cabin; degrees Celsius. */
  temps(): number[] { return this.temp.map((t) => (Number.isNaN(t) ? 22 : t)); }
  /** Main NiCd battery temperature, degrees Celsius [EST]. */
  battTemp(): number { return Number.isNaN(this.bTemp) ? 24 : this.bTemp + this.batTest; }
}

/** Voltammeters, as chosen on the knob between them: GEN 1 | GEN 2, AUX GEN | BATTERY, CENTRAL BUS | APU GEN. [volts, amps] */
export function meters(s: Sim): [number, number][] {
  const genM = (i: number): [number, number] => [s.get(`ELECTRICAL GENALT BUS VOLTAGE:${i}`, 'volts'), s.get(`ELECTRICAL GENALT BUS AMPS:${i}`, 'amperes')];
  const auxOn = auxGen(s, 1) || auxGen(s, 2), auxAmps = (auxGen(s, 1) ? 45 : 0) + (auxGen(s, 2) ? 45 : 0);
  const cBusV = Math.max(s.get('ELECTRICAL MAIN BUS VOLTAGE:1', 'volts'), s.get('L:EMB120_ELEC_V_1', 'volts'));
  const ind = (m: [number, number][]): [number, number][] => m.map((q, i) => (cb(s, `G${3 + i}`) ? [0, 0] : q));
  switch (sw(s, 'VSEL')) {
    case 1: return ind([auxOn ? [28.5, auxAmps] : [0, 0], [s.get('ELECTRICAL BATTERY VOLTAGE:1', 'volts') || (is(s, 'ELECTRICAL MASTER BATTERY:1') ? 24.2 : 0), Math.abs(s.get('ELECTRICAL BATTERY LOAD:1', 'amperes'))]]);   // auxiliary generators: prop gearbox 150 A [EST]
    case 2: return ind([[cBusV, s.get('ELECTRICAL TOTAL LOAD AMPS', 'amperes')], genM(3)]);
    default: return ind([genM(1), genM(2)]);
  }
}
/** The auxiliary generators turn with the propeller gearbox; on line from about 70 % Np (910 rpm). */
const auxGen = (s: Sim, i: number): boolean => sw(s, `AUXG${i}`) > 0 && s.get(`L:EMB120_AUXG${i}_TRIP`, 'bool') <= 0 && s.get(`PROP RPM:${i}`, 'rpm') > 910;

const R = '#ff4a34', Y = '#ffb63c', G = '#63e07a', W = '#f2f1e6';
type Rule = [legend: string, colour: string, lit?: (s: Sim) => boolean];
/** Starter-generator fit to take its bus: on speed (start cycle ends at 50 % NH) and not cranking. The sim calls it active even with the engine stopped. */
const genReady = (s: Sim, i: number): boolean => nh(s, i) >= 50 && !is(s, `GENERAL ENG STARTER ACTIVE:${i}`) && !cb(s, `G${4 + i}`);
const gen = (s: Sim, i: number): boolean => genReady(s, i) && is(s, `GENERAL ENG GENERATOR ACTIVE:${i}`) && s.get(`L:EMB120_GEN${i}_TRIP`, 'bool') <= 0;
/** The solver decides whether a bus is alive (in emergency mode the sim still has the battery on the Central bus), the sim gives its volts. */
const busV = (s: Sim, idx: number): number => { const v = s.get(`ELECTRICAL MAIN BUS VOLTAGE:${idx}`, 'volts'), w = s.get(`L:EMB120_ELEC_V_${idx}`, 'volts'); return w <= 0 && is(s, 'L:EMB120_ELEC_READY') ? 0 : v > 0.5 ? v : w; };
const busDead = (s: Sim, idx: number): boolean => busV(s, idx) <= 18;
const apuOn = (s: Sim): boolean => s.get('L:EMB120_APU_MASTER', 'number') > 0, apuRpm = (s: Sim): number => s.get('APU PCT RPM', 'percent'), apuGen = (s: Sim): boolean => is(s, 'APU GENERATOR SWITCH:1') && apuRpm(s) > 95 && !cb(s, 'C15');
const pump = (id: string, i: 1 | 2): Rule => ['ON', W, (s) => fuelAuto(s, id, i)];
const off = (id: string, t = 'INOP'): Rule => [t, Y, (s) => !sw(s, id)];
const hydSidePsi = (s: Sim, i: number): number => {
  if (s.get('L:EMB120_HYD_READY', 'bool') > 0) return s.get(i === 1 ? 'L:EMB120_HYD_GRN_PSI' : 'L:EMB120_HYD_BLU_PSI', 'number');
  return s.get(`HYDRAULIC PRESSURE:${i}`, 'psi');
};
/** Pressure in a brake line: the outboard pair of wheels is on the green system, the inboard pair on the blue; the valve gives up to 1,200 psi, in proportion to the pedal. */
const linePsi = (s: Sim, side: string, pair: string): number => Math.min(hydSidePsi(s, pair === 'O' ? 1 : 2), 1200 * Math.min(1, Math.max(0, s.get(`BRAKE ${side} POSITION`, 'percent') / 100)));
/** BRAKES TEST: the light tells that its line has 300 psi, only while the button is pressed. The mouse has one hand, so a short click keeps a button in for 10 s: time for the other one and the pedals. */
const brk = (s: Sim, side: string, pair: string): boolean => pressed(s, `BRKT_${pair}`, 10) && linePsi(s, side, pair) >= 300;
/** Anti-skid of a pair of wheels: its switch, its breaker and its bus (OUTBD on DC bus 1, INBD on DC bus 2). */
const antiskid = (s: Sim, pair: string): boolean => sw(s, `ASK_${pair}`) > 0 && !busDead(s, pair === 'O' ? 2 : 3);
const hyd = (i: number): Record<string, Rule> => ({
  LP: ['LOW|PRESS', Y, (s) => is(s, 'L:EMB120_HYD_READY') && s.get('L:EMB120_HYD_RES_PSI', 'number') < 12],   // reservoir air, not the system
  LL: ['LOW|LEVEL', Y, (s) => s.get(`HYDRAULIC RESERVOIR PERCENT:${i}`, 'percent') < 18.6],   // 0.8 of 4.3 litres
  OH: ['FLUID|OVHT', Y, (s) => is(s, `L:EMB120_HYD${i}_OVHT`) || is(s, `L:EMB120_HYD${i}_HOT`)],
  FL: ['FILTER', Y, (s) => s.get(`L:EMB120_HYD${i}_FILT`, 'bool') > 0],
  MP: ['MAIN PUMP|LOW PRESS', Y, (s) => (is(s, 'L:EMB120_HYD_READY') ? is(s, `L:EMB120_HYD${i}_MPL`) : nh(s, i) < 50)],
  EP: ['ELEC|PUMP', W, (s) => hydAuto(s, i)],
});
/** INOP: switch OFF, or that system without pressure below 120 KIAS; above it only when both are lost. */
const rudInop = (s: Sim, i: number): boolean => {
  const low = (k: number): boolean => hydSidePsi(s, k) < 1500;
  return !sw(s, `RUD${i}`) || is(s, `L:EMB120_RUD${i}_INOP`) || (ias(s) < 120 ? low(i) : low(1) && low(2));
};
/** BIT button of the flap computer, lever at 0: 1 = testing (3 s), 2 = END OF BIT: all bars lit, until RST or the lever moves. CONTROL FAULT, FLAP and ADVANCED S.W.S. are on all along. */
export const flapBit = (s: Sim): 0 | 1 | 2 => (s.get('FLAPS HANDLE INDEX', 'number') > 0 ? 0 : held(s, 'FLPBIT', 3) ? 1 : s.get('L:EMB120_SW_FLPBIT_T', 'number') > 0 ? 2 : 0);
/** The boots need 80 % NH to fill; the amber lights mean a boot that did not fill and never follow the cycle. */
const boots = (s: Sim): boolean => ENG.some((i) => nh(s, i) >= 80);
/** MONITOR test, 7 s: INOP alone for 2 s, every light of the deicing panel for 2 s, then all dark until it ends. */
const monLit = (s: Sim): boolean => held(s, 'MON', 4) && !held(s, 'MON', 2);
const mon = (r: Rule): Rule => [r[0], r[1], (s) => (held(s, 'MON', 7) ? monLit(s) : !!r[2]?.(s))];
const boot = (t: string): Rule => [t, Y, (s) => sw(s, 'LETMR') !== 1 && (!boots(s) || (t.endsWith('WING|OUTBD') && failing(s, 'BOOTS', t[0] === 'L' ? 1 : 2)))];
/** Bleed air at pack i: its engine, or the other engine or the APU through the crossbleed valve. */
const bleedOk = (s: Sim, i: number): boolean => {
  const eng = (k: number): boolean => engBleed(s, k) && is(s, `GENERAL ENG COMBUSTION:${k}`), apu = apuBleed(s);
  return eng(i) || (i === 1 && apu) || (sw(s, 'XBLD') > 0 && (eng(3 - i) || apu));
};
/** Pack i runs: knob out of OFF, no failure, bleed air, and RAM AIR INLET shut (it must be, to operate the packs). */
const packOn = (s: Sim, i: number): boolean => sw(s, `PACK${i}`) > 0 && !is(s, `L:EMB120_PACK_FAIL_${i}`) && bleedOk(s, i) && sw(s, 'RAM') === 0;
const air = (i: number): Record<string, Rule> => ({
  DOH: ['DUCT|OVHT', Y, (s) => s.get(`L:EMB120_DUCT_OVHT_${i}`, 'bool') > 0 || is(s, `L:EMB120_DUCT_HOT_${i}`)],
  PACK: ['PACK|FAIL', Y, (s) => (sw(s, `PACK${i}`) > 0 && !bleedOk(s, i)) || s.get(`L:EMB120_PACK_FAIL_${i}`, 'bool') > 0],
  BOH: ['BLEED|OVHT', Y, (s) => s.get(`L:EMB120_BLEED_OVHT_${i}`, 'bool') > 0],
  DLK: ['DUCT|LEAK', R, (s) => s.get(`L:EMB120_DUCT_LEAK_${i}`, 'bool') > 0],
  BCL: ['BLEED|CLOSED', W, (s) => !engBleed(s, i)],
});
const tag = (o: Record<string, Rule>, f: (k: string) => string): Record<string, Rule> => { const q: Record<string, Rule> = {}; for (const k in o) q[f(k)] = o[k]; return q; };

const TABLE: Record<string, Rule> = {
  INV1: ['INOP', Y, (s) => !sw(s, 'INV1') || busDead(s, 3)], INV2: ['INOP', Y, (s) => !sw(s, 'INV2') || busDead(s, 6)],
  ESS115: ['115 VAC|BUS OFF', Y, (s) => busDead(s, 10)], ESS26: ['26 VAC|BUS OFF', Y, (s) => busDead(s, 10)],
  EMG115: ['115 VAC|BUS OFF', Y, (s) => busDead(s, 11)], EMG26: ['26 VAC|BUS OFF', Y, (s) => busDead(s, 11)],
  AUXG1: ['AUX GEN|OFF BUS', Y, (s) => !auxGen(s, 1)], AUXG2: ['AUX GEN|OFF BUS', Y, (s) => !auxGen(s, 2)],
  EMBUS: ['EMERG|BUS OFF', Y, (s) => busDead(s, 6) || busDead(s, 7)], XFER: ['TRANSFER|FAIL', Y, (s) => s.get('L:EMB120_ELEC_XFER_FAIL', 'bool') > 0],
  CBUS: ['CENTRAL|BUS OFF', Y, (s) => busDead(s, 1)],
  BATT: ['BATT|OFF BUS', Y, (s) => !is(s, 'ELECTRICAL MASTER BATTERY:1') || is(s, 'L:EMB120_ELEC_EMERG')],
  BUS1: ['BUS 1|OFF', Y, (s) => busDead(s, 2)], BUS2: ['BUS 2|OFF', Y, (s) => busDead(s, 3)], GEN1: ['GEN 1|OFF BUS', Y, (s) => !gen(s, 1)], GEN2: ['GEN 2|OFF BUS', Y, (s) => !gen(s, 2)],
  DR_ACT: ['FWD|ACTUATOR', R, (s) => s.get('INTERACTIVE POINT OPEN:0', 'percent') > 2 && hydSidePsi(s, 1) < 1000],
  DR_FWD: ['FWD|DOOR', R, (s) => s.get('INTERACTIVE POINT OPEN:0', 'percent') > 2],
  DR_CRG: ['CARGO|DOOR', R, (s) => s.get('INTERACTIVE POINT OPEN:1', 'percent') > 2],
  DR_SVC: ['SERVICE', R, (s) => is(s, 'L:EMB120_FUEL_HATCH') || is(s, 'L:EMB120_ADAPTER_HATCH')],
  APU_START: ['START|CONTACTOR', W, (s) => (is(s, 'APU SWITCH') && apuRpm(s) < 50) || failing(s, 'APU_START')],
  APU_OIL: ['LOW|PRESS', Y, (s) => (apuOn(s) && apuRpm(s) < 50) || s.get('L:EMB120_APU_OIL_FAIL', 'bool') > 0],
  APU_FUEL: ['LOW|PRESS', Y, (s) => (apuOn(s) && (sw(s, 'APUSOV') > 0 || (s.get('L:EMB120_FUEL_READY', 'bool') > 0 && fuelLinePsi(s, 2) < 9))) || s.get('L:EMB120_APU_FUEL_FAIL', 'bool') > 0],
  APU_FSOV: ['CLOSED', W, (s) => is(s, 'L:EMB120_APU_PNL') && (!apuOn(s) || sw(s, 'APUSOV') > 0) || is(s, 'L:EMB120_FIRE_TEST')],
  APU_GEN: ['GEN|OFF BUS', Y, (s) => apuOn(s) && !apuGen(s)], APU_BLD: ['CLOSED', W, (s) => is(s, 'L:EMB120_APU_PNL') && (!apuOn(s) || !apuBleed(s))],
  APU_DUCT: ['DUCT|LEAK', R, (s) => s.get('L:EMB120_APU_DUCT_LEAK', 'bool') > 0],
  APU_FIRE: ['FIRE', R, (s) => (is(s, 'APU ON FIRE DETECTED') && !is(s, 'L:EMB120_APU_EXTG')) || is(s, 'L:EMB120_FIRE_TEST')],
  APU_DET: ['INOP', Y, (s) => s.get('L:EMB120_APU_DET_FAIL', 'bool') > 0 || is(s, 'L:EMB120_FIRE_TEST')], APU_BTL: ['INOP', Y, (s) => sw(s, 'APUSOV') === 2 || is(s, 'L:EMB120_FIRE_TEST')],   // the test lights all four
  APU_ABLE: ['ABLE', G, (s) => (apuOn(s) && apuRpm(s) > 95 && !is(s, 'APU ON FIRE DETECTED')) || is(s, 'L:EMB120_FIRE_TEST')],
  FILT1: ['FILTER', Y, (s) => s.get('L:EMB120_FUEL_FILT_1', 'bool') > 0], FILT2: ['FILTER', Y, (s) => s.get('L:EMB120_FUEL_FILT_2', 'bool') > 0],
  FTMP1: ['LOW|TEMP', Y, (s) => s.get('AMBIENT TEMPERATURE', 'celsius') < -35 && nh(s, 1) < 50 || failing(s, 'FUEL_COLD', 1)],
  FTMP2: ['LOW|TEMP', Y, (s) => s.get('AMBIENT TEMPERATURE', 'celsius') < -35 && nh(s, 2) < 50 || failing(s, 'FUEL_COLD', 2)],
  FPRS1: ['LOW|PRESS', Y, (s) => fuelLinePsi(s, 1) < 9 && !PUMPS[0].some((p) => fuelAuto(s, p, 1))],
  FPRS2: ['LOW|PRESS', Y, (s) => fuelLinePsi(s, 2) < 9 && !PUMPS[1].some((p) => fuelAuto(s, p, 2))],
  XFEED: ['CROSSFEED|OPEN', W, (s) => sw(s, 'XFEED') > 0], PMP_LF: pump('PMP_LF', 1), PMP_LR: pump('PMP_LR', 1), PMP_RR: pump('PMP_RR', 2), PMP_RF: pump('PMP_RF', 2),
  AFTHR: ['ARMED', G, (s) => is(s, 'L:EMB120_AFTHR_ARMED')],
  EEC1: ['MANUAL', W, (s) => !sw(s, 'EEC1') || is(s, 'L:EMB120_EEC_FAULT_1') || is(s, 'L:EMB120_EEC_OFF_1')],
  EEC2: ['MANUAL', W, (s) => !sw(s, 'EEC2') || is(s, 'L:EMB120_EEC_FAULT_2') || is(s, 'L:EMB120_EEC_OFF_2')],
  IGN1: ['IGNITION', W, (s) => ign(s, 1)], IGN2: ['IGNITION', W, (s) => ign(s, 2)],
  RUD_G: ['INOP', Y, (s) => rudInop(s, 1)],
  RUD_B: ['INOP', Y, (s) => rudInop(s, 2)],
  RUD_OB: ['OVERBOOST', Y, (s) => s.get('L:EMB120_RUD_OVB', 'bool') > 0],
  FLP_ASY: ['ASYMMETRY', Y, (s) => Math.abs(s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees') - s.get('TRAILING EDGE FLAPS RIGHT ANGLE', 'degrees')) > 7],
  FLP_CTL: ['CONTROL|FAULT', Y, (s) => s.get('L:EMB120_FLP_CTL_FAULT', 'bool') > 0 || s.get('L:EMB120_FLP_OVR_ON', 'bool') > 0 || flapBit(s) > 0],
  FLP_DIS: ['DISAGREE-|MENT', Y, (s) => s.get('L:EMB120_FLP_DISAGREE', 'bool') > 0],
  BRK_LO: ['OUTBOARD', G, (s) => brk(s, 'LEFT', 'O')], BRK_LI: ['INBOARD', G, (s) => brk(s, 'LEFT', 'I')], BRK_RI: ['INBOARD', G, (s) => brk(s, 'RIGHT', 'I')], BRK_RO: ['OUTBOARD', G, (s) => brk(s, 'RIGHT', 'O')],
  PARK_LP: ['LOW|PRESS', Y, (s) => is(s, 'L:EMB120_HYD_READY') && s.get('L:EMB120_BRK_ACC_PSI', 'number') < 1500],
  ASK_O: ['INOP', Y, (s) => !antiskid(s, 'O') && gearLever(s)], ASK_I: ['INOP', Y, (s) => !antiskid(s, 'I') && gearLever(s)],
  ICE_INOP: ['INOP', Y, (s) => held(s, 'ICETEST', 3) || is(s, 'L:EMB120_ICE_DET_FAIL')],
  ...tag(hyd(1), (k) => `HY1_${k}`), ...tag(hyd(2), (k) => `HY2_${k}`),
  LE0: boot('L STAB|OUTBD'), LE1: boot('L STAB|INBD'), LE2: boot('R STAB|INBD'), LE3: boot('R STAB|OUTBD'),   // legends and places
  LE4: ['NORMAL', G, (s) => (sw(s, 'LETMR') !== 1 && boots(s))], LE5: boot('VERTICAL|FIN'),
  LE6: boot('L WING|OUTBD'), LE7: boot('L WING|MIDDLE'), LE8: boot('L WING|INBD'), LE9: boot('R WING|INBD'), LE10: boot('R WING|MIDDLE'), LE11: boot('R WING|OUTBD'),
  PRP_L: ['LEFT|INOP', Y, (s) => is(s, 'L:EMB120_PROP1_DEICE_FAIL') || is(s, 'L:EMB120_PROP_ICE_OIL_1')],
  PRP_R: ['RIGHT|INOP', Y, (s) => is(s, 'L:EMB120_PROP2_DEICE_FAIL') || is(s, 'L:EMB120_PROP_ICE_OIL_2')],
  PRP_N: ['NORMAL', G, (s) => (sw(s, 'PRTMR') !== 1 && ENG.some((i) => is(s, `GENERAL ENG COMBUSTION:${i}`)))],
  INL_N1: ['NORMAL', G, (s) => (sw(s, 'INL1') > 0 && nh(s, 1) >= 80)], INL_N2: ['NORMAL', G, (s) => (sw(s, 'INL2') > 0 && nh(s, 2) >= 80)],
  INL_F1: ['INOP', Y, (s) => (sw(s, 'INL1') > 0 && nh(s, 1) < 80 && is(s, 'GENERAL ENG COMBUSTION:1')) || failing(s, 'INLET', 1)],
  INL_F2: ['INOP', Y, (s) => (sw(s, 'INL2') > 0 && nh(s, 2) < 80 && is(s, 'GENERAL ENG COMBUSTION:2')) || failing(s, 'INLET', 2)],
  MON: ['INOP', Y, (s) => held(s, 'MON', 4) || (!held(s, 'MON', 7) && failing(s, 'MONITOR'))],
  TAT: off('TAT'), PIT1: off('PIT1'), PIT2: off('PIT2'), PITX: off('PITX'), SLIP: off('SLIP'), AOA1: off('AOA1'), AOA2: off('AOA2'),
  WS_ON1: ['ON', G, (s) => sw(s, 'WSH1') > 0], WS_ON2: ['ON', G, (s) => sw(s, 'WSH2') > 0],
  WS_F1: ['INOP', Y, (s) => held(s, 'WSTL', 3) || s.get('L:EMB120_WSH_FAIL_1', 'bool') > 0],
  WS_F2: ['INOP', Y, (s) => held(s, 'WSTR', 3) || s.get('L:EMB120_WSH_FAIL_2', 'bool') > 0],
  ...tag(air(1), (k) => `${k}1`), ...tag(air(2), (k) => `${k}2`), XBLD: ['OPEN', W, (s) => sw(s, 'XBLD') > 0],
};
for (const id in DARK) { const [t, c, lit] = TABLE[id], out = DARK[id]; TABLE[id] = [t, c, lit && ((s) => !cb(s, ...out) && lit(s))]; }   // indication breaker out: dark
for (const id in TABLE) if (/^(LE\d+|PRP_[LRN]|INL_[NF]\d|TAT|PIT.|SLIP|AOA\d|WS_(ON|F)\d)$/.test(id)) TABLE[id] = mon(TABLE[id]);
export const RULES = TABLE as Record<Light, Rule>;   // complete: checked by tools/test-overhead.mjs
function ign(s: Sim, i: number): boolean { const p = s.get(`TURB ENG IGNITION SWITCH EX1:${i}`, 'enum'); return !cb(s, `D${11 + i}`) && (failing(s, 'IGNITION', i) || p === 2 || (p === 1 && is(s, `GENERAL ENG STARTER:${i}`) && nh(s, i) < 50)); }
/** 1 = bright; DIM on the ALARM LT switch: 0.45 at night, 0.75 by day, when less cannot be read. PANEL LT dims the print only, not the warnings. */
export const brightness = (s: Sim): number => {
  return sw(s, 'ALARM') > 0 ? 1 : s.get('E:TIME OF DAY', 'enum') === 1 ? 0.75 : 0.45;
};
