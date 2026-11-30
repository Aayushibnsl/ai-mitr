/**
 * AI Mitr content script — the guide that runs INSIDE the real website.
 *
 * Injected into a page the learner is being taught (Canva, ChatGPT, …). Its job
 * is narrow and deliberately so:
 *
 *   1. resolve the step's target by accessible role + name
 *   2. draw a ring on that real element, and keep it there through scroll,
 *      resize and re-render
 *   3. watch for the step's verify predicate to become true
 *   4. report back; never act for the learner
 *
 * What it does NOT do, by design: it never clicks, types, submits, or changes
 * anything on the page. It reads and it marks. If the learner is being taught,
 * the learner's hands do the work — that is the whole product thesis, and here
 * it is also the safety boundary, because this code runs on real accounts.
 */

import type { FromContent, Rect, SerializableStep, ToContent } from './types';
import { accessibleName, describeScreen, isVisible, resolve } from './locator';
import { buildInventory as readInventory, findTarget as resolveTarget, verifySatisfied as verifyStep } from './dom';

/**
 * The page as it is right now, read through the shared reader so the extension
 * and the web studio agree on what an interface says about itself.
 */
function buildInventory() {
  return readInventory(document, location.href, document.title);
}

const HOST_ID = 'ai-mitr-overlay-host';
const POLL_MS = 400;
const DEFAULT_APPEAR_TIMEOUT = 12_000;

let current: SerializableStep | null = null;
let target: Element | null = null;
let pollTimer: number | null = null;
let appearDeadline = 0;
let reportedMissing = false;
let reportedFound = false;
let frame: number | null = null;

/* ------------------------------------------------------------------ overlay */

interface Overlay {
  host: HTMLDivElement;
  ring: HTMLDivElement;
  pill: HTMLDivElement;
  dimTop: HTMLDivElement;
  dimBottom: HTMLDivElement;
  dimLeft: HTMLDivElement;
  dimRight: HTMLDivElement;
}

let overlay: Overlay | null = null;

/**
 * The overlay lives in a shadow root so the host page's CSS cannot restyle it
 * and our CSS cannot leak into the host page. On a site we are a guest of, that
 * isolation is not optional.
 */
function ensureOverlay(): Overlay {
  if (overlay && overlay.host.isConnected) return overlay;

  const host = document.createElement('div');
  host.id = HOST_ID;
  Object.assign(host.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '2147483646',
    pointerEvents: 'none',
  } satisfies Partial<CSSStyleDeclaration>);

  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `
    :host { all: initial; }
    .dim {
      position: fixed; background: rgba(14,16,20,0.46);
      pointer-events: none; transition: opacity .15s ease;
    }
    .ring {
      position: fixed; border-radius: 12px; pointer-events: none;
      border: 3.5px solid #3380FF;
      box-shadow: 0 0 0 2px rgba(51,128,255,.28), 0 0 22px 6px rgba(51,128,255,.45);
      animation: pulse 1.7s ease-in-out infinite;
    }
    .ring.frame { border-style: dashed; background: rgba(51,128,255,.09); }
    .ring.done {
      border-color: #15803D;
      box-shadow: 0 0 0 2px rgba(21,128,61,.28), 0 0 22px 6px rgba(52,211,153,.4);
      animation: none;
    }
    .pill {
      position: fixed; display: flex; align-items: center; gap: 8px;
      background: #3380FF; color: #FEFEFE; pointer-events: none;
      padding: 6px 14px 6px 6px; border-radius: 999px;
      font: 600 14px/1.2 'Barlow', system-ui, sans-serif;
      box-shadow: 0 6px 18px -6px rgba(0,0,0,.5);
      white-space: nowrap; max-width: 60vw; overflow: hidden;
    }
    .pill.done { background: #15803D; }
    .pill .num {
      display: inline-flex; align-items: center; justify-content: center;
      width: 22px; height: 22px; border-radius: 999px;
      background: rgba(255,255,255,.24); font-weight: 800; font-size: 12px;
    }
    @keyframes pulse {
      0%,100% { border-width: 3.5px; opacity: 1; }
      50%     { border-width: 5px;   opacity: .62; }
    }
    @media (prefers-reduced-motion: reduce) { .ring { animation: none; } }
  `;
  shadow.append(style);

  const make = (cls: string) => {
    const el = document.createElement('div');
    el.className = cls;
    shadow.append(el);
    return el;
  };

  overlay = {
    host,
    dimTop: make('dim'),
    dimBottom: make('dim'),
    dimLeft: make('dim'),
    dimRight: make('dim'),
    ring: make('ring'),
    pill: make('pill'),
  };

  document.documentElement.append(host);
  return overlay;
}

function hideOverlay(): void {
  if (!overlay) return;
  overlay.host.remove();
  overlay = null;
}

function paint(rect: Rect, step: SerializableStep, done: boolean): void {
  const o = ensureOverlay();
  const pad = 7;
  const x = Math.max(0, rect.x - pad);
  const y = Math.max(0, rect.y - pad);
  const w = rect.width + pad * 2;
  const h = rect.height + pad * 2;

  // Spotlight: four dim panels around the opening.
  Object.assign(o.dimTop.style, { left: '0px', top: '0px', width: '100vw', height: `${y}px` });
  Object.assign(o.dimBottom.style, { left: '0px', top: `${y + h}px`, width: '100vw', bottom: '0px', height: 'auto' });
  Object.assign(o.dimLeft.style, { left: '0px', top: `${y}px`, width: `${x}px`, height: `${h}px` });
  Object.assign(o.dimRight.style, { left: `${x + w}px`, top: `${y}px`, right: '0px', width: 'auto', height: `${h}px` });

  const isFrame = step.shape === 'frame';
  o.ring.className = `ring${isFrame ? ' frame' : ''}${done ? ' done' : ''}`;
  const radius = w > 2.5 * h && h < 64 ? h / 2 : 12;
  Object.assign(o.ring.style, {
    left: `${x}px`,
    top: `${y}px`,
    width: `${w}px`,
    height: `${h}px`,
    borderRadius: `${radius}px`,
  });

  const above = y > 52;
  o.pill.className = `pill${done ? ' done' : ''}`;
  o.pill.innerHTML = '';
  const num = document.createElement('span');
  num.className = 'num';
  num.textContent = done ? '✓' : String(step.stepNumber);
  const text = document.createElement('span');
  text.textContent = step.label;
  o.pill.append(num, text);
  Object.assign(o.pill.style, {
    left: `${Math.max(8, Math.min(x, window.innerWidth - 260))}px`,
    top: above ? `${y - 40}px` : `${y + h + 10}px`,
  });
}

/* --------------------------------------------------------------- resolution */

function findTarget(step: SerializableStep): Element | null {
  return resolveTarget(document, step);
}

function track(): void {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    frame = null;
    if (!current || !target) return;
    if (!target.isConnected || !isVisible(target)) {
      // The page re-rendered under us. Re-resolve rather than ring a dead node.
      target = findTarget(current);
      if (!target) {
        hideOverlay();
        return;
      }
    }
    const r = target.getBoundingClientRect();
    paint({ x: r.x, y: r.y, width: r.width, height: r.height }, current, verifySatisfied(current));
  });
}

/* ------------------------------------------------------------ verification */

let clickedTarget = false;

function verifySatisfied(step: SerializableStep): boolean {
  return verifyStep(document, step.verify, {
    clicked: clickedTarget,
    url: location.href,
  });
}

function send(message: FromContent): void {
  try {
    chrome.runtime.sendMessage(message);
  } catch {
    /* side panel closed */
  }
}

function tick(): void {
  if (!current) return;

  if (!target && current.locator) {
    target = findTarget(current);
    if (target) {
      reportedMissing = false;
      if (!reportedFound) {
        reportedFound = true;
        const r = target.getBoundingClientRect();
        send({
          type: 'MITR_TARGET_FOUND',
          stepId: current.id,
          rect: { x: r.x, y: r.y, width: r.width, height: r.height },
          accessibleName: accessibleName(target),
        });
      }
      track();
    } else if (!reportedMissing && Date.now() > appearDeadline) {
      reportedMissing = true;
      const { tried } = resolve(document, current.locator);
      send({ type: 'MITR_TARGET_MISSING', stepId: current.id, tried });
    }
  }

  if (verifySatisfied(current)) {
    const stepId = current.id;
    track();
    send({ type: 'MITR_STEP_DONE', stepId });
    // Stop watching this step; the side panel will arm the next one.
    current = null;
    target = null;
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
    window.setTimeout(hideOverlay, 900);
  }
}

/* ------------------------------------------------------------------- arming */

function arm(step: SerializableStep): void {
  current = step;
  target = null;
  clickedTarget = false;
  reportedMissing = false;
  reportedFound = false;
  appearDeadline = Date.now() + DEFAULT_APPEAR_TIMEOUT;

  if (pollTimer !== null) window.clearInterval(pollTimer);
  pollTimer = window.setInterval(tick, POLL_MS);
  tick();
}

function disarm(): void {
  current = null;
  target = null;
  clickedTarget = false;
  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }
  hideOverlay();
}

/* ------------------------------------------------------------------ wiring */

/* ------------------------------------------------------------------ messages */

const onMessage = (
  message: ToContent,
  _sender: chrome.runtime.MessageSender,
  respond: (response?: unknown) => void,
): boolean => {
  switch (message.type) {
    case 'MITR_ARM':
      arm(message.step);
      respond({ ok: true });
      break;
    case 'MITR_DISARM':
      disarm();
      respond({ ok: true });
      break;
    case 'MITR_PING':
      respond({ ok: true, url: location.href, title: document.title });
      break;
    case 'MITR_DESCRIBE': {
      const { landmarks, actions } = describeScreen(document);
      send({ type: 'MITR_SCREEN', url: location.href, title: document.title, landmarks, actions });
      respond({ ok: true });
      break;
    }
    case 'MITR_INVENTORY':
      respond({ ok: true, inventory: buildInventory() });
      break;
    default:
      respond({ ok: false });
  }
  return true;
};

/* ------------------------------------------------------------------ install */

/**
 * Install exactly once per page, however many times we are injected.
 *
 * The guide is injected from three places — when the site is opened, from the
 * panel's readiness retry loop, and from `tabs.onUpdated`. A ping-based guard
 * in the service worker cannot make that safe, because concurrent calls all see
 * "not injected yet" and each runs `executeScript`.
 *
 * Two instances meant two click listeners, so a single real click reported
 * `MITR_STEP_DONE` twice and the lesson jumped a step — the learner silently
 * skipped a skill. A page-level flag is the only reliable guard: it does not
 * matter how the duplicate injection arrives.
 */
declare global {
  interface Window {
    __aiMitrGuideInstalled?: boolean;
  }
}

function install(): void {
  document.addEventListener(
    'click',
    (event) => {
      if (!current) return;
      const path = event.composedPath();
      if (target && path.includes(target)) {
        clickedTarget = true;
        tick();
        return;
      }
      // An off-target click is information, not a failure: the tutor uses it to
      // redirect warmly rather than let the learner wonder why nothing happened.
      const el = event.target as Element | null;
      if (el && target) {
        send({
          type: 'MITR_OFF_TARGET',
          stepId: current.id,
          description: accessibleName(el) || el.tagName.toLowerCase(),
        });
      }
    },
    true,
  );

  window.addEventListener('scroll', track, { passive: true, capture: true });
  window.addEventListener('resize', track);

  // Large apps re-render constantly; re-resolve when the tree changes.
  const observer = new MutationObserver(() => {
    if (current) track();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  chrome.runtime.onMessage.addListener(onMessage);

  send({ type: 'MITR_READY', url: location.href, title: document.title });
}

if (window.__aiMitrGuideInstalled) {
  // Already guiding this page. A repeat injection is a no-op, not a second
  // instance. Still answer a ping so the service worker knows we are here.
  try {
    chrome.runtime.sendMessage({ type: 'MITR_READY', url: location.href, title: document.title });
  } catch {
    /* panel closed */
  }
} else {
  window.__aiMitrGuideInstalled = true;
  install();
}
