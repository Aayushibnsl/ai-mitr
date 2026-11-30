/**
 * Load the built extension in a real Chrome and prove the side panel renders.
 *
 * This catches the failure mode that unit tests cannot: a bundle that throws at
 * load time (a missing `process` global, a CSP-blocked resource) and leaves the
 * learner looking at a blank panel.
 *
 * Run: npm run test:extension
 */
import { chromium } from 'playwright';
import { existsSync, readdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

function findChromium() {
  if (process.env.CH) return process.env.CH;
  const home = process.env.HOME ?? '';
  const roots = [`${home}/Library/Caches/ms-playwright`, `${home}/.cache/ms-playwright`];
  const candidates = [
    'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    'chrome-mac/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
    'chrome-linux/chrome',
  ];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    for (const build of readdirSync(root).filter((n) => n.startsWith('chromium-')).sort().reverse()) {
      for (const rel of candidates) {
        const full = `${root}/${build}/${rel}`;
        if (existsSync(full)) return full;
      }
    }
  }
  return undefined;
}

// fileURLToPath, not .pathname: the project path contains a space, which
// .pathname would hand back percent-encoded.
const EXT = fileURLToPath(new URL('../extension-dist', import.meta.url));
const CH = findChromium();
if (!CH) {
  console.error('No Chromium found. Run: npx playwright install chromium');
  process.exit(2);
}
if (!existsSync(join(EXT, 'manifest.json'))) {
  console.error('extension-dist/manifest.json missing. Run: npm run build:extension');
  process.exit(2);
}

let pass = 0;
let fail = 0;
const ok = (cond, label, extra = '') => {
  if (cond) {
    pass += 1;
    console.log(`  ✓ ${label}`);
  } else {
    fail += 1;
    console.log(`  ✗ ${label}${extra ? ` — ${extra}` : ''}`);
  }
};

console.log('\n=== AI Mitr extension load test ===\n');
console.log(`extension: ${EXT}`);

const profile = mkdtempSync(join(tmpdir(), 'mitr-ext-'));
const context = await chromium.launchPersistentContext(profile, {
  executablePath: CH,
  headless: false,
  args: [
    `--disable-extensions-except=${EXT}`,
    `--load-extension=${EXT}`,
    '--no-first-run',
    '--no-default-browser-check',
  ],
});

// The service worker registering is how we learn the extension id.
let worker = context.serviceWorkers()[0];
if (!worker) worker = await context.waitForEvent('serviceworker', { timeout: 20000 }).catch(() => null);

ok(Boolean(worker), 'service worker registered (extension loaded)');
const extensionId = worker ? new URL(worker.url()).host : null;
if (extensionId) console.log(`     extension id: ${extensionId}`);

if (extensionId) {
  const errors = [];
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto(`chrome-extension://${extensionId}/panel.html`, { waitUntil: 'load' });
  await page.waitForTimeout(2500);

  // Did React mount anything at all?
  const rootChildren = await page.evaluate(() => document.getElementById('root')?.childElementCount ?? 0);
  ok(rootChildren > 0, 'side panel React tree mounted', `root has ${rootChildren} children`);

  const bodyText = await page.evaluate(() => document.body.innerText);
  ok(bodyText.includes('AI Mitr'), 'panel shows the AI Mitr heading');
  ok(/नमस्ते|बोलिए|सीखना/.test(bodyText), 'panel shows the Hindi greeting');

  // The goal picker must list the lessons.
  ok(bodyText.includes('Excalidraw'), 'goal picker lists the verified Excalidraw lesson');
  ok(/विकिपीडिया/.test(bodyText), 'goal picker lists the Wikipedia lesson');

  // The orb must be present and enabled.
  const orb = await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label]');
    return btn ? { label: btn.getAttribute('aria-label'), disabled: btn.disabled } : null;
  });
  ok(Boolean(orb), 'the microphone orb rendered', JSON.stringify(orb));

  // This is the real question: did anything throw?
  const fatal = errors.filter((e) => !/favicon|net::ERR|fonts\.googleapis|fonts\.gstatic/i.test(e));
  ok(fatal.length === 0, 'no uncaught errors on load', fatal.slice(0, 3).join(' | '));

  const processError = errors.some((e) => /process is not defined|Cannot read propert.*of undefined/i.test(e));
  ok(!processError, 'no `process is not defined` failure from the SDK bundle');

  const fontBlocked = errors.filter((e) => /fonts\.(googleapis|gstatic)/i.test(e));
  if (fontBlocked.length) {
    console.log(`     note: remote fonts blocked (${fontBlocked.length} msg) — falls back to system fonts`);
  }

  if (errors.length) {
    console.log('\n     all console errors:');
    for (const e of errors.slice(0, 8)) console.log(`       - ${e.slice(0, 160)}`);
  }
}

await context.close();
console.log(`\n${'='.repeat(50)}\n${pass} passed, ${fail} failed\n`);
process.exit(fail > 0 ? 1 : 0);
