# AI Mitr — सीखने में आपका मित्र

**A voice-first digital learning companion for India.** Speak in Hindi, Hinglish or simple English,
and AI Mitr *teaches you* to do a real digital task yourself — one verified step at a time.

*Mitr* means friend.

> **AI Mitr does not do the task for you. It teaches you to do it without help.**
> **Show me → Do it with me → Let me try → Teach me to do it alone.**

---

## Run it

```bash
git clone <this-repo-url>
cd ai-mitr
docker compose up --build
```

Then open **<http://localhost:3000>**

That is the whole setup. **No API keys. No `.env` file. No database. No account.
Nothing to install, and no browser extension.**

---

## ⚠️ Open `http://localhost:3000`, not a LAN IP

The browser's speech recognition API only works in a **secure context**. `http://localhost:3000`
counts as one; `http://192.168.x.x:3000` does **not**, and the microphone will be silently blocked.

If you open AI Mitr on a non-localhost address, the app detects it, shows a banner explaining why,
and switches to **Demo Mode** so you can still complete the entire lesson. But to experience the
voice demo as intended, use `localhost`.

---

## What to try

Open <http://localhost:3000> in **Chrome** or **Edge**, press the blue orb and say:

> **“मुझे Excalidraw चलाओ”** — *mujhe Excalidraw chalao* — “run Excalidraw for me”

(No microphone? Press **“असली Excalidraw खोलकर सिखाओ →”**. It is the same path,
and it is the one the automated test drives.)

**The real Excalidraw opens inside the page and AI Mitr teaches you to use it.**

Not a mock-up of Excalidraw, and not a lesson *about* Excalidraw — the actual
application, from its own npm package, running in the page. Then:

1. AI Mitr rings Excalidraw's **real** Rectangle tool and waits. The rest of the
   screen dims, so a wrong click is nearly impossible.
2. You click it. **You** — it never clicks, types or drags for you.
3. It asks you to drag out a shape on the canvas. Selecting the tool is not
   enough: this step is satisfied only when **Excalidraw itself** reports that a
   rectangle now exists. The app is the witness, not us.
4. Then the Text tool, and your shop's name typed in Hindi into the real app.
5. Then Excalidraw's own menu — a button with no accessible label at all, taught
   by the stable handle the app exposes — and **Export image…**, which does not
   exist on screen until the menu is open. Nothing about that step is
   hardcoded: the planner re-reads the screen and finds it.

Six steps, each one a real control or a real drawing, each verified by the real
application. `scripts/e2e-studio.mjs` drives exactly this in Chrome with no
microphone, and asserts the ring lands on the real 41-pixel toolbar button
rather than near it.

### Why this is the interesting part

A learner's problem is not that they lack a practice sandbox. It is that the
real tool is in English, dense, and unforgiving, and nobody is sitting beside
them. So AI Mitr sits beside them *in the real tool* — reading the actual
interface through its accessibility tree, marking one real control, and waiting
for their own hands.

The instructions name the control in English — "Rectangle", "Export image…" —
inside a Hindi sentence, on purpose. That is the interface they will meet for
the rest of their lives. Teaching them a Hindi word for a button that is never
labelled in Hindi would be a kindness that leaves them stuck.

### If you have no network: the practice lesson

The real Excalidraw is a real download. Press
**“पहले बिना इंटरनेट अभ्यास करूँगा”** for a built-in, fully offline lesson that
teaches the same ideas on a simulated poster editor, ending in a real PNG
download. Same tutor, same verification, no network. It is the fallback, not the
headline.

Interface text is Hindi by design: the learner this is built for is someone an
English interface already excludes. Each instruction is also on screen as a
subtitle, and the 🎙️ control in the header sets which language the *microphone*
listens for.

### Spoken commands

All of these work. Devanagari or Latin transliteration, Hindi, Hinglish or English.

| Say this | What happens |
|---|---|
| “मुझे पोस्टर बनाना सिखाओ” · *poster banana sikhao* | Starts the poster lesson |
| “समझ नहीं आया” · *samajh nahi aaya* | Explains the step in simpler words |
| “धीरे बोलो” · *dheere bolo* | Slows the speech down |
| “दोबारा बताओ” · *dobara batao* | Repeats the last instruction |
| “अब मुझे खुद करने दो” · *ab mujhe khud karne do* | Switches to independent practice |
| “वापस चलो” · *wapas chalo* | Goes back one step |
| “रुको” · *ruko* | Stops Mitr speaking immediately |
| “ये बटन क्या करता है?” · *ye button kya karta hai* | Explains the highlighted control |
| “गलती हो गई” · *galti ho gayi* | Reassures and re-explains, without restarting |
| “पोस्टर का font बदलना है” | Jumps to styling — a mixed Hindi-English request |

### How listening works

- **Hold the orb to speak, release to send** — the same interaction a desktop
  voice assistant uses. The orb shows live level bars so you can see it hearing
  you, and your words appear in the dock as you speak.
- **Or switch on "हमेशा सुनो" (always listen)** in the dock. Recognition is then
  kept alive for the whole session: it restarts itself after every utterance,
  after silence, and after the browser ends the stream on its own.
- **Interrupt Mitr any time.** Pressing the orb cancels its speech mid-sentence.
  In always-listen, say **“रुको”** and it stops at once. AI Mitr keeps listening
  *while* it talks and discards transcripts that are just its own voice coming
  back through the speakers, so it can never answer its own instruction — and
  short interrupt words are deliberately never discarded by that filter.
- Pausing to think is not an error. A silent moment never ends the session.

---

## Optional: Wispr Flow dictation

AI Mitr's default speech input is the browser's own recogniser, which needs no
key. If you want higher-accuracy dictation, it can use **Wispr Flow** instead,
as a hold-to-speak / release-to-send input. The feature is **off** unless
configured, and the no-key requirement above is unaffected.

**Access is approval-gated.** Wispr Flow's own quickstart states: *"Flow API is
only available by exclusive access"* and *"Your organization must be approved by
the Flow team."* Request access from `enterprise@wisprflow.ai`, then create a key
at <https://platform.wisprflow.ai> under **API Keys → Create new key** (it is
shown only once).

### ⚠️ Do not put your `fl-…` key in this app

Your organisation key is a long-lived **server** credential. Every `VITE_`
variable is compiled into the JavaScript bundle and is therefore public to every
visitor. AI Mitr **refuses** to send an `fl-…` key from the browser — see
`assertNotOrgKey` in [wisprFlow.ts](src/voice/wisprFlow.ts).

Use a short-lived client token instead:

**Option A — recommended.** Point AI Mitr at your own endpoint that mints a
token server-side:

```bash
# .env
VITE_WISPR_TOKEN_URL=https://your-server.example.com/wispr-token
VITE_WISPR_LANGUAGE=hi
```

Your endpoint calls Wispr Flow with your org key and returns its response
verbatim:

```
POST https://platform-api.wisprflow.ai/api/v1/dash/generate_access_token
Authorization: Bearer fl-your-org-key
Content-Type: application/json

{ "client_id": "ai-mitr-web", "duration_secs": 3600 }
→ { "access_token": "eyJ...", "expires_in": 3600 }
```

**Option B — demo only.** Mint a client token yourself and paste it in. It
expires, so this is fine for a recorded demo and wrong for anything public:

```bash
# .env
VITE_WISPR_TOKEN=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

Then restart (`docker compose up --build`) and a **Wispr Flow** toggle appears in
the top bar. With it on, the orb records audio, converts it to the 16 kHz mono
PCM WAV the API requires, and POSTs to `/api/v1/dash/client_api`.

**Two caveats, stated plainly.** Wispr Flow advertises "100+ languages" but its
public docs never list them and never mention Hindi — confirm `hi` works on your
account before relying on it. And its API returns no confidence score, so AI
Mitr's confidence gate falls back to its own intent score alone for that path.

## Browser support

| Browser | Microphone | Mitr's voice | Experience |
|---|---|---|---|
| **Chrome / Edge** (desktop) | ✅ | ✅ | Full voice experience — **recommended** |
| Safari | Partial | ✅ | Attempts voice; falls back automatically |
| Firefox | ❌ (no API) | ✅ | **Demo Mode** — full lesson, Mitr still speaks |

**Demo Mode is not a downgrade to a chatbot.** Mitr still speaks, subtitles still show, and the
editor, highlighting, verification, practice and completion flow are all unchanged. Only the input
method is substituted: you tap a phrase a real learner would say, and it is routed through the
**identical** intent engine as live speech.

---

## No API keys required

**Nothing in the demo requires a key, and no key is shipped.** There is no
`.env` file in this repository and the image is built without one.

Exactly two files read an optional credential, and both return "not configured"
and are never constructed when the variable is unset:
[`tutorConfig.ts`](src/live/tutorConfig.ts) (open-ended conversation) and
[`wisprFlow.ts`](src/voice/wisprFlow.ts) (higher-accuracy dictation). Verify it
yourself:

```bash
ls .env                                   # no such file
grep -rn "VITE_" src/ | grep -v "^src/__tests__"   # the two optional paths, nothing else
docker compose up --build                 # full demo, no .env present
```

The extension's own bundle is proof too: the Anthropic SDK is a separate chunk
that the keyless build never fetches.

| Need | How AI Mitr does it |
|---|---|
| Understand speech | Browser `SpeechRecognition` (`hi-IN`) |
| Understand intent | A deterministic weighted keyword engine — no model |
| Generate replies | An authored Hindi/Hinglish response bank |
| Speak | Browser `speechSynthesis` |
| Store progress | `localStorage` (one key, no personal data) |
| Highlight controls | `data-mitr-target` attributes + `getBoundingClientRect()` |

**We never pretend a model is connected.** The app says so in its own footer.

---

## What is real and what is simulated

Honesty matters more than a good demo, so:

- **Real, and the main path:** the application taught in the studio is the
  genuine `@excalidraw/excalidraw` — the same code that runs excalidraw.com,
  mounted in our page from its own npm package. The toolbar clicked is
  Excalidraw's, identified by Excalidraw's own `data-testid` attributes; the
  rings are measured from its live accessibility tree; and the drawing steps are
  confirmed by Excalidraw reporting what the learner made. We did not reproduce
  any part of its interface.
- **Real:** the microphone, real browser speech recognition, real Hindi speech
  synthesis, real state-based verification of every step, and a real PNG poster
  you can download from the practice lesson.
- **Simulated, and clearly secondary:** the built-in practice lesson has its own
  simplified poster workspace. It exists so the product still teaches with no
  network at all, and so the ideas can be rehearsed where nothing can break. It
  is offered as a fallback and labelled as one.
- **Why only Excalidraw is hosted this way:** a web page cannot read or draw on a
  *third-party* site — a cross-origin frame is opaque, which is the browser's
  security sandbox and not a gap here. Excalidraw can be hosted because it
  publishes itself as a package. Sites that do not (ChatGPT forbids framing
  outright) are reachable only through the optional extension.
- **Not an LLM:** understanding is rule-based. It handles the ten commands above reliably and asks
  you to confirm when it is unsure. It will not hold an open-ended conversation, and it does not
  claim to.

### One disclosure we will not bury

Chromium's `SpeechRecognition` **sends audio to a Google speech service**. It needs no API key —
that is the browser's own facility, not an integration we built — but it is **not on-device** and it
**requires network access**. *We* store nothing and transmit nothing ourselves. If that service is
unreachable, AI Mitr detects it and switches to Demo Mode.

---

## Privacy

- **No accounts, no sign-in, no database, no backend.**
- **No screen capture.** `getDisplayMedia` is never called. AI Mitr owns its own workspace, so it has
  no reason to look at your screen — and therefore asks for no screen permission at all.
- **Your voice is never stored.** Transcripts live in React state and are dropped as you move on.
- **The microphone is requested only when you press it**, after an on-screen explanation of why, and
  listening stops when you leave the tab or the lesson.
- **AI Mitr will never ask for a password or an OTP.** The poster editor uses sample data only, and
  the sample phone number is deliberately masked (`98XXXXXX10`).
- Progress is one `localStorage` key containing a step number and a speech rate. Clear it any time
  with **फिर से शुरू करें** (Restart).

---

## Accessibility

- **Every spoken line is also a subtitle.** No information is audio-only.
- **Keyboard-complete:** the entire lesson can be finished without a mouse. Focus rings are never
  removed.
- `aria-live` announces each new instruction; errors are announced assertively.
- 18px base type and 24px instructions — Devanagari conjuncts and matras are unreadable smaller.
- Body text ≥ 7:1 contrast; all interactive targets ≥ 44×44px.
- The highlight carries **three** redundant cues — a ring, a label pill and dimming — never colour
  alone.
- `prefers-reduced-motion` turns every pulse and wave into a static state.
- Unfinished learning paths are genuinely inert (`disabled` + `aria-disabled`) and say so.

---

## Local development

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 204 unit tests
npm run build      # type-check + production build
```

---

## Architecture

```
           ┌─ "Excalidraw chalao" ─► the REAL app, hosted in the page ─┐
Voice in ──┤                                                          │
(browser)  └─ anything else ─────► the offline practice lesson ───────┘
                                              │
                      planner ◄── live accessibility tree of whatever is open
                         │        (never a hardcoded selector)
                         ▼
                   session brain ──► tutor line ──► Voice out (browser)
                         ▲  │
                         │  └──► HighlightOverlay (ring / frame / dim)
                         │
                   verify ◄── the learner's own clicks, and the app's own scene
```

```
src/
├── engine/        pure TypeScript — no React, no browser APIs, fully unit-tested
│   ├── intentEngine.ts    weighted keyword matching + confidence gate
│   ├── intentTable.ts     Hindi + transliteration + English synonyms
│   ├── normalise.ts       Devanagari-aware text normalisation
│   ├── lessonReducer.ts   the lesson state machine and its three invariants
│   └── posterReducer.ts   the simulated workspace state
├── content/       every user-facing string, the 5 lesson steps, the challenge
├── hooks/         speech in/out, control measurement, progress, hints, chime
│   └── useVoiceInput.ts   one recognition object per utterance, generation-guarded
├── components/    the shell, the coach panel, the overlay, the editor
├── live/          reading and teaching a real interface — shared by both surfaces
│   ├── locator.ts         accessible role + name resolution (the a11y tree)
│   ├── dom.ts             inventory, target resolution, verification — one copy
│   ├── planner.ts         objectives → live page inventory, never selectors
│   ├── session.ts         the pure session brain, bilingual
│   ├── goals.ts           lessons for sites the extension visits
│   ├── content.ts         the injected guide: rings, pills, dimming. Never clicks
│   ├── background.ts      MV3 service worker: tabs, injection, relay
│   ├── panel.tsx          the side panel UI
│   └── tutorLlm.ts        optional conversation layer, lazily imported
├── studio/        the real Excalidraw, hosted in our page and taught
│   ├── excalidrawHost.tsx the genuine app, lazily imported, fonts served locally
│   ├── studioGoals.ts     the six-step lesson — every target verified live
│   ├── useStudioCoach.ts  wiring only: measure, watch, report. Never acts
│   └── LiveStudio.tsx     the stage, the ring and Mitr's dock
└── __tests__/     204 tests covering the engine, voice, planner and DOM layers
```

The entire decision layer is pure and has no React or browser dependency, which is what makes it
testable headlessly — and what makes the lesson logic easy to reason about.

### Three invariants, enforced structurally

1. **A step advances only when its own `verify(state)` predicate holds.** No timer, no fallback, and
   no code path anywhere that performs a lesson step for the learner.
2. **Recovery never changes the step index**, so a mistake can never restart the lesson.
3. **Any unmapped (phase, action) pair is a no-op**, so the machine cannot reach an undefined state.

All three are covered by tests in `src/__tests__/lessonReducer.test.ts`.

### Why all five steps are genuinely verified

Two of the five lesson steps are **typing** and **picking**. An assistant that watches a *third-party*
application from the outside cannot tell when typing or picking has finished — it has to pause and
ask the user to say "continue."

AI Mitr owns its workspace, so it checks:

| Step | Verified by |
|---|---|
| Create a design | `designCreated === true` |
| Choose WhatsApp size | `size === 'whatsapp-square'` |
| **Add name, services, phone** | **all three fields non-empty, phone long enough** |
| **Choose colour and font** | **both changed from the default** |
| Save the poster | `exported === true` |

We traded reach for certainty: AI Mitr cannot teach you inside Photoshop, but inside its own
workspace it never has to take your word for it. For a *teaching* product that matters — unverified
practice is how learners acquire false confidence.

---

## Testing

```bash
npm install
npx playwright install chromium   # once — the browser tests drive a real Chrome
npm run verify                    # everything: 339 assertions
```

`npm test` alone needs no browser. `npm run test:studio` and `npm run test:web`
need the app running (`docker compose up`). The extension suites build the
extension themselves, so this works on a fresh clone with nothing else prepared.

| Command | Count | What it proves |
|---|---|---|
| `npm run test:studio` | **32** | **the claim that matters**: the real Excalidraw is taught end to end in a real Chrome with no microphone. It asserts the page contains Excalidraw's own test ids; that the ring *encloses* the real 41px toolbar button (a tutor measuring the invisible 13px input would fail this); that holding a tool does **not** advance the step while drawing does; that the shop name is typed in Hindi into Excalidraw's own editor; that a button with no accessible label is still taught; that `Export image…` is found only after the menu opens; and that the whole application is downloaded only when a learner asks for it |
| `npm run test:web` | **29** | the offline practice lesson, driven through the whole lesson in a real Chrome with no microphone: it starts from a typed Hindi sentence, confirms before acting, paints the highlight ring, advances only on the learner's own clicks, downloads a real PNG poster, answers in Devanagari, and logs no runtime errors |
| `npm test` | **204** | Devanagari normalisation (precomposed *and* decomposed nukta), every spoken command in Hindi/Hinglish/English, the confidence gate refusing noise, tolerant matching against real mis-hearings, every lesson transition, all three invariants above, the practice predicate, the voice session model, and reading a real interface — label-bodied controls, nameless-but-identified controls, and the difference between selecting a tool and using it |
| `npm run test:live` | **20** | the real planner driven against **live excalidraw.com** |
| `npm run test:extension` | **9** | the built extension loads in a real Chrome with no uncaught errors |
| `npm run test:e2e` | **45** | every feature end to end in a real Chrome — the orb, language switching, text input, control buttons, a denied microphone, opening the real site, ringing the real button, step progression |

The last four drive a real Chromium through Playwright, which is why
`npx playwright install chromium` is needed once. `test:live` and `test:e2e`
also reach the live internet (excalidraw.com), so they need network access.

### Verifying the Docker submission from a clean clone

```bash
cd $(mktemp -d)
git clone <this-repo-url> && cd ai-mitr
docker compose up --build

# In another shell:
curl -s http://localhost:3000 | grep -qi mitr && echo "OK: AI Mitr served"
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/some/deep/link   # expect 200
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/assets/nope.js   # expect 404
docker inspect --format='{{.State.Health.Status}}' ai-mitr                      # expect healthy

# The extension is built into the image too:
curl -sO http://localhost:3000/ai-mitr-extension.zip
unzip -q ai-mitr-extension.zip && ls ai-mitr-extension/manifest.json            # expect the file
```

All of the above was run against a clean copy with no build artifacts, no
`.env`, and `--no-cache`, and the unzipped extension was then loaded into a real
Chrome, where typing *“मुझे पोस्टर बनाना सिखाओ”* opened excalidraw.com.

---

## Status

Round 2 hackathon prototype. Everything a judge needs runs at
`http://localhost:3000` with nothing installed.

| | Built | Verified by |
|---|---|---|
| **Studio** — the **real Excalidraw**, hosted in the page and taught in six steps | ✅ | **32 real-browser assertions against the real app**, plus 204 unit tests |
| **Practice lesson** — offline poster workspace, five steps, real PNG download | ✅ | **29 real-browser assertions on the page itself** |
| **Extension** (optional) — excalidraw.com, Hindi Wikipedia | ✅ | driven against the live sites, 20 + 45 assertions |
| **Extension** (optional) — Canva, ChatGPT | ⚠️ adaptive | matched by vocabulary, not verifiable by automation (Cloudflare) |

The six other learning paths in the web interface are marked **आने वाला**
("coming") and are deliberately inert rather than faked. Lessons are
declarative data (`src/studio/studioGoals.ts`, `src/content/posterLesson.ts`,
`src/live/goals.ts`), so adding one is content work, not re-architecture.

### Known limits, stated rather than hidden

- **Real microphone audio has not been verified by automated tests.** No test
  can speak into a microphone. Every layer *around* it is tested with synthetic
  recognition events — stale sessions, wedged engines, every error code — but
  the final acoustic link is yours to confirm.
- **Without a key, Mitr is not an open-ended conversationalist.** The rule
  engine covers the lesson vocabulary reliably; ask it something outside that
  and it tells you what it heard and what it can do, rather than guessing. Set
  `VITE_TUTOR_PROXY_URL` to lift that ceiling.
- Chromium's speech recognition **needs network access** (see above).
- **Only Excalidraw is hosted in-page so far.** It is hosted because it
  publishes itself as a package; most sites do not, and a cross-origin frame
  cannot be read or drawn on. Adding a second hosted app means finding a second
  app that ships that way — not changing the tutor, which is shared.
- **The studio is a real download.** Excalidraw is split into its own chunks and
  fetched only when a learner asks for it, so the front page stays light, but on
  a slow connection the studio takes a moment to appear. The offline practice
  lesson is there for exactly that case.

Full product and engineering reasoning, including the competitive and technical research behind these
decisions, is in [`AI_MITR_BUILD_PLAN.md`](AI_MITR_BUILD_PLAN.md).

## Licence

MIT — see [LICENSE](LICENSE).

---

# Optional: real-website guidance (Chrome extension)

> **Not required to evaluate AI Mitr.** The demo at <http://localhost:3000> is
> complete on its own. Read on only if you want to see the teaching happen on a
> real third-party website.

The Docker web app above teaches inside a **simulated** editor. The extension
teaches on **real websites** — it opens the site, reads what is actually on
screen, rings the real button, and waits for your real click.

It is a build artifact, not a committed one: `docker compose up` packages it for
download, and `npm run build:extension` writes it to `extension-dist/`. The test
suites build it themselves, so `npm run verify` works on a fresh clone.

## What this adds over the studio

The studio at `localhost:3000` already teaches a **real application** — the real
Excalidraw, hosted in the page from its own npm package, with the tutor reading
its live accessibility tree. For an app that publishes itself that way, no
extension is needed, and you should evaluate AI Mitr there.

This extension covers the apps that do *not*. A web page cannot read or draw on
a **third-party site**: a cross-origin frame is opaque, and ChatGPT forbids
framing outright (`frame-ancestors 'self'`). That is the browser security
sandbox, not a missing feature — a desktop assistant does it with OS-level
Screen Recording and Accessibility permissions, and a page gets none of that.

An extension *can*, and legitimately: a content script reads the real DOM, so
AI Mitr sees the page's accessibility tree directly. No screenshots, no OCR, no
vision model, and the target is exact rather than guessed. It shares the same
planner, session brain and DOM reader as the studio — `src/live/` is one
implementation used by both, so a lesson verified on one surface behaves the
same on the other.

## Install

**If you ran `docker compose up`** — no toolchain needed. Download
<http://localhost:3000/ai-mitr-extension.zip> (the web app shows a button for
it), unzip it, and skip to the last paragraph.

**Building it yourself:**

```bash
npm install
npm run build:extension      # → extension-dist/
```

Either way: `chrome://extensions` → **Developer mode** → **Load unpacked** →
select the folder (`extension-dist`, or the unzipped one). Click the AI Mitr
icon to open the side panel.

Press and hold the orb and say, in Hindi:

> **“मुझे पोस्टर बनाना सिखाओ”** · **“इंटरनेट पर खोजना सिखाओ”** · **“ChatGPT सिखाओ”**

## What it does on the page

| | |
|---|---|
| **Screen awareness** | Reads every interactive element's accessible **role + name** live — the web's accessibility tree |
| **Finds the control** | Rings the real button, tracks it through scroll, resize and re-render |
| **Verifies your click** | A step completes only when you click the real target; off-target clicks are redirected, never counted |
| **Explains the screen** | “मैं कहाँ हूँ?” describes the actual page in Hindi |
| **Never acts for you** | No synthetic clicks, no typing, no form writes — asserted by test |

## It adapts instead of hardcoding selectors

Lessons do not name buttons. They name **objectives** — weighted vocabulary plus
a preferred role — which the planner matches against the live page. Rename
“Create a design” to “New design” and it still matches; a hardcoded selector
would silently point at nothing. (Verified by test.)

## Which lessons are verified

| Lesson | Site | Status |
|---|---|---|
| Poster in a real design tool | excalidraw.com | ✅ **Verified end-to-end** — no login needed |
| Searching the internet in Hindi | hi.wikipedia.org | ✅ **Verified** — the site's own labels are already Hindi |
| Poster on Canva | canva.com | ⚠️ Adaptive — see below |
| Learning ChatGPT | chatgpt.com | ⚠️ Adaptive — see below |

**Canva and ChatGPT sit behind Cloudflare bot protection**, so their logged-in
interfaces cannot be checked by automation, and we did not attempt to bypass it.
In *your* real browser with *your* session there is no bot wall, so these work —
but their objectives are matched by vocabulary against whatever the page shows,
never by a selector we guessed. Both lessons hand sign-in back to you: AI Mitr
never sees or asks for a password.

## Verifying the extension

```bash
npm run verify          # everything below, in order
```

| Command | What it proves |
|---|---|
| `npm test` | 204 unit tests — tokenizer, intent routing, goal reachability, bilingual completeness, lesson invariants, voice session isolation |
| `npm run test:live` | 20 assertions driving the real planner against **live excalidraw.com** |
| `npm run test:extension` | the built extension loads in a real Chrome with no uncaught errors |
| `npm run test:e2e` | **45 assertions** exercising every feature end to end in a real Chrome: the orb, language switching, text input, control buttons, opening the real site, ringing the real button, and step progression |

The end-to-end run opens excalidraw.com for real, waits for the ring to land on
the actual Rectangle tool, clicks it, and asserts the lesson advanced by exactly
one step — then does the same for the Text tool.

## Microphone and voice

The panel works **without** the microphone. There is always a text box, and the
control buttons cover the common requests, so a learner is never blocked by a
mic problem. Voice is an enhancement, not a dependency.

**The orb takes either gesture:**

- **press and hold** → speak, release to send (one utterance)
- **tap once** → hands-free; keeps listening until you tap again or press Stop

**Every recognition failure is explained, with a fix.** Denied permission, no
device, an unreachable speech service and silence each produce a specific
message in your language plus a *Try again* or *Grant microphone* button.
Swallowing those errors is what previously made the extension feel dead when it
was actually working.

**One recognition session per utterance.** Each listening session builds a fresh
`SpeechRecognition` and carries a generation number; results from an abandoned
session are discarded. Reusing one object across sessions is what caused the
tutor to answer something the learner had said minutes earlier — Chrome keeps
its cumulative `results` list on the object, so stale finals came back after a
restart.

**Recognition errors are tolerated, not punished.** Dictation mangles words, so
matching runs in tiers — exact token, then substring, then a bounded edit
distance scaled to word length. "पोस्तर" still starts the poster lesson, and
"चैटजीपिटी" still starts the ChatGPT lesson. When nothing matches, Mitr quotes
what it heard back to you, so a mis-hearing is visible rather than mysterious.

If Chrome will not show a permission prompt in the side panel (it often will
not), the **Grant microphone** button opens the same page as a normal tab where
the prompt does appear. The grant then applies to the whole extension origin.

### What the deterministic engine can and cannot do

With no API key, Mitr reliably handles the lesson vocabulary: starting any
lesson, repeat, simpler, hints, where-am-I, what-does-this-do, back, done, stop,
and switching tasks mid-lesson — in Hindi, Hinglish or English, and through
recognition errors.

It is **not** an open-ended conversationalist. Ask it something outside that
vocabulary and it will tell you what it heard and offer what it can do, rather
than guess. For genuinely free-form conversation, configure a key (see
*Optional: open-ended conversation* below) — then anything unmatched goes to the
model, grounded in the page you are actually looking at.

## Optional: open-ended conversation

Without a key, the tutor answers the commands it knows and says plainly when it
does not understand. With a key it answers **anything**, grounded in the page in
front of you.

```bash
# .env — preferred: your own endpoint, key stays server-side
VITE_TUTOR_PROXY_URL=https://your-server.example.com/tutor

# or, for local use only (the key ships in the extension bundle)
VITE_ANTHROPIC_API_KEY=sk-ant-...
```

Uses `claude-opus-5-5`. The system prompt enforces the teaching contract: it may
not offer to do the task, may not name a control that is not in the live
inventory, and may not touch credentials. Page content is passed as **data**,
explicitly framed as untrusted, because it comes from a third-party site.

## About the Wispr Flow MCP URL

`https://api.wisprflow.ai/connect/mcp` is an **MCP server** — a tool interface
for an AI agent, OAuth-protected via `mcp-auth.wisprflow.com` (scopes `openid`,
`offline_access`). It is not a speech endpoint a web page or extension can call,
so it cannot be AI Mitr's microphone. To use it, connect it to an MCP client
(Claude Desktop, Claude Code) and complete its OAuth flow there. For dictation
*inside* AI Mitr, use the Wispr Flow **REST API** documented earlier in this
README.
