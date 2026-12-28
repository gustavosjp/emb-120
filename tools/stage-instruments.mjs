// Copies the built EFIS-85 instrument into the package's html_ui (run after `npm run build` in instruments/).
// Usage: node tools/stage-instruments.mjs <package source dir>
import { copyFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dst = join(process.argv[2], 'html_ui/Pages/VCockpit/Instruments/EMB120');
mkdirSync(join(dst, 'Libraries'), { recursive: true }); mkdirSync(join(dst, 'EFIS85'), { recursive: true });
copyFileSync(join(root, 'instruments/node_modules/@microsoft/msfs-sdk/msfssdk-iife.js'), join(dst, 'Libraries/msfssdk.js'));
copyFileSync(join(root, 'instruments/html/EMB120Efis85.html'), join(dst, 'EFIS85/EMB120Efis85.html'));
copyFileSync(join(root, 'instruments/dist/EMB120Efis85.js'), join(dst, 'EFIS85/EMB120Efis85.js'));
console.log('staged instruments into', dst);
