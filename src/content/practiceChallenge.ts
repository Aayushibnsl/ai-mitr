import type { PosterState } from '../types';

/**
 * Independent practice — plan §12.3.
 *
 * Guidance drops to near zero: the goal is stated once, nothing is highlighted,
 * and hints come only when the learner asks. Verification is still genuine, so
 * passing means the learner really can do it unaided.
 *
 * This is the step that makes AI Mitr a teaching product rather than a
 * task-completion product. The success metric is repeatability without help,
 * and this is where it is measured.
 */
export const CHALLENGE = {
  title: 'अब आपकी बारी',
  brief:
    'अब खुद एक छूट वाला पोस्टर बनाइए। नया डिज़ाइन लीजिए, WhatsApp साइज़ चुनिए, काम वाली जगह में "छूट" शब्द लिखिए, और सेव कर दीजिए। मैं कुछ नहीं दिखाऊँगा — आप कर सकते हैं।',
  shortBrief: 'छूट वाला पोस्टर — नया डिज़ाइन, WhatsApp साइज़, "छूट" शब्द, और सेव।',
  checklist: [
    'नया डिज़ाइन बनाइए',
    'WhatsApp साइज़ चुनिए',
    'काम वाली जगह में "छूट" लिखिए',
    'पोस्टर सेव कीजिए',
  ],
  hints: [
    'जैसे पहले किया था, वैसे ही — पहले नया डिज़ाइन।',
    'याद रखिए: WhatsApp के लिए चौकोर साइज़ चुनना है।',
    'काम वाले खाने में "छूट" या "छूट 20%" जैसा कुछ लिख दीजिए, फिर हरा बटन दबाइए।',
  ],
} as const;

const DISCOUNT_WORDS = /छूट|छुट|discount|offer|ऑफर|सेल|sale/i;

/** The challenge predicate. Real verification, no highlighting. */
export function challengeDone(p: PosterState): boolean {
  return (
    p.designCreated &&
    p.size === 'whatsapp-square' &&
    DISCOUNT_WORDS.test(`${p.services} ${p.shopName}`) &&
    p.exported
  );
}

/** Per-item progress, so the learner can see what is still missing. */
export function challengeProgress(p: PosterState): boolean[] {
  return [
    p.designCreated,
    p.size === 'whatsapp-square',
    DISCOUNT_WORDS.test(`${p.services} ${p.shopName}`),
    p.exported,
  ];
}

/** What the learner can now do alone — the completion screen's real payload. */
export const SKILLS_LEARNED = [
  'पोस्टर के लिए सही साइज़ चुनना',
  'दुकान का नाम, काम और नंबर भरना',
  'रंग और अक्षर बदलकर पोस्टर सजाना',
  'पोस्टर सेव करके WhatsApp पर भेजना',
] as const;

export const CAN_DO_ALONE = [
  'अब आप बिना किसी मदद के नया पोस्टर बना सकते हैं',
  'अब आप जान गए कि WhatsApp के लिए चौकोर साइज़ चुनना है',
  'अब आप किसी भी डिज़ाइन ऐप में यही तरीका आज़मा सकते हैं',
] as const;

export const NEXT_CHALLENGE =
  'अगली बार घर पर कोशिश कीजिए: त्योहार का पोस्टर बनाइए — दिवाली या ईद की छूट वाला, और परिवार को WhatsApp पर भेजिए।';
