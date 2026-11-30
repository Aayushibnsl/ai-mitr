/**
 * End-to-end test of AI Mitr's live guidance loop against a REAL website.
 *
 * Loads excalidraw.com, injects the built content script, runs the real planner
 * over the live page inventory, arms each step, and verifies that:
 *   - the planner picks the correct real control
 *   - the ring is painted on that control's actual box
 *   - a real click on it fires MITR_STEP_DONE
 *   - an off-target click fires MITR_OFF_TARGET instead
 */
import { chromium } from 'playwright';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const CONTENT = readFileSync(new URL('../extension-dist/content.js', import.meta.url), 'utf8');

// The real planner and goals, from the built engine bundle — so this test
// exercises the code that actually ships.
const engine = await import(new URL('../test-dist/engine.js', import.meta.url));
const { plan, LIVE_GOALS } = engine;

/**
 * Find a usable Chromium. Prefers CH, then any Chromium in the Playwright
 * browser cache — the pinned build for this Playwright version may not be the
 * one installed, and the test only needs a working browser.
 */
function findChromium() {
  if (process.env.CH) return process.env.CH;
  const home = process.env.HOME ?? '';
  const roots = [
    `${home}/Library/Caches/ms-playwright`,
    `${home}/.cache/ms-playwright`,
  ];
  const candidates = [
    'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    'chrome-mac/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
    'chrome-linux/chrome',
  ];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const builds = readdirSync(root)
      .filter((name) => name.startsWith('chromium-'))
      .sort()
      .reverse();
    for (const build of builds) {
      for (const rel of candidates) {
        const full = `${root}/${build}/${rel}`;
        if (existsSync(full)) return full;
      }
    }
  }
  return undefined;
}

const CH = findChromium();
if (!CH) {
  console.error('No Chromium found. Run: npx playwright install chromium');
  process.exit(2);
}
console.log(`browser: ${CH.split('/').slice(-1)[0]}`);
const browser = await chromium.launch({ headless: true, ...(CH ? { executablePath: CH } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-IN' });
const page = await ctx.newPage();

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

// Collect messages the content script sends.
await page.exposeFunction('__mitrSend', (msg) => {
  messages.push(msg);
});
const messages = [];

// Shim the chrome.runtime surface the content script expects.
await page.addInitScript(() => {
  const listeners = [];
  window.__mitrListeners = listeners;
  window.chrome = {
    runtime: {
      sendMessage: (msg) => {
        window.__mitrSend(msg);
      },
      onMessage: { addListener: (fn) => listeners.push(fn) },
    },
  };
  window.__mitrDispatch = (msg) =>
    new Promise((resolve) => {
      let answered = false;
      const respond = (r) => {
        if (!answered) {
          answered = true;
          resolve(r);
        }
      };
      for (const fn of listeners) fn(msg, {}, respond);
      setTimeout(() => respond(null), 500);
    });
});

console.log('\n=== AI Mitr live guidance — excalidraw.com ===\n');
await page.goto('https://excalidraw.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(5000);

await page.addScriptTag({ content: CONTENT });
await page.waitForTimeout(400);

ok(
  messages.some((m) => m.type === 'MITR_READY'),
  'content script announced MITR_READY',
  JSON.stringify(messages.slice(0, 2)),
);

// --- real inventory from the live page
const inv = await page.evaluate(() => window.__mitrDispatch({ type: 'MITR_INVENTORY' }));
const inventory = inv?.inventory;
ok(Boolean(inventory), 'read a live page inventory');
ok(inventory.elements.length > 10, `inventory has ${inventory?.elements?.length} elements`);
console.log(`     url=${inventory.url}  title="${inventory.title}"`);

const goal = LIVE_GOALS.find((g) => g.id === 'excalidraw-poster');

// --- step 1: rectangle
console.log('\n-- objective 1: चौखटा (rectangle)');
const planned1 = plan(inventory, goal.objectives[0]);
ok(planned1.match !== null, 'planner found a target on the real page');
console.log(`     matched: role=${planned1.match?.role} name="${planned1.match?.name}" testid=${planned1.match?.testid} score=${planned1.confidence}`);
ok(planned1.match?.testid === 'toolbar-rectangle', 'planner chose the Rectangle tool');

const step1 = {
  id: 'rectangle',
  label: 'चौखटा',
  locator: planned1.locator,
  shape: 'ring',
  verify: { kind: 'clicked' },
  stepNumber: 1,
  totalSteps: 4,
};
await page.evaluate((s) => window.__mitrDispatch({ type: 'MITR_ARM', step: s }), step1);
await page.waitForTimeout(900);

const found = messages.find((m) => m.type === 'MITR_TARGET_FOUND' && m.stepId === 'rectangle');
ok(Boolean(found), 'content script resolved and reported the target');
console.log(`     accessibleName="${found?.accessibleName}" rect=${JSON.stringify(found?.rect)}`);

// The ring must be painted at the real element's box.
const ringBox = await page.evaluate(() => {
  const host = document.getElementById('ai-mitr-overlay-host');
  if (!host?.shadowRoot) return null;
  const ring = host.shadowRoot.querySelector('.ring');
  if (!ring) return null;
  const s = ring.style;
  return { left: parseFloat(s.left), top: parseFloat(s.top), w: parseFloat(s.width), h: parseFloat(s.height) };
});
ok(Boolean(ringBox), 'ring overlay was painted inside a shadow root');
if (ringBox && found) {
  const dx = Math.abs(ringBox.left - (found.rect.x - 7));
  const dy = Math.abs(ringBox.top - (found.rect.y - 7));
  ok(dx < 3 && dy < 3, `ring sits on the real control (dx=${dx.toFixed(1)} dy=${dy.toFixed(1)})`);
}

const pillText = await page.evaluate(() => {
  const host = document.getElementById('ai-mitr-overlay-host');
  return host?.shadowRoot?.querySelector('.pill')?.textContent ?? null;
});
ok(pillText?.includes('चौखटा'), `pill shows the Hindi label ("${pillText}")`);

// --- off-target click must be reported, not counted as success
messages.length = 0;
await page.mouse.click(720, 500); // empty canvas
await page.waitForTimeout(600);
// That click can open an Excalidraw dialog; dismiss it so later clicks are not
// intercepted. This is test hygiene, not product behaviour.
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
ok(
  messages.some((m) => m.type === 'MITR_OFF_TARGET'),
  'an off-target click is reported as off-target',
);
ok(
  !messages.some((m) => m.type === 'MITR_STEP_DONE'),
  'an off-target click does NOT complete the step',
);

// --- real click on the real control
messages.length = 0;
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
await page.click('[data-testid="toolbar-rectangle"]', { timeout: 15000 });
await page.waitForTimeout(700);
ok(
  messages.some((m) => m.type === 'MITR_STEP_DONE' && m.stepId === 'rectangle'),
  'clicking the real Rectangle tool completed the step',
  JSON.stringify(messages.map((m) => m.type)),
);

// --- step 2: text tool, planned from a FRESH inventory (the page changed)
console.log('\n-- objective 2: लिखाई (text), re-planned on the updated page');
const inv2 = await page.evaluate(() => window.__mitrDispatch({ type: 'MITR_INVENTORY' }));
const planned2 = plan(inv2.inventory, goal.objectives[1]);
ok(planned2.match?.testid === 'toolbar-text', `planner chose the Text tool ("${planned2.match?.name}")`);

messages.length = 0;
await page.evaluate(
  (s) => window.__mitrDispatch({ type: 'MITR_ARM', step: s }),
  { ...step1, id: 'text', label: 'लिखाई', locator: planned2.locator, stepNumber: 2 },
);
await page.waitForTimeout(800);
await page.click('[data-testid="toolbar-text"]', { timeout: 15000 });
await page.waitForTimeout(700);
ok(
  messages.some((m) => m.type === 'MITR_STEP_DONE' && m.stepId === 'text'),
  'clicking the real Text tool completed step 2',
);

// --- objective 4: share, matched by vocabulary only (no testid)
console.log('\n-- objective 4: साझा करें (share), vocabulary match with no testid');
const planned4 = plan(inv2.inventory, goal.objectives[3]);
ok(planned4.match !== null, 'planner matched Share by vocabulary alone');
console.log(`     matched: role=${planned4.match?.role} name="${planned4.match?.name}" score=${planned4.confidence}`);
ok(/share/i.test(planned4.match?.name ?? ''), 'the Share control was chosen');

// --- adaptive proof: a renamed button is still found
console.log('\n-- adaptivity: a renamed control is still matched');
const renamed = {
  url: 'https://example.test/',
  title: 'Fake editor',
  elements: [
    { role: 'button', name: 'New design', testid: null, inView: true },
    { role: 'button', name: 'Delete everything', testid: null, inView: true },
  ],
};
const canva = LIVE_GOALS.find((g) => g.id === 'canva-poster');
const plannedRenamed = plan(renamed, canva.objectives[1]);
ok(
  plannedRenamed.match?.name === 'New design',
  `"Create a design" objective still matched "New design" (${plannedRenamed.confidence})`,
);

// --- screen description in Hindi
const describe = await page.evaluate(() => window.__mitrDispatch({ type: 'MITR_DESCRIBE' }));
ok(describe?.ok === true, 'screen description responded');
const screen = messages.concat().find((m) => m.type === 'MITR_SCREEN');
if (screen) console.log(`     landmarks=${JSON.stringify(screen.landmarks?.slice(0, 3))}`);

// --- the guide must never act for the learner
console.log('\n-- safety: the guide never acts for the learner');
ok(!CONTENT.includes('.click()'), 'content script contains no synthetic .click() call');
ok(!/\.value\s*=/.test(CONTENT.replace(/style\.\w+\s*=/g, '')), 'content script never writes an input value');

await browser.close();
console.log(`\n${'='.repeat(50)}\n${pass} passed, ${fail} failed\n`);
process.exit(fail > 0 ? 1 : 0);
