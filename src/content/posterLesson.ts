import type { LessonStep, PosterState } from '../types';
import { digitsOnly } from '../engine/normalise';

/**
 * The poster lesson — plan §12.2.
 *
 * Five declarative steps. Every one has a real `verify` predicate over
 * workspace state, so no step can be skipped, no step advances on a timer, and
 * nothing is taken on trust.
 *
 * Steps 2 (`content`) and 3 (`style`) are the important ones: typing and
 * picking are exactly the actions that HeyClicky's own shipped drawing API
 * documents as "manual work the app cannot see finish", which it must gate with
 * `waitForUser()` and the honour system. Here they carry genuine predicates.
 * That is the product's central differentiation, made concrete (plan §7.1).
 */
export const POSTER_LESSON: readonly LessonStep[] = [
  {
    id: 'create',
    target: 'new-design',
    shape: 'ring',
    gate: 'verify',
    verify: (s: PosterState) => s.designCreated,
    label: 'नया डिज़ाइन',
    say: 'सबसे पहले, नीला बटन "नया डिज़ाइन" दबाइए।',
    simple: 'स्क्रीन पर जो नीला बटन चमक रहा है, बस उस पर एक बार क्लिक कीजिए। और कुछ नहीं करना है।',
    why: 'शाबाश! हर पोस्टर यहीं से शुरू होता है — पहले खाली कागज़ बनाना पड़ता है, फिर उस पर लिखते हैं।',
    hints: [
      'नीले रंग वाला बटन देखिए, जिसके चारों तरफ़ घेरा बना है।',
      'बाईं तरफ़, बड़े सफ़ेद डिब्बे के बीच में वो बटन है।',
      'स्क्रीन के बाएँ हिस्से में, बीचों-बीच लिखा है "नया डिज़ाइन बनाएँ" — उस पर क्लिक कीजिए।',
    ],
  },
  {
    id: 'size',
    target: 'size-whatsapp',
    shape: 'ring',
    gate: 'verify',
    verify: (s: PosterState) => s.size === 'whatsapp-square',
    label: 'साइज़ चुनें',
    say: 'अब WhatsApp वाला चौकोर साइज़ चुनिए।',
    simple: 'तीन डिब्बे दिख रहे हैं। पहले वाले पर लिखा है "WhatsApp" — उसी पर क्लिक कीजिए।',
    why: 'चौकोर साइज़ इसलिए चुना, क्योंकि WhatsApp पर चौकोर तस्वीर पूरी दिखती है। लंबी तस्वीर के किनारे कट जाते हैं।',
    hints: [
      'जिस डिब्बे पर "WhatsApp" लिखा है, उसे चुनिए।',
      'तीन साइज़ में से पहला वाला — 1080 × 1080.',
      'सबसे पहला चौकोर डिब्बा, जिस पर WhatsApp और 1080 × 1080 लिखा है।',
    ],
  },
  {
    id: 'content',
    target: 'content-group',
    alsoAllowed: ['field-shopname', 'field-services', 'field-phone', 'sample-fill'],
    shape: 'frame',
    gate: 'verify',
    verify: (s: PosterState) =>
      s.shopName.trim().length > 0 &&
      s.services.trim().length > 0 &&
      digitsOnly(s.phone).length >= 2 &&
      s.phone.trim().length >= 8,
    label: 'जानकारी भरें',
    say: 'अब दुकान का नाम, अपना काम, और फ़ोन नंबर भरिए।',
    simple:
      'तीन खाली जगहें हैं। पहली में दुकान का नाम, दूसरी में आप क्या काम करते हैं, तीसरी में फ़ोन नंबर। अगर टाइप करना मुश्किल लगे, तो नीचे "नमूना भर दें" दबा दीजिए।',
    why: 'बहुत अच्छा! पोस्टर पर नाम, काम और नंबर — ये तीन चीज़ें ज़रूरी हैं। इन्हीं से ग्राहक आपको ढूँढ़ पाएगा।',
    hints: [
      'तीनों खाली जगहें भरनी हैं — नाम, काम, और नंबर।',
      'टाइप करना मुश्किल लगे तो "नमूना भर दें" बटन दबा दीजिए, सब अपने आप भर जाएगा।',
      'खानों के नीचे छोटे-छोटे सुझाव भी हैं — उन पर क्लिक करके सीधे भर सकते हैं।',
    ],
  },
  {
    id: 'style',
    target: 'style-group',
    alsoAllowed: ['theme-picker', 'font-picker'],
    shape: 'frame',
    gate: 'verify',
    verify: (s: PosterState) => s.theme !== 'default' && s.font !== 'default',
    label: 'रंग और अक्षर',
    say: 'अब रंग चुनिए, और फिर अक्षरों का रूप। जो आपको अच्छा लगे।',
    simple: 'पहले कोई एक रंग दबाइए। उसके बाद नीचे अक्षरों में से कोई एक चुन लीजिए। दोनों चुनने हैं।',
    why: 'देखिए, एक ही जानकारी रंग बदलने से कितनी अलग दिखती है। रंग और अक्षर ही पोस्टर को आपका बनाते हैं।',
    hints: [
      'एक रंग और एक अक्षर — दोनों चुनने हैं।',
      'रंग चुन लिया? अब नीचे अक्षरों वाली कतार देखिए।',
      'ऊपर की कतार रंग के लिए है, नीचे की कतार अक्षरों के लिए। दोनों में से एक-एक दबाइए।',
    ],
  },
  {
    id: 'export',
    target: 'export-button',
    shape: 'ring',
    gate: 'verify',
    verify: (s: PosterState) => s.exported,
    label: 'सेव करें',
    say: 'आख़िरी क़दम — "पोस्टर सेव करें" दबाइए।',
    simple: 'हरा बटन दिख रहा है जिस पर "पोस्टर सेव करें" लिखा है। उसे दबा दीजिए। पोस्टर आपके कंप्यूटर में आ जाएगा।',
    why: 'हो गया! सेव करने से पोस्टर तस्वीर बन जाता है, और तस्वीर को आप WhatsApp पर किसी को भी भेज सकते हैं।',
    hints: [
      'नीचे हरे रंग का बटन देखिए।',
      'उस पर लिखा है "पोस्टर सेव करें"।',
      'पोस्टर की झलक के नीचे, हरा बटन — उसी पर क्लिक कीजिए।',
    ],
  },
];

export const LESSON_TITLE = 'सिलाई की दुकान का पोस्टर';
export const LESSON_TASK = 'WhatsApp के लिए पोस्टर बनाना';
