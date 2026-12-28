// Renders preview PNGs of the EMB-120ER model using headless Chrome/Edge (no Playwright needed) + three.js.
// Also supports `--serve [port]` to launch the interactive 3D OrbitControls preview in your browser.
// Usage:
//   node tools/preview/render-model.mjs <preview model dir> <three dir> <out dir> name@query ...
//   node tools/preview/render-model.mjs --serve <preview model dir> <three dir> [port]
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, extname, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execFileAsync = promisify(execFile);

const here = dirname(fileURLToPath(import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
};

const serveMode = process.argv[2] === '--serve';
const modelDir = resolve(serveMode ? process.argv[3] : process.argv[2]);
const threeDir = resolve(serveMode ? process.argv[4] : process.argv[3]);
const outDir = serveMode ? null : resolve(process.argv[4]);
const shots = serveMode ? [] : process.argv.slice(5);

const srv = createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  const f = u === '/'
    ? join(here, 'model.html')
    : u.startsWith('/model/')
      ? join(modelDir, u.slice(7))
      : u.startsWith('/three/')
        ? join(threeDir, u.slice(7))
        : null;
  if (!f || !existsSync(f)) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': types[extname(f)] || 'application/octet-stream' });
  res.end(readFileSync(f));
});

const requestedPort = serveMode ? Number(process.argv[5] || 4173) : 0;
await new Promise((r) => srv.listen(requestedPort, '127.0.0.1', r));
const port = srv.address().port;

if (serveMode) {
  console.log(`Interactive 3D preview running at http://127.0.0.1:${port}/?ui=1`);
} else {
  mkdirSync(outDir, { recursive: true });
  const browserCandidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  const chrome = browserCandidates.find((p) => existsSync(p));
  if (!chrome) {
    console.error('No Chrome/Edge executable found. Set CHROME_PATH.');
    srv.close();
    process.exit(1);
  }
  const userDataDir = join(modelDir, '.chrome-profile-' + process.pid);   // own profile, so several renders can run side by side
  mkdirSync(userDataDir, { recursive: true });
  for (const s of shots) {
    const [name, query = ''] = s.split('@');
    const outPath = join(outDir, `${name}.png`);
    const [w, h] = [+(/(?:^|&)w=(\d+)/.exec(query)?.[1] || 1280), +(/(?:^|&)h=(\d+)/.exec(query)?.[1] || 720)];
    const url = `http://127.0.0.1:${port}/?${/(?:^|&)w=/.test(query) ? '' : `w=${w}&h=${h}&`}${query}`;
    await execFileAsync(chrome, [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu-sandbox',
      '--disable-dev-shm-usage',
      `--user-data-dir=${userDataDir}`,
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      `--window-size=${w},${h}`,
      '--virtual-time-budget=30000',
      `--screenshot=${outPath}`,
      url,
    ], { timeout: 240000 });
    console.log('wrote', outPath);
  }
  srv.close(); rmSync(userDataDir, { recursive: true, force: true, maxRetries: 5 });
}
