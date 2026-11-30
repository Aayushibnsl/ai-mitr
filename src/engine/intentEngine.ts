import type { Intent, IntentResult } from '../types';
import { INTENT_TABLE, type Keyword } from './intentTable';
import { normalise, tokens } from './normalise';

/**
 * Deterministic, keyless intent recognition — plan §9.4.
 *
 * There is no model here and no API key anywhere in this file. Understanding is
 * a weighted keyword/synonym match over a fixed intent set, followed by an
 * explicit confidence gate.
 *
 * The interface is deliberately narrow so that an LLM-backed recogniser can be
 * dropped in later without touching a single caller (plan §9.6).
 */
export interface IntentRecogniser {
  recognise(transcript: string, alternatives?: string[], options?: RecogniseOptions): IntentResult;
}

export interface RecogniseOptions {
  /** Intents to favour given the current phase (e.g. YES/NO while confirming). */
  bias?: readonly Intent[];
}

/** Gate thresholds — plan §9.4. */
export const EXECUTE_SCORE = 2.0;
export const EXECUTE_MARGIN = 1.5;
export const CONFIRM_SCORE = 1.0;
const BIAS_BONUS = 1.0;

/** Keywords are normalised once, with the same function applied to transcripts. */
interface PreparedKeyword {
  k: string;
  w: number;
  stem: boolean;
  phrase: boolean;
}

const PREPARED: ReadonlyArray<{ intent: Intent; keywords: PreparedKeyword[] }> = INTENT_TABLE.map(
  (row) => ({
    intent: row.intent,
    keywords: row.keywords.map((kw: Keyword) => {
      const k = normalise(kw.k);
      return { k, w: kw.w, stem: kw.stem === true, phrase: k.includes(' ') };
    }),
  }),
);

function scoreOne(normalised: string, tokenList: string[]): Map<Intent, number> {
  const tokenSet = new Set(tokenList);
  const scores = new Map<Intent, number>();

  for (const row of PREPARED) {
    let total = 0;
    for (const kw of row.keywords) {
      if (kw.k.length === 0) continue;

      if (kw.phrase) {
        // Multi-word phrase: substring match on the normalised utterance.
        if (normalised.includes(kw.k)) total += kw.w;
        continue;
      }

      // Single word: exact token match, or a token prefix for Hindi morphology.
      if (tokenSet.has(kw.k)) {
        total += kw.w;
      } else if (kw.stem && tokenList.some((t) => t.startsWith(kw.k))) {
        total += kw.w;
      }
    }
    if (total > 0) scores.set(row.intent, total);
  }

  return scores;
}

function decide(score: number, runnerUp: number): IntentResult['decision'] {
  if (score >= EXECUTE_SCORE && score >= runnerUp * EXECUTE_MARGIN) return 'execute';
  if (score >= CONFIRM_SCORE) return 'confirm';
  return 'clarify';
}

/**
 * Score a transcript and its recogniser alternatives, and return the best
 * reading. Scoring every alternative is a cheap accuracy win for accented
 * speech: `maxAlternatives` costs nothing extra on the recognition side.
 */
export function recognise(
  transcript: string,
  alternatives: string[] = [],
  options: RecogniseOptions = {},
): IntentResult {
  const candidates = [transcript, ...alternatives].filter((t) => t && t.trim().length > 0);

  let best: IntentResult = {
    intent: 'UNKNOWN',
    decision: 'clarify',
    score: 0,
    runnerUp: 0,
    matched: normalise(transcript ?? ''),
    transcript: transcript ?? '',
  };

  for (const candidate of candidates) {
    const normalised = normalise(candidate);
    if (normalised.length === 0) continue;

    const scores = scoreOne(normalised, tokens(normalised));

    if (options.bias) {
      for (const intent of options.bias) {
        if (scores.has(intent)) scores.set(intent, (scores.get(intent) ?? 0) + BIAS_BONUS);
      }
    }

    const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
    const top = ranked[0];
    if (!top) continue;

    const score = top[1];
    const runnerUp = ranked[1]?.[1] ?? 0;

    if (score > best.score) {
      best = {
        intent: top[0],
        decision: decide(score, runnerUp),
        score,
        runnerUp,
        matched: normalised,
        transcript: candidate,
      };
    }
  }

  return best;
}

export const ruleBasedRecogniser: IntentRecogniser = { recognise };
