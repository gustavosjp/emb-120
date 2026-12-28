// The SDK's package tool compiles some textures without their QUALITYHIGH flag, a different set on each run of the same sources (seen on 22/12/2026:
// three in one build, four in the next). This keeps every good result, by the content of its PNG, in _texcache and puts it back where a build came out
// without the flag. Usage: node tools/keep-quality.mjs <source texture dir> <built package> [--seed <name prefix>]   exit code 3 when one is still low
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, copyFileSync, rmSync, linkSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';

const [, , srcDir, pkg, seed] = process.argv, cache = new URL('../_texcache/', import.meta.url).pathname.replace(/^\/(\w:)/, '$1');
const home = join(pkg, 'SimObjects/Airplanes/EMB120ER'), layoutFile = join(pkg, 'layout.json'), low = []; let delta = 0;
mkdirSync(cache, { recursive: true });
const layout = JSON.parse(readFileSync(layoutFile, 'utf8'));
const keep = (a, b) => { try { linkSync(a, b); } catch { copyFileSync(a, b); } };   // the paints of the liveries are big: the same bytes on the disk, not a second copy
for (const folder of readdirSync(dirname(srcDir)).filter((f) => f === basename(srcDir) || (!seed && f.startsWith('texture.'))))
for (const png of readdirSync(join(dirname(srcDir), folder)).filter((f) => f.endsWith('.PNG') && (!seed || f.startsWith(process.argv[5] ?? '')))) {
  const own = folder === basename(srcDir) ? png : `${folder}.${png}`, dir = join(home, folder);
  const out = join(dir, `${png}.KTX2`), meta = `${out}.json`; if (!existsSync(meta)) continue;
  const key = `${own}@${createHash('sha1').update(readFileSync(join(dirname(srcDir), folder, png))).digest('hex').slice(0, 16)}`, kept = join(cache, `${key}.KTX2`), j = JSON.parse(readFileSync(meta, 'utf8'));
  if (j.Flags.includes('FL_BITMAP_QUALITY_HIGH')) {
    if (!existsSync(kept)) { for (const f of readdirSync(cache)) if (f.startsWith(`${own}@`)) rmSync(join(cache, f)); keep(out, kept); copyFileSync(meta, `${kept}.json`); }
  } else if (seed) continue;
  else if (existsSync(kept)) {
    rmSync(out); keep(kept, out); writeFileSync(meta, readFileSync(`${kept}.json`, 'utf8').replace(/("SourceFileDate"\s*:\s*)\d+/, (_, a) => a + readFileSync(meta, 'utf8').match(/"SourceFileDate"\s*:\s*(\d+)/)[1]));
    for (const f of [out, meta]) { const e = layout.content.find((c) => c.path.toLowerCase() === relative(pkg, f).replaceAll('\\', '/').toLowerCase()); if (!e) throw new Error(`${f} not in layout.json`); delta += statSync(f).size - e.size; e.size = statSync(f).size; }
    console.log(`${own}: compiled without QUALITYHIGH, good copy put back`);
  } else low.push(own);
}
if (delta) {
  writeFileSync(layoutFile, JSON.stringify(layout, null, 2));
  const mf = join(pkg, 'manifest.json'); writeFileSync(mf, readFileSync(mf, 'utf8').replace(/("total_package_size"\s*:\s*")(\d+)/, (_, a, n) => a + String(Number(n) + delta).padStart(n.length, '0')));
}
if (low.length) { console.log(`still low quality, build again: ${low.join(', ')}`); process.exit(3); }
