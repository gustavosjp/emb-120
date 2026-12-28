// Checks the generated model behaviours: every template exists in the SDK, every node in the model, every EmMesh of systems.cfg too, and the RPN blocks balance.
// (Until 0.8.11 the mouse wheel used a template that does not exist: the sim says nothing.) Usage: node tools/test-behaviors.mjs [aircraft dir]
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), dir = process.argv[2] ?? join(root, 'PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER'), SDK = 'C:/MSFS 2024 SDK/ModelBehaviorDefs';
const names = new Set(), walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.xml$/i.test(f)) for (const m of readFileSync(p, 'utf8').matchAll(/<Template(?:Fn)?\s+Name\s*=\s*"([^"]+)"/g)) names.add(m[1]); } };
walk(SDK);
let bad = 0, used = 0; const fail = (m) => { bad++; console.log('FAIL', m); };
const nodes = (f) => new Set(JSON.parse(readFileSync(join(dir, 'model', f), 'utf8')).nodes.map((n) => n.name));
for (const base of ['EMB120ER', 'EMB120ER_INTERIOR']) {
  const xml = readFileSync(join(dir, 'model', `${base}.xml`), 'utf8'), N = nodes(`${base}.gltf`), own = new Set([...xml.matchAll(/<Template\s+Name\s*=\s*"([^"]+)"/g)].map((m) => m[1]));
  for (const [, n] of xml.matchAll(/<UseTemplate\s+Name\s*=\s*"([^"]+)"/g)) { used++; if (!names.has(n) && !own.has(n)) fail(`${base}: template ${n} does not exist`); }
  for (const [, n] of xml.matchAll(/<Component[^>]*\sNode="([^"]+)"/g)) if (!N.has(n)) fail(`${base}: node ${n} is not in the model`);
  for (const [, tag, code] of xml.matchAll(/<([A-Z_]*CODE)>([^<]*)<\/\1>/g)) if ((code.match(/\{/g) ?? []).length !== (code.match(/\}/g) ?? []).length || (code.match(/\(/g) ?? []).length !== (code.match(/\)/g) ?? []).length) fail(`${base}: ${tag} does not balance: ${code.slice(0, 80)}`);
}
// click sounds: every click point of the cockpit sets a kind that sound.xml has, the pulse is cleared, and every sound has its own slot and an existing file
{
  const x = readFileSync(join(dir, 'model/EMB120ER_INTERIOR.xml'), 'utf8'), snd = readFileSync(join(dir, 'sound/sound.xml'), 'utf8'), wavs = new Set(readdirSync(join(dir, 'sound'))), count = {};
  const have = new Set([...snd.matchAll(/LocalVar="EMB120_SND_CLK"[^>]*>\s*<Range LowerBound="(\d)"/g)].map((m) => m[1]));
  for (const [c, id] of x.matchAll(/<Component ID="([^"]+)"[\s\S]*?<\/Component>/g)) for (const [, code] of c.matchAll(/<LEFT_SINGLE_CODE>([^<]*)</g)) {
    const k = /(\d) \(&gt;L:EMB120_SND_CLK, number\)/.exec(code)?.[1]; if (!k || !have.has(k)) fail(`${id}: click without a sound (${k})`); count[k] = (count[k] ?? 0) + 1;
  }
  if (!/ID="ClickSound"/.test(x)) fail('nothing clears the click sound');
  const slots = [...snd.matchAll(/WwiseEvent="([^"]+)" FileName="([^"]+)"[^>]*?ViewPoint="([^"]+)"/g)];   // one heard inside and one heard outside may share a slot
  if (new Set(slots.map((m) => m[1] + m[3])).size !== slots.length) fail('two sounds in one slot');
  for (const [, , f] of slots) if (!wavs.has(`${f}.wav`)) fail(`no sound file ${f}`);
  console.log(`click sounds: ${JSON.stringify(count)}; ${slots.length} of 60 slots`);
}
const ext = nodes('EMB120ER.gltf'); for (const [, n] of readFileSync(join(dir, 'systems.cfg'), 'utf8').matchAll(/#EmMesh:([A-Za-z0-9_]+)/g)) if (!ext.has(n)) fail(`systems.cfg: EmMesh ${n} is not in the model`);
console.log(bad ? `${bad} problems` : `${used} uses of templates, all known to the SDK; nodes and code blocks ok`); process.exit(bad ? 1 : 0);
