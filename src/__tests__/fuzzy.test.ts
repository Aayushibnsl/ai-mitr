import { describe, expect, it } from 'vitest';
import { budgetFor, distinctiveness, editDistance, fuzzyEquals, matchStrength } from '../engine/fuzzy';
import { routeGoal } from '../live/planner';
import { LIVE_GOALS } from '../live/goals';
import { routeLiveIntent } from '../live/session';

/**
 * Tolerant matching exists because exact matching made the tutor look stupid:
 * a recogniser hears "पोस्तर" for "पोस्टर" and the learner gets a generic
 * "I don't understand" for a perfectly clear request.
 */
describe('edit distance', () => {
  it('measures what it should', () => {
    expect(editDistance('abc', 'abc', 2)).toBe(0);
    expect(editDistance('abc', 'abd', 2)).toBe(1);
    expect(editDistance('abc', 'xyz', 2)).toBeGreaterThan(2);
  });

  it('abandons early rather than scanning the whole matrix', () => {
    expect(editDistance('a'.repeat(50), 'b'.repeat(50), 2)).toBe(3);
  });

  it('works on Devanagari', () => {
    expect(editDistance('पोस्टर', 'पोस्तर', 3)).toBe(1);
    expect(editDistance('चैटजीपीटी', 'चैटजीपिटी', 3)).toBe(1);
  });
});

describe('slip budget scales with word length', () => {
  it('forgives nothing in a very short word', () => {
    expect(budgetFor(3)).toBe(0);
    // "गया" and "गए" are different words, not a slip.
    expect(fuzzyEquals('गया', 'गए')).toBe(false);
  });

  it('forgives more in longer words', () => {
    expect(budgetFor(9)).toBeGreaterThan(budgetFor(5));
    expect(fuzzyEquals('चैटजीपिटी', 'चैटजीपीटी')).toBe(true);
    expect(fuzzyEquals('विकिपिडिया', 'विकिपीडिया')).toBe(true);
  });
});

describe('distinctiveness weighting', () => {
  it('rates a long specific term above a short generic one', () => {
    expect(distinctiveness('चैटजीपीटी')).toBeGreaterThan(distinctiveness('ai'));
    expect(distinctiveness('excalidraw')).toBeGreaterThan(distinctiveness('gpt'));
  });

  /**
   * The bug this fixes: one distinctive keyword scored 1 and the threshold
   * needed 2, so "मुझे चैटजीपीटी सिखाओ" fell through to a generic reply.
   */
  it('one distinctive keyword is enough to be confident', () => {
    expect(matchStrength('मुझे चैटजीपीटी सिखाओ', 'चैटजीपीटी').score).toBeGreaterThanOrEqual(2);
    expect(matchStrength('मुझे चैटजीपिटी सिखाओ', 'चैटजीपीटी').score).toBeGreaterThanOrEqual(2);
  });

  it('exact beats substring beats fuzzy', () => {
    const exact = matchStrength('पोस्टर बनाओ', 'पोस्टर');
    const fuzzy = matchStrength('पोस्तर बनाओ', 'पोस्टर');
    expect(exact.how).toBe('exact');
    expect(fuzzy.how).toBe('fuzzy');
    expect(exact.score).toBeGreaterThan(fuzzy.score);
  });
});

describe('goal routing survives real recognition errors', () => {
  const shouldRoute: Array<[string, string]> = [
    ['मुझे पोस्टर बनाना सिखाओ', 'excalidraw-poster'],
    ['मुझे पोस्तर बनाना सिखाओ', 'excalidraw-poster'],
    ['मुझे पोस्टर बनना सिखाव', 'excalidraw-poster'],
    ['poster banana sikhao', 'excalidraw-poster'],
    ['मुझे अपने सिलाई के काम के लिए पोस्टर बनाना सीखना है', 'excalidraw-poster'],
    ['teach me to make a poster', 'excalidraw-poster'],
    ['excalidraw में बनाओ', 'excalidraw-poster'],
    ['मुझे चैटजीपिटी सिखाओ', 'chatgpt-basics'],
    ['मुझे ChatGPT सिखाओ', 'chatgpt-basics'],
    ['इंटरनेट पर खोजना सिखाओ', 'wikipedia-search'],
    ['विकिपिडिया खोलो', 'wikipedia-search'],
  ];

  it.each(shouldRoute)('"%s" -> %s', (utterance, expected) => {
    expect(routeGoal(utterance, LIVE_GOALS)?.id).toBe(expected);
  });

  /** Naming a site must outrank the generic task word. */
  it('a named site wins over a generic keyword', () => {
    expect(routeGoal('canva पर पोस्टर', LIVE_GOALS)?.id).toBe('canva-poster');
    expect(routeGoal('कैनवा खोलो', LIVE_GOALS)?.id).toBe('canva-poster');
    // Without a site name, the generic poster request goes to the verified one.
    expect(routeGoal('पोस्टर बनाना है', LIVE_GOALS)?.id).toBe('excalidraw-poster');
  });

  it('tolerance does not make it match everything', () => {
    for (const noise of ['mmm', 'hello hello', 'कुछ भी', '', '   ', 'हाँ', 'ठीक है', 'नहीं']) {
      expect(routeGoal(noise, LIVE_GOALS), `"${noise}" must not route`).toBeNull();
    }
  });
});

describe('intent routing survives real recognition errors', () => {
  const cases: Array<[string, string]> = [
    ['दोबारा बताओ', 'REPEAT'],
    ['दुबारा बताओ', 'REPEAT'],
    ['रुको', 'STOP'],
    ['समझ नहीं आया', 'SIMPLER'],
    ['मदद चाहिए', 'HINT'],
    ['मैं कहाँ हूँ', 'WHERE_AM_I'],
    ['हो गया', 'DONE'],
    ['वापस चलो', 'BACK'],
    ['say it again', 'REPEAT'],
    ['I need a hint', 'HINT'],
    ['where am I', 'WHERE_AM_I'],
  ];

  it.each(cases)('"%s" -> %s', (utterance, expected) => {
    expect(routeLiveIntent(utterance)).toBe(expected);
  });

  it('still returns UNKNOWN for genuine nonsense', () => {
    expect(routeLiveIntent('zzz qqq')).toBe('UNKNOWN');
    expect(routeLiveIntent('')).toBe('UNKNOWN');
  });
});
