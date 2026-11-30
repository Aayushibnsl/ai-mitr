import type { Goal } from './planner';

/**
 * Live goals — real tasks on real websites, in Hindi and English.
 *
 * `verified: true` means every objective was resolved against the live site by
 * our own automated run, and any `testid` is the site's own stable handle.
 *
 * `verified: false` means the site is behind bot protection, so its logged-in
 * interface could not be checked by automation. Those lessons still work in the
 * learner's own browser with their own session, and their objectives are
 * matched by vocabulary against whatever the page actually shows — never by a
 * selector we guessed, which would break the first time the site was redesigned.
 *
 * `vocabulary` intentionally carries both English and Hindi terms regardless of
 * the UI language: the *site* might be in either, independent of which language
 * the learner is being taught in.
 */
export const LIVE_GOALS: readonly Goal[] = [
  /* ------------------------------------------------- Excalidraw (verified) */
  {
    id: 'excalidraw-poster',
    verified: true,
    title: {
      hi: 'असली डिज़ाइन टूल में पोस्टर',
      en: 'A poster in a real design tool',
    },
    task: { hi: 'Excalidraw में पोस्टर बनाना', en: 'Making a poster in Excalidraw' },
    site: { name: 'Excalidraw', url: 'https://excalidraw.com/', origin: 'https://excalidraw.com' },
    intro: {
      hi: 'चलिए, एक असली डिज़ाइन वेबसाइट पर पोस्टर बनाते हैं। इसका नाम Excalidraw है, और इसमें खाता बनाने की ज़रूरत नहीं। मैं हर औज़ार पर घेरा बनाऊँगा, आप दबाइएगा।',
      en: "Let's make a poster on a real design website called Excalidraw. No account needed. I'll ring each tool, and you click it.",
    },
    outcomes: {
      hi: ['असली डिज़ाइन वेबसाइट पर औज़ार पहचानना', 'चौखटा और लिखाई जोड़ना', 'बना हुआ काम साझा करना'],
      en: ['Recognising tools on a real design site', 'Adding a shape and text', 'Sharing what you made'],
    },
    match: [
      'पोस्टर', 'poster', 'डिज़ाइन', 'design', 'बनाना', 'banana',
      'सिलाई', 'दुकान', 'tailoring', 'shop',
    ],
    strongMatch: ['excalidraw', 'एक्सकैलिड्रॉ'],
    objectives: [
      {
        id: 'rectangle',
        label: { hi: 'चौखटा', en: 'Shape' },
        testid: 'toolbar-rectangle',
        vocabulary: ['rectangle', 'चौकोर', 'box', 'square'],
        role: 'button',
        shape: 'ring',
        say: {
          hi: 'सबसे पहले {name} औज़ार दबाइए — इससे पोस्टर का चौखटा बनेगा।',
          en: 'First click the {name} tool — this draws the frame of your poster.',
        },
        simple: {
          hi: 'ऊपर औज़ारों की पट्टी है। उसमें चौकोर डिब्बे वाला निशान ढूँढ़िए और दबा दीजिए। बस एक बार दबाना है।',
          en: 'There is a toolbar at the top. Find the square-box icon in it and click it once. That is all.',
        },
        why: {
          hi: 'शाबाश! हर पोस्टर चौखटे से शुरू होता है। औज़ार चुनने के बाद माउस से कैनवास पर खींचिए — चौखटा बन जाएगा।',
          en: 'Well done! Every poster starts with a shape. After picking the tool, drag on the canvas to draw it.',
        },
        hints: {
          hi: [
            'ऊपर की पट्टी में देखिए, बीच में कई छोटे निशान हैं।',
            'चौकोर डिब्बे जैसा निशान — वही rectangle है।',
            'पट्टी में बाएँ से चौथा निशान, चौकोर डिब्बे वाला। उस पर घेरा बना है।',
          ],
          en: [
            'Look at the toolbar across the top — there are several small icons.',
            'The one shaped like a square box is the rectangle.',
            'It is the fourth icon from the left. It has a ring around it.',
          ],
        },
      },
      {
        id: 'text',
        label: { hi: 'लिखाई', en: 'Text' },
        testid: 'toolbar-text',
        vocabulary: ['text', 'लिखाई', 'type', 'अक्षर'],
        role: 'button',
        shape: 'ring',
        say: {
          hi: 'अब {name} औज़ार दबाइए, फिर चौखटे के अंदर दुकान का नाम लिखिए।',
          en: 'Now click the {name} tool, then type your shop name inside the shape.',
        },
        simple: {
          hi: 'पट्टी में “A” जैसा निशान है — वो लिखने का औज़ार है। उसे दबाकर चौखटे पर कहीं क्लिक कीजिए, फिर नाम टाइप कर दीजिए।',
          en: 'The icon that looks like an "A" is the text tool. Click it, then click inside the shape and type.',
        },
        why: {
          hi: 'बहुत बढ़िया! लिखाई का औज़ार हर डिज़ाइन ऐप में ऐसा ही होता है — “A” का निशान। अब आप किसी भी ऐप में इसे पहचान लेंगे।',
          en: 'Excellent! The text tool is an "A" in almost every design app, so you will recognise it anywhere now.',
        },
        hints: {
          hi: [
            'पट्टी में “A” अक्षर जैसा निशान ढूँढ़िए।',
            'वो eraser से पहले आता है।',
            'घेरा बने निशान पर दबाइए — वही लिखने का औज़ार है।',
          ],
          en: [
            'Look for the icon shaped like the letter "A".',
            'It comes just before the eraser.',
            'Click the ringed icon — that is the text tool.',
          ],
        },
      },
      {
        id: 'library',
        label: { hi: 'तैयार चित्र', en: 'Library' },
        vocabulary: ['library', 'लाइब्रेरी', 'shapes'],
        role: 'button',
        shape: 'ring',
        say: {
          hi: 'अब {name} दबाइए — यहाँ पहले से बने चित्र मिलते हैं, जो पोस्टर में लगा सकते हैं।',
          en: 'Now click {name} — it has ready-made drawings you can drop into your poster.',
        },
        simple: {
          hi: 'दाईं तरफ़ “Library” लिखा बटन है। उसे दबाने पर तैयार चित्रों की सूची खुलेगी।',
          en: 'There is a button labelled "Library" on the right. Clicking it opens a list of ready-made drawings.',
        },
        why: {
          hi: 'तैयार चित्र इस्तेमाल करना कोई धोखा नहीं है — पेशेवर डिज़ाइनर भी यही करते हैं। समय बचता है।',
          en: 'Using ready-made art is not cheating — professional designers do it too. It saves time.',
        },
        hints: {
          hi: ['ऊपर दाईं तरफ़ देखिए।', '“Library” लिखा बटन है।', 'घेरे वाले बटन पर दबाइए।'],
          en: ['Look at the top right.', 'There is a button labelled "Library".', 'Click the ringed button.'],
        },
      },
      {
        id: 'share',
        label: { hi: 'साझा करें', en: 'Share' },
        vocabulary: ['share', 'साझा', 'export', 'save'],
        role: 'button',
        shape: 'ring',
        say: {
          hi: 'आख़िरी क़दम — {name} दबाइए, और अपना पोस्टर सहेज या भेज दीजिए।',
          en: 'Last step — click {name} and save or send your poster.',
        },
        simple: {
          hi: 'ऊपर दाईं तरफ़ “Share” लिखा बटन है। उसे दबाइए। वहाँ से पोस्टर को तस्वीर बनाकर सहेज सकते हैं।',
          en: 'The "Share" button is at the top right. Click it — from there you can save the poster as a picture.',
        },
        why: {
          hi: 'हो गया! हर डिज़ाइन ऐप में सहेजने या भेजने का बटन ऊपर दाईं तरफ़ ही होता है। ये आदत काम आएगी।',
          en: 'Done! In almost every design app, save and share sit at the top right. That habit will serve you well.',
        },
        hints: {
          hi: ['ऊपर दाईं तरफ़ देखिए।', '“Share” लिखा बटन।', 'घेरे वाला बटन दबाइए।'],
          en: ['Look at the top right.', 'The button labelled "Share".', 'Click the ringed button.'],
        },
      },
    ],
  },

  /* -------------------------------------------- Hindi Wikipedia (verified) */
  {
    id: 'wikipedia-search',
    verified: true,
    title: { hi: 'इंटरनेट पर हिंदी में खोजना', en: 'Searching the internet' },
    task: { hi: 'विकिपीडिया पर खोजना', en: 'Searching on Wikipedia' },
    site: {
      name: 'हिंदी विकिपीडिया',
      url: 'https://hi.wikipedia.org/',
      origin: 'https://hi.wikipedia.org',
    },
    intro: {
      hi: 'चलिए इंटरनेट पर हिंदी में कुछ खोजना सीखें। हम हिंदी विकिपीडिया खोलेंगे — पूरी वेबसाइट हिंदी में है, इसलिए अंग्रेज़ी की ज़रूरत नहीं।',
      en: "Let's learn to search the internet. We'll open Hindi Wikipedia — the whole site is in Hindi, so no English is needed.",
    },
    outcomes: {
      hi: ['खोज का डिब्बा पहचानना', 'टाइप करके खोजना', 'नतीजों में से सही कड़ी चुनना'],
      en: ['Recognising a search box', 'Typing a search', 'Choosing the right result'],
    },
    match: [
      'खोज', 'खोजना', 'search', 'इंटरनेट', 'internet',
      'ब्राउज़', 'browse', 'जानकारी', 'google',
    ],
    strongMatch: ['विकिपीडिया', 'wikipedia'],
    objectives: [
      {
        id: 'searchbox',
        label: { hi: 'खोज का डिब्बा', en: 'Search box' },
        vocabulary: ['खोजें', 'विकिपीडिया में खोजें', 'search'],
        role: 'searchbox',
        shape: 'type-here',
        typeLength: 3,
        say: {
          hi: 'ऊपर {name} वाला डिब्बा है। उसमें जो सीखना है वो लिखिए — जैसे “सिलाई”।',
          en: 'There is a {name} box at the top. Type what you want to look up — for example "सिलाई".',
        },
        simple: {
          hi: 'पन्ने के ऊपर एक लंबा खाली डिब्बा है, जिसमें खोजने के लिए लिखते हैं। उसमें क्लिक कीजिए और कोई शब्द टाइप कर दीजिए।',
          en: 'There is a long empty box at the top of the page for searching. Click it and type any word.',
        },
        why: {
          hi: 'बहुत बढ़िया! हर वेबसाइट पर खोज का डिब्बा ऊपर ही होता है, और उसमें आवर्धक लेंस का निशान बना होता है।',
          en: 'Great! On almost every website the search box is at the top, marked with a magnifying glass.',
        },
        hints: {
          hi: [
            'पन्ने के सबसे ऊपर देखिए।',
            'एक लंबा खाली डिब्बा है, उसमें लेंस जैसा निशान है।',
            'घेरे वाले डिब्बे में क्लिक करके कुछ भी लिखिए।',
          ],
          en: [
            'Look at the very top of the page.',
            'There is a long empty box with a magnifying-glass icon.',
            'Click the ringed box and type anything.',
          ],
        },
      },
      {
        id: 'submit',
        label: { hi: 'खोजें', en: 'Search' },
        vocabulary: ['खोजें', 'search'],
        role: 'button',
        shape: 'ring',
        say: {
          hi: 'अब {name} बटन दबाइए, या कीबोर्ड पर Enter दबा दीजिए।',
          en: 'Now click the {name} button, or just press Enter.',
        },
        simple: {
          hi: 'डिब्बे के बगल में “खोजें” लिखा बटन है। उसे दबा दीजिए।',
          en: 'Next to the box there is a button labelled "खोजें" (Search). Click it.',
        },
        why: {
          hi: 'अब आपके सामने नतीजे आ गए। खोजने का यही तरीक़ा हर जगह चलता है — Google पर भी।',
          en: 'Now you have results. This is how searching works everywhere, including Google.',
        },
        hints: {
          hi: ['डिब्बे के दाईं तरफ़ देखिए।', '“खोजें” लिखा बटन है।', 'या सीधे Enter दबा दीजिए।'],
          en: ['Look to the right of the box.', 'There is a button labelled "खोजें".', 'Or just press Enter.'],
        },
      },
    ],
  },

  /* ------------------------------------------------- Canva (adaptive) */
  {
    id: 'canva-poster',
    verified: false,
    title: { hi: 'Canva पर दुकान का पोस्टर', en: 'A shop poster on Canva' },
    task: { hi: 'Canva में पोस्टर बनाना', en: 'Making a poster in Canva' },
    site: { name: 'Canva', url: 'https://www.canva.com/', origin: 'https://www.canva.com' },
    intro: {
      hi: 'चलिए Canva खोलते हैं — पोस्टर बनाने की सबसे मशहूर वेबसाइट। इसमें पहले खाता बनाना पड़ता है। खाता आपका है, इसलिए लॉगिन आप खुद करेंगे — मैं आपका पासवर्ड कभी नहीं देखूँगा और न माँगूँगा।',
      en: "Let's open Canva, the best-known poster website. It needs an account. The account is yours, so you sign in yourself — I will never see or ask for your password.",
    },
    outcomes: {
      hi: ['Canva में नया डिज़ाइन शुरू करना', 'पोस्टर का साँचा चुनना', 'अपनी जानकारी भरना और डाउनलोड करना'],
      en: ['Starting a new design in Canva', 'Choosing a poster template', 'Filling in your details and downloading'],
    },
    match: ['पोस्टर', 'poster'],
    strongMatch: ['canva', 'कैनवा'],
    objectives: [
      {
        id: 'signin',
        label: { hi: 'लॉग-इन', en: 'Sign in' },
        vocabulary: ['log in', 'login', 'sign in', 'लॉग', 'साइन'],
        role: 'button',
        shape: 'ring',
        handsBack: true,
        urlContains: '/design',
        say: {
          hi: 'पहले आप अपने खाते में लॉग-इन कीजिए। मैं इंतज़ार करूँगा — पासवर्ड सिर्फ़ आप भरेंगे।',
          en: 'First sign in to your account. I will wait — only you type the password.',
        },
        simple: {
          hi: 'ऊपर दाईं तरफ़ “Log in” लिखा होगा। उसे दबाकर अपना खाता खोलिए। हो जाए तो मुझे बोल दीजिए — “हो गया”।',
          en: 'There is a "Log in" link at the top right. Open your account with it, then tell me "Done".',
        },
        why: {
          hi: 'खाता खुल गया। याद रखिए: पासवर्ड सिर्फ़ आप भरते हैं, कोई सहायक नहीं — मैं भी नहीं।',
          en: 'You are in. Remember: only you ever type a password — no assistant should, including me.',
        },
        hints: {
          hi: ['ऊपर दाईं तरफ़ “Log in” ढूँढ़िए।', 'खाता न हो तो “Sign up” से नया बना लीजिए।', 'हो जाए तो “हो गया” बोल दीजिए।'],
          en: ['Look for "Log in" at the top right.', 'No account? Use "Sign up".', 'Say "Done" when you are in.'],
        },
      },
      {
        id: 'create',
        label: { hi: 'नया डिज़ाइन', en: 'New design' },
        vocabulary: ['create', 'design', 'new', 'बनाएँ'],
        avoid: ['team', 'folder'],
        role: 'button',
        shape: 'ring',
        say: {
          hi: 'अब {name} दबाइए — यहीं से नया पोस्टर शुरू होता है।',
          en: 'Now click {name} — this is where a new poster starts.',
        },
        simple: {
          hi: 'एक बड़ा रंगीन बटन होगा जिस पर “Create a design” जैसा लिखा है। उसे दबा दीजिए।',
          en: 'There is a big coloured button saying something like "Create a design". Click it.',
        },
        why: {
          hi: 'हर डिज़ाइन वेबसाइट पर “नया बनाओ” वाला बटन सबसे बड़ा और सबसे रंगीन होता है। यही पहचान है।',
          en: 'On every design site, the "make something new" button is the biggest and most colourful one.',
        },
        hints: {
          hi: ['सबसे बड़ा रंगीन बटन ढूँढ़िए।', 'उस पर “Create” या “Design” लिखा होगा।', 'घेरे वाला बटन दबाइए।'],
          en: ['Find the biggest coloured button.', 'It says "Create" or "Design".', 'Click the ringed button.'],
        },
      },
      {
        id: 'poster-type',
        label: { hi: 'पोस्टर चुनें', en: 'Pick poster' },
        vocabulary: ['poster', 'पोस्टर'],
        shape: 'ring',
        say: { hi: 'अब सूची में से {name} चुनिए।', en: 'Now pick {name} from the list.' },
        simple: {
          hi: 'एक सूची खुली होगी। उसमें “Poster” लिखा विकल्प ढूँढ़कर दबाइए।',
          en: 'A list has opened. Find the option labelled "Poster" and click it.',
        },
        why: {
          hi: 'साइज़ पहले चुनने से बाद में पोस्टर कटता नहीं।',
          en: 'Choosing the size first means the poster will not get cropped later.',
        },
        hints: {
          hi: ['खुली सूची में देखिए।', '“Poster” शब्द ढूँढ़िए।', 'ऊपर खोज के डिब्बे में “poster” लिख सकते हैं।'],
          en: ['Look in the open list.', 'Find the word "Poster".', 'You can type "poster" in the search box.'],
        },
      },
      {
        id: 'download',
        label: { hi: 'डाउनलोड', en: 'Download' },
        vocabulary: ['download', 'share', 'export', 'डाउनलोड'],
        role: 'button',
        shape: 'ring',
        say: {
          hi: 'पोस्टर तैयार हो जाए तो {name} दबाकर उसे अपने कंप्यूटर में सहेज लीजिए।',
          en: 'When the poster is ready, click {name} to save it to your computer.',
        },
        simple: {
          hi: 'ऊपर दाईं तरफ़ “Share” या “Download” लिखा बटन है। उसे दबाइए।',
          en: 'There is a "Share" or "Download" button at the top right. Click it.',
        },
        why: {
          hi: 'सहेजा हुआ पोस्टर तस्वीर बन जाता है, और तस्वीर आप WhatsApp पर किसी को भी भेज सकते हैं।',
          en: 'A saved poster becomes a picture, and a picture can be sent to anyone on WhatsApp.',
        },
        hints: {
          hi: ['ऊपर दाईं तरफ़ देखिए।', '“Share” या “Download”।', 'घेरे वाला बटन दबाइए।'],
          en: ['Look at the top right.', '"Share" or "Download".', 'Click the ringed button.'],
        },
      },
    ],
  },

  /* ----------------------------------------------- ChatGPT (adaptive) */
  {
    id: 'chatgpt-basics',
    verified: false,
    title: { hi: 'ChatGPT से बात करना', en: 'Talking to ChatGPT' },
    task: { hi: 'ChatGPT सीखना', en: 'Learning ChatGPT' },
    site: { name: 'ChatGPT', url: 'https://chatgpt.com/', origin: 'https://chatgpt.com' },
    intro: {
      hi: 'चलिए ChatGPT सीखें — वो AI जिससे आप कुछ भी पूछ सकते हैं, हिंदी में भी। इसमें भी खाता चाहिए, और लॉग-इन आप खुद करेंगे।',
      en: "Let's learn ChatGPT — an AI you can ask anything, including in Hindi. It needs an account, and you sign in yourself.",
    },
    outcomes: {
      hi: ['सवाल का डिब्बा पहचानना', 'हिंदी में सवाल पूछना', 'जवाब पढ़ना और आगे सवाल करना'],
      en: ['Recognising the message box', 'Asking a question in your own language', 'Reading the answer and following up'],
    },
    match: ['एआई', 'ai सीखना'],
    strongMatch: ['chatgpt', 'चैटजीपीटी', 'जीपीटी', 'gpt'],
    objectives: [
      {
        id: 'signin',
        label: { hi: 'लॉग-इन', en: 'Sign in' },
        vocabulary: ['log in', 'login', 'sign in', 'लॉग'],
        role: 'button',
        shape: 'ring',
        handsBack: true,
        say: {
          hi: 'पहले अपने खाते में लॉग-इन कीजिए। पासवर्ड सिर्फ़ आप भरेंगे — मैं नहीं देखूँगा।',
          en: 'First sign in to your account. Only you type the password — I will not see it.',
        },
        simple: {
          hi: '“Log in” लिखा बटन दबाकर अपना खाता खोलिए। हो जाए तो “हो गया” बोल दीजिए।',
          en: 'Click the "Log in" button and open your account. Say "Done" when you are in.',
        },
        why: {
          hi: 'खाता खुल गया। अब आप ChatGPT से बात कर सकते हैं।',
          en: 'You are in. Now you can talk to ChatGPT.',
        },
        hints: {
          hi: ['“Log in” ढूँढ़िए।', 'खाता न हो तो “Sign up”।', 'हो जाए तो “हो गया” बोलिए।'],
          en: ['Look for "Log in".', 'No account? Use "Sign up".', 'Say "Done" when ready.'],
        },
      },
      {
        id: 'prompt',
        label: { hi: 'सवाल लिखें', en: 'Message box' },
        vocabulary: ['message', 'ask', 'anything', 'send a message', 'पूछ'],
        role: 'textbox',
        shape: 'type-here',
        typeLength: 5,
        say: {
          hi: 'नीचे {name} वाला डिब्बा है। उसमें अपना सवाल हिंदी में लिखिए।',
          en: 'The {name} box is at the bottom. Type your question in it — your own language is fine.',
        },
        simple: {
          hi: 'पन्ने के सबसे नीचे एक लंबा डिब्बा है। उसमें क्लिक कीजिए और हिंदी में कुछ भी पूछ लीजिए।',
          en: 'There is a long box at the very bottom. Click it and ask anything.',
        },
        why: {
          hi: 'सबसे ज़रूरी बात: ChatGPT हिंदी समझता है। अंग्रेज़ी में लिखना ज़रूरी नहीं।',
          en: 'The key point: ChatGPT understands Hindi. You do not have to write in English.',
        },
        hints: {
          hi: ['पन्ने के सबसे नीचे देखिए।', 'एक लंबा खाली डिब्बा है।', 'घेरे वाले डिब्बे में क्लिक करके लिखिए।'],
          en: ['Look at the very bottom.', 'There is a long empty box.', 'Click the ringed box and type.'],
        },
      },
      {
        id: 'send',
        label: { hi: 'भेजें', en: 'Send' },
        vocabulary: ['send', 'submit', 'भेज'],
        role: 'button',
        shape: 'ring',
        say: { hi: 'अब {name} दबाइए, या Enter दबा दीजिए।', en: 'Now click {name}, or press Enter.' },
        simple: {
          hi: 'डिब्बे के दाईं तरफ़ तीर जैसा बटन है। उसे दबाइए, या कीबोर्ड पर Enter।',
          en: 'There is an arrow button to the right of the box. Click it, or press Enter.',
        },
        why: {
          hi: 'जवाब आने में कुछ पल लगते हैं। जवाब पढ़कर आप आगे सवाल भी पूछ सकते हैं।',
          en: 'The answer takes a moment. After reading it you can ask a follow-up — it is a conversation.',
        },
        hints: {
          hi: ['डिब्बे के दाईं तरफ़।', 'तीर या भेजने जैसा निशान।', 'या सीधे Enter दबाइए।'],
          en: ['To the right of the box.', 'An arrow or send icon.', 'Or just press Enter.'],
        },
      },
    ],
  },
];

export function goalById(id: string): Goal | undefined {
  return LIVE_GOALS.find((goal) => goal.id === id);
}
