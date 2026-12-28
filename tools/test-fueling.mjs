// Runs the fueling panel (fuel-logic.mjs) through the RPN of test-fueling's own small interpreter: MAN, AUTO, DEFUEL, guards, power, hatch. Usage: node tools/test-fueling.mjs
import * as FP from './fuel-logic.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } }, FULL = 430;
function world(o = {}) {
  let now = 1000; const V = { 'L:EMB120_FUEL_HATCH': 1, 'SIM ON GROUND': 1, 'L:EMB120_ELEC_V_2': 28, 'L:EMB120_ELEC_V_3': 28, 'FUEL WEIGHT PER GALLON': 6.7, 'FUELSYSTEM TANK QUANTITY:1': 100, 'FUELSYSTEM TANK QUANTITY:2': 100, ...o };
  const rpn = (code) => {
    const tk = code.match(/\([^)]*\)|if\{|els\{|\S+/g), st = []; let i = 0; const pop = () => { if (!st.length) throw new Error(`stack empty: ${code}`); return st.pop(); };
    const skip = () => { let d = 1; while (d) { const t = tk[i++]; if (t === undefined) throw new Error('no closing brace'); if (/\{$/.test(t)) d++; else if (t === '}') d--; } };
    const F = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b, min: Math.min, max: Math.max, and: (a, b) => +(!!a && !!b), or: (a, b) => +(!!a || !!b), '>': (a, b) => +(a > b), '<': (a, b) => +(a < b) };
    const block = (top) => { for (;;) { const t = tk[i++]; if (t === undefined) { if (top) return; throw new Error('no closing brace'); } if (t === '}') { if (top) throw new Error('stray brace'); return; }
      if (t === 'if{') { if (pop()) { block(); if (tk[i] === 'els{') { i++; skip(); } } else { skip(); if (tk[i] === 'els{') { i++; block(); } } }
      else if (t[0] === '(') { const n = t.slice(1, -1).split(',')[0].trim(); if (n[0] === '>') V[n.slice(1).replace(/^A:/, '')] = pop(); else st.push(n === 'E:SIMULATION TIME' ? now : V[n.replace(/^A:/, '')] ?? 0); }
      else if (F[t]) { const b = pop(); st.push(F[t](pop(), b)); } else if (t === '!') st.push(+!pop()); else { if (Number.isNaN(+t)) throw new Error(`token ${t}`); st.push(+t); } } };
    block(true); return st;
  };
  const run = (s) => { for (let k = 0; k < s * FP.HZ; k++) { now += 1 / FP.HZ; ok(rpn(FP.update(FULL)).length === 0, 'update leaves values on the stack'); } };
  return { V, run, click: (c) => ok(rpn(c).length === 0, `click leaves values: ${c}`), lamp: (k) => rpn(FP.LAMPS[k])[0], anim: (k) => { const s = rpn(FP.ANIM[k]); ok(s.length === 1, `${k} leaves ${s.length}`); return s[0]; }, q: (i) => V[`FUELSYSTEM TANK QUANTITY:${i}`] };
}
const near = (a, b, e = 0.5) => Math.abs(a - b) < e, C = FP.CLICK;
{ const w = world(); w.run(60); ok(w.q(1) === 100 && w.q(2) === 100, 'OFF: nothing moves'); w.click(C.SOV_L); w.run(60); ok(w.q(1) === 100, 'valve open with the master OFF: nothing'); w.click(C.MASTER); w.run(60); ok(near(w.q(1), 150) && w.q(2) === 100, `MAN fills only the open side: ${w.q(1)} ${w.q(2)}`); w.click(C.SOV_L); const a = w.q(1); w.run(30); ok(w.q(1) === a, 'CLOSED stops it'); w.click(C.SOV_L); w.run(900); ok(near(w.q(1), FULL, 0.01), 'stops at full'); }
{ const w = world(); w.run(1); ok(near(w.anim('BUGN_L'), 22 / 0.3, 0.1), 'bug at 2,200 lb'); w.click(C.MASTER); w.click(C.MASTER); w.click(FP.BUG.R.down); w.click(FP.BUG.R.down); w.run(900); ok(near(w.q(1) * 6.7, 2200, 3) && near(w.q(2) * 6.7, 2000, 3), `AUTO stops at the bugs: ${w.q(1) * 6.7} ${w.q(2) * 6.7}`); ok(near(w.anim('NEEDLE_L'), 22 / 0.3, 0.2), 'needle at the bug'); w.click(C.MASTER); ok(w.anim('MASTER') === 0, 'AUTO then OFF'); }
{ const w = world(); w.run(1); w.click(C.DEF_R); ok(w.anim('DEF_R') === 0, 'the shut guard holds DEFUEL'); w.click(C.GRD_R); w.click(C.DEF_R); w.run(60); ok(w.q(2) === 100, 'DEFUEL without a pump: nothing'); w.V['FUELSYSTEM PUMP SWITCH:3'] = 1; w.run(60); ok(near(w.q(2), 75) && w.q(1) === 100, `DEFUEL right: ${w.q(2)}`); w.click(C.GRD_R); ok(w.anim('DEF_R') === 0 && w.anim('GRD_R') === 0, 'guard shut = CLOSED'); w.click(C.GRD_R); w.click(C.DEF_R); w.run(900); ok(w.q(2) === 0, 'never below zero'); }
{ const w = world({ 'L:EMB120_ELEC_V_2': 0, 'L:EMB120_ELEC_V_3': 0 }); w.click(C.MASTER); w.click(C.SOV_L); w.run(60); ok(w.q(1) === 100 && w.anim('NEEDLE_L') === 0, 'no buses: no flow, needles at rest'); }
{ const w = world(); w.click(C.MASTER); w.click(C.SOV_L); w.V['L:EMB120_FUEL_HATCH'] = 0; w.run(5); ok(w.q(1) === 100 && w.anim('SOV_L') === 0 && w.anim('MASTER') === 0, 'hatch shut: switches back to OFF'); w.V['L:EMB120_FUEL_HATCH'] = 1; w.click(C.TEST); ok(w.anim('NEEDLE_R') === 100, 'TEST: full scale'); w.run(6); ok(w.anim('NEEDLE_R') < 50, 'and back'); }
{ const w = world({ 'SIM ON GROUND': 0 }); w.click(C.MASTER); w.click(C.SOV_L); w.run(5); ok(w.q(1) === 100, 'not in flight'); const u = world(); u.run(1); for (let k = 0; k < 20; k++) { u.click(FP.BUG.L.press); ok(u.V['L:EMB120_FP_BUG_L'] >= 1 && u.V['L:EMB120_FP_BUG_L'] <= FP.BUG_MAX, 'bug range'); } }
{ const w = world(), on = () => ['REF_L', 'REF_R', 'DEF_L', 'DEF_R', 'VENT_L', 'VENT_R'].filter((k) => w.lamp(k)).join(); w.run(1); ok(on() === 'REF_L,REF_R,DEF_L,DEF_R,VENT_L,VENT_R', `all shut: ${on()}`); w.click(C.MASTER); w.click(C.SOV_L); ok(on() === 'REF_R,DEF_L,DEF_R', `MAN, left open: ${on()}`); w.V['L:EMB120_ELEC_V_2'] = w.V['L:EMB120_ELEC_V_3'] = 0; ok(on() === '', 'no buses: dark'); }
console.log(fails ? `${fails} failures` : 'fueling panel: all checks passed'); process.exit(fails ? 1 : 0);
