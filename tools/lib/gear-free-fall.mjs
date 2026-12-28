// Alternate extension of the landing gear, from the compartment in the cockpit floor, in the sim's RPN:
//  - electrical override: guarded switch NORMAL / DOORS / GEAR/DOORS. With the gear lever DOWN, DOORS opens the doors and GEAR/DOORS lets the green system extend the gear without the control unit;
//  - free fall: the red lever goes in the selector and is pulled to EMERG, then in each gear's socket. A leg only falls with the selector in EMERG and the gear lever DOWN.
// L:EMB120_FF_LEVER is where the lever is: 0 on the clips of the copilot's console, 1 selector, 2 nose, 3 left, 4 right. Writing GEAR POSITION is documented by the SDK; how the legs fall has to be seen in the sim.
const L = (n, u = 'bool') => `(L:EMB120_${n}, ${u})`, to = (v, n, u = 'bool') => `${v} (>L:EMB120_${n}, ${u})`, not = (n) => `${L(n)} ! (>L:EMB120_${n}, bool)`;
export const SOCK = [['SEL', 1, 'FF_SEL'], ['NOSE', 2, 'FF_NOSE', 0], ['L', 3, 'FF_L', 1], ['R', 4, 'FF_R', 2]], LEVER = L('FF_LEVER', 'number'), DOWN = '(A:GEAR HANDLE POSITION, bool)';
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
export const UPDATE = [
  // selector back to NORM: the sockets go back with it
  `${L('FF_SEL')} ! if{ ${legs.map((s) => to(0, s[2])).join(' ')} }`,
  ...legs.map((s) => `${L('FF_SEL')} ${L(s[2])} and ${DOWN} and (A:GEAR ${POS[s[3]]} POSITION, percent) 1 < and if{ 2 (>A:GEAR POSITION:${s[3]}, enum) }`),
  // the sim's own emergency handle follows the three of them, once at each change
  `${ALL} ${L('FF_DONE')} != if{ ${ALL} (>L:EMB120_FF_DONE, bool) (>K:GEAR_EMERGENCY_HANDLE_TOGGLE) }`,
  `${L('GEAR_OVRD', 'number')} 2 == ${DOWN} and (A:HYDRAULIC PRESSURE:1, psi) 1000 > and if{ ${POS.map((p, i) => `(A:GEAR ${p} POSITION, percent) 1 < if{ 2 (>A:GEAR POSITION:${i}, enum) }`).join(' ')} }`,
].map((l) => `\t\t\t\t\t${l}`).join('\n');
/** Click on the normal lever: on the ground its latch keeps it DOWN unless DOWN LOCK REL was pushed within 5 s. */
export const LEVER_CLICK = `(A:GEAR HANDLE POSITION, bool) (A:SIM ON GROUND, bool) and (L:EMB120_DNLOCK_T, number) 0 > (E:SIMULATION TIME, second) (L:EMB120_DNLOCK_T, number) - 5 < and ! and if{ } els{ 0 (>L:EMB120_DNLOCK_T, number) (>K:GEAR_TOGGLE) }`;
