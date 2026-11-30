import type { Goal, Objective, PageInventory, PlannedStep } from './planner';
import { describeScreen, phrase, plan, routeGoal } from './planner';
import { anyMatch } from '../engine/fuzzy';
import { LIVE_GOALS } from './goals';
import type { Lang } from './i18n';
import { t, tList } from './i18n';
import type { LiveVerify, SerializableStep } from './types';

/**
 * The live session — the conversational brain for real-website guidance.
 *
 * Pure functions over a state object: no React, no chrome APIs, no DOM. That
 * keeps the teaching decisions testable, which matters more here than in the
 * simulated lesson because the inputs now come from websites we do not control.
 *
 * A step's target is NOT written down in advance: `advance()` re-plans against a
 * fresh inventory of what is on the page right now, so the same objective finds
 * the right control whether the site calls it "Create a design" or "New design".
 */

export type LivePhase =
  | { kind: 'idle' }
  | { kind: 'opening'; goal: Goal }
  | { kind: 'guiding'; goal: Goal; index: number }
  | { kind: 'searching'; goal: Goal; index: number }
  | { kind: 'handed-back'; goal: Goal; index: number }
  | { kind: 'done'; goal: Goal };

export interface LiveState {
  phase: LivePhase;
  lang: Lang;
  /** The line to speak and subtitle. */
  line: string;
  /** Last substantive instruction, for "say it again". */
  lastInstruction: string;
  /** The step currently armed in the page, if any. */
  armed: SerializableStep | null;
  hintLevel: number;
  /** Everything said so far, so follow-up questions have context. */
  transcriptLog: Array<{ who: 'learner' | 'mitr'; text: string }>;
  /** The live page as last reported. */
  inventory: PageInventory | null;
  /** Non-fatal notice, e.g. "I could not find that button". */
  notice: string | null;
  /** Bumped on every line change, so the speech effect can be idempotent. */
  seq: number;
}

const GREETING: Record<Lang, string> = {
  hi: 'नमस्ते! बोलिए — क्या सीखना है? मैं असली वेबसाइट खोलकर, बटन पर घेरा बनाकर सिखाऊँगा।',
  en: "Hello! Tell me what you want to learn. I'll open the real website, ring the right button, and teach you.",
};

const NO_GOAL: Record<Lang, string> = {
  hi: 'मैं अभी ये सिखा सकता हूँ — पोस्टर बनाना, इंटरनेट पर खोजना, Canva, और ChatGPT। इनमें से क्या सीखना है?',
  en: 'I can teach these right now — making a poster, searching the internet, Canva, and ChatGPT. Which one?',
};

export function makeInitialState(lang: Lang = 'hi'): LiveState {
  return {
    phase: { kind: 'idle' },
    lang,
    line: GREETING[lang],
    lastInstruction: '',
    armed: null,
    hintLevel: 0,
    transcriptLog: [],
    inventory: null,
    notice: null,
    seq: 0,
  };
}

export const initialLiveState = makeInitialState('hi');

function log(state: LiveState, who: 'learner' | 'mitr', text: string): LiveState['transcriptLog'] {
  return [...state.transcriptLog, { who, text }].slice(-24);
}

function speak(state: LiveState, text: string, instruction = false): LiveState {
  return {
    ...state,
    line: text,
    seq: state.seq + 1,
    notice: null,
    transcriptLog: log(state, 'mitr', text),
    ...(instruction ? { lastInstruction: text } : {}),
  };
}

export function currentObjective(state: LiveState): Objective | null {
  const phase = state.phase;
  if (phase.kind === 'guiding' || phase.kind === 'searching' || phase.kind === 'handed-back') {
    return phase.goal.objectives[phase.index] ?? null;
  }
  return null;
}

export function currentGoal(state: LiveState): Goal | null {
  const phase = state.phase;
  return 'goal' in phase ? phase.goal : null;
}

/** Switch language. Re-speaks the current line so the change is audible. */
export function setLang(state: LiveState, lang: Lang): LiveState {
  if (lang === state.lang) return state;
  const next = { ...state, lang };
  const objective = currentObjective(next);
  if (objective) {
    return speak(next, t(objective.say, lang).replace(/\{name\}/g, '…'), true);
  }
  const goal = currentGoal(next);
  if (goal && next.phase.kind === 'done') {
    return speak(next, t(goal.intro, lang));
  }
  return speak(next, GREETING[lang]);
}

function verifyFor(objective: Objective): LiveVerify {
  if (objective.urlContains) return { kind: 'url-contains', value: objective.urlContains };
  if (objective.handsBack) return { kind: 'learner-confirms' };
  // Asked for a drawing, not a click: the hosted app reports what was made.
  if (objective.sceneType) return { kind: 'scene-has', elementType: objective.sceneType };
  return { kind: 'clicked' };
}

export function armFor(
  planned: PlannedStep,
  index: number,
  total: number,
  lang: Lang,
): SerializableStep | null {
  if (!planned.locator) return null;
  const objective = planned.objective;
  let verify = verifyFor(objective);

  // Typing is observable when we hold the field reference, so prefer that over
  // asking the learner to confirm.
  if (objective.typeLength) {
    verify = { kind: 'value-length', locator: planned.locator, min: objective.typeLength };
  }

  return {
    id: objective.id,
    label: t(objective.label, lang),
    locator: planned.locator,
    shape: objective.shape,
    verify,
    stepNumber: index + 1,
    totalSteps: total,
  };
}

/* --------------------------------------------------------------- lifecycle */

/** The learner asked for something. Route it to a goal. */
export function requestGoal(state: LiveState, utterance: string): LiveState {
  const withLearner = { ...state, transcriptLog: log(state, 'learner', utterance) };
  const goal = routeGoal(utterance, LIVE_GOALS);

  if (!goal) return speak(withLearner, NO_GOAL[state.lang]);

  return speak(
    { ...withLearner, phase: { kind: 'opening', goal }, hintLevel: 0 },
    t(goal.intro, state.lang),
    true,
  );
}

/** Start a goal directly, from the picker. Bypasses keyword routing entirely. */
export function startGoal(state: LiveState, goal: Goal): LiveState {
  return speak(
    { ...state, phase: { kind: 'opening', goal }, hintLevel: 0, armed: null },
    t(goal.intro, state.lang),
    true,
  );
}

/**
 * The site is open and we have an inventory. Plan the objective at `index` and
 * arm it — or report honestly that the control is not on this screen.
 */
export function advance(state: LiveState, index: number, inventory: PageInventory): LiveState {
  const goal = currentGoal(state);
  if (!goal) return state;
  const lang = state.lang;

  const objective = goal.objectives[index];
  if (!objective) {
    const line =
      lang === 'hi'
        ? `बधाई हो! आपने ${goal.site.name} पर ये काम खुद पूरा किया। अब आप इसे अकेले दोहरा सकते हैं।`
        : `Congratulations! You finished this on ${goal.site.name} yourself. You can do it alone now.`;
    return speak({ ...state, phase: { kind: 'done', goal }, armed: null }, line, true);
  }

  const next = { ...state, inventory, hintLevel: 0 };

  /*
   * Some objectives are not about finding a control at all.
   *
   * "Click the rectangle tool" is a control to locate. "Now draw the
   * rectangle" is work on the canvas, and a drawing surface has no accessible
   * name to match — correctly so, since there is nothing there to name. The
   * proof of such a step is what appears in the app's own scene, so it arms
   * without a locator and the surface itself is marked instead.
   */
  if (objective.sceneType) {
    const armed: SerializableStep = {
      id: objective.id,
      label: t(objective.label, lang),
      shape: objective.shape,
      verify: { kind: 'scene-has', elementType: objective.sceneType },
      stepNumber: index + 1,
      totalSteps: goal.objectives.length,
    };
    return speak(
      { ...next, phase: { kind: 'guiding', goal, index }, armed },
      phrase(t(objective.say, lang), null),
      true,
    );
  }

  const planned = plan(inventory, objective);

  if (!planned.match || !planned.locator) {
    // Honest failure. Ringing the closest wrong thing would teach something false.
    const label = t(objective.label, lang);
    const line =
      lang === 'hi'
        ? `मुझे इस पन्ने पर ${label} नहीं दिख रहा। ज़रा नीचे खिसकाइए, या बताइए स्क्रीन पर क्या दिख रहा है — मैं फिर देखता हूँ।`
        : `I cannot see ${label} on this page. Try scrolling, or tell me what you can see and I will look again.`;
    return speak(
      {
        ...next,
        phase: { kind: 'searching', goal, index },
        armed: null,
        notice: lang === 'hi' ? `“${label}” इस स्क्रीन पर नहीं मिला।` : `"${label}" not found on this screen.`,
      },
      line,
    );
  }

  const armed = armFor(planned, index, goal.objectives.length, lang);
  const line = phrase(t(objective.say, lang), planned.match);

  if (objective.handsBack) {
    return speak({ ...next, phase: { kind: 'handed-back', goal, index }, armed }, line, true);
  }
  return speak({ ...next, phase: { kind: 'guiding', goal, index }, armed }, line, true);
}

/** The armed step's predicate came true. */
export function stepDone(state: LiveState, inventory: PageInventory | null): LiveState {
  const goal = currentGoal(state);
  const objective = currentObjective(state);
  const phase = state.phase;
  if (!goal || !objective || !('index' in phase)) return state;

  const why = t(objective.why, state.lang);
  const after = speak({ ...state, armed: null }, why);
  const nextIndex = phase.index + 1;

  const useInventory = inventory ?? state.inventory;
  if (!useInventory) {
    return { ...after, phase: { kind: 'searching', goal, index: nextIndex } };
  }
  const advanced = advance(
    { ...after, phase: { kind: 'guiding', goal, index: nextIndex } },
    nextIndex,
    useInventory,
  );
  // Keep the "why" audible by prefixing it to the next instruction.
  return { ...advanced, line: `${why} ${advanced.line}` };
}

/* ----------------------------------------------------------- conversation */

export type LiveIntent =
  | 'REPEAT'
  | 'SIMPLER'
  | 'HINT'
  | 'WHERE_AM_I'
  | 'WHAT_IS_THIS'
  | 'DONE'
  | 'BACK'
  | 'STOP'
  | 'SWITCH'
  | 'UNKNOWN';

/**
 * Handle anything the learner says mid-task.
 *
 * The learner is never stuck on rails: they can ask where they are, what a
 * button does, go back, say they finished a hand-back step, or abandon the task
 * for a different one — at any moment.
 */
export function handleIntent(state: LiveState, intent: LiveIntent, utterance: string): LiveState {
  const withLearner = { ...state, transcriptLog: log(state, 'learner', utterance) };
  const objective = currentObjective(state);
  const phase = state.phase;
  const lang = state.lang;

  switch (intent) {
    case 'REPEAT':
      return speak(withLearner, state.lastInstruction || state.line);

    case 'SIMPLER':
      return objective
        ? speak(withLearner, t(objective.simple, lang), true)
        : speak(withLearner, NO_GOAL[lang]);

    case 'HINT': {
      if (!objective) return speak(withLearner, NO_GOAL[lang]);
      const hints = tList(objective.hints, lang);
      const level = Math.min(withLearner.hintLevel, hints.length - 1);
      const hint = hints[level] ?? hints[0] ?? '';
      return speak({ ...withLearner, hintLevel: withLearner.hintLevel + 1 }, hint);
    }

    case 'WHERE_AM_I':
      return speak(
        withLearner,
        withLearner.inventory
          ? describeScreen(withLearner.inventory, lang)
          : lang === 'hi'
            ? 'अभी कोई वेबसाइट खुली नहीं है। बताइए क्या सीखना है, मैं खोल देता हूँ।'
            : 'No website is open yet. Tell me what to learn and I will open it.',
      );

    case 'WHAT_IS_THIS':
      return speak(
        withLearner,
        objective
          ? `${t(objective.label, lang)} — ${t(objective.why, lang)}`
          : lang === 'hi'
            ? 'किस बटन के बारे में पूछ रहे हैं? पहले कोई पाठ शुरू कीजिए।'
            : 'Which button do you mean? Start a lesson first.',
      );

    case 'DONE': {
      if (phase.kind === 'handed-back' && withLearner.inventory) {
        return stepDone(withLearner, withLearner.inventory);
      }
      return speak(
        withLearner,
        lang === 'hi' ? 'शाबाश! अगला क़दम बताता हूँ।' : 'Well done! Here is the next step.',
      );
    }

    case 'BACK': {
      if (!('index' in phase) || phase.index === 0) {
        return speak(
          withLearner,
          lang === 'hi' ? 'ये तो पहला ही क़दम है। यहीं से चलते हैं।' : 'This is the first step. Let us start here.',
        );
      }
      const back = phase.index - 1;
      return withLearner.inventory
        ? advance({ ...withLearner, phase: { ...phase, index: back } }, back, withLearner.inventory)
        : speak(withLearner, lang === 'hi' ? 'एक पल, पन्ना देख लेता हूँ।' : 'One moment, let me look at the page.');
    }

    case 'STOP':
      return {
        ...withLearner,
        line: lang === 'hi' ? 'ठीक है, रुक गया।' : 'Okay, stopped.',
        seq: withLearner.seq + 1,
      };

    case 'SWITCH':
      return requestGoal(withLearner, utterance);

    default:
      // Quote the transcript back. When recognition mishears, the learner can
      // SEE why the answer was odd instead of concluding the product is broken.
      return speak(
        withLearner,
        lang === 'hi'
          ? `मैंने सुना — “${utterance}”. ये मेरी समझ में नहीं आया। आप कह सकते हैं: “दोबारा बताओ”, “मदद चाहिए”, “मैं कहाँ हूँ”, या “हो गया”।`
          : `I heard “${utterance}”, but I did not understand it. You can say: “say it again”, “I need a hint”, “where am I”, or “done”.`,
      );
  }
}

/**
 * Keyless intent routing, Hindi + Hinglish + English.
 *
 * Uses substring matching on the raw lowercased text rather than tokens, so it
 * is unaffected by the Devanagari mark issue — but the goal router it calls is
 * token-based and must use the shared tokenizer.
 */
export function routeLiveIntent(utterance: string): LiveIntent {
  // Tolerant matching, so a mangled transcript still lands on the right intent.
  const has = (...terms: string[]) => anyMatch(utterance, terms);

  if (has('रुको', 'ruko', 'stop', 'चुप', 'quiet')) return 'STOP';
  if (has('हो गया', 'ho gaya', 'done', 'कर लिया', 'finished', 'i did it')) return 'DONE';
  if (has('दोबारा', 'dobara', 'repeat', 'say it again', 'again')) return 'REPEAT';
  if (
    has(
      'समझ नहीं',
      'samajh nahi',
      'आसान',
      'simpler',
      'simple',
      "didn't understand",
      'did not understand',
      'confused',
    )
  ) {
    return 'SIMPLER';
  }
  if (has('मदद', 'madad', 'hint', 'help', 'इशारा')) return 'HINT';
  if (has('कहाँ', 'kahan', 'where am i', 'where', 'क्या दिख', "what's on screen", 'what is on screen'))
    return 'WHERE_AM_I';
  if (has('ये बटन', 'क्या करता', 'kya karta', 'what does this', 'what is this')) return 'WHAT_IS_THIS';
  if (has('वापस', 'wapas', 'go back', 'पीछे', 'previous')) return 'BACK';
  if (routeGoal(utterance, LIVE_GOALS)) return 'SWITCH';
  return 'UNKNOWN';
}
