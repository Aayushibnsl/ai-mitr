import type { LessonAction, LessonState, PosterState, RecoveryReason } from '../types';
import { POSTER_LESSON } from '../content/posterLesson';
import { CHALLENGE, challengeDone } from '../content/practiceChallenge';
import { TARGET_HELP } from '../content/targetHelp';
import { RESPONSES, praise } from '../content/responses';

/**
 * The lesson state machine — plan §12.1.
 *
 * Pure: no React, no browser APIs. `LessonPhase` is a discriminated union, so
 * exactly one phase exists at a time and impossible combinations cannot be
 * represented. This is the direct answer to "avoid fragile logic based on
 * dozens of unrelated booleans".
 *
 * Three invariants, enforced structurally rather than by convention:
 *
 *  1. A step advances ONLY when `steps[i].verify(poster)` is true. There is no
 *     timer, no fallback, and no code path that performs a step for the learner.
 *  2. Entering or leaving `recovering` NEVER changes `stepIndex`, so a mistake
 *     can never restart the lesson.
 *  3. Any unmapped (phase, action) pair is a no-op, so the machine cannot enter
 *     an undefined state.
 */

export const RATE_MIN = 0.6;
export const RATE_MAX = 1.2;
export const RATE_STEP = 0.15;
export const RATE_DEFAULT = 0.95;

export const initialLessonState: LessonState = {
  phase: { kind: 'welcome' },
  rate: RATE_DEFAULT,
  hintLevel: 0,
  subtitle: RESPONSES.welcome,
  utterance: null,
  lastInstruction: RESPONSES.welcome,
  notice: null,
  guidanceOn: true,
  utteranceSeq: 0,
  workspaceResetSeq: 0,
  praiseCount: 0,
};

/** Queue a line to be spoken and shown as a subtitle. Keeps the reducer pure. */
function say(
  state: LessonState,
  text: string,
  opts: { instruction?: boolean } = {},
): LessonState {
  const seq = state.utteranceSeq + 1;
  return {
    ...state,
    utteranceSeq: seq,
    utterance: { id: seq, text },
    subtitle: text,
    notice: null,
    ...(opts.instruction === true ? { lastInstruction: text } : {}),
  };
}

export function currentStepIndex(state: LessonState): number | null {
  if (state.phase.kind === 'guided') return state.phase.stepIndex;
  if (state.phase.kind === 'recovering') return state.phase.stepIndex;
  return null;
}

function enterStep(state: LessonState, index: number): LessonState {
  const step = POSTER_LESSON[index];
  if (!step) return state;
  return say({ ...state, phase: { kind: 'guided', stepIndex: index }, hintLevel: 0 }, step.say, {
    instruction: true,
  });
}

function enterRecovery(state: LessonState, index: number, reason: RecoveryReason): LessonState {
  const line =
    reason === 'wrongClick'
      ? RESPONSES.wrongClick
      : reason === 'mistake'
        ? RESPONSES.mistake
        : RESPONSES.confused;
  // stepIndex is carried through unchanged — invariant 2.
  return say({ ...state, phase: { kind: 'recovering', stepIndex: index, reason } }, line);
}

function enterPractice(state: LessonState): LessonState {
  return say(
    {
      ...state,
      phase: { kind: 'practice', challengeDone: false },
      guidanceOn: false,
      hintLevel: 0,
      workspaceResetSeq: state.workspaceResetSeq + 1,
    },
    RESPONSES.practiceIntro,
    { instruction: true },
  );
}

/** Advance past a verified step, or move into practice after the last one. */
function advance(state: LessonState, index: number): LessonState {
  const done = POSTER_LESSON[index];
  if (!done) return state;

  const next = POSTER_LESSON[index + 1];
  const withPraise = { ...state, praiseCount: state.praiseCount + 1 };

  if (!next) {
    // Last guided step cleared → the transfer moment.
    const line = `${praise(state.praiseCount)} ${done.why} ${RESPONSES.practiceIntro}`;
    return say(
      {
        ...withPraise,
        phase: { kind: 'practice', challengeDone: false },
        guidanceOn: false,
        hintLevel: 0,
        workspaceResetSeq: state.workspaceResetSeq + 1,
      },
      line,
      { instruction: true },
    );
  }

  // Confirm, explain WHY it mattered, then give the next instruction. The
  // "why" is what converts doing into learning.
  const line = `${praise(state.praiseCount)} ${done.why} ${next.say}`;
  return say(
    { ...withPraise, phase: { kind: 'guided', stepIndex: index + 1 }, hintLevel: 0 },
    line,
    { instruction: true },
  );
}

function offerHint(state: LessonState): LessonState {
  const idx = currentStepIndex(state);

  if (state.phase.kind === 'practice') {
    const level = state.hintLevel;
    const hint = CHALLENGE.hints[level];
    if (!hint) return say(state, RESPONSES.practiceNoMoreHints);
    return say({ ...state, hintLevel: level + 1 }, hint);
  }

  if (idx === null) return state;
  const step = POSTER_LESSON[idx];
  if (!step) return state;

  const level = Math.min(state.hintLevel, step.hints.length - 1);
  const hint = step.hints[level] ?? step.hints[0];
  return say({ ...state, hintLevel: Math.min(state.hintLevel + 1, step.hints.length) }, hint);
}

export function lessonReducer(state: LessonState, action: LessonAction): LessonState {
  const phase = state.phase;

  switch (action.type) {
    // ---------------------------------------------------------------- voice io
    case 'MIC_PRESSED':
      if (phase.kind === 'welcome') return { ...state, phase: { kind: 'listening' }, notice: null };
      return { ...state, notice: null };

    case 'LISTENING_STOPPED':
      if (phase.kind === 'listening') return { ...state, phase: { kind: 'welcome' } };
      return state;

    case 'TRANSCRIPT_FINAL':
      if (phase.kind === 'listening' || phase.kind === 'welcome') {
        return { ...state, phase: { kind: 'understanding', transcript: action.transcript } };
      }
      return state;

    case 'RECOGNITION_ERROR':
      return {
        ...state,
        phase: phase.kind === 'listening' || phase.kind === 'understanding' ? { kind: 'welcome' } : phase,
        notice: action.message,
      };

    case 'SPEECH_DONE':
      if (phase.kind === 'intro') return enterStep(state, 0);
      // Recovery is self-healing: once the reassurance has been spoken, repeat
      // the instruction for the SAME step. stepIndex is never changed, so a
      // mistake can never restart the lesson (invariant 2).
      if (phase.kind === 'recovering') return enterStep(state, phase.stepIndex);
      return state;

    // ------------------------------------------------------------------ intent
    case 'INTENT':
      return applyIntent(state, action.result, action.poster);

    // --------------------------------------------------------------- workspace
    case 'POSTER_CHANGED': {
      if (phase.kind === 'guided') {
        const step = POSTER_LESSON[phase.stepIndex];
        // Invariant 1: readiness is a predicate over state, never the event.
        if (step && step.verify(action.poster)) return advance(state, phase.stepIndex);
        return state; // not ready — silently ignored, no advance
      }
      if (phase.kind === 'recovering') {
        const step = POSTER_LESSON[phase.stepIndex];
        if (step && step.verify(action.poster)) return advance(state, phase.stepIndex);
        return state;
      }
      if (phase.kind === 'practice' && !phase.challengeDone) {
        if (challengeDone(action.poster)) {
          return say(
            { ...state, phase: { kind: 'completed' } },
            RESPONSES.completed,
            { instruction: true },
          );
        }
        return state;
      }
      return state;
    }

    case 'WRONG_TARGET_CLICK': {
      const idx = currentStepIndex(state);
      if (idx === null) return state;
      return enterRecovery(state, idx, 'wrongClick');
    }

    case 'IDLE': {
      if (phase.kind === 'guided') return offerHint(state);
      if (phase.kind === 'practice' && !phase.challengeDone && state.hintLevel === 0) {
        return say(state, RESPONSES.practiceHintOffer);
      }
      return state;
    }

    case 'REQUEST_HINT':
      return offerHint(state);

    case 'RESUME_FROM_RECOVERY':
      if (phase.kind === 'recovering') return enterStep(state, phase.stepIndex);
      return state;

    // ----------------------------------------------------------------- session
    case 'RESTART':
      return {
        ...initialLessonState,
        rate: state.rate,
        workspaceResetSeq: state.workspaceResetSeq + 1,
        utteranceSeq: state.utteranceSeq + 1,
        utterance: { id: state.utteranceSeq + 1, text: RESPONSES.welcome },
      };

    case 'HYDRATE': {
      const index = Math.max(0, Math.min(action.stepIndex, POSTER_LESSON.length - 1));
      const step = POSTER_LESSON[index];
      if (!step) return state;
      return {
        ...state,
        rate: action.rate,
        phase: { kind: 'guided', stepIndex: index },
        subtitle: step.say,
        lastInstruction: step.say,
        hintLevel: 0,
        guidanceOn: true,
      };
    }

    default:
      return state;
  }
}

/** Route a recognised intent. Plan §9.4 table. */
function applyIntent(
  state: LessonState,
  result: { intent: string; decision: string },
  /** Workspace state is available to intent routing; unused by the Round 2 set. */
  _poster: PosterState,
): LessonState {
  const phase = state.phase;

  // The confidence gate: never perform an uncertain action.
  if (result.decision === 'clarify') {
    return say(state, phase.kind === 'welcome' || phase.kind === 'understanding' || phase.kind === 'listening'
      ? RESPONSES.notUnderstood
      : RESPONSES.notHeard);
  }

  if (result.decision === 'confirm' && phase.kind === 'understanding') {
    if (result.intent === 'START_POSTER_LESSON') {
      return say(state, RESPONSES.confirmPoster);
    }
    return say(
      { ...state, phase: { kind: 'confirming', intent: result.intent as never } },
      RESPONSES.confirmPoster,
    );
  }

  switch (result.intent) {
    case 'START_POSTER_LESSON':
      if (phase.kind === 'guided' || phase.kind === 'recovering') {
        // Already in the lesson — treat as "where was I?".
        return enterStep(state, currentStepIndex(state) ?? 0);
      }
      return say({ ...state, phase: { kind: 'intro' }, guidanceOn: true }, RESPONSES.lessonIntro, {
        instruction: true,
      });

    case 'YES':
      if (phase.kind === 'confirming' || phase.kind === 'understanding') {
        return say({ ...state, phase: { kind: 'intro' }, guidanceOn: true }, RESPONSES.lessonIntro, {
          instruction: true,
        });
      }
      return state;

    case 'NO':
      if (phase.kind === 'confirming' || phase.kind === 'understanding') {
        return say({ ...state, phase: { kind: 'listening' } }, RESPONSES.tryAgain);
      }
      return state;

    case 'EXPLAIN_SIMPLER': {
      const idx = currentStepIndex(state);
      if (idx === null) return say(state, RESPONSES.notUnderstood);
      const step = POSTER_LESSON[idx];
      if (!step) return state;
      const base = phase.kind === 'recovering' ? { ...state, phase: { kind: 'guided' as const, stepIndex: idx } } : state;
      return say(base, step.simple, { instruction: true });
    }

    case 'SLOW_DOWN': {
      if (state.rate <= RATE_MIN + 0.001) return say(state, RESPONSES.slowestAlready);
      const rate = Math.max(RATE_MIN, Number((state.rate - RATE_STEP).toFixed(2)));
      return say({ ...state, rate }, `${RESPONSES.slowedDown} ${state.lastInstruction}`);
    }

    case 'REPEAT':
      return say(state, state.lastInstruction);

    case 'STOP_SPEAKING':
      // The shell cancels speech; we only acknowledge in text so we do not
      // immediately start speaking again over the learner.
      return { ...state, subtitle: RESPONSES.stopped, utterance: null, notice: null };

    case 'GO_BACK': {
      const idx = currentStepIndex(state);
      if (idx === null) return state;
      if (idx === 0) return say({ ...state, phase: { kind: 'guided', stepIndex: 0 } }, RESPONSES.atFirstStep);
      return enterStep(state, idx - 1);
    }

    case 'EXPLAIN_CONTROL': {
      const idx = currentStepIndex(state);
      if (idx === null) return say(state, RESPONSES.notHeard);
      const step = POSTER_LESSON[idx];
      if (!step) return state;
      return say(state, TARGET_HELP[step.target]);
    }

    case 'RECOVER': {
      const idx = currentStepIndex(state);
      if (idx === null) return say(state, RESPONSES.tryAgain);
      return enterRecovery(state, idx, 'mistake');
    }

    case 'CHANGE_FONT': {
      // Mixed Hindi-English request. Jump to the styling step.
      const styleIndex = POSTER_LESSON.findIndex((s) => s.id === 'style');
      if (styleIndex < 0) return state;
      if (phase.kind !== 'guided' && phase.kind !== 'recovering') return state;
      const target = POSTER_LESSON[styleIndex];
      if (!target) return state;
      return say(
        { ...state, phase: { kind: 'guided', stepIndex: styleIndex }, hintLevel: 0 },
        `${RESPONSES.jumpToStyle} ${target.say}`,
        { instruction: true },
      );
    }

    case 'INDEPENDENT_PRACTICE':
      if (phase.kind === 'practice' || phase.kind === 'completed') return state;
      if (phase.kind === 'guided' || phase.kind === 'recovering') return enterPractice(state);
      return state;

    case 'HELP':
      return offerHint(state);

    default:
      return say(state, RESPONSES.notUnderstood);
  }
}

/** Which control should be highlighted right now, if any. */
export function activeTarget(state: LessonState): string | null {
  if (!state.guidanceOn) return null;
  const idx = currentStepIndex(state);
  if (idx === null) return null;
  return POSTER_LESSON[idx]?.target ?? null;
}
