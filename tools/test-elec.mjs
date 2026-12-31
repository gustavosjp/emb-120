// Loads of systems.cfg as the sim computes them (R = minV^2 / maxW): battery endurance, a battery start, and what the generators must carry.
// Usage: node tools/test-elec.mjs [systems.cfg]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const f = process.argv[2] ?? fileURLToPath(new URL('../PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/systems.cfg', import.meta.url)), cfg = readFileSync(f, 'utf8');
const C = [...cfg.matchAll(/^circuit\.(\d+) = Type:CIRCUIT_([A-Z_]+):(\d+)#.*?#Power:([\d.]+),([\d.]+),([\d.]+)/gm)].map(([, n, t, i, min, max, v]) => ({ n: +n, t, i, min: +min, max: +max, v: +v }));
const amps = (on, V) => C.filter(on).reduce((s, c) => s + V * c.max / c.v ** 2, 0), cap = +/battery\.1 = .*?Capacity:([\d.]+)/.exec(cfg)[1];
const base = (c) => !/STARTER|XML|DEICE|LANDING|PITOT/.test(c.t), idle = amps(base, 25), start = amps((c) => base(c) || (c.t === 'STARTER' && c.i === '1'), 25), full = amps((c) => !/STARTER/.test(c.t), 28.5);
const check = (ok, s) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${s}`); if (!ok) process.exitCode = 1; };
check(C.length === 59 && C[58].t === 'LIGHT_PANEL' && C[58].i === '9' && C[49].t === 'XML' && C[50].t === 'XML' && C[49].n === 50, `${C.length} circuits; 50 and 51, switched by ElecLogic, are the electric hydraulic pumps, 59 the emergency lights`);
check([C[6], C[19]].every((c) => c.t === 'HYDRAULIC_PUMP' && c.max < 10), 'the sim keeps 7 and 20 ON with the engines: only a token load on them');
check(cap / idle * 60 > 20, `battery, parked: ${idle.toFixed(0)} A, ${(cap / idle * 60).toFixed(0)} min`);
check(start < 400 && cap / start * 60 > 4, `battery with a starter: ${start.toFixed(0)} A, ${(cap / start * 60).toFixed(1)} min`);
check(full < 400, `everything on: ${full.toFixed(0)} A, within one 400 A generator`);
check(C.every((c) => c.min <= c.max * 0.05), 'no circuit drops out on a weak bus');
check(/\[ATTITUDE_INDICATORS\]\s+attitude_indicator\.0 = 2/.test(readFileSync(f.replace('systems.cfg', 'cockpit.cfg'), 'utf8')) && C.some((c) => c.t === 'ATTITUDE_INDICATOR' && c.i === '1'), 'the gyro the autopilot flies by is electric and has its circuit');
