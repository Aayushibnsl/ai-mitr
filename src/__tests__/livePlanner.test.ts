import { describe, expect, it } from 'vitest';
import { matchWords } from '../engine/normalise';
import { plan, routeGoal, scoreElement, type PageInventory } from '../live/planner';
import { LIVE_GOALS, goalById } from '../live/goals';
import {
  handleIntent,
  initialLiveState,
  makeInitialState,
  requestGoal,
  routeLiveIntent,
  setLang,
  startGoal,
} from '../live/session';
import { LIVE_GOALS as GOALS } from '../live/goals';
import { UI } from '../live/i18n';

/**
 * Regression tests for the bug that made the whole extension look dead.
 *
 * `[^\p{L}\p{N}\s]` shatters Devanagari, because vowel signs and the halant are
 * `Mn` marks rather than letters. "पोस्टर" became ["प","स","टर"], so no Hindi
 * goal keyword could ever match, `routeGoal` always returned null, and the
 * lesson never started. These tests fail loudly if that ever comes back.
 */
describe('Devanagari tokenization (the bug that broke everything)', () => {
  it('keeps Hindi words intact', () => {
    expect(matchWords('पोस्टर')).toEqual(['पोस्टर']);
    expect(matchWords('चौकोर')).toEqual(['चौकोर']);
    expect(matchWords('लिखाई')).toEqual(['लिखाई']);
    expect(matchWords('साझा करें')).toEqual(['साझा', 'करें']);
    expect(matchWords('खोजें')).toEqual(['खोजें']);
  });

  it('never splits a word into single characters', () => {
    for (const word of ['पोस्टर', 'डिज़ाइन', 'सिलाई', 'विकिपीडिया', 'फ़ॉन्ट', 'अक्षर']) {
      const parts = matchWords(word);
      expect(parts.length, `"${word}" split into ${JSON.stringify(parts)}`).toBe(1);
      expect(parts[0]!.length).toBeGreaterThan(1);
    }
  });

  it('still handles English and mixed input', () => {
    expect(matchWords('rectangle')).toEqual(['rectangle']);
    expect(matchWords('poster का font')).toEqual(['poster', 'का', 'font']);
  });
});

describe('goal routing — every goal must be reachable', () => {
  it('each goal is matched by its own first keyword', () => {
    for (const goal of LIVE_GOALS) {
      const first = goal.match[0]!;
      const routed = routeGoal(first, LIVE_GOALS);
      expect(routed, `"${first}" routed to null`).not.toBeNull();
    }
  });

  it('each goal is matched by EVERY one of its keywords', () => {
    for (const goal of LIVE_GOALS) {
      for (const term of goal.match) {
        expect(routeGoal(term, LIVE_GOALS), `"${term}" (${goal.id}) routed to null`).not.toBeNull();
      }
    }
  });

  it('the spoken Hindi request starts the poster lesson', () => {
    const routed = routeGoal('मुझे अपने सिलाई के काम के लिए पोस्टर बनाना सीखना है', LIVE_GOALS);
    expect(routed).not.toBeNull();
    expect(routed?.site.name).toBeTruthy();
  });

  it('asking for ChatGPT routes to ChatGPT, not the poster lesson', () => {
    expect(routeGoal('मुझे ChatGPT सिखाओ', LIVE_GOALS)?.id).toBe('chatgpt-basics');
    expect(routeGoal('चैटजीपीटी सीखना है', LIVE_GOALS)?.id).toBe('chatgpt-basics');
  });

  it('asking about searching routes to Wikipedia', () => {
    expect(routeGoal('इंटरनेट पर खोजना सिखाओ', LIVE_GOALS)?.id).toBe('wikipedia-search');
  });

  it('nonsense routes nowhere', () => {
    expect(routeGoal('mmm hello', LIVE_GOALS)).toBeNull();
    expect(routeGoal('', LIVE_GOALS)).toBeNull();
  });

  /**
   * The goal picker now calls `startGoal` directly, so a button can never fail
   * to start its own lesson. Both paths are covered.
   */
  it('the picker starts every goal directly, in both languages', () => {
    for (const lang of ['hi', 'en'] as const) {
      for (const goal of LIVE_GOALS) {
        const state = startGoal(makeInitialState(lang), goal);
        expect(state.phase.kind, `picker failed for ${goal.id} (${lang})`).toBe('opening');
        expect(state.line).toBe(goal.intro[lang]);
        expect(state.line.length).toBeGreaterThan(10);
      }
    }
  });

  it('a spoken request also starts the lesson', () => {
    for (const goal of LIVE_GOALS) {
      const state = requestGoal(initialLiveState, goal.match[0]!);
      expect(state.phase.kind, `spoken start failed for ${goal.id}`).toBe('opening');
    }
  });
});

describe('objective matching against a live page', () => {
  const inventory: PageInventory = {
    url: 'https://excalidraw.com/',
    title: 'Excalidraw Whiteboard',
    elements: [
      { role: 'button', name: 'Rectangle', testid: 'toolbar-rectangle', inView: true },
      { role: 'button', name: 'Text', testid: 'toolbar-text', inView: true },
      { role: 'button', name: 'Share', testid: null, inView: true },
      { role: 'button', name: 'Library', testid: null, inView: true },
      { role: 'button', name: 'Eraser', testid: 'toolbar-eraser', inView: true },
    ],
  };

  it('finds a target for every objective of the verified lesson', () => {
    const goal = goalById('excalidraw-poster')!;
    for (const objective of goal.objectives) {
      const planned = plan(inventory, objective);
      expect(planned.match, `no match for objective "${objective.id}"`).not.toBeNull();
    }
  });

  it('a Hindi vocabulary term matches a Hindi control name', () => {
    const hindiPage: PageInventory = {
      url: 'https://hi.wikipedia.org/',
      title: 'विकिपीडिया',
      elements: [
        { role: 'searchbox', name: 'विकिपीडिया में खोजें', testid: null, inView: true },
        { role: 'button', name: 'खोजें', testid: null, inView: true },
        { role: 'link', name: 'खाता बनाएँ', testid: null, inView: true },
      ],
    };
    const goal = goalById('wikipedia-search')!;
    const searchbox = plan(hindiPage, goal.objectives[0]!);
    expect(searchbox.match?.name).toBe('विकिपीडिया में खोजें');

    const submit = plan(hindiPage, goal.objectives[1]!);
    expect(submit.match?.role).toBe('button');
  });

  it('avoid-terms disqualify a candidate', () => {
    const score = scoreElement(
      { role: 'button', name: 'Create a team folder', testid: null, inView: true },
      goalById('canva-poster')!.objectives[1]!,
    );
    expect(score).toBe(0);
  });

  it('reports no match rather than ringing the wrong thing', () => {
    const empty: PageInventory = { url: 'x', title: 'x', elements: [] };
    const planned = plan(empty, goalById('excalidraw-poster')!.objectives[0]!);
    expect(planned.match).toBeNull();
    expect(planned.locator).toBeNull();
  });
});

describe('live intent routing', () => {
  const cases: Array<[string, string]> = [
    ['रुको', 'STOP'],
    ['हो गया', 'DONE'],
    ['दोबारा बताओ', 'REPEAT'],
    ['समझ नहीं आया', 'SIMPLER'],
    ['मदद चाहिए', 'HINT'],
    ['मैं कहाँ हूँ', 'WHERE_AM_I'],
    ['ये बटन क्या करता है', 'WHAT_IS_THIS'],
    ['वापस चलो', 'BACK'],
    ['मुझे पोस्टर बनाना सिखाओ', 'SWITCH'],
  ];

  it.each(cases)('"%s" routes to %s', (utterance, expected) => {
    expect(routeLiveIntent(utterance)).toBe(expected);
  });

  it('every control button in the panel maps to a real intent', () => {
    // These are the exact labels the panel renders as buttons.
    for (const label of [
      'दोबारा बताओ',
      'समझ नहीं आया',
      'मदद चाहिए',
      'मैं कहाँ हूँ',
      'हो गया',
      'वापस चलो',
    ]) {
      expect(routeLiveIntent(label), `button "${label}" routes to UNKNOWN`).not.toBe('UNKNOWN');
    }
  });
});

describe('language switching', () => {
  it('every goal and objective has both languages, non-empty', () => {
    for (const goal of GOALS) {
      for (const field of ['title', 'task', 'intro'] as const) {
        expect(goal[field].hi.length, `${goal.id}.${field}.hi`).toBeGreaterThan(2);
        expect(goal[field].en.length, `${goal.id}.${field}.en`).toBeGreaterThan(2);
      }
      expect(goal.outcomes.hi.length).toBe(goal.outcomes.en.length);
      for (const objective of goal.objectives) {
        for (const field of ['label', 'say', 'simple', 'why'] as const) {
          expect(objective[field].hi.length, `${goal.id}/${objective.id}.${field}.hi`).toBeGreaterThan(2);
          expect(objective[field].en.length, `${goal.id}/${objective.id}.${field}.en`).toBeGreaterThan(2);
        }
        expect(objective.hints.hi.length, `${objective.id} hints`).toBe(objective.hints.en.length);
        expect(objective.hints.hi.length).toBeGreaterThan(0);
      }
    }
  });

  it('every UI string has both languages', () => {
    for (const [key, value] of Object.entries(UI)) {
      expect(value.hi.length, `UI.${key}.hi`).toBeGreaterThan(0);
      expect(value.en.length, `UI.${key}.en`).toBeGreaterThan(0);
    }
  });

  it('switching language changes the spoken line', () => {
    const hi = makeInitialState('hi');
    const en = setLang(hi, 'en');
    expect(en.lang).toBe('en');
    expect(en.line).not.toBe(hi.line);
    expect(/[a-zA-Z]/.test(en.line)).toBe(true);
  });

  it('switching mid-lesson re-states the current step in the new language', () => {
    const goal = GOALS[0]!;
    let state = startGoal(makeInitialState('hi'), goal);
    state = { ...state, phase: { kind: 'guiding', goal, index: 0 } };
    const switched = setLang(state, 'en');
    expect(switched.lang).toBe('en');
    expect(/[a-zA-Z]/.test(switched.line)).toBe(true);
  });

  it('English control phrases route to the same intents as Hindi', () => {
    const pairs: Array<[keyof typeof UI, string]> = [
      ['ctlRepeat', 'REPEAT'],
      ['ctlSimpler', 'SIMPLER'],
      ['ctlHint', 'HINT'],
      ['ctlWhere', 'WHERE_AM_I'],
      ['ctlDone', 'DONE'],
      ['ctlBack', 'BACK'],
      ['ctlStop', 'STOP'],
    ];
    for (const [key, expected] of pairs) {
      expect(routeLiveIntent(UI[key]!.hi), `hi "${UI[key]!.hi}"`).toBe(expected);
      expect(routeLiveIntent(UI[key]!.en), `en "${UI[key]!.en}"`).toBe(expected);
    }
  });

  it('hints escalate and never crash when exhausted', () => {
    const goal = GOALS[0]!;
    let state: ReturnType<typeof makeInitialState> = {
      ...startGoal(makeInitialState('en'), goal),
      phase: { kind: 'guiding', goal, index: 0 },
    };
    const seen = new Set<string>();
    for (let i = 0; i < 6; i += 1) {
      state = handleIntent(state, 'HINT', 'hint');
      seen.add(state.line);
      expect(state.line.length).toBeGreaterThan(0);
    }
    expect(seen.size).toBeGreaterThan(1);
  });
});
