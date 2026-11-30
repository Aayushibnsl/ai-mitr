import type { Intent } from '../types';

/**
 * The intent vocabulary — plan §9.4.
 *
 * Mixed Hindi-English is handled BY DESIGN, not as a special case: the same
 * synonym list carries the Devanagari spelling, the Latin transliteration and
 * the English word for one concept, because that is how Indians actually speak.
 * "पोस्टर का font बदलना है" matches `font` (English, as spoken) and `बदल`
 * (Devanagari stem) in the same entry and scores decisively.
 *
 * Keywords are written here in their natural spelling. The engine normalises
 * every keyword at module load with the same function it applies to the
 * transcript, so nukta forms and Devanagari digits can never drift apart.
 */
export interface Keyword {
  /** Word, stem, or multi-word phrase. */
  k: string;
  /** Score contribution when matched. */
  w: number;
  /** Match as a token prefix (Hindi morphology: बदलना / बदलनी / बदलें). */
  stem?: boolean;
}

export const INTENT_TABLE: ReadonlyArray<{ intent: Intent; keywords: Keyword[] }> = [
  {
    intent: 'START_POSTER_LESSON',
    keywords: [
      { k: 'पोस्टर', w: 1.5 },
      { k: 'poster', w: 1.5 },
      { k: 'बना', w: 0.8, stem: true },
      { k: 'banana', w: 0.8 },
      { k: 'सिखाओ', w: 1.5 },
      { k: 'सिखा', w: 1.2, stem: true },
      { k: 'सीख', w: 1.2, stem: true },
      { k: 'sikhao', w: 1.5 },
      { k: 'sikhna', w: 1.2 },
      { k: 'teach', w: 1.5 },
      { k: 'learn', w: 1.2 },
      { k: 'डिजाइन', w: 0.8 },
      { k: 'design', w: 0.8 },
      { k: 'पोस्टर बनाना', w: 1.0 },
      { k: 'poster banana', w: 1.0 },
      { k: 'सिलाई', w: 0.6 },
      { k: 'tailor', w: 0.6 },
    ],
  },
  {
    intent: 'EXPLAIN_SIMPLER',
    keywords: [
      { k: 'समझ नहीं आया', w: 3.0 },
      { k: 'समझ नहीं', w: 1.5 },
      { k: 'समझा नहीं', w: 2.0 },
      { k: 'समझ', w: 1.5, stem: true },
      { k: 'samajh', w: 1.5 },
      { k: 'समझाओ', w: 2.0 },
      { k: 'फिर से समझाओ', w: 2.5 },
      { k: 'आसान', w: 1.5, stem: true },
      { k: 'simple', w: 1.2 },
      { k: 'confuse', w: 1.5 },
      { k: 'nahi samjha', w: 2.5 },
    ],
  },
  {
    intent: 'SLOW_DOWN',
    keywords: [
      { k: 'धीरे', w: 2.5 },
      { k: 'dheere', w: 2.5 },
      { k: 'slow', w: 2.5 },
      { k: 'आराम', w: 1.5, stem: true },
      { k: 'थोड़ा धीरे', w: 1.0 },
      { k: 'slowly', w: 1.0 },
    ],
  },
  {
    intent: 'REPEAT',
    keywords: [
      { k: 'दोबारा', w: 2.5 },
      { k: 'dobara', w: 2.5 },
      { k: 'repeat', w: 2.5 },
      { k: 'again', w: 2.0 },
      { k: 'फिर', w: 1.0 },
      { k: 'phir', w: 1.0 },
      { k: 'बताओ', w: 1.0 },
      { k: 'batao', w: 1.0 },
      { k: 'दोबारा बताओ', w: 1.5 },
      { k: 'फिर से बताओ', w: 1.5 },
    ],
  },
  {
    intent: 'INDEPENDENT_PRACTICE',
    keywords: [
      { k: 'खुद', w: 2.5 },
      { k: 'khud', w: 2.5 },
      { k: 'अकेले', w: 2.0 },
      { k: 'akele', w: 2.0 },
      { k: 'myself', w: 2.5 },
      { k: 'my own', w: 2.0 },
      { k: 'practice', w: 2.0 },
      { k: 'अभ्यास', w: 2.0 },
      { k: 'खुद करने दो', w: 1.5 },
      { k: 'मुझे खुद', w: 1.0 },
    ],
  },
  {
    intent: 'GO_BACK',
    keywords: [
      { k: 'वापस', w: 2.5 },
      { k: 'wapas', w: 2.5 },
      { k: 'back', w: 2.5 },
      { k: 'पीछे', w: 2.0 },
      { k: 'peeche', w: 2.0 },
      { k: 'pichhe', w: 2.0 },
      { k: 'वापस चलो', w: 1.5 },
      { k: 'previous', w: 1.5 },
    ],
  },
  {
    intent: 'STOP_SPEAKING',
    keywords: [
      { k: 'रुको', w: 3.0 },
      { k: 'ruko', w: 3.0 },
      { k: 'stop', w: 3.0 },
      { k: 'चुप', w: 2.5 },
      { k: 'रुक जाओ', w: 1.5 },
      { k: 'बस', w: 1.5 },
      { k: 'quiet', w: 2.0 },
    ],
  },
  {
    intent: 'EXPLAIN_CONTROL',
    keywords: [
      { k: 'क्या करता है', w: 2.5 },
      { k: 'बटन', w: 2.0 },
      { k: 'button', w: 2.0 },
      { k: 'ये बटन', w: 1.5 },
      { k: 'ये क्या है', w: 2.0 },
      { k: 'करता', w: 1.0 },
      { k: 'karta', w: 1.0 },
      { k: 'what does this', w: 2.5 },
      { k: 'what is this', w: 2.0 },
      { k: 'kya karta', w: 2.0 },
    ],
  },
  {
    intent: 'RECOVER',
    keywords: [
      { k: 'गलती', w: 3.0 },
      { k: 'galti', w: 3.0 },
      { k: 'mistake', w: 3.0 },
      { k: 'गड़बड़', w: 2.5 },
      { k: 'गलती हो गई', w: 1.5 },
      { k: 'गलत हो गया', w: 2.0 },
      { k: 'wrong', w: 1.5 },
    ],
  },
  {
    intent: 'CHANGE_FONT',
    keywords: [
      { k: 'font', w: 2.0 },
      { k: 'फ़ॉन्ट', w: 2.0 },
      { k: 'fonts', w: 2.0 },
      { k: 'typeface', w: 2.0 },
      { k: 'अक्षर', w: 1.5, stem: true },
      { k: 'बदल', w: 1.5, stem: true },
      { k: 'badal', w: 1.5, stem: true },
      { k: 'change', w: 1.5 },
      { k: 'font बदलना', w: 1.5 },
    ],
  },
  {
    intent: 'HELP',
    keywords: [
      { k: 'मदद', w: 2.5 },
      { k: 'madad', w: 2.5 },
      { k: 'help', w: 2.5 },
      { k: 'हिंट', w: 2.0 },
      { k: 'hint', w: 2.0 },
      { k: 'मदद चाहिए', w: 1.5 },
      { k: 'कैसे करूं', w: 1.5 },
      { k: 'kaise', w: 1.2 },
    ],
  },
  {
    intent: 'YES',
    keywords: [
      { k: 'हाँ', w: 2.5 },
      { k: 'हां', w: 2.5 },
      { k: 'haan', w: 2.5 },
      { k: 'yes', w: 2.5 },
      { k: 'yeah', w: 2.5 },
      { k: 'ok', w: 2.0 },
      { k: 'okay', w: 2.0 },
      { k: 'ठीक', w: 2.0 },
      { k: 'सही', w: 1.5 },
      { k: 'बिलकुल', w: 2.0 },
      { k: 'correct', w: 1.5 },
    ],
  },
  {
    intent: 'NO',
    keywords: [
      { k: 'नहीं', w: 2.0 },
      { k: 'nahi', w: 2.0 },
      { k: 'nahin', w: 2.0 },
      { k: 'no', w: 2.0 },
      { k: 'गलत', w: 1.5 },
      { k: 'नहीं नहीं', w: 1.0 },
    ],
  },
];

/**
 * Example utterances for Demo Mode — plan §9.7.
 *
 * These are the real phrases a learner would say, and they are routed through
 * the identical intent engine as live speech. That is what keeps Demo Mode a
 * voice experience with a substituted input transducer, rather than a chatbot.
 */
export const DEMO_UTTERANCES: ReadonlyArray<{ text: string; note: string }> = [
  { text: 'मुझे अपने सिलाई के काम के लिए पोस्टर बनाना सीखना है', note: 'पाठ शुरू करें' },
  { text: 'समझ नहीं आया', note: 'आसान शब्दों में' },
  { text: 'दोबारा बताओ', note: 'फिर से सुनें' },
  { text: 'धीरे बोलो', note: 'धीमी आवाज़' },
  { text: 'ये बटन क्या करता है', note: 'बटन के बारे में' },
  { text: 'वापस चलो', note: 'पिछला चरण' },
  { text: 'गलती हो गई', note: 'मदद लें' },
  { text: 'पोस्टर का font बदलना है', note: 'मिली-जुली भाषा' },
  { text: 'अब मुझे खुद करने दो', note: 'खुद अभ्यास' },
  { text: 'रुको', note: 'बोलना रोकें' },
];
