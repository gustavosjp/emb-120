import resolve from '@rollup/plugin-node-resolve';

// The sim may read scripts with a legacy charset, so every non-ASCII character is written as a unicode escape (F27 lesson).
const asciiOnly = {
  name: 'ascii-only',
  renderChunk: (code) => code.replace(/[^\x00-\x7f]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')),
};

export default [
  // the instrument (EFIS85\EMB120Efis85.html loads Libraries\msfssdk.js, then this)
  {
    input: 'build/index.js',
    output: { file: 'dist/EMB120Efis85.js', format: 'iife', name: 'emb120Efis85', globals: { '@microsoft/msfs-sdk': 'msfssdk' } },
    external: ['@microsoft/msfs-sdk'],
    plugins: [resolve(), asciiOnly],
  },
  // the tablet (EFB\EMB120Efb.html loads Libraries\msfssdk.js, then this)
  {
    input: 'build/efb/index.js',
    output: { file: 'dist/EMB120Efb.js', format: 'iife', name: 'emb120Efb', globals: { '@microsoft/msfs-sdk': 'msfssdk' } },
    external: ['@microsoft/msfs-sdk'],
    plugins: [resolve(), asciiOnly],
  },
  {
    input: 'build/efb/preview.js',
    output: { file: 'dist/efb-preview.js', format: 'iife', name: 'emb120EfbPreview' },
    plugins: [resolve(), asciiOnly],
  },
  // browser preview with a fake sim (not shipped)
  {
    input: 'build/preview.js',
    output: { file: 'dist/preview.js', format: 'iife', name: 'emb120Preview' },
    plugins: [resolve(), asciiOnly],
  },
];
