// Alternate extension of the landing gear, from the compartment in the cockpit floor, in the sim's RPN:
//  - electrical override: guarded switch NORMAL / DOORS / GEAR/DOORS. With the gear lever DOWN, DOORS opens the doors and GEAR/DOORS lets the green system extend the gear without the control unit;
//  - free fall: the red lever goes in the selector and is pulled to EMERG, then in each gear's socket. It works by cables on the uplock hooks: a leg falls with the selector in EMERG, wherever the gear lever is.
// L:EMB120_FF_LEVER is where the lever is: 0 on the clips of the copilot's console, 1 selector, 2 nose, 3 left, 4 right. The sim's handle moves the three legs at once and so did writing GEAR POSITION of one leg,
// in an instant (seen in flight), so each leg is moved, or kept on its uplock, by writing GEAR CENTER, LEFT and RIGHT POSITION.
const L = (n, u = 'bool') => `(L:EMB120_${n}, ${u})`, to = (v, n, u = 'bool') => `${v} (>L:EMB120_${n}, ${u})`, not = (n) => `${L(n)} ! (>L:EMB120_${n}, bool)`;
export const SOCK = [['SEL', 1, 'FF_SEL'], ['NOSE', 2, 'FF_NOSE', 0], ['L', 3, 'FF_L', 1], ['R', 4, 'FF_R', 2]], LEVER = L('FF_LEVER', 'number');
// Breaker B25, LANDING GEAR UP/DOWN CONTROL: the sim's gear is hydraulic (gear_system_type = 1), so cutting its gear motor circuit stops nothing. With B25 out the sim's own handle
// becomes the valve that nobody commands and stays where it was; the lever the pilot moves is then L:EMB120_GEAR_LEVER (instruments/src/breakers.ts reads it the same way).
// The selector in EMERG does the same: it takes the pressure off, whatever the lever asks.
const CUT = `${L('CB_B25')} ${L('FF_SEL')} or`, VALVE = '(A:GEAR HANDLE POSITION, bool)', LEV = L('GEAR_LEVER'), NOW = '(E:SIMULATION TIME, second)';
/** The lever is DOWN, whether or not the valve follows it. */
export const DOWN = `${CUT} if{ ${LEV} } els{ ${VALVE} }`, LEVER_ANIM = `${CUT} if{ ${LEV} 100 * } els{ (A:GEAR HANDLE POSITION, percent) }`;
export const ANIM = { FF_LID: `${L('FF_LID')} 100 *`, FF_GUARD: `${L('FF_GUARD')} 100 *`, FF_SW: `${L('GEAR_OVRD', 'number')} 50 *`, ...Object.fromEntries(SOCK.map(([id, , v]) => [`FF_SOCK_${id}`, `${L(v)} 100 *`])) };
export const SHOW = { FF_LEVER: `${LEVER} 0 ==`, ...Object.fromEntries(SOCK.map(([id, n]) => [`FF_LEV_${id}`, `${LEVER} ${n} ==`])) };
// first click puts the lever in the socket, the next ones move it
const pull = ([, n, v]) => `${L('FF_LID')} if{ ${LEVER} ${n} == if{ ${not(v)} } els{ ${to(n, 'FF_LEVER', 'number')} } }`;
export const CLICK = {
  // shutting the lid puts all of it back, or a selector left in EMERG under it would take part in the next extension
  FF_LID: `${L('FF_LID')} if{ ${to(0, 'FF_LEVER', 'number')} ${SOCK.map(([, , v]) => to(0, v)).join(' ')} ${to(0, 'FF_GUARD')} ${to(0, 'GEAR_OVRD', 'number')} ${to(0, 'FF_LID')} } els{ ${to(1, 'FF_LID')} }`,
  FF_LEVER: `${to(1, 'FF_LID')} ${to(1, 'FF_LEVER', 'number')}`,
  FF_GUARD: `${L('FF_GUARD')} if{ ${to(0, 'GEAR_OVRD', 'number')} } ${not('FF_GUARD')}`,
  FF_SW: `${L('FF_GUARD')} if{ ${L('GEAR_OVRD', 'number')} 1 + 3 % (>L:EMB120_GEAR_OVRD, number) }`,
  ...Object.fromEntries(SOCK.flatMap((s) => [[`FF_SOCK_${s[0]}`, pull(s)], [`FF_LEV_${s[0]}`, pull(s)]])),
};
const legs = SOCK.filter((s) => s[3] !== undefined), POS = ['CENTER', 'LEFT', 'RIGHT'], TRAVEL = 7;   // s, as in flight_model.cfg
const falls = (s) => `${L('FF_SEL')} ${L(s[2])} and`;
// the override has a breaker of its own, B26 (DOWN CONTROL OVERRIDE)
const OVERRIDE = `${L('GEAR_OVRD', 'number')} 2 == ${L('CB_B26')} ! and ${DOWN} and (A:HYDRAULIC PRESSURE:1, psi) 1000 > and`;
// per leg: GEAR_LOCK_n = on its uplock, GEAR_FALL_n = how far it has come down on its own, percent
const pos = (s) => `(A:GEAR ${POS[s[3]]} POSITION, percent)`, put = (s) => `(>A:GEAR ${POS[s[3]]} POSITION, percent)`, lock = (s) => `GEAR_LOCK_${s[3]}`, fall = (s) => `GEAR_FALL_${s[3]}`, F = (s) => L(fall(s), 'number');
// Forward doors: the selector shuts the pressure off and opens the lines to the return, and only pressure shuts them. After a free fall they hang open, GEAR_FDOOR_n = 1,
// until the selector is back, B25 is in and there is green pressure [EST]
const fdoor = (s) => `GEAR_FDOOR_${s[3]}`, SHUTS = `${CUT} ! (A:HYDRAULIC PRESSURE:1, psi) 1000 > and`;
/** How far the forward doors of a leg are held open, 0 to 1. */
export const DOOR_HELD = (i) => L(`GEAR_FDOOR_${i}`, 'number');
const moves = (s) => `${falls(s)} ${OVERRIDE} or`;   // CUT, B25 out or the selector in EMERG: no pressure opens the uplocks [EST for the selector]
export const UPDATE = [
  `${NOW} ${L('GEAR_T', 'number')} - 0 max 0.2 min (>L:EMB120_GEAR_DT, number)`,
  // L: variables outlive a flight: after a gap in the time, what was held belongs to the flight before
  `${NOW} ${L('GEAR_T', 'number')} - abs 3 > if{ ${to(0, 'GEAR_CUT')} ${VALVE} (>L:EMB120_GEAR_LEVER, bool) ${to(0, 'GEAR_DT', 'number')} ${legs.map((s) => to(0, fall(s), 'number')).join(' ')} } ${NOW} (>L:EMB120_GEAR_T, number)`,
  // B25 in, selector in NORM: the lever is the sim's handle; just put back, the gear goes where the lever is, but never up on the ground
  `${CUT} ! if{ ${L('GEAR_CUT')} if{ ${to(0, 'GEAR_CUT')} ${LEV} ${VALVE} != ${LEV} (A:SIM ON GROUND, bool) ! or and if{ ${LEV} (>K:GEAR_SET) } } els{ ${VALVE} (>L:EMB120_GEAR_LEVER, bool) } }`,
  // B25 out: the valve stays as it was, until the override or the free fall sends the gear down
  `${CUT} ${L('GEAR_CUT')} ! and if{ ${to(1, 'GEAR_CUT')} ${VALVE} (>L:EMB120_GEAR_HOLD, bool) }`,
  `${CUT} ${OVERRIDE} ${legs.map((s) => `${falls(s)} or`).join(' ')} and if{ ${to(1, 'GEAR_HOLD')} }`,
  `${CUT} ${VALVE} ${L('GEAR_HOLD')} != and if{ ${L('GEAR_HOLD')} (>K:GEAR_SET) }`,
  // up and home: on the uplock, until its own socket, the override or the normal extension opens it
  ...legs.map((s) => `${VALVE} ! ${moves(s)} ! and if{ ${to(0, fall(s), 'number')} ${pos(s)} 1 < if{ ${to(1, lock(s))} } }`),
  ...legs.map((s) => `${moves(s)} ${VALVE} ${CUT} ! and or ${pos(s)} 50 > or if{ ${to(0, lock(s))} }`),
  ...legs.map((s) => `${L(lock(s))} ${VALVE} and ${pos(s)} 0 > and if{ 0 ${put(s)} }`),
  // selector back to NORM: the sockets go back with it
  `${L('FF_SEL')} ! if{ ${legs.map((s) => to(0, s[2])).join(' ')} }`,
  // on its way down, with or without pressure; once let go it falls to the end. The pace is ours: the sim has been seen to take 1 s for it
  ...legs.map((s) => `${moves(s)} ${F(s)} 0 > ${VALVE} and or ${F(s)} 100 < and if{ ${F(s)} 0 == if{ ${pos(s)} (>L:EMB120_${fall(s)}, number) } ${F(s)} ${L('GEAR_DT', 'number')} ${(100 / TRAVEL).toFixed(3)} * + 100 min (>L:EMB120_${fall(s)}, number) ${pos(s)} ${F(s)} - abs 0.2 > if{ ${F(s)} ${put(s)} } }`),
  // the animation has them wide open from 18 to 82 % of the travel, so half way they can be taken over without a jump
  ...legs.map((s) => `${F(s)} 0 > ${F(s)} 100 < and ${pos(s)} 50 > and ${OVERRIDE} ${SHUTS} or ! and if{ ${to(1, fdoor(s), 'number')} }`),
  ...legs.map((s) => `${pos(s)} 50 < if{ ${to(0, fdoor(s), 'number')} }`),
  ...legs.map((s) => `${SHUTS} if{ ${DOOR_HELD(s[3])} ${L('GEAR_DT', 'number')} 0.4 * - 0 max (>L:EMB120_${fdoor(s)}, number) }`),
].map((l) => `\t\t\t\t\t${l}`).join('\n');
/** Click on the normal lever: on the ground its latch keeps it DOWN unless DOWN LOCK REL was pushed within 5 s. */
export const LEVER_CLICK = `${DOWN} (A:SIM ON GROUND, bool) and (L:EMB120_DNLOCK_T, number) 0 > (E:SIMULATION TIME, second) (L:EMB120_DNLOCK_T, number) - 5 < and ! and if{ } els{ 0 (>L:EMB120_DNLOCK_T, number) ${CUT} if{ ${not('GEAR_LEVER')} } els{ (>K:GEAR_TOGGLE) } }`;
