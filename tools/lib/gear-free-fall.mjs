// Alternate extension of the landing gear, from the compartment in the cockpit floor, in the sim's RPN:
//  - electrical override: guarded switch NORMAL / DOORS / GEAR/DOORS. With the gear lever DOWN, DOORS opens the doors and GEAR/DOORS lets the green system extend the gear without the control unit;
//  - free fall: the red lever goes in the selector and is pulled to EMERG, then in each gear's socket. A leg only falls with the selector in EMERG and the gear lever DOWN.
// L:EMB120_FF_LEVER is where the lever is: 0 on the clips of the copilot's console, 1 selector, 2 nose, 3 left, 4 right. Writing GEAR POSITION is documented by the SDK; how the legs fall has to be seen in the sim.
const L = (n, u = 'bool') => `(L:EMB120_${n}, ${u})`, to = (v, n, u = 'bool') => `${v} (>L:EMB120_${n}, ${u})`, not = (n) => `${L(n)} ! (>L:EMB120_${n}, bool)`;
export const SOCK = [['SEL', 1, 'FF_SEL'], ['NOSE', 2, 'FF_NOSE', 0], ['L', 3, 'FF_L', 1], ['R', 4, 'FF_R', 2]], LEVER = L('FF_LEVER', 'number');
// Breaker B25, LANDING GEAR UP/DOWN CONTROL: the sim's gear is hydraulic (gear_system_type = 1), so cutting its gear motor circuit stops nothing. With B25 out the sim's own handle
// becomes the valve that nobody commands and stays where it was; the lever the pilot moves is then L:EMB120_GEAR_LEVER (instruments/src/breakers.ts reads it the same way).
const CUT = L('CB_B25'), VALVE = '(A:GEAR HANDLE POSITION, bool)', LEV = L('GEAR_LEVER'), NOW = '(E:SIMULATION TIME, second)';
/** The lever is DOWN, whether or not the valve follows it. */
export const DOWN = `${CUT} if{ ${LEV} } els{ ${VALVE} }`, LEVER_ANIM = `${CUT} if{ ${LEV} 100 * } els{ (A:GEAR HANDLE POSITION, percent) }`;
export const ANIM = { FF_LID: `${L('FF_LID')} 100 *`, FF_GUARD: `${L('FF_GUARD')} 100 *`, FF_SW: `${L('GEAR_OVRD', 'number')} 50 *`, ...Object.fromEntries(SOCK.map(([id, , v]) => [`FF_SOCK_${id}`, `${L(v)} 100 *`])) };
export const SHOW = { FF_LEVER: `${LEVER} 0 ==`, ...Object.fromEntries(SOCK.map(([id, n]) => [`FF_LEV_${id}`, `${LEVER} ${n} ==`])) };
// first click puts the lever in the socket, the next ones move it
const pull = ([, n, v]) => `${L('FF_LID')} if{ ${LEVER} ${n} == if{ ${not(v)} } els{ ${to(n, 'FF_LEVER', 'number')} } }`;
export const CLICK = {
  FF_LID: `${L('FF_LID')} if{ ${to(0, 'FF_LEVER', 'number')} ${to(0, 'FF_GUARD')} ${to(0, 'GEAR_OVRD', 'number')} ${to(0, 'FF_LID')} } els{ ${to(1, 'FF_LID')} }`,
  FF_LEVER: `${to(1, 'FF_LID')} ${to(1, 'FF_LEVER', 'number')}`,
  FF_GUARD: `${L('FF_GUARD')} if{ ${to(0, 'GEAR_OVRD', 'number')} } ${not('FF_GUARD')}`,
  FF_SW: `${L('FF_GUARD')} if{ ${L('GEAR_OVRD', 'number')} 1 + 3 % (>L:EMB120_GEAR_OVRD, number) }`,
  ...Object.fromEntries(SOCK.flatMap((s) => [[`FF_SOCK_${s[0]}`, pull(s)], [`FF_LEV_${s[0]}`, pull(s)]])),
};
const legs = SOCK.filter((s) => s[3] !== undefined), ALL = `${L('FF_SEL')} ${legs.map((s) => `${L(s[2])} and`).join(' ')} ${DOWN} and`, POS = ['CENTER', 'LEFT', 'RIGHT'];
const falls = (s) => `${L('FF_SEL')} ${L(s[2])} and ${DOWN} and`;
// the override has a breaker of its own, B26 (DOWN CONTROL OVERRIDE)
const OVERRIDE = `${L('GEAR_OVRD', 'number')} 2 == ${L('CB_B26')} ! and ${DOWN} and (A:HYDRAULIC PRESSURE:1, psi) 1000 > and`;
export const UPDATE = [
  // L: variables outlive a flight: after a gap in the time, what was held belongs to the flight before
  `${NOW} ${L('GEAR_T', 'number')} - abs 3 > if{ ${to(0, 'GEAR_CUT')} ${VALVE} (>L:EMB120_GEAR_LEVER, bool) } ${NOW} (>L:EMB120_GEAR_T, number)`,
  // B25 in: the lever is the sim's handle; just pushed in, the gear goes where the lever is
  `${CUT} ! if{ ${L('GEAR_CUT')} if{ ${to(0, 'GEAR_CUT')} ${LEV} ${VALVE} != if{ ${LEV} (>K:GEAR_SET) } } els{ ${VALVE} (>L:EMB120_GEAR_LEVER, bool) } }`,
  // B25 out: the valve stays as it was, until the override or the free fall sends the gear down
  `${CUT} ${L('GEAR_CUT')} ! and if{ ${to(1, 'GEAR_CUT')} ${VALVE} (>L:EMB120_GEAR_HOLD, bool) }`,
  `${CUT} ${OVERRIDE} ${legs.map((s) => `${falls(s)} or`).join(' ')} and if{ ${to(1, 'GEAR_HOLD')} }`,
  `${CUT} ${VALVE} ${L('GEAR_HOLD')} != and if{ ${L('GEAR_HOLD')} (>K:GEAR_SET) }`,
  // the sim's handle moves the three legs: the ones still on their uplocks are kept there
  ...legs.map((s) => `${CUT} ${L('GEAR_HOLD')} and ${OVERRIDE} ! and ${falls(s)} ! and (A:GEAR ${POS[s[3]]} POSITION, percent) 5 < and if{ 1 (>A:GEAR POSITION:${s[3]}, enum) }`),
  // selector back to NORM: the sockets go back with it
  `${L('FF_SEL')} ! if{ ${legs.map((s) => to(0, s[2])).join(' ')} }`,
  ...legs.map((s) => `${falls(s)} (A:GEAR ${POS[s[3]]} POSITION, percent) 1 < and if{ 2 (>A:GEAR POSITION:${s[3]}, enum) }`),
  // the sim's own emergency handle follows the three of them, once at each change
  `${ALL} ${L('FF_DONE')} != if{ ${ALL} (>L:EMB120_FF_DONE, bool) (>K:GEAR_EMERGENCY_HANDLE_TOGGLE) }`,
  `${OVERRIDE} ${CUT} ! and if{ ${POS.map((p, i) => `(A:GEAR ${p} POSITION, percent) 1 < if{ 2 (>A:GEAR POSITION:${i}, enum) }`).join(' ')} }`,
].map((l) => `\t\t\t\t\t${l}`).join('\n');
/** Click on the normal lever: on the ground its latch keeps it DOWN unless DOWN LOCK REL was pushed within 5 s. */
export const LEVER_CLICK = `${DOWN} (A:SIM ON GROUND, bool) and (L:EMB120_DNLOCK_T, number) 0 > (E:SIMULATION TIME, second) (L:EMB120_DNLOCK_T, number) - 5 < and ! and if{ } els{ 0 (>L:EMB120_DNLOCK_T, number) ${CUT} if{ ${not('GEAR_LEVER')} } els{ (>K:GEAR_TOGGLE) } }`;
