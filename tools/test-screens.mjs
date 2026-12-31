// Runs the shipped instrument script (instruments/dist/EMB120Efis85.js) as panel.cfg loads it, with the real msfs-sdk library and a stub of the sim's JavaScript API, in headless Chrome.
// The sim's Update() is NEVER called, as for a page it has stopped refreshing: every screen must still draw, follow the values and report no error.
// It also leaves a picture of the page (_preview/page.png). Usage: node tools/test-screens.mjs     (proves the script, not what MSFS does with the texture)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGE } from './lib/page.mjs';
const root = fileURLToPath(new URL('..', import.meta.url)), air = join(root, 'PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER');
const js = readFileSync(join(root, 'instruments/dist/EMB120Efis85.js'), 'utf8').replace(/<\/script/g, '<\\/script');
const sdk = readFileSync(join(root, 'instruments/node_modules/@microsoft/msfs-sdk/msfssdk-iife.js'), 'utf8').replace(/<\/script/g, '<\\/script');   // the library the aircraft ships
const cfg = existsSync(join(air, 'panel/panel.cfg')) ? readFileSync(join(air, 'panel/panel.cfg'), 'utf8') : '';
if ((cfg.match(/^htmlgauge.*EFIS85/gm) ?? []).length !== 1 || (cfg.match(/^\[VCockpit/gm) ?? []).length !== 2 || !cfg.includes(`texture = ${PAGE.texture}`)) throw new Error('panel.cfg is not the one-page one: run tools/make-cfgs.mjs');
const tmp = mkdtempSync(join(tmpdir(), 'emb120-scr-')), page = join(tmp, 'p.html');
writeFileSync(page, `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#400"><script>
let K = 10;
window.SimVar = { GetSimVarValue: (n, u) => u === 'string' ? 'ABC' : /EMB120_(CB|FAIL)_/.test(n) ? 0 : /BUS VOLTAGE|BATTERY VOLTAGE/.test(n) ? 28 : /^L:|bool/i.test(n + u) && !/PSI|_V_/.test(n) ? 1 : /LAT|LON/.test(n) ? K / 10 : K, SetSimVarValue: () => Promise.resolve() };
let Cls; window.registerInstrument = (n, c) => { Cls = c; };
const list = (p, n) => Object.fromEntries(n.flatMap((k, i) => [[p + k, i], [i, p + k]]));
window.ApproachType = list('APPROACH_TYPE_', ['UNKNOWN', 'GPS', 'VOR', 'NDB', 'ILS', 'LOCALIZER', 'SDF', 'LDA', 'VORDME', 'NDBDME', 'RNAV', 'LOCALIZER_BACK_COURSE']); window.RunwayDesignator = list('RUNWAY_DESIGNATOR_', ['NONE', 'LEFT', 'RIGHT', 'CENTER', 'WATER', 'A', 'B']);
const raw = SimVar.GetSimVarValue, reg = [], fast = (i) => raw(...reg[i]); window.simvar = { getValueReg: fast, getValueReg_String: fast }; SimVar.GetRegisteredId = (n, u) => reg.push([n, u]) - 1; SimVar.GetSimVarValueFastReg = SimVar.GetSimVarValueFastRegStr = fast;   // the library reads by number
 window.BaseInstrument = class extends HTMLElement {}; window.Facilities = { getMagVar: () => -20 }; window.Utils = { Clamp: (v, a, b) => Math.min(b, Math.max(a, v)) }; window.Avionics = { Utils: { DEG2RAD: Math.PI / 180, RAD2DEG: 180 / Math.PI } };
const heard = () => ({ on: () => ({ clear() {} }), off() {}, call: () => Promise.resolve(), trigger() {}, unregister() {}, send() {}, onDataReceived() {}, connected: true }); window.RegisterGenericDataListener = (cb) => { if (cb) setTimeout(cb, 0); return heard(); }; window.RegisterViewListener = (_n, cb) => { if (cb) setTimeout(cb, 0); return heard(); }; window.Coherent = heard();
</script><script>${sdk}</script><script>
msfssdk.FsBaseInstrument = class { constructor() { this.el = document.createElement('div'); document.body.appendChild(this.el); } querySelector() { return this.el; } };
</script><script>${js}</script><script>
const all = new Cls().constructInstrument().screens, shot = () => all.map((i) => i.ctx.canvas.toDataURL());
// every redraw must also change the canvas' style: the sim repaints the texture only for that
const flips = {}; all.forEach((x) => { flips[x.id] = 0; new MutationObserver((l) => { flips[x.id] += l.length; }).observe(x.ctx.canvas, { attributes: true, attributeFilter: ['style'] }); });
setTimeout(() => { const a = shot(); K = 60; setTimeout(() => { const b = shot();
  const blank = (i) => { const c = document.createElement('canvas'); c.width = i.w; c.height = i.h; return c.toDataURL(); };
  const o = document.createElement('pre'); o.id = 'o'; o.style.display = 'none'; o.textContent = all.map((x, i) => [x.id, b[i] !== blank(x) ? 1 : 0, a[i] !== b[i] ? 1 : 0, x.err || '-', flips[x.id]].join(',')).join('|'); document.body.appendChild(o); }, 3000); }, 3000);
</script>`);
const chrome = [process.env.CHROME_PATH, 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'].find((p) => p && existsSync(p));
const run = (...a) => execFileSync(chrome, ['--headless=new', '--disable-gpu', `--user-data-dir=${join(tmp, 'pr')}`, '--virtual-time-budget=9000', ...a, `file:///${page.replace(/\\/g, '/')}`], { maxBuffer: 1 << 27, stdio: ['ignore', 'pipe', 'ignore'], timeout: 60000 }).toString();
const dom = run('--dump-dom'); run(`--screenshot=${join(root, '_preview/page.png')}`, `--window-size=${PAGE.w},${PAGE.h}`);
try { rmSync(tmp, { recursive: true, force: true }); } catch { /* Chrome may still hold it */ }
const m = /<pre id="o"[^>]*>([^<]+)/.exec(dom); if (!m) throw new Error('no result from the page');
const STATIC = ['DCP1', 'DCP2', 'WXP', 'FMC'];   // key legends or pages that need not change with the values
const BLANK = ['DCP1', 'DCP2', 'WXP'];   // since 0.8.41 these panels are solid, with printed legends: their place on the page stays black and is redrawn every 5 s
let bad = 0;
for (const r of m[1].split('|')) { const [id, drawn, moved, err, flips] = r.split(','), ok = Number(flips) > (BLANK.includes(id) ? 0 : 5) && drawn === '1' && err === '-' && (moved === '1' || STATIC.includes(id)); bad += ok ? 0 : 1; console.log(`${ok ? 'ok  ' : 'FAIL'} ${id} drawn=${drawn} follows=${moved} error=${err} repaints=${flips}`); }
if (bad) process.exit(1); console.log(`${m[1].split('|').length} screens ok on one page without the sim's Update()`);
