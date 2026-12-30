// What every moving switch of the overhead does. overhead.mjs draws them (node = `OV_<id>` or APU_SW_*), make-cockpit.mjs adds the hit boxes, make-cfgs.mjs
// writes the behaviours. n = positions, counted from the lower (or counter-clockwise) end. Two positions: one hit box, a click toggles. Three or more:
// two hit boxes, a click above (right of) the pivot moves it up (clockwise), below (left of) it moves it down.
// Positions live in L:EMB120_SW_<id>; instruments/src/units/overhead-sys.ts sets them at load, drives the sim from them and works out the lights.
const V = (id) => `L:EMB120_SW_${id}`, TM = '(E:SIMULATION TIME, second)';
/** Spring-loaded end position: shown for 0.7 s after a click. */
const held = (id) => `(L:EMB120_SW_${id}_T, number) 0 &gt; ${TM} (L:EMB120_SW_${id}_T, number) - 0.7 &lt; and`, press = (id) => `${TM} (&gt;L:EMB120_SW_${id}_T, number)`;
const L2 = (id) => ({ n: 2, state: `(${V(id)}, number) 100 *`, click: `(${V(id)}, number) ! (&gt;${V(id)}, number)` });
const LN = (id, n, step = 1) => ({ n, state: `(${V(id)}, number) 100 * ${n - 1} /`, up: `(${V(id)}, number) ${step} + ${n - 1} min (&gt;${V(id)}, number)`, down: `(${V(id)}, number) ${step} - 0 max (&gt;${V(id)}, number)` });
/** OFF, ON and a spring-loaded top position (RESET or TEST). */
const LR = (id, extra = '') => ({ n: 3, state: `${held(id)} if{ 100 } els{ (${V(id)}, number) 50 * }`, up: `(${V(id)}, number) 0 &gt; if{ ${press(id)} ${extra} } els{ 1 (&gt;${V(id)}, number) }`, down: `0 (&gt;${V(id)}, number)` });
/** Straight to a sim switch, so that key bindings and other panels move the lever too. */
const S2 = (get, toggle) => ({ n: 2, state: `(A:${get}, bool) 100 *`, click: toggle });
const GEN = (i) => ({ n: 3, state: `${held(`GEN${i}`)} if{ 100 } els{ (A:GENERAL ENG MASTER ALTERNATOR:${i}, bool) 50 * }`, up: `(A:GENERAL ENG MASTER ALTERNATOR:${i}, bool) if{ ${press(`GEN${i}`)} 0 (&gt;L:EMB120_GEN${i}_TRIP, bool) } ${i} (&gt;K:ALTERNATOR_ON)`, down: `${i} (&gt;K:ALTERNATOR_OFF)` });
const START = (i) => ({
  n: 3, state: `${held(`START${i}`)} if{ 100 } els{ ${held(`ABORT${i}`)} if{ 0 } els{ 50 } }`,
  up: `${press(`START${i}`)} (A:GENERAL ENG STARTER:${i}, bool) ! if{ (&gt;K:TOGGLE_STARTER${i}) }`, down: `${press(`ABORT${i}`)} (A:GENERAL ENG STARTER:${i}, bool) if{ (&gt;K:TOGGLE_STARTER${i}) }`,
});
/** IGNITION: the sim's switch; with its breaker out that one stays at OFF and the lever moves on its own (overhead-sys.ts, ignition). */
const IGN = (i) => {
  const out = `(L:EMB120_CB_D${11 + i}, bool)`, pos = `${out} if{ (L:EMB120_IGN_LEVER_${i}, number) } els{ (A:TURB ENG IGNITION SWITCH EX1:${i}, enum) }`, to = `${out} if{ (&gt;L:EMB120_IGN_LEVER_${i}, number) } els{ (&gt;K:TURBINE_IGNITION_SWITCH_SET${i}) }`;
  return { n: 3, state: `${pos} 50 *`, up: `${pos} 1 + 2 min ${to}`, down: `${pos} 1 - 0 max ${to}` };
};
/** Guard: a click lifts it or shuts it; shutting puts the switch under it back to normal. The switch answers only with the guard open. */
const lid = (id) => `${V(`${id}_LID`)}, number`, LID = (id, rest = 0) => ({ n: 2, state: `(${lid(id)}) 100 *`, click: `(${lid(id)}) if{ 0 (&gt;${lid(id)}) ${rest} (&gt;${V(id)}, number) } els{ 1 (&gt;${lid(id)}) }` });
const guarded = (id, s) => ({ ...s, ...Object.fromEntries(['click', 'up', 'down'].filter((k) => s[k]).map((k) => [k, `(${lid(id)}) if{ ${s[k]} }`])) });
const OVR = (p) => { const go = (d) => `(${lid('FLPOVR')}) if{ ${press(`FLPOVR_${p}${d}`)} } els{ 1 (&gt;${lid('FLPOVR')}) }`; return { n: 3, state: `${held(`FLPOVR_${p}U`)} if{ 100 } els{ ${held(`FLPOVR_${p}D`)} if{ 0 } els{ 50 } }`, up: go('U'), down: go('D') }; };
const BAT = '(A:ELECTRICAL MASTER BATTERY:1, bool)', EXT = `(${V('EXT')}, number)`;

export const SWITCH_LOGIC = {
  // electrical
  INV1: L2('INV1'), INV2: L2('INV2'), VSEL: LN('VSEL', 3), AUXG1: LR('AUXG1', '0 (&gt;L:EMB120_AUXG1_TRIP, bool)'), AUXG2: LR('AUXG2', '0 (&gt;L:EMB120_AUXG2_TRIP, bool)'), TIE1: L2('TIE1'), TIE2: L2('TIE2'), GEN1: GEN(1), GEN2: GEN(2),
  EMERG: guarded('EMERG', L2('EMERG')), EMERG_LID: LID('EMERG'),
  SELECT: {   // BATT / OFF / EXT PWR
    n: 3, state: `${BAT} if{ 100 } els{ ${EXT} if{ 0 } els{ 50 } }`,
    up: `${EXT} if{ 0 (&gt;${V('EXT')}, number) } els{ ${BAT} ! if{ 1 (&gt;K:TOGGLE_MASTER_BATTERY) } }`, down: `${BAT} if{ 1 (&gt;K:TOGGLE_MASTER_BATTERY) } els{ 1 (&gt;${V('EXT')}, number) }`,
  },
  // lights and signs
  ALARM: { n: 3, state: `${held('ALARM')} if{ 100 } els{ (${V('ALARM')}, number) 50 * }`, up: `(${V('ALARM')}, number) 0 &gt; if{ ${press('ALARM')} ${TM} (&gt;L:EMB120_LAMPTEST_T, number) } els{ 1 (&gt;${V('ALARM')}, number) }`, down: `0 (&gt;${V('ALARM')}, number)` },
  NOSMK: LN('NOSMK', 3), BELTS: L2('BELTS'), CKPT: S2('LIGHT CABIN', '(&gt;K:TOGGLE_CABIN_LIGHTS)'), CABLT: LN('CABLT', 3), EMLT: LN('EMLT', 3),
  LDG1: S2('LIGHT LANDING:1', '1 (&gt;K:LANDING_LIGHTS_TOGGLE)'), LDG2: S2('LIGHT LANDING:2', '2 (&gt;K:LANDING_LIGHTS_TOGGLE)'), TAXI: S2('LIGHT TAXI', '(&gt;K:TOGGLE_TAXI_LIGHTS)'), NAV: S2('LIGHT NAV', '(&gt;K:TOGGLE_NAV_LIGHTS)'),
  BCN: S2('LIGHT BEACON', '(&gt;K:TOGGLE_BEACON_LIGHTS)'), STRB: S2('LIGHT STROBE', '(&gt;K:STROBES_TOGGLE)'), INSP: S2('LIGHT WING', '(&gt;K:TOGGLE_WING_LIGHTS)'), LOGO: S2('LIGHT LOGO', '(&gt;K:TOGGLE_LOGO_LIGHTS)'),
  // APU fire shut-off: OPEN / CLOSE / EXTG; fuel, power plant, start
  APUSOV: guarded('APUSOV', { ...LN('APUSOV', 3), up: `(${V('APUSOV')}, number) 1 + 2 min (&gt;${V('APUSOV')}, number) (&gt;K:APU_OFF_SWITCH)` }), APUSOV_LID: LID('APUSOV'),
  PMP_LF: LN('PMP_LF', 3), PMP_LR: LN('PMP_LR', 3), PMP_RR: LN('PMP_RR', 3), PMP_RF: LN('PMP_RF', 3), XFEED: L2('XFEED'),
  FTHR1: guarded('FTHR1', L2('FTHR1')), FTHR1_LID: LID('FTHR1'), FTHR2: guarded('FTHR2', L2('FTHR2')), FTHR2_LID: LID('FTHR2'),
  AFTHR: L2('AFTHR'), AFT1: L2('AFT1'), AFT2: L2('AFT2'), PSYNC: L2('PSYNC'), EEC1: LN('EEC1', 4), EEC2: LN('EEC2', 4), START1: START(1), START2: START(2), IGN1: IGN(1), IGN2: IGN(2),
  // rudder, brakes, hydraulics
  RUD1: L2('RUD1'), RUD2: L2('RUD2'), ASK_O: L2('ASK_O'), ASK_I: L2('ASK_I'), HYD1: LN('HYD1', 3), HYD2: LN('HYD2', 3),
  // flap override: with the lid shut a click opens it; each switch springs back to the centre
  FLPOVR_LID: { n: 2, state: `(${lid('FLPOVR')}) 100 *`, click: `(${lid('FLPOVR')}) ! (&gt;${lid('FLPOVR')})` }, FLPOVR_O: OVR('O'), FLPOVR_N: OVR('N'), FLPOVR_I: OVR('I'),
  // ice and rain
  LETMR: LN('LETMR', 3), LEHVY: L2('LEHVY'), PRTMR: LN('PRTMR', 3), PRCOLD: L2('PRCOLD'), INL1: L2('INL1'), INL2: L2('INL2'), MON: { n: 2, state: `${held('MON')} 100 *`, click: press('MON') }, TAT: L2('TAT'),
  PIT1: L2('PIT1'), PIT2: L2('PIT2'), PITX: L2('PITX'), SLIP: L2('SLIP'), AOA1: L2('AOA1'), AOA2: L2('AOA2'), WSH1: L2('WSH1'), WSH2: L2('WSH2'),
  WSTEST: { n: 3, state: `${held('WSTL')} if{ 0 } els{ ${held('WSTR')} if{ 100 } els{ 50 } }`, up: press('WSTR'), down: press('WSTL') },
  SMKDET: LN('SMKDET', 6), WIP1: LN('WIP1', 4), WIP2: LN('WIP2', 4),
  // air
  TEMP1: LN('TEMP1', 101, 10), TEMP2: LN('TEMP2', 101, 10), TMODE1: L2('TMODE1'), TMODE2: LN('TMODE2', 3), WSDEF: L2('WSDEF'), GASP: LN('GASP', 3), RECIRC1: LN('RECIRC1', 3), RECIRC2: LN('RECIRC2', 3),
  PACK1: LN('PACK1', 4), PACK2: LN('PACK2', 4), BLD1: LN('BLD1', 3), BLD2: LN('BLD2', 3), XBLD: L2('XBLD'), RAM: L2('RAM'),
};
/** APU MASTER (node APU_SW_MASTER): OFF / ON / START. ON wakes the control unit and opens the fuel valve; START springs back to ON and turns the starter. */
export const APU_MASTER = { n: 3, state: `(L:EMB120_APU_MASTER, bool) if{ ${held('APUM')} if{ 100 } els{ 50 } } els{ 0 }`,
  up: `(L:EMB120_APU_MASTER, bool) if{ ${press('APUM')} (A:APU SWITCH, bool) ! if{ (&gt;K:APU_STARTER) } } els{ 1 (&gt;L:EMB120_APU_MASTER, bool) }`,
  down: `0 (&gt;L:EMB120_APU_MASTER, bool) 0 (&gt;L:EMB120_SW_APUM_T, number) (&gt;K:APU_OFF_SWITCH)` };
/** TEST buttons that work for as long as they are held: L:EMB120_SW_<id>_DN is 1 meanwhile; letting go after more than 1 s ends the test, a short click runs it whole (overhead-sys.ts, pressed). */
export const hold = (id) => ({ down: `${press(id)} 1 (&gt;L:EMB120_SW_${id}_DN, number)`, up: `0 (&gt;L:EMB120_SW_${id}_DN, number) ${TM} (L:EMB120_SW_${id}_T, number) - 1 &gt; if{ 0 (&gt;L:EMB120_SW_${id}_T, number) }` });
/** Push buttons: no travel, the click starts a timer. */
export const PUSH = { BATTT: press('BATTT'), ICETEST: press('ICETEST'), BRKT_O: press('BRKT_O'), BRKT_I: press('BRKT_I'),
  // maintenance tests of the POWER PLANT panel: secondary low pitch stop, overspeed governor, auxiliary feathering pump
  SLPS1: press('SLPS1'), SLPS2: press('SLPS2'), NPOS1: press('NPOS1'), NPOS2: press('NPOS2'), PAUX1: press('PAUX1'), PAUX2: press('PAUX2') };
