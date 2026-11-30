import type { Goal } from '../live/planner';

/**
 * Lessons taught on a real application running inside AI Mitr.
 *
 * Every target below was resolved against the real `@excalidraw/excalidraw`
 * build in a real browser before it was written down — the test ids are
 * Excalidraw's own, and the two `sceneType` steps were confirmed by reading
 * what Excalidraw reported after a human-shaped drag and a typed word. Nothing
 * here is a guess, and nothing here is a mock-up of Excalidraw: it is
 * Excalidraw.
 *
 * These live apart from `LIVE_GOALS` because the two answer different
 * questions. `LIVE_GOALS` describes sites the Chrome extension visits, where
 * the learner's own browser and account are involved. This describes the app
 * hosted in our own page, which is the whole demo a judge can run with nothing
 * installed.
 *
 * The spoken lines name the control in English — "Rectangle", "Export
 * image…" — inside a Hindi sentence, because that is the interface the learner
 * will actually meet for the rest of their life. Teaching the Hindi word for a
 * button they will never see labelled in Hindi would be a kindness that leaves
 * them stuck.
 */
export const STUDIO_GOALS: readonly Goal[] = [
  {
    id: 'excalidraw-studio',
    // Every target here was resolved against the running app before it was
    // written down, and the two drawing steps were confirmed from Excalidraw's
    // own scene. Nothing in this lesson is a guessed selector.
    verified: true,
    title: {
      hi: 'असली Excalidraw चलाना',
      en: 'Using the real Excalidraw',
    },
    task: { hi: 'Excalidraw में दुकान का पोस्टर', en: 'A shop poster in Excalidraw' },
    site: { name: 'Excalidraw', url: '/studio', origin: 'self' },
    intro: {
      hi: 'ये असली Excalidraw है — वही जो दुनिया भर के लोग इस्तेमाल करते हैं, यहीं इस पन्ने के अंदर खुला है। कोई खाता नहीं, कोई पैसा नहीं। मैं हर औज़ार पर घेरा बनाऊँगा; दबाना आप दबाइएगा। चलिए दुकान का पोस्टर बनाते हैं।',
      en: "This is the real Excalidraw — the same tool people use everywhere — running right inside this page. No account, no payment. I'll ring each tool; you do the clicking. Let's make a shop poster.",
    },
    outcomes: {
      hi: [
        'असली डिज़ाइन औज़ार पहचानना',
        'चौखटा खींचना और उसमें नाम लिखना',
        'अपना बनाया पोस्टर तस्वीर बनाकर सहेजना',
      ],
      en: [
        'Recognising tools in a real design app',
        'Drawing a shape and writing on it',
        'Saving your work as a picture',
      ],
    },
    match: ['पोस्टर', 'poster', 'डिज़ाइन', 'design', 'ड्रॉइंग', 'drawing', 'चित्र'],
    strongMatch: ['excalidraw', 'एक्सकैलिड्रॉ', 'एक्सेलिड्रॉ', 'एक्सेल ड्रॉ', 'excalidro'],
    objectives: [
      {
        id: 'rectangle',
        label: { hi: 'चौखटा औज़ार', en: 'Rectangle tool' },
        testid: 'toolbar-rectangle',
        vocabulary: ['rectangle', 'आयात', 'चौकोर', 'box', 'square'],
        role: 'radio',
        shape: 'ring',
        say: {
          hi: 'ऊपर औज़ारों की पट्टी में {name} पर घेरा बना दिया है। उसे एक बार दबाइए।',
          en: "I've ringed {name} in the toolbar at the top. Click it once.",
        },
        simple: {
          hi: 'पन्ने के सबसे ऊपर छोटे-छोटे निशानों की पट्टी है। उसमें एक चौकोर डिब्बे जैसा निशान है — बस उस पर एक बार क्लिक कर दीजिए। कुछ ग़लत नहीं होगा।',
          en: 'There is a strip of small icons at the very top. One looks like a square box — just click it once. Nothing can go wrong.',
        },
        why: {
          hi: 'शाबाश! औज़ार चुन लिया। हर डिज़ाइन ऐप में यही तरीक़ा है — पहले औज़ार चुनिए, फिर कैनवास पर इस्तेमाल कीजिए।',
          en: 'Well done — the tool is selected. Every design app works this way: pick the tool first, then use it on the canvas.',
        },
        hints: {
          hi: [
            'पन्ने के सबसे ऊपर देखिए, छोटे निशानों की एक पट्टी है।',
            'चौकोर डिब्बे जैसा निशान ढूँढ़िए — वही rectangle है।',
            'घेरे वाले निशान पर ही दबाइए। बाक़ी स्क्रीन अभी धुँधली है, इसलिए ग़लत जगह दब ही नहीं सकती।',
          ],
          en: [
            'Look at the very top — there is a strip of small icons.',
            'Find the one shaped like a square box; that is the rectangle.',
            'Click the ringed icon. The rest of the screen is dimmed, so you cannot click the wrong thing.',
          ],
        },
      },
      {
        id: 'draw-rectangle',
        label: { hi: 'चौखटा खींचिए', en: 'Draw the shape' },
        vocabulary: ['canvas', 'कैनवास'],
        sceneType: 'rectangle',
        shape: 'frame',
        say: {
          hi: 'अब बीच की ख़ाली जगह पर माउस दबाकर रखिए, और दबाए रखते हुए तिरछा खींचिए — एक डिब्बा बन जाएगा। यही आपके पोस्टर का चौखटा है।',
          en: 'Now press the mouse down on the empty area in the middle and drag diagonally while holding it. A box will appear — that is your poster frame.',
        },
        simple: {
          hi: 'बीच की सफ़ेद जगह पर उँगली या माउस दबाइए, दबाए रखिए, और नीचे-दाईं तरफ़ खींचिए। जब छोड़ेंगे, डिब्बा बन जाएगा। छोटा-बड़ा कोई भी ठीक है।',
          en: 'Press down on the empty area, keep holding, and drag down-right. When you let go, a box appears. Any size is fine.',
        },
        why: {
          hi: 'वाह! आपने असली डिज़ाइन टूल में अपना पहला आकार बनाया। "दबाकर खींचना" — ये एक तरीक़ा सीख लिया, तो हर ऐप में चलेगा।',
          en: 'Beautiful — your first shape in a real design tool. "Press and drag" is one skill that works in every app you will ever use.',
        },
        hints: {
          hi: [
            'औज़ार चुन लिया है; अब कैनवास पर खींचना है।',
            'एक जगह दबाइए और छोड़े बिना दूसरी जगह तक ले जाइए।',
            'सिर्फ़ क्लिक करने से कुछ नहीं बनेगा — दबाकर खींचना ज़रूरी है।',
          ],
          en: [
            'The tool is chosen; now you draw on the canvas.',
            'Press at one point and move to another without letting go.',
            'A single click will not draw anything — you must press and drag.',
          ],
        },
      },
      {
        id: 'text',
        label: { hi: 'लिखाई औज़ार', en: 'Text tool' },
        testid: 'toolbar-text',
        vocabulary: ['text', 'पाठ', 'लिखाई', 'अक्षर'],
        role: 'radio',
        shape: 'ring',
        say: {
          hi: 'अब पट्टी में {name} पर घेरा है — “A” जैसा निशान। उसे दबाइए।',
          en: "Now {name} is ringed in the toolbar — the icon shaped like an “A”. Click it.",
        },
        simple: {
          hi: 'ऊपर की पट्टी में अंग्रेज़ी के “A” अक्षर जैसा निशान है। वही लिखने का औज़ार है। एक बार दबा दीजिए।',
          en: 'In the top strip there is an icon shaped like the letter "A". That is the text tool. Click it once.',
        },
        why: {
          hi: 'बहुत बढ़िया! “A” का निशान क़रीब हर ऐप में लिखने का औज़ार होता है — WhatsApp की तस्वीर में भी, Canva में भी। अब आप इसे कहीं भी पहचान लेंगे।',
          en: 'Excellent. The "A" icon is the text tool in nearly every app — photo editors, Canva, anywhere. You will recognise it now.',
        },
        hints: {
          hi: ['ऊपर की पट्टी में देखिए।', '“A” अक्षर जैसा निशान ढूँढ़िए।', 'घेरे वाले निशान पर दबाइए।'],
          en: ['Look at the top strip.', 'Find the icon like the letter "A".', 'Click the ringed icon.'],
        },
      },
      {
        id: 'write-name',
        label: { hi: 'दुकान का नाम', en: 'Your shop name' },
        vocabulary: ['canvas', 'कैनवास'],
        sceneType: 'text',
        shape: 'frame',
        say: {
          hi: 'अब अपने चौखटे के अंदर एक बार क्लिक कीजिए, और अपनी दुकान का नाम टाइप कर दीजिए — हिंदी में भी लिख सकते हैं।',
          en: 'Now click once inside your box and type your shop name — your own language works fine.',
        },
        simple: {
          hi: 'जो डिब्बा आपने बनाया, उसके अंदर क्लिक कीजिए। एक टिमटिमाती लाइन दिखेगी — बस वहाँ नाम टाइप कर दीजिए। हो जाए तो कहीं और क्लिक कर दीजिए।',
          en: 'Click inside the box you drew. A blinking line appears — type the name there. When done, click somewhere else.',
        },
        why: {
          hi: 'हो गया! अब ये सिर्फ़ डिब्बा नहीं, आपकी दुकान का पोस्टर है। ध्यान दीजिए — ये हिंदी भी वैसे ही लेता है जैसे अंग्रेज़ी।',
          en: 'Done — that is no longer a box, it is your shop poster. And notice: it takes Hindi exactly as easily as English.',
        },
        hints: {
          hi: [
            'चौखटे के अंदर क्लिक कीजिए।',
            'टिमटिमाती लाइन दिखे तो टाइप करना शुरू कर दीजिए।',
            'कुछ भी लिखिए — बाद में बदल सकते हैं।',
          ],
          en: [
            'Click inside the shape.',
            'When the blinking line appears, start typing.',
            'Write anything — you can change it later.',
          ],
        },
      },
      {
        id: 'menu',
        label: { hi: 'मेन्यू', en: 'Menu' },
        testid: 'main-menu-trigger',
        // Excalidraw's menu button carries no accessible label, only this test
        // id, so the spoken line describes where it is instead of naming it.
        vocabulary: ['menu', 'मेन्यू'],
        shape: 'ring',
        say: {
          hi: 'अब पोस्टर सहेजते हैं। ऊपर बाईं तरफ़ तीन लाइनों वाला बटन है — उस पर घेरा बना दिया है। दबाइए।',
          en: "Now let's save it. The button with three lines is at the top left — I've ringed it. Click it.",
        },
        simple: {
          hi: 'सबसे ऊपर, बाएँ कोने में एक छोटा बटन है जिस पर तीन आड़ी लाइनें बनी हैं। उसे दबाने पर एक सूची खुलेगी।',
          en: 'At the very top left there is a small button with three horizontal lines. Clicking it opens a list.',
        },
        why: {
          hi: 'ये तीन लाइनों वाला निशान हर जगह “मेन्यू” का मतलब रखता है — फ़ोन के ऐप में भी, वेबसाइट पर भी। जहाँ कुछ न मिले, यहीं देखिए।',
          en: 'Three lines means "menu" everywhere — in phone apps and on websites. When you cannot find something, look there.',
        },
        hints: {
          hi: ['सबसे ऊपर बाएँ कोने में देखिए।', 'तीन आड़ी लाइनों वाला छोटा बटन।', 'घेरे वाले बटन पर दबाइए।'],
          en: ['Look at the top left corner.', 'A small button with three lines.', 'Click the ringed button.'],
        },
      },
      {
        id: 'export',
        label: { hi: 'तस्वीर बनाकर सहेजें', en: 'Export image' },
        testid: 'image-export-button',
        vocabulary: ['export image', 'export', 'image', 'तस्वीर'],
        shape: 'ring',
        say: {
          hi: 'सूची में {name} पर घेरा है। उसे दबाइए — आपका पोस्टर तस्वीर बन जाएगा, और तस्वीर WhatsApp पर किसी को भी भेजी जा सकती है।',
          en: '{name} is ringed in the list. Click it — your poster becomes a picture, and a picture can be sent to anyone on WhatsApp.',
        },
        simple: {
          hi: 'जो सूची खुली है, उसमें “Export image…” लिखा है। उसे दबाइए। फिर एक डिब्बा खुलेगा जहाँ से PNG सहेज सकते हैं।',
          en: 'In the open list there is "Export image…". Click it. A box opens where you can save a PNG.',
        },
        why: {
          hi: 'बस! आपने असली डिज़ाइन टूल में पोस्टर बनाया और सहेजा — वो भी पहली बार में। अब ये आप अकेले भी कर सकते हैं, और किसी और को सिखा भी सकते हैं।',
          en: 'That is it — you made and saved a poster in a real design tool, first time. You can do this alone now, and teach someone else.',
        },
        hints: {
          hi: ['खुली सूची में देखिए।', '“Export image…” लिखा विकल्प।', 'घेरे वाले विकल्प पर दबाइए।'],
          en: ['Look in the open list.', 'The option "Export image…".', 'Click the ringed option.'],
        },
      },
    ],
  },
];
