// The pilots' attach nodes of aircraft.cfg exist in the cockpit and in every outside level, at the same place, so the sim can seat them in any view.
// Usage: node tools/test-crew.mjs [aircraft dir]
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), '../PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', m); };
const cfg = readFileSync(join(dir, 'aircraft.cfg'), 'utf8'), want = ['pilot', 'copilot'].map((k) => cfg.match(new RegExp(`^${k}_attach_node\\s*=\\s*"([^"]+)"`, 'm'))[1]);
const place = (f, n) => { const g = JSON.parse(readFileSync(join(dir, 'model', f), 'utf8')), i = g.nodes.findIndex((x) => x.name === n), q = g.nodes[i]; return q && g.scenes[g.scene ?? 0].nodes.includes(i) && !q.rotation && !q.scale ? q.translation : null; };
const files = [...['EMB120ER', 'EMB120ER_INTERIOR'].flatMap((b) => [...readFileSync(join(dir, 'model', `${b}.xml`), 'utf8').matchAll(/ModelFile="([^"]+)"/g)].map((m) => m[1]))];
for (const n of want) { const at = place('EMB120ER_INTERIOR.gltf', n); for (const f of files) { const p = place(f, n); ok(p && at && p.every((v, i) => Math.abs(v - at[i]) < 1e-6), `${f}: ${n} at ${p}`); } }
console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
