// Runs the mouse code of the condition levers: down to the stop at FEATHER and no further; pressed there (or with the red stop pressed) the next pull cuts the fuel; the press is forgotten after 4 s.
import { readFileSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const x = readFileSync(join(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '../PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER'), 'model/EMB120ER_INTERIOR.xml'), 'utf8').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const comp = (id) => x.slice(x.indexOf(`<Component ID="${id}"`), x.indexOf('</Component>', x.indexOf(`<Component ID="${id}"`))), code = (c, t) => new RegExp(`<${t}>([\\s\\S]*?)</${t}>`).exec(c)[1];
const V = {}, get = (n) => V[n] ?? 0;
const set = (n, v) => { let m; if ((m = /^K:MIXTURE(\d)_(RICH|LEAN)/.exec(n))) V[`A:GENERAL ENG MIXTURE LEVER POSITION:${m[1]}`] = m[2] === 'RICH' ? 100 : 0; else if ((m = /^K:PROP_PITCH(\d)_SET/.exec(n))) V[`A:GENERAL ENG PROPELLER LEVER POSITION:${m[1]}`] = v / 163.83; else V[n] = v; };
function run(src) {
  const T = src.match(/\([^)]*\)|if\{|els\{|\}|[^\s]+/g) ?? [], S = []; let last = false;
  const block = (i, live) => { for (; i < T.length; i++) { const t = T[i]; if (t === '}') return i;
    if (t === 'if{') { const c = live ? !!S.pop() : false; i = block(i + 1, live && c); last = c; if (T[i + 1] === 'els{') i = block(i + 2, live && !c); continue; }
    if (!live) continue; const two = (f) => { const b = S.pop(), a = S.pop(); S.push(f(a, b)); };
    if (t[0] === '(') { const [n] = t.slice(1, -1).split(','); if (n[0] === '>') set(n.slice(1).trim(), /^>K:MIXTURE/.test(n) ? 0 : S.pop()); else S.push(get(n.trim())); }
    else if (t === '<') two((a, b) => +(a < b)); else if (t === '>') two((a, b) => +(a > b)); else if (t === 'and') two((a, b) => +(!!a && !!b)); else if (t === 'or') two((a, b) => +(!!a || !!b)); else if (t === '!') S.push(+!S.pop());
    else if (t === '+') two((a, b) => a + b); else if (t === '-') two((a, b) => a - b); else if (t === '*') two((a, b) => a * b); else if (t === 'max') two(Math.max); else if (t === 'min') two(Math.min); else if (t === 'near') S.push(Math.round(S.pop()));
    else if (Number.isFinite(+t)) S.push(+t); else throw new Error(`unknown ${t}`); } return i; };
  block(0, true); return S.at(-1);
}
let bad = 0; const ok = (n, c) => { if (!c) { bad++; console.log('FAIL', n); } };
for (const i of [1, 2]) {
  const c = comp(`Condition${i}`), prop = `A:GENERAL ENG PROPELLER LEVER POSITION:${i}`, mix = `A:GENERAL ENG MIXTURE LEVER POSITION:${i}`, press = () => run(code(c, 'DOWN_CODE')), pull = () => { V['O:DragScale'] = -40; run(code(c, 'DRAG_CODE')); }, push = () => { V['O:DragScale'] = 40; run(code(c, 'DRAG_CODE')); }, back = () => run(code(c, 'NEGATIVE_AXIS_CODE')), up = () => run(code(c, 'POSITIVE_AXIS_CODE')), pos = () => run(code(c, 'ANIM_CODE')), clock = (s) => { V['E:SIMULATION TIME'] = get('E:SIMULATION TIME') + s; };
  clock(100); V[prop] = 100; V[mix] = 100; V[`A:GENERAL ENG COMBUSTION:${i}`] = 1;
  ok('MAX RPM', pos() === 100); press(); for (let k = 0; k < 60; k++) pull(); ok(`${i}: the drag stops at FEATHER`, get(prop) === 0 && get(mix) === 100 && pos() === 20);
  press(); ok('the red stop goes down', run(code(comp('FeatherStop'), 'ANIM_CODE')) === 100); clock(1); pull(); ok(`${i}: pressed and pulled, cut`, get(mix) === 0 && pos() === 0); clock(1); ok('the red stop is back', run(code(comp('FeatherStop'), 'ANIM_CODE')) === 0);
  push(); ok(`${i}: pushed forward, FEATHER`, get(mix) === 100 && pos() === 20); pull(); ok('no second cut without a press', get(mix) === 100);
  press(); clock(5); pull(); back(); ok(`${i}: the press is forgotten`, get(mix) === 100); press(); back(); ok(`${i}: wheel after a press, cut`, get(mix) === 0); up(); ok('wheel forward', get(mix) === 100); clock(5);
  run(code(comp('FEATHER_STOP_HIT'), 'LEFT_SINGLE_CODE')); back(); ok(`${i}: with the red stop, cut`, get(mix) === 0); up(); up(); up(); ok('moves on to MIN RPM', get(prop) > 5); clock(9);
  V[mix] = 0; V[`A:GENERAL ENG COMBUSTION:${i}`] = 0; ok(`${i}: cold and dark, at the cut`, pos() === 0); V[`L:EMB120_COND_CUT_${i}`] = 0; V[mix] = 100;
}
console.log(bad ? `${bad} problems` : 'fuel cut-off stop ok'); process.exit(bad ? 1 : 0);
