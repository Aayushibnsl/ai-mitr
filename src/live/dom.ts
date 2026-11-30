import type { PageInventory } from './planner';
import type { LiveVerify, SerializableStep } from './types';
import {
  accessibleName,
  clickHitsTarget,
  isInViewport,
  isReachable,
  normaliseText,
  paintTarget,
  resolve,
  roleOf,
} from './locator';

/**
 * Re-exported so callers reading a live interface have one import.
 * Their home is `locator.ts`, because deciding what counts as visible and
 * which element carries a control's body is a locator concern.
 */
export { clickHitsTarget, isReachable, paintTarget };

/**
 * Reading a live interface: inventory, target resolution, and verification.
 *
 * These three operations are what "understanding the screen" actually means,
 * and they are deliberately root-scoped rather than hardwired to `document`.
 * The Chrome extension passes the whole page. The web studio passes the
 * container holding a real app mounted inside our own page — the real
 * Excalidraw, from its own npm package, same-origin and therefore readable.
 *
 * One implementation serves both. If accessible-name computation drifted
 * between the extension and the studio, a lesson verified in one surface would
 * silently mis-teach in the other, so there is exactly one copy of it.
 */

/**
 * Anything a learner could plausibly be asked to operate.
 *
 * Deliberately broad: real apps build controls out of divs with roles far more
 * often than out of `<button>`, and a lesson that could only see real buttons
 * would be blind to most of the interfaces people actually need help with.
 */
export const INVENTORY_SELECTOR =
  'button, a[href], input, textarea, select, [role], [contenteditable], [tabindex]';

/** The longest accessible name worth indexing; beyond this it is prose, not a label. */
const MAX_NAME = 80;

/** How many elements to report. Enough for a dense app, bounded for the planner. */
export const INVENTORY_LIMIT = 150;

/**
 * Build the inventory the planner matches objectives against.
 *
 * This is read live on every step, which is the point: the planner is never
 * working from a hardcoded or stale picture of the interface. Rename a button
 * and the objective still finds it, because objectives name intent and this
 * names reality.
 */
export function buildInventory(
  root: ParentNode,
  url: string,
  title: string,
): PageInventory {
  const seen = new Set<string>();
  const elements: PageInventory['elements'] = [];

  for (const el of Array.from(root.querySelectorAll(INVENTORY_SELECTOR))) {
    if (!isReachable(el)) continue;
    const name = accessibleName(el);
    if (name.length > MAX_NAME) continue;
    const testid =
      el.getAttribute('data-testid') ??
      el.getAttribute('data-test-id') ??
      el.getAttribute('data-test');
    /*
     * A control with neither a name nor a stable handle cannot be taught: there
     * is no honest way to tell the learner which one we mean. But a nameless
     * control that the app itself identifies — Excalidraw's menu button has a
     * `data-testid` and no accessible label — is targetable, and objectives
     * carry a `testid` field for exactly this case. Such an element is recorded
     * with an empty name rather than a invented one, so nothing ever speaks a
     * developer string to a learner.
     */
    if (!name && !testid) continue;
    const role = roleOf(el);
    // Role plus name is the identity a learner perceives, so two controls that
    // look identical are indexed once. Keeping both would let the planner pick
    // the hidden twin of the button we are describing.
    const key = `${role}|${normaliseText(name) || `#${testid}`}`;
    if (seen.has(key)) continue;
    seen.add(key);
    elements.push({
      role,
      name,
      testid,
      inView: isInViewport(paintTarget(el)),
    });
    if (elements.length >= INVENTORY_LIMIT) break;
  }

  return { url, title, elements };
}

/** Resolve the element a planned step points at, or null when it is not there. */
export function findTarget(
  root: Document | Element,
  step: Pick<SerializableStep, 'locator'>,
): Element | null {
  if (!step.locator) return null;
  return resolve(root, step.locator).element;
}

/** Everything verification needs that cannot be read from the DOM alone. */
export interface VerifyContext {
  /** The learner has clicked the armed target since it was armed. */
  clicked: boolean;
  /** The URL to test `url-contains` / `url-matches` against. */
  url: string;
  /**
   * Element types currently present in a hosted app's own document model —
   * Excalidraw's scene, for instance.
   *
   * This is the only signal that proves the learner *drew* something rather
   * than merely selecting a tool, and it comes from the app itself rather than
   * from us inferring intent from mouse events.
   */
  sceneTypes?: readonly string[];
}

/**
 * Has the learner accomplished the step?
 *
 * Every branch asks the interface, never our own record of what we told the
 * learner to do. A step advances because the work happened.
 */
export function verifySatisfied(
  root: Document | Element,
  verify: LiveVerify,
  ctx: VerifyContext,
): boolean {
  switch (verify.kind) {
    case 'clicked':
      return ctx.clicked;
    case 'url-contains':
      return ctx.url.includes(verify.value);
    case 'url-matches':
      try {
        return new RegExp(verify.pattern).test(ctx.url);
      } catch {
        // A malformed pattern must not read as "accomplished".
        return false;
      }
    case 'element-visible':
      return resolve(root, verify.locator).element !== null;
    case 'element-gone':
      return resolve(root, verify.locator).element === null;
    case 'value-length': {
      const element = resolve(root, verify.locator).element;
      if (!element) return false;
      const value = (element as HTMLInputElement).value ?? element.textContent ?? '';
      return value.trim().length >= verify.min;
    }
    case 'scene-has':
      return (ctx.sceneTypes ?? []).includes(verify.elementType);
    case 'learner-confirms':
      // Only the learner can satisfy this one. Signing in is their business.
      return false;
    default:
      return false;
  }
}
