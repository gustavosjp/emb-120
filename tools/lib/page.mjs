// Where each screen sits on the one cockpit page (instruments/src/units/pagemap.ts), for panel.cfg and for the models.
import { readFileSync } from 'node:fs';
import { UNITS } from '../cockpit-layout.mjs';
export const PAGEMAP = JSON.parse(/=\s*(\{[\s\S]*\});/.exec(readFileSync(new URL('../../instruments/src/units/pagemap.ts', import.meta.url), 'utf8'))[1]);
export const PAGE = { w: 2080, h: 2752, texture: '$EMB120_SCREENS' };
const R = Object.entries(PAGEMAP);
for (const u of UNITS) { const r = PAGEMAP[u.id]; if (!r || r[2] !== u.px[0] || r[3] !== u.px[1]) throw new Error(`pagemap.ts: ${u.id} is missing or not ${u.px}`); }
if (R.length !== UNITS.length) throw new Error('pagemap.ts: screens that are not in UNITS');
R.forEach(([a, [x, y, w, h]], i) => {
  if (x < 0 || y < 0 || x + w > PAGE.w || y + h > PAGE.h) throw new Error(`pagemap.ts: ${a} leaves the page`);
  for (const [b, [X, Y, W, H]] of R.slice(i + 1)) if (x < X + W && X < x + w && y < Y + H && Y < y + h) throw new Error(`pagemap.ts: ${a} over ${b}`);
});
