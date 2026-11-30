/**
 * Bilingual content.
 *
 * Every learner-facing string in the live lessons is a `Bilingual`, not a
 * string. That is a deliberate type-level choice: it makes a missing
 * translation a compile error instead of a silent fallback to Hindi, which is
 * how "there's no English option" happens in the first place.
 */
export type Lang = 'hi' | 'en';

export interface Bilingual {
  hi: string;
  en: string;
}

export interface BilingualList {
  hi: string[];
  en: string[];
}

export function t(value: Bilingual, lang: Lang): string {
  return value[lang];
}

export function tList(value: BilingualList, lang: Lang): string[] {
  return value[lang];
}

/** BCP-47 tags for the speech APIs. Indian English, not US. */
export const SPEECH_LANG: Record<Lang, string> = {
  hi: 'hi-IN',
  en: 'en-IN',
};

/** Panel chrome strings. */
export const UI: Record<string, Bilingual> = {
  appTagline: { hi: 'सीखने में आपका मित्र', en: 'Your friend in learning' },
  holdToSpeak: { hi: 'दबाकर बोलिए', en: 'Hold to speak' },
  listening: { hi: 'सुन रहा हूँ… छोड़ने पर भेजूँगा', en: 'Listening… release to send' },
  speaking: { hi: 'मित्र बोल रहे हैं', en: 'Mitr is speaking' },
  thinking: { hi: 'समझ रहा हूँ…', en: 'Understanding…' },
  alwaysOnOff: { hi: '○ हमेशा सुनो', en: '○ Always listen' },
  alwaysOnOn: { hi: '● हमेशा सुन रहा हूँ', en: '● Always listening' },
  youSaid: { hi: 'आपने कहा', en: 'You said' },
  typeInstead: { hi: 'या यहाँ लिखकर कहिए…', en: 'Or type it here…' },
  send: { hi: 'कहिए', en: 'Send' },
  pickLesson: { hi: 'या कोई पाठ चुनिए', en: 'Or pick a lesson' },
  verified: { hi: 'जाँचा हुआ', en: 'verified' },
  inYourBrowser: { hi: 'आपके ब्राउज़र में', en: 'in your browser' },
  promise: {
    hi: 'मित्र सिर्फ़ देखता और रास्ता दिखाता है — आपकी जगह क्लिक या टाइप कभी नहीं करता। पासवर्ड कभी नहीं माँगेगा।',
    en: 'Mitr only looks and points the way — it never clicks or types for you, and never asks for a password.',
  },
  micBlocked: {
    hi: 'माइक की अनुमति नहीं है। नीचे लिखकर बात कर सकते हैं, या अनुमति दीजिए।',
    en: 'Microphone is not allowed. You can type below, or grant permission.',
  },
  grantMic: { hi: 'माइक की अनुमति दें', en: 'Grant microphone' },
  soundBlocked: {
    hi: 'आवाज़ बंद है — नीचे लिखा हुआ पढ़ सकते हैं।',
    en: 'Sound is blocked — you can read the text below.',
  },
  // Recognition failures. Every one gets a plain-language cause and a fix,
  // because silence with no explanation is what made this feel broken.
  errDenied: {
    hi: 'माइक की अनुमति नहीं मिली। नीचे लिखकर बात कर सकते हैं, या अनुमति दीजिए।',
    en: 'Microphone permission was refused. You can type below, or grant access.',
  },
  errNoDevice: {
    hi: 'माइक नहीं मिला। कोई माइक लगाइए, या नीचे लिखकर बात कीजिए।',
    en: 'No microphone found. Plug one in, or type below instead.',
  },
  errNetwork: {
    hi: 'आवाज़ पहचानने की सेवा नहीं मिल रही — इसके लिए इंटरनेट ज़रूरी है। फिर कोशिश कीजिए या नीचे लिखिए।',
    en: 'The speech service is unreachable — it needs internet. Try again, or type below.',
  },
  errNoSpeech: {
    hi: 'मुझे कुछ सुनाई नहीं दिया। माइक के पास बोलिए, या नीचे लिखिए।',
    en: "I didn't hear anything. Speak closer to the mic, or type below.",
  },
  errUnsupported: {
    hi: 'इस ब्राउज़र में बोलकर बात करने की सुविधा नहीं है। नीचे लिखकर पूरा पाठ कर सकते हैं।',
    en: 'This browser cannot do speech input. You can complete the whole lesson by typing.',
  },
  errOther: {
    hi: 'आवाज़ में कुछ दिक्कत हुई। फिर कोशिश कीजिए, या नीचे लिखिए।',
    en: 'Something went wrong with the microphone. Try again, or type below.',
  },
  tryAgain: { hi: 'फिर कोशिश करें', en: 'Try again' },
  heardNothingYet: { hi: 'अभी कुछ सुना नहीं', en: 'Nothing heard yet' },

  // Control buttons. Each must route to a real intent in both languages.
  ctlRepeat: { hi: 'दोबारा बताओ', en: 'Say it again' },
  ctlSimpler: { hi: 'समझ नहीं आया', en: "I didn't understand" },
  ctlHint: { hi: 'मदद चाहिए', en: 'I need a hint' },
  ctlWhere: { hi: 'मैं कहाँ हूँ', en: 'Where am I' },
  ctlDone: { hi: 'हो गया', en: 'Done' },
  ctlBack: { hi: 'वापस चलो', en: 'Go back' },
  ctlStop: { hi: 'रुको', en: 'Stop' },
};

export function ui(key: keyof typeof UI | string, lang: Lang): string {
  const entry = UI[key];
  return entry ? entry[lang] : key;
}
