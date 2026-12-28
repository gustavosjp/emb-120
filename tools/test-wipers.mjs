// Runs the wiper, starter-circuit and cabin-light code of the generated behaviours against a fake sim. Usage: node tools/test-wipers.mjs [aircraft dir]   (after make-cfgs.mjs)
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = process.argv[2] || fileURLToPath(new URL('../PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER', import.meta.url));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const read = (f) => readFileSync(join(dir, 'model', f), 'utf8'), ext = read('EMB120ER.xml'), int = read('EMB120ER_INTERIOR.xml');
const code = (x, id, tag) => { const c = x.slice(x.indexOf(`ID="${id}"`)), m = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(c); return m[1].replace(/&gt;/g, '>').replace(/&lt;/g, '<'); };
function run(src, V, K = () => {}) {
  const tk = src.match(/\([^)]*\)|if\{|els\{|\S+/g), st = [], R = {}; let i = 0; const pop = () => { if (!st.length) throw new Error(`stack empty: ${src}`); return st.pop(); };
  const skip = () => { let d = 1; while (d) { const t = tk[i++]; if (t === undefined) throw new Error('no closing brace'); if (t === 'if{' || t === 'els{') d++; else if (t === '}') d--; } };
  const block = (top) => { for (;;) {
    const t = tk[i++]; let m; if (t === undefined) { if (top) return; throw new Error('no closing brace'); } if (t === '}') return;
    if (t === 'if{') { if (pop()) { block(); if (tk[i] === 'els{') { i++; skip(); } } else { skip(); if (tk[i] === 'els{') { i++; block(); } } continue; }
    if (t[0] === '(') { const n = t.slice(1, -1).split(',')[0].trim(); if (n.startsWith('>K:2:')) { const b = pop(), a = pop(); K(n.slice(5), a, b); } else if (n.startsWith('>K:')) K(n.slice(3), st.length ? pop() : 0); else if (n[0] === '>') V[n.slice(1)] = pop(); else st.push(V[n] ?? 0); continue; }
    if ((m = /^(sp|s|l)(\d)$/.exec(t))) { if (m[1] === 'l') st.push(R[m[2]]); else { R[m[2]] = pop(); if (m[1] === 's') st.push(R[m[2]]); } continue; }
    const u = { '!': (a) => +!a, abs: Math.abs, cos: Math.cos, dgrd: (a) => (a * Math.PI) / 180 }[t], f = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b, min: Math.min, max: Math.max, and: (a, b) => +(!!a && !!b), or: (a, b) => +(!!a || !!b), '>': (a, b) => +(a > b), '<': (a, b) => +(a < b), '>=': (a, b) => +(a >= b), '==': (a, b) => +(a === b), '!=': (a, b) => +(a !== b) }[t];
    if (u) st.push(u(pop())); else if (f) { const b = pop(), a = pop(); st.push(f(a, b)); } else { if (Number.isNaN(Number(t))) throw new Error(`token ${t}`); st.push(Number(t)); }
  } };
  block(true); return st;
}
// wipers: sweeps in a minute, parking, power
for (const [t, i, brk, bus] of [['L', 1, 'B10', 2], ['R', 2, 'B11', 3]]) {
  const up = code(ext, `WiperARM${t}`, 'ANIM_CODE'), an = code(ext, `WiperBLADE${t}`, 'ANIM_CODE'), V = { 'E:SIMULATION TIME': 100, [`L:EMB120_ELEC_V_${bus}`]: 27 }, SW = `L:EMB120_SW_WIP${i}`;
  const go = (secs) => { let n = 0, last = pos(); for (let k = 0; k < secs * 60; k++) { V['E:SIMULATION TIME'] += 1 / 60; ok(run(up, V).length === 1, 'leaves one value'); const p = pos(); ok(p >= -1e-6 && p <= 100.001 && Math.abs(p - last) < 12, `jump ${last} ${p}`); if (last < 50 && p >= 50) n++; last = p; } return n; };
  const pos = () => run(an, V)[0];
  ok(go(5) === 0 && pos() === 0, `${t}: still with OFF`);
  V[SW] = 2; const lo = go(60); V[SW] = 3; const hi = go(60); V[SW] = 0; go(3); V[SW] = 1; go(0.3); ok(pos() > 5, `${t}: TIMER starts at once`); go(5); const tm = go(60); ok(lo >= 79 && lo <= 81 && hi >= 124 && hi <= 126 && tm >= 79 && tm <= 81, `${t}: ${lo} ${hi} ${tm} sweeps a minute`);
  V[SW] = 2; go(0.4); while (pos() < 60) go(0.05); V[SW] = 0; go(0.1); ok(pos() > 0, `${t}: goes on after OFF`); go(2); ok(pos() === 0, `${t}: parks`);
  V[SW] = 2; while (pos() < 60) go(0.05); V[`L:EMB120_CB_${brk}`] = 1; const a = pos(); go(3); ok(pos() === a, `${t}: stops with its breaker out`); V[`L:EMB120_CB_${brk}`] = 0; V[`L:EMB120_ELEC_V_${bus}`] = 0; go(3); ok(pos() === a, `${t}: stops without power`);
  console.log(`wiper ${t}: LOW ${lo}, HI ${hi}, TIMER ${tm} sweeps a minute`);
}
// starter circuits: off the bus at rest, on it for a start, off again after it, off with the breaker out
{
  const all = code(int, 'Breakers', 'UPDATE_CODE').split('\n'), on = { 1: 1, 2: 1 }, V = { 'E:SIMULATION TIME': 100 }, K = (k, a) => { on[a] = on[a] ? 0 : 1; }, step = () => { for (const n of [1, 2]) { V[`A:CIRCUIT CONNECTION ON:${n}`] = on[n]; run(all.find((l) => l.includes(`CIRCUIT CONNECTION ON:${n},`)), V, K); } };
  step(); step(); ok(!on[1] && !on[2], 'starters off the bus at rest');
  V['L:EMB120_SW_START1_T'] = 100; step(); ok(on[1] && !on[2], 'START 1'); V['A:GENERAL ENG STARTER:1'] = 1; V['E:SIMULATION TIME'] = 120; step(); ok(on[1], 'stays while cranking'); V['A:GENERAL ENG STARTER:1'] = 0; step(); ok(!on[1], 'off after the start');
  V['A:GENERAL ENG STARTER:2'] = 1; step(); ok(on[2], 'a key binding starts too'); V['L:EMB120_CB_G6'] = 1; step(); ok(!on[2], 'not with the breaker out');
}
{
  const c = code(int, 'CockpitLights', 'UPDATE_CODE'), got = [], V = { 'L:EMB120_SW_CABLT': 1 }; ok(run(c, V, (k, a, b) => got.push(`${k} ${a} ${b}`)).length === 0, 'cabin light code leaves values'); ok(got.includes('LIGHT_POTENTIOMETER_SET 35 37') && got.some((q) => /CIRCUIT_TOGGLE 58/.test(q)), `cabin DIM: ${got}`);
}
console.log(fails ? `${fails} failures` : 'wipers, starter circuits, cabin lights: all checks passed'); process.exit(fails ? 1 : 0);
