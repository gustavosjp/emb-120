// Fueling panel under the right wing: RPN of its switches and of the fuel it moves. Tested by test-fueling.mjs.
//   MAN:  a tank fills while its SHUTOFF VALVE switch is OPEN.   AUTO: a tank fills up to the bug of its indicator and its valve closes.
//   DEFUEL: the tank's own electric boost pumps push the fuel out, so one of them has to be ON in the cockpit.
// The indicators and the valves need the buses. The manual does not recommend refueling without them, and here nothing moves then.
// [EST] flow; the truck and its hose are taken as connected while the hatch is open; which bus feeds what (left DC 1, right DC 2, as the cockpit indicators [page 9]).
const L = (n) => `(L:EMB120_FP_${n}, number)`, set = (n) => `(>L:EMB120_FP_${n}, number)`, SND = (k) => `${k} (>L:EMB120_SND_EXT, number)`;
export const IN_GPM = 50, OUT_GPM = 25, HZ = 4, BUG_MAX = 29, BUG0 = 22;   // gallons a minute for each tank; bug in hundreds of pounds, 22 as in the video
export const SIDES = [['L', 1], ['R', 2]];
const HATCH = '(L:EMB120_FUEL_HATCH, bool) (A:SIM ON GROUND, bool) and (A:GROUND VELOCITY, knots) 1 < and', QTY = (i) => `(A:FUELSYSTEM TANK QUANTITY:${i}, gallons)`;
const LB = (i) => `${QTY(i)} (A:FUEL WEIGHT PER GALLON, pounds) *`, POWER = (i) => `(L:EMB120_ELEC_V_${i + 1}, number) 18 >`, TEST = '(L:EMB120_FP_TEST_T, number) 0 > (E:SIMULATION TIME, second) (L:EMB120_FP_TEST_T, number) - 5 < and';
/** Lamp of the panel, 0 or 1. */
export const FUEL_LAMP = `(L:EMB120_FUEL_HATCH, bool) (A:SIM ON GROUND, bool) and ${POWER(1)} ${POWER(2)} or and`;
/** Fills / empties tank i now? */
const filling = (t, i) => `${POWER(i)} ${L('MASTER')} 0.5 > ${L('MASTER')} 1.5 < and ${L(`SOV_${t}`)} 0 > and ${L('MASTER')} 1.5 > ${LB(i)} ${L(`BUG_${t}`)} 100 * < and or and`;
const emptying = (t, i) => `${POWER(i)} ${L(`DEF_${t}`)} 0 > and (A:FUELSYSTEM PUMP SWITCH:${2 * i - 1}, bool) (A:FUELSYSTEM PUMP SWITCH:${2 * i}, bool) or and`;
/** Lights of the panel, 0 or 1: the green ones while that shutoff valve is closed, the amber one while the vent valve is, which stops refueling. It is taken to open with the master switch out of OFF [EST]. */
export const LAMPS = Object.fromEntries(SIDES.flatMap(([t, i]) => [[`REF_${t}`, `${POWER(i)} ${filling(t, i)} ! and`], [`DEF_${t}`, `${POWER(i)} ${L(`DEF_${t}`)} 0 > ! and`], [`VENT_${t}`, `${POWER(i)} ${L('MASTER')} 0.5 < and`]]));
/** Runs HZ times a second. `full` = usable gallons of a tank. */
export const update = (full) => [
  ...SIDES.map(([t]) => `${L(`BUG_${t}`)} 1 < if{ ${BUG0} ${set(`BUG_${t}`)} }`),
  `${HATCH} if{`,
  ...SIDES.flatMap(([t, i]) => [
    `${filling(t, i)} if{ ${QTY(i)} ${full} < if{ ${QTY(i)} ${(IN_GPM / 60 / HZ).toFixed(4)} + ${full} min (>A:FUELSYSTEM TANK QUANTITY:${i}, gallons) } }`,
    `${emptying(t, i)} if{ ${QTY(i)} ${(OUT_GPM / 60 / HZ).toFixed(4)} - 0 max (>A:FUELSYSTEM TANK QUANTITY:${i}, gallons) }`]),
  `} els{ 0 ${set('MASTER')} ${SIDES.map(([t]) => `0 ${set(`SOV_${t}`)} 0 ${set(`DEF_${t}`)} 0 ${set(`GRD_${t}`)}`).join(' ')} }`,   // all switches OFF / CLOSED before the hatch is shut [placard]
].join('\n');
const flip = (n) => `${L(n)} 0 > if{ 0 ${set(n)} ${SND(4)} } els{ 1 ${set(n)} ${SND(3)} }`;
export const CLICK = {
  MASTER: `${L('MASTER')} 1.5 > if{ 0 ${set('MASTER')} } els{ ${L('MASTER')} 1 + ${set('MASTER')} } ${SND(3)}`,   // OFF, MAN, AUTO, OFF
  TEST: `(E:SIMULATION TIME, second) (>L:EMB120_FP_TEST_T, number) ${SND(3)}`,
  ...Object.fromEntries(SIDES.flatMap(([t]) => [
    [`SOV_${t}`, flip(`SOV_${t}`)], [`DEF_${t}`, `${L(`GRD_${t}`)} 0 > if{ ${flip(`DEF_${t}`)} }`],
    [`GRD_${t}`, `${L(`GRD_${t}`)} 0 > if{ 0 ${set(`GRD_${t}`)} 0 ${set(`DEF_${t}`)} ${SND(4)} } els{ 1 ${set(`GRD_${t}`)} ${SND(3)} }`],   // the guard shut puts the switch back to CLOSED
  ])),
};
/** The bug: the wheel moves it 100 lb, a click 500 lb and round again. */
export const BUG = Object.fromEntries(SIDES.map(([t]) => { const n = `BUG_${t}`; return [t, { up: `${L(n)} 1 + ${BUG_MAX} min ${set(n)}`, down: `${L(n)} 1 - 1 max ${set(n)}`, press: `${L(n)} ${BUG_MAX - 1} > if{ 5 } els{ ${L(n)} 5 + ${BUG_MAX} min } ${set(n)} ${SND(3)}` }]; }));
/** Animation, 0..100. Needles and bugs: 0..100 = 0..3,000 lb. */
export const ANIM = {
  MASTER: `${L('MASTER')} 50 *`,
  ...Object.fromEntries(SIDES.flatMap(([t, i]) => [[`SOV_${t}`, `${L(`SOV_${t}`)} 100 *`], [`DEF_${t}`, `${L(`DEF_${t}`)} 100 *`], [`GRD_${t}`, `${L(`GRD_${t}`)} 100 *`], [`BUGN_${t}`, `${L(`BUG_${t}`)} 30 / 100 *`],
    [`NEEDLE_${t}`, `${POWER(i)} if{ ${TEST} if{ 100 } els{ ${LB(i)} 30 / 100 min } } els{ 0 }`]])),
};
export const xmlSafe = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
