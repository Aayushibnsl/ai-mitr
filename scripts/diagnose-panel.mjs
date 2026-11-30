/**
 * Diagnostic: drive the real side-panel UI in a real Chrome and report what
 * actually happens. Not a pass/fail test — a fact-finder.
 */
import { chromium } from 'playwright';
import { existsSync, readdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

function findChromium() {
  if (process.env.CH) return process.env.CH;
  const home = process.env.HOME ?? '';
  for (const root of [`${home}/Library/Caches/ms-playwright`, `${home}/.cache/ms-playwright`]) {
    if (!existsSync(root)) continue;
    for (const b of readdirSync(root).filter((n) => n.startsWith('chromium-')).sort().reverse()) {
      for (const rel of [
        'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-mac/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-linux/chrome',
      ]) {
        const full = `${root}/${b}/${rel}`;
        if (existsSync(full)) return full;
      }
    }
  }
}

const EXT = fileURLToPath(new URL('../extension-dist', import.meta.url));
const CH = findChromium();
const profile = mkdtempSync(join(tmpdir(), 'mitr-diag-'));

const context = await chromium.launchPersistentContext(profile, {
  executablePath: CH,
  headless: false,
  args: [
    `--disable-extensions-except=${EXT}`,
    `--load-extension=${EXT}`,
    '--no-first-run',
    '--no-default-browser-check',
    // Grant mic without a prompt so we can see whether recognition itself works.
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
  ],
  permissions: ['microphone'],
});

let worker = context.serviceWorkers()[0];
if (!worker) worker = await context.waitForEvent('serviceworker', { timeout: 20000 });
const id = new URL(worker.url()).host;
console.log(`\nextension id: ${id}\n`);

const page = await context.newPage();
const logs = [];
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${String(e)}`));

await page.goto(`chrome-extension://${id}/panel.html`, { waitUntil: 'load' });
await page.waitForTimeout(2000);

console.log('--- 1. capability probe inside the panel ---');
const caps = await page.evaluate(() => ({
  isSecureContext: window.isSecureContext,
  hasWebkitSR: 'webkitSpeechRecognition' in window,
  hasSR: 'SpeechRecognition' in window,
  hasSynth: 'speechSynthesis' in window,
  voices: window.speechSynthesis ? window.speechSynthesis.getVoices().length : -1,
  hasChromeTabs: typeof chrome !== 'undefined' && !!chrome.tabs,
  hasChromeRuntime: typeof chrome !== 'undefined' && !!chrome.runtime,
  hasSidePanel: typeof chrome !== 'undefined' && !!chrome.sidePanel,
  origin: location.origin,
}));
console.log(JSON.stringify(caps, null, 2));

console.log('\n--- 2. mic permission state ---');
const perm = await page.evaluate(async () => {
  try {
    const p = await navigator.permissions.query({ name: 'microphone' });
    return p.state;
  } catch (e) {
    return `query failed: ${String(e)}`;
  }
});
console.log(`  microphone: ${perm}`);

console.log('\n--- 3. can SpeechRecognition even start here? ---');
const srResult = await page.evaluate(
  () =>
    new Promise((resolve) => {
      const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Ctor) return resolve('no constructor');
      const r = new Ctor();
      r.lang = 'hi-IN';
      r.continuous = true;
      r.interimResults = true;
      const events = [];
      r.onstart = () => events.push('start');
      r.onerror = (e) => events.push(`error:${e.error}`);
      r.onend = () => events.push('end');
      try {
        r.start();
      } catch (e) {
        return resolve(`start threw: ${String(e)}`);
      }
      setTimeout(() => {
        try {
          r.abort();
        } catch {}
        resolve(events.join(', ') || 'no events in 4s');
      }, 4000);
    }),
);
console.log(`  events: ${srResult}`);

console.log('\n--- 4. UI inventory: what is clickable? ---');
const ui = await page.evaluate(() =>
  Array.from(document.querySelectorAll('button, select, input')).map((el) => ({
    tag: el.tagName.toLowerCase(),
    label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40),
    disabled: el.disabled ?? false,
  })),
);
ui.forEach((e) => console.log(`  ${e.tag.padEnd(7)} disabled=${String(e.disabled).padEnd(5)} "${e.label}"`));

console.log('\n--- 5. click the Excalidraw goal; does a tab open? ---');
const before = context.pages().length;
const lineBefore = await page.evaluate(
  () => document.querySelector('[aria-live="polite"]')?.textContent?.slice(0, 70),
);
console.log(`  line before: "${lineBefore}"`);

const goalBtn = page.locator('button', { hasText: 'असली डिज़ाइन टूल' }).first();
const goalCount = await goalBtn.count();
console.log(`  goal button found: ${goalCount > 0}`);
if (goalCount > 0) {
  await goalBtn.click();
  await page.waitForTimeout(6000);
  const lineAfter = await page.evaluate(
    () => document.querySelector('[aria-live="polite"]')?.textContent?.slice(0, 90),
  );
  console.log(`  line after : "${lineAfter}"`);
  console.log(`  pages before=${before} after=${context.pages().length}`);
  for (const p of context.pages()) console.log(`    - ${p.url().slice(0, 70)}`);
}

console.log('\n--- 6. click a control button ("दोबारा बताओ") ---');
const repeat = page.locator('button', { hasText: 'दोबारा बताओ' }).first();
if ((await repeat.count()) > 0) {
  await repeat.click();
  await page.waitForTimeout(1200);
  const line = await page.evaluate(
    () => document.querySelector('[aria-live="polite"]')?.textContent?.slice(0, 90),
  );
  console.log(`  line after repeat: "${line}"`);
} else {
  console.log('  button not found');
}

console.log('\n--- 7. is there any language switch? ---');
const langs = await page.evaluate(() =>
  Array.from(document.querySelectorAll('select')).map((s) => s.outerHTML.slice(0, 120)),
);
console.log(`  selects found: ${langs.length}`);
langs.forEach((l) => console.log(`    ${l}`));

console.log('\n--- 8. console output from the panel ---');
if (logs.length === 0) console.log('  (none)');
logs.slice(0, 25).forEach((l) => console.log(`  ${l.slice(0, 180)}`));

console.log('\n--- 9. service worker errors ---');
const swLogs = [];
worker.on('console', (m) => swLogs.push(m.text()));
await page.waitForTimeout(500);
console.log(swLogs.length ? swLogs.join('\n') : '  (none captured)');

await context.close();
console.log('\ndone\n');
