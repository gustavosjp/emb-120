import { gearLever } from '../breakers';
import { Sim } from '../sim';

/**
 * Items of the normal checklists that the aircraft can answer by itself: true = as asked, false = not yet. The rest gives null and is ticked by hand.
 * Items about a check done by eye or a test are left to the pilot even where a switch could be read.
 */
const on = (s: Sim, n: string): boolean => s.get(n, 'bool') > 0, sw = (s: Sim, id: string): number => s.get(`L:EMB120_SW_${id}`, 'number');
const all = (s: Sim, ids: string[], ok: (v: number) => boolean): boolean => ids.every((i) => ok(sw(s, i)));
const PUMPS = ['PMP_LF', 'PMP_LR', 'PMP_RF', 'PMP_RR'], flap = (s: Sim): number => s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees');
const lights = (s: Sim, any: boolean): boolean => { const l = ['LIGHT LANDING:1', 'LIGHT LANDING:2'].map((n) => on(s, n)); return any ? l.every(Boolean) : !l.some(Boolean); };

const BY: Record<string, (s: Sim) => boolean> = {
  'PARK BRAKE|SET': (s) => on(s, 'BRAKE PARKING POSITION'),
  'EMERG LIGHTS|ARMED': (s) => sw(s, 'EMLT') === 1, 'EMERG LIGHTS|OFF': (s) => sw(s, 'EMLT') === 0,
  'BACKUP BATT|ON': (s) => sw(s, 'BKB') > 0, 'BACKUP BATT|OFF': (s) => sw(s, 'BKB') === 0,
  'ROTATE BCN|ON': (s) => on(s, 'LIGHT BEACON'), 'ROTATE BCN|OFF': (s) => !on(s, 'LIGHT BEACON'),
  'FUEL PUMPS|ON': (s) => all(s, PUMPS, (v) => v > 0),
  'RADIO MASTER|ON': (s) => sw(s, 'RMN') > 0, 'RADIO MASTER|OFF': (s) => sw(s, 'RMN') === 0,
  'DOORS/WINDOW|CLOSED': (s) => [0, 1].every((i) => s.get(`INTERACTIVE POINT OPEN:${i}`, 'percent') < 1),
  'SEAT BELTS|ON': (s) => on(s, 'CABIN SEATBELTS ALERT SWITCH'), 'SEAT BELTS|OFF': (s) => !on(s, 'CABIN SEATBELTS ALERT SWITCH'),
  'AIR COND|OFF': (s) => all(s, ['PACK1', 'PACK2'], (v) => v === 0),
  'FLAPS|15': (s) => Math.abs(flap(s) - 15) < 1, 'FLAPS|15 SET': (s) => Math.abs(flap(s) - 15) < 1, 'FLAPS|0': (s) => flap(s) < 1, 'FLAPS|UP': (s) => flap(s) < 1,
  'PROP SYNC|ON': (s) => sw(s, 'PSYNC') > 0, 'PROP SYNC|OFF': (s) => sw(s, 'PSYNC') === 0,
  'EL HYD PUMPS|AUTO': (s) => all(s, ['HYD1', 'HYD2'], (v) => v === 1), 'EL HYD PUMPS|OFF': (s) => all(s, ['HYD1', 'HYD2'], (v) => v === 0),
  'AUTOFEATHER|ON': (s) => sw(s, 'AFTHR') > 0, 'AUTOFEATHER|OFF': (s) => sw(s, 'AFTHR') === 0,
  'PITOT STATIC|ON': (s) => all(s, ['PIT1', 'PIT2', 'PITX'], (v) => v > 0),
  'TRANSPONDER|ON ALT': (s) => s.get('TRANSPONDER STATE:1', 'enum') === 4,
  'ANTI-SKID|ON': (s) => all(s, ['ASK_O', 'ASK_I'], (v) => v > 0), 'ANTI-SKID|OFF': (s) => all(s, ['ASK_O', 'ASK_I'], (v) => v === 0),
  'LANDING GEAR|UP': (s) => !gearLever(s) && s.get('GEAR LEFT POSITION', 'percent') < 1,
  'LANDING GEAR|DOWN': (s) => ['LEFT', 'CENTER', 'RIGHT'].every((g) => s.get(`GEAR ${g} POSITION`, 'percent') > 99),
  'EXT LIGHTS|ON': (s) => lights(s, true), 'EXT LIGHTS|OFF': (s) => lights(s, false),
  'AP/YAW DAMP|OFF': (s) => !on(s, 'AUTOPILOT MASTER') && !on(s, 'AUTOPILOT YAW DAMPER'),
  'MAIN GENS|OFF': (s) => [1, 2].every((i) => !on(s, `GENERAL ENG MASTER ALTERNATOR:${i}`)),
  'ICE/PITOT|OFF': (s) => all(s, ['PIT1', 'PIT2', 'PITX', 'INL1', 'INL2', 'WSH1', 'WSH2'], (v) => v === 0),
  'INVRTR 2 - 1|OFF': (s) => all(s, ['INV1', 'INV2'], (v) => v === 0),
  'APU/GPU|OFF': (s) => sw(s, 'EXT') === 0 && s.get('APU PCT RPM', 'percent') < 5,
  'GUST LOCK|LOCKED': (s) => on(s, 'L:EMB120_GUST_LOCK'),
  'PWR SELECT|OFF': (s) => !on(s, 'ELECTRICAL MASTER BATTERY:1') && sw(s, 'EXT') === 0,
};
export const measured = (s: Sim, _list: string, item: string, want: string): boolean | null => { const f = BY[`${item}|${want}`]; return f ? f(s) : null; };
export const MEASURED = Object.keys(BY);
