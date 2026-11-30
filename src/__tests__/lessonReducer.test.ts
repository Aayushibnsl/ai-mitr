import { describe, expect, it } from 'vitest';
import {
  RATE_MIN,
  activeTarget,
  currentStepIndex,
  initialLessonState,
  lessonReducer,
} from '../engine/lessonReducer';
import { initialPosterState, posterReducer } from '../engine/posterReducer';
import { POSTER_LESSON } from '../content/posterLesson';
import type { Intent, IntentResult, LessonAction, LessonState, PosterState } from '../types';

function intent(name: Intent, decision: IntentResult['decision'] = 'execute'): IntentResult {
  return {
    intent: name,
    decision,
    score: decision === 'execute' ? 3 : decision === 'confirm' ? 1.2 : 0.3,
    runnerUp: 0,
    matched: name,
    transcript: name,
  };
}

function run(state: LessonState, actions: LessonAction[]): LessonState {
  return actions.reduce(lessonReducer, state);
}

/** Drive the machine to a given guided step the way a learner would. */
function atStep(index: number): { lesson: LessonState; poster: PosterState } {
  let lesson = run(initialLessonState, [
    { type: 'MIC_PRESSED' },
    { type: 'TRANSCRIPT_FINAL', transcript: 'मुझे पोस्टर सिखाओ' },
    { type: 'INTENT', result: intent('START_POSTER_LESSON'), poster: initialPosterState },
    { type: 'SPEECH_DONE' },
  ]);
  let poster = initialPosterState;

  const satisfy: Array<Parameters<typeof posterReducer>[1][]> = [
    [{ type: 'CREATE_DESIGN' }],
    [{ type: 'SET_SIZE', size: 'whatsapp-square' }],
    [{ type: 'FILL_SAMPLE' }],
    [
      { type: 'SET_THEME', theme: 'saffron' },
      { type: 'SET_FONT', font: 'display' },
    ],
    [{ type: 'EXPORT' }],
  ];

  for (let i = 0; i < index; i += 1) {
    const actions = satisfy[i] ?? [];
    poster = actions.reduce(posterReducer, poster);
    lesson = lessonReducer(lesson, { type: 'POSTER_CHANGED', poster });
  }
  return { lesson, poster };
}

describe('lesson machine — reaching the lesson', () => {
  it('starts at welcome with the greeting as the subtitle', () => {
    expect(initialLessonState.phase.kind).toBe('welcome');
    expect(initialLessonState.subtitle.length).toBeGreaterThan(20);
  });

  it('mic → listening → understanding → intro → first step', () => {
    let state = lessonReducer(initialLessonState, { type: 'MIC_PRESSED' });
    expect(state.phase.kind).toBe('listening');

    state = lessonReducer(state, { type: 'TRANSCRIPT_FINAL', transcript: 'पोस्टर सिखाओ' });
    expect(state.phase.kind).toBe('understanding');

    state = lessonReducer(state, {
      type: 'INTENT',
      result: intent('START_POSTER_LESSON'),
      poster: initialPosterState,
    });
    expect(state.phase.kind).toBe('intro');

    state = lessonReducer(state, { type: 'SPEECH_DONE' });
    expect(state.phase).toEqual({ kind: 'guided', stepIndex: 0 });
    expect(activeTarget(state)).toBe(POSTER_LESSON[0]?.target);
  });

  it('a low-confidence utterance never starts the lesson', () => {
    const state = run(initialLessonState, [
      { type: 'MIC_PRESSED' },
      { type: 'TRANSCRIPT_FINAL', transcript: 'mmm' },
      { type: 'INTENT', result: intent('START_POSTER_LESSON', 'clarify'), poster: initialPosterState },
    ]);
    expect(state.phase.kind).not.toBe('intro');
    expect(state.phase.kind).not.toBe('guided');
  });

  it('a medium-confidence utterance asks to confirm, then yes starts it', () => {
    let state = run(initialLessonState, [
      { type: 'MIC_PRESSED' },
      { type: 'TRANSCRIPT_FINAL', transcript: 'पोस्टर' },
      { type: 'INTENT', result: intent('START_POSTER_LESSON', 'confirm'), poster: initialPosterState },
    ]);
    expect(state.phase.kind).not.toBe('guided');
    expect(state.subtitle).toContain('हाँ');

    state = lessonReducer(state, {
      type: 'INTENT',
      result: intent('YES'),
      poster: initialPosterState,
    });
    expect(state.phase.kind).toBe('intro');
  });
});

/** INVARIANT 1 — a step advances only when its own predicate holds. */
describe('lesson machine — invariant 1: verification gates every step', () => {
  it('an unrelated workspace change never advances a step', () => {
    const { lesson } = atStep(0);
    const poster = posterReducer(initialPosterState, {
      type: 'SET_FIELD',
      field: 'shopName',
      value: 'कुछ भी',
    });
    const after = lessonReducer(lesson, { type: 'POSTER_CHANGED', poster });
    expect(currentStepIndex(after)).toBe(0);
  });

  it('every step advances only on its own satisfying state', () => {
    for (let i = 0; i < POSTER_LESSON.length; i += 1) {
      const { lesson, poster } = atStep(i);
      expect(currentStepIndex(lesson), `should be sitting on step ${i}`).toBe(i);

      // The state that satisfied the PREVIOUS steps must not satisfy this one.
      const step = POSTER_LESSON[i];
      expect(step?.verify(poster), `step ${i} must not already be satisfied`).toBe(false);
    }
  });

  it('a step is never skipped: the whole lesson walks 0→1→2→3→4', () => {
    const seen: number[] = [];
    for (let i = 0; i <= 4; i += 1) {
      const { lesson } = atStep(i);
      seen.push(currentStepIndex(lesson) ?? -1);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4]);
  });

  it('clearing the last step moves to independent practice, not completion', () => {
    const { lesson, poster } = atStep(4);
    const exported = posterReducer(poster, { type: 'EXPORT' });
    const after = lessonReducer(lesson, { type: 'POSTER_CHANGED', poster: exported });
    expect(after.phase.kind).toBe('practice');
    // Guidance is off during practice — nothing is highlighted.
    expect(after.guidanceOn).toBe(false);
    expect(activeTarget(after)).toBeNull();
    // The workspace is cleared so the learner builds a second poster unaided.
    expect(after.workspaceResetSeq).toBeGreaterThan(lesson.workspaceResetSeq);
  });

  it('practice completes only when the challenge predicate holds', () => {
    const { lesson, poster } = atStep(4);
    let state = lessonReducer(lesson, {
      type: 'POSTER_CHANGED',
      poster: posterReducer(poster, { type: 'EXPORT' }),
    });
    expect(state.phase.kind).toBe('practice');

    // A poster without the discount word must NOT complete the challenge.
    const incomplete = [
      { type: 'CREATE_DESIGN' } as const,
      { type: 'SET_SIZE', size: 'whatsapp-square' } as const,
      { type: 'SET_FIELD', field: 'services', value: 'सिलाई' } as const,
      { type: 'EXPORT' } as const,
    ].reduce(posterReducer, initialPosterState);
    state = lessonReducer(state, { type: 'POSTER_CHANGED', poster: incomplete });
    expect(state.phase.kind).toBe('practice');

    const complete = posterReducer(incomplete, {
      type: 'SET_FIELD',
      field: 'services',
      value: 'छूट 20%',
    });
    state = lessonReducer(state, { type: 'POSTER_CHANGED', poster: complete });
    expect(state.phase.kind).toBe('completed');
  });
});

/** INVARIANT 2 — recovery never restarts the lesson. */
describe('lesson machine — invariant 2: recovery preserves the step', () => {
  it('a wrong click keeps stepIndex and keeps the highlight', () => {
    const { lesson } = atStep(2);
    const after = lessonReducer(lesson, { type: 'WRONG_TARGET_CLICK', target: 'export-button' });
    expect(after.phase.kind).toBe('recovering');
    expect(currentStepIndex(after)).toBe(2);
    expect(activeTarget(after)).toBe(POSTER_LESSON[2]?.target);
  });

  it('"गलती हो गई" never resets progress', () => {
    const { lesson } = atStep(3);
    const after = lessonReducer(lesson, {
      type: 'INTENT',
      result: intent('RECOVER'),
      poster: initialPosterState,
    });
    expect(currentStepIndex(after)).toBe(3);
  });

  it('recovery is self-healing: it returns to the SAME step', () => {
    const { lesson } = atStep(1);
    const recovering = lessonReducer(lesson, {
      type: 'WRONG_TARGET_CLICK',
      target: 'export-button',
    });
    const resumed = lessonReducer(recovering, { type: 'SPEECH_DONE' });
    expect(resumed.phase).toEqual({ kind: 'guided', stepIndex: 1 });
  });

  it('a step can still be completed from inside recovery', () => {
    const { lesson, poster } = atStep(1);
    const recovering = lessonReducer(lesson, {
      type: 'WRONG_TARGET_CLICK',
      target: 'export-button',
    });
    const fixed = posterReducer(poster, { type: 'SET_SIZE', size: 'whatsapp-square' });
    const after = lessonReducer(recovering, { type: 'POSTER_CHANGED', poster: fixed });
    expect(currentStepIndex(after)).toBe(2);
  });

  it('recovery never changes stepIndex for ANY step', () => {
    for (let i = 0; i < POSTER_LESSON.length; i += 1) {
      const { lesson } = atStep(i);
      const after = lessonReducer(lesson, { type: 'WRONG_TARGET_CLICK', target: 'new-design' });
      expect(currentStepIndex(after), `step ${i} must survive recovery`).toBe(i);
    }
  });
});

/** INVARIANT 3 — an unmapped (phase, action) pair is a no-op. */
describe('lesson machine — invariant 3: no undefined states', () => {
  it('ignores actions that make no sense in the current phase', () => {
    const before = initialLessonState;
    expect(lessonReducer(before, { type: 'RESUME_FROM_RECOVERY' })).toBe(before);
    expect(lessonReducer(before, { type: 'WRONG_TARGET_CLICK', target: 'new-design' })).toBe(before);
    expect(lessonReducer(before, { type: 'LISTENING_STOPPED' })).toBe(before);
  });

  it('every phase survives every action without throwing', () => {
    const actions: LessonAction[] = [
      { type: 'MIC_PRESSED' },
      { type: 'LISTENING_STOPPED' },
      { type: 'TRANSCRIPT_FINAL', transcript: 'x' },
      { type: 'RECOGNITION_ERROR', message: 'e' },
      { type: 'POSTER_CHANGED', poster: initialPosterState },
      { type: 'WRONG_TARGET_CLICK', target: 'new-design' },
      { type: 'IDLE' },
      { type: 'SPEECH_DONE' },
      { type: 'REQUEST_HINT' },
      { type: 'RESUME_FROM_RECOVERY' },
      { type: 'HYDRATE', stepIndex: 2, rate: 0.9 },
    ];
    for (let i = 0; i <= 4; i += 1) {
      const { lesson } = atStep(i);
      for (const action of actions) {
        expect(() => lessonReducer(lesson, action)).not.toThrow();
      }
    }
  });

  it('HYDRATE clamps an out-of-range step', () => {
    const high = lessonReducer(initialLessonState, {
      type: 'HYDRATE',
      stepIndex: 99,
      rate: 0.9,
    });
    expect(currentStepIndex(high)).toBe(POSTER_LESSON.length - 1);
    const low = lessonReducer(initialLessonState, { type: 'HYDRATE', stepIndex: -5, rate: 0.9 });
    expect(currentStepIndex(low)).toBe(0);
  });
});

describe('lesson machine — tutor controls', () => {
  it('GO_BACK returns to the previous step', () => {
    const { lesson } = atStep(3);
    const after = lessonReducer(lesson, {
      type: 'INTENT',
      result: intent('GO_BACK'),
      poster: initialPosterState,
    });
    expect(currentStepIndex(after)).toBe(2);
  });

  it('GO_BACK at the first step stays put and says so', () => {
    const { lesson } = atStep(0);
    const after = lessonReducer(lesson, {
      type: 'INTENT',
      result: intent('GO_BACK'),
      poster: initialPosterState,
    });
    expect(currentStepIndex(after)).toBe(0);
    expect(after.subtitle).toContain('पहला');
  });

  it('SLOW_DOWN lowers the rate and clamps at the floor', () => {
    let { lesson } = atStep(1);
    const start = lesson.rate;
    lesson = lessonReducer(lesson, {
      type: 'INTENT',
      result: intent('SLOW_DOWN'),
      poster: initialPosterState,
    });
    expect(lesson.rate).toBeLessThan(start);

    for (let i = 0; i < 12; i += 1) {
      lesson = lessonReducer(lesson, {
        type: 'INTENT',
        result: intent('SLOW_DOWN'),
        poster: initialPosterState,
      });
    }
    expect(lesson.rate).toBeGreaterThanOrEqual(RATE_MIN);
  });

  it('REPEAT re-speaks the last instruction verbatim', () => {
    const { lesson } = atStep(2);
    const instruction = lesson.lastInstruction;
    const after = lessonReducer(lesson, {
      type: 'INTENT',
      result: intent('REPEAT'),
      poster: initialPosterState,
    });
    expect(after.utterance?.text).toBe(instruction);
    expect(currentStepIndex(after)).toBe(2);
  });

  it('EXPLAIN_SIMPLER speaks the simpler wording for the current step', () => {
    const { lesson } = atStep(1);
    const after = lessonReducer(lesson, {
      type: 'INTENT',
      result: intent('EXPLAIN_SIMPLER'),
      poster: initialPosterState,
    });
    expect(after.utterance?.text).toBe(POSTER_LESSON[1]?.simple);
  });

  it('EXPLAIN_CONTROL explains the highlighted control', () => {
    const { lesson } = atStep(0);
    const after = lessonReducer(lesson, {
      type: 'INTENT',
      result: intent('EXPLAIN_CONTROL'),
      poster: initialPosterState,
    });
    expect(after.utterance?.text).toContain('नया');
    expect(currentStepIndex(after)).toBe(0);
  });

  it('STOP_SPEAKING queues no new utterance', () => {
    const { lesson } = atStep(1);
    const after = lessonReducer(lesson, {
      type: 'INTENT',
      result: intent('STOP_SPEAKING'),
      poster: initialPosterState,
    });
    expect(after.utterance).toBeNull();
  });

  it('CHANGE_FONT jumps to the styling step from anywhere in the lesson', () => {
    const { lesson } = atStep(1);
    const after = lessonReducer(lesson, {
      type: 'INTENT',
      result: intent('CHANGE_FONT'),
      poster: initialPosterState,
    });
    const styleIndex = POSTER_LESSON.findIndex((s) => s.id === 'style');
    expect(currentStepIndex(after)).toBe(styleIndex);
  });

  it('INDEPENDENT_PRACTICE drops guidance early on request', () => {
    const { lesson } = atStep(2);
    const after = lessonReducer(lesson, {
      type: 'INTENT',
      result: intent('INDEPENDENT_PRACTICE'),
      poster: initialPosterState,
    });
    expect(after.phase.kind).toBe('practice');
    expect(activeTarget(after)).toBeNull();
  });

  it('idle offers escalating hints without advancing', () => {
    let { lesson } = atStep(0);
    const first = lessonReducer(lesson, { type: 'IDLE' });
    expect(first.utterance?.text).toBe(POSTER_LESSON[0]?.hints[0]);
    expect(currentStepIndex(first)).toBe(0);

    lesson = lessonReducer(first, { type: 'REQUEST_HINT' });
    expect(lesson.utterance?.text).toBe(POSTER_LESSON[0]?.hints[1]);

    lesson = lessonReducer(lesson, { type: 'REQUEST_HINT' });
    expect(lesson.utterance?.text).toBe(POSTER_LESSON[0]?.hints[2]);
    expect(currentStepIndex(lesson)).toBe(0);
  });

  it('RESTART returns to welcome and clears the workspace', () => {
    const { lesson } = atStep(3);
    const after = lessonReducer(lesson, { type: 'RESTART' });
    expect(after.phase.kind).toBe('welcome');
    expect(after.workspaceResetSeq).toBeGreaterThan(lesson.workspaceResetSeq);
  });
});

describe('lesson machine — tone', () => {
  it('never tells the learner they were wrong', () => {
    const { lesson } = atStep(1);
    const after = lessonReducer(lesson, { type: 'WRONG_TARGET_CLICK', target: 'export-button' });
    expect(after.subtitle).not.toContain('गलत');
    expect(after.subtitle).toContain('कोई बात नहीं');
  });

  it('treats unheard speech as its own failure, not the learner’s', () => {
    const state = run(initialLessonState, [
      { type: 'MIC_PRESSED' },
      { type: 'TRANSCRIPT_FINAL', transcript: 'zzz' },
      { type: 'INTENT', result: intent('UNKNOWN', 'clarify'), poster: initialPosterState },
    ]);
    expect(state.subtitle).toContain('सुनाई नहीं दिया');
  });
});
