// Refreshes data/pal.json (palette name -> RGB, read by s3_bake.py and s4_tcol.py). Usage: node tools/cockpit/pal.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), src = readFileSync(at('../lib/palette.mjs'), 'utf8'), old = JSON.parse(readFileSync(at('data/pal.json'), 'utf8'));
for (const k of Object.keys(old)) { const m = new RegExp(`\\b${k}: *\\[(\\d+), *(\\d+), *(\\d+)`).exec(src); if (m) old[k] = m.slice(1, 4).map(Number); else console.log('not in the palette:', k); }
writeFileSync(at('data/pal.json'), JSON.stringify(old));
