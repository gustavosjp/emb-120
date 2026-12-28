// Saves every instrument canvas of instruments/dist/preview.html as <out>/<ID>.png (ASI1, EADI1, MFD, ENG...) with headless Chrome,
// so the cockpit preview (tools/preview/model.html?screens=1) shows the real drawings on the 16 screens.
// Usage: node tools/preview/render-instruments.mjs <instruments/dist> <out dir> [appr|cruise]
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { existsSync } from 'node:fs';
const [, , dist, out, scen = 'appr', keys = '', gear = 'down', over = ''] = process.argv;   // keys: FMC keys to press first, e.g. FPL,LSK_L4
const chrome = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => p && existsSync(p));
const tmp = mkdtempSync(join(tmpdir(), 'emb120-inst-')), page = join(tmp, 'p.html');
writeFileSync(page, `<!doctype html><meta charset="utf-8"><div id="root"></div><script>window.requestAnimationFrame = (f) => setTimeout(f, 250);</script><script>${readFileSync(join(dist, 'preview.js'), 'utf8').replace(/<\/script/g, '<\\/script')}</script>
<script>setTimeout(() => { const r = [...document.querySelectorAll('.u')].map((d) => d.querySelector('div').textContent + '=' + d.querySelector('canvas').toDataURL('image/png')); document.body.innerHTML = '<pre id="o">' + r.join('|') + '</pre>'; }, 1500)</script>`);
const dom = execFileSync(chrome, ['--headless=new', '--disable-gpu', `--user-data-dir=${join(tmp, 'profile')}`, '--virtual-time-budget=4000', '--dump-dom', `file:///${page.replace(/\\/g, '/')}?s=${scen}&k=${keys}&g=${gear}&o=${encodeURIComponent(over)}${process.env.SKY ? '&t=1' : ''}`], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'], timeout: 60000 }).toString();
const m = /<pre id="o">([^<]+)/.exec(dom); if (!m) throw new Error('no canvases captured');
mkdirSync(out, { recursive: true });
const list = m[1].split('|'); for (const s of list) { const i = s.indexOf('='); writeFileSync(join(out, `${s.slice(0, i)}.png`), Buffer.from(s.slice(s.indexOf(',') + 1), 'base64')); }
rmSync(tmp, { recursive: true, force: true }); console.log(`${list.length} screens: ${list.map((s) => s.split('=')[0]).join(' ')}`);
