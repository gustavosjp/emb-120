// Clicks every switch of the overhead against a fake sim: runs the RPN of overhead-switches.mjs and the logic of overhead-sys.ts together.
// Usage: node tools/test-overhead.mjs   (after `npm run build` in instruments)
import { execSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { APU_MASTER, SWITCH_LOGIC, PUSH, hold } from './overhead-switches.mjs';
const root = fileURLToPath(new URL('..', import.meta.url)), tmpDir = mkdtempSync(join(tmpdir(), 'ovh-')), tmp = join(tmpDir, 'm.mjs'), tmpEng = join(tmpDir, 'e.mjs'), tmpAux = join(tmpDir, 'a.mjs'), tmpTot = join(tmpDir, 't.mjs');
execSync(`npx rollup build/units/overhead-sys.js -f es -o "${tmp}" -p node-resolve --silent`, { cwd: join(root, 'instruments'), stdio: 'pipe' });
execSync(`npx rollup build/units/eng.js -f es -o "${tmpEng}" -p node-resolve --silent`, { cwd: join(root, 'instruments'), stdio: 'pipe' });
execSync(`npx rollup build/units/aux-page.js -f es -o "${tmpAux}" -p node-resolve --silent`, { cwd: join(root, 'instruments'), stdio: 'pipe' });
execSync(`npx rollup build/units/totalizer.js -f es -o "${tmpTot}" -p node-resolve --silent`, { cwd: join(root, 'instruments'), stdio: 'pipe' });
const { totalizer, totalizerOn } = await import(pathToFileURL(tmpTot));
const { OverheadSys, RULES, brightness } = await import(pathToFileURL(tmp)), { ENGINE, FUEL, Dials, dialState, oilTempColor, readTorquePct } = await import(pathToFileURL(tmpEng)), { ALARMS, AlarmTracker, GSL_LIGHTS, GPWS_WORDS, Gpws, Aural, chrono } = await import(pathToFileURL(tmpAux)), { OVH_LIGHTS } = await import(pathToFileURL(join(root, 'instruments/src/units/ovhmap.ts')));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };

function world(init = {}) {
  const V = { ...init }, log = []; let ms = 100000;
  const get = (n) => (n === 'E:SIMULATION TIME' ? ms / 1000 : V[n] ?? 0), flip = (n) => { V[n] = get(n) ? 0 : 1; };
  const key = (k, a = 0) => {
    log.push(`${k} ${a}`); let m;
    const T = { CABIN_SEATBELTS_ALERT_SWITCH_TOGGLE: 'CABIN SEATBELTS ALERT SWITCH', CABIN_NO_SMOKING_ALERT_SWITCH_TOGGLE: 'CABIN NO SMOKING ALERT SWITCH', TOGGLE_CABIN_LIGHTS: 'LIGHT CABIN', TOGGLE_TAXI_LIGHTS: 'LIGHT TAXI', TOGGLE_NAV_LIGHTS: 'LIGHT NAV', TOGGLE_BEACON_LIGHTS: 'LIGHT BEACON', STROBES_TOGGLE: 'LIGHT STROBE', TOGGLE_WING_LIGHTS: 'LIGHT WING', TOGGLE_LOGO_LIGHTS: 'LIGHT LOGO', TOGGLE_MASTER_BATTERY: 'ELECTRICAL MASTER BATTERY:1', TOGGLE_EXTERNAL_POWER: 'EXTERNAL POWER ON:1', WINDSHIELD_DEICE_TOGGLE: 'WINDSHIELD DEICE SWITCH', ANTISKID_BRAKES_TOGGLE: 'ANTISKID BRAKES ACTIVE', TOGGLE_STRUCTURAL_DEICE: 'STRUCTURAL DEICE SWITCH', TOGGLE_PROPELLER_DEICE: 'PROP DEICE SWITCH:1', PITOT_HEAT_TOGGLE: 'PITOT HEAT', TOGGLE_AUTOFEATHER_ARM: 'PROP AUTO FEATHER ARMED:1', TOGGLE_PROPELLER_SYNC: 'PROP SYNC ACTIVE:1' }[k];
    if (T) flip(T); else if (k === 'LANDING_LIGHTS_TOGGLE') flip(`LIGHT LANDING:${a}`); else if (k === 'ALTERNATOR_ON' || k === 'ALTERNATOR_OFF') V[`GENERAL ENG MASTER ALTERNATOR:${a}`] = k === 'ALTERNATOR_ON' ? 1 : 0;
    else if (k === 'HYDRAULIC_SWITCH_TOGGLE') flip(`HYDRAULIC SWITCH:${a}`); else if (k === 'ENGINE_BLEED_AIR_SOURCE_TOGGLE') flip(`BLEED AIR ENGINE:${a}`); else if (k === 'APU_OFF_SWITCH') V['APU SWITCH'] = 0; else if (k === 'APU_STARTER') V['APU SWITCH'] = 1; else if (k === 'AUTOPILOT_OFF') V['AUTOPILOT MASTER'] = 0;
    else if ((m = /^PROP_PITCH(\d)_SET$/.exec(k))) V[`GENERAL ENG PROPELLER LEVER POSITION:${m[1]}`] = a / 163.83; else if ((m = /^MIXTURE(\d)_SET$/.exec(k))) V[`GENERAL ENG MIXTURE LEVER POSITION:${m[1]}`] = a / 163.83; else if (k === 'PRESSURIZATION_PRESSURE_DUMP_SWITCH') flip('PRESSURIZATION DUMP SWITCH');
    else if ((m = /^PRESSURIZATION_PRESSURE_ALT_(INC|DEC)$/.exec(k))) V['PRESSURIZATION CABIN ALTITUDE GOAL'] = get('PRESSURIZATION CABIN ALTITUDE GOAL') + (m[1] === 'INC' ? 100 : -100);
    else if (k === 'FUELSYSTEM_PUMP_TOGGLE') flip(`FUELSYSTEM PUMP SWITCH:${a}`);
    else if (k === 'FUELSYSTEM_PUMP_ON') V[`FUELSYSTEM PUMP SWITCH:${a}`] = 1;
    else if (k === 'FUELSYSTEM_VALVE_TOGGLE') flip(`FUELSYSTEM VALVE SWITCH:${a}`);
    else if ((m = /^TOGGLE_STARTER(\d)$/.exec(k))) flip(`GENERAL ENG STARTER:${m[1]}`); else if ((m = /^TURBINE_IGNITION_SWITCH_SET(\d)$/.exec(k))) V[`TURB ENG IGNITION SWITCH EX1:${m[1]}`] = a;
    else if ((m = /^TOGGLE_ELECT_FUEL_PUMP(\d)$/.exec(k))) flip(`GENERAL ENG FUEL PUMP SWITCH:${m[1]}`); else if ((m = /^ANTI_ICE_TOGGLE_ENG(\d)$/.exec(k))) flip(`ENG ANTI ICE:${m[1]}`); else if ((m = /^TOGGLE_FEATHER_SWITCH_(\d)$/.exec(k))) flip(`PROP FEATHER SWITCH:${m[1]}`);
    else if (k === 'AP_ALT_VAR_SET_ENGLISH') V['AUTOPILOT ALTITUDE LOCK VAR'] = a; else if (k === 'YAW_DAMPER_ON') V['AUTOPILOT YAW DAMPER'] = 1; else if (k === 'YAW_DAMPER_OFF') V['AUTOPILOT YAW DAMPER'] = 0; else if (k === 'YAW_DAMPER_TOGGLE') V['AUTOPILOT YAW DAMPER'] = V['AUTOPILOT YAW DAMPER'] ? 0 : 1; else if (k === 'AP_BANK_HOLD_ON') V['AUTOPILOT BANK HOLD'] = 1;
    else if (k === 'AP_PITCH_LEVELER_ON') V['AUTOPILOT PITCH HOLD'] = 1; else if (k === 'SYNC_FLIGHT_DIRECTOR_PITCH') { /* takes the attitude of now */ }
    else ok(false, `unknown event ${k}`);
  };
  const sim = { get, getString: () => '', setL: (n, v) => { V[`L:${n}`] = v; }, key, now: () => ms }, sys = new OverheadSys();
  const run = (secs) => { for (let t = 0; t < secs * 1000; t += 200) { ms += 200; sys.step(sim); } };
  const tickMs = (d) => { ms += d; sys.step(sim); };
  /** Enough of the sim's RPN: numbers, variables, + - * / min max and or ! comparisons, if{ } els{ }. */
  const rpn = (code) => {
    const tk = code.replace(/&gt;/g, '>').replace(/&lt;/g, '<').match(/\([^)]*\)|if\{|els\{|\S+/g), st = []; let i = 0;
    const pop = () => { if (!st.length) throw new Error(`stack empty: ${code}`); return st.pop(); };
    const skip = () => { let d = 1; while (d) { const t = tk[i++]; if (t === undefined) throw new Error(`no closing brace: ${code}`); if (t === 'if{' || t === 'els{') d++; else if (t === '}') d--; } };
    const block = (top) => { for (;;) {
      const t = tk[i++]; if (t === undefined) { if (top) return; throw new Error(`no closing brace: ${code}`); } if (t === '}') { if (top) throw new Error(`stray brace: ${code}`); return; }
      if (t === 'if{') { const c = pop(); if (c) { block(); if (tk[i] === 'els{') { i++; skip(); } } else { skip(); if (tk[i] === 'els{') { i++; block(); } } continue; }
      if (t[0] === '(') { const n = t.slice(1, -1).split(',')[0].trim(); if (n[0] !== '>') st.push(get(n.replace(/^A:/, ''))); else if (n.startsWith('>K:')) key(n.slice(3), st.length ? pop() : 0); else V[n.slice(1)] = pop(); continue; }
      const f = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b, min: Math.min, max: Math.max, and: (a, b) => +(!!a && !!b), or: (a, b) => +(!!a || !!b), '>': (a, b) => +(a > b), '<': (a, b) => +(a < b), '==': (a, b) => +(a === b) }[t];
      if (f) { const b = pop(), a = pop(); st.push(f(a, b)); } else if (t === '!') st.push(+!pop()); else { if (Number.isNaN(Number(t))) throw new Error(`token ${t}: ${code}`); st.push(Number(t)); }
    } };
    block(true); return st;
  };
  const at = (id) => { const s = rpn(SWITCH_LOGIC[id].state); ok(s.length === 1, `${id}: state leaves ${s.length} values`); return Math.round(s[0] * 10) / 10; };
  const click = (id, k = 'click') => { const s = rpn(SWITCH_LOGIC[id][k]); ok(s.length === 0, `${id}.${k}: leaves ${s.length} values`); };
  const lit = (id) => !!RULES[id][2]?.(sim);
  return { V, sim, run, tickMs, at, click, lit, log, rpn, temps: () => sys.temps() };
}
ok(OVH_LIGHTS.every((l) => RULES[l]) && Object.keys(RULES).length === OVH_LIGHTS.length, 'every light has one rule');

const running = { 'GENERAL ENG COMBUSTION:1': 1, 'GENERAL ENG COMBUSTION:2': 1, 'TURB ENG N1:1': 85, 'TURB ENG N1:2': 85, 'PROP RPM:1': 1200, 'PROP RPM:2': 1200, 'GENERAL ENG GENERATOR ACTIVE:1': 1, 'GENERAL ENG GENERATOR ACTIVE:2': 1, 'GENERAL ENG MASTER ALTERNATOR:1': 1, 'GENERAL ENG MASTER ALTERNATOR:2': 1, 'ELECTRICAL MASTER BATTERY:1': 1, 'PITOT HEAT': 1, 'HYDRAULIC RESERVOIR PERCENT:1': 80, 'HYDRAULIC RESERVOIR PERCENT:2': 80, 'AMBIENT TEMPERATURE': 20, 'TURB ENG IGNITION SWITCH EX1:1': 1, 'TURB ENG IGNITION SWITCH EX1:2': 1 };
// 1. every switch moves with every click, holds still afterwards, and comes back
for (const [name, init] of [['cold', {}], ['running', running]]) for (const id in SWITCH_LOGIC) {
  const w = world(init), q = SWITCH_LOGIC[id]; w.run(2); if (SWITCH_LOGIC[`${id}_LID`]) { const a = w.at(id); w.click(id, q.click ? 'click' : 'up'); w.run(0.2); ok(w.at(id) === a, `${name} ${id}: moved under a shut guard`); w.click(`${id}_LID`); }
  const a = w.at(id); ok(a >= 0 && a <= 100, `${name} ${id}: frame ${a}`);
  if (q.click) { w.click(id); const b = w.at(id); ok(b !== a, `${name} ${id}: the click does not move it`); w.run(4); ok(id === 'MON' ? w.at(id) === a : w.at(id) === b, `${name} ${id}: does not hold (${a} ${b} ${w.at(id)})`); if (id !== 'MON') { w.click(id); w.run(4); ok(w.at(id) === a, `${name} ${id}: does not come back`); } }
  else { const seen = new Set([a]); for (let k = 0; k < 12; k++) { w.click(id, 'up'); seen.add(w.at(id)); w.run(2); } for (let k = 0; k < 12; k++) { w.click(id, 'down'); seen.add(w.at(id)); w.run(2); seen.add(w.at(id)); } ok(seen.size >= Math.min(q.n, 6), `${name} ${id}: reaches ${[...seen]}`); }
}
for (const id in PUSH) { const w = world(); w.run(2); ok(w.rpn(PUSH[id]).length === 0, id); }
// 2. the sim follows the levers, and the levers follow the sim
{
  const w = world(running); w.run(3); const n = w.log.length; w.run(20); ok(w.log.length === n, `events keep coming: ${w.log.slice(n, n + 5)}`);
  ok(!w.V['FUELSYSTEM PUMP SWITCH:1'] && !w.V['FUELSYSTEM PUMP SWITCH:2'], 'AUTO pumps off at speed'); w.click('PMP_LF', 'up'); w.run(1); ok(w.V['FUELSYSTEM PUMP SWITCH:1'] && !w.V['FUELSYSTEM PUMP SWITCH:2'] && w.lit('PMP_LF') && !w.lit('PMP_LR'), 'front pump ON');
  w.sim.key('PITOT_HEAT_TOGGLE'); w.run(1); ok(w.at('PIT1') === 0 && w.lit('PIT1'), 'a key binding moves the pitot lever'); w.click('PIT1'); w.run(1); ok(w.V['PITOT HEAT'] === 1 && !w.lit('PIT1'), 'and the lever turns it on again');
  w.click('LETMR', 'up'); w.run(1); ok(w.V['STRUCTURAL DEICE SWITCH'] === 1 && w.lit('LE4'), 'boots on'); w.click('LETMR', 'down'); w.run(1); ok(!w.V['STRUCTURAL DEICE SWITCH'] && !w.lit('LE4'), 'boots off');
  w.click('FTHR1_LID'); w.click('FTHR1'); w.run(1); ok(w.V['PROP FEATHER SWITCH:1'] === 1, 'feather'); w.click('FTHR1_LID'); w.run(1); ok(w.V['PROP FEATHER SWITCH:1'] === 0 && w.at('FTHR1') === 0, 'guard shut = normal');
  w.click('BLD1', 'down'); w.click('BLD1', 'down'); w.run(1); ok(w.V['BLEED AIR ENGINE:1'] === 0 && w.lit('BCL1') && !w.lit('BCL2'), 'bleed 1 closed');
  w.click('TEMP2', 'up'); w.run(900); ok(Math.abs(w.temps()[1] - 25.5) < 0.2, `cabin warms: ${w.temps()}`);
  for (const q of ['AUXG1', 'GEN1', 'BUS1', 'CBUS', 'BATT', 'INV1', 'EEC1', 'HY1_MP', 'FPRS1', 'RUD_G', 'TAT']) ok(!w.lit(q), `${q} lit in normal flight`);
  ok(w.V['HYDRAULIC SWITCH:1'] === 1 && w.V['HYDRAULIC SWITCH:2'] === 1, 'hydraulics on in flight (gear and flaps need them)');
  for (const k of ['down', 'down', 'up', 'up']) { w.click('HYD1', k); w.run(2); ok(w.V['HYDRAULIC SWITCH:1'] === 1, `hydraulics 1 stay on with the ELEC PUMP lever at ${w.at('HYD1')}`); }
  w.click('AFTHR'); w.run(1); ok(!w.lit('AFTHR'), 'not armed at low torque'); w.click('AFT1'); w.click('AFT2'); w.run(1); ok(w.lit('AFTHR'), 'armed with both TEST');
}
{
  const w = world(); w.run(3);
  for (const id in SWITCH_LOGIC) {
    if (id.endsWith('_LID') || id === 'SELECT' || id === 'WSTEST' || id === 'START1' || id === 'START2') continue;
    const expected = id === 'LETMR' || id === 'PRTMR' ? 1 : id === 'TEMP1' || id === 'TEMP2' ? 50 : 0;
    ok((w.V[`L:EMB120_SW_${id}`] ?? 0) === expected, `cold & dark: ${id} should be ${expected} (got ${w.V[`L:EMB120_SW_${id}`]})`);
  }
  for (const q of ['GEN1', 'GEN2', 'CBUS', 'BATT', 'AUXG1', 'PIT1', 'PIT2', 'HY1_MP', 'FPRS1']) ok(w.lit(q), `${q} dark when cold`);
  for (const q of ['APU_BLD', 'APU_FSOV', 'APU_OIL', 'APU_FUEL', 'APU_GEN']) ok(!w.lit(q), `${q} lit with the APU panel off`);
  w.click('SELECT', 'down'); w.run(1); ok(w.at('SELECT') === 0 && !w.V['EXTERNAL POWER ON:1'], 'no ground power: lever down, nothing on'); w.V['EXTERNAL POWER AVAILABLE:1'] = 1; w.run(1); ok(w.V['EXTERNAL POWER ON:1'] === 1, 'ground power comes on'); w.click('SELECT', 'up'); w.run(1); ok(!w.V['EXTERNAL POWER ON:1'] && w.at('SELECT') === 50, 'OFF'); w.click('SELECT', 'up'); w.click('TIE1'); w.click('TIE2'); w.run(1); ok(w.at('SELECT') === 100 && !w.lit('BATT'), 'BATT');
  ok(!w.V['HYDRAULIC SWITCH:1'], 'no hydraulic pump when cold'); w.click('HYD1', 'up'); w.click('HYD1', 'up'); w.run(1); ok(w.V['HYDRAULIC SWITCH:1'] === 1, 'ELEC PUMP ON runs it on the ground (green pump: DC bus 2)');
  w.click('START1', 'up'); ok(w.V['GENERAL ENG STARTER:1'] === 1 && w.at('START1') === 100, 'start'); w.run(1); ok(w.at('START1') === 50, 'spring back'); w.click('START1', 'down'); ok(w.V['GENERAL ENG STARTER:1'] === 0, 'abort');
}
// 3. switches left behind by a cold start (L: variables outlive the flight): a new flight with the engines running starts as a crew would have it
{
  const stale = { ...running }; for (const id in SWITCH_LOGIC) stale[`L:EMB120_SW_${id}`] = 0; stale['L:EMB120_SW_INIT'] = 1;
  const w = world(stale); w.run(3);
  for (const q of ['AUXG1', 'GEN1', 'BUS1', 'CBUS', 'BATT', 'INV1', 'EEC1', 'HY1_MP', 'FPRS1', 'RUD_G', 'TAT', 'PIT2', 'AOA1', 'SLIP']) ok(!w.lit(q), `${q} lit after a cold start left its switches`);
  ok(w.V['HYDRAULIC SWITCH:1'] === 1 && w.V['HYDRAULIC SWITCH:2'] === 1, 'hydraulics on after a cold start left its switches');
}
// 3b. starts told by the .flt: L:EMB120_START, 2 on the runway, 1 at the gate
{
  const flt = (f) => { const V = {}; let sec = ''; for (const l of readFileSync(join(root, `PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/${f}.flt`), 'utf8').split(/\r?\n/)) { const m = /^([^=]+)=(.*)$/.exec(l); if (l[0] === '[') sec = l; else if (m) V[`${sec}${m[1]}`] = m[2]; } return V; };
  const late = { ...running, 'GENERAL ENG COMBUSTION:1': 0, 'GENERAL ENG COMBUSTION:2': 0, 'GENERAL ENG MASTER ALTERNATOR:1': 0, 'GENERAL ENG MASTER ALTERNATOR:2': 0, 'ELECTRICAL MASTER BATTERY:1': 0, 'PITOT HEAT': 0, 'TURB ENG N1:1': 0, 'TURB ENG N1:2': 0, 'SIM ON GROUND': 1 };
  const alight = (w) => { for (const i of [1, 2]) { w.V[`GENERAL ENG COMBUSTION:${i}`] = 1; w.V[`TURB ENG N1:${i}`] = 66; } };
  const flies = (w, n) => { for (const q of ['GEN1', 'GEN2', 'BUS1', 'CBUS', 'BATT', 'INV1', 'EEC1', 'HY1_MP', 'FPRS1', 'PIT1', 'PIT2']) ok(!w.lit(q), `${n}: ${q} lit`); for (const k of ['PMP_LF', 'PMP_RR', 'TIE1', 'EEC1', 'HYD2']) ok(w.V[`L:EMB120_SW_${k}`] === 1, `${n}: ${k} not set`); ok(w.V['FUELSYSTEM PUMP SWITCH:5'] && w.V['FUELSYSTEM PUMP SWITCH:6'], `${n}: jet pumps`); };
  const a = world({ ...late, 'L:EMB120_START': 2, 'L:EMB120_FIRE_HANDLE_1': 1 }); a.run(2); ok(a.V['FUELSYSTEM PUMP SWITCH:1'] && a.V['FUELSYSTEM PUMP SWITCH:4'], 'runway: boost pumps on while the engines come up'); ok(!a.V['L:EMB120_FIRE_HANDLE_1'] && !a.V['L:EMB120_START'], 'runway: old fire handle in, start used up');
  alight(a); a.run(3); flies(a, 'runway, engines reported late'); ok(!a.V['FUELSYSTEM PUMP SWITCH:1'], 'boost pumps back to AUTO');
  const b = world(late); b.run(1); alight(b); b.V['ELECTRICAL MASTER BATTERY:1'] = b.V['GENERAL ENG MASTER ALTERNATOR:1'] = b.V['GENERAL ENG MASTER ALTERNATOR:2'] = b.V['PITOT HEAT'] = 1; b.run(3); ok(b.V['L:EMB120_SW_PMP_LF'] === 1 && b.V['L:EMB120_SW_TIE1'] === 1, 'saved flight, engines reported late');
  const c = world(late); c.run(1); ok(!c.V['L:EMB120_SW_TIE1'], 'cold before the .flt speaks'); c.V['L:EMB120_START'] = 2; alight(c); c.run(3); flies(c, '.flt read late');
  const g = world({ ...running, 'L:EMB120_START': 1 }); g.run(3); ok(!g.V['L:EMB120_SW_PMP_LF'] && !g.V['L:EMB120_SW_TIE1'], 'gate: everything off'); g.V['L:EMB120_SW_TIE1'] = 1; g.run(20); ok(g.V['L:EMB120_SW_TIE1'] === 1, 'and set only once');
  const d = world({ ...late, 'L:EMB120_START': 1 }); d.run(20); d.V['ELECTRICAL MASTER BATTERY:1'] = 1; alight(d); d.run(3); ok(!d.V['L:EMB120_SW_PMP_LF'], 'gate: starting an engine moves no switch');
  for (const f of ['runway', 'taxi', 'climb', 'cruise', 'approach', 'final']) { const v = flt(f); ok(v['[LocalVars.0]EMB120_START'] === '2' && [1, 2, 3, 4, 5, 6].every((i) => v[`[FuelSystem.0]Pump.${i}`] === 'True') && [1, 2].every((i) => v[`[Engine Parameters.${i}.0]GeneratorSwitch`] === 'True' && v[`[Engine Parameters.${i}.0]IgnitionSwitch`] === '1'), `${f}.flt`); ok(v['[SimVars.0]SimOnGround'] === (f === 'runway' || f === 'taxi' ? 'True' : 'False'), `${f}.flt: ground`); }
  { const v = flt('apron'); ok(v['[LocalVars.0]EMB120_START'] === '1' && v['[Systems.0]BatterySwitch'] === 'False' && v['[Engine Parameters.1.0]Pct N1'] === '0' && v['[FuelSystem.0]Pump.1'] === 'False', 'apron.flt'); }
}
// 4. electrical system (10-eletrico.md): multi-bus topology, ties, inverters/XFER, EMERG, GEN/AUXG/RESET, BATT/EXT/APU
{
  const bv = (w, i) => w.V[`L:EMB120_ELEC_V_${i}`] ?? 0;
  // 4a. cold -> BATT -> EXT PWR -> APU GEN
  const c = world(); c.run(2);
  ok(bv(c, 1) === 0 && bv(c, 2) === 0 && bv(c, 6) === 0 && bv(c, 10) === 0 && bv(c, 9) === 0, 'cold: main/AC buses dead, back-up battery switched off');
  for (const q of ['CBUS', 'BUS1', 'BUS2', 'EMBUS', 'BATT', 'ESS115', 'ESS26', 'EMG115', 'EMG26']) ok(c.lit(q), `cold: ${q} lit`);
  c.click('SELECT', 'up'); c.click('TIE1'); c.click('TIE2'); c.click('INV1'); c.click('INV2'); c.run(1);
  ok(bv(c, 1) > 20 && bv(c, 2) > 20 && bv(c, 6) > 20 && bv(c, 10) > 20 && bv(c, 11) > 20, 'BATT + TIE + INV ON powers central, DC 1/2, emerg, AC');
  for (const q of ['CBUS', 'BUS1', 'BUS2', 'EMBUS', 'BATT', 'ESS115', 'EMG115', 'XFER']) ok(!c.lit(q), `BATT + TIE + INV ON: ${q} dark`);
  c.click('SELECT', 'down'); c.click('SELECT', 'down'); c.run(1);
  ok(bv(c, 1) === 0 && c.lit('CBUS'), 'EXT PWR without GPU keeps Central Bus dead');
  c.V['EXTERNAL POWER AVAILABLE:1'] = 1; c.run(1);
  ok(bv(c, 1) > 27 && bv(c, 2) > 27 && !c.lit('CBUS') && !c.lit('BUS1'), 'EXT PWR with GPU energizes buses at 28.5 V');
  c.click('SELECT', 'up'); c.run(1);   // OFF
  c.V['APU GENERATOR SWITCH:1'] = 1; c.V['APU PCT RPM'] = 100; c.run(1);
  ok(bv(c, 1) > 27 && !c.lit('CBUS') && !c.lit('BUS1') && !c.lit('BUS2'), 'APU GEN feeds Central and DC 1/2 with engines off');

  // 4a. engine 1 only cranking on an empty battery: the sim calls both generators active, but neither may carry a bus
  const k = world({ 'ELECTRICAL MASTER BATTERY:1': 1, 'ELECTRICAL BATTERY VOLTAGE:1': 20, 'GENERAL ENG GENERATOR ACTIVE:1': 1, 'GENERAL ENG GENERATOR ACTIVE:2': 1, 'GENERAL ENG STARTER ACTIVE:1': 1, 'TURB ENG N1:1': 22 }); k.run(1);
  ok(k.V['L:EMB120_GEN1_LINE'] === 0 && k.V['L:EMB120_GEN2_LINE'] === 0 && k.lit('GEN1') && k.lit('GEN2') && bv(k, 1) <= 20, 'cranking: no generator on its bus');
  k.V['GENERAL ENG STARTER ACTIVE:1'] = 0; k.V['TURB ENG N1:1'] = 62; k.run(1); ok(k.V['L:EMB120_GEN1_LINE'] === 1 && !k.lit('GEN1') && k.V['L:EMB120_GEN2_LINE'] === 0, 'ground idle: GEN 1 on, GEN 2 still off');
  // 4b. in flight: GEN 1 OFF + TIE 1 OPEN -> INV 2 auto-transfer; INV 1+2 OFF -> AC dead; EMERG + no aux generator -> XFER FAIL; AUXG/GEN RESET
  const f = world(running); f.run(2);
  for (const q of ['GEN1', 'GEN2', 'AUXG1', 'AUXG2', 'BUS1', 'BUS2', 'CBUS', 'EMBUS', 'BATT', 'INV1', 'INV2', 'ESS115', 'ESS26', 'EMG115', 'EMG26', 'XFER']) ok(!f.lit(q), `flight: ${q} dark`);
  f.V['GENERAL ENG GENERATOR ACTIVE:1'] = 0; f.run(1);
  ok(f.lit('GEN1') && !f.lit('BUS1') && bv(f, 2) > 27, 'GEN 1 OFF with TIE 1 closed: GEN1 lit, DC Bus 1 stays powered via tie');
  f.click('TIE1'); f.run(1);
  ok(f.lit('BUS1') && bv(f, 2) === 0 && !f.lit('INV1'), 'TIE 1 open with GEN 1 OFF: DC Bus 1 dead, INV 1 lives on DC Bus 2');
  f.click('TIE2'); f.V['GENERAL ENG GENERATOR ACTIVE:2'] = 0; f.run(1); ok(f.lit('BUS2') && f.lit('INV1'), 'DC Bus 2 dead: INV 1 INOP');
  ok(f.V['L:EMB120_BUS_INV2_ESS_CMD'] === 1 && !f.lit('ESS115') && !f.lit('XFER') && bv(f, 10) > 20, 'INV 2 auto-transfers to AC Essential');
  f.click('TIE2'); f.V['GENERAL ENG GENERATOR ACTIVE:2'] = 1; f.click('TIE1'); f.V['GENERAL ENG GENERATOR ACTIVE:1'] = 1; f.run(1);
  ok(!f.lit('BUS1') && !f.lit('INV1') && f.V['L:EMB120_BUS_INV1_CMD'] === 1, 'GEN 1 + TIE 1 restored');
  f.click('INV1'); f.click('INV2'); f.run(1);
  ok(bv(f, 10) === 0 && bv(f, 11) === 0, 'INV 1 & 2 OFF: AC Essential & Emergency buses drop to 0 V');
  for (const q of ['INV1', 'INV2', 'ESS115', 'ESS26', 'EMG115', 'EMG26']) ok(f.lit(q), `INV 1+2 OFF: ${q} lit`); ok(!f.lit('XFER'), 'TRANSFER FAIL is not about the inverters');
  f.click('INV1'); f.click('INV2'); f.run(1);
  f.click('EMERG_LID'); f.click('EMERG'); f.run(1);
  ok(f.V['L:EMB120_BUS_TIE1_CMD'] === 0 && f.V['L:EMB120_BUS_EM1_NORM_CMD'] === 0 && f.V['L:EMB120_BUS_EM2_NORM_CMD'] === 0 && f.V['L:EMB120_BUS_EM1_BATT_CMD'] === 1 && f.lit('CBUS') && f.lit('BATT') && bv(f, 6) > 20 && !f.lit('EMBUS'), 'EMERG isolates DC Bus 1 and keeps Emerg Bus 1 powered'); ok(!f.lit('XFER'), 'EMERG with aux generators: transferred');
  { const r = [f.V['PROP RPM:1'], f.V['PROP RPM:2']]; f.V['PROP RPM:1'] = f.V['PROP RPM:2'] = 500; f.run(1); ok(f.lit('XFER'), 'EMERG without aux generators: TRANSFER FAIL'); [f.V['PROP RPM:1'], f.V['PROP RPM:2']] = r; f.run(1); }
  f.click('EMERG_LID'); f.run(1);
  // one path at a time into the emergency network; the auxiliary bus lives on the auxiliary generators only
  ok(f.V['L:EMB120_BUS_EM2_NORM_CMD'] === 1 && f.V['L:EMB120_BUS_EM1_NORM_CMD'] === 0 && f.V['L:EMB120_BUS_EM1_BATT_CMD'] === 0, 'emergency buses from DC bus 2 alone');
  { const r = [f.V['PROP RPM:1'], f.V['PROP RPM:2']]; f.V['PROP RPM:1'] = f.V['PROP RPM:2'] = 500; f.run(1); ok(bv(f, 5) === 0 && bv(f, 4) > 27, 'no aux generator: AUX bus dead, DC bus 3 from DC bus 2'); [f.V['PROP RPM:1'], f.V['PROP RPM:2']] = r; f.run(1); ok(bv(f, 5) > 27, 'AUX bus back'); }
  // automatic emergency mode: both main generators lost for 2 s
  {
    const e = world({ ...running, 'ELECTRICAL MASTER BATTERY:1': 1, 'SIM ON GROUND': 0 }); e.run(2); const gens = (v) => { e.V['GENERAL ENG GENERATOR ACTIVE:1'] = e.V['GENERAL ENG GENERATOR ACTIVE:2'] = v; };
    gens(0); e.run(1.4); ok(!e.lit('BATT'), 'both generators lost: nothing before 2 s'); e.run(1.2);
    for (const q of ['BATT', 'CBUS', 'BUS1', 'BUS2', 'INV1']) ok(e.lit(q), `automatic emergency: ${q} lit`); for (const q of ['EMBUS', 'XFER', 'ESS115', 'EMG115']) ok(!e.lit(q), `automatic emergency with aux generators: ${q} dark`);
    ok(bv(e, 13) > 20 && bv(e, 14) > 20, 'primary navigation stays with an aux generator'); e.V['PROP RPM:1'] = e.V['PROP RPM:2'] = 500; e.run(1);
    ok(e.lit('XFER') && e.lit('ESS115') && !e.lit('EMG115') && !e.lit('EMBUS') && bv(e, 13) === 0 && bv(e, 14) === 0, 'battery alone: TRANSFER FAIL, AC essential and primary navigation lost');
    gens(1); e.run(3); ok(e.lit('BATT'), 'in flight it stays after the generators return'); e.click('GEN1', 'down'); e.click('GEN2', 'down'); e.run(1); ok(!e.lit('BATT'), 'both generator switches OFF: normal mode'); e.click('GEN1', 'up'); e.click('GEN2', 'up'); e.run(1); ok(!e.lit('CBUS') && !e.lit('BUS1'), 'and the generators take the buses');
  }
  f.V['L:EMB120_AUXG1_TRIP'] = 1; f.run(1); ok(f.lit('AUXG1'), 'AUXG1 trip lights AUX GEN OFF BUS');
  f.click('AUXG1', 'up'); f.run(1); ok(!f.lit('AUXG1'), 'AUXG1 RESET clears trip');
  f.V['L:EMB120_GEN1_TRIP'] = 1; f.run(1); ok(f.lit('GEN1'), 'GEN1 trip lights GEN 1 OFF BUS');
  f.click('GEN1', 'up'); f.run(1); ok(!f.lit('GEN1'), 'GEN1 RESET clears trip');
}
// 5. engine & fuel gauges: bands, limits and readouts
{
  const [t6, tq, nhRow, npRow, oil] = ENGINE.rows;
  const [, fqty] = FUEL.rows;
  ok(dialState(t6, 650, true) === 'normal' && dialState(t6, 808, true) === 'amber' && dialState(t6, 820, true) === 'red', 'T6 bands: 400-800 green, 800-816 amber, >816 red');
  ok(dialState(tq, 100, true) === 'normal' && dialState(tq, 105, true) === 'amber' && dialState(tq, 112, true) === 'red', 'Torque bands: 0-100 green, 100-110 amber, >110 red');
  ok(dialState(nhRow, 62, true) === 'normal' && dialState(nhRow, 100, true) === 'normal' && dialState(nhRow, 102, true) === 'red', 'NH bands: 62-100 green, >100 red');
  ok(npRow.bands.length === 1 && npRow.bands[0][0] === 50 && npRow.bands[0][1] === 100 && dialState(npRow, 101, true) === 'red', 'NP bands: 50-100 green, >100 red');
  ok(dialState(oil, 35, true) === 'red' && dialState(oil, 48, true) === 'amber' && dialState(oil, 60, true) === 'normal' && dialState(oil, 68, true) === 'amber' && dialState(oil, 72, true) === 'red', 'Oil pressure bands: <40 red, 40-55 amber, 55-65 green, 65-70 amber, >70 red');
  ok(oilTempColor(-45) === '#ff3030' && oilTempColor(20) === '#ffaa1e' && oilTempColor(72) === '#d8d4c8' && oilTempColor(108) === '#ffaa1e' && oilTempColor(118) === '#ff3030', 'Oil temp bands: <-40/>115 red, -40..45 & 100..115 amber, 45..100 normal');
  ok(dialState(fqty, 250, true) === 'amber' && dialState(fqty, 1200, true) === 'normal', 'Fuel qty low warning <300 lb');
  const w = world({ 'ENG TORQUE:1': 7272 });
  ok(Math.abs(readTorquePct(w.sim, 1) - 100) < 0.1, 'Torque fallback: 7272 lb.ft = 100 %');
}
// 6. alarm panel (18-anunciadores-master-caution.md): all 40 alarms individually + Master Warning/Caution ack cycle
{
  const nom = {
    ...running,
    'GENERAL ENG OIL PRESSURE:1': 60, 'GENERAL ENG OIL PRESSURE:2': 60, 'FUEL LEFT QUANTITY': 250, 'FUEL RIGHT QUANTITY': 250,
    'PRESSURIZATION CABIN ALTITUDE': 6000, 'PRESSURE ALTITUDE': 25000, 'AIRSPEED INDICATED': 240, 'PITOT HEAT': 1, 'G FORCE': 1,
    'GEAR LEFT POSITION': 0, 'GEAR CENTER POSITION': 0, 'GEAR RIGHT POSITION': 0, 'AUTOPILOT MASTER': 1,  'RADIO HEIGHT': 2500, 'GENERAL ENG THROTTLE LEVER POSITION:1': 70, 'GENERAL ENG THROTTLE LEVER POSITION:2': 70,
  };
  const w = world(nom); w.run(3);
  const tr = new AlarmTracker();
  let st = tr.step(w.sim, true);
  ok(tr.on.length === 0 && !st.mw && !st.mc, `cruise flight has 0 alarms (got ${tr.on.map((i) => ALARMS[i]?.[0] ?? 'voice')})`);

  // Cycle: pitot off lights PITOT + Master Caution; ack extinguishes Master Caution while PITOT stays lit; new warning lights Master Warning; restore resets ack
  w.V['PITOT HEAT'] = 0; w.run(0.5); st = tr.step(w.sim, true);
  const DE = ALARMS.findIndex(([n]) => n === 'DE-ICE'); ok(tr.on.includes(DE) && st.mc && !st.mw, 'PITOT off lights caution + MC');
  w.V['L:EMB120_MASTER_ACK'] = 10; st = tr.step(w.sim, true);
  ok(tr.on.includes(DE) && !st.mc, 'ack clears MC while PITOT alarm remains');
  w.V['ENG ON FIRE:1'] = 1; st = tr.step(w.sim, true);
  ok(tr.on.includes(0) && st.mw && !st.mc, 'new ENG 1 FIRE lights MW');
  w.V['ENG ON FIRE:1'] = 0; w.V['PITOT HEAT'] = 1; w.V['L:EMB120_SW_PIT1'] = 1; st = tr.step(w.sim, true);
  ok(tr.on.length === 0 && !st.mw && !st.mc, 'clearing faults extinguishes all alarms');

  { // EEC alarms: a fault, not the MAN position (that is the white MANUAL light)
    const e = world(running); e.run(2); e.V['L:EMB120_SW_EEC1'] = 0; e.run(1); const eec = () => ALARMS.find(([n]) => n === 'EEC')[1](e.sim);
    ok(e.lit('EEC1') && !eec(), 'EEC 1 in MAN: MANUAL light, no alarm');
  }
  { // crew oxygen of the left console
    const o = world(running); o.run(2); const psi = () => o.V['L:EMB120_OXY_PSI'], p0 = psi(); o.run(20); ok(psi() === p0, 'oxygen: nothing used with the mask off');
    o.V['L:EMB120_SW_O2_MASK'] = 1; o.V['L:EMB120_O2_FLOW'] = 1; o.run(40); ok(psi() < p0 - 5 && psi() > p0 - 15, `oxygen: mask on, full flow, 40 s: ${(p0 - psi()).toFixed(1)} psi`);
    o.V['L:EMB120_SW_O2_TEST'] = 1; o.run(1); ok(o.V['L:EMB120_O2_DIP'] === 150, 'oxygen: TEST dips the needle'); o.V['L:EMB120_SW_O2_TEST'] = 0; o.run(1); ok(o.V['L:EMB120_O2_DIP'] === 0, 'and it comes back');
  }
  // every alarm has a trigger, under its legend
  const cases = {
    'ENG 1|FIRE': { 'ENG ON FIRE:1': 1 }, 'ENG 2|FIRE': { 'ENG ON FIRE:2': 1 }, 'ATTITUDE|DISPLAY': { 'L:EMB120_ATT_FAIL': 1 }, 'EFIS|OVERHEAT': { 'L:EMB120_EFIS_OVHT': 1 },
    'OIL|PRESS 1': { 'GENERAL ENG OIL PRESSURE:1': 30 }, 'OIL|PRESS 2': { 'GENERAL ENG OIL PRESSURE:2': 30 }, 'CABIN|ALT': { 'PRESSURIZATION CABIN ALTITUDE': 12000 }, SMOKE: { 'L:EMB120_SMOKE_DET': 1 },
    'STEER|INOP': { 'L:EMB120_STEER_FAIL': 1 }, 'AIR COND': { 'L:EMB120_PACK_FAIL_1': 1 }, 'AHRS 1|TEST': { 'L:EMB120_AHRS1_TEST': 1 }, 'AHRS 2|TEST': { 'L:EMB120_AHRS2_TEST': 1 },
    FUEL: { 'FUEL RIGHT QUANTITY': 20 }, FLAP: { 'TRAILING EDGE FLAPS LEFT ANGLE': 15 }, 'L W/S|OVERHEAT': { 'L:EMB120_WSH_OVHT_1': 1 }, 'R W/S|OVERHEAT': { 'L:EMB120_WSH_OVHT_2': 1 },
    EEC: { 'L:EMB120_EEC_FAULT_2': 1 }, 'ICE|CONDITION': { 'L:EMB120_ICE_COND': 1 }, GEAR: { 'TRAILING EDGE FLAPS LEFT ANGLE': 25 }, 'CONTR|DISENG': { 'L:EMB120_CTL_DISENG': 1 }, 'DE-ICE': { 'L:EMB120_ICE_COND': 1 },
    RUDDER: { 'L:EMB120_RUD1_INOP': 1 }, HYD: { 'L:EMB120_HYD1_OVHT': 1 }, ELEC: { 'L:EMB120_GEN1_TRIP': 1 }, 'TRIM|FAIL': { 'ELEVATOR TRIM PCT': 98 }, 'DUCT|LEAK': { 'L:EMB120_DUCT_LEAK_1': 1 }, DOORS: { 'INTERACTIVE POINT OPEN:0': 50 },
    'AUTO PLT|FAIL': { 'L:EMB120_YD_FAIL': 1 }, 'AURAL|WARNING': { 'L:EMB120_ELEC_V_2': 0 }, 'CREW|OXY': { 'L:EMB120_OXY_PSI': 300 }, 'EMERG LT|NOT ARMED': { 'L:EMB120_SW_EMLT': 0 },
    'RUDDER|SPEED SW': { 'L:EMB120_RUD_SPD_SW': 1 }, APU: { 'L:EMB120_APU_OIL_FAIL': 1 }, 'ELEC BAY|OVERTEMP': { 'L:EMB120_EBAY_OVHT': 1 }, 'STALL|WARN': { 'STALL WARNING': 1 }, 'BATT|OVERHEAT': { 'L:EMB120_BATT_TEMP': 72 },
    'FIRE|APU': { 'APU ON FIRE DETECTED': 1 }, 'POWER|OFF': { 'L:EMB120_MAP_PWR_OFF': 1 }, BRAKES: { 'L:EMB120_SW_ASK_O': 0, 'GEAR HANDLE POSITION': 1 }, 'ADVANCED|S.W.S.': { 'L:EMB120_FLP_CTL_FAULT': 1 },
  };
  ok(ALARMS.length === 40 && new Set(ALARMS.map(([n]) => n)).size === 40, `40 alarms (${ALARMS.length})`);
  for (const [name, on] of ALARMS) {
    const t = world(nom); t.run(3); ok(!on(t.sim), `alarm ${name} on in cruise`); Object.assign(t.V, cases[name]); ok(cases[name] && on(t.sim), `alarm ${name} failed to trigger`);
  }
  // gear warning
  const g = world({ ...nom, 'RADIO HEIGHT': 1400, 'GENERAL ENG THROTTLE LEVER POSITION:1': 40, 'GENERAL ENG THROTTLE LEVER POSITION:2': 70 }); g.run(3);
  const gear = () => ALARMS.find(([n]) => n === 'GEAR')[1](g.sim);
  ok(gear(), 'GEAR: lever at 40 % below 1,500 ft'); g.V['RADIO HEIGHT'] = 1600; ok(!gear(), 'GEAR: lever warning inhibited above 1,500 ft');
  g.V['RADIO HEIGHT'] = 1400; g.V['GENERAL ENG THROTTLE LEVER POSITION:1'] = 60; ok(!gear(), 'GEAR: 60 % is fine with the EEC on'); g.V['L:EMB120_EEC_FAULT_1'] = 1; ok(gear(), 'GEAR: 60 % warns with the EEC off');
  g.V['L:EMB120_EEC_FAULT_1'] = 0; g.V['RADIO HEIGHT'] = 190; ok(!gear(), 'GEAR: level at 190 ft'); g.V['VERTICAL SPEED'] = -500; ok(gear(), 'GEAR: 190 ft in descent');
  { const h = world({ ...nom, 'RADIO HEIGHT': 1400, 'GEAR HANDLE POSITION': 1, 'AIRSPEED INDICATED': 140, 'GENERAL ENG THROTTLE LEVER POSITION:1': 40, 'GENERAL ENG THROTTLE LEVER POSITION:2': 70 }), on = () => ALARMS.find(([n]) => n === 'GEAR')[1](h.sim), tr = new AlarmTracker(); h.run(2); tr.step(h.sim, true); ok(on(), 'GEAR: slow with a lever back');
    h.V['RADIO HEIGHT'] = 3000; ok(!on(), 'GEAR: silent at 3,000 ft'); h.V['L:EMB120_CB_H27'] = 1; ok(on(), 'GEAR: without the radio altimeter, at any height'); h.V['L:EMB120_CB_H27'] = 0; h.V['RADIO HEIGHT'] = 1400;
    tr.step(h.sim, true); tr.ack(); tr.step(h.sim, true); ok(!tr.words.includes('LANDING GEAR'), 'lever warning can be cancelled'); h.V['TRAILING EDGE FLAPS LEFT ANGLE'] = 25; tr.step(h.sim, true); tr.ack(); const q = tr.step(h.sim, true); ok(tr.words.includes('LANDING GEAR') && !q.mw, 'flap past 17: light cancelled, voice goes on'); }
  // voices light MASTER WARNING without a legend
  const v = world({ ...nom, 'SIM ON GROUND': 1, 'GEAR LEFT POSITION': 100, 'GEAR CENTER POSITION': 100, 'GEAR RIGHT POSITION': 100, 'TURB ENG MAX TORQUE PERCENT:1': 70, 'BRAKE PARKING POSITION': 1, 'GENERAL ENG PROPELLER LEVER POSITION:1': 100, 'GENERAL ENG PROPELLER LEVER POSITION:2': 100 }); v.run(3);
  ok(new AlarmTracker().step(v.sim, true).mw, 'takeoff power with the parking brake: MASTER WARNING'); v.V['BRAKE PARKING POSITION'] = 0; v.V['TRAILING EDGE FLAPS LEFT ANGLE'] = 15; ok(!new AlarmTracker().step(v.sim, true).mw, 'brake off: quiet');
  // TAKE-OFF AURAL WARNING test before the start: engines off, trim out of the green band, flaps up, one power lever forward
  { const q = world({ ...nom, 'AIRSPEED INDICATED': 0, 'SIM ON GROUND': 1, 'GEAR LEFT POSITION': 100, 'GEAR CENTER POSITION': 100, 'GEAR RIGHT POSITION': 100, 'BRAKE PARKING POSITION': 1, 'ELEVATOR TRIM PCT': 60, 'TRAILING EDGE FLAPS LEFT ANGLE': 0,
      'GENERAL ENG COMBUSTION:1': 0, 'GENERAL ENG COMBUSTION:2': 0, 'TURB ENG MAX TORQUE PERCENT:1': 0, 'TURB ENG MAX TORQUE PERCENT:2': 0, 'GENERAL ENG THROTTLE LEVER POSITION:1': 80, 'GENERAL ENG THROTTLE LEVER POSITION:2': 20 }); q.run(2);
    const say = () => { const t = new AlarmTracker(); t.step(q.sim, true); return t.words.filter((x) => /^TAKEOFF/.test(x)).join(','); };
    ok(say() === 'TAKEOFF BRAKES,TAKEOFF TRIM,TAKEOFF FLAPS', `take-off warning with one lever forward, engines off (${say()})`); q.V['GENERAL ENG THROTTLE LEVER POSITION:1'] = 20; ok(say() === '', 'levers back: quiet'); }
}
// 7. Pacotes 4-6: starter 50% NH & 30s limit, EEC >103% trip, autofeather 0.5s/8s, dual hyd AUTO, 4 fuel pumps + crossfeed
{
  const s = world(); s.run(2);
  s.click('START1', 'up'); s.run(0.2); ok(s.V['GENERAL ENG STARTER:1'] === 1, 'starter engaged');
  s.V['TURB ENG N1:1'] = 51; s.run(0.4); ok(s.V['GENERAL ENG STARTER:1'] === 0, 'starter auto-cuts at 50% NH');
  s.V['TURB ENG N1:1'] = 15; s.click('START1', 'up'); s.run(31);
  ok(s.V['GENERAL ENG STARTER:1'] === 0 && s.V['L:EMB120_START_OVERTIME_1'] === 1, 'starter aborts after 30 s limit');

  const f = world(running); f.run(2);
  f.V['TURB ENG N1:1'] = 104; f.run(0.4); ok(f.V['L:EMB120_EEC_FAULT_1'] === 1 && f.lit('EEC1'), 'NH > 103% trips EEC 1 to MANUAL');

  // maintenance tests of the propellers, back-up battery and disconnect handles
  { const bv = (w, i) => w.V[`L:EMB120_ELEC_V_${i}`] ?? 0, gs = (w, n) => GSL_LIGHTS.filter(([t, , on]) => t === n && on(w.sim)).length, push = (w, id) => { w.V[`L:EMB120_SW_${id}_T`] = w.sim.now() / 1000; };
    const p = world({ ...running, 'PROP RPM:1': 1200, 'PROP RPM:2': 1200, 'PROP BETA:1': 20, 'PROP BETA:2': 20 }); p.run(3);
    ok(!p.V['L:EMB120_FTH_PUMP_1'], 'auxiliary feathering pump at rest'); push(p, 'PAUX1'); p.run(1); ok(p.V['L:EMB120_FTH_PUMP_1'] === 1 && !p.V['L:EMB120_FTH_PUMP_2'], 'PROP AUX PUMP 1 runs its own pump'); p.run(15); ok(p.V['L:EMB120_FTH_PUMP_1'] === 1, 'still running at 16 s'); p.run(6); ok(p.V['L:EMB120_FTH_PUMP_1'] === 0, 'stops after 20 s');
    push(p, 'NPOS2'); p.run(2); ok(p.V['L:EMB120_NP_DIP_2'] > 4 && !p.V['L:EMB120_NP_DIP_1'], 'NP OVERSPEED test lowers that Np'); p.run(6); ok(p.V['L:EMB120_NP_DIP_2'] === 0, 'and Np comes back');
    ok(!gs(p, 'BETA'), 'BETA dark at 20 deg'); push(p, 'SLPS1'); p.run(1); ok(!p.V['L:EMB120_NP_DIP_1'], 'no effect above 12.6 deg'); p.V['PROP BETA:1'] = 12; p.run(4); ok(gs(p, 'BETA') === 1, 'BETA at 12 deg, one side');
    push(p, 'SLPS1'); const seen = new Set(); for (let k = 0; k < 12; k++) { p.run(0.2); seen.add(gs(p, 'BETA')); } ok(seen.size === 2 && p.V['L:EMB120_NP_DIP_1'] > 0.5, 'SECONDARY LOW PITCH STOP: light cycles and Np dips'); p.V['L:EMB120_CB_C2'] = 1; p.run(4); ok(!gs(p, 'BETA'), 'breaker BETA 1 pulled');
    const b = world({ ...running }); b.run(3); ok(b.V['L:EMB120_SW_BKB'] === 1 && bv(b, 9) > 20 && !gs(b, 'ON'), 'BACK-UP BATT in ARM, horizon on emergency DC bus 1'); push(b, 'BKBT'); b.run(1); ok(gs(b, 'ON') === 1 && bv(b, 9) > 20, 'TEST: white light, horizon alive'); b.run(4); ok(!gs(b, 'ON'), 'TEST springs back');
    const d = world(); d.run(2); d.V['L:EMB120_SW_BKB'] = 1; d.run(2); ok(gs(d, 'ON') === 1 && bv(d, 9) > 20, 'no emergency bus: the battery feeds the horizon'); d.run(1810); ok(bv(d, 9) === 0 && !gs(d, 'ON'), 'flat after thirty minutes'); d.V['L:EMB120_SW_BKB'] = 0; d.run(1); ok(bv(d, 9) === 0, 'OFF');
    { // breakers of the nose compartment
      const V = (w, i) => w.V[`L:EMB120_ELEC_V_${i}`] ?? 0, set = (w, k, v) => { w.V[`L:EMB120_CB_NB${k}`] = v; w.run(1.5); }, door = (w) => w.V['L:EMB120_DOOR_PWR'];
      const b = world({ 'ELECTRICAL MASTER BATTERY:1': 1, 'ELECTRICAL BATTERY VOLTAGE:1': 24, 'SIM ON GROUND': 1 }); b.run(2); ok(V(b, 1) > 20 && V(b, 8) > 20 && door(b) === 1, 'nose breakers in: battery on the Central bus');
      set(b, 2, 1); ok(V(b, 1) < 1 && V(b, 8) > 20, 'BATT out: Central bus dead, hot bus alive'); set(b, 2, 0); ok(V(b, 1) > 20, 'BATT back in');
      set(b, 6, 1); ok(door(b) === 0, 'DOOR CNTOR BATT out: no door power'); b.V['L:EMB120_SW_EXT'] = 1; b.V['EXTERNAL POWER AVAILABLE:1'] = 1; b.run(3); ok(b.V['EXTERNAL POWER ON:1'] === 1 && door(b) === 1, 'external power feeds the door'); set(b, 1, 1); ok(door(b) === 0, 'DOOR EXT PWR out');
      set(b, 4, 1); ok(!b.V['EXTERNAL POWER ON:1'], 'EXT PWR CONTROL out: external power off line'); set(b, 6, 0); set(b, 5, 1); ok(V(b, 8) === 0 && door(b) === 0, 'HOT BATT BUS out');
      const f = world({ ...running, 'ELECTRICAL MASTER BATTERY:1': 1, 'ELECTRICAL BATTERY VOLTAGE:1': 24, 'SIM ON GROUND': 0 }); f.run(2); f.V['GENERAL ENG GENERATOR ACTIVE:1'] = f.V['GENERAL ENG GENERATOR ACTIVE:2'] = 0; f.V['L:EMB120_SW_AUXG1'] = f.V['L:EMB120_SW_AUXG2'] = 0; f.run(5);
      ok(f.V['L:EMB120_ELEC_EMERG'] === 1 && V(f, 6) > 20, 'emergency mode on the battery'); set(f, 3, 1); ok(V(f, 6) < 1, 'BATT EMER CNTOR out: emergency buses dead');
    }
    { // panel of the emergency power supply (PS-835) in the nose
      const eps = (w) => ['V', 'HEAT', 'HOT', 'CELLS'].map((k) => w.V[`L:EMB120_EPS_${k}`] ?? 0), on24 = (w) => { let n = 0, low = 99; push(w, 'EPST'); for (let k = 0; k < 24; k++) { w.run(0.2); const [v] = eps(w); if (v >= 24) n++; if (v) low = Math.min(low, v); } return [n, low]; };
      const u = world({ ...running, 'AMBIENT TEMPERATURE': 25 }); u.run(3); ok(eps(u)[0] >= 27 && !eps(u)[1], 'EPS: aircraft power on, charging, warm: heater off'); const k = world({ ...running, 'AMBIENT TEMPERATURE': 5 }); k.run(3); ok(eps(k)[1] === 1, 'EPS: heater on at 5 C');
      const h = world({ ...running, 'AMBIENT TEMPERATURE': 60 }); h.run(3); push(h, 'EPST'); h.run(1); ok(eps(h)[2] === 1 && !eps(h)[1], 'EPS: over 55 C, heater locked out even in TEST');
      const c = world({ 'AMBIENT TEMPERATURE': 25 }); c.run(2); c.V['L:EMB120_SW_BKB'] = 0; c.run(1); ok(eps(c).every((v) => !v), 'EPS: dark without power'); const [n, low] = on24(c); ok(n > 2 && n < 20 && low > 20 && eps(c)[1] === 1, 'EPS TEST, full: 24 VDC flashes, 20 VDC stays, heater on'); c.run(3); ok(eps(c).every((v) => !v), 'EPS: dark again');
      c.V['L:EMB120_SW_EPSC'] = 1; c.run(1); ok(!eps(c)[3], 'EPS: cell lamps wait for TEST'); push(c, 'EPST'); c.run(1); ok(eps(c)[3] === 1, 'EPS: cell lamps on'); c.run(6);
      c.V['L:EMB120_SW_BKB'] = 1; c.run(1200); c.V['L:EMB120_SW_BKB'] = 0; c.run(1); const [m, lo2] = on24(c); ok(m === 0 && lo2 > 20, 'EPS TEST at a third of charge: no 24 VDC'); c.run(2); c.V['L:EMB120_SW_BKB'] = 1; c.run(700); c.V['L:EMB120_SW_BKB'] = 0; c.run(1); on24(c); ok(eps(c)[0] < 20, 'EPS TEST, flat: 20 VDC out');
    }
    const dis = () => ALARMS.find(([n]) => n === 'CONTR|DISENG')[1](p.sim); ok(!dis(), 'controls joined'); p.V['L:EMB120_AIL_DISC'] = 1; p.run(1); ok(dis(), 'AIL DISC lights CONTR DISENG'); p.V['L:EMB120_AIL_DISC'] = 0; p.run(1); ok(!dis(), 'and out again');
  }

  // Autofeather 0.5s delay + 8s fail
  const af = world({ ...running, 'PROP AUTO FEATHER ARMED:1': 1, 'L:EMB120_SW_AFTHR': 1, 'TURB ENG MAX TORQUE PERCENT:1': 18, 'TURB ENG MAX TORQUE PERCENT:2': 82, 'GENERAL ENG THROTTLE LEVER POSITION:1': 80, 'GENERAL ENG THROTTLE LEVER POSITION:2': 80 });
  af.V['TURB ENG MAX TORQUE PERCENT:1'] = 80; af.run(2); af.V['L:EMB120_SW_AFTHR'] = 1; af.V['PROP AUTO FEATHER ARMED:1'] = 1; af.run(0.4); ok(af.lit('AFTHR'), 'auto feather armed at 80 %'); af.V['TURB ENG MAX TORQUE PERCENT:1'] = 18; af.run(0.2);
  const dials = new Dials(af.sim, ENGINE);
  const noop = { fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: 'left', textBaseline: 'middle', globalAlpha: 1, fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, stroke() {}, fill() {}, closePath() {}, fillText() {}, save() {}, restore() {}, translate() {}, rotate() {}, clip() {} };
  dials.draw(noop, 416, 1024); ok(!af.V['PROP FEATHER SWITCH:1'] && af.lit('AFTHR'), 'autofeather waits 0.5 s before feathering');
  af.tickMs(600); dials.draw(noop, 416, 1024);
  ok(af.V['PROP FEATHER SWITCH:1'] === 1 && !af.V['PROP FEATHER SWITCH:2'], 'autofeather feathers ONLY failed engine after 0.5 s'); ok(!af.lit('AFTHR'), 'ARMED goes out'); af.V['TURB ENG MAX TORQUE PERCENT:2'] = 10; af.run(2); ok(!af.V['PROP FEATHER SWITCH:2'], 'the other side is locked out');
  const nf = world({ ...running, 'TURB ENG MAX TORQUE PERCENT:1': 50, 'TURB ENG MAX TORQUE PERCENT:2': 80, 'GENERAL ENG THROTTLE LEVER POSITION:1': 80, 'GENERAL ENG THROTTLE LEVER POSITION:2': 80 }); nf.run(2); nf.V['L:EMB120_SW_AFTHR'] = 1; nf.run(7); ok(!nf.V['L:EMB120_AFTHR_FAIL'], 'no auto feather message yet at 7 s'); nf.run(2); ok(nf.V['L:EMB120_AFTHR_FAIL'] === 1, 'TAKEOFF AUTOFEATHER after 8 s');

  // Hyd AUTO < 1500 psi & fuel pumps + crossfeed
  const hf = world(); hf.run(2);
  hf.click('SELECT', 'up'); hf.click('TIE1'); hf.click('TIE2'); hf.run(1);   // BATT + TIES on so DC Bus 1/2 powered
  ok(hf.V['L:EMB120_HYD_GRN_PSI'] === 0 && hf.lit('HY1_LP'), 'cold BATT: Green hyd 0 psi, reservoir LOW PRESS lit');
  hf.click('HYD1', 'up'); hf.run(3);
  ok(hf.V['L:EMB120_HYD_GRN_PSI'] > 2000 && hf.lit('HY1_LP') && hf.lit('HY1_EP') === false, 'HYD1 AUTO builds pressure < 1500 psi');
  hf.click('PMP_LR', 'up'); hf.click('XFEED'); hf.run(1);
  ok(hf.V['FUELSYSTEM PUMP SWITCH:2'] === 1 && hf.V['FUELSYSTEM VALVE SWITCH:3'] === 1 && hf.lit('XFEED'), 'PMP_LR and XFEED wired to FUELSYSTEM');
}
// 8. Pacotes 7-14: APU, Pressurization/Packs, De-ice boot 60s cycle, Fire/SMKDET, Lights, Rudder >120 kt, Stall pusher
{
  const w = world({ ...running, 'PRESSURE ALTITUDE': 25000, 'PRESSURIZATION CABIN ALTITUDE': 5000, 'AIRSPEED INDICATED': 220, 'G FORCE': 1 }); w.run(2);
  ok(w.V['L:EMB120_RUD_GRN_DIS'] === 1, 'rudder green disconnected > 120 KIAS');
  w.click('BLD1', 'down'); w.click('BLD1', 'down'); w.run(0.5);
  ok(w.lit('PACK1') && w.lit('BCL1'), 'closing BLEED 1 with PACK 1 ON triggers PACK FAIL');
  w.click('PACK1', 'down'); w.click('PACK1', 'down'); w.click('PACK2', 'down'); w.click('PACK2', 'down');
  w.run(12);
  ok(w.V['L:EMB120_CAB_ALT'] > 10000 && ALARMS.find(([n]) => n === 'CABIN|ALT')[1](w.sim), `both packs OFF climbs cabin > 10,000 ft (${w.V['L:EMB120_CAB_ALT']})`);

  // rudder and flap computer
  { const r = world({ ...running, 'AIRSPEED INDICATED': 100 }); r.run(3); ok(!r.lit('RUD_G') && !r.lit('RUD_B'), 'rudder quiet at 100 kt'); r.V['TURB ENG N1:1'] = 0; r.V['PROP RPM:1'] = 0; r.V['L:EMB120_SW_HYD1'] = 0; r.run(9); ok(r.lit('RUD_G') && !r.lit('RUD_B'), 'green lost below 120 kt: INOP'); r.V['AIRSPEED INDICATED'] = 180; ok(!r.lit('RUD_G'), 'green lost above 120 kt: no light');
    r.V['L:EMB120_SW_FLPBIT_T'] = r.sim.now() / 1000; ok(r.lit('FLP_CTL'), 'BIT running: CONTROL FAULT on'); r.tickMs(4000); ok(r.lit('FLP_CTL'), 'END OF BIT: CONTROL FAULT on'); r.tickMs(20000); ok(r.lit('FLP_CTL'), 'END OF BIT stays until RST'); r.V['L:EMB120_SW_FLPBIT_T'] = 0; ok(!r.lit('FLP_CTL'), 'RST ends the BIT'); }
  {   // flap override
    const f = world({ ...running, 'TRAILING EDGE FLAPS LEFT ANGLE': 15, 'TRAILING EDGE FLAPS RIGHT ANGLE': 15, 'FLAPS HANDLE INDEX': 1 }), O = () => f.V['L:EMB120_FLP_O'], I = () => f.V['L:EMB120_FLP_I'];
    f.run(3); ok(O() === 15 && !f.lit('FLP_CTL'), 'flap pairs follow the lever'); f.click('FLPOVR_O', 'down'); f.run(2); ok(O() === 15 && f.V['L:EMB120_SW_FLPOVR_LID'] === 1, 'lid shut: the click only opens it');
    f.click('FLPOVR_O', 'down'); f.run(2); ok(O() > 17 && O() < 21 && I() === 15 && f.lit('FLP_CTL'), `override moves only its pair (${O()})`); f.V['TRAILING EDGE FLAPS LEFT ANGLE'] = f.V['TRAILING EDGE FLAPS RIGHT ANGLE'] = 25; f.run(1); ok(O() < 21 && I() === 25, 'the pair no longer follows the lever');
    f.V['L:EMB120_FLP_OVR_RST'] = 1; f.run(4); ok(O() === 25 && !f.lit('FLP_CTL') && f.V['L:EMB120_FLP_OVR_SHOW'] === 0, 'RST gives the pair back');
  }
  w.click('LETMR', 'up'); w.run(7);
  ok(w.V['L:EMB120_BOOT_STAGE'] === 2 && w.lit('LE4') && !w.lit('LE0') && !w.lit('LE7'), 'de-ice boots: second step after 6 s, NORMAL lit, no amber light');
  w.run(20); ok(w.V['L:EMB120_BOOT_STAGE'] === 0 && w.lit('LE4'), 'boots flat after the four steps, NORMAL still lit');
  w.click('MON'); w.run(1); ok(w.lit('MON') && !w.lit('LE4') && !w.lit('LE0'), 'MONITOR test: INOP alone first'); w.run(2); ok(w.lit('MON') && w.lit('LE0') && w.lit('PRP_L') && w.lit('WS_F1'), 'then every deicing light'); w.run(2.5); ok(!w.lit('MON') && !w.lit('LE4'), 'then dark'); w.run(3); ok(w.lit('LE4') && !w.lit('LE0'), 'and back to normal');

  w.V['L:EMB120_SW_SMKDET'] = 5; w.run(0.5);
  ok(w.V['L:EMB120_FIRE_TEST'] === 1 && w.lit('APU_FIRE') && ALARMS[0][1](w.sim), 'SMKDET test lights fire warnings');

  w.click('ALARM', 'down'); w.run(0.4); ok(brightness(w.sim) === 0.45, 'ALARM DIM sets 0.45');
  w.V['AIRSPEED INDICATED'] = 110; w.V['STALL WARNING'] = 1; w.run(0.4);
  ok(w.V['L:EMB120_STALL_PUSHER'] === 1, 'stall pusher triggers < 153 KIAS');
  w.V['AIRSPEED INDICATED'] = 180; w.run(0.4);
  ok(w.V['L:EMB120_STALL_PUSHER'] === 0, 'stall pusher inhibited > 173 KIAS');
}
{ const l = world({ ...running }); l.run(1); ok(['L', 'R'].every((k) => l.V[`L:EMB120_LT_PANEL_${k}`] === 1 && ['FLOOD', 'CHART', 'MAP'].every((n) => l.V[`L:EMB120_LT_${n}_${k}`] === 0)), 'glareshield dimmers: PANEL bright, the others off'); }
// APU MASTER: ON does not start, START springs back, OFF stops; service hatches; fuel totalizer; air conditioning switches
{
  const w = world({ 'SIM ON GROUND': 1, 'ELECTRICAL MASTER BATTERY:1': 1 }), go = (k) => { ok(w.rpn(APU_MASTER[k]).length === 0, `APU_MASTER.${k}`); w.run(0.2); }, at = () => w.rpn(APU_MASTER.state)[0]; w.run(2); ok(at() === 0, 'APU MASTER OFF');
  go('up'); ok(at() === 50 && !w.V['APU SWITCH'] && !w.lit('APU_FSOV'), 'first click: ON, no start, fuel valve open'); go('up'); ok(at() === 100 && w.V['APU SWITCH'] === 1, 'second click: START'); w.run(1); ok(at() === 50, 'springs back to ON');
  const n = w.log.filter((x) => x.startsWith('APU_STARTER')).length; go('up'); ok(w.log.filter((x) => x.startsWith('APU_STARTER')).length === n, 'START with the APU on does nothing'); go('down'); ok(at() === 0 && !w.V['APU SWITCH'], 'OFF stops it');
}
{ const w = world(running); w.run(2); ok(!w.lit('DR_SVC'), 'SERVICE dark'); for (const k of ['FUEL_HATCH', 'ADAPTER_HATCH']) { w.V[`L:EMB120_${k}`] = 1; w.run(0.4); ok(w.lit('DR_SVC') && ALARMS.find(([n]) => n === 'DOORS')[1](w.sim), `${k} open: SERVICE and DOORS`); w.V[`L:EMB120_${k}`] = 0; w.run(0.4); ok(!w.lit('DR_SVC'), `${k} shut`); } }
{
  const U = (i) => `GENERAL ENG FUEL USED SINCE START:${i}`, w = world({ ...running, 'FUEL LEFT QUANTITY': 200, 'FUEL RIGHT QUANTITY': 200, 'FUEL WEIGHT PER GALLON': 6.7, [U(1)]: 50, [U(2)]: 50 }), show = () => totalizer(w.sim).join(' ');
  w.run(2); ok(show() === 'Fr 2680', `starts as the indicators: ${show()}`); w.V[U(1)] += 60; w.V[U(2)] += 45; w.run(1); ok(show() === 'Fr 2570', `remaining: ${show()}`); w.V['L:EMB120_TOT_FR_ON'] = 0; ok(show() === 'FU 100', `used: ${show()}`);
  const pull = (secs) => { w.V['L:EMB120_TOT_PULL_T'] = w.sim.get('E:SIMULATION TIME'); w.run(secs); w.V['L:EMB120_TOT_PULL_T'] = 0; w.run(0.4); };
  pull(1); ok(show() === 'FU 100', 'a short pull sets nothing'); pull(3.6); ok(show() === 'FU 0', 'held 3 s in FU: zero'); w.V['L:EMB120_TOT_FR_ON'] = 1; ok(show() === 'Fr 2570', 'and FR kept'); pull(3.6); ok(show() === 'Fr 2680', 'held in FR: the indicators');
  w.V[U(1)] = 0; w.run(1); ok(show() === 'Fr 2680', 'counter of the sim back at zero: nothing moves'); ok(totalizerOn(w.sim), 'on'); w.V['L:EMB120_CB_F33'] = 1; ok(!totalizerOn(w.sim), 'F33 out: dark');
}
{
  const w = world(running); w.run(2); ok(w.at('TMODE1') === 100 && w.at('TMODE2') === 100 && w.at('GASP') === 50 && w.at('WSDEF') === 0 && w.at('RAM') === 0, 'air conditioning at load: AUTO, AUTO, AUTO, OFF, CLOSE');
  w.V['L:EMB120_SW_TEMP2'] = 100; w.click('TMODE2', 'down'); w.run(200); let hot = 0; for (let i = 0; i < 60; i++) { w.run(5); hot += w.lit('DOH2') ? 1 : 0; } ok(hot > 0, 'cabin MAN full hot: overheats'); w.click('TMODE2', 'down'); w.run(900); ok(!w.lit('DOH2') && Math.abs(w.temps()[1] - 23.85) < 0.3, `CAB AT: mild, no overheat (${w.temps()[1]})`);
  w.V['AMBIENT TEMPERATURE'] = -10; w.click('RAM'); w.run(3000); ok(w.temps()[0] < 11, `RAM AIR open: packs off (${w.temps()})`);
}
{ const [t6, , , np] = ENGINE.rows, [ff] = FUEL.rows; ok(t6.min === 200 && t6.max === 1200 && np.min === 30 && np.max === 130 && ff.min === 0 && ff.max === 1200, 'scales of T6, NP and FUEL FLOW'); }
// 9. APU panel, AHRS alignment and autopilot disengagement
{
  const a = world({ 'SIM ON GROUND': 1 }); a.run(2); a.click('SELECT', 'up'); a.click('TIE1'); a.click('TIE2'); a.click('INV1'); a.click('INV2'); a.run(1);
  a.V['L:EMB120_APU_MASTER'] = 1; a.V['APU SWITCH'] = 1; a.V['APU PCT RPM'] = 40; a.run(1);
  for (const q of ['APU_START', 'APU_OIL', 'APU_GEN', 'APU_BLD']) ok(a.lit(q), `APU at 40 %: ${q}`); ok(!a.lit('APU_FSOV'), 'fuel valve open');
  a.V['APU PCT RPM'] = 100; a.V['APU GENERATOR SWITCH:1'] = 1; a.run(1); for (const q of ['APU_START', 'APU_OIL', 'APU_GEN']) ok(!a.lit(q), `APU running: ${q} off`); ok(a.lit('APU_ABLE'), 'ABLE');
  a.V['APU ON FIRE DETECTED'] = 1; a.run(0.4); ok(a.V['APU SWITCH'] === 0, 'fire on the ground stops the APU'); a.V['APU ON FIRE DETECTED'] = 0;
  a.V['L:EMB120_APU_MASTER'] = 0; a.run(15); ok(a.lit('APU_FSOV') && a.lit('APU_BLD'), 'CLOSED lights after master OFF'); a.run(8); ok(!a.lit('APU_FSOV') && !a.lit('APU_BLD'), 'and dark after 20 s');
  ok(a.V['L:EMB120_AHRS1_ALIGN'] > 0.3 && a.V['L:EMB120_AHRS1_ALIGN'] < 0.8, `AHRS aligning (${a.V['L:EMB120_AHRS1_ALIGN']})`); a.run(50); ok(a.V['L:EMB120_AHRS1_ALIGN'] === 0 && a.V['L:EMB120_AHRS2_ALIGN'] === 0, 'AHRS aligned after 70 s');
  const p = world({ ...running, 'AUTOPILOT MASTER': 1 }); p.run(3); ok(p.V['L:EMB120_AHRS1_ALIGN'] === 0 && p.V['AUTOPILOT MASTER'] === 1, 'flight with engines running: aligned, AP stays');
  p.V['PLANE BANK DEGREES'] = 40; p.run(1); ok(p.V['AUTOPILOT MASTER'] === 1, '40 deg: AP stays'); p.V['PLANE BANK DEGREES'] = -48; p.run(1);
  const al = () => ALARMS.find(([n]) => n === 'AUTO PLT|FAIL')[1](p.sim); ok(p.V['AUTOPILOT MASTER'] === 0 && p.V['L:EMB120_AP_DISC_ALERT'] === 1 && al(), 'past 45 deg: AP off, DIS and alarm'); p.run(8); ok(p.V['L:EMB120_AP_DISC_ALERT'] === 0 && !al(), 'over after 7 s');
  p.V['PLANE BANK DEGREES'] = 0; p.V['AUTOPILOT MASTER'] = 1; p.run(1); p.V['AUTOPILOT MASTER'] = 0; p.run(1); ok(p.V['L:EMB120_AP_DISC_ALERT'] === 1 && !al(), "the pilot's own disconnect is no failure");
}
// 10. circuit breakers, aural warning and test buttons (0.8.15)
{
  const { LIST } = await import('./lib/breaker-nodes.mjs'), { breakerIds, GATE, DARK } = await import(pathToFileURL(join(root, 'instruments/src/breakers.ts'))), all = new Set(LIST.map((b) => b.id));
  ok(LIST.length === 271 && breakerIds().length === 271 && breakerIds().every((i) => all.has(i)), `breakers of the panel and of the logic agree (${LIST.length}, ${breakerIds().length})`);
  for (const [k, q] of [...Object.entries(GATE), ...Object.entries(DARK)]) for (const e of q) for (const i of e.split('+')) ok(all.has(i), `${k}: no breaker ${i}`);
  const T = (...ids) => ids.reduce((V, i) => ({ ...V, [`L:EMB120_CB_${i}`]: 1 }), {}), w = world(running); w.run(3); const pull = (i, v = 1) => { w.V[`L:EMB120_CB_${i}`] = v; w.run(1); };
  { const r = world({ ...running, ...T('J5', 'A19') }); r.run(1); ok(!r.V['L:EMB120_CB_J5'] && !r.V['L:EMB120_CB_A19'], 'a new flight starts with every breaker in'); }
  w.V['L:EMB120_SW_PMP_LF'] = 2; w.run(1); const pump = () => w.V['FUELSYSTEM PUMP SWITCH:1']; ok(w.V['L:EMB120_SW_PMP_LF'] > 0 && pump() === 1, 'left front fuel pump on'); pull('E22'); ok(!pump() && w.V['L:EMB120_SW_PMP_LF'] > 0, 'its control breaker stops the pump, the lever stays'); pull('E22', 0); ok(pump() === 1, 'reset: the pump runs again');
  ok(w.V['PITOT HEAT'], 'pitot heat on'); ok(!w.lit('PIT1'), 'no pitot light'); pull('B12'); ok(w.lit('PIT1'), 'heater breaker: PITOT 1 light'); pull('B13'); ok(!w.lit('PIT1'), 'and dark without the indication breaker'); pull('B12', 0); pull('B13', 0);
  ok(w.V['L:EMB120_GEN1_LINE'] === 1, 'generator 1 on line'); pull('G5'); ok(!w.V['L:EMB120_GEN1_LINE'], 'GCU breaker takes generator 1 off'); pull('G5', 0); ok(w.V['L:EMB120_GEN1_LINE'] === 1, 'and back');
  w.V['AUTOPILOT MASTER'] = 1; pull('D23'); ok(w.V['AUTOPILOT MASTER'] === 1, 'the flight guidance system not in use out: the autopilot stays'); pull('D20'); ok(!w.V['AUTOPILOT MASTER'], 'the one in use out: the autopilot goes'); pull('D20', 0); pull('D23', 0);
  { const a = world({ 'SIM ON GROUND': 1 }); a.run(2); a.click('SELECT', 'up'); a.run(1); a.V['APU SWITCH'] = 1; a.V['APU PCT RPM'] = 100; a.run(1); ok(a.V['APU SWITCH'] === 1, 'APU runs'); a.V['L:EMB120_CB_C14'] = 1; a.run(1); ok(!a.V['APU SWITCH'], 'APU control unit breaker stops it'); }
  // test buttons
  const now = () => w.sim.now() / 1000, gsl = (n) => GSL_LIGHTS.filter(([t, , on]) => t === n && on(w.sim)).length, alarm = (n) => ALARMS.find(([k]) => k === n)[1](w.sim); w.run(3);
  ok(GSL_LIGHTS.length === 24 && GSL_LIGHTS[23][0] === 'ON', `23 cells on the glareshield and the light of BACK-UP BATT (${GSL_LIGHTS.length})`); ok(!gsl('FIRE|ENG/WW') && !gsl('CLOSED'), 'fire panel dark');
  w.V['L:EMB120_SW_FIRETEST_T'] = now(); w.run(0.4); ok(gsl('FIRE|ENG/WW') === 2 && gsl('FIRE|PIPE ZONE') === 2 && gsl('DET|INOP') === 4 && gsl('CLOSED') === 4 && alarm('ENG 1|FIRE') && alarm('FIRE|APU') && ['APU_FIRE', 'APU_DET', 'APU_BTL', 'APU_ABLE'].every(w.lit), 'fire test: engines and APU');
  w.run(3); ok(!gsl('FIRE|ENG/WW') && !alarm('ENG 1|FIRE') && !w.lit('APU_DET'), 'fire test over'); w.V['L:EMB120_FIRE_HANDLE_1'] = 1; w.run(0.4); ok(gsl('CLOSED') === 2, 'fire handle 1: its two CLOSED lights'); w.V['L:EMB120_FIRE_HANDLE_1'] = 0; w.run(0.4);
  w.V['L:EMB120_SW_BAGTEST_T'] = now(); w.run(0.4); ok(gsl('EXT') === 1 && alarm('SMOKE'), 'baggage smoke test'); w.run(3); ok(!alarm('SMOKE'), 'over');
  w.V['L:EMB120_SW_STLT1_T'] = now(); w.run(0.4); ok(!w.V['L:EMB120_SND_SHAKER'] && alarm('STALL|WARN'), 'stall warning test: the light first'); w.run(2.6); ok(w.V['L:EMB120_SND_SHAKER'] === 1, 'shaker after 2.5 s'); w.run(2); ok(!w.V['L:EMB120_SND_SHAKER'] && w.V['L:EMB120_STALL_TEST'] === 3, 'then the voice'); w.run(1.4); ok(w.V['L:EMB120_STALL_TEST'] === 4, 'then the pusher'); w.run(2); ok(!w.V['L:EMB120_STALL_TEST'] && !alarm('STALL|WARN'), 'over'); pull('D29'); pull('D30'); w.V['STALL WARNING'] = 1; w.run(0.4); ok(!w.V['L:EMB120_SND_SHAKER'] && alarm('STALL|WARN'), 'no shaker without its breakers'); w.V['STALL WARNING'] = 0;
  { // power-up: quiet, 'Aural unit OK' 5.2 s after the battery relay, the first alarm after 7.1 s; nothing when the flight starts with power on, nor after a cut under 1 s
    const L = {}; let ms = 0; const s = { now: () => ms, get: () => 0, setL: (k, v) => { L[k.slice(11)] = v; } }, go = (a, sec, on, words = [], amber = false) => { const seen = []; for (const end = ms + sec * 1000; ms < end; ms += 100) { a.step(s, on, words, amber && !seen.length, false); seen.push([ms, L.VOICE, L.WARN, L.CHIME]); } return seen; };
    const a = new Aural(); ok(!go(a, 9, true).some((q) => q[1]), 'aural power-up: silent when loaded with power on'); go(a, 3, false); const t0 = ms, r = go(a, 7, true, ['OIL'], true), v = r.filter((q) => q[1] === 19);
    ok(v.length && v[0][0] - t0 === 5200 && !r.some((q) => q[2] || q[3] || (q[1] && q[1] !== 19)), "aural power-up: 'Aural unit OK' at 5.2 s and no alarm before"); ok(go(a, 1, true, ['OIL']).some((q) => q[2]), 'aural power-up: the alarm follows'); go(a, 8, true); go(a, 0.5, false); ok(!go(a, 8, true).some((q) => q[1]), 'aural power-up: a short cut does not restart it');
  }
  // aural warning
  const L = {}; let ms = 0; const s = { now: () => ms, get: () => 0, setL: (k, v) => { L[k.slice(11)] = v; } }, a = new Aural(), step = (d, words = [], amber = false, cancel = false, on = true) => { ms += d; a.step(s, on, words, amber, cancel); };
  step(50, [], true); ok(L.CHIME === 1 && !L.WARN, 'amber: one chime'); step(700); ok(!L.CHIME, 'once');
  step(50, ['OIL', 'DOORS']); ok(L.WARN === 1 && !L.VOICE, 'red: three tones first'); step(1700, ['OIL', 'DOORS']); ok(!L.WARN && L.VOICE === 2, 'then its word'); step(3600, ['OIL', 'DOORS']); step(1700, ['OIL', 'DOORS']); ok(L.VOICE === 9, 'the next alarm in the next turn');
  step(50, ['FIRE', 'OIL']); ok(L.FIRE === 1 && !L.WARN && !L.VOICE, 'fire goes first'); step(2200, ['FIRE', 'OIL']); ok(!L.FIRE && L.VOICE === 1, 'then FIRE'); step(50, [], false, true); ok(L.BEEP === 1 && !L.VOICE && !L.FIRE, 'ALARM CANCEL: a beep and silence'); step(400); ok(!L.BEEP, 'beep over');
  step(50, ['FIRE'], false, false, false); ok(!L.FIRE && !L.VOICE, 'no power, no sound');
  { // voices of gpws.ts: each case is a flight of its own, stepped 10 times a second; `said` = the words in order
    const fly = (name, want, secs, at, { dh = 0, busy = false, on = true, not = [] } = {}) => { const X = {}, said = []; let ms = 5000; const base = { 'GEAR LEFT POSITION': 100, 'GEAR CENTER POSITION': 100, 'GEAR RIGHT POSITION': 100, 'TRAILING EDGE FLAPS LEFT ANGLE': 45, 'AIRSPEED INDICATED': 120, 'AIRSPEED TRUE': 125, 'GROUND VELOCITY': 125, 'VERTICAL SPEED': -600 };
        const G = new Gpws(), q = { now: () => ms, get: (n) => ({ ...base, ...at((ms - 5000) / 1000) })[n] ?? 0, setL: (k, v) => { X[k.slice(11)] = v; if (v > 0) said.push(k === 'EMB120_SND_GPWS' ? GPWS_WORDS[v - 1] : k.slice(11)); } }; for (let i = 0; i < secs * 10; i++) { G.step(q, on, dh, busy); ms += 100; }
        ok(want.length ? want.every((w) => said.includes(w)) && not.every((w) => !said.includes(w)) : !said.length, `${name}: said ${said.join(', ') || 'nothing'}`); return said; };
    const ils = (h0, v = 600, more = {}) => (t) => { const ra = Math.max(0, h0 - (v / 60) * t); return { 'RADIO HEIGHT': ra, 'INDICATED ALTITUDE': ra + 1000, 'VERTICAL SPEED': ra > 0 ? -v : 0, 'SIM ON GROUND': ra <= 0 ? 1 : 0, ...more }; };
    const all = fly('normal approach to a decision height of 200 ft', ['ONE THOUSAND', 'FIVE HUNDRED', 'APPROACHING MINIMUMS', 'MINIMUMS', 'ONE HUNDRED', 'FIFTY', 'FORTY', 'THIRTY', 'TWENTY', 'TEN'], 130, ils(1200), { dh: 200, not: ['SINK RATE', 'PULL UP', 'TERRAIN', 'TOO LOW GEAR', 'TOO LOW FLAPS', 'TOO LOW TERRAIN', 'DONT SINK', 'GLIDESLOPE', 'BANK ANGLE', 'WINDSHEAR', 'STALL'] }); ok(all.indexOf('APPROACHING MINIMUMS') < all.indexOf('MINIMUMS') && all.length === 10, 'each call once, in order');
    fly('steep at 600 ft', ['SINK RATE'], 2, ils(600, 2200), { not: ['PULL UP'] }); fly('steeper', ['PULL UP'], 2, ils(600, 3500));
    fly('gear up on approach', ['TOO LOW GEAR'], 60, ils(1100, 700, { 'GEAR LEFT POSITION': 0 })); fly('no flap', ['TOO LOW FLAPS'], 90, ils(1100, 700, { 'TRAILING EDGE FLAPS LEFT ANGLE': 0 }), { not: ['TOO LOW GEAR'] });
    fly('sinking after takeoff', ['DONT SINK'], 60, (t) => { const h = t < 2 ? 0 : t < 30 ? (t - 2) * 20 : 560 - (t - 30) * 8; return { 'RADIO HEIGHT': h, 'INDICATED ALTITUDE': 1000 + h, 'SIM ON GROUND': t < 2 ? 1 : 0, 'VERTICAL SPEED': t < 30 ? 1200 : -480, 'GEAR LEFT POSITION': 0, 'TRAILING EDGE FLAPS LEFT ANGLE': 15 }; }, { not: ['TOO LOW GEAR'] });
    fly('normal takeoff', [], 60, (t) => { const h = t < 2 ? 0 : (t - 2) * 25; return { 'RADIO HEIGHT': h, 'INDICATED ALTITUDE': 1000 + h, 'SIM ON GROUND': t < 2 ? 1 : 0, 'VERTICAL SPEED': 1500, 'GEAR LEFT POSITION': 0, 'TRAILING EDGE FLAPS LEFT ANGLE': 15 }; });
    fly('under the glide path', ['GLIDESLOPE'], 10, ils(700, 600, { 'NAV HAS GLIDE SLOPE:1': 1, 'NAV GSI:1': 100 })); fly('over the glide path', ['FIVE HUNDRED'], 30, ils(700, 600, { 'NAV HAS GLIDE SLOPE:1': 1, 'NAV GSI:1': -100 }), { not: ['GLIDESLOPE'] });
    fly('45 degrees of bank', ['BANK ANGLE'], 4, () => ({ 'RADIO HEIGHT': 1800, 'INDICATED ALTITUDE': 3000, 'VERTICAL SPEED': 0, 'PLANE BANK DEGREES': 45 }));
    fly('rising ground', ['TERRAIN'], 25, (t) => ({ 'RADIO HEIGHT': Math.max(100, 1900 - t * 75), 'INDICATED ALTITUDE': 4000, 'VERTICAL SPEED': 0, 'GEAR LEFT POSITION': 0, 'TRAILING EDGE FLAPS LEFT ANGLE': 0, 'AIRSPEED INDICATED': 200 }));
    { const wind = (kt, heading = 0) => ({ 'RADIO HEIGHT': 700, 'INDICATED ALTITUDE': 2000, 'VERTICAL SPEED': 0, 'AIRSPEED TRUE': 125, 'AMBIENT WIND DIRECTION': 0, 'AMBIENT WIND VELOCITY': kt, 'PLANE HEADING DEGREES TRUE': heading });
      fly('head wind lost: 30 kt in 6 s', ['WINDSHEAR'], 12, (t) => wind(40 - Math.min(30, Math.max(0, t - 3) * 5))); fly('steady wind', [], 12, () => wind(30));
      fly('one gust of 10 kt', [], 20, (t) => wind(t > 8 && t < 11 ? 20 : 30)); fly('turn in strong wind', [], 60, (t) => wind(45, t * 3)); fly('new weather: 30 kt in one frame', [], 12, (t) => wind(t < 5 ? 40 : 10)); }
    fly('stall', ['STALL'], 3, () => ({ 'RADIO HEIGHT': 3000, 'INDICATED ALTITUDE': 5000, 'VERTICAL SPEED': 0, 'STALL WARNING': 1 })); fly('stall, unit dead', [], 3, () => ({ 'RADIO HEIGHT': 3000, 'STALL WARNING': 1 }), { on: false });
    fly('a red alarm speaks: no call-outs', [], 60, ils(1100), { busy: true });
    const lvl = (f) => (t) => ({ 'RADIO HEIGHT': 9000, 'VERTICAL SPEED': 1500, 'AUTOPILOT ALTITUDE LOCK VAR': 12000, 'GEAR LEFT POSITION': 0, 'TRAILING EDGE FLAPS LEFT ANGLE': 0, ...f(t) });
    ok(fly('climb to 12,000 ft', ['ALTALERT'], 100, lvl((t) => ({ 'INDICATED ALTITUDE': Math.min(12000, 10000 + t * 25) }))).length === 1, 'one tone, 1,000 ft before'); ok(fly('leaving it', ['ALTALERT'], 60, lvl((t) => ({ 'INDICATED ALTITUDE': 12000 - Math.max(0, t - 5) * 20 }))).length >= 1, 'and 250 ft off');
    fly('autopilot off', ['APDISC'], 6, lvl((t) => ({ 'INDICATED ALTITUDE': 12000, 'VERTICAL SPEED': 0, 'AUTOPILOT MASTER': t < 3 ? 1 : 0, 'L:EMB120_AP_DISC_ALERT': t >= 3 ? 1 : 0 }))); fly('SYNC pressed', [], 6, lvl((t) => ({ 'INDICATED ALTITUDE': 12000, 'VERTICAL SPEED': 0, 'AUTOPILOT MASTER': t < 3 ? 1 : 0, 'L:EMB120_AP_DISC_ALERT': t >= 3 ? 1 : 0, 'L:EMB120_AP_SYNC': t >= 3 ? 1 : 0 })));
  }
}
// 11. performance, alerts and tests by the manuals (0.8.30)
{
  const M = (w, i = 1) => w.V[`GENERAL ENG MIXTURE LEVER POSITION:${i}`], T = (w, id, dn = 0) => { w.V[`L:EMB120_SW_${id}_T`] = w.sim.now() / 1000; w.V[`L:EMB120_SW_${id}_DN`] = dn; }, L = (w, k) => w.V[`L:EMB120_${k}`];
  const idle = { ...running, 'SIM ON GROUND': 1, 'TURB ENG N1:1': 62, 'TURB ENG N1:2': 62, 'PROP RPM:1': 780, 'PROP RPM:2': 780, 'GENERAL ENG MIXTURE LEVER POSITION:1': 100, 'GENERAL ENG MIXTURE LEVER POSITION:2': 100, 'GENERAL ENG PROPELLER LEVER POSITION:1': 100, 'GENERAL ENG PROPELLER LEVER POSITION:2': 100 };
  { const w = world(idle); w.run(20); ok(M(w) > 90, `EEC: Np 60 % with the condition lever at MAX, idle goes up (${M(w)})`); w.V['PROP RPM:1'] = 13 * 72; w.run(40); ok(Math.abs(M(w) - 50) < 4 && M(w, 2) > 90, `EEC: and comes back above 65 % (${M(w)}, ${M(w, 2)})`);
    w.V['GENERAL ENG PROPELLER LEVER POSITION:2'] = 40; w.run(40); ok(Math.abs(M(w, 2) - 50) < 4, `EEC: 50 % is enough below MAX (${M(w, 2)})`); const n = w.log.length; w.run(20); ok(w.log.length === n, `EEC: settled, no more events (${w.log.slice(n, n + 3)})`);
    w.V['L:EMB120_SW_EEC1'] = 0; w.run(3); ok(M(w) < 12 && L(w, 'EEC_OFF_1') === 1 && w.lit('EEC1') && !w.lit('EEC2'), `EEC MAN: lower idle and light (${M(w)})`); w.V['TURB ENG N1:1'] = 54; w.V['L:EMB120_SW_EEC1'] = 1; w.run(3); ok(L(w, 'EEC_OFF_1') === 1, 'EEC: at 54 % NH it does not take over'); w.V['TURB ENG N1:1'] = 57; w.run(3); ok(!L(w, 'EEC_OFF_1') && M(w) >= 49, 'EEC: from 56 % NH it does');
    w.V['GENERAL ENG MIXTURE LEVER POSITION:1'] = 0; w.run(5); ok(M(w) === 0, 'EEC: a shut fuel lever is never opened'); }
  { const w = world({ ...running, 'PROP RPM:2': 1240 }); w.run(2); w.V['L:EMB120_SW_PSYNC'] = 1; w.run(3); const ev = () => w.log.filter((q) => /SYNC/.test(q)).length; ok(!ev(), 'synchrophaser: 3 % apart, does not catch'); w.V['PROP RPM:2'] = 1215; w.run(1); ok(ev() === 1, `within 2.5 % it does (${ev()})`); }
  { const w = world({ ...running, 'GEAR RIGHT POSITION': 0, 'AIRSPEED INDICATED': 150, 'L:EMB120_ELEC_V_3': 28 }); w.run(2); ok(!L(w, 'LOWSPD') && !L(w, 'ICE_COND'), 'low speed alarm quiet without ice'); w.V['STRUCTURAL ICE PCT'] = 2; w.run(1); ok(L(w, 'ICE_COND') === 1 && L(w, 'LOWSPD') === 1 && L(w, 'SND_LOWSPD') === 1, 'ice at 150 kt: light and buzzer');
    w.V['L:EMB120_MASTER_ACK'] = 9; w.run(1); ok(L(w, 'LOWSPD') === 1 && !L(w, 'SND_LOWSPD'), 'ALARM CANCEL stops the buzzer only'); w.V['AIRSPEED INDICATED'] = 175; w.run(1); ok(!L(w, 'LOWSPD'), 'off above 160 kt'); w.run(62); ok(!L(w, 'ICE_COND'), 'ice signal gone after 60 s'); w.V['AIRSPEED INDICATED'] = 150; w.run(1); ok(!L(w, 'LOWSPD'), 'no ice, no alarm');
    T(w, 'LSTEST', 1); w.run(5); ok(L(w, 'LOWSPD') === 1 && L(w, 'SND_LOWSPD') === 1, 'TEST held: light and buzzer'); w.V['L:EMB120_SW_LSTEST_DN'] = 0; w.V['L:EMB120_SW_LSTEST_T'] = 0; w.run(0.4); ok(!L(w, 'LOWSPD') && !L(w, 'SND_LOWSPD'), 'released: off'); }
  { const w = world({ ...running, 'BLEED AIR APU': 1, 'APU SWITCH': 1, 'APU PCT RPM': 60, 'SIM ON GROUND': 1 }); w.run(2); w.V['L:EMB120_APU_MASTER'] = 1; w.V['APU PCT RPM'] = 100; w.run(1); ok(!L(w, 'APU_READY'), 'APU not ready yet'); w.run(5); ok(L(w, 'APU_READY') === 1 && w.lit('APU_BLD'), `APU ready; engine bleed has priority (${['L:EMB120_APU_READY', 'L:EMB120_APU_PNL', 'L:EMB120_SW_BLD1', 'BLEED AIR APU', 'APU SWITCH', 'L:EMB120_BLEED_OVHT_1'].map((k) => w.V[k])})`); w.V['GENERAL ENG COMBUSTION:1'] = 0; w.run(1); ok(!w.lit('APU_BLD'), 'left engine off: APU bleed open');
    w.V['L:EMB120_APU_EGT'] = 740; w.run(8); ok(w.V['APU SWITCH'] === 1, 'APU hot 8 s: still on'); w.run(4); ok(!w.V['APU SWITCH'], 'after 10 s it shuts down'); }
  { const w = world({ ...running, 'BLEED AIR APU': 1, 'APU SWITCH': 1, 'APU PCT RPM': 100 }); w.run(5); T(w, 'FIRETEST', 1); w.run(9); ok(w.V['APU SWITCH'] === 1 && L(w, 'FIRE_TEST') === 1, 'fire TEST held 9 s'); w.run(3); ok(!w.V['APU SWITCH'], 'over 10 s the APU goes'); }
  { const w = world(running); w.run(3); w.V['L:EMB120_PACK_FAIL_1'] = 1; w.run(20); ok(w.lit('PACK1'), 'pack failure stays'); w.V['L:EMB120_SW_PACK1'] = 0; w.run(1); ok(!L(w, 'PACK_FAIL_1'), 'its selector at OFF resets it');
    w.V['L:EMB120_SW_PRSYS'] = 1; w.V['L:EMB120_SW_PRMAN'] = 1; const n = w.log.length; w.run(2); ok(w.log.slice(n).filter((q) => /ALT_INC/.test(q)).length >= 3, 'MAN and UP: cabin altitude goes up'); w.V['L:EMB120_SW_PRMAN'] = 0; w.V['L:EMB120_SW_PRSYS'] = 2; w.run(1); ok(w.V['PRESSURIZATION DUMP SWITCH'] === 1, 'DUMP opens'); w.V['PRESSURIZATION CABIN ALTITUDE'] = 13500; w.run(1); ok(!w.V['PRESSURIZATION DUMP SWITCH'], 'and stops at 13,000 ft of cabin'); }
  { const w = world(running); w.run(3); const t0 = L(w, 'BATT_TEMP'); T(w, 'BATTT', 1); w.run(7); ok(L(w, 'BATT_TEMP') > 70, `battery TEST: ${t0} to ${L(w, 'BATT_TEMP')}`); w.V['L:EMB120_SW_BATTT_DN'] = 0; w.V['L:EMB120_SW_BATTT_T'] = 0; w.run(6); ok(Math.abs(L(w, 'BATT_TEMP') - t0) < 1, 'and back'); }
  { const w = world(running); w.run(3); let up = 0, was = 0; const count = (secs) => { up = 0; for (let i = 0; i < secs * 5; i++) { w.run(0.2); const v = L(w, 'SND_HILO') || 0; if (v && !was) up++; was = v; } return up; }; T(w, 'CABCALL'); ok(count(6) === 1, `CAB: one hi-lo (${up})`); T(w, 'ATDCALL'); ok(count(6) === 2, `ATDT CALL: two (${up})`); }
  { const w = world(running); w.run(2); w.V['L:EMB120_SW_PRTMR'] = 2; const seen = []; for (let i = 0; i < 60; i++) { w.run(1); const k = L(w, 'PROP_ICE_STEP'); if (seen.at(-1) !== k) seen.push(k); } ok(seen.join('') === '12340', `propeller deicing goes round the blades (${seen})`); }
  { const snd = (v) => { const w = world({ ...running, 'SIM ON GROUND': 0, ...v }); w.run(1); return w.V['L:EMB120_SND_VMO']; }, A = 'AIRSPEED INDICATED', H = 'PRESSURE ALTITUDE';
    ok(snd({ [A]: 255, [H]: 5000 }) === 1 && !snd({ [A]: 248, [H]: 5000 }) && !snd({ [A]: 265, [H]: 9000 }) && snd({ [A]: 276, [H]: 9000 }) === 1 && snd({ [A]: 200, [H]: 9000, 'OVERSPEED WARNING': 1 }) === 1, 'VMO chime: 250 kt below 8,000 ft, 272 above'); }
  { const C = 'GENERAL ENG PROPELLER LEVER POSITION:1', w = world({ ...running, [C]: 100, 'GENERAL ENG THROTTLE LEVER POSITION:1': 50 }); w.run(5); ok(w.V[C] === 100, 'overspeed governor quiet at 92 %'); w.V['PROP RPM:1'] = 13 * 104; w.run(1.2); const a = w.V[C]; ok(a < 97 && a > 80 && L(w, 'OVSPD_1') === 1, `104 % Np: more pitch (${a})`); w.V['PROP RPM:1'] = 13 * 109; w.run(6); ok(Math.abs(w.V[C] - 70) < 1, `109 %: as far as it goes (${w.V[C]})`);
    w.V['PROP RPM:1'] = 13 * 99; w.run(20); ok(Math.abs(w.V[C] - 100) < 0.5, `and back (${w.V[C]})`); w.V['PROP RPM:1'] = 13 * 104; w.run(1.2); w.V['PROP RPM:1'] = 13 * 99; w.V[C] = 40; w.run(10); ok(w.V[C] === 40, 'a lever moved by the pilot stays'); w.V['GENERAL ENG THROTTLE LEVER POSITION:1'] = -10; w.V['PROP RPM:1'] = 13 * 106; w.run(3); ok(w.V[C] === 40, 'below FLT IDLE it is out'); }
  { const w = world({ ...running, 'SIM ON GROUND': 1, 'PRESSURIZATION CABIN ALTITUDE': 2000 }); w.run(3); ok(L(w, 'CAB_ALT') === 2000, 'cabin at field elevation'); w.V['GENERAL ENG THROTTLE LEVER POSITION:1'] = 80; w.run(20); ok(Math.abs(L(w, 'CAB_ALT') - 1850) < 5 && Math.abs(L(w, 'CAB_PRE_RATE') + 450) < 5, `pre-pressurization at 450 fpm (${L(w, 'CAB_ALT')}, ${L(w, 'CAB_PRE_RATE')})`); w.run(40); ok(L(w, 'CAB_ALT') === 1700, 'to 300 ft below the field');
    w.V['SIM ON GROUND'] = 0; w.run(14); ok(L(w, 'CAB_ALT') === 1700, 'held for 15 s after rotation'); w.run(16); ok(Math.abs(L(w, 'CAB_ALT') - 1863) < 15, `then up at 650 (${L(w, 'CAB_ALT')})`); w.run(20); ok(L(w, 'CAB_ALT') === 2000, 'and over'); }
  { const w = world(running); w.run(30); ok(!w.lit('DOH1'), 'no duct overheat in AUTO'); w.V['L:EMB120_SW_TEMP1'] = 100; w.run(300); ok(!w.lit('DOH1'), 'nor in AUTO full hot'); w.V['L:EMB120_SW_TMODE1'] = 0; w.run(100); let hot = 0; for (let i = 0; i < 60; i++) { w.run(5); hot += w.lit('DOH1') ? 1 : 0; } ok(hot > 3 && hot < 57, `MAN full hot: DUCT OVERHEAT comes and goes (${hot} of 60)`); w.V['L:EMB120_SW_TEMP1'] = 50; w.run(60); ok(!w.lit('DOH1') && !w.lit('DOH2'), 'knob back: gone'); }
  { const w = world(running); w.run(5); ok(L(w, 'HYD_GRN_PSI') > 2900, 'green system up'); w.V['L:EMB120_SW_HYD1'] = 0; w.V['L:EMB120_FIRE_HANDLE_1'] = 1; w.run(15); ok(L(w, 'HYD_GRN_PSI') < 100 && w.lit('HY1_MP') && L(w, 'HYD_BLU_PSI') > 2900, `fire handle 1 cuts the green system (${L(w, 'HYD_GRN_PSI')})`); }
  // brakes: TEST buttons, accumulator, anti-skid
  { const w = world({ ...running, 'SIM ON GROUND': 1, 'GEAR HANDLE POSITION': 1 }), B = (v) => { w.V['BRAKE LEFT POSITION'] = w.V['BRAKE RIGHT POSITION'] = v; }, four = () => ['BRK_LO', 'BRK_LI', 'BRK_RI', 'BRK_RO'].map((k) => +w.lit(k)).join('');
    const press = (id) => w.rpn(hold(id).down), leave = (id) => w.rpn(hold(id).up);
    w.run(6); B(100); ok(four() === '0000', 'pedals alone light nothing'); press('BRKT_O'); ok(four() === '1001', `OUTBD held: the outer two (${four()})`); w.run(12); ok(four() === '1001', 'and for as long as it is held'); leave('BRKT_O'); ok(four() === '0000', 'let go: out');
    press('BRKT_O'); w.run(0.2); leave('BRKT_O'); w.run(1); press('BRKT_I'); w.run(0.2); leave('BRKT_I'); w.run(2); ok(four() === '1111', `one click on each: the four (${four()})`); B(20); ok(four() === '0000', '20 % pedal is 240 psi'); B(26); ok(four() === '1111', '26 % is 312'); w.V['BRAKE LEFT POSITION'] = 0; ok(four() === '0011', `right pedal alone (${four()})`); B(100); w.run(11); ok(four() === '0000', 'over 10 s after the clicks');
    w.V['L:EMB120_SW_HYD1'] = 0; w.V['L:EMB120_FIRE_HANDLE_1'] = 1; w.run(20); press('BRKT_O'); press('BRKT_I'); ok(four() === '0110', `no green system: the inner two only (${four()})`); }
  { const w = world({ ...running, 'GEAR HANDLE POSITION': 1 }), pull = () => { w.V['BRAKE PARKING POSITION'] = 1; w.run(1); w.V['BRAKE PARKING POSITION'] = 0; w.run(1); }; w.run(5); ok(!w.lit('PARK_LP') && L(w, 'BRK_ACC_PSI') > 2900, 'accumulator charged');
    w.V['BRAKE PARKING POSITION'] = 1; w.run(0.4); ok(L(w, 'PARK_BRK_PSI') === 1300, 'parking brake at 1,300 psi'); w.V['BRAKE PARKING POSITION'] = 0; w.run(20); ok(L(w, 'PARK_BRK_PSI') === 0 && L(w, 'BRK_ACC_PSI') > 2900, 'released; the blue system charges it again');
    w.V['L:EMB120_SW_HYD2'] = 0; w.V['L:EMB120_FIRE_HANDLE_2'] = 1; w.run(30); ok(L(w, 'HYD_BLU_PSI') < 100 && !w.lit('PARK_LP'), 'blue system lost: the accumulator holds'); let n = 0; while (!w.lit('PARK_LP') && n < 30) { pull(); n++; } ok(n >= 8 && n <= 10, `LOW PRESS after ${n} applications`); }
  { const w = world({ ...running, 'GEAR HANDLE POSITION': 1 }); w.run(5); ok(!w.lit('ASK_O') && !w.lit('ASK_I'), 'anti-skid on'); w.V['L:EMB120_CB_B29'] = 1; ok(w.lit('ASK_O') && !w.lit('ASK_I'), 'OUTBD breaker'); w.V['L:EMB120_CB_B29'] = 0; w.V['L:EMB120_ELEC_V_3'] = 0; ok(w.lit('ASK_I') && !w.lit('ASK_O'), 'DC bus 2 dead: INBD INOP'); w.V['GEAR HANDLE POSITION'] = 0; ok(!w.lit('ASK_I'), 'gear up: dark'); }
  { const w = world({ ...running, 'FUEL LEFT QUANTITY': 1, 'FUEL RIGHT QUANTITY': 200, 'FUEL TOTAL QUANTITY WEIGHT': 1300 }); w.run(5); const n = w.log.length; w.run(30); const k = w.log.slice(n).filter((q) => /PUMP_TOGGLE [12]$/.test(q)).length; ok(k >= 8 && k <= 24, `low pressure: the pumps in AUT cycle (${k} events in 30 s)`); w.V['L:EMB120_SW_PMP_LF'] = 2; w.run(3); const m = w.log.length; w.run(20); ok(!w.log.slice(m).some((q) => /PUMP_TOGGLE 1$/.test(q)), 'at ON it stays on'); }
  { const X = {}, G = new Gpws(), said = []; let ms = 50000; const q = { now: () => ms, get: (n) => ({ 'E:SIMULATION TIME': ms / 1000, 'SIM ON GROUND': 1, 'L:EMB120_SW_GPWST_T': 50.5, 'L:EMB120_SW_GPWST_DN': 1 })[n] ?? 0, setL: (k, v) => { X[k.slice(7)] = v; if (k === 'EMB120_SND_GPWS' && v > 0) said.push(GPWS_WORDS[v - 1]); } }, go = (s) => { for (let i = 0; i < s * 10; i++) { G.step(q, true, 0, false); ms += 100; } };
    go(1); ok(X.GS_LT === 1 && !X.GPWS_LT, 'GPWS TEST: BELOW G/S first'); go(8); ok(!X.GS_LT && X.GPWS_LT === 1, 'then GPWS'); ok(said[0] === 'GLIDESLOPE' && said.filter((q) => q === 'GLIDESLOPE').length === 1 && said.filter((q) => q === 'PULL UP').length >= 2, `GPWS TEST says ${said.join(', ')}`); }
}
// gear keys with B25 out: only the lever moves
{ const w = world({ ...running, 'GEAR HANDLE POSITION': 0 }); let heard = null; w.sim.onKey = (names, f) => { if (names.includes('GEAR_TOGGLE')) heard = f; }; w.run(1); const L = () => w.V['L:EMB120_GEAR_LEVER'];
  heard('GEAR_TOGGLE'); ok(L() === undefined, 'gear key: nothing of ours with B25 in'); w.V['L:EMB120_CB_B25'] = 1; heard('GEAR_TOGGLE'); ok(L() === 1, 'gear key toggles the lever'); heard('GEAR_DOWN'); ok(L() === 1, 'GEAR_DOWN again keeps it down'); heard('GEAR_UP'); ok(L() === 0, 'GEAR_UP lifts it'); heard('GEAR_DOWN'); w.V['SIM ON GROUND'] = 1; heard('GEAR_TOGGLE'); ok(L() === 1, 'latched on the ground'); }
// breakers that used to cut only part of their system, or nothing
{ const w = world({ ...running, 'CABIN SEATBELTS ALERT SWITCH': 1, 'RUDDER TRIM PCT': 20, 'NOSEWHEEL MAX STEERING ANGLE': 50 }), CB = (id, v) => { w.V[`L:EMB120_CB_${id}`] = v; }, wr = []; w.sim.setA = (n, u, v) => { wr.push(n); w.V[n] = v; }; w.run(5);
  const I = (i) => w.V[`TURB ENG IGNITION SWITCH EX1:${i}`], T = () => w.V['RUDDER TRIM PCT'], K = () => w.V['L:EMB120_RUDTRIM_KEPT'], N = 'NOSEWHEEL MAX STEERING ANGLE', F = (i) => w.V[`PROP FEATHER SWITCH:${i}`] || 0;
  ok(!wr.length && I(1) === 1 && T() === 20 && w.at('BELTS') === 100, `nothing touched with every breaker in (${wr})`);
  for (const i of [1, 2]) { const b = `D${11 + i}`; CB(b, 1); w.run(1); ok(I(i) === 0 && w.at(`IGN${i}`) === 50 && I(3 - i) > 0, `${b}: ignition ${i} dead, lever at AUTO`); w.click(`IGN${i}`, 'up'); w.run(2); ok(I(i) === 0 && w.at(`IGN${i}`) === 100, `${b}: the lever moves alone`); w.sim.key(`TURBINE_IGNITION_SWITCH_SET${i}`, 1); w.run(2); ok(I(i) === 0 && w.at(`IGN${i}`) === 50, `${b}: a key moves the lever only`); w.click(`IGN${i}`, 'up'); CB(b, 0); w.run(1); ok(I(i) === 2 && w.at(`IGN${i}`) === 100, `${b} in: ignition as the lever says`); }
  const S = 'CABIN SEATBELTS ALERT SWITCH'; CB('A33', 1); w.run(2); ok(!w.V[S] && w.at('BELTS') === 100, 'A33: belts sign out, lever stays'); CB('A33', 0); w.run(2); ok(w.V[S] === 1, 'A33 in: sign back'); w.click('BELTS'); w.run(2); ok(!w.V[S] && w.at('BELTS') === 0, 'belts switch'); w.sim.key('CABIN_SEATBELTS_ALERT_SWITCH_TOGGLE'); w.run(2); ok(w.V[S] === 1 && w.at('BELTS') === 100, 'belts key moves the lever');
  for (const i of [1, 2]) { CB(`C${6 + i}`, 1); w.V[`L:EMB120_SW_FTHR${i}`] = 1; w.run(2); ok(!F(i) && !w.V[`L:EMB120_FTH_PUMP_${i}`], `C${6 + i}: no electrical feathering ${i}`); w.V[`L:EMB120_FIRE_HANDLE_${i}`] = 1; w.run(2); ok(!F(i), `C${6 + i}: nor by the fire handle`); w.V[`L:EMB120_FIRE_HANDLE_${i}`] = 0; CB(`C${6 + i}`, 0); w.run(2); ok(F(i) === 1, `C${6 + i} in: feathers`); w.V[`L:EMB120_SW_FTHR${i}`] = 0; w.run(2); }
  for (const i of [1, 2]) { const push = () => { w.V[`L:EMB120_SW_NPOS${i}_T`] = w.sim.now() / 1000; w.run(1); return w.V[`L:EMB120_NP_DIP_${i}`]; }; CB(`E${10 + i}`, 1); ok(push() === 0, `E${10 + i}: test ${i} dead`); w.run(4); CB(`E${10 + i}`, 0); ok(push() > 3, `E${10 + i} in: test works`); w.run(5); }
  CB('B34', 1); w.run(2); ok(w.V[N] < 1, 'B34: nose wheel held'); CB('B34', 0); w.run(2); ok(w.V[N] === 50, 'B34 in: 50 deg again');
  CB('F16', 1); w.run(3); ok(T() === 20 && w.lit('RUD_G') && !w.lit('RUD_B'), 'F16 alone: blue side carries on'); CB('F17', 1); w.run(3); ok(T() === 0 && K() === 20 && w.lit('RUD_B'), 'F16 and F17: no trim, wheel stays'); w.V['RUDDER TRIM PCT'] = 5; w.run(3); ok(T() === 0 && K() === 25, 'wheel turned meanwhile'); CB('F17', 0); w.run(3); ok(T() === 25 && K() === 0, 'one back: trim as the wheel');
  CB('F16', 0); const n = wr.length; w.run(10); ok(wr.length === n, 'and quiet'); }
{ const w = world(); w.run(2); w.V['L:EMB120_SW_BKB'] = 1; w.run(2); ok(w.V['L:EMB120_ELEC_V_9'] > 20, 'back-up battery feeds the horizon'); w.V['L:EMB120_CB_G11'] = 1; w.run(2); ok(w.V['L:EMB120_ELEC_V_9'] === 0 && !w.V['L:EMB120_BKB_LIT'], 'G11: it does not'); }
// emergency lights, ELT and yoke clocks: the clicks as they stand in the cockpit's XML (tools/finish/func53.py)
{ const xml = readFileSync(join(root, 'PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/model/EMB120ER_INTERIOR.xml'), 'utf8'), press = (w, n) => { const m = new RegExp(`Node="${n}">[^]*?<LEFT_SINGLE_CODE>([^<]*)<`).exec(xml); ok(m && w.rpn(m[1]).length === 0, `click ${n}`); };
  const e = world(running), L = () => e.V['L:EMB120_EMLT_LIT'], sw = (v) => { e.V['L:EMB120_SW_EMLT'] = v; }; e.run(5); ok(!L() && e.V['L:EMB120_SW_EMLT'] === 1, 'armed and dark with power'); sw(2); e.run(1); ok(L() === 1, 'EMERG LT ON'); sw(0); e.run(1); ok(!L(), 'OFF');
  sw(1); for (const k of ['ELECTRICAL MASTER BATTERY:1', 'GENERAL ENG GENERATOR ACTIVE:1', 'GENERAL ENG GENERATOR ACTIVE:2', 'GENERAL ENG MASTER ALTERNATOR:1', 'GENERAL ENG MASTER ALTERNATOR:2']) e.V[k] = 0; e.run(0.6); ok(!L(), 'not in the first second'); e.run(3); ok(e.V['L:EMB120_ELEC_V_6'] < 18 && L() === 1, 'ARM: on when the emergency bus dies');
  e.run(16 * 60); ok(L() === 1, 'still on after 16 minutes'); e.run(80); ok(!L(), 'packs flat after 17'); const c = world(); c.run(5); ok(!c.V['L:EMB120_EMLT_LIT'], 'cold and dark: OFF');
  const t = world(running), TX = () => t.V['L:EMB120_ELT_TX']; t.run(12); ok(!TX(), 'ELT quiet'); press(t, 'ELT_SW_HIT'); t.run(1); ok(!TX() && t.V['L:EMB120_ELT_LID'] === 1, 'guard first'); press(t, 'ELT_SW_HIT'); t.run(1); ok(TX() === 1, 'ELT ON transmits'); press(t, 'ELT_LID_HIT'); t.run(1); ok(!TX() && !t.V['L:EMB120_ELT_LID'], 'the guard puts it back to ARM');
  t.V['ACCELERATION BODY Z'] = -100; t.run(1); ok(!TX(), '3 G: quiet'); t.V['ACCELERATION BODY Z'] = -200; t.run(0.4); t.V['ACCELERATION BODY Z'] = 0; t.run(5); ok(TX() === 1, '6 G starts it, and it goes on'); press(t, 'ELT_LID_HIT'); press(t, 'ELT_SW_HIT'); t.run(1); press(t, 'ELT_SW_HIT'); t.run(1); ok(!TX(), 'ON and ARM: reset');
  const k = world({ ...running, 'E:ZULU TIME': 45720, 'E:ZULU MONTH OF YEAR': 12, 'E:ZULU DAY OF MONTH': 31 }), T = (q = 'L') => chrono(k.sim, q); k.run(2); ok(T()[0] === '12:42', `clock ${T()[0]}`); press(k, 'YK_L_CHR_STSP'); ok(T()[0] === '12 31', 'date'); k.run(2); ok(T()[0] === '12:42', 'and the time again');
  press(k, 'YK_L_CHR_MODE'); ok(T()[0] === '00:00' && T()[2] && !T('R')[2], 'timer, on the left only'); press(k, 'YK_L_CHR_STSP'); k.run(65); ok(Math.abs(T()[1] - 65) < 0.3 && T()[0].replace(' ', ':') === '01:05', `65 s: ${T()[0]}`); press(k, 'YK_L_CHR_STSP'); k.run(20); ok(T()[0] === '01:05', 'stopped'); press(k, 'YK_L_CHR_STSP'); k.run(10); ok(Math.abs(T()[1] - 75) < 0.5, 'goes on');
  k.run(3600); ok(T()[0].replace(' ', ':') === '01:01', `hours: ${T()[0]}`); press(k, 'YK_L_CHR_RST'); k.run(3); ok(T()[0] === '00:00' && T()[1] === 0, 'RST'); press(k, 'YK_L_CHR_MODE'); ok(T()[0] === '12:42', 'clock again'); }
console.log(fails ? `${fails} failures` : `overhead: ${Object.keys(SWITCH_LOGIC).length} switches, ${OVH_LIGHTS.length} lights, all checks passed`); process.exit(fails ? 1 : 0);
