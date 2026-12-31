import type { Sim } from './sim';

/**
 * Failures set from the tablet. One variable each, L:EMB120_FAIL_<id>, with a bit per side (1 left / green / first, 2 right / blue / second, 4 third); OverheadSys runs FailSys and
 * clears them all at load. Most act on what the units read: `withFailures` stands between them and the sim, so gauge, light, voice and logic agree. The rest are the few places that ask
 * `failing` (overhead-sys.ts, autoflight.ts, nav.ts, aux-page.ts) and the keys sent here. Rates, times and what ends a failure are ours [EST].
 */
const L = (id: string): string => `L:EMB120_${id}`;
export const failVar = (id: string): string => `EMB120_FAIL_${id}`;
export const failing = (s: Sim, id: string, bit = 1): boolean => (Math.round(s.get('L:' + failVar(id), 'number')) & bit) !== 0;

type Value = (raw: Sim, v: number) => number;
const OVER = new Map<string, [id: string, bit: number, value: Value][]>();
const over = (name: string, id: string, bit: number, value: number | Value): void => { OVER.set(name, [...(OVER.get(name) ?? []), [id, bit, typeof value === 'number' ? () => value : value]]); };
const lever = (s: Sim, i: number): number => s.get(`GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent'), cond = (s: Sim, i: number): number => s.get(`GENERAL ENG PROPELLER LEVER POSITION:${i}`, 'percent');
const wave = (s: Sim, secs: number): number => Math.sin((s.now() / 1000 / secs) * 2 * Math.PI);

for (const i of [1, 2]) {
  // a light, with its voice where it has one
  for (const [id, v] of [['BLEED_OVHT', 'BLEED_OVHT'], ['PACK', 'PACK_FAIL'], ['DUCT_LEAK', 'DUCT_LEAK'], ['DUCT_OVHT', 'DUCT_OVHT'], ['FILTER', 'FUEL_FILT'], ['WS_OVHT', 'WSH_OVHT'], ['WS_HEAT', 'WSH_FAIL'], ['EEC', 'EEC_FAULT'], ['AHRS', 'AHRS_FAIL']]) over(L(`${v}_${i}`), id, i, 1);
  over(L(`HYD${i}_FILT`), 'HYD_FILT', i, 1); over(L(`HYD${i}_OVHT`), 'HYD_OVHT', i, 1); over(L(`PROP${i}_DEICE_FAIL`), 'PROP_ICE', i, 1); over(L(`RUD${i}_INOP`), 'RUDDER', i, 1);
  // a switch as its system sees it with the box behind it dead
  over(L(`SW_BLD${i}`), 'BLEED', i, 0); over(L(`SW_INV${i}`), 'INVERTER', i, 0); over(L(`SW_AOA${i}`), 'AOA', i, 0); over(L(`SW_PIT${i}`), 'PITOT', i, 0); over(L(`SW_INL${i}`), 'INLET', i, 0); over(L(`SW_STLS${i}`), 'STALL_SYS', i, 1); over(L(i === 1 ? 'SW_ASK_O' : 'SW_ASK_I'), 'ANTISKID', i, 0);
  over(L(`GEN${i}_TRIP`), 'GEN', i, 1); over(L(`GEN${i}_TRIP`), 'ALL_GENS', 1, 1); over(L(`GEN${i}_TRIP`), i === 1 ? 'SHORT_DC1' : 'SHORT_DC2', 1, 1); over(L(`AUXG${i}_TRIP`), 'AUX_GEN', i, 1); over(L(`AUXG${i}_TRIP`), 'ALL_GENS', 1, 1);
  // the engine as its gauges show it
  over(`ENG ON FIRE:${i}`, 'FIRE', i, 1); over(`ENG ON FIRE:${i}`, 'FIRE_GND', i, 1);
  over(`GENERAL ENG OIL PRESSURE:${i}`, 'OIL_LOW', i, (_s, v) => Math.min(v, 28)); over(`GENERAL ENG OIL TEMPERATURE:${i}`, 'OIL_HOT', i, (s) => (lever(s, i) < 5 ? 112 : 134));
  over(`PROP RPM:${i}`, 'OVERSPEED', i, (s, v) => (cond(s, i) < 3 ? v : v * (1.02 + 0.13 * Math.max(0, Math.min(1, lever(s, i) / 60))))); over(L(`BETA_${i}`), 'BETA', i, (s, v) => (cond(s, i) > 3 ? 1 : v)); over(`PROP RPM:${i}`, 'BETA', i, (s, v) => (cond(s, i) > 3 ? v * (1.04 + 0.03 * wave(s, 3)) : v));
  over(`TURB ENG N1:${i}`, 'FUEL_CTL', i, (s, v) => (v > 55 ? v + 1.8 * wave(s, 4) : v)); over(`TURB ENG ITT:${i}`, 'FUEL_CTL', i, (s, v) => (v > 300 ? v + 30 * wave(s, 4) : v)); over(`TURB ENG MAX TORQUE PERCENT:${i}`, 'FUEL_CTL', i, (s, v) => (v > 5 ? Math.max(1, v + 7 * wave(s, 4)) : v));
  over(`FUELSYSTEM LINE FUEL PRESSURE:${i === 1 ? 14 : 16}`, 'FUEL_LOW', i, 0); over(L(`FUEL_PSI_${i}`), 'FUEL_LOW', i, (_s, v) => (v > 15 ? v : 4));
  // hydraulic fluid: at 10 % nothing pumps, LOW LEVEL comes on at 18.6 %
  const res = `HYDRAULIC RESERVOIR PERCENT:${i}`; over(res, i === 1 ? 'GREEN' : 'BLUE', 1, 5); over(res, 'HYD_BOTH', 1, 5); over(res, 'HYD_LEVEL', i, 14);
}
over(L('SW_PITX'), 'PITOT', 4, 0); over(L('SW_SLIP'), 'SLIP', 1, 0); over(L('SW_TAT'), 'TAT', 1, 0);
over('APU ON FIRE DETECTED', 'APU_FIRE', 1, 1); over(L('APU_DUCT_LEAK'), 'APU_LEAK', 1, 1); over(L('APU_OVHT'), 'APU_OIL_HOT', 1, 1); over(L('APU_EGT'), 'APU_EGT', 1, 745); over(L('APU_OIL_FAIL'), 'APU_OIL', 1, 1); over(L('APU_FUEL_FAIL'), 'APU_FUEL', 1, 1); over('APU GENERATOR SWITCH:1', 'APU_GEN', 1, 0);
over(L('EBAY_OVHT'), 'EBAY', 1, 1); over(L('EFIS_OVHT'), 'EFIS_HOT', 1, 1); over(L('ATT_FAIL'), 'ATTITUDE', 1, 1); over(L('XDATA_FAIL'), 'XDATA', 1, 1); over(L('ADC_FAIL'), 'ADC', 1, 1);
for (const id of ['CABIN', 'AIR', 'ELEC', 'BAG', 'TOILET']) for (const b of [1, 2]) over(L('SMOKE_DET'), 'SMOKE_' + id, b, 1);
for (const b of [1, 2]) over(L('TRIM_FAIL'), 'TRIM_RUN', b, 1);
over(L('FLP_CTL_FAULT'), 'FLAP_CTL', 1, 1); over(L('FLP_DISAGREE'), 'FLAP_DIS', 1, 1); over('TRAILING EDGE FLAPS RIGHT ANGLE', 'FLAP_ASYM', 1, (_s, v) => (v > 9 ? v - 9 : v + 9));
over(L('RUD_OVB'), 'OVERBOOST', 1, 1); over(L('RUD_SPD_SW'), 'RUD_SPEED', 1, 1); over(L('STEER_FAIL'), 'STEER', 1, 1); over(L('HYD_RES_PSI'), 'HYD_AIR', 1, 8); over('GEAR LEFT POSITION', 'GEAR_IND', 1, 60);
over('INTERACTIVE POINT OPEN:0', 'DOOR', 1, 5); over('INTERACTIVE POINT OPEN:1', 'DOOR', 2, 5); over(L('FUEL_HATCH'), 'DOOR', 4, 1);

/** The sim as the aircraft's units see it, with the failures of the moment. `raw` is the one behind it. */
export const withFailures = (raw: Sim): Sim => ({
  ...raw, raw,
  get: (name, unit) => { const v = raw.get(name, unit), o = OVER.get(name); if (o) for (const [id, bit, f] of o) if (failing(raw, id, bit)) return f(raw, v); return v; },
});

const on = (s: Sim, n: string): boolean => s.get(n, 'bool') > 0, sw = (s: Sim, id: string): number => s.get(L('SW_' + id), 'number'), cbOut = (s: Sim, id: string): boolean => on(s, L('CB_' + id));
const pushed = (s: Sim, id: string): boolean => { const t = sw(s, id + '_T'); return t > 0 && s.get('E:SIMULATION TIME', 'second') - t < 1; };
const both = (s: Sim, a: string, b: string, v: number): boolean => sw(s, a) === v && sw(s, b) === v, apuStopped = (s: Sim): boolean => s.get('APU PCT RPM', 'percent') < 50;
const AGENTS = ['A', 'B'], bottles = (s: Sim, i: number): number => AGENTS.filter((k) => s.get(L('AGENT_' + k), 'number') === i).length;
/** What the bottle does: only with its handle pulled. False = not pulled, or already empty. */
export function discharge(s: Sim, k: string, i: number): boolean {
  if (s.get(L('AGENT_' + k), 'number') > 0 || (k !== 'BAG' && !on(s, L('FIRE_HANDLE_' + i)))) return false;
  s.setL('EMB120_AGENT_' + k, i); return true;
}

/** Breakers that may trip by themselves in CB_TRIP: each is missed at once, and none is needed to keep flying. */
export const TRIPS = ['A33', 'H21', 'F16', 'B34', 'A9', 'B12', 'C21', 'B10'];

/** What ends a failure, held for so many seconds. With L:EMB120_FAIL_STAY the crew's action does not mend it and only CLEAR ends it; `hard` = the same, except that this is then needed. */
interface Cure { secs: number; when: (s: Sim, i: number, m: Mem) => boolean; hard?: (s: Sim, i: number) => boolean }
interface Mem { t: number; ok: number; v: number; up: boolean; at: number; n: number }
const CURE: Record<string, Cure> = {
  BLEED_OVHT: { secs: 60, when: (s, i) => sw(s, `BLD${i}`) === 0 }, PACK: { secs: 3, when: (s, i) => sw(s, `PACK${i}`) === 0 }, DUCT_LEAK: { secs: 60, when: (s, i) => sw(s, `BLD${i}`) === 0 && sw(s, 'XBLD') === 0 },
  DUCT_OVHT: { secs: 20, when: (s, i) => sw(s, `PACK${i}`) === 0 || sw(s, `TEMP${i}`) <= 10 },
  APU_FIRE: { secs: 4, when: (s) => sw(s, 'APUSOV') === 2 && !cbOut(s, 'C11'), hard: (s) => sw(s, 'APUSOV') === 2 && !cbOut(s, 'C11') }, APU_LEAK: { secs: 15, when: (s) => !on(s, 'BLEED AIR APU') || apuStopped(s) },
  APU_OIL_HOT: { secs: 3, when: apuStopped }, APU_EGT: { secs: 3, when: apuStopped }, APU_OIL: { secs: 3, when: apuStopped }, APU_FUEL: { secs: 3, when: apuStopped }, APU_START: { secs: 2, when: (s) => apuStopped(s) || cbOut(s, 'C15') }, APU_GEN: { secs: 1, when: (s) => !on(s, 'APU GENERATOR SWITCH:1') },
  AUX_GEN: { secs: 0, when: (s, i) => pushed(s, `AUXG${i}`) }, GEN: { secs: 0, when: (s, i) => pushed(s, `GEN${i}`) }, INVERTER: { secs: 1, when: (s, i) => sw(s, `INV${i}`) === 0 },
  EEC: { secs: 3, when: (s, i) => sw(s, `EEC${i}`) === 0 }, FUEL_CTL: { secs: 3, when: (s, i) => sw(s, `EEC${i}`) === 0 }, IGNITION: { secs: 3, when: (s, i) => !on(s, `GENERAL ENG COMBUSTION:${i}`) },
  FEATHER: { secs: 5, when: (s, i) => sw(s, 'AFTHR') === 0 && cond(s, i) < 3 }, FLAMEOUT: { secs: 5, when: (s, i, m) => s.now() - m.t > 8000 && on(s, `GENERAL ENG COMBUSTION:${i}`) }, ALL_ENG: { secs: 5, when: (s, _i, m) => s.now() - m.t > 8000 && [1, 2].some((k) => on(s, `GENERAL ENG COMBUSTION:${k}`)) },
  FIRE: { secs: 6, when: (s, i) => bottles(s, i) > 0, hard: (s, i) => bottles(s, i) > 1 }, FIRE_GND: { secs: 6, when: (s, i) => bottles(s, i) > 0, hard: (s, i) => bottles(s, i) > 1 },
  SMOKE_CABIN: { secs: 20, when: (s) => both(s, 'RECIRC1', 'RECIRC2', 0) && sw(s, 'GASP') === 0 }, SMOKE_AIR: { secs: 20, when: (s, i) => sw(s, `BLD${i}`) === 0 || sw(s, `PACK${i}`) === 0 }, SMOKE_ELEC: { secs: 60, when: (s) => sw(s, 'EMERG') > 0 && ![1, 2].some((i) => on(s, `GENERAL ENG MASTER ALTERNATOR:${i}`)) },
  SMOKE_BAG: { secs: 10, when: (s) => s.get(L('AGENT_BAG'), 'number') > 0 }, SMOKE_TOILET: { secs: 30, when: (s) => both(s, 'RECIRC1', 'RECIRC2', 0) },
  FLAP_ASYM: { secs: 3, when: (s) => on(s, L('FLP_OVR_ON')) }, FLAP_CTL: { secs: 0, when: (s) => on(s, L('FLP_OVR_RST')) }, FLAP_DIS: { secs: 1, when: (s, _i, m) => s.get('FLAPS HANDLE INDEX', 'number') !== m.v }, OVERBOOST: { secs: 2, when: (s) => sw(s, 'RUD1') === 0 }, YAW: { secs: 3, when: (s) => both(s, 'RUD1', 'RUD2', 0) },
  GEAR_IND: { secs: 1, when: (s, _i, m) => m.n >= 2 }, GEAR_CTL: { secs: 1, when: (s, _i, m) => m.up && ['LEFT', 'CENTER', 'RIGHT'].every((g) => s.get(`GEAR ${g} POSITION`, 'percent') > 99) },
  WS_OVHT: { secs: 5, when: (s, i) => sw(s, `WSH${i}`) === 0 }, INLET: { secs: 5, when: (s, i) => sw(s, `INL${i}`) === 0 }, LOW_SPEED: { secs: 3, when: (s) => s.get('AIRSPEED INDICATED', 'knots') > 165 }, BOOTS: { secs: 5, when: (s) => sw(s, 'LETMR') === 1 },
  AHRS: { secs: 3, when: (s, i) => (i === 1 ? cbOut(s, 'G18') && cbOut(s, 'G19') : cbOut(s, 'G20') && cbOut(s, 'G21')) }, AP_SERVO: { secs: 3, when: (s) => !on(s, 'AUTOPILOT MASTER') }, AP_TRIM: { secs: 3, when: (s) => !on(s, 'AUTOPILOT MASTER') },
};

/** Sets off what lasts a moment: the engine stops, and can be lit again. */
const stop = (s: Sim, i: number): void => { if (on(s, `GENERAL ENG COMBUSTION:${i}`)) s.setA?.(`GENERAL ENG COMBUSTION:${i}`, 'bool', 0); };
const trim = (s: Sim): number => s.get('RUDDER TRIM PCT', 'percent'), computer = (s: Sim): number => (s.get(L('AP_XFR'), 'number') > 0 && !cbOut(s, 'D18') ? 2 : 1);
const pop = (s: Sim, id: string, out: number): void => s.setL('EMB120_CB_' + id, out);
interface Act { start?: (s: Sim, i: number, m: Mem) => void; run?: (s: Sim, i: number, m: Mem, dt: number) => boolean | void; end?: (s: Sim, i: number, m: Mem) => void }   // run gives true when it is over
const agents = (s: Sim): void => { for (const k of AGENTS) s.setL('EMB120_AGENT_' + k, 0); };
const ACT: Record<string, Act> = {
  // the sim's own failure of an engine; if it goes on running all the same, its combustion is stopped
  ENGINE: {
    start: (s, i, m) => { m.up = !on(s, `ENG FAILED:${i}`); if (m.up) s.key(`TOGGLE_ENGINE${i}_FAILURE`); },
    run: (s, i, m) => { if (s.now() - m.t > 3000 && s.now() - m.at > 1000) { m.at = s.now(); stop(s, i); } },
    end: (s, i, m) => { if (m.up && on(s, `ENG FAILED:${i}`)) s.key(`TOGGLE_ENGINE${i}_FAILURE`); },
  },
  FLAMEOUT: { run: (s, i, m) => { if (s.now() - m.t < 4000) stop(s, i); } }, ALL_ENG: { run: (s, _i, m) => { if (s.now() - m.t < 4000) { stop(s, 1); stop(s, 2); } } },
  FIRE: { start: agents }, FIRE_GND: { start: agents }, APU_FIRE: { start: (s) => s.setL('EMB120_APU_EXTG', 0) }, SMOKE_BAG: { start: (s) => s.setL('EMB120_AGENT_BAG', 0) },
  OXYGEN: { run: (s, _i, _m, dt) => { const p = s.get(L('OXY_PSI'), 'number'); if (p > 150) s.setL('EMB120_OXY_PSI', Math.max(150, p - 15 * dt)); }, end: (s) => s.setL('EMB120_OXY_PSI', 1800) },
  CB_TRIP: {
    start: (s, _i, m) => { m.n = Math.floor(s.now() / 7) % TRIPS.length; pop(s, TRIPS[m.n], 1); s.setL('EMB120_FAIL_CB', m.n + 1); m.at = s.now(); },
    run: (s, _i, m) => { if (s.now() - m.at < 1000 || cbOut(s, TRIPS[m.n])) return false; if (!on(s, L('FAIL_STAY'))) return true; if (!m.ok) m.ok = s.now(); else if (s.now() - m.ok > 3000) { m.ok = 0; m.at = s.now(); pop(s, TRIPS[m.n], 1); } return false; },
    end: (s, _i, m) => pop(s, TRIPS[m.n], 0),
  },
  // elevator trim running away: from the autopilot computer in use, until the other one takes over or its breakers are out
  TRIM_RUN: { start: (s, _i, m) => { m.n = computer(s); }, run: (s, i, m) => { if (computer(s) !== m.n || (m.n === 1 ? ['D19', 'D20', 'D21'] : ['D22', 'D23', 'D24']).some((b) => cbOut(s, b))) return true; s.key(i === 1 ? 'ELEV_TRIM_UP' : 'ELEV_TRIM_DN'); return false; } },
  TRIM_JAM: { start: (s, _i, m) => { m.v = s.get('ELEVATOR TRIM POSITION', 'degrees'); }, run: (s, _i, m) => { if (Math.abs(s.get('ELEVATOR TRIM POSITION', 'degrees') - m.v) > 0.05) s.setA?.('ELEVATOR TRIM POSITION', 'degrees', m.v); } },
  YAW: {
    start: (s, _i, m) => { m.v = trim(s); }, run: (s, i, _m, dt) => { if (both(s, 'RUD1', 'RUD2', 0)) return; const to = i === 1 ? -45 : 45, t = trim(s); if (Math.abs(to - t) > 0.5) s.setA?.('RUDDER TRIM PCT', 'percent', t + Math.max(-4 * dt, Math.min(4 * dt, to - t))); },
    end: (s, _i, m) => { if (both(s, 'RUD1', 'RUD2', 0)) s.setL('EMB120_RUDTRIM_KEPT', m.v); else s.setA?.('RUDDER TRIM PCT', 'percent', m.v); },
  },
  FLAP_DIS: { start: (s, _i, m) => { m.v = s.get('FLAPS HANDLE INDEX', 'number'); } },
  GEAR_IND: { start: (s, _i, m) => { m.v = s.get('GEAR HANDLE POSITION', 'bool'); }, run: (s, _i, m) => { const h = s.get('GEAR HANDLE POSITION', 'bool'); if (h !== m.v) { m.v = h; m.n++; } } },
  // the control of the gear dies as with its breaker out; the override and the free fall still work
  GEAR_CTL: { start: (s) => pop(s, 'B25', 1), run: (s, _i, m) => { if (s.get('GEAR LEFT POSITION', 'percent') < 1) m.up = true; }, end: (s) => pop(s, 'B25', 0) },
};

/** Every failure and its bits. */
export const FAILURES: Record<string, number> = {
  DEPRESS: 1, AUTO_PRESS: 1, CABIN_ALT: 1, BLEED_OVHT: 3, BLEED: 3, PACK: 3, DUCT_LEAK: 3, DUCT_OVHT: 3, EBAY: 1, OXYGEN: 1,
  APU_FIRE: 1, APU_LEAK: 1, APU_OIL_HOT: 1, APU_EGT: 1, APU_START: 1, APU_GEN: 1, APU_OIL: 1, APU_FUEL: 1,
  BATT_HOT: 1, ALL_GENS: 1, GEN: 3, AUX_GEN: 3, CB_TRIP: 1, EMERG_BUS: 1, INVERTER: 3, SHORT_C: 1, SHORT_DC1: 1, SHORT_DC2: 1,
  ENGINE: 3, FLAMEOUT: 3, ALL_ENG: 1, FIRE: 3, FIRE_GND: 3, OVERSPEED: 3, BETA: 3, FEATHER: 3, EEC: 3, FUEL_CTL: 3, FILTER: 3, FUEL_LOW: 3, FUEL_COLD: 3, OIL_HOT: 3, OIL_LOW: 3, IGNITION: 3,
  SMOKE_CABIN: 1, SMOKE_AIR: 3, SMOKE_ELEC: 1, SMOKE_BAG: 1, SMOKE_TOILET: 1,
  TRIM_RUN: 3, TRIM_JAM: 1, FLAP_ASYM: 1, FLAP_CTL: 1, FLAP_DIS: 1, SWS: 1, RUDDER: 3, OVERBOOST: 1, RUD_SPEED: 1, STALL_SYS: 3, YAW: 3,
  GREEN: 1, BLUE: 1, HYD_BOTH: 1, HYD_PUMP: 3, HYD_LEVEL: 3, HYD_AIR: 1, HYD_FILT: 3, HYD_OVHT: 3, GEAR_CTL: 1, GEAR_IND: 1, ANTISKID: 3, STEER: 1,
  WS_OVHT: 3, WS_HEAT: 3, AOA: 3, INLET: 3, LOW_SPEED: 1, BOOTS: 3, MONITOR: 1, PITOT: 7, PROP_ICE: 3, SLIP: 1, TAT: 1,
  AHRS: 3, ATTITUDE: 1, AP_COMP: 3, AP_SERVO: 7, AP_TRIM: 1, DISPLAY: 3, TUBE: 3, XDATA: 1, ADC: 1, EFIS_HOT: 1, DOOR: 7,
};
export const FAIL_IDS = Object.keys(FAILURES);
export const clearFailures = (s: Sim): void => { for (const id of FAIL_IDS) if (s.get('L:' + failVar(id), 'number')) s.setL(failVar(id), 0); };

/** Runs in the cockpit, before the systems, five times a second. */
export class FailSys {
  private readonly mem = new Map<string, Mem>(); private quiet = 0;
  /** At load: the variables outlive a flight. */
  init(s: Sim): void { this.quiet = s.now() + 1000; this.mem.clear(); for (const id of FAIL_IDS) s.setL(failVar(id), 0); for (const k of ['A', 'B', 'BAG']) s.setL('EMB120_AGENT_' + k, 0); }
  step(sim: Sim, dt: number): void {
    const s = sim.raw ?? sim, now = s.now(), stay = on(s, L('FAIL_STAY')); if (now < this.quiet) return;   // what was just written takes a moment to read back
    for (const id of FAIL_IDS) {
      const v = Math.round(s.get('L:' + failVar(id), 'number')); let left = v;
      for (const bit of [1, 2, 4]) {
        const key = id + bit; let m = this.mem.get(key);
        if (!(v & bit)) { if (m) { this.mem.delete(key); ACT[id]?.end?.(s, bit, m); } continue; }
        if (!m) { this.mem.set(key, (m = { t: now, ok: 0, v: 0, up: false, at: 0, n: 0 })); ACT[id]?.start?.(s, bit, m); }
        let over = ACT[id]?.run?.(s, bit, m, dt) === true;
        const c = CURE[id], cured = c && (stay ? c.hard?.(s, bit) ?? false : c.when(s, bit, m));
        if (c) { if (!cured) m.ok = 0; else { if (!m.ok) m.ok = now; if (now - m.ok >= c.secs * 1000) over = true; } }
        if (over) left &= ~bit;
      }
      if (left !== v) s.setL(failVar(id), left);
    }
  }
}
