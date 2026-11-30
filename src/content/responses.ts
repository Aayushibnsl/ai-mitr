/**
 * Every user-facing spoken line lives here — plan §15.2.
 *
 * Keeping all copy in one file means the tone rule from §4.3 can be reviewed in
 * a single pass: these are capable adults who were never taught patiently.
 * Nothing here may imply slowness or incapacity. Unclear speech is always OUR
 * failure to hear, never the learner's failure to speak. The word "गलत" is
 * never addressed to the learner.
 */
export const RESPONSES = {
  welcome:
    'नमस्ते! मैं मित्र हूँ। आप मुझसे अपनी भाषा में बोल सकते हैं। कंप्यूटर चलाना हो, पोस्टर बनाना हो या AI इस्तेमाल करना हो—हम धीरे-धीरे सब सीखेंगे। आज क्या सीखना चाहेंगे?',

  listening: 'बोलिए, मैं सुन रहा हूँ।',

  confirmPoster: 'आपका मतलब है—पोस्टर बनाना सीखना है? हाँ या नहीं बोलिए।',

  confirmGeneric: (what: string) => `आपका मतलब है—${what}? हाँ या नहीं बोलिए।`,

  notUnderstood:
    'मुझे ठीक से सुनाई नहीं दिया। आप ये कह सकते हैं—"मुझे पोस्टर बनाना सिखाओ"। या नीचे दिए सुझाव दबा दीजिए।',

  notHeard: 'मुझे कुछ सुनाई नहीं दिया। ज़रा फिर से बोलिए?',

  tryAgain: 'कोई बात नहीं, फिर से बोलिए।',

  lessonIntro:
    'बहुत बढ़िया! हम आपके सिलाई के काम के लिए एक पोस्टर बनाएँगे। मैं आपको एक-एक करके सिखाऊँगा। आप खुद करेंगे, मैं साथ हूँ।',

  // Recovery — never restarts the lesson, never scolds.
  wrongClick: 'कोई बात नहीं। वो बटन अभी नहीं चाहिए। ये देखिए, जिसके चारों तरफ़ घेरा बना है—इसे दबाइए।',

  confused: 'घबराइए नहीं, सब ठीक है। हम यहीं हैं, कहीं नहीं गए। मैं फिर से बताता हूँ।',

  mistake: 'अरे, कोई गलती नहीं हुई। सीखते समय ऐसा होता ही है। चलिए, मैं फिर से दिखाता हूँ।',

  // Step feedback
  stepDone: ['शाबाश!', 'बहुत बढ़िया!', 'एकदम सही!', 'वाह, हो गया!'],

  slowedDown: 'ठीक है, अब मैं धीरे बोलूँगा।',
  slowestAlready: 'मैं सबसे धीमी आवाज़ में बोल रहा हूँ। और कुछ पूछना हो तो बताइए।',
  stopped: 'ठीक है, मैं रुक गया।',
  atFirstStep: 'ये तो पहला ही चरण है। यहीं से शुरू करते हैं।',
  jumpToStyle: 'ज़रूर, अक्षर बदलने का काम यहाँ है। पहले रंग, फिर अक्षर।',

  // Independent practice
  practiceIntro:
    'अब आपकी बारी। इस बार मैं कुछ नहीं दिखाऊँगा, कोई घेरा नहीं बनाऊँगा। आप खुद एक छूट वाला पोस्टर बनाइए। अटक जाएँ तो "मदद चाहिए" बोल दीजिए।',

  practiceHintOffer: 'कोई दिक्कत है? "मदद चाहिए" बोलिए, मैं एक इशारा दे दूँगा।',

  practiceNoMoreHints: 'इतना इशारा काफ़ी है। आप कर सकते हैं—थोड़ा और कोशिश कीजिए।',

  // Completion
  completed:
    'बधाई हो! आपने खुद अपना पोस्टर बनाया, और दूसरा भी बिना मदद के बना लिया। अब आप ये काम अकेले कर सकते हैं। यही सबसे बड़ी बात है।',

  // Future paths
  futurePath: 'ये पाठ अभी तैयार हो रहा है। आज हम पोस्टर बनाना सीखेंगे।',

  // Microphone
  micExplain:
    'सीखने के लिए मुझे आपकी आवाज़ सुननी होगी। आपकी आवाज़ कहीं सेव नहीं होती, और जब आप पाठ बंद करेंगे, मैं सुनना बंद कर दूँगा।',

  micDenied:
    'कोई बात नहीं, माइक के बिना भी हम सीख सकते हैं। नीचे दिए वाक्य दबाकर मुझसे बात कीजिए—पाठ पूरा वैसे ही चलेगा।',

  micUnsupported:
    'आपके ब्राउज़र में बोलकर बात करने की सुविधा नहीं है। कोई बात नहीं—नीचे दिए वाक्य दबाकर मुझसे बात कीजिए। मैं बोलकर जवाब दूँगा।',

  micInsecure:
    'माइक चलाने के लिए पता localhost होना चाहिए। कृपया http://localhost:3000 खोलिए। तब तक नीचे दिए वाक्य इस्तेमाल कर सकते हैं।',

  networkError:
    'आवाज़ पहचानने वाली सेवा अभी नहीं मिल रही। डेमो मोड चालू कर दिया है—नीचे दिए वाक्य दबाकर पाठ पूरा कर सकते हैं।',
} as const;

/** Rotating praise so repeated success does not sound robotic. */
export function praise(n: number): string {
  const list = RESPONSES.stepDone;
  return list[n % list.length] ?? list[0];
}
