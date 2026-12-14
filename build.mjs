import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));

const result = await build({
  entryPoints: [join(root, 'src/scene.js')],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  platform: 'browser',
  target: ['es2020'],
  legalComments: 'inline',
  logLevel: 'warning',
});

const bundle = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const shell = readFileSync(join(root, 'src/shell.html'), 'utf8');
const css = readFileSync(join(root, 'src/style.css'), 'utf8');
const html = shell.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => bundle);

writeFileSync(join(root, 'index.html'), html, 'utf8');
console.log(`Built index.html — ${(Buffer.byteLength(html) / 1024).toFixed(1)} kB (self-contained, Three.js inlined)`);
