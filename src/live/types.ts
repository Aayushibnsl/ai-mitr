/**
 * Live-site guidance types.
 *
 * This is the real-website counterpart to the simulated lesson: the same
 * declarative "address a control, then verify state independently" model, but
 * resolved against a page AI Mitr does not own.
 *
 * The locator kinds mirror the contract REA uses for browser scenarios, which
 * requires an element's exact accessible name rather than a guessed selector.
 * Reading role + accessible name IS the screen awareness here: it is the web's
 * accessibility tree, the same surface a native assistant reads through the
 * platform AX API.
 */

export type Locator =
  /** Accessible role plus accessible name — the primary, most durable form. */
  | { kind: 'role'; role: string; name: string; exact?: boolean }
  /** Visible text content. */
  | { kind: 'text'; text: string; exact?: boolean }
  /** aria-label, exactly. */
  | { kind: 'aria'; label: string }
  /** Input placeholder. */
  | { kind: 'placeholder'; text: string }
  /** data-testid / data-test-id, which large apps often keep stable. */
  | { kind: 'testid'; id: string }
  /** Last resort: a CSS selector. Brittle across redesigns; use sparingly. */
  | { kind: 'css'; selector: string }
  /** Any of several, tried in order. Lets one step survive A/B variants. */
  | { kind: 'any'; of: Locator[] };

/**
 * How a step is confirmed complete.
 *
 * Deliberately separate from the locator, so readiness is never inferred from
 * the click itself — the same rule the simulated lesson follows.
 */
export type LiveVerify =
  /** The learner clicked the located element. */
  | { kind: 'clicked' }
  /** The page URL contains this fragment. */
  | { kind: 'url-contains'; value: string }
  /** The URL matches this pattern (string source of a RegExp). */
  | { kind: 'url-matches'; pattern: string }
  /** Some element matching this locator now exists and is visible. */
  | { kind: 'element-visible'; locator: Locator }
  /** An element matching this locator has stopped existing. */
  | { kind: 'element-gone'; locator: Locator }
  /** The located field has a non-empty value of at least this length. */
  | { kind: 'value-length'; locator: Locator; min: number }
  /**
   * An app hosted inside our own page reports an element of this type in its
   * scene — Excalidraw's `rectangle`, for instance.
   *
   * Clicking a drawing tool is not drawing, and no mouse-event heuristic of
   * ours could tell the difference honestly. This asks the app itself what the
   * learner actually produced, which is why it is only available where the app
   * runs same-origin: the web studio, never a third-party site.
   */
  | { kind: 'scene-has'; elementType: string }
  /**
   * Not machine-observable. The learner says "हो गया" / presses Done.
   *
   * This is the honest escape hatch, and the reason it exists is worth stating:
   * on a site we do not own, some steps genuinely cannot be observed — exactly
   * the limitation HeyClicky's own API documents for `waitForUser()`. We use it
   * only where it is true, and the lesson marks it so the learner knows.
   */
  | { kind: 'learner-confirms' };

export type MarkShape = 'ring' | 'frame' | 'type-here' | 'scroll';

export interface LiveStep {
  id: string;
  /** Short progress label. */
  label: string;
  /** The control to mark. Omitted for a pure "read this / wait" beat. */
  locator?: Locator;
  shape: MarkShape;
  verify: LiveVerify;
  /** Spoken instruction, Hindi. One sentence. */
  say: string;
  /** Simpler re-explanation for "समझ नहीं आया". */
  simple: string;
  /** Spoken after success — the transferable understanding. */
  why: string;
  hints: string[];
  /**
   * True when this step hands control back to the learner for something we must
   * never automate or observe: signing in, typing a password, paying.
   */
  handsBack?: boolean;
  /** Seconds to wait for the target to appear before offering help. */
  appearTimeoutMs?: number;
}

export interface LiveLesson {
  id: string;
  /** What the learner asked for, in their words. */
  title: string;
  /** Short task label, shown as a chip. */
  task: string;
  /** The site this lesson runs on. */
  site: { name: string; url: string; origin: string };
  /** Spoken intro, before the site opens. */
  intro: string;
  /** What the learner will be able to do alone afterwards. */
  outcomes: string[];
  steps: LiveStep[];
  /** Keywords that route a spoken request to this lesson. */
  match: string[];
}

/* ------------------------------------------------------------------ messaging */

/** Side panel → content script. */
export type ToContent =
  | { type: 'MITR_ARM'; step: SerializableStep }
  | { type: 'MITR_DISARM' }
  | { type: 'MITR_PING' }
  | { type: 'MITR_DESCRIBE' }
  /** Send back a full role+name inventory, which the planner matches against. */
  | { type: 'MITR_INVENTORY' };

/** The subset of a step the content script needs. Must be structured-cloneable. */
export interface SerializableStep {
  id: string;
  label: string;
  locator?: Locator;
  shape: MarkShape;
  verify: LiveVerify;
  stepNumber: number;
  totalSteps: number;
}

/** Content script → side panel. */
export type FromContent =
  | { type: 'MITR_READY'; url: string; title: string }
  /** The target was found and marked. */
  | { type: 'MITR_TARGET_FOUND'; stepId: string; rect: Rect; accessibleName: string }
  /** The target could not be found after the timeout. */
  | { type: 'MITR_TARGET_MISSING'; stepId: string; tried: string[] }
  /** The step's verify predicate became true. */
  | { type: 'MITR_STEP_DONE'; stepId: string }
  /** The learner clicked somewhere that is not the target. */
  | { type: 'MITR_OFF_TARGET'; stepId: string; description: string }
  /** A description of what is on screen, for "यहाँ क्या है?" */
  | { type: 'MITR_SCREEN'; url: string; title: string; landmarks: string[]; actions: string[] };

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}
