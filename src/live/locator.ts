import type { Locator } from './types';

/**
 * The locator engine — AI Mitr's screen awareness on real websites.
 *
 * This resolves "the Create a design button" to an actual element on a page we
 * do not own, by computing each candidate's **accessible role** and
 * **accessible name** — the same two properties a native assistant reads
 * through the platform accessibility API. On the web, the DOM *is* the
 * accessibility tree, so no screenshot, OCR or vision model is needed, and the
 * result is exact rather than probabilistic.
 *
 * Everything here is deliberately defensive. We are a guest on someone else's
 * page: markup changes without notice, React re-renders mid-resolution, and
 * large apps ship A/B variants. A locator that fails must fail loudly to the
 * tutor, never silently mark the wrong button.
 */

/* ---------------------------------------------------------------- text utils */

/** Collapse whitespace and case for comparison. Pure. */
export function normaliseText(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
}

/** Does an accessible name match the wanted name? Pure. */
export function nameMatches(actual: string, wanted: string, exact = false): boolean {
  const a = normaliseText(actual);
  const w = normaliseText(wanted);
  if (!a || !w) return false;
  return exact ? a === w : a.includes(w);
}

/* ------------------------------------------------------------ role + name */

const IMPLICIT_ROLE: Record<string, string> = {
  BUTTON: 'button',
  A: 'link',
  TEXTAREA: 'textbox',
  SELECT: 'combobox',
  H1: 'heading',
  H2: 'heading',
  H3: 'heading',
  H4: 'heading',
  H5: 'heading',
  H6: 'heading',
  NAV: 'navigation',
  MAIN: 'main',
  HEADER: 'banner',
  FOOTER: 'contentinfo',
  FORM: 'form',
  IMG: 'img',
  UL: 'list',
  OL: 'list',
  LI: 'listitem',
  TABLE: 'table',
  DIALOG: 'dialog',
};

const INPUT_TYPE_ROLE: Record<string, string> = {
  button: 'button',
  submit: 'button',
  reset: 'button',
  image: 'button',
  checkbox: 'checkbox',
  radio: 'radio',
  range: 'slider',
  search: 'searchbox',
  text: 'textbox',
  email: 'textbox',
  tel: 'textbox',
  url: 'textbox',
  password: 'textbox',
  number: 'spinbutton',
};

/** The element's accessible role: explicit `role`, else the implicit one. */
export function roleOf(el: Element): string {
  const explicit = el.getAttribute('role');
  if (explicit) return explicit.trim().split(/\s+/)[0]?.toLowerCase() ?? '';

  const tag = el.tagName;
  if (tag === 'INPUT') {
    const type = (el.getAttribute('type') ?? 'text').toLowerCase();
    return INPUT_TYPE_ROLE[type] ?? 'textbox';
  }
  if (tag === 'A') return el.hasAttribute('href') ? 'link' : 'generic';
  if (el.hasAttribute('contenteditable') && el.getAttribute('contenteditable') !== 'false') {
    return 'textbox';
  }
  return IMPLICIT_ROLE[tag] ?? 'generic';
}

/**
 * The element's accessible name, following the precedence that matters in
 * practice: aria-labelledby, aria-label, a associated label, alt, value,
 * placeholder, text content, title.
 */
export function accessibleName(el: Element): string {
  const byIds = el.getAttribute('aria-labelledby');
  if (byIds) {
    const parts = byIds
      .split(/\s+/)
      .map((id) => el.ownerDocument.getElementById(id)?.textContent ?? '')
      .filter(Boolean);
    if (parts.length) return normaliseRaw(parts.join(' '));
  }

  const label = el.getAttribute('aria-label');
  if (label?.trim()) return normaliseRaw(label);

  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
    const id = el.getAttribute('id');
    if (id) {
      const forLabel = el.ownerDocument.querySelector(`label[for="${cssEscape(id)}"]`);
      if (forLabel?.textContent?.trim()) return normaliseRaw(forLabel.textContent);
    }
    const wrapping = el.closest('label');
    if (wrapping?.textContent?.trim()) return normaliseRaw(wrapping.textContent);

    const input = el as HTMLInputElement;
    const type = (input.getAttribute('type') ?? '').toLowerCase();
    if (type === 'button' || type === 'submit' || type === 'reset') {
      if (input.value?.trim()) return normaliseRaw(input.value);
    }
    const placeholder = el.getAttribute('placeholder');
    if (placeholder?.trim()) return normaliseRaw(placeholder);
  }

  if (el.tagName === 'IMG') {
    const alt = el.getAttribute('alt');
    if (alt?.trim()) return normaliseRaw(alt);
  }

  // Visible text, ignoring anything explicitly hidden from the tree.
  const text = visibleTextOf(el);
  if (text) return text;

  const title = el.getAttribute('title');
  if (title?.trim()) return normaliseRaw(title);

  return '';
}

function normaliseRaw(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function cssEscape(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(value);
  return value.replace(/["\\]/g, '\\$&');
}

/** Text content, skipping aria-hidden subtrees and script/style. */
export function visibleTextOf(el: Element): string {
  let out = '';
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out += node.textContent ?? '';
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const child = node as Element;
    if (child.getAttribute('aria-hidden') === 'true') return;
    if (child.tagName === 'SCRIPT' || child.tagName === 'STYLE' || child.tagName === 'SVG') return;
    child.childNodes.forEach(walk);
  };
  el.childNodes.forEach(walk);
  return normaliseRaw(out);
}

/* ------------------------------------------------------------- visibility */

/** Is the element actually on screen and interactable? */
export function isVisible(el: Element): boolean {
  const html = el as HTMLElement;
  if (!el.isConnected) return false;
  if (el.getAttribute('aria-hidden') === 'true') return false;
  if (html.hasAttribute('disabled')) return false;

  const rect = el.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return false;

  const view = el.ownerDocument.defaultView;
  if (!view) return false;
  const style = view.getComputedStyle(html);
  if (style.visibility === 'hidden' || style.display === 'none') return false;
  if (Number(style.opacity) === 0) return false;

  return true;
}

/**
 * The element a learner actually sees and clicks for a given control.
 *
 * Real interfaces are full of controls whose semantic element is deliberately
 * invisible: a checkbox or radio at `opacity: 0`, stretched over a styled
 * `<label>` that draws the icon. Excalidraw's entire toolbar is built this way,
 * and so are most design systems' switches and segmented controls.
 *
 * Treating the hidden input as "not on screen" would make the tutor blind to
 * those controls, and ringing the input itself would draw a 13-pixel circle in
 * the corner of the button the learner is looking at. Both are wrong for the
 * same reason: the control's identity lives on the input, but its body is the
 * label. This returns the body.
 */
export function paintTarget(el: Element): Element {
  if (el.tagName === 'INPUT' || el.tagName === 'SELECT') {
    const label = el.closest('label');
    if (label && !isVisible(el) && isVisible(label)) return label;
  }
  return el;
}

/** Visible to the learner, whether in its own right or through its label. */
export function isReachable(el: Element): boolean {
  return isVisible(paintTarget(el));
}

/**
 * Did this click land on the step's target?
 *
 * Checks the label body as well as the control, because a click on a styled
 * label is how these controls are operated — and because the browser's own
 * label-activation forwarding means both elements legitimately represent the
 * same gesture.
 */
export function clickHitsTarget(target: Element, clicked: EventTarget | null): boolean {
  if (!(clicked instanceof Node)) return false;
  return target.contains(clicked) || paintTarget(target).contains(clicked);
}

/** Visible and inside (or near) the viewport. */
export function isInViewport(el: Element): boolean {
  const view = el.ownerDocument.defaultView;
  if (!view) return false;
  const r = el.getBoundingClientRect();
  return r.bottom > -40 && r.right > -40 && r.top < view.innerHeight + 40 && r.left < view.innerWidth + 40;
}

/* --------------------------------------------------------------- resolution */

const INTERACTIVE = [
  'button',
  'a[href]',
  'input',
  'textarea',
  'select',
  '[role]',
  '[contenteditable]',
  '[tabindex]',
  '[onclick]',
].join(',');

export interface ResolveResult {
  element: Element | null;
  /** Human-readable description of what was tried, for honest failure reports. */
  tried: string[];
  accessibleName: string;
}

/**
 * Resolve a locator to one element.
 *
 * Returns the best visible candidate. Prefers elements already in the viewport,
 * then the smallest match — a tight control rather than a container that merely
 * contains the text, which is the usual cause of a ring around half the page.
 */
export function resolve(root: Document | Element, locator: Locator): ResolveResult {
  const tried: string[] = [];
  const candidates = collect(root, locator, tried);
  const visible = candidates.filter(isReachable);
  if (visible.length === 0) {
    return { element: null, tried, accessibleName: '' };
  }

  const ranked = visible.sort((a, b) => {
    const av = isInViewport(paintTarget(a)) ? 0 : 1;
    const bv = isInViewport(paintTarget(b)) ? 0 : 1;
    if (av !== bv) return av - bv;
    const ar = paintTarget(a).getBoundingClientRect();
    const br = paintTarget(b).getBoundingClientRect();
    return ar.width * ar.height - br.width * br.height;
  });

  const element = ranked[0] ?? null;
  return {
    element,
    tried,
    accessibleName: element ? accessibleName(element) : '',
  };
}

function collect(root: Document | Element, locator: Locator, tried: string[]): Element[] {
  switch (locator.kind) {
    case 'any': {
      for (const inner of locator.of) {
        const found = collect(root, inner, tried).filter(isReachable);
        if (found.length) return found;
      }
      return [];
    }

    case 'css': {
      tried.push(`css: ${locator.selector}`);
      return safeQueryAll(root, locator.selector);
    }

    case 'testid': {
      tried.push(`testid: ${locator.id}`);
      return [
        ...safeQueryAll(root, `[data-testid="${cssEscape(locator.id)}"]`),
        ...safeQueryAll(root, `[data-test-id="${cssEscape(locator.id)}"]`),
        ...safeQueryAll(root, `[data-test="${cssEscape(locator.id)}"]`),
      ];
    }

    case 'aria': {
      tried.push(`aria-label: ${locator.label}`);
      return safeQueryAll(root, '[aria-label]').filter((el) =>
        nameMatches(el.getAttribute('aria-label') ?? '', locator.label),
      );
    }

    case 'placeholder': {
      tried.push(`placeholder: ${locator.text}`);
      return safeQueryAll(root, '[placeholder]').filter((el) =>
        nameMatches(el.getAttribute('placeholder') ?? '', locator.text),
      );
    }

    case 'role': {
      tried.push(`role=${locator.role} name="${locator.name}"`);
      return safeQueryAll(root, INTERACTIVE).filter(
        (el) =>
          roleOf(el) === locator.role.toLowerCase() &&
          nameMatches(accessibleName(el), locator.name, locator.exact),
      );
    }

    case 'text': {
      tried.push(`text: "${locator.text}"`);
      // Only consider plausibly interactive elements, so we do not ring a
      // <body> that happens to contain the words.
      return safeQueryAll(root, INTERACTIVE).filter((el) =>
        nameMatches(accessibleName(el), locator.text, locator.exact),
      );
    }

    default:
      return [];
  }
}

function safeQueryAll(root: Document | Element, selector: string): Element[] {
  try {
    return Array.from(root.querySelectorAll(selector));
  } catch {
    return []; // an invalid selector must never throw into the page
  }
}

/* ------------------------------------------------------- screen description */

/**
 * Describe what is on the current page, for "मैं कहाँ हूँ?" / "यहाँ क्या है?".
 *
 * This is the conversational half of screen awareness: not "where do I click"
 * but "what am I even looking at", which is the question a beginner actually
 * has when an unfamiliar interface appears.
 */
export function describeScreen(doc: Document): { landmarks: string[]; actions: string[] } {
  const landmarks: string[] = [];
  const seenLandmark = new Set<string>();
  for (const el of Array.from(doc.querySelectorAll('h1, h2, [role="heading"]')).slice(0, 40)) {
    if (!isVisible(el)) continue;
    const name = accessibleName(el);
    if (!name || name.length > 90) continue;
    const key = normaliseText(name);
    if (seenLandmark.has(key)) continue;
    seenLandmark.add(key);
    landmarks.push(name);
    if (landmarks.length >= 6) break;
  }

  const actions: string[] = [];
  const seenAction = new Set<string>();
  for (const el of Array.from(doc.querySelectorAll('button, a[href], [role="button"]'))) {
    if (!isVisible(el) || !isInViewport(el)) continue;
    const name = accessibleName(el);
    if (!name || name.length > 40) continue;
    const key = normaliseText(name);
    if (seenAction.has(key)) continue;
    seenAction.add(key);
    actions.push(name);
    if (actions.length >= 12) break;
  }

  return { landmarks, actions };
}
