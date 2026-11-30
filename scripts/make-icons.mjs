#!/usr/bin/env node
/**
 * Generate AI Mitr's extension icons as real PNGs.
 *
 * Why this exists: the first version of the build wrote a 1x1 transparent PNG
 * as a placeholder, which made the extension show a blank square in
 * chrome://extensions and in the toolbar. An unfinished-looking icon is the
 * first thing anyone installing it sees.
 *
 * The mark is the same one the web app uses in its brand row (src/App.tsx): a
 * ring with a filled centre — "one ink carries all guidance" — on the dark
 * chrome colour. Drawn here from the design tokens in src/index.css rather
 * than copied from anywhere, and encoded with Node's own zlib so the repo
 * stays free of binary assets that nobody can regenerate.
 */
import { deflateSync } from 'node:zlib';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const INK = [0x33, 0x80, 0xff]; // --color-ink
const SHELL = [0x15, 0x17, 0x1c]; // --color-shell

const CRC = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return (buf) => {
    let c = -1;
    for (const byte of buf) c = table[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  };
})();

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(CRC(body));
  return Buffer.concat([length, body, crc]);
}

/** Coverage of a pixel by the mark, supersampled so edges are smooth. */
function coverage(px, py, size, test) {
  const STEPS = 4;
  let hits = 0;
  for (let sy = 0; sy < STEPS; sy += 1) {
    for (let sx = 0; sx < STEPS; sx += 1) {
      const x = px + (sx + 0.5) / STEPS;
      const y = py + (sy + 0.5) / STEPS;
      if (test(x, y, size)) hits += 1;
    }
  }
  return hits / (STEPS * STEPS);
}

/** Rounded-square plate, so the icon reads as an app tile at 16px too. */
function inPlate(x, y, size) {
  const r = size * 0.22;
  const min = size * 0.03;
  const max = size - min;
  const cx = Math.min(Math.max(x, min + r), max - r);
  const cy = Math.min(Math.max(y, min + r), max - r);
  if (x < min || x > max || y < min || y > max) return false;
  const inCorner = (x < min + r || x > max - r) && (y < min + r || y > max - r);
  if (!inCorner) return true;
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

/** The mark: a ring plus a filled centre. */
function inMark(x, y, size) {
  const c = size / 2;
  const d = Math.hypot(x - c, y - c);
  const ringOuter = size * 0.325;
  const ringInner = size * 0.225;
  const dot = size * 0.105;
  return (d <= ringOuter && d >= ringInner) || d <= dot;
}

function png(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  let p = 0;
  for (let y = 0; y < size; y += 1) {
    raw[p] = 0; // filter: none
    p += 1;
    for (let x = 0; x < size; x += 1) {
      const plate = coverage(x, y, size, inPlate);
      const mark = coverage(x, y, size, inMark) * plate;
      // Composite ink over shell, then the whole plate over transparency.
      for (let ch = 0; ch < 3; ch += 1) {
        raw[p + ch] = Math.round(SHELL[ch] * (1 - mark) + INK[ch] * mark);
      }
      raw[p + 3] = Math.round(plate * 255);
      p += 4;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = resolve(import.meta.dirname, '..', 'extension-dist');
const SIZES = [16, 32, 48, 128];
for (const size of SIZES) {
  const file = resolve(out, `icon${size}.png`);
  await writeFile(file, png(size));
  console.log(`  ✓ icon${size}.png`);
}
