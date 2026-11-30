/**
 * Full feature test of the AI Mitr extension in a real Chrome.
 *
 * Exercises every feature a learner touches, against the real Excalidraw site:
 *   1. the panel loads and speaks
 *   2. press-and-hold AND tap-to-latch on the orb
 *   3. the text input (the path that must work when the mic does not)
 *   4. Hindi <-> English switching across UI, lesson content and voice
 *   5. the control buttons
 *   6. the goal picker -> opens the real site -> rings the real button
 *   7. a real click advances the lesson
 *   8. reset
 *
 * Run: npm run test:e2e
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
if (!CH) {
  console.error('No Chromium found. Run: npx playwright install chromium');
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
const section = (s) => console.log(`\n── ${s}`);

const profile = mkdtempSync(join(tmpdir(), 'mitr-e2e-'));
const context = await chromium.launchPersistentContext(profile, {
  executablePath: CH,
  headless: false,
  args: [
    `--disable-extensions-except=${EXT}`,
    `--load-extension=${EXT}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
  ],
  permissions: ['microphone'],
});

let worker = context.serviceWorkers()[0];
if (!worker) worker = await context.waitForEvent('serviceworker', { timeout: 20000 });
const id = new URL(worker.url()).host;

console.log('\n=== AI Mitr extension — full feature test ===');
console.log(`extension id: ${id}`);

const panel = await context.newPage();
const errors = [];
panel.on('pageerror', (e) => errors.push(String(e)));
panel.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});

// Track what the panel tried to speak, so voice output is testable without audio.
await panel.addInitScript(() => {
  window.__spoken = [];
  // Count STEP_DONE messages, to prove one real click advances exactly one step.
  window.__stepDone = 0;
  const add = chrome.runtime.onMessage.addListener.bind(chrome.runtime.onMessage);
  chrome.runtime.onMessage.addListener = (fn) =>
    add((msg, s, r) => {
      if (msg?.type === 'MITR_STEP_DONE') window.__stepDone += 1;
      return fn(msg, s, r);
    });
  const orig = window.speechSynthesis?.speak?.bind(window.speechSynthesis);
  if (orig) {
    window.speechSynthesis.speak = (u) => {
      if (u && typeof u.text === 'string' && u.text.trim()) window.__spoken.push(u.text);
      // Drive the lifecycle so the UI does not think audio is blocked.
      setTimeout(() => u.onstart && u.onstart(), 0);
      setTimeout(() => u.onend && u.onend(), 20);
    };
  }
});

await panel.goto(`chrome-extension://${id}/panel.html`, { waitUntil: 'load' });
await panel.waitForTimeout(1500);

const line = () => panel.locator('[data-testid="mitr-line"]').innerText();

/**
 * Poll until a condition holds, instead of sleeping a fixed amount and hoping.
 *
 * Chrome's recogniser talks to a network speech service, so how long it takes
 * to end a session depends on machine load. A fixed sleep made these orb
 * assertions pass alone and fail inside `npm run verify`, where several
 * Chromium instances have already run. The product behaviour is the same
 * either way; only the test's patience was wrong.
 */
const waitUntil = async (predicate, timeout = 12_000) => {
  const deadline = Date.now() + timeout;
  for (;;) {
    if (await predicate()) return true;
    if (Date.now() > deadline) return false;
    await panel.waitForTimeout(150);
  }
};
const spoken = () => panel.evaluate(() => window.__spoken ?? []);

/* ------------------------------------------------------------ 1. load */
section('1. panel loads and speaks the greeting');
ok((await panel.locator('[data-testid="orb"]').count()) === 1, 'orb present');
ok((await panel.locator('[data-testid="lang-select"]').count()) === 1, 'language selector present');
ok((await panel.locator('[data-testid="text-input"]').count()) === 1, 'text input present');
const greeting = await line();
ok(/नमस्ते/.test(greeting), 'Hindi greeting shown', greeting.slice(0, 60));
ok((await spoken()).length > 0, 'greeting was spoken', JSON.stringify(await spoken()));

/* -------------------------------------------------- 2. press and hold */
section('2. orb: press-and-hold, then tap-to-latch');
const orb = panel.locator('[data-testid="orb"]');
const box = await orb.boundingBox();
// A real hold: down, wait past the tap threshold, up.
await panel.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await panel.mouse.down();
await panel.waitForTimeout(600);
const holdPressed = await orb.getAttribute('aria-pressed');
ok(holdPressed === 'true', 'holding the orb starts listening', `aria-pressed=${holdPressed}`);
const holdStatus = await panel.locator('[data-testid="status"]').innerText();
ok(/सुन रहा/.test(holdStatus), 'status says it is listening', holdStatus);
await panel.mouse.up();
ok(
  await waitUntil(async () => (await orb.getAttribute('aria-pressed')) === 'false'),
  'releasing a hold stops listening',
);

// A tap: down and up quickly -> latches on.
await orb.click();
ok(
  await waitUntil(async () => (await orb.getAttribute('aria-pressed')) === 'true'),
  'a quick tap latches listening on',
);
ok(
  await waitUntil(
    async () => (await panel.locator('[data-testid="stop-listening"]').count()) === 1,
  ),
  'a stop button appears while latched',
);
await panel.locator('[data-testid="stop-listening"]').click();
ok(
  await waitUntil(async () => (await orb.getAttribute('aria-pressed')) === 'false'),
  'stop button ends listening',
);

/* ----------------------------------------------------- 3. text input */
section('3. text input drives the same engine as speech');
await panel.locator('[data-testid="text-input"]').fill('मैं कहाँ हूँ');
await panel.locator('[data-testid="text-send"]').click();
await panel.waitForTimeout(900);
const whereLine = await line();
ok(whereLine !== greeting, 'typing changed what Mitr says', whereLine.slice(0, 60));
ok(
  (await panel.locator('[data-testid="heard"]').count()) === 1,
  'the panel echoes what the learner said',
);

/* ------------------------------------------------ 4. language switch */
section('4. Hindi <-> English switching');
await panel.locator('[data-testid="lang-select"]').selectOption('en');
await panel.waitForTimeout(900);
const enLine = await line();
ok(/[a-zA-Z]{4,}/.test(enLine), 'Mitr now speaks English', enLine.slice(0, 70));
ok(!/नमस्ते/.test(enLine), 'the Hindi greeting is gone');

const enControls = await panel.locator('[data-testid="ctl-ctlRepeat"]').innerText();
ok(/again/i.test(enControls), 'control buttons are in English', enControls);

const enGoal = await panel.locator('[data-testid="goal-excalidraw-poster"]').innerText();
ok(/real design tool/i.test(enGoal), 'lesson titles are in English', enGoal.split('\n')[0]);

const beforeSwitchSpoken = (await spoken()).length;
await panel.locator('[data-testid="lang-select"]').selectOption('hi');
await panel.waitForTimeout(900);
ok(/नमस्ते|मित्र|बोलिए/.test(await line()), 'switching back restores Hindi');
ok((await spoken()).length > beforeSwitchSpoken, 'the language change was spoken aloud');

/* --------------------------------------------------- 5. control buttons */
section('5. every control button does something');
for (const [testid, label] of [
  ['ctl-ctlRepeat', 'repeat'],
  ['ctl-ctlSimpler', 'simpler'],
  ['ctl-ctlHint', 'hint'],
  ['ctl-ctlWhere', 'where am I'],
  ['ctl-ctlDone', 'done'],
]) {
  const before = (await spoken()).length;
  await panel.locator(`[data-testid="${testid}"]`).click();
  await panel.waitForTimeout(450);
  const after = (await spoken()).length;
  ok(after > before, `"${label}" produced a spoken reply`);
}

/* ------------------------------- 6. goal picker opens the real site */
section('6. goal picker -> real website -> real ring');
const pagesBefore = context.pages().length;
await panel.locator('[data-testid="goal-excalidraw-poster"]').click();
await panel.waitForTimeout(1200);
const introLine = await line();
ok(/Excalidraw/i.test(introLine), 'Mitr announces the lesson', introLine.slice(0, 70));

/**
 * Wait for the site tab properly.
 *
 * Snapshotting `page.url()` in a poll loop is racy: a freshly created tab reads
 * `about:blank` until it navigates, so the tab can exist while the check still
 * misses it. Wait on the navigation itself instead.
 */
let site = null;
for (let round = 0; round < 30 && !site; round += 1) {
  for (const candidate of context.pages()) {
    if (candidate === panel) continue;
    if (/excalidraw\.com/.test(candidate.url())) {
      site = candidate;
      break;
    }
    // A blank tab may be the one that is about to navigate.
    if (candidate.url() === 'about:blank') {
      const navigated = await candidate
        .waitForURL(/excalidraw\.com/, { timeout: 4000 })
        .then(() => true)
        .catch(() => false);
      if (navigated) {
        site = candidate;
        break;
      }
    }
  }
  if (!site) await panel.waitForTimeout(1000);
}
ok(Boolean(site), 'a tab opened on excalidraw.com', `pages: ${pagesBefore} -> ${context.pages().length}`);

if (site) {
  await site.waitForLoadState('domcontentloaded').catch(() => {});
  // Give the planner time to read the page and arm the ring.
  let ring = null;
  for (let i = 0; i < 25 && !ring; i += 1) {
    await panel.waitForTimeout(1000);
    ring = await site.evaluate(() => {
      const host = document.getElementById('ai-mitr-overlay-host');
      const r = host?.shadowRoot?.querySelector('.ring');
      if (!r) return null;
      const pill = host.shadowRoot.querySelector('.pill');
      return {
        left: parseFloat(r.style.left),
        top: parseFloat(r.style.top),
        w: parseFloat(r.style.width),
        pill: pill?.textContent ?? '',
      };
    });
  }
  ok(Boolean(ring), 'a ring was painted on the real page', JSON.stringify(ring));
  if (ring) {
    console.log(`     ring: ${JSON.stringify(ring)}`);
    ok(ring.w > 10 && ring.w < 400, 'the ring is sized like a control, not the page');
    ok(ring.pill.length > 1, `the pill carries a label ("${ring.pill}")`);
  }

  const stepLine = await line();
  ok(/चौखटा|rectangle|औज़ार/i.test(stepLine), 'Mitr gave the first instruction', stepLine.slice(0, 70));
  ok(
    (await panel.locator('[data-testid="task-chip"]').count()) === 1,
    'the panel shows the task and step number',
  );

  /* --------------------------- 7. real clicks advance ONE step each */
  section('7. each real click advances exactly one step');
  const chipText = async () =>
    (await panel.locator('[data-testid="task-chip"]').innerText().catch(() => '')) || '';
  const pillText = async () =>
    site.evaluate(() => {
      const h = document.getElementById('ai-mitr-overlay-host');
      return h?.shadowRoot?.querySelector('.pill')?.textContent ?? '';
    });

  ok(/1\/4/.test(await chipText()), `lesson starts at step 1 ("${await chipText()}")`);

  const walk = [
    ['[data-testid="toolbar-rectangle"]', 'Rectangle', '2/4'],
    ['[data-testid="toolbar-text"]', 'Text', '3/4'],
  ];
  for (const [selector, name, expected] of walk) {
    await site.keyboard.press('Escape').catch(() => {});
    await site.waitForTimeout(250);
    await site.click(selector, { timeout: 20000 }).catch(() => {});
    let chip = '';
    for (let i = 0; i < 15; i += 1) {
      await panel.waitForTimeout(700);
      chip = await chipText();
      if (chip.includes(expected)) break;
    }
    ok(chip.includes(expected), `clicking ${name} advanced to ${expected} (got "${chip}")`);
    const pill = await pillText();
    ok(pill.length > 1, `the ring re-labelled for the new step ("${pill}")`);
  }

  /**
   * Regression guard. The guide used to be injected several times over, so one
   * click reported STEP_DONE twice and the lesson skipped a step — a skill the
   * learner never got taught. One click must mean one advance.
   */
  const stepDoneCount = await panel.evaluate(() => window.__stepDone ?? -1);
  ok(
    stepDoneCount === walk.length,
    `exactly one STEP_DONE per click (expected ${walk.length}, got ${stepDoneCount})`,
  );

  const injected = await site.evaluate(
    () => document.querySelectorAll('#ai-mitr-overlay-host').length,
  );
  ok(injected <= 1, `only one overlay host exists on the page (found ${injected})`);
}

/* ------------------------------------------------------------ 8. reset */
section('8. reset returns to the start');
await panel.locator('[data-testid="restart"]').click();
await panel.waitForTimeout(800);
ok(/नमस्ते|बोलिए/.test(await line()), 'reset restores the greeting');
ok(
  (await panel.locator('[data-testid="goal-excalidraw-poster"]').count()) === 1,
  'the goal picker is available again',
);

/* --------------------------------------------------------- 9. hygiene */
section('9. no uncaught errors');
const fatal = errors.filter((e) => !/favicon|net::ERR|fonts\.(googleapis|gstatic)/i.test(e));
ok(fatal.length === 0, 'panel threw no uncaught errors', fatal.slice(0, 2).join(' | '));

await context.close();

/* ------------------------------------------- 10. denied microphone */
section('10. a denied microphone is explained, not swallowed');
{
  const deniedProfile = mkdtempSync(join(tmpdir(), 'mitr-denied-'));
  const denied = await chromium.launchPersistentContext(deniedProfile, {
    executablePath: CH,
    headless: false,
    args: [
      `--disable-extensions-except=${EXT}`,
      `--load-extension=${EXT}`,
      '--no-first-run',
      '--no-default-browser-check',
      // Auto-deny instead of auto-allow, to exercise the failure path.
      '--deny-permission-prompts',
    ],
  });

  let dsw = denied.serviceWorkers()[0];
  if (!dsw) dsw = await denied.waitForEvent('serviceworker', { timeout: 20000 });
  const did = new URL(dsw.url()).host;

  const dp = await denied.newPage();
  await dp.goto(`chrome-extension://${did}/panel.html`, { waitUntil: 'load' });
  await dp.waitForTimeout(1200);

  // Press and hold, so a real recognition session starts and fails.
  const dbox = await dp.locator('[data-testid="orb"]').boundingBox();
  await dp.mouse.move(dbox.x + dbox.width / 2, dbox.y + dbox.height / 2);
  await dp.mouse.down();
  await dp.waitForTimeout(600);
  await dp.mouse.up();

  let warned = false;
  for (let i = 0; i < 12 && !warned; i += 1) {
    await dp.waitForTimeout(700);
    warned = (await dp.locator('[data-testid="mic-warning"]').count()) > 0;
  }
  ok(warned, 'a microphone failure shows a visible explanation');
  if (warned) {
    const text = await dp.locator('[data-testid="mic-warning"]').innerText();
    console.log(`     message: ${text.split('\n')[0]}`);
    ok(text.trim().length > 15, 'the message explains the cause in plain language');
    const hasFix =
      (await dp.locator('[data-testid="grant-mic"]').count()) > 0 ||
      (await dp.locator('[data-testid="voice-retry"]').count()) > 0;
    ok(hasFix, 'the message offers a way to fix it');
  }

  // The lesson must still be completable by typing.
  await dp.locator('[data-testid="text-input"]').fill('मुझे पोस्टर बनाना सिखाओ');
  await dp.locator('[data-testid="text-send"]').click();
  await dp.waitForTimeout(1500);
  const dline = await dp.locator('[data-testid="mitr-line"]').innerText();
  ok(/Excalidraw/i.test(dline), 'the lesson still starts by typing, with no microphone');

  await denied.close();
}

console.log(`\n${'='.repeat(52)}\n${pass} passed, ${fail} failed\n`);
process.exit(fail > 0 ? 1 : 0);
