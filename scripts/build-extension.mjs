#!/usr/bin/env node
/**
 * Assemble the loadable Chrome extension in `extension-dist/`.
 *
 * Run: npm run build:extension
 * Then: chrome://extensions → Developer mode → Load unpacked → extension-dist
 */
import { cp, mkdir, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'extension-dist');

await mkdir(out, { recursive: true });

// manifest.json
await cp(resolve(root, 'extension/manifest.json'), resolve(out, 'manifest.json'));

// Icons. Generated as real PNGs from the design tokens, so the extension does
// not show a blank square in chrome://extensions or the toolbar.
await import('./make-icons.mjs');

// Report what landed.
const expected = ['manifest.json', 'background.js', 'content.js', 'panel.html', 'panel.js', 'icon128.png'];
const missing = expected.filter((file) => !existsSync(resolve(out, file)));

const manifest = JSON.parse(await readFile(resolve(out, 'manifest.json'), 'utf8'));
console.log(`\nAI Mitr extension v${manifest.version} → extension-dist/`);
for (const file of expected) {
  console.log(`  ${missing.includes(file) ? '✗ MISSING' : '✓'} ${file}`);
}
if (missing.length) {
  console.error(`\n${missing.length} file(s) missing. Run: npm run build:extension`);
  process.exit(1);
}
console.log('\nLoad it: chrome://extensions → Developer mode → Load unpacked → extension-dist\n');
