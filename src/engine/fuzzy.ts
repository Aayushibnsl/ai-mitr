import { matchWords, normalise } from './normalise';

/**
 * Tolerant matching for speech transcripts.
 *
 * Exact keyword matching is too brittle for real dictation. A Hindi recogniser
 * returns "पोस्टर" as "पोस्तर", "दोबारा" as "दुबारा", "रुको" as "रुखो" — and an
 * exact match then fails, which the learner experiences as the tutor replying
 * with something unrelated.
 *
 * So matching runs in tiers: exact token, then substring, then a bounded edit
 * distance. The distance budget scales with word length, because a one-character
 * slip in a three-letter word is a different word, while in a nine-letter word
 * it is almost certainly the same one.
 */

/** Levenshtein distance, abandoned once it exceeds `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;

  const short = a.length <= b.length ? a : b;
  const long = a.length <= b.length ? b : a;

  let previous = Array.from({ length: short.length + 1 }, (_, i) => i);
  for (let i = 1; i <= long.length; i += 1) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= short.length; j += 1) {
      const cost = long[i - 1] === short[j - 1] ? 0 : 1;
      const value = Math.min(
        (current[j - 1] ?? 0) + 1,
        (previous[j] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
      current[j] = value;
      if (value < rowMin) rowMin = value;
    }
    // Every remaining path is already worse than the budget.
    if (rowMin > max) return max + 1;
    previous = current;
  }
  return previous[short.length] ?? max + 1;
}

/** How many character slips to forgive in a word of this length. */
export function budgetFor(length: number): number {
  if (length <= 3) return 0;
  if (length <= 5) return 1;
  if (length <= 8) return 2;
  return 3;
}

/** Does `word` plausibly equal `term`, allowing for recognition slips? */
export function fuzzyEquals(word: string, term: string): boolean {
  if (word === term) return true;
  const budget = budgetFor(Math.max(word.length, term.length));
  if (budget === 0) return false;
  return editDistance(word, term, budget) <= budget;
}

export interface MatchStrength {
  /** Tier weight × how distinctive the term is. 0 means no match. */
  score: number;
  how: 'exact' | 'substring' | 'fuzzy' | 'none';
}

/**
 * How much weight a matched term deserves.
 *
 * Term length is a decent proxy for distinctiveness. "चैटजीपीटी" appearing at
 * all is near-conclusive; "गए" appearing is nearly meaningless. Without this,
 * one distinctive keyword scored the same as one throwaway word, and a request
 * like "मुझे चैटजीपीटी सिखाओ" fell below the confidence threshold and got a
 * generic reply — which reads as the tutor not understanding plain speech.
 */
export function distinctiveness(term: string): number {
  const length = normalise(term).replace(/\s/g, '').length;
  if (length <= 3) return 1;
  if (length <= 5) return 1.4;
  if (length <= 7) return 1.7;
  return 2;
}

/**
 * How strongly a term appears in an utterance.
 *
 * Multi-word terms are checked as a phrase on the normalised text; single words
 * go through the three tiers.
 */
export function matchStrength(utterance: string, term: string): MatchStrength {
  const text = normalise(utterance);
  const needle = normalise(term);
  if (!text || !needle) return { score: 0, how: 'none' };

  const weight = distinctiveness(needle);

  if (needle.includes(' ')) {
    // A multi-word phrase matching is always a strong signal.
    return text.includes(needle) ? { score: 2 * weight, how: 'exact' } : { score: 0, how: 'none' };
  }

  const words = matchWords(utterance);
  if (words.includes(needle)) return { score: 2 * weight, how: 'exact' };
  if (text.includes(needle)) return { score: 1.5 * weight, how: 'substring' };
  if (words.some((word) => fuzzyEquals(word, needle))) return { score: weight, how: 'fuzzy' };
  return { score: 0, how: 'none' };
}

/** True when any term matches at all, however loosely. */
export function anyMatch(utterance: string, terms: readonly string[]): boolean {
  return terms.some((term) => matchStrength(utterance, term).score > 0);
}
