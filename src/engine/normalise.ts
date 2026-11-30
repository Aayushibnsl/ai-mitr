/**
 * Transcript normalisation — plan §9.4, step 1 of the intent pipeline.
 *
 * Pure. No React, no browser APIs. Devanagari-aware.
 */

const NUKTA = /़/g;
const DEVANAGARI_DIGITS = '०१२३४५६७८९';

/**
 * Characters we keep: Devanagari block (0900–097F), ASCII letters and digits,
 * and spaces. Everything else (punctuation, quotes, the Hindi danda) is dropped
 * so that "रुको!" and "रुको" normalise identically.
 */
const KEEP = /[^ऀ-ॿa-z0-9\s]/g;

/**
 * Devanagari punctuation that sits INSIDE the 0900–097F block and therefore
 * survives `KEEP`: the danda (।) and double danda (॥). These are sentence
 * terminators, not letters, so "सिखाओ।" must match the keyword "सिखाओ".
 */
const DEVANAGARI_PUNCT = /[।॥]/g;

/** Map Devanagari digits to ASCII so "९८" and "98" compare equal. */
function asciiDigits(input: string): string {
  let out = '';
  for (const ch of input) {
    const idx = DEVANAGARI_DIGITS.indexOf(ch);
    out += idx === -1 ? ch : String(idx);
  }
  return out;
}

/**
 * Normalise a spoken transcript for keyword matching.
 *
 * Nukta handling is the subtle part and the order matters. Characters like ड़
 * and फ़ have BOTH a precomposed form (U+095C, U+095E) and a decomposed form
 * (base + U+093C). NFC composes the decomposed form *into* the precomposed one,
 * so stripping U+093C after NFC would silently miss it. We therefore decompose
 * first (NFD), strip the nukta, then recompose.
 *
 * This matters in practice: Hindi recognisers are inconsistent about emitting
 * "फ़ॉन्ट" vs "फॉन्ट" and "गड़बड़" vs "गडबड". After this, all forms match one
 * keyword.
 */
export function normalise(raw: string): string {
  return asciiDigits(raw.toLowerCase())
    .normalize('NFD')
    .replace(NUKTA, '')
    .normalize('NFC')
    .replace(DEVANAGARI_PUNCT, ' ')
    .replace(KEEP, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Tokenise a normalised string. */
export function tokens(normalised: string): string[] {
  return normalised.length === 0 ? [] : normalised.split(' ');
}

/** Digits only, for validating a phone field. */
export function digitsOnly(raw: string): string {
  return asciiDigits(raw).replace(/\D/g, '');
}

/**
 * The ONLY tokenizer any matching code in this project may use.
 *
 * This function exists because the obvious alternative is wrong in a way that
 * silently destroys Hindi. Devanagari vowel signs (ा ि ी ो ौ) and the halant
 * (्) are Unicode category `Mn` — combining marks, NOT letters. So the
 * natural-looking `replace(/[^\p{L}\p{N}\s]/gu, ' ')` turns "पोस्टर" into
 * "प स टर": three fragments, none of which match any keyword.
 *
 * That bug shipped twice in this codebase — once in echo suppression, once in
 * the live planner, where it broke goal routing completely and made the whole
 * extension look dead. Centralising it here is the fix for the class of bug,
 * not just the instance. `normalise` keeps the entire Devanagari block
 * (U+0900–U+097F), so marks stay attached to their consonants.
 */
export function matchWords(value: string): string[] {
  return tokens(normalise(value)).filter((word) => word.length > 0);
}
