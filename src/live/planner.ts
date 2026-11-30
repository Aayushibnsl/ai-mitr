import type { Locator, MarkShape } from './types';
import { matchWords, normalise } from '../engine/normalise';
import { matchStrength } from '../engine/fuzzy';
import type { Bilingual, BilingualList, Lang } from './i18n';

/**
 * The adaptive planner — why AI Mitr stops feeling scripted.
 *
 * The naive way to guide someone through Canva is to hardcode a selector per
 * step. That is worse than scripted: it is *brittle* scripted. The moment the
 * site renames a button, every lesson silently points at nothing.
 *
 * So lessons here do not name elements. They name **objectives** — "find the
 * control that starts a new design" — as weighted vocabulary plus a preferred
 * role. The planner then matches that objective against an inventory of what is
 * *actually on the page right now*, and the chosen target is whatever the real
 * page offers. Rename "Create a design" to "New design" and the objective still
 * matches, because `new` and `design` are both in its vocabulary.
 *
 * That inventory is the page's accessibility tree, read live. This is the same
 * information a native assistant gets from the platform AX API, and it is what
 * "understanding the screen" actually means in practice.
 *
 * The planner is deterministic and needs no API key. When an LLM key IS
 * configured, `llmPlanner` replaces the scoring step with a model call over the
 * same inventory — same interface, same inputs, better judgement.
 */

/** One element as the page currently reports it. */
export interface PageElement {
  role: string;
  name: string;
  testid?: string | null;
  inView?: boolean;
}

export interface PageInventory {
  url: string;
  title: string;
  elements: PageElement[];
}

/** A step the learner must accomplish, described by intent rather than selector. */
export interface Objective {
  id: string;
  label: Bilingual;
  /** Words that identify the right control. Weighted: first ones matter most. */
  vocabulary: string[];
  /** Words that disqualify a candidate (e.g. "template" when we want "blank"). */
  avoid?: string[];
  /** Preferred accessible role. A match on role is a strong signal. */
  role?: string;
  /** A stable test id, when the site genuinely has one. Checked first. */
  testid?: string;
  shape: MarkShape;
  /** Spoken instruction. `{name}` is replaced with the real button name. */
  say: Bilingual;
  simple: Bilingual;
  why: Bilingual;
  hints: BilingualList;
  /** This objective is the learner's own private business — we hand back. */
  handsBack?: boolean;
  /** Satisfied by the URL changing to contain this, instead of a click. */
  urlContains?: string;
  /** Satisfied when text of at least this length is typed into the target. */
  typeLength?: number;
  /**
   * Satisfied when a hosted app's scene contains an element of this type.
   *
   * Only meaningful for an app running inside our own page, where the app can
   * tell us what the learner made. Selecting the rectangle tool is a click;
   * drawing a rectangle is `sceneType: 'rectangle'`.
   */
  sceneType?: string;
}

export interface Goal {
  id: string;
  title: Bilingual;
  task: Bilingual;
  site: { name: string; url: string; origin: string };
  intro: Bilingual;
  outcomes: BilingualList;
  objectives: Objective[];
  /** Spoken phrases that route to this goal. */
  match: string[];
  /**
   * Terms that name this goal's site specifically. Naming a site is a decisive
   * signal: "canva पर पोस्टर" mentions the generic word "पोस्टर" too, but the
   * learner clearly asked for Canva, so the site name must outrank it.
   */
  strongMatch?: string[];
  /** True when every objective was verified against the real site by us. */
  verified: boolean;
}

/* ------------------------------------------------------------------ scoring */

/**
 * Tokenise for matching. Delegates to the shared Devanagari-safe tokenizer —
 * see `matchWords` for why rolling a regex here is a trap.
 */
const words = matchWords;

/**
 * Score how well a real page element satisfies an objective.
 *
 * Returns 0 when the element is disqualified. Higher is better.
 */
export function scoreElement(element: PageElement, objective: Objective): number {
  const name = normalise(element.name);
  const nameWords = new Set(words(element.name));

  // A genuine test id is the strongest possible signal: it is the site's own
  // stable handle for that control.
  if (objective.testid && element.testid === objective.testid) return 100;

  if (objective.avoid?.some((bad) => name.includes(normalise(bad)))) return 0;

  let score = 0;
  objective.vocabulary.forEach((term, index) => {
    const weight = Math.max(1, objective.vocabulary.length - index);
    const t = normalise(term);
    if (!t) return;
    if (nameWords.has(t)) score += weight * 2;
    else if (name.includes(t)) score += weight;
  });

  if (score === 0) return 0;

  if (objective.role && element.role === objective.role) score += 6;
  else if (objective.role && element.role !== objective.role) score -= 2;

  // A short, precise label beats a paragraph that merely contains the words.
  if (element.name.length <= 28) score += 3;
  else if (element.name.length > 60) score -= 3;

  if (element.inView) score += 2;

  return Math.max(0, score);
}

export interface PlannedStep {
  objective: Objective;
  /** The real element chosen from the live page. */
  match: PageElement | null;
  /** A locator that addresses that real element. */
  locator: Locator | null;
  confidence: number;
  /** Alternatives, for "ये नहीं तो वो" and for honest reporting. */
  runnersUp: PageElement[];
}

/**
 * Choose the target for an objective from what is actually on the page.
 */
export function plan(inventory: PageInventory, objective: Objective): PlannedStep {
  const scored = inventory.elements
    .map((element) => ({ element, score: scoreElement(element, objective) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  if (!best) {
    return { objective, match: null, locator: null, confidence: 0, runnersUp: [] };
  }

  return {
    objective,
    match: best.element,
    locator: locatorFor(best.element, objective),
    confidence: best.score,
    runnersUp: scored.slice(1, 4).map((row) => row.element),
  };
}

/** Build the most durable locator available for a chosen element. */
export function locatorFor(element: PageElement, objective: Objective): Locator {
  const candidates: Locator[] = [];

  if (element.testid) candidates.push({ kind: 'testid', id: element.testid });
  if (element.name) {
    candidates.push({ kind: 'role', role: element.role, name: element.name, exact: true });
    candidates.push({ kind: 'text', text: element.name, exact: true });
  }
  if (objective.testid) candidates.push({ kind: 'testid', id: objective.testid });

  if (candidates.length === 1) return candidates[0] as Locator;
  return { kind: 'any', of: candidates };
}

/**
 * Fill `{name}` in an objective's spoken lines with the control's real name, so
 * the instruction says what the learner can actually see on screen.
 */
export function phrase(template: string, element: PageElement | null): string {
  if (!element) return template.replace(/\{name\}/g, 'वो बटन');
  return template.replace(/\{name\}/g, `“${element.name}”`);
}

/* ------------------------------------------------------- goal routing */

/** Pick the goal that best matches what the learner said. Keyless. */
export function routeGoal(utterance: string, goals: readonly Goal[]): Goal | null {

  let best: { goal: Goal; score: number } | null = null;
  for (const goal of goals) {
    let score = 0;
    for (const term of goal.match) {
      // Tolerant: a recogniser that hears "पोस्तर" for "पोस्टर" must still
      // route to the poster lesson rather than fall through to a generic reply.
      score += matchStrength(utterance, term).score;
    }
    for (const term of goal.strongMatch ?? []) {
      score += matchStrength(utterance, term).score * 3;
    }
    if (score > 0 && (!best || score > best.score)) best = { goal, score };
  }

  return best && best.score >= 2 ? best.goal : null;
}

/**
 * Describe the current screen in the learner's language.
 *
 * This answers the question a beginner actually has when an unfamiliar
 * interface appears — not "where do I click" but "what am I looking at".
 */
export function describeScreen(inventory: PageInventory, lang: Lang): string {
  // Nameless controls are targetable by test id but have nothing a learner
  // could be told to look for, so they are never read out loud.
  const named = inventory.elements.filter((e) => e.name);
  const buttons = named.filter((e) => e.role === 'button' && e.inView).slice(0, 6);
  const links = named.filter((e) => e.role === 'link' && e.inView).slice(0, 4);
  const quote = (items: PageElement[]) => items.map((i) => `\u201c${i.name}\u201d`).join(', ');

  const parts: string[] = [];
  if (lang === 'hi') {
    parts.push(`\u0906\u092a \u0905\u092d\u0940 \u201c${inventory.title}\u201d \u092a\u0930 \u0939\u0948\u0902\u0964`);
    if (buttons.length) parts.push(`\u092f\u0939\u093e\u0901 ${buttons.length} \u092c\u091f\u0928 \u0926\u093f\u0916 \u0930\u0939\u0947 \u0939\u0948\u0902 \u2014 ${quote(buttons)}\u0964`);
    if (links.length) parts.push(`\u0915\u0941\u091b \u0915\u0921\u093c\u093f\u092f\u093e\u0901 \u092d\u0940 \u0939\u0948\u0902 \u2014 ${quote(links)}\u0964`);
    if (!buttons.length && !links.length) {
      parts.push('\u0905\u092d\u0940 \u0907\u0938 \u092a\u0928\u094d\u0928\u0947 \u092a\u0930 \u0915\u094b\u0908 \u092c\u091f\u0928 \u0938\u093e\u092f\u093c \u0928\u0939\u0940\u0902 \u0926\u093f\u0916 \u0930\u0939\u093e\u0964 \u091c\u093c\u0930\u093e \u0928\u0940\u091a\u0947 \u0916\u093f\u0938\u0915\u093e\u0907\u092f\u0947\u0964');
    }
  } else {
    parts.push(`You are on \u201c${inventory.title}\u201d.`);
    if (buttons.length) parts.push(`I can see ${buttons.length} buttons \u2014 ${quote(buttons)}.`);
    if (links.length) parts.push(`There are also some links \u2014 ${quote(links)}.`);
    if (!buttons.length && !links.length) {
      parts.push('I cannot see any buttons on this page yet. Try scrolling down and I will look again.');
    }
  }
  return parts.join(' ');
}
