#!/usr/bin/env node
/**
 * Copy the real Excalidraw's own fonts into `public/`, so the studio does not
 * depend on a CDN at runtime.
 *
 * Excalidraw resolves `fonts/<Family>/<file>.woff2` against
 * `window.EXCALIDRAW_ASSET_PATH` and falls back to unpkg when a file is
 * missing. Serving them ourselves means the lesson works on a laptop with a
 * firewall, on a conference wifi, and inside the Docker image a judge builds —
 * the three places a live demo actually runs.
 *
 * Xiaolai is excluded deliberately: it is a 12 MB CJK family, and this lesson
 * teaches in Hindi and English. If a scene ever needs it, the CDN fallback
 * still serves it rather than failing.
 */
import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'node_modules/@excalidraw/excalidraw/dist/prod/fonts');
const destination = join(root, 'public/excalidraw-assets/fonts');

const SKIP = new Set(['Xiaolai']);

if (!existsSync(source)) {
  console.error(
    'Excalidraw fonts not found. Run `npm install` first:\n  ' + source,
  );
  process.exit(1);
}

await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });

let families = 0;
let bytes = 0;

/** Total size of a directory tree, for an honest line of build output. */
async function sizeOf(path) {
  const entries = await readdir(path, { withFileTypes: true });
  let total = 0;
  for (const entry of entries) {
    const full = join(path, entry.name);
    total += entry.isDirectory() ? await sizeOf(full) : (await stat(full)).size;
  }
  return total;
}

for (const entry of await readdir(source, { withFileTypes: true })) {
  if (!entry.isDirectory() || SKIP.has(entry.name)) continue;
  await cp(join(source, entry.name), join(destination, entry.name), {
    recursive: true,
  });
  families += 1;
  bytes += await sizeOf(join(destination, entry.name));
}

if (families === 0) {
  console.error('No Excalidraw font families were copied.');
  process.exit(1);
}

console.log(
  `excalidraw assets: ${families} font families, ${(bytes / 1024).toFixed(0)} KB -> public/excalidraw-assets/fonts`,
);
