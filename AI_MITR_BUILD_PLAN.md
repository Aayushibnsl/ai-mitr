# AI Mitr — Round 2 Product & Engineering Build Plan

**Document status:** Draft for approval. No application code exists yet.
**Workspace at time of writing:** `/Users/aayushibansal/ai mitr` — empty, not a git repository.
**Date:** 29 November 2026. **Submission deadline:** 30 November, 11:59 PM.
**Author role:** product architect / voice-AI engineer / frontend engineer.

> **Scope of this document.** This is the single source of truth for building AI Mitr. It contains the
> product definition, the REA investigation, the REA-assisted HeyClicky reverse-engineering report, the
> technical architecture, the lesson state machine, the test plan, the Docker/submission plan, and a
> phased roadmap. Nothing here has been implemented yet.

---

## Table of contents

1. [Executive summary](#1-executive-summary)
2. [The fourteen questions, answered up front](#2-the-fourteen-questions-answered-up-front)
3. [Hackathon requirements register](#3-hackathon-requirements-register)
4. [Product definition: AI Mitr](#4-product-definition-ai-mitr)
5. [REA repository analysis and adaptation strategy](#5-rea-repository-analysis-and-adaptation-strategy)
6. [HeyClicky product reverse engineering — REA-assisted investigation](#6-heyclicky-product-reverse-engineering--rea-assisted-investigation)
7. [HeyClicky → AI Mitr translation](#7-heyclicky--ai-mitr-translation)
8. [The one core flow](#8-the-one-core-flow)
9. [Voice-first engineering](#9-voice-first-engineering)
10. [Interface and design direction](#10-interface-and-design-direction)
11. [Technical architecture](#11-technical-architecture)
12. [Lesson state machine](#12-lesson-state-machine)
13. [Other learning paths](#13-other-learning-paths)
14. [Safety, privacy and accessibility](#14-safety-privacy-and-accessibility)
15. [Project structure and code quality](#15-project-structure-and-code-quality)
16. [Docker and GitHub submission plan](#16-docker-and-github-submission-plan)
17. [Testing and acceptance criteria](#17-testing-and-acceptance-criteria)
18. [Three-minute YouTube demo plan](#18-three-minute-youtube-demo-plan)
19. [Pitch deck plan](#19-pitch-deck-plan)
20. [Development roadmap](#20-development-roadmap)
21. [Scope control: must / should / future / explicitly not](#21-scope-control-must--should--future--explicitly-not)
22. [Assumptions and open questions](#22-assumptions-and-open-questions)
23. [Final hackathon compliance checklist](#23-final-hackathon-compliance-checklist)
24. [Sources](#24-sources)

---

## 1. Executive summary

**AI Mitr** (*mitr* = friend) is a voice-first digital learning companion for India. The learner speaks
in Hindi, Hinglish or simple English; AI Mitr teaches them to perform a real digital task themselves,
inside a simulated workspace, one verified step at a time.

Round 2 ships **one** complete end-to-end experience: *"teach me to make a poster for my tailoring
business."* The learner speaks the request, a simulated poster editor opens, and AI Mitr guides them
through five steps — create, size, content, style, export — highlighting exactly one control at a time,
waiting for the learner to act, verifying the action, then moving on. It never completes the task for
them. After the guided poster, an independent-practice challenge reduces guidance to near zero, and a
completion screen states what the learner can now do alone.

**The central product thesis, stated as a contrast:**

| | HeyClicky | AI Mitr |
|---|---|---|
| Goal | Help you *interact with* your computer | Teach you to *operate* your computer independently |
| Success | Task done | Task repeatable **without help** |
| Trajectory | Started as a teacher, moved toward doing (agents) | Stays a teacher; doing-for-you is a non-goal |
| Language | UI localised into 18 languages; teaching driven by cloud LLMs | Hindi-first teaching content, authored, deterministic |
| Surface | Real OS, needs Screen Recording + Accessibility permissions | Owned simulated workspace, no OS permissions |

This thesis is not asserted — it was **derived from evidence**, including a string inside HeyClicky's own
shipped application bundle that names its original Xcode target `leanring-buddy`. See
[§6](#6-heyclicky-product-reverse-engineering--rea-assisted-investigation).

**Stack decision:** React + TypeScript + Vite + Tailwind CSS, browser-native Web Speech APIs, no backend,
no database, **no API keys**, served in Docker on port 3000.

---

## 2. The fourteen questions, answered up front

| # | Question | Answer |
|---|---|---|
| 1 | What exactly are we building? | A browser app where a learner speaks in Hindi/Hinglish and is *taught* to build a WhatsApp-sized poster for their tailoring shop inside a simulated editor, by doing it themselves across 5 verified steps, then repeating it unaided. |
| 2 | Why does it matter? | Device access in India has outpaced digital confidence. Beginners depend on other people for basic tasks. Dependency, not inability, is the problem. Teaching removes the dependency; doing the task for them deepens it. |
| 3 | Who uses it? | First-time and low-confidence computer users, more fluent speaking Hindi than reading English UI; small-shop owners; learners who prefer spoken instruction. Capable people who were never taught patiently. |
| 4 | What does the voice-first journey look like? | Welcome → spoken request → confirm goal → lesson intro → 5 guided steps (speak → highlight → learner acts → verify → next) → recovery when wrong → independent practice → completion. [§8](#8-the-one-core-flow) |
| 5 | How does it understand speech? | `SpeechRecognition` (`hi-IN`) → normalise Devanagari+Latin → deterministic weighted keyword/synonym intent matcher over a fixed intent set → confidence gate → confirm when uncertain. No model, no key. [§9](#9-voice-first-engineering) |
| 6 | How does the simulated workspace work? | A real React poster editor we own: controls carry `data-mitr-target` ids; poster config lives in one reducer; the live preview renders from it. Because we own the state, every step is machine-verifiable. [§11](#11-technical-architecture) |
| 7 | How does it teach instead of doing? | A step advances **only** when a predicate over workspace state becomes true as a result of the learner's own input. There is no code path that performs a lesson step on the learner's behalf. [§12](#12-lesson-state-machine) |
| 8 | How without secret keys? | Browser-native speech; deterministic intent engine; authored Hindi response bank; local state only. The app boots and completes the full demo with no `.env`. [§9.5](#95-the-no-secret-key-architecture) |
| 9 | How does REA inform us? | REA supplied (a) a validated investigation method, (b) the artifact facts in §6, and (c) three directly adopted design patterns: declarative step locators, the accessibility tree as the screen model, and the `target` / `waitForUser` two-mode gating rule. [§5](#5-rea-repository-analysis-and-adaptation-strategy) |
| 10 | What technologies? | React 19, TypeScript, Vite 7, Tailwind 4, Web Speech API, `useReducer`. Rationale and rejections in [§11.1](#111-stack-decisions-and-why). |
| 11 | How will we test it? | 22 acceptance tests with explicit expected behaviour and verification method, plus a clean-clone Docker checklist run from a fresh directory. [§17](#17-testing-and-acceptance-criteria) |
| 12 | How do we satisfy submission requirements? | Requirement register in [§3](#3-hackathon-requirements-register), compliance checklist in [§23](#23-final-hackathon-compliance-checklist). |
| 13 | Build order? | Shell/design system → poster editor → lesson engine → voice → demo fallback → practice/completion → polish → Docker → video/deck. [§20](#20-development-roadmap) |
| 14 | What are we NOT building? | No OS control, no screen capture, no accounts, no backend, no DB, no LLM integration, no multi-lesson platform, no real file export to disk beyond a PNG download, no REA at runtime. [§21](#21-scope-control-must--should--future--explicitly-not) |

---

## 3. Hackathon requirements register

| ID | Requirement | Plan reference | Risk |
|---|---|---|---|
| R1 | Public GitHub repo | §16.1 | Low |
| R2 | `docker-compose.yml` present | §16.2 | Low |
| R3 | One command starts app | `docker compose up` → §16.2 | Low |
| R4 | Working exposed port, preferably 3000 | nginx on 3000 → §16.2 | Low |
| R5 | Port shows real app, not default page | Build copied to nginx root; verified in §17 T20 | Medium — verify from clean clone |
| R6 | Starts with no secret keys | No key read anywhere → §9.5 | Low |
| R7 | `.env.example` with placeholders for optional services | §16.3 | Low |
| R8 | Works without a real `.env` | No runtime env dependency | Low |
| R9 | ~300+ lines original code | Estimate ~2,400 lines → §15.3 | Low |
| R10 | README with install + run | §16.4 | Low |
| R11 | Tested from clean clone | §17.3 checklist | **High — must actually be run** |
| R12 | YouTube demo ≤ 3 min, shows product working | §18 | Medium |
| R13 | Pitch deck PDF with 5 mandated topics, selectable text | §19 | Medium |
| R14 | Optional live link, architecture-compatible | Static build → any static host; §16.5 | Low |

**The two requirements most likely to sink an otherwise good submission are R5 and R11.** A Vite dev
server that works locally proves nothing about the container. §17.3 exists to prevent that failure.

---

## 4. Product definition: AI Mitr

### 4.1 Name and positioning

**AI Mitr** — *your friend in learning the digital world.*

### 4.2 Core philosophy

AI Mitr does not complete digital tasks for people. It teaches them to complete those tasks
independently. The method:

**Show me → Do it with me → Let me try → Teach me to do it alone.**

Mapped onto the build:

| Phase | Name | Implementation |
|---|---|---|
| Show me | Demonstrate | Mitr names the step and highlights the control; nothing happens yet |
| Do it with me | Guided | Learner clicks the highlighted control; Mitr confirms and explains why |
| Let me try | Practice | Second poster, hints only on request, no automatic highlight |
| Teach me to do it alone | Transfer | Completion screen states the repeatable skill + a challenge to do unaided |

Voice is the primary classroom, not an input alternative. The learner should never need to type a
technical instruction, read an English menu, or know the right words to prompt an AI.

### 4.3 Target users

- First-time computer users.
- Beginners with limited digital confidence.
- Hindi-speaking learners from smaller towns and villages.
- People fluent with everyday technology concepts but blocked by digital interfaces.
- Small business owners who want posters and online tools.
- Learners who prefer spoken instruction to written tutorials.

**Tone rule, binding on all copy:** these are capable adults who have not had access to patient,
practical teaching. No copy may imply slowness, ignorance or incapacity. No accent correction. No
scolding for mistakes. Review every string against this rule before merge.

### 4.4 The problem

Today a learner often needs another person to open a browser, find a site, create a document, make a
poster, use an AI tool, or understand an unfamiliar screen. Each request reinforces dependency and
prevents confidence from forming. AI Mitr turns the learner's own computer into a guided classroom where
the learner's own hands do the work.

### 4.5 Success metric

Not task completion. **Repeatability without help.** The product is designed so the measurable outcome
is "can do it again alone," which is why independent practice (§8 Stage 6) is a must-have, not a
nice-to-have.

---

## 5. REA repository analysis and adaptation strategy

### 5.1 What REA is

| Field | Finding |
|---|---|
| Repository | `https://github.com/morluto/rea` |
| Name | REA — Reverse Engineer Anything |
| Pitch | "One MCP for reverse engineering across binaries, applications, and runtime behavior." |
| Licence | **MIT**, `Copyright (c) 2026 morluto` — verified in `LICENSE` at repo root |
| Third-party | `THIRD_PARTY_NOTICES.md` (27.8 KB) + `licenses/` (24 entries); external commercial tools (IDA, Hopper, JEB) require the user's own licence and are **not** bundled |
| Distribution | npm `rea-agents`; MCP server `io.github.morluto/rea`; version pinned `6.10.1` in `mcp.json` and `server.json` |
| Runtime | Node (`.nvmrc` → 24.22.1); macOS / Windows / Linux |
| Analysis locality | Local. README: "Analysis runs locally." |

**Method and output contract.** REA's distinguishing property is not its tool count but its *evidence
discipline*. Every result carries `confidence` (`observed` / `derived`), `authority`
(`shipped-artifact` / `analyst-inference`), explicit `limitations[]`, and `unknowns[]`. Its skill
instructs: "Results do not guarantee accuracy… Review the underlying evidence." This discipline is the
single most valuable thing we took from REA, and §6 is written to that standard.

**Investigation flow (README, `docs/assets` figure):** the agent asks about a local target → REA inspects
and traces it → returns code, references and unknowns → the agent explains, implements and tests.

### 5.2 Setup actually performed, and what it required

```bash
# Run from the scratchpad, outside the project directory, per REA's own instruction.
npx -y rea-agents@latest --version      # → 6.10.1
```

| Question | Answer |
|---|---|
| Was the REA MCP server registered in this session? | **No.** No `rea`-prefixed tools were available. REA's skill is explicit that installing the skill "does not register the REA MCP server." |
| Was a native analysis engine (Hopper/Ghidra/IDA/Kuna) configured? | **No.** None was installed, and we deliberately did not install one. |
| Did we need credentials? | **No.** Every command we ran is credential-free and offline apart from the npm fetch. |
| How did we use REA then? | Through the **documented CLI fallback**, which REA's own skill names for exactly this situation: `npx -y rea-agents@latest analyze-javascript-application …`. No MCP registration or native engine is required for static inspection. |
| Did we install REA into the project? | **No.** `npx` only; nothing was added to the AI Mitr workspace. AI Mitr has **zero** REA dependency at runtime or build time. |

**Capability boundary this created.** Without a native provider we could not decompile the Swift
binary — no pseudocode, no assembly, no function tracing. Everything in §6 is therefore *bundle-level
static evidence plus shipped resource text*, which turned out to be more than sufficient, and is
honestly labelled as such throughout.

### 5.3 Capability verification: claim by claim

The task asked us to verify each capability we hoped for rather than assume it. Results:

| Capability we wanted | Does REA provide it? | Evidence (REA source) | Verdict for AI Mitr |
|---|---|---|---|
| Understand how an app interface behaves | **Partially.** Static bundle inspection yes; behaviour only via runtime capture. | `inspect-desktop-application`, `capture-native-ui-scenario` | Used statically. Runtime capture not used — see §5.5. |
| Identify important interactive controls | **Yes, as a locator model.** Browser scenarios address controls by `{kind:"role", role, name}` or `{kind:"css", selector}`. | `docs/guides/web/browser-scenario-contract.md:81` — "For a locator with `kind: \"role\"`, set `name` to the element's exact full accessible name… A partial name does not match." | **Adopted as a design pattern.** See §5.4 P1. |
| Reconstruct a simplified learning environment | **Yes — this is AgentEnv.** A recorded capture becomes a bundle whose tools answer from observed state and serve only confirmed writes. | `environment-build`, `environment-export`, `environment-serve`; `references/environments.md` | **Concept adopted, tool not used.** See §5.4 P4. |
| Design a simulated computer workspace | **Indirectly.** REA builds environments of *existing* apps from recordings; it does not author a teaching UI. | `references/desktop-build.md` ("build me an Inkscape environment where the agent changes a poster's headline") | Inspiration only. We hand-author our editor. |
| Guide learners through app actions | **No.** REA drives apps for *analysis*; it has no learner-facing guidance. | — | Not applicable. Must be built by us. |
| Verify a learner completed a step | **Yes, as a pattern.** Declarative readiness conditions, explicitly separate from the action. | `browser-scenario-contract.md:169` — "The click's `timeout_ms` covers the click action… use `wait_for` to observe a page-specific ready condition before final capture. … REA does not infer application readiness from capture selection." | **Adopted — this is our step-gating model.** §5.4 P2. |
| Build reliable step-by-step interaction flows | **Yes, as a schema.** Steps are objects with `step_id`, `action`, `locator`, `timeout_ms`. | `references/environments.md` scenario JSON | **Adopted as our `LessonStep` shape.** §5.4 P3. |
| Recorded web-session / environment workflows relevant to a learning prototype | **Yes, conceptually; no, operationally.** | `observe-web-session`, `environment-build` | Concept only. §5.4 P4. |

### 5.4 Patterns adopted (independently implemented)

These are **general engineering patterns**, re-implemented by us in TypeScript. No REA code is copied.
REA is MIT-licensed, so copying would be permissible with attribution — we still chose independent
implementation because our needs are much simpler.

**P1 — Address a control by a stable declarative locator, not by coordinates.**
REA requires an *exact full accessible name*; a partial name does not match. We take the same
strictness but use an explicit id we control: every editor control carries
`data-mitr-target="<TargetId>"`, and `TargetId` is a TypeScript union. A lesson step naming a
non-existent target becomes a **compile error**. This is strictly more reliable than name matching and
removes a whole class of demo-day failure.

**P2 — Separate "the action" from "the readiness condition," and never infer readiness.**
REA refuses to infer application readiness. Our lesson steps therefore have two independent fields: the
`target` the learner must act on, and a `verify(state)` predicate that must become true. A step never
advances because a click happened; it advances because the predicate holds.

**P3 — Lesson steps are declarative data, not control flow.**
Mirroring REA's scenario JSON, our lesson is an array of `LessonStep` objects (`id`, `target`,
`verify`, `say`, `hints`). The engine is a small reducer over that array. Adding or reordering a step is
a data edit. This directly satisfies the brief's "avoid fragile logic based on dozens of unrelated
booleans."

**P4 — An environment is "observed state + confirmed writes."**
AgentEnv answers from what a recording observed and serves only writes the recording confirmed. Our
simulated editor is the authored equivalent: a bounded state shape, a fixed set of permitted
mutations, and no action outside that set. Nothing in the workspace can do anything we did not author —
which is also the safety story in §14.

**P5 — Evidence discipline in our own reporting.**
`confidence` / `authority` / `limitations` / `unknowns` is adopted as the format of §6, so a judge can
tell observation from inference at a glance.

### 5.5 What we deliberately rejected, and why

| Rejected | Reason |
|---|---|
| Runtime dependency on REA | Hard requirement: the app must start with one Docker command and no extra tooling. REA is a development-time instrument only. |
| Installing REA globally or into the project | `npx` sufficed. Keeping the project dependency-free protects R6/R8. |
| Installing a native provider (Hopper/Ghidra/IDA/Kuna) | Hours of setup and, for the commercial engines, a licence we do not have. The decompilation would not have changed a single product decision. |
| `capture-native-ui-scenario` / `observe-native-ui` against HeyClicky | Requires **launching and driving** the app. It needs an account, macOS Screen Recording + Accessibility grants, and REA's own docs note "Missing OS permissions fail this lane." It also means executing a 209 MB untrusted download and operating a live third-party service. Out of proportion for a hackathon prototype, and we did not do it. |
| Frida / LLDB instrumentation (`instrument-with-frida`, `observe-native-calls`) | Same objection, plus it would observe a live commercial service. Not needed for product learning. |
| Network capture of HeyClicky traffic | Would capture a live service and potentially credentials. Explicitly avoided. |
| Copying any REA code | Our needs are ~80 lines of locator/overlay logic. Independent implementation is simpler and cleaner. |
| Adding reverse-engineering complexity to the prototype | The brief forbids it and it would not help a learner. |

### 5.6 Licence and reuse posture

- REA is **MIT**. Reuse would be permitted with notice. **We reuse no REA code.**
- REA's `DISCLAIMER.md` scopes it to "lawful research, education, interoperability, software
  preservation, and analysis of software you own or are authorized to examine," and warns that
  "Obtaining source-like output or an analysis report does not grant rights to the original program."
- Our use — static inspection of a freely and publicly downloadable release, to learn general
  interaction patterns, with independent implementation and no code, asset or branding reuse — sits in
  the education/interoperability lane. **Caveat recorded honestly:** we did not review HeyClicky's
  Terms of Service, which may contain its own analysis restrictions. That is an open item (§22 Q7).
- We copy no HeyClicky code, prompt text, asset, sound, font or brand element into AI Mitr.

---

## 6. HeyClicky product reverse engineering — REA-assisted investigation

### 6.1 Investigation methodology

**Execution order followed:** inspect REA → determine how REA can investigate HeyClicky → run REA →
investigate HeyClicky → record evidence → extract patterns → design AI Mitr → write this document.

**Target identification.** HeyClicky was located and verified before any analysis: official site
`heyclicky.com`, Y Combinator launch page (Spring 2026 batch), founder `@FarzaTV`. It began as an
open-source project, *Clicky*.

**Two evidence tracks:**

| Track | Method | Authority |
|---|---|---|
| A — Public product surfaces | Fetched `heyclicky.com`, `/for-mac`, `/trust`, `/privacy-policy`, `/changelog`, and the YC launch page | `public-statement` |
| B — Shipped artifact | REA CLI static inspection of the publicly downloadable release | `shipped-artifact` |

**Track B acquisition and chain of custody:**

```bash
# Publicly linked from heyclicky.com's download button. No account, no licence gate.
curl -sSL -o HeyClicky.dmg \
  https://github.com/farzaa/clicky-releases/releases/latest/download/HeyClicky.dmg
# Resolved → .../releases/download/v1.1.7/HeyClicky.dmg   (209,560,595 bytes)
shasum -a 256 HeyClicky.dmg
# 8b1a05b4d41b7921ec6ae63777e6a105350cf2cbb9f1f54d0d833a3c13f37599

hdiutil attach -readonly -nobrowse -noverify HeyClicky.dmg   # → /Volumes/HeyClicky
```

`rea extract-artifact` states "DMG extraction is unavailable," so the image was mounted **read-only**
with the OS tool and inspected in place. The volume was detached after analysis.

**REA commands actually run, with results:**

| Command | Result |
|---|---|
| `inspect-desktop-application /Volumes/HeyClicky/HeyClicky.app --detail summary --evidence_output …` | 429 entries examined, 10 files probed, 748 bytes read, 9 symlinks not followed, **0 runtime candidates**, 0 component markers. `confidence: derived`, `authority: shipped-artifact`. Directory snapshot `a49172aa…`. Evidence bundle written (197,578 bytes). |
| `inspect-plist /Volumes/HeyClicky/HeyClicky.app` | Full `Info.plist`. `confidence: observed`. Source digest `7cbbf1de…`. Provenance records `/usr/bin/file` and `/usr/bin/plutil` with their own executable digests. |
| `audit-release-exposure /Volumes/HeyClicky/HeyClicky.app` | 15 checks: 12 `unknown`, 3 `not_assessed`. `confidence: observed`, `authority: shipped-artifact`. |

**Honest reading of the REA results.** Two of the three runs returned mostly *negative or empty*
findings, and that is itself informative:

- **0 runtime candidates** is the load-bearing result. REA's documented Electron witness is a
  `resources/app.asar` path convention; Unity, Godot, GameMaker, Unreal and .NET have their own
  witnesses. None matched. Combined with the bundle layout, this establishes HeyClicky is **not** an
  Electron/web-wrapper app — which immediately told us its UI patterns could not be lifted wholesale
  into a browser product, and that we would have to re-implement rather than port.
- **`audit-release-exposure` returned no actionable findings**, correctly: its JavaScript and Electron
  checks do not apply to a native app, and its hardening checks need a native provider we did not
  install. Reported here rather than hidden, because a reader deserves to know which REA runs paid off.

**What produced the real yield** was the resource tree of a native bundle — self-documenting source
comments and an attribution file the vendor shipped in plaintext. REA pointed us at the bundle and
authenticated it; plain reading of the shipped resources did the rest.

### 6.2 Product overview

| Field | Value | Source |
|---|---|---|
| Product | HeyClicky | — |
| Tagline | "an ai buddy that lives on your computer" | heyclicky.com |
| YC framing | "An AI buddy that lives next to your computer cursor"; "the simplest interface in the world to interact with the models and spawn agents"; "Built for consumers, zero setup"; "Just use your voice." | YC launch |
| Bundle id | `com.humansongs.clicky` | `Info.plist` |
| Version analysed | `1.1.7` (build 76) | `Info.plist` |
| Minimum OS | macOS 14.2 (Sonoma); Windows 10+ separately | `Info.plist` `LSMinimumSystemVersion`, `/for-mac` |
| Built with | Xcode 27.2 toolchain, macOS 27.2 SDK, Clang | `Info.plist` `DTXcode`, `DTSDKName` |
| Scale claim | "80,000+ happy users and counting" | heyclicky.com |
| Pricing | Free $0; Pro $16/mo billed yearly ($20 monthly); Max $80/mo billed yearly ($100 monthly) | `/for-mac` pricing + FAQ |
| Certifications | "no soc 2 or iso 27001 yet" | `/trust` |

### 6.3 The origin finding

`Contents/Resources/AGENTS.md` — a developer notes file shipped in the release — opens:

> `# AGENTS.md - leanring-buddy (Main App Target)`

The Xcode main app target is named **`leanring-buddy`** — "learning-buddy," with the typo preserved.
The changelog corroborates it: the 1.0 release of 6 April 2026 is described as *"an AI teacher beside
your cursor that sees your screen and 'can even point at stuff.'"*

**Why this matters to us.** HeyClicky *began* as a learning/teaching product and, over ~8 months,
moved toward doing work for the user (agents, computer-use drivers, proactive job suggestions). The
teaching capability survives but is no longer the centre of gravity.

AI Mitr's thesis — that teaching is the product, not a feature on the way to automation — is therefore
not a contrarian guess. It is the lane a successful product started in and left. Confirmed observation,
`authority: shipped-artifact`; the strategic reading is ours.

### 6.4 Confirmed technical architecture

| Component | Evidence | Confidence |
|---|---|---|
| **Native macOS app, not Electron** | 0 REA runtime candidates; only `Sentry.framework` + `Sparkle.framework` in `Frameworks/`; no `app.asar` | Observed |
| **SwiftUI + AppKit** | `AGENTS.md` names `leanring_buddyApp.swift`, `ContentView.swift`, `@MainActor`, `@StateObject`, `@EnvironmentObject`, `NSPanel`, `NSWindow` | Observed |
| **Background accessory app (no dock icon, no normal window)** | `Info.plist` `LSUIElement: true` | Observed |
| **Screen capture via ScreenCaptureKit** | `AGENTS.md` → `ScreenshotManager.swift`, `captureScreen()` "Matches the floating window to an `SCWindow` and excludes it from capture filter" | Observed |
| **The overlay excludes itself from capture** | same line: `floatingButtonWindowToExcludeFromCaptures` | Observed |
| **Floating overlay = `NSPanel`** | `AGENTS.md` → `FloatingSessionButtonManager`, `showFloatingButton()` / `hideFloatingButton()` / `destroyFloatingButton()` | Observed |
| **Drawing overlay is an SVG painter in JavaScriptCore** | `clicky-draw-native.js` header: "Runs in JavaScriptCore inside the app… The engine paints SVG. There is no browser here, so this file gives it the small slice of the SVG DOM its painter uses" | Observed |
| **The LLM emits a drawing *program*** | `clicky-draw-pieces.js` header: "Prepended to every model program and run inside the engine's `with (api)` scope… The API is described to the model in `worker/src/draw/screenDrawSkill.ts`" | Observed |
| **Direct-to-provider model calls** | `Info.plist` `AnthropicMessagesURL`, `OpenAIChatCompletionsURL`; privacy policy: "Some requests go directly from the app to our AI providers, using short-lived access that we issue" | Observed |
| **Own backend** | `WorkerBaseURL` / `CodexWorkerBaseURL` = `https://api.heyclicky.com` | Observed |
| **Supabase + PostHog + Sentry clients** | `Info.plist` carries a Supabase URL + publishable anon key, a PostHog project key and host, and a Sentry DSN (client-side publishable identifiers, not reproduced here) | Observed |
| **Sparkle auto-update, EdDSA-signed** | `SUFeedURL` → `farzaa.github.io/clicky-releases/appcast.xml`; `SUPublicEDKey`; `SUAutomaticallyUpdate: true`; hourly check | Observed |
| **Separate agent harness process** | `Contents/Helpers/clicky-harness`, **136 MB** | Observed |
| **Chrome native-messaging host** | `Contents/Helpers/ClickyBrowserHost` (225 KB); `ClickyBrowserExtensionID.txt`; privacy policy: extension "communicates only with the heyclicky app on your computer, through Chrome's native messaging" | Observed |
| **18-language UI** | `CFBundleLocalizations` + 18 `.lproj` dirs | Observed |
| **Hindi UI ships** | `hi.lproj/Localizable.strings` = **420,516 bytes**, ICU plurals, dot-namespaced keys | Observed |

**Permissions declared in `Info.plist`** (the user-facing consent strings):

| Key | String |
|---|---|
| `NSMicrophoneUsageDescription` | "HeyClicky uses your microphone so you can talk to it" |
| `NSSpeechRecognitionUsageDescription` | "HeyClicky uses speech recognition to transcribe your voice when you talk to it" |
| `NSScreenCaptureUsageDescription` | "HeyClicky needs screen recording access to see your screen and help you." |
| `NSDesktop` / `NSDocuments` / `NSDownloadsFolderUsageDescription` | "HeyClicky reads the document you're viewing so it can answer about the whole file, not just what's visible on screen." |

`NSSpeechRecognitionUsageDescription` means the app is entitled to use Apple's on-device/!hybrid Speech
framework in addition to the cloud vendors named in its privacy policy. **Note:** there is no
Accessibility usage-description key, because macOS Accessibility (AX) trust is granted at runtime via
`AXIsProcessTrustedWithOptions`, not by plist declaration — so `Info.plist` cannot tell us whether AX is
used. `/for-mac` does say the user must "allow the microphone, accessibility and screen recording,"
which confirms AX is requested. **How** AX is used — to read the control tree, to synthesise clicks, or
both — is **unknown** from static evidence.

**Named third-party dependencies** (privacy policy §4, plus changelog):

| Role | Vendors |
|---|---|
| Models | OpenAI, Anthropic, Google; changelog names "Claude Fable 5 as default model" (1.0.31) and "GPT-6" (1.0.52) |
| Dictation / STT | Cerebras, Groq, Deepgram; "Google's newest speech model" (1.1.2) |
| Search | Exa, Brave, Google, Wikipedia |
| Connected apps | Composio |
| Infrastructure | Supabase, Cloudflare, Vercel |
| Payments / email / analytics | Stripe, Loops, PostHog, Sentry |
| Computer use | "Cua" (1.0.12), later a "new native computer-use driver" (1.0.48) |

**TTS vendor is not named anywhere we read.** Unknown.

### 6.5 The teaching and annotation API — the core finding

`clicky-draw-pieces.js` (853 lines) is a self-documenting description of the model-facing drawing API.
Its comments are the richest evidence in the whole investigation. The complete helper surface:

```
lessonTitle plan label point target hover frame ring ink inkCircle write num
underline connect trace check cross strike scroll cheer photo tie source sources
typeText copyText openPage button handOff tuckJobs showNotch fadeAway
nextQuestions askNext pillsOff pillsOn tourJob sfx task waitForUser onScreen tag
sticky spotlight jobTicket dreamMedal receipt clipping legend paper
```

Marks carry a semantic `role`, observed values including: `target`, `hover`, `ring`, `frame`, `point`,
`num`, `check`, `cross`, `strike`, `underline`, `scroll`, `cheer`, `button`, `key`, `type`, `copy`,
`open`, `connect`, `tie`, `trace`, `stage`, `paper`, `source`, `handoff`, `asknext`, `sfx`.

#### 6.5.1 The two-mode step-gating rule — the single most important finding

```js
// target/hover(x, y, w, h, label): the control itself, by its box like frame().
// The app outlines the real control there and waits for the click
// (or the cursor resting on it).
```

```js
// waitForUser(): the next step is manual work the app cannot see finish
// (typing, dragging, picking): the walkthrough stays open and goes on when the
// user says "continue". Instead of a target, never with one.
```

A walkthrough beat is therefore in exactly one of two modes, and **never both**:

| Mode | When | Gate |
|---|---|---|
| `target(...)` | The step is a click/hover on a control the app can observe | App outlines the real control and **waits for the click** |
| `waitForUser()` | The step is manual work "the app cannot see finish" — typing, dragging, picking | Walkthrough **pauses until the user says "continue"** |

This is a production-grade teaching primitive and a frank admission of a hard limit: an assistant
looking at someone else's app from the outside **cannot verify most of what the learner does**. Typing,
dragging and picking all fall back to the honour system.

**This is AI Mitr's opening.** See §7.1.

#### 6.5.2 Other adoptable patterns, with the evidence

| Pattern | Evidence (comment in `clicky-draw-pieces.js`) |
|---|---|
| **`ring` vs `frame` is a semantic distinction** | `ring`: "a loop around ONE thing (a word, a number, an icon, a button), hugging its shape"; `frame`: "an AREA (a panel, a section, a group of fields, a search bar): a faint tint and a [dashed border]" |
| **Spotlight to kill distraction** | `spotlight(x,y,w,h)`: "the lights go down on the whole screen except a soft-cornered opening around one real thing" |
| **One accent colour, with a glow** | `__clickyInk`, default `#3380FF`, set to the user's own cursor colour; "every mark is Clicky's ink… with a soft glow in that colour"; pen = 3.5 pt round-ended line, glow 65 % opacity / 12 pt blur |
| **Contrast-adaptive text over unknown backgrounds** | `__inkFor(x,y,w,h) → '#FFFFFF' or '#15171C'`: "white on dark areas, dark on light ones, for free words written on the screen" |
| **Size in points, never canvas units** | "The canvas is the screenshot (about 1280 units wide)… Everything that marks the real screen is sized in POINTS… so it looks the same on every display" |
| **Avoid busy regions when placing text** | `__busyFor(x,y,w,h)`; paper cards go "on calm space, never to name a thing on screen" |
| **Numbered step badges** | `num(x,y,n)`: "a numbered badge (1, 2, 3 …) in Clicky's ink for the order of steps" |
| **Right/wrong feedback marks** | `check(x,y)` / `cross(x,y)`: "right and wrong, a tick or an X drawn by Clicky's pen beside the thing" |
| **Scroll is a distinct action from click** | `scroll(x,y,dir,label)`: "'scroll here' (the action is a scroll, not a click): a double chevron arrow, named" |
| **Marks land in sync with the spoken line** | repeated phrasing "as this line is heard"; narration is divided into **beats**; `sfx(name)` is "a sound for the moment the NEXT mark lands" |
| **Encouragement without condescension** | `cheer(x,y,face)`: "one little Clicky face in a pill… '(^_^)v', '(^‿^)'" |
| **A persisted lesson concept** | `lessonTitle(text)`: "names a lesson in the user's **Lessons** (the app reads it from the program). Draws nothing." |
| **A task label heads every how-to** | `task(label)`: "the short name of the task this drawing serves, e.g. `task(\"export as MP4\")`. First line of a how-to." |
| **A plan channel the model talks to itself in** | `plan(text)`: "the picture Clicky means to draw, said to itself before the first beat. Draws nothing." |
| **Host/model division of labour** | `__hostDrawsPointers`: "true when the app draws target/hover itself (the click-wait ring); they still become marks with a `role` so the host can read them" |
| **Pill-radius heuristic for outlines** | a wide short element (`w > 2.5h`, `h < 60 pt`) is treated as a pill → radius `h/2`; otherwise small rounded corners |
| **Next-step suggestion pills, dismissible** | `askNext([[text, ask], …])`: "every answer's next steps"; `pillsOff()` / `pillsOn()`: "they asked you to stop (or bring back) the next-step pills" |
| **Multi-display awareness** | `onScreen(n)`: "first line only, when the drawing goes on display n" |

#### 6.5.3 A correction worth recording

The bundle contains ~40 app-named markdown files (`blender.md`, `excalidraw.md`, `airtable.md`,
`apple-notes.md`, `claude-code.md`, `codex.md`, `findmy.md`, …). The obvious inference — "these are the
teaching scripts for the 89 apps the changelog mentions" — is **wrong**, and the vendor's own
`ATTRIBUTION.md` says so:

> The `SKILL.md` files in this directory are vendored unmodified from
> [NousResearch/hermes-agent], licensed under the MIT License… They power the
> "What should Clicky be good at?" picker in the pre-sign-in onboarding.
> … Backend wiring (the piece that actually activates each skill against Clicky's
> Codex runtime) **is intentionally not included yet**.

So: MIT-licensed third-party agent skills, powering an **onboarding preference picker**, and **not yet
wired to anything**. `blender.md` is separately vendored from `dev-gom/claude-code-marketplace`, also
MIT.

Recorded because it is exactly the kind of plausible-but-false claim an unverified report would have
made, and because it shows where the teaching logic *is not*: the walkthrough logic lives in the Swift
binary and the server-side `screenDrawSkill.ts`, **neither of which we inspected**.

The genuinely bundled skills are far fewer: `ClickyBundledSkills/` = `clicky-browser`, `vercel-deploy`
(2). `ClickyIntegrationSkills/` = clickup, dropbox, gmail, googledocs, googletasks, hubspot, jira,
linear, microsoft_teams, outlook, salesforce (11).

### 6.6 Feature inventory and screen-by-screen breakdown

Behaviour below is from HeyClicky's **own public statements**, not from our execution of the app. We did
not run it. `authority: public-statement` throughout this subsection.

| Surface | What the user sees | User action | What happens next | Pattern |
|---|---|---|---|---|
| Install / onboarding | Download, then permission requests | Grant "microphone, accessibility and screen recording" | App runs as a background accessory (`LSUIElement`), no dock icon | Permission-gated first run |
| Skill picker | "What should Clicky be good at?" | Toggle skills | Selected ids stored in `UserDefaults`; **not yet wired to runtime** | Pre-sign-in preference capture |
| Idle | A small buddy next to the cursor; a notch presence on supported Macs | — | Waits for hotkey | Ambient, non-blocking |
| Ask (Talk) | — | Press and hold the hotkey, speak | "it sees what you see, so you can ask it anything out loud"; "It starts answering a couple of seconds after you let go" (1.1.1) | Push-to-talk + screenshot-on-demand |
| Always-on voice | — | Speak freely | "Barge-in: interrupt mid-sentence in always-on mode" (1.0.22) | Interruptible TTS |
| Answer | Spoken answer + marks drawn on screen | — | "circles, points and sketches right on your screen while it talks" (1.1.1) | Speech-synchronised annotation |
| Walkthrough | "target rings and narration" (1.0.21); "walkthroughs all the way to done" | Click the ringed control, or say "continue" | Advances per §6.5.1 | **The teaching core** |
| Drawing persistence | — | Scroll the page | "Rings, highlights, arrows and lines… now stay on what they point at as you scroll" (1.1.7) | Anchored annotations |
| User-initiated drawing | — | Ctrl+Option to draw (1.0.25); "Point, circle, scribble" (1.0.33) | The user's marks become model context | Bidirectional spatial reference |
| Agent / Clicky | A job card | Say "heyclicky agent"; approve | "it moves the mouse and types while you watch"; "Clickys now work inside apps without moving your real pointer" (1.0.52) | Consent-gated automation |
| Permission prompt | "Allow once" / "Always allow" (1.0.49); "Not now" | Choose | "Tap Not now… and it won't ask again for 30 minutes" (1.1.3) | Graceful refusal with cooldown |
| Hand-back | A card with an **Open page** button | — | "When a job hands a step back to you, like signing or paying" (1.1.5) | Explicit human-only steps |
| Dictation | — | Hold voice keys | "dictation in 117 languages" (1.1.7); runs two models, STT + cleanup (1.0.38) | Transcribe + tidy |
| Settings | Toggles | — | `Settings > Agents > Always approve file uploads`; `Suggest agent tasks` | User-controllable autonomy |

### 6.7 Observed user journey

```mermaid
flowchart TD
    A[Install] --> B[Grant mic + accessibility + screen recording]
    B --> C[Skill picker: what should Clicky be good at]
    C --> D[Idle beside cursor / in the notch]
    D -->|press and hold hotkey| E[Screenshot + speech captured]
    E --> F[Model answers]
    F --> G{Kind of reply}
    G -->|answer| H[Speaks + draws marks on screen]
    G -->|walkthrough| I[task label + numbered beats]
    G -->|agent work| J[Asks permission]
    I --> K{Can the app observe this step?}
    K -->|yes: a control| L["target(): outline it, WAIT for the click"]
    K -->|no: typing/dragging| M["waitForUser(): pause until user says continue"]
    L --> N{More beats?}
    M --> N
    N -->|yes| I
    N -->|no| O[Done + askNext pills]
    J -->|Allow once / Always| P[Drives mouse and keyboard, user watching]
    J -->|Not now| Q[Backs off 30 minutes]
    P --> R{Needs the human?}
    R -->|sign in / pay| S[Hands back: Open page button]
    R -->|no| O
    H --> O
```

### 6.8 Inferred interaction architecture

Solid = confirmed by artifact or vendor statement. Dashed = **hypothesis**.

```mermaid
flowchart LR
    subgraph Mac["macOS — com.humansongs.clicky"]
        UI["SwiftUI + NSPanel overlay<br/>LSUIElement: true"]
        SC["ScreenshotManager<br/>ScreenCaptureKit SCWindow<br/>(excludes own overlay)"]
        MIC["Microphone +<br/>Speech framework"]
        JSC["JavaScriptCore<br/>SVG painter<br/>clicky-draw-engine.js"]
        AX["Accessibility / AX<br/>+ computer-use driver"]
        H["clicky-harness<br/>136 MB helper"]
        BH["ClickyBrowserHost<br/>native messaging"]
    end
    subgraph Cloud
        W["api.heyclicky.com"]
        P["OpenAI / Anthropic / Google<br/>direct, short-lived tokens"]
        STT["Cerebras / Groq / Deepgram<br/>+ Google speech"]
        SB["Supabase"]
        CO["Composio"]
    end
    CHR["Chrome extension"]

    MIC --> STT
    SC --> W
    W --> P
    UI --> W
    P -->|"drawing program (JS)"| JSC
    JSC --> UI
    AX -.->|"hypothesis: control geometry"| W
    W --> H
    H --> AX
    BH <--> CHR
    W --> SB
    H --> CO
```

**Hypotheses, explicitly labelled:**

1. **H1 — Control geometry comes from AX, not only from pixels.** The `target(x,y,w,h)` API takes a
   *box* and the app "outlines the real control there." Boxes that tight, that survive scrolling
   (1.1.7), suggest a queryable control tree rather than vision alone. *Not confirmed.* The plist cannot
   show AX use, and we did not instrument the binary.
2. **H2 — The model returns one drawing program per answer, executed in JSC.** Strongly supported by
   the two file headers, but we never observed a response payload. *Unconfirmed.*
3. **H3 — `clicky-harness` (136 MB) embeds an agent runtime.** Size plus the "Codex"/`CodexWorkerBaseURL`
   naming points that way. *Unverified — we did not inspect its contents.*
4. **H4 — Walkthrough beat sequencing is server-side** (`worker/src/draw/screenDrawSkill.ts`, named in a
   shipped comment). *Not inspectable from the client bundle.*

### 6.9 Limitations and unknowns

**What we could not access, and why:**

| Not accessed | Reason |
|---|---|
| The running application | Needs an account, a subscription for higher tiers, and macOS Screen Recording + Accessibility grants. We chose not to execute a 209 MB untrusted binary or operate a live commercial service. |
| Swift binary internals (142 MB) | No native analysis provider installed (Hopper/Ghidra/IDA/Kuna). Deliberate — see §5.5. |
| `clicky-harness` internals (136 MB) | Same. |
| Server behaviour, prompts, `screenDrawSkill.ts` | Server-side. Not in the client bundle. |
| Actual model request/response payloads | Would require intercepting live traffic. Explicitly avoided. |
| Windows build | Not analysed at all. |
| Real voice latency, accuracy, barge-in quality | Requires running the product. |
| Terms of Service | Not reviewed. See §22 Q7. |

**Unknowns we refuse to guess at:** the hotkey; whether a wake word exists; the TTS vendor; whether AX
reads the tree, synthesises clicks, or both; how walkthrough steps are authored (model-generated per
session vs retrieved per app); what "teaching skills for 89 apps" (1.0.28) actually consisted of;
on-device vs cloud split for speech.

**Internal inconsistencies in HeyClicky's own public copy, recorded as-is:** the site footer and FAQ say
screenshots are "never stored," while the privacy policy says "We don't store your screenshots on *our
servers*. Our AI providers may keep them briefly." The FAQ also says "we do keep basic text summaries."
Separately, FAQ prices ($20/$100 monthly) differ from the pricing section ($16/$80 billed yearly) — these
are monthly-vs-annual, not a contradiction. And proactive agents were removed in 1.0.46 then returned,
"rebuilt from scratch," in 1.1.7.

**We did not confuse observed behaviour with source code.** Nothing in §6 claims knowledge of HeyClicky's
private implementation. Every architectural statement is tagged Observed (artifact), public-statement
(vendor), or hypothesis.

---

## 7. HeyClicky → AI Mitr translation

### 7.1 Our one real advantage, stated precisely

HeyClicky's `waitForUser()` comment is the most valuable sentence in the entire investigation:

> "the next step is manual work **the app cannot see finish** (typing, dragging, picking)"

An assistant observing a third-party app from the outside cannot verify typing, dragging or picking. It
must fall back to "say continue when you're done."

**AI Mitr owns its workspace.** Every control, every piece of state, every mutation is ours. Therefore:

| Lesson step | HeyClicky equivalent would be | AI Mitr |
|---|---|---|
| Create a design | `target()` — verifiable | `verify: state.designCreated === true` |
| Select WhatsApp size | `target()` — verifiable | `verify: state.size === 'whatsapp-square'` |
| Add shop name, services, phone | **`waitForUser()`** — typing, *not* verifiable | `verify: name && services && phone.length >= 10` ✅ |
| Choose colours and font | **`waitForUser()`** — picking, *not* verifiable | `verify: theme !== default && font !== default` ✅ |
| Export the poster | `target()` — verifiable | `verify: state.exported === true` |

**Two of five steps that an external assistant can only take on trust, AI Mitr genuinely verifies.**
For a *teaching* product this is not a technical nicety — unverified practice is how learners acquire
false confidence. This is the strongest differentiation claim in the submission, it is grounded in the
vendor's own documented limitation, and it is honest about *why* we can do it: we gave up controlling the
real OS, so we traded reach for certainty.

Consequence for the build: **AI Mitr has no `waitForUser` escape hatch in the poster lesson.** All five
steps are machine-verified. We keep a `confirm`-mode gate in the `LessonStep` type for future lessons,
but the Round 2 lesson does not use it.

### 7.2 Feature comparison and adoption decisions

| HeyClicky capability | What we observed | Relevance to AI Mitr | Adopt | Modify | Avoid | How we implement our own |
|---|---|---|---|---|---|---|
| **Natural voice interaction** | Push-to-hotkey + always-on with barge-in; 117-language dictation; cloud STT (Cerebras/Groq/Deepgram/Google) | **Core.** Voice is our classroom | Push-to-talk *and* a continuous listening mode; barge-in cancels TTS | Browser `SpeechRecognition` (`hi-IN`), not cloud vendors | Any keyed STT vendor; any always-recording default | `useSpeechRecognition` hook; `speechSynthesis.cancel()` on any new utterance or on "रुको" |
| **Understanding the current screen** | ScreenCaptureKit screenshot on hotkey; overlay excluded from capture | **Re-framed.** We don't need to *see* a screen | The idea that the assistant needs an explicit model of the screen | We *own* the model: the reducer state **is** the screen. Zero capture, zero OCR, zero vision | Screen capture entirely. No `getDisplayMedia`, no permission prompt | `LessonState` + `PosterState` are the authoritative screen model |
| **Identifying relevant UI controls** | `target(x,y,w,h)` boxes; survives scrolling; H1: likely AX-derived | **Core.** We must point at exactly one control | Declarative, strict control addressing | `data-mitr-target="<TargetId>"` + a typed union → a bad target is a **compile error**, not a runtime miss | Coordinate-based targeting; brittle name matching | `useTargetRect(id)` reads `getBoundingClientRect()`, re-measures on resize/scroll |
| **Highlighting and pointing** | `ring` (one thing) vs `frame` (an area) vs `spotlight` (dim the rest); single ink colour + glow; point-based sizing; contrast-adaptive text; busy-region avoidance | **Core.** This is the teaching gesture | The `ring`/`frame`/`spotlight` semantics, one accent colour, numbered badges, check/cross | Independently drawn as an SVG+CSS overlay in React. `rem`-based sizing instead of points. We know our own backgrounds, so no `__inkFor` needed | Three.js, JavaScriptCore, LLM-generated drawing programs — all unnecessary and non-deterministic | `HighlightOverlay.tsx`: absolute SVG layer, dimming mask with a rounded cut-out, pulsing ring, label pill |
| **Step-by-step teaching** | `task()` heads a how-to; numbered beats; "walkthroughs all the way to done"; marks land "as this line is heard" | **Core.** Our whole product | Numbered steps, a task title, speech-synchronised highlighting | Authored lesson data, not model-generated. Deterministic and replayable | Model-generated walkthroughs (needs a key; can't be rehearsed for a demo) | `posterLesson.ts` — an array of 5 typed `LessonStep`s |
| **Step gating / verification** | `target()` waits for a click; `waitForUser()` waits for "continue"; never both | **Core — and our advantage** | The two-mode rule and its strict either/or | We verify with state predicates, so all 5 steps are machine-verified (§7.1) | Honour-system advancement in this lesson | `verify(state): boolean` on every step |
| **Interruption and correction** | Barge-in mid-sentence; user draws to point; "Not now" with a 30-min cooldown | **Core.** Beginners interrupt constantly | Barge-in; "रुको"; "दोबारा बताओ"; "धीरे बोलो"; "वापस चलो" | Non-punitive recovery that never restarts the lesson | Cooldowns that hide the assistant — a learner must always be able to get help back | `IntentEngine` routes 10 commands; `TutorEngine` owns rate/repeat/back |
| **User-controlled actions** | Allow once / Always allow; hands back signing and paying; never fills passwords or payment fields | **Adapted.** We take **no** actions at all | The principle that the human acts | We go further: AI Mitr *cannot* perform a lesson step. No automation code path exists | Any OS automation, mouse/keyboard synthesis, file-system writes | Lesson steps are advanced only by React event handlers the learner triggers |
| **Context-aware help** | Screenshot + conversation memory; `askNext` suggestion pills, dismissible | **Core.** "ये बटन क्या करता है?" | Per-control explanations; next-step suggestions that never force a choice | Explanations authored per `TargetId` — instant, offline, correct | Server-side memory; conversation storage | `targetHelp: Record<TargetId, string>`; suggestion chips on the welcome screen |
| **Agents doing the work** | "runs agents to do tasks for you"; "drives your computer all day" | **Anti-goal.** Doing the task destroys the lesson | Nothing | Nothing | Entirely out of scope | Not built |
| **Persisted lessons** | `lessonTitle()` writes into the user's "Lessons" | **Should-have** | Progress survives a reload | `localStorage`, one key, clearable, no PII | Accounts, cloud sync | `useProgress` → `localStorage['aimitr.progress.v1']` |
| **Sound design** | ~60 `.wav` files; `sfx('ding')` on the right answer; `cheer()` faces | **Should-have.** Beginners need unambiguous success feedback | A success tone on step completion | 2–3 short WebAudio-synthesised tones — no asset downloads, no copied audio | Shipping their audio files (proprietary) | `useChime()`: oscillator + gain envelope, ~20 lines |
| **18-language UI incl. Hindi (420 KB)** | Full Hindi interface strings; ICU plurals | **Validating.** Hindi UI at scale is viable | Hindi-first UI | **Deeper:** our *teaching content* is Hindi-first, not just the chrome | Machine-translated teaching copy | Hindi strings authored in `hi.ts` with an `en` fallback |
| **Overlay excludes itself from capture** | `floatingButtonWindowToExcludeFromCaptures` | **Avoided by design** | The lesson: an assistant must not confuse itself with the workspace | We never capture, so the problem cannot occur. Coach panel and workspace are separate React trees | — | Architectural separation |
| **Sparkle auto-update, direct-to-provider keys** | Hourly signed update checks; publishable client keys in `Info.plist` | **Not relevant** | Nothing | — | Shipping any key, publishable or not | No keys of any kind |

### 7.3 Differentiation summary

HeyClicky helps users *interact with* their computers. AI Mitr teaches digital beginners to *understand
and operate* their computers independently, in Hindi, Hinglish and accessible voice-led instruction.

Concretely, five differences we can demonstrate in the three-minute video:

1. **It refuses to do the task.** There is no code path that completes a lesson step.
2. **Every step is verified** against real workspace state — including the typing and picking steps an
   external assistant can only trust (§7.1).
3. **Hindi-first teaching content**, not a translated shell.
4. **Zero permissions, zero keys, zero capture.** It runs in a browser tab and starts from a clean clone.
5. **It ends by measuring transfer** — an unaided challenge, then a statement of what the learner can
   now do alone.

---

## 8. The one core flow

We build **one** exceptional end-to-end experience. Not a platform.

**Primary demo scenario.** The learner says:

> "मुझे अपने सिलाई के काम के लिए पोस्टर बनाना सीखना है।"

AI Mitr understands, confirms, and teaches them to create a WhatsApp-shareable poster for their
tailoring business inside a simulated editor. **The learner clicks every control themselves.**

### Stage 1 — Welcome

Mitr greets, in Hindi, with subtitles:

> "नमस्ते! मैं मित्र हूँ। आप मुझसे अपनी भाषा में बोल सकते हैं। कंप्यूटर चलाना हो, पोस्टर बनाना हो या AI इस्तेमाल करना हो—हम धीरे-धीरे सब सीखेंगे। आज क्या सीखना चाहेंगे?"

Optional suggestion chips appear (poster / computer basics / AI). They are **never required** — the
learner can simply speak. A visible, explained mic button requests permission only on first press.

### Stage 2 — Understand the request

The learner speaks naturally. `IntentEngine` identifies `START_POSTER_LESSON`. Mitr confirms and frames
the learning:

> "बहुत बढ़िया! हम आपके सिलाई के काम के लिए एक पोस्टर बनाएँगे। मैं आपको एक-एक करके सिखाऊँगा। आप खुद करेंगे, मैं साथ हूँ।"

If confidence is below threshold, Mitr asks for confirmation instead of acting (§9.4).

### Stage 3 — Start the poster lesson

The simulated editor appears. Five steps:

| # | Step | Learner action | Verified by |
|---|---|---|---|
| 1 | Create a design | Click **नया डिज़ाइन** | `designCreated === true` |
| 2 | Choose a WhatsApp size | Click **WhatsApp (1080×1080)** | `size === 'whatsapp-square'` |
| 3 | Add shop name, services, phone | Fill three fields (sample data chips offered) | all three non-empty, phone ≥ 10 digits |
| 4 | Choose colours and font | Pick a theme and a font | `theme` and `font` both changed from default |
| 5 | Save / export | Click **पोस्टर सेव करें** | `exported === true` |

### Stage 4 — Contextual teaching (the loop)

At each step, strictly in this order:

1. Mitr speaks **one short instruction** (subtitled).
2. The **one** corresponding control is highlighted; everything else dims.
3. The learner performs the action.
4. The app **verifies** it against state.
5. Mitr confirms, says *why* it mattered, and moves on.

**The lesson is never completed automatically.** No timer advances a step. No fallback clicks for the
learner.

### Stage 5 — Recovery

If the learner clicks the wrong control or stalls:

| Trigger | Response |
|---|---|
| Wrong control clicked | Gentle redirect: "कोई बात नहीं। वो बटन अभी नहीं चाहिए। ये देखिए—" + re-highlight. Never "galat". |
| 15 s idle | Offer a hint (escalating: hint 1 → hint 2 → literal description of the control's position) |
| "समझ नहीं आया" | Re-explain in simpler words (a separate, shorter `simple` string per step) |
| "गलती हो गई" | Reassure, state current step, re-highlight |
| "वापस चलो" | Return to the previous step; **the lesson never restarts from zero** |

### Stage 6 — Independent practice

A second mini-challenge: *make a discount-offer poster.* Guidance is reduced to:
- The goal stated once.
- **No automatic highlighting.**
- Hints only if the learner asks ("मदद चाहिए" / hint button).
- Verification still runs, so success is real.

Entered automatically after step 5, or early via "अब मुझे खुद करने दो".

### Stage 7 — Completion

A clear completion screen showing:
- **What you made** — the poster preview.
- **Skills you learned** — size selection, adding content, styling, exporting.
- **What you can now do alone** — stated as capabilities, not steps.
- **A new challenge** to practise independently.

### Journey diagram

```mermaid
stateDiagram-v2
    [*] --> Welcome
    Welcome --> Listening: mic pressed / continuous on
    Listening --> Understanding: transcript final
    Understanding --> Confirming: confidence < threshold
    Understanding --> LessonIntro: intent START_POSTER_LESSON
    Confirming --> LessonIntro: "हाँ"
    Confirming --> Listening: "नहीं"
    LessonIntro --> Step_Create
    Step_Create --> Step_Size: verify ok
    Step_Size --> Step_Content: verify ok
    Step_Content --> Step_Style: verify ok
    Step_Style --> Step_Export: verify ok
    Step_Export --> Practice: verify ok
    Practice --> Completed: challenge verified
    Step_Size --> Step_Create: "वापस चलो"
    Step_Content --> Step_Size: "वापस चलो"
    Step_Style --> Step_Content: "वापस चलो"
    Step_Export --> Step_Style: "वापस चलो"
    Step_Create --> Recovering: wrong click / confused
    Step_Size --> Recovering: wrong click / confused
    Step_Content --> Recovering: wrong click / confused
    Step_Style --> Recovering: wrong click / confused
    Step_Export --> Recovering: wrong click / confused
    Recovering --> Step_Create: resume
    Recovering --> Step_Size: resume
    Recovering --> Step_Content: resume
    Recovering --> Step_Style: resume
    Recovering --> Step_Export: resume
    Step_Style --> Practice: "अब मुझे खुद करने दो"
    Completed --> [*]
```

---

## 9. Voice-first engineering

This is the most important technical section. AI Mitr is not a chatbot with a microphone button.

### 9.1 Voice input — `SpeechRecognition`

Browser-native `SpeechRecognition` (`webkitSpeechRecognition` in Chromium). **No API key.**

| Concern | Decision |
|---|---|
| Language | `lang = 'hi-IN'` by default; selectable `en-IN`. `hi-IN` handles Hinglish acceptably because Indian English words are common in Hindi speech. |
| Continuous vs single | **Both.** Default push-to-talk (`continuous = false`) because it is predictable for beginners and avoids a hot mic. A "हमेशा सुनो" toggle sets `continuous = true` for the natural-conversation demo moment. |
| Interim transcripts | `interimResults = true`. Shown greyed in the transcript strip so the learner sees they are being heard — critical reassurance for a first-time user. |
| Confidence | `event.results[i][0].confidence` when provided. **Not reliable across browsers** — often `0` on some Chromium builds. Treated as *one* signal; our own intent score is the primary gate. |
| `maxAlternatives` | Set to `3`; alternatives are fed to the intent matcher and the best-scoring one wins. Cheap accuracy gain for accented speech. |
| Permission | Requested **only** on first explicit mic press, after an on-screen explanation. Never on page load. |
| Auto-restart | On `onend` while in continuous mode, restart — but with a backoff counter, and stop after 3 consecutive `no-speech` errors to avoid a restart loop. |
| Stop on exit | `recognition.abort()` on lesson exit, tab hide (`visibilitychange`) and unmount. |

**Error handling matrix (all must be handled — no silent failures):**

| `error` | Meaning | UI response |
|---|---|---|
| `not-allowed` / `service-not-allowed` | Permission denied or blocked | Explain why the mic is needed; offer Demo Mode + text input; show how to re-enable |
| `no-speech` | Nothing heard | "मुझे कुछ सुनाई नहीं दिया। फिर से बोलिए?" |
| `audio-capture` | No microphone device | Explain; offer Demo Mode |
| `network` | Recognition service unreachable | **Important:** Chromium's recogniser is a network service. Explain honestly and switch to Demo Mode |
| `aborted` | We stopped it | No message |
| unsupported API | Firefox, some Safari | Demo Mode banner on load, before any failure |

### 9.2 Browser compatibility — stated honestly

| Browser | `SpeechRecognition` | `speechSynthesis` | Hindi voice | Our handling |
|---|---|---|---|---|
| Chrome / Edge (desktop) | Yes (`webkitSpeechRecognition`) | Yes | Usually a `hi-IN` voice; else fallback | **Primary target.** Full experience |
| Safari (macOS/iOS) | Partial, inconsistent | Yes | Often yes | Attempt; fall back on error |
| Firefox | **No** | Yes | Varies | Demo Mode + TTS still works |

**Two honest disclosures that go in the README and the deck, because judges will ask:**

1. **Chromium's `SpeechRecognition` sends audio to a Google speech service.** It requires no API key —
   that is the browser's own facility — but it is **not** on-device and **needs network**. We state this
   plainly rather than claiming "fully local." This is a browser behaviour we rely on, not an
   integration we built.
2. **`SpeechRecognition` requires a secure context.** `http://localhost:3000` **is** a secure context,
   so Docker on localhost works. `http://<LAN-IP>:3000` is **not**, and the mic will be blocked. The
   README must tell a judge to open **`http://localhost:3000`**. This is a real, submission-threatening
   trap and is handled by: the secure-context check in §9.6, and a visible banner.

### 9.3 Voice output — `speechSynthesis`

| Concern | Decision |
|---|---|
| Voice selection | On `voiceschanged`, pick the first voice matching `hi-IN`, else `hi`, else any `*-IN`, else default. Expose the chosen voice name in the UI so behaviour is never mysterious. |
| Rate | Default `0.95` (calm, teacherly). "धीरे बोलो" → step down by `0.15` to a floor of `0.6`. A slider also exists. |
| Pitch / volume | Pitch `1.0`; volume `1.0`. |
| Stop | `speechSynthesis.cancel()` on "रुको", on the Stop button, on any new utterance, and on unmount. |
| Repeat | `TutorEngine` retains the last utterance; "दोबारा बताओ" re-speaks it verbatim. |
| Barge-in | If recognition produces a final result while speaking, cancel TTS immediately, then act. Adopted from HeyClicky 1.0.22. |
| Subtitles | **Every** spoken line is also rendered as text. Non-negotiable: it is the accessibility guarantee and it saves the demo if audio fails in the recording. |
| Queue discipline | A single-utterance model: speaking a new line always cancels the previous. Prevents the classic pile-up where a learner hears three overlapping instructions. |

**Known platform quirk to code around:** on some browsers `speechSynthesis` will not speak until after a
user gesture. Our first utterance happens after the learner presses "शुरू करें" / the mic, so this is
satisfied naturally — but a guard logs a console warning if we ever try to speak before any gesture.

### 9.4 Intent engine — deterministic, keyless

No model. A scoring matcher over a fixed intent set.

**Pipeline:**

```
raw transcript (+ up to 3 alternatives)
  → normalise:  lowercase · trim · collapse whitespace
                strip Devanagari nukta (U+093C) and combining marks where safe
                map Devanagari digits → ASCII
                strip punctuation
  → tokenise on whitespace
  → for each Intent: score = Σ (weight of each matched keyword / synonym)
                     + bonus for a matched multi-word phrase
  → best, runnerUp = top two scores
  → decide (see gate below)
```

**Confidence gate — "never perform an uncertain action without confirmation":**

| Condition | Action |
|---|---|
| `best.score >= 2.0` **and** `best.score >= runnerUp.score * 1.5` | Execute the intent |
| `best.score >= 1.0` | **Ask to confirm:** "आपका मतलब है—पोस्टर बनाना सीखना है? हाँ या नहीं बोलिए।" |
| `best.score < 1.0` | Clarify: "मुझे ठीक से समझ नहीं आया। आप ये कह सकते हैं—'मुझे पोस्टर बनाना सिखाओ'।" + show chips |

**Required commands — recognition and routing (all ten, fully specified):**

| Learner says | Intent | Keywords / synonyms matched (indicative) | Routed to |
|---|---|---|---|
| "मुझे पोस्टर बनाना सिखाओ" | `START_POSTER_LESSON` | पोस्टर, poster, बनाना, सिखाओ, सीखना, banana, sikhao, डिज़ाइन | `lesson.start()` |
| "समझ नहीं आया" | `EXPLAIN_SIMPLER` | समझ, नहीं, आया, samajh, nahi, confuse, "fir se samjhao" | `tutor.explainSimpler(step)` → speaks `step.simple` |
| "धीरे बोलो" | `SLOW_DOWN` | धीरे, आराम, slow, dheere, "थोड़ा धीरे" | `tutor.setRate(rate - 0.15)` |
| "दोबारा बताओ" | `REPEAT` | दोबारा, फिर, repeat, dobara, phir, again | `tutor.repeatLast()` |
| "अब मुझे खुद करने दो" | `INDEPENDENT_PRACTICE` | खुद, अकेले, khud, myself, "मैं करूँगा", practice | `lesson.enterPractice()` |
| "वापस चलो" | `GO_BACK` | वापस, पीछे, back, wapas, peeche | `lesson.previousStep()` |
| "रुको" | `STOP_SPEAKING` | रुको, बस, चुप, stop, ruko, wait | `voice.cancel()` |
| "ये बटन क्या करता है?" | `EXPLAIN_CONTROL` | बटन, button, क्या, करता, kya, karta, "ये क्या है" | `tutor.explainTarget(currentTarget)` |
| "गलती हो गई" | `RECOVER` | गलती, galti, mistake, wrong, "गड़बड़" | `lesson.recover()` |
| "पोस्टर का font बदलना है" | `CHANGE_FONT` | font, फ़ॉन्ट, fonts, अक्षर, बदलना, badalna, change | `lesson.jumpToStep('style')` + highlight font control |

Plus `YES` (हाँ, haan, ok, ठीक) and `NO` (नहीं, nahi, no) for the confirmation gate.

**Mixed Hindi-English is handled by design,** not as a special case: the keyword table carries Devanagari,
Latin-transliterated and English spellings for the same concept in the same synonym list. "पोस्टर का font
बदलना है" matches `font` (English, as spoken) and `बदलना` (Devanagari) and scores decisively.

### 9.5 Indian speech handling

<!-- numbering note: the no-secret-key architecture follows as 9.6, Demo Mode as 9.7 -->

| Reality | Design response |
|---|---|
| Hindi | `hi-IN` recognition; Hindi-first content |
| Hinglish | Same synonym list carries all three spellings of each concept |
| Mixed technical vocabulary | English technical words (font, size, save, WhatsApp) are keywords **in their English form** because that is how they are spoken |
| Regional accents | `maxAlternatives = 3`, scored; keyword matching is far more accent-tolerant than exact-phrase matching |
| Imperfect pronunciation | Partial-token and synonym matching, not exact strings |
| Background noise | Low scores fall into the clarify branch rather than firing a wrong action |
| Low-confidence speech | Explicit confirm branch (§9.4) |
| Silence | `no-speech` → gentle re-prompt, max 3, then suggest the hint button |
| Interruptions | Barge-in cancels TTS immediately |

**Tone rules, enforced in copy review:** never shame the learner; never correct their accent; never say
"गलत". Unclear input is always *our* failure to hear ("मुझे सुनाई नहीं दिया"), never the learner's failure
to speak.

### 9.5 The no-secret-key architecture

**Hard requirement: the prototype starts and demonstrates its main flow with no OpenAI / Google / Gemini
or any other secret key.**

| Need | Keyed approach we rejected | What we do instead |
|---|---|---|
| Understand speech | Whisper / Google STT API | Browser `SpeechRecognition` |
| Understand intent | LLM | Deterministic weighted keyword matcher (§9.4) |
| Generate tutor replies | LLM | Authored Hindi/Hinglish response bank keyed by `(step, situation)` |
| Speak | ElevenLabs / cloud TTS | Browser `speechSynthesis` |
| Store progress | Database | `localStorage` |
| Highlight controls | Vision model | `data-mitr-target` + `getBoundingClientRect()` |

**We never pretend a model is connected.** A footer line states: *"AI Mitr Round 2 uses your browser's
own speech features and a rule-based teaching engine. No AI model API is connected."* The
`IntentEngine` interface is deliberately shaped so an LLM can be dropped in later:

```ts
export interface IntentRecogniser {
  recognise(transcript: string, alternatives?: string[]): IntentResult;
}
// RuleBasedRecogniser (Round 2)  |  future: LlmRecogniser — same interface, no caller changes.
```

### 9.6 Demo Mode — the fallback that must not become a chatbot

Triggered when: the API is absent (Firefox), permission is denied, `audio-capture`/`network` errors
occur, the page is not a secure context, or the learner presses "डेमो मोड".

Demo Mode provides:
- A panel of **selectable example utterances** in Hindi (the exact phrases from §9.4), each firing the
  same `IntentEngine` as real speech.
- A **text input** as a secondary path.
- **TTS still speaks**, and subtitles still show.
- The **full lesson, highlighting, verification, practice and completion flow is unchanged.**

**Why this is not a text chatbot:** the voice output, the spoken-instruction cadence, the highlight loop
and the hands-on editor all remain. Only the *input transducer* is substituted — and every substituted
utterance is a phrase a real learner would say, routed through the identical intent path. The mic is
still implemented and still used wherever the browser supports it.

A non-secure-context check runs on load:

```ts
const canUseMic = window.isSecureContext && 'webkitSpeechRecognition' in window;
```

If `isSecureContext` is false, the banner says: *"माइक के लिए `http://localhost:3000` पर खोलिए"* — turning
the submission-threatening trap of §9.2 into a guided instruction.

---

## 10. Interface and design direction

### 10.1 Design personality

Warm · premium · minimal · friendly · modern · accessible · calm · trustworthy.

Not a government portal. Not a school management system. Not a children's game. Not a generic AI chat UI.

Generous spacing, large type, clear hierarchy, obvious controls. Avoid clutter, gratuitous gradients,
card soup, tiny icons and long paragraphs.

### 10.2 Design tokens

| Token | Value | Rationale |
|---|---|---|
| `--mitr-ink` | `#2563EB` | The single accent. Adopted principle from §6.5.2: **one** colour carries all guidance, so "the blue thing" always means "where to act". |
| `--mitr-ink-glow` | `rgba(37,99,235,0.35)` | Soft halo on the highlight ring |
| `--mitr-success` | `#15803D` | Step verified |
| `--mitr-warm` | `#FDF8F3` | Page background — warm off-white, not clinical white |
| `--mitr-surface` | `#FFFFFF` | Cards and the editor canvas |
| `--mitr-text` | `#15171C` | Near-black; ≥ 7:1 on warm background |
| `--mitr-muted` | `#5B6472` | Secondary text; ≥ 4.5:1 |
| Base font size | `18px` | Beginner-legible by default, not 14px |
| Instruction size | `24px / 1.5` | The spoken line is the most important text on screen |
| Radius | `12px` cards, `9999px` pills | Soft, friendly |
| Spacing scale | 4 / 8 / 12 / 16 / 24 / 32 / 48 | Tailwind default |
| Type | System UI stack + `Noto Sans Devanagari` fallback | **No webfont download** — keeps the Docker image lean and the app offline-capable |

Devanagari at 18px+ matters: conjuncts and matras become unreadable at small sizes. This is an
accessibility decision, not a stylistic one.

### 10.3 Main learning screen layout

```
┌──────────────────────────────────────────────────────────────────────────┐
│  ◆ AI Mitr          [ हिंदी ▾ ]   [ नया सीखने वाला ]      [ डेमो मोड ]   │  ← identity bar
├────────────────────────────────┬─────────────────────────────────────────┤
│                                │                                         │
│   ┌──────────────────────┐     │   चरण 2 / 5  ●●○○○                      │  ← progress
│   │                      │     │   ┌───────────────────────────────┐     │
│   │   SIMULATED POSTER   │     │   │  ( ) voice orb                │     │
│   │       EDITOR         │     │   │  सुन रहा हूँ… / बोल रहा हूँ…     │     │  ← orb + state
│   │                      │     │   └───────────────────────────────┘     │
│   │  [ ring highlight ]  │     │                                         │
│   │   ← ONE control      │     │   ┌───────────────────────────────┐     │
│   │                      │     │   │ "अब WhatsApp साइज़ चुनिए।"      │     │  ← instruction
│   │   everything else    │     │   │  (subtitle, always visible)   │     │
│   │   dimmed             │     │   └───────────────────────────────┘     │
│   │                      │     │                                         │
│   │   ┌──────────────┐   │     │   ┌─ transcript ──────────────────┐     │
│   │   │ live preview │   │     │   │ आप: "WhatsApp वाला"  (interim) │     │  ← transcript
│   │   └──────────────┘   │     │   └───────────────────────────────┘     │
│   └──────────────────────┘     │                                         │
│                                │   [ 🔁 दोबारा ] [ 🐢 धीरे ] [ 💡 हिंट ]  │  ← controls
│                                │   [ ← वापस ]    [ 🙋 खुद करूँगा ]        │
└────────────────────────────────┴─────────────────────────────────────────┘
          ~62% width                          ~38% width
```

All twelve required elements are placed: identity, language selector, beginner indicator, voice orb,
listening/thinking/speaking state, spoken instruction + subtitles, the editor, the highlighted control,
step progress, and repeat / slow / hint / back / independent-practice controls.

**The workspace is visually dominant** (≈62% width, the only full-saturation area when a highlight is
active). The learner can never be confused about where to act: exactly one control is undimmed and
ringed at any time.

### 10.4 Interaction states — complete specification

| State | Visual | Implementation |
|---|---|---|
| Hover (interactive) | `translateY(-1px)`, shadow deepens, cursor pointer | Tailwind `hover:` |
| Active | `scale(0.98)`, shadow flattens | `active:` |
| Focus-visible | 3px `--mitr-ink` outline, 2px offset | `focus-visible:` — never removed |
| Disabled | 45% opacity, `cursor: not-allowed`, no hover | `disabled:` + `aria-disabled` |
| **Idle (mic)** | Static orb, soft ring | — |
| **Listening** | Orb pulses 1.4 s ease-in-out; amplitude ring; "सुन रहा हूँ…" | CSS `@keyframes` |
| **Thinking** | Three-dot shimmer, ~300 ms (deliberate: instant replies feel unreal and give no reading time) | CSS |
| **Speaking** | Orb emits slow concentric waves; subtitle types in | CSS + state |
| **Recognition error** | Orb turns amber, message + retry; **never red, never "error"** | state |
| **Mic permission** | Pre-prompt card explaining *why*, with "अनुमति दें" — the browser prompt only appears after this | state |
| **Loading** | Skeleton blocks on the editor, never a spinner over the whole page | — |
| **Highlight** | Dim mask over the editor + rounded cut-out; 3px ink ring with glow; 1.6 s pulse; label pill above-or-below by available space | `HighlightOverlay.tsx` |
| **Step verified** | Ring flashes green, check mark, success chime, ring fades | 600 ms transition |
| **Completion** | Full-panel celebration: poster, skills list, challenge | route-level |

**Highlight animation detail (adapted from §6.5.2, independently implemented):** `ring` hugs a single
control; `frame` (dashed, faint tint) marks a group of fields for step 3; `spotlight` dimming is applied
to the editor only, never the coach panel, so the instruction always stays readable.

**`prefers-reduced-motion`:** all pulses and waves become static rings with a colour change. Respected
via a media query, not JS.

### 10.5 Responsive behaviour

Desktop-first (the brief's priority), but functional below.

| Width | Layout |
|---|---|
| ≥ 1280px | Side-by-side as drawn. Target experience |
| 1024–1279px | Same, coach panel narrows to 340px |
| 768–1023px | Editor on top, coach panel below, both full width; instruction becomes sticky at the bottom |
| < 768px | Single column; sticky coach bar with orb + instruction + controls; editor scrolls |

Below 768px the highlight overlay recomputes on scroll (adopting HeyClicky's 1.1.7 "drawings scroll with
the page" lesson), so the ring stays on its control.

---

## 11. Technical architecture

### 11.1 Stack decisions and why

| Choice | Decision | Why **this** and not the alternative |
|---|---|---|
| Framework | **React 19** | The UI is a state machine with many derived views (highlight, progress, subtitles). Declarative re-render is the right tool. Team familiarity matters on a 1-day build. |
| Language | **TypeScript (strict)** | The decisive reason: `TargetId` as a union makes a lesson step pointing at a non-existent control a **compile error**. That single property removes the most likely demo-day failure. Worth the setup cost on its own. |
| Build | **Vite 7** | Chosen over Next.js deliberately. We need **no** SSR (speech APIs are client-only), **no** API routes (no backend), **no** image optimisation server. Next.js would add a Node runtime to the container for zero benefit and a slower, larger image. Vite gives a static `dist/` that nginx serves — the simplest possible Docker story, which directly protects requirements R3–R5. |
| Styling | **Tailwind CSS 4** | Design-token discipline and rapid iteration without naming 80 classes. Tokens from §10.2 as CSS variables. |
| State | **`useReducer` + Context** | Chosen over Redux/Zustand/XState. The lesson is *one* state machine; a single typed reducer with an explicit transition table is less code than any library and trivially debuggable. XState was genuinely tempting for §12 and rejected only on build-time grounds: a hand-rolled reducer over a declarative step array gets the same guarantees for this scope. |
| Speech | **Web Speech API** | The only keyless option. §9. |
| Data | **Local TypeScript modules** | Lesson, intents and copy are typed data, not JSON, so they typecheck. |
| Backend | **None** | Nothing in the flow needs a server. A backend would add a key, a port and a failure mode. |
| Tests | **Vitest** | Shares Vite's config and transform. Zero extra build setup. |
| Icons | **Inline SVG** | No icon-library dependency; ~8 icons needed. |

**Dependency budget:** `react`, `react-dom`, `tailwindcss`, `vite`, `typescript`, `vitest`. Nothing else
in production. Every added dependency is a risk to R6/R8 and image size.

### 11.2 Module architecture

```mermaid
flowchart TB
    subgraph Voice["Voice layer"]
        VI["useSpeechRecognition<br/>mic · lang · interim · errors"]
        VO["useSpeechSynthesis<br/>speak · cancel · rate · voice"]
    end
    subgraph Brain["Decision layer — pure, testable, no React"]
        IE["intentEngine.ts<br/>normalise → score → gate"]
        LE["lessonReducer.ts<br/>states · transitions · verify"]
        TE["tutorEngine.ts<br/>(step, situation) → line"]
    end
    subgraph Work["Workspace layer"]
        LW["PosterWorkspace.tsx<br/>simulated editor"]
        PS["posterReducer.ts<br/>the authoritative screen model"]
        HS["HighlightOverlay.tsx<br/>ring · frame · spotlight"]
    end
    subgraph Shell["Shell"]
        CP["CoachPanel.tsx<br/>orb · subtitle · transcript · controls"]
        PT["useProgress<br/>localStorage"]
        DM["DemoMode.tsx"]
        LM["languageManager.ts"]
    end

    VI -->|transcript| IE
    DM -->|utterance| IE
    IE -->|Intent| LE
    LE -->|step + situation| TE
    TE -->|line| VO
    TE -->|subtitle| CP
    LE -->|activeTargetId| HS
    LW -->|learner action| PS
    PS -->|state| LE
    LE -->|verify state| LE
    HS -.->|measures| LW
    LE --> PT
    LM --> TE
```

**Design rule that makes this testable:** the entire decision layer (`intentEngine`, `lessonReducer`,
`tutorEngine`) is pure TypeScript with **no React and no browser APIs**. It can be unit-tested headlessly
— which is what makes the 22 acceptance tests in §17 tractable in a one-day build.

### 11.3 Key type contracts

```ts
// ---- The control vocabulary. A lesson step naming anything else fails to compile.
export type TargetId =
  | 'new-design' | 'size-whatsapp' | 'size-a4' | 'size-story'
  | 'field-shopname' | 'field-services' | 'field-phone' | 'sample-fill'
  | 'theme-picker' | 'font-picker' | 'export-button';

// ---- The authoritative screen model. This IS "what is on screen".
export interface PosterState {
  designCreated: boolean;
  size: 'none' | 'whatsapp-square' | 'a4' | 'story';
  shopName: string;
  services: string;
  phone: string;
  theme: 'default' | 'saffron' | 'teal' | 'rose';
  font: 'default' | 'display' | 'rounded';
  exported: boolean;
}

// ---- A lesson step: declarative data, adopting REA pattern P2/P3 (§5.4).
export interface LessonStep {
  id: StepId;
  target: TargetId;                 // the ONE control to highlight
  gate: 'verify' | 'confirm';       // §7.1 — Round 2 poster lesson uses 'verify' only
  verify: (s: PosterState) => boolean;   // readiness, independent of the click
  say: string;                      // the spoken instruction (Hindi)
  simple: string;                   // the "समझ नहीं आया" re-explanation
  why: string;                      // spoken after success — builds transferable understanding
  hints: [string, string, string];  // escalating
}

export type LessonPhase =
  | { kind: 'welcome' }
  | { kind: 'listening' }
  | { kind: 'understanding'; transcript: string }
  | { kind: 'confirming'; intent: Intent }
  | { kind: 'intro' }
  | { kind: 'guided'; stepIndex: number }
  | { kind: 'recovering'; stepIndex: number; reason: RecoveryReason }
  | { kind: 'practice'; challengeDone: boolean }
  | { kind: 'completed' };
```

`LessonPhase` as a **discriminated union** is the direct answer to the brief's "avoid fragile logic based
on dozens of unrelated booleans": there is exactly one phase at a time, and impossible combinations
cannot be represented.

### 11.4 The highlight system

```ts
// Measure the real control. No coordinates are ever authored by hand.
function useTargetRect(id: TargetId | null): DOMRect | null {
  // querySelector(`[data-mitr-target="${id}"]`)
  // re-measure on: mount, id change, window resize, scroll (passive),
  //                and ResizeObserver on the workspace
}
```

The overlay renders an SVG `<mask>`: a full-bleed dim rect with a rounded-rect cut-out at the measured
box, plus the ring and the label pill. Pointer events pass through the cut-out only — a quiet but real
safeguard: **the learner physically cannot click a dimmed control**, so wrong-click recovery is rare by
construction, and the one undimmed control is unmistakable.

Radius heuristic adopted from §6.5.2: a wide, short control (`w > 2.5h && h < 60px`) is drawn as a pill
(`r = h/2`); anything else gets `r = 12px`.

### 11.5 Data and persistence

| Question | Decision |
|---|---|
| `localStorage` for progress? | **Yes, justified.** One key, `aimitr.progress.v1`, holding `{ stepIndex, practiceDone, rate, lang }`. During a live demo, an accidental reload must not restart the lesson — that is a real presentation risk, and this is a ~15-line mitigation. A visible "फिर से शुरू करें" clears it. |
| Accounts / auth / database? | **No.** Nothing in the flow needs identity. Adding any of them would introduce a key or a service and break R6/R8. |
| Poster data | **Sample data only**, offered as one-tap chips (e.g. "शर्मा टेलर्स", "सिलाई, अल्टरेशन, ब्लाउज़", "98XXXXXX10"). No real personal information, and the phone sample is visibly masked. |
| Voice data | **Never stored.** Transcripts live in React state only, and are dropped on step change. Nothing is persisted or transmitted by us. |

---

## 12. Lesson state machine

### 12.1 Transition table

`P` = current `PosterState`. A row fires only when its guard holds.

| From | Event | Guard | To | Side effect |
|---|---|---|---|---|
| `welcome` | `MIC_PRESSED` | — | `listening` | start recognition |
| `welcome` | `DEMO_UTTERANCE` | — | `understanding` | — |
| `listening` | `TRANSCRIPT_FINAL` | — | `understanding` | stop recognition |
| `listening` | `RECOGNITION_ERROR` | — | `welcome` | message; offer Demo Mode |
| `understanding` | `INTENT` | `START_POSTER_LESSON`, score ≥ 2.0 | `intro` | speak confirmation |
| `understanding` | `INTENT` | score 1.0–2.0 | `confirming` | ask to confirm |
| `understanding` | `INTENT` | score < 1.0 | `listening` | clarify + chips |
| `confirming` | `INTENT` | `YES` | `intro` | — |
| `confirming` | `INTENT` | `NO` | `listening` | "फिर से बोलिए" |
| `intro` | `SPEECH_DONE` | — | `guided{0}` | highlight step 0 target |
| `guided{i}` | `POSTER_CHANGED` | `steps[i].verify(P)` | `guided{i+1}` or `practice` if `i == 4` | chime; speak `why`; then next `say` |
| `guided{i}` | `POSTER_CHANGED` | `!verify(P)` | `guided{i}` | no advance (silently ignored) |
| `guided{i}` | `WRONG_TARGET_CLICK` | — | `recovering{i, wrongClick}` | gentle redirect |
| `guided{i}` | `IDLE_15S` | — | `guided{i}` | offer hint (escalating) |
| `guided{i}` | `INTENT EXPLAIN_SIMPLER` | — | `guided{i}` | speak `steps[i].simple` |
| `guided{i}` | `INTENT REPEAT` | — | `guided{i}` | re-speak last line |
| `guided{i}` | `INTENT SLOW_DOWN` | — | `guided{i}` | `rate -= 0.15` (floor 0.6); re-speak |
| `guided{i}` | `INTENT STOP_SPEAKING` | — | `guided{i}` | `cancel()` |
| `guided{i}` | `INTENT EXPLAIN_CONTROL` | — | `guided{i}` | speak `targetHelp[steps[i].target]` |
| `guided{i}` | `INTENT GO_BACK` | `i > 0` | `guided{i-1}` | re-highlight |
| `guided{i}` | `INTENT GO_BACK` | `i == 0` | `guided{0}` | "ये पहला चरण है" |
| `guided{i}` | `INTENT RECOVER` | — | `recovering{i, confused}` | reassure |
| `guided{i}` | `INTENT CHANGE_FONT` | — | `guided{3}` | jump to style step, highlight font |
| `guided{i}` | `INTENT INDEPENDENT_PRACTICE` | — | `practice` | reduce guidance |
| `recovering{i,_}` | `RESUME` / any speech | — | `guided{i}` | re-highlight step `i` |
| `practice` | `CHALLENGE_VERIFIED` | predicate holds | `completed` | celebrate |
| `practice` | `INTENT` hint request | — | `practice` | one hint only |
| `completed` | `RESTART` | — | `welcome` | reset both reducers |

**Fallback behaviour, stated explicitly:**
- Any unmapped `(phase, event)` pair is a **no-op** and logs a dev warning. The machine can never enter
  an undefined state.
- `recovering` **never** resets `stepIndex`. The brief's "do not restart the entire lesson" is enforced
  structurally: no transition into `recovering` or out of it changes `i`.
- A step can never be skipped: the only path to `guided{i+1}` requires `steps[i].verify(P) === true`.

### 12.2 The five steps, fully specified

| i | `id` | `target` | `verify(P)` | `say` (spoken Hindi) |
|---|---|---|---|---|
| 0 | `create` | `new-design` | `P.designCreated` | "सबसे पहले, 'नया डिज़ाइन' पर क्लिक कीजिए।" |
| 1 | `size` | `size-whatsapp` | `P.size === 'whatsapp-square'` | "अब WhatsApp के लिए चौकोर साइज़ चुनिए—इससे पोस्टर WhatsApp पर पूरा दिखेगा।" |
| 2 | `content` | `field-shopname` (frame covers all three) | `P.shopName && P.services && P.phone.replace(/\D/g,'').length >= 10` | "अब अपनी दुकान का नाम, काम और फ़ोन नंबर भरिए। नीचे दिए नमूने भी इस्तेमाल कर सकते हैं।" |
| 3 | `style` | `theme-picker` | `P.theme !== 'default' && P.font !== 'default'` | "अब रंग और अक्षर चुनिए। जो आपको अच्छा लगे।" |
| 4 | `export` | `export-button` | `P.exported` | "बहुत बढ़िया! अब 'पोस्टर सेव करें' पर क्लिक कीजिए।" |

Note step 2 and step 3 — the two steps HeyClicky's own API would have had to gate with `waitForUser()`.
Here they carry real predicates. That is §7.1 made concrete.

Each step also carries `simple`, `why` and three escalating `hints`, authored in Hindi. `why` is what
converts doing into learning: after step 1, "चौकोर साइज़ इसलिए, क्योंकि WhatsApp पर चौकोर तस्वीर पूरी दिखती
है" — the transferable fact, not just the click.

### 12.3 Independent practice predicate

Challenge: *"अब खुद एक छूट वाला पोस्टर बनाइए — नया डिज़ाइन, WhatsApp साइज़, और 'छूट' शब्द लिखिए।"*

```ts
const challengeDone = (p: PosterState) =>
  p.designCreated &&
  p.size === 'whatsapp-square' &&
  /छूट|discount|offer|ऑफ़र/i.test(p.services + ' ' + p.shopName) &&
  p.exported;
```

No highlighting. Hints only on request. Verification is still genuine — so passing means the learner
really can do it unaided, which is the success metric from §4.5.

---

## 13. Other learning paths

A preview of the broader vision, which must **not** distract from the one complete lesson.

| Path | Status in Round 2 |
|---|---|
| पोस्टर और वीडियो बनाना (Create posters and videos) | **Available** — the built lesson |
| कंप्यूटर की बुनियादी बातें (Computer basics) | Future |
| इंटरनेट और ब्राउज़िंग (Internet and browsing) | Future |
| AI और ChatGPT सीखें (Learn AI and ChatGPT) | Future |
| वेबसाइट बनाना (Build a website) | Future |
| डिजिटल फ़ॉर्म और सेवाएँ (Digital forms and services) | Future |
| ऑनलाइन सुरक्षा (Online safety) | Future |

**Honesty requirements, non-negotiable:**
- Future cards are visually distinct: muted, no accent colour, a clear "आने वाला" badge.
- They are **genuinely non-interactive**: `disabled` + `aria-disabled="true"`, no hover lift, no cursor
  pointer.
- Clicking (or activating by keyboard) says, in voice and text: "ये पाठ अभी तैयार हो रहा है। आज हम
  पोस्टर बनाना सीखेंगे।" — then returns focus to the live lesson.
- **No dead buttons and no fake lessons.** This directly serves test T22 and protects credibility with
  judges, who will click them.

---

## 14. Safety, privacy and accessibility

### 14.1 Safety

| Rule | Implementation |
|---|---|
| Never request passwords or OTPs | No such field exists anywhere in the app |
| Never submit financial or sensitive forms | No network submission of any kind |
| Sample details only | One-tap sample chips; phone sample visibly masked (`98XXXXXX10`) |
| Mic permission only when needed | Requested on first explicit press, after an explanation card |
| Explain mic usage clearly | Pre-prompt card states what is heard, by whom, and that nothing is stored |
| Do not silently record or store voice | Transcripts in React state only; dropped on step change; nothing persisted or sent by us |
| Stop listening on exit | `abort()` on lesson exit, `visibilitychange` to hidden, and unmount |
| No screen capture | `getDisplayMedia` is never called. **Round 2 uses a controlled simulated workspace, not real OS control** — per the brief |
| Future screen inspection | Would require explicit, revocable, per-session permission and a plain statement of what is read. Out of scope for Round 2 and recorded as such |
| Don't punish mistakes | No scores, no failure states, no red. Wrong clicks produce a redirect, not a correction |

**Honest disclosure we must make, and will:** Chromium's `SpeechRecognition` transmits audio to a Google
speech service (§9.2). *We* store nothing and send nothing, but we will not let a reader believe the
audio never leaves the machine. This appears in the README, the privacy note in-app, and the deck's
dependency slide.

### 14.2 Accessibility

| Requirement | Implementation |
|---|---|
| Captions for all speech | Every utterance is rendered as a subtitle. No audio-only information anywhere |
| Keyboard accessible | All controls are real `<button>` / `<input>` elements, logical tab order, visible `focus-visible` ring. The full lesson is completable with keyboard only |
| Large readable text | 18px base, 24px instructions, Devanagari-safe sizing (§10.2) |
| Contrast | Body ≥ 7:1, secondary ≥ 4.5:1, ink on white ≥ 4.5:1. Verified, not assumed |
| Screen-reader support | `aria-live="polite"` on the instruction region so each new instruction is announced; `aria-live="assertive"` on errors; orb state exposed via `aria-label` |
| Reduced motion | `prefers-reduced-motion` removes pulses and waves |
| Not colour-alone | The highlight carries a ring **and** a label pill **and** dimming — three redundant cues |
| Target size | All interactive controls ≥ 44×44px |
| Language attributes | `lang="hi"` on Hindi text so screen readers use the right voice |

---

## 15. Project structure and code quality

### 15.1 Folder structure

```
ai-mitr/
├── docker-compose.yml
├── Dockerfile
├── nginx.conf
├── .dockerignore
├── .gitignore
├── .env.example
├── README.md
├── AI_MITR_BUILD_PLAN.md          # this document
├── LICENSE
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.ts
├── public/
│   └── favicon.svg
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── index.css                   # tokens + Tailwind layers
    ├── components/
    │   ├── IdentityBar.tsx
    │   ├── CoachPanel.tsx
    │   ├── VoiceOrb.tsx
    │   ├── InstructionSubtitle.tsx
    │   ├── TranscriptStrip.tsx
    │   ├── TutorControls.tsx        # repeat · slow · hint · back · practice
    │   ├── StepProgress.tsx
    │   ├── HighlightOverlay.tsx
    │   ├── DemoModePanel.tsx
    │   ├── MicPermissionCard.tsx
    │   ├── LearningPathsPreview.tsx
    │   ├── CompletionScreen.tsx
    │   └── workspace/
    │       ├── PosterWorkspace.tsx
    │       ├── SizePicker.tsx
    │       ├── ContentFields.tsx
    │       ├── StylePicker.tsx
    │       └── PosterPreview.tsx
    ├── hooks/
    │   ├── useSpeechRecognition.ts
    │   ├── useSpeechSynthesis.ts
    │   ├── useTargetRect.ts
    │   ├── useProgress.ts
    │   ├── useIdleTimer.ts
    │   └── useChime.ts
    ├── engine/                      # pure, no React, no browser APIs
    │   ├── intentEngine.ts
    │   ├── intentTable.ts
    │   ├── normalise.ts
    │   ├── lessonReducer.ts
    │   ├── posterReducer.ts
    │   └── tutorEngine.ts
    ├── content/
    │   ├── posterLesson.ts          # the 5 LessonSteps
    │   ├── practiceChallenge.ts
    │   ├── targetHelp.ts            # TargetId → explanation
    │   ├── responses.hi.ts
    │   ├── responses.en.ts
    │   └── sampleData.ts
    ├── types/
    │   └── index.ts
    └── __tests__/
        ├── intentEngine.test.ts
        ├── lessonReducer.test.ts
        ├── posterReducer.test.ts
        └── normalise.test.ts
```

### 15.2 Code quality rules

- **Strict TypeScript.** No `any`. `TargetId` and `StepId` are unions, never `string`.
- **The engine layer imports nothing from React or `window`.** Enforced by review; it is what makes the
  tests fast and the logic debuggable.
- **One source of truth per concept.** Lesson content only in `content/`. Tokens only in `index.css`.
- **No component over ~150 lines.** If it grows, it is doing two jobs.
- **Every user-facing string lives in `content/`,** never inline in JSX, so tone can be reviewed in one
  pass against §4.3.
- **No dead code, no commented-out blocks, no TODO-shaped features.** A judge reading the repo should
  find nothing that looks abandoned.

### 15.3 Line-count estimate

| Area | Est. lines |
|---|---|
| Engine (intent, lesson, poster, tutor, normalise) | ~620 |
| Hooks (speech ×2, target rect, progress, idle, chime) | ~380 |
| Workspace components | ~430 |
| Coach panel, orb, subtitle, transcript, controls, progress | ~360 |
| Highlight overlay | ~150 |
| Demo mode, mic card, paths preview, completion | ~260 |
| Content (lesson, responses, help, samples) | ~330 |
| Types | ~90 |
| Tests | ~290 |
| Config (Docker, nginx, vite, tailwind, tsconfig) | ~140 |
| **Total original** | **≈ 3,050** |

Comfortably past the ~300-line minimum **without padding**. The requirement is a floor, not a target;
nothing is added for its own sake.

---

## 16. Docker and GitHub submission plan

This is a critical judging requirement and the single most common cause of an otherwise strong
submission failing.

### 16.1 Repository

- Public GitHub repo, e.g. `ai-mitr`.
- `main` branch, MIT licence, clean history.
- README is the landing experience (§16.4).
- No `.env` committed. No `node_modules`. No `dist`.

### 16.2 Docker

**Strategy: multi-stage build → static assets → nginx.** The app has no server-side logic, so shipping a
Node runtime would be pure overhead and extra risk.

`Dockerfile`:

```dockerfile
# ---- build ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build          # → /app/dist

# ---- serve ----
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
  CMD wget -q --spider http://127.0.0.1:3000/ || exit 1
CMD ["nginx", "-g", "daemon off;"]
```

`nginx.conf`:

```nginx
server {
    listen 3000;                 # binds 0.0.0.0:3000 by default
    server_name _;
    root /usr/share/nginx/html;
    index index.html;
    location / {
        try_files $uri $uri/ /index.html;   # SPA fallback
    }
}
```

`docker-compose.yml`:

```yaml
services:
  ai-mitr:
    build: .
    container_name: ai-mitr
    ports:
      - "3000:3000"
    restart: unless-stopped
```

**Why each detail matters:**

| Detail | Reason |
|---|---|
| `listen 3000` | Requirement R4 asks for port 3000 preferably. nginx binds all interfaces by default, satisfying the `0.0.0.0` requirement — we do **not** need `listen 0.0.0.0:3000`, but it is equivalent and harmless |
| `try_files … /index.html` | Without it, a reload on any path 404s. This is the classic "the port shows nginx's page, not the app" failure (R5) |
| `COPY --from=build /app/dist` into nginx root | Guarantees the exposed port serves **our** app, not nginx's default page (R5) |
| `npm ci` with a committed lockfile | Reproducible from a clean clone (R11) |
| No `environment:` block, no `env_file:` | Proves R6/R8: there is nothing to configure |
| No database service | R6 — nothing to provision |
| `HEALTHCHECK` | Makes "is it actually up?" objective rather than a guess |

`.dockerignore`:

```
node_modules
dist
.git
.github
*.md
!README.md
.env
.env.*
!.env.example
coverage
.DS_Store
```

`.gitignore`:

```
node_modules
dist
coverage
.env
.env.local
.DS_Store
*.log
```

### 16.3 `.env.example`

The app needs **no** environment variables. The file exists to document optional future services and to
satisfy R7 explicitly:

```dotenv
# AI Mitr runs fully without any of these.
# The app starts and completes its entire demo with NO .env file present.
# These are placeholders for OPTIONAL future enhancements only.

# Optional: a future LLM-backed intent engine (Round 2 uses a rule-based engine)
# VITE_LLM_API_KEY=your_key_here

# Optional: a future cloud TTS voice (Round 2 uses the browser's speechSynthesis)
# VITE_TTS_API_KEY=your_key_here

# Optional: anonymous usage analytics (not implemented in Round 2)
# VITE_ANALYTICS_KEY=your_key_here
```

### 16.4 README outline

1. **AI Mitr** — one-line pitch + a screenshot/GIF of the highlight-and-verify loop.
2. **Run it** (the first thing a judge sees):
   ```bash
   git clone <repo> && cd ai-mitr
   docker compose up --build
   # then open http://localhost:3000
   ```
3. **⚠️ Open `http://localhost:3000`, not a LAN IP** — the microphone needs a secure context. One short
   paragraph explaining it, because this determines whether a judge experiences the voice demo at all.
4. **Browser support** — Chrome/Edge for full voice; Firefox/Safari get Demo Mode automatically.
5. **No API keys required** — stated plainly, with why.
6. **Try these spoken phrases** — the ten commands from §9.4, copy-pasteable, with Devanagari + a
   transliteration.
7. **Local development** — `npm install && npm run dev`.
8. **Architecture** — the §11.2 diagram and a short module tour.
9. **What is real and what is simulated** — honest statement: real microphone and real speech
   recognition where supported; a simulated poster editor, not Canva; a rule-based teaching engine, not
   a connected LLM.
10. **Privacy** — nothing stored, nothing sent by us, plus the Chromium/Google STT disclosure.
11. **Accessibility** — captions, keyboard, contrast.
12. **Testing** — `npm test`, plus the clean-clone checklist.
13. **Licence** — MIT.

### 16.5 Optional live link

The build output is a static `dist/`, so it deploys unchanged to any static host (Vercel, Netlify,
GitHub Pages, Cloudflare Pages). HTTPS gives a secure context, so the microphone works without the
localhost caveat. **No architectural change is required** — this satisfies the brief's "build so the
live link can be added without changing the core architecture." Treated as a bonus, attempted only after
§17.3 passes.

---

## 17. Testing and acceptance criteria

### 17.1 Acceptance tests

| # | Test | Expected behaviour | How to verify |
|---|---|---|---|
| T1 | Starts with no env vars | App loads fully; no console error about config | `rm -f .env; docker compose up --build`; open `localhost:3000` |
| T2 | Main screen renders | Identity bar, orb, instruction, editor area, paths preview all visible | Visual + `document.querySelector` smoke check |
| T3 | Mic permission can be requested | First mic press shows our explanation card, then the browser prompt | Chrome with permissions reset |
| T4 | Hindi speech recognised | Saying "मुझे पोस्टर बनाना सिखाओ" starts the lesson | Manual, Chrome, `hi-IN` |
| T5 | English/Hinglish fallback | "teach me to make a poster" and "poster banana sikhao" both start the lesson | Unit test on `intentEngine` + manual |
| T6 | Transcript displayed | Interim text appears greyed while speaking; final text settles | Visual |
| T7 | Tutor speaks | Each step's instruction is audible **and** subtitled | Manual + subtitle assertion |
| T8 | Interruption stops speech | Saying "रुको" or pressing Stop halts TTS within ~200 ms | Manual |
| T9 | Repeat and slow work | "दोबारा बताओ" re-speaks verbatim; "धीरे बोलो" lowers rate and re-speaks | Manual + unit test on `tutorEngine` rate clamp |
| T10 | Unclear speech triggers clarification | A low-scoring utterance ("mmm hello") produces the clarify prompt, **never** an action | Unit test: score < 1.0 → `CLARIFY` |
| T11 | Steps advance only after the required action | For each i, firing unrelated state changes does not advance | Unit test per step: `verify(partialState) === false` |
| T12 | Highlight matches the current step | `activeTargetId === steps[i].target` always; exactly one ring on screen | Unit test + visual |
| T13 | Poster preview updates | Typing a shop name / changing theme updates the preview immediately | Manual + reducer test |
| T14 | Back navigation works | "वापस चलो" at step 3 returns to step 2 and re-highlights; at step 0 it says so and stays | Reducer test |
| T15 | Wrong actions recoverable | Clicking a non-target control gives a gentle redirect; `stepIndex` unchanged | Reducer test asserting `i` is stable |
| T16 | Independent practice works | After step 5 (or on "अब मुझे खुद करने दो") guidance drops, no auto-highlight, challenge still verified | Manual + predicate test |
| T17 | Completion screen appears | Challenge verified → completion with poster, skills, capabilities, next challenge | Manual |
| T18 | Demo mode works without mic | In Firefox, or with permission denied, the example-utterance panel appears and the **full** lesson completes | Manual in Firefox |
| T19 | Responsive layout | Usable at 1440, 1024, 820 and 390px wide; no horizontal scroll; ring stays on its control after scrolling | DevTools device toolbar |
| T20 | **Docker serves the actual app** | `localhost:3000` shows AI Mitr, **not** the nginx welcome page; a deep-link reload still works | §17.3 |
| T21 | **No secret key required** | `grep -ri "api[_-]key" src/` finds only `.env.example` comments; app works with no `.env` | grep + T1 |
| T22 | No dead buttons or broken navigation | Every button either acts or is explicitly `disabled` + `aria-disabled` with a spoken explanation | Click/keyboard-activate every control |

### 17.2 Unit test focus

The pure engine layer carries the test weight:

- `normalise.ts` — Devanagari nukta stripping, digit mapping, whitespace.
- `intentEngine.ts` — all ten commands plus YES/NO; the three confidence branches; the mixed-script case
  "पोस्टर का font बदलना है"; adversarial input (empty, noise, a single stopword).
- `lessonReducer.ts` — every row of the §12.1 table; the invariant that `recovering` never changes
  `stepIndex`; the invariant that no step is skippable.
- `posterReducer.ts` — each mutation; each step's `verify` against both satisfying and non-satisfying
  states.

### 17.3 Clean-clone Docker checklist — must actually be executed

> **A working local dev server proves nothing about Docker.** This checklist is run from a *fresh
> directory*, against the *public* repo, before submission. It is the last gate in §20 Phase 8.

```bash
# 1. Fresh directory, nothing cached from development
cd $(mktemp -d)

# 2. Clone the PUBLIC url (not a local path, not an SSH remote you alone can reach)
git clone https://github.com/<user>/ai-mitr.git
cd ai-mitr

# 3. Prove no secrets exist
ls -la | grep -E '^\.env$' && echo "FAIL: .env committed" || echo "OK: no .env"
test -f .env.example && echo "OK: .env.example present"

# 4. One command
docker compose up --build

# 5. In another shell — is it actually serving OUR app?
curl -s http://localhost:3000 | grep -qi "mitr" \
  && echo "OK: app HTML served" || echo "FAIL: not our app"
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000        # expect 200
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/foo    # expect 200 (SPA fallback)
docker inspect --format='{{.State.Health.Status}}' ai-mitr            # expect healthy
```

**Manual gate, in a browser, after the above:**

| ✓ | Check |
|---|---|
| ☐ `http://localhost:3000` shows the AI Mitr interface, not an nginx default page |
| ☐ No console errors on load |
| ☐ Mic press shows the explanation card, then the browser prompt |
| ☐ Speaking the Hindi phrase starts the lesson (Chrome) |
| ☐ All five steps complete, each gated on a real action |
| ☐ Independent practice and completion screen reached |
| ☐ Reload mid-lesson resumes rather than resetting |
| ☐ Demo Mode completes the full lesson in Firefox |
| ☐ `docker compose down` then `up` again works from scratch |
| ☐ Repo is public in a logged-out browser window |

**Explicitly tested failure modes:** no `.env`; mic permission denied; a browser with no
`SpeechRecognition`; offline (recognition fails → Demo Mode; the rest of the app still works); a deep
link reload; a second `docker compose up` with no cache.

---

## 18. Three-minute YouTube demo plan

Maximum three minutes. Shows the product **working** — not slides, not an architecture tour.

### 18.1 Timeline

| Time | On screen | Voiceover |
|---|---|---|
| 0:00–0:15 | A hand holding a phone, then a laptop; a shopkeeper's hesitation at an English UI | "In India, millions have a computer but still ask someone else to make a poster, fill a form, or use AI. The gap isn't the device. It's that nobody taught them." |
| 0:15–0:25 | AI Mitr loads. Mitr greets in Hindi, subtitles on | "This is AI Mitr — *mitr* means friend. It teaches, in your own language, by voice." |
| 0:25–0:45 | Learner presses the mic and speaks: "मुझे अपने सिलाई के काम के लिए पोस्टर बनाना सीखना है।" Transcript appears live | "She speaks naturally. Hindi, Hinglish, whatever is comfortable." |
| 0:45–0:55 | Mitr confirms the goal and explains what they'll learn; the editor opens | "Mitr confirms what it understood, then opens a workspace — and tells her *she* will be doing this." |
| 0:55–1:30 | Steps 1–2. The screen dims, **one** control rings. She clicks. A chime; Mitr explains *why* square size suits WhatsApp | "One instruction. One highlighted control. She clicks it herself — and Mitr explains why, so the next time she already knows." |
| 1:30–1:50 | Step 3: she fills shop name, services, phone; the poster preview fills in live | "This step is typing. An assistant watching from outside your apps can't tell when typing is finished — it has to ask you to say 'continue.' AI Mitr owns this workspace, so it actually checks." |
| 1:50–2:05 | **Recovery beat:** she clicks the wrong thing; Mitr redirects warmly. Then she says "दोबारा बताओ" and Mitr repeats | "Mistakes aren't failures. Nothing restarts. And she can always ask Mitr to repeat, or slow down." |
| 2:05–2:20 | Step 4–5: theme + font picked, poster exported. The finished tailoring poster | "Four minutes in, she has a poster she made herself." |
| 2:20–2:45 | She says "अब मुझे खुद करने दो". Highlights disappear. She completes a second poster unaided | "Then the help goes away. This is the part that matters — doing it alone." |
| 2:45–3:00 | Completion screen: what she made, skills learned, what she can now do alone | "AI Mitr doesn't do your work. It makes sure you never need to ask again." |

### 18.2 Recording checklist

| ☐ | Item |
|---|---|
| ☐ Chrome, fresh profile, mic permission **not** yet granted (so the real prompt is shown) |
| ☐ Run against the **Docker** build on `http://localhost:3000`, not the dev server — proves R3/R5 on camera |
| ☐ 1920×1080, browser zoom 110% so Devanagari is legible after compression |
| ☐ Clean desktop, no notifications, Do Not Disturb on |
| ☐ Quiet room; external mic if available; test `hi-IN` recognition beforehand |
| ☐ Subtitles visible in every frame where Mitr speaks (saves the video if audio is poor) |
| ☐ Rehearse the ten utterances; keep the best single take |
| ☐ Include **one** genuine wrong click — unscripted-looking recovery is the most persuasive 10 seconds |
| ☐ Show the finished poster full-screen for ≥ 2 s |
| ☐ Total ≤ 3:00. Cut the problem framing before cutting the working product |
| ☐ Upload public/unlisted; title, description, and the repo link in the description |
| ☐ Watch it once end-to-end on a phone before submitting |

**Do not** spend video time on architecture, the stack, or REA. The repo and the deck carry that.

---

## 19. Pitch deck plan

A concise PDF. **All key information as selectable text** — judges read the words, so nothing essential
may live only inside an image.

| # | Slide | Content |
|---|---|---|
| 1 | Title | AI Mitr — *your friend in learning the digital world*. Voice-first digital learning for India. Theme: Inclusive Education. Team, repo link, demo link |
| 2 | **Problem** | Device access has outrun digital confidence. Beginners depend on family, shopkeepers and cybercafes for basic tasks. Each favour deepens dependency. Framed as a *teaching* gap, not a literacy deficit |
| 3 | **Solution: AI Mitr** | Speak naturally in Hindi/Hinglish → Mitr teaches you to do the task yourself, step by verified step, in a safe simulated workspace. **Show me → Do it with me → Let me try → Teach me to do it alone** |
| 4 | **Target users** | First-time users; low-confidence beginners; Hindi-speaking learners in smaller towns; small-shop owners. Stated respectfully: capable adults who were never taught patiently |
| 5 | **Reach and pilot** | *Clearly labelled as assumptions and proposed targets, not results.* Hundreds of millions of Indians are internet users with limited digital-task confidence — we deliberately do not claim a precise TAM we cannot defend. **Proposed pilot: ~100 learners**; **target ≥ 70%** complete three everyday digital tasks independently after guided lessons; **target ≥ 60%** repeat them successfully after two weeks. *These are Round 1 proposed targets. No pilot has been run.* |
| 6 | **Core user journey** | The seven stages with one screenshot of the highlight-and-verify loop, captioned in text |
| 7 | **How the voice technology works** | Browser `SpeechRecognition` (`hi-IN`) → normalise → deterministic intent engine (10 commands) → lesson state machine → authored Hindi responses → `speechSynthesis`. **No API key. No model connected — stated plainly.** |
| 8 | **Dependencies and fallback strategy** | The mandated risk slide — see §19.1 |
| 9 | **Privacy and accessibility** | No accounts, no database, no screen capture, no OS permissions, no stored voice. Captions for all speech, keyboard-complete, high contrast, large Devanagari-safe type. Plus the honest Chromium/Google STT disclosure |
| 10 | **Differentiation** | The §7.3 table. Centrepiece: *the two steps an external assistant can only take on trust, AI Mitr verifies* — with the evidence that this is a real documented limitation of a shipped competitor |
| 11 | **Impact and measurable outcomes** | Primary metric is **repeatability without help**, not completion. How we'd measure it: unaided-challenge pass rate, 2-week retention re-test, lessons completed per learner, drop-off per step |
| 12 | **Launch plan** | See §19.2 |

### 19.1 Dependencies and what happens if they fail (mandated)

| Dependency | What it does | If it becomes expensive, unavailable or unreliable |
|---|---|---|
| Browser `SpeechRecognition` | Speech → text | **Already mitigated.** Demo Mode + text input ships in Round 2 and completes the whole lesson. Firefox users get it automatically |
| Chromium's underlying Google speech service | Powers that recognition; needs network | Same fallback. Longer term: an on-device model (Whisper via WASM / Web Speech on-device) — a pluggable swap behind `IntentRecogniser` |
| Browser `speechSynthesis` | Text → speech | Subtitles already carry every word; the lesson remains fully completable silently |
| Hindi TTS voice availability | Natural Hindi output | Falls back to any `*-IN` voice, then the default; subtitles unaffected |
| Any LLM API | **Not used.** | **No exposure.** This is the point of the deterministic engine: our core loop has no per-request cost and no vendor who can deprecate us |
| Hosting | Optional live link | Static assets — portable across any static host, or run locally via Docker |

**The headline of this slide:** AI Mitr's teaching engine has **zero** paid dependencies and **zero**
API keys, so its unit cost of delivering a lesson is effectively zero. That is both a resilience story
and an affordability story for the users we serve.

### 19.2 Launch plan

1. **Pilot (weeks 1–6).** ~100 learners via 2–3 partners already trusted locally: a digital-literacy
   NGO, a women's self-help group, and one ITI/community computer centre. Facilitator-assisted first
   session, then unassisted. Measure the unaided-challenge pass rate.
2. **Content expansion (weeks 6–12).** Add the three most-requested paths from pilot feedback — most
   likely digital forms, online safety and WhatsApp Business. Lessons are declarative data, so each new
   lesson is content work, not engineering.
3. **Distribution.** Runs in a browser with no install and no account, which suits shared computers at
   community centres and cybercafes. Offline-capable except for recognition.
4. **Language growth.** Hindi first; the content layer is already separated by locale, so Marathi,
   Bhojpuri, Bengali and Tamil are translation + voice work, not rearchitecture.
5. **Partnership motion.** Centres get a free facilitator dashboard; the measurable
   repeat-without-help metric is what an NGO can report to its own funders — that is the hook.

**Honesty discipline across the deck:** every number is labelled *actual*, *proposed target*, or
*projection*. No pilot has been run; nothing claims otherwise.

---

## 20. Development roadmap

Priority order is non-negotiable: **a working end-to-end experience beats additional features.**

### Phase 0 — Repository and environment inspection ✅ *complete*

| Field | Detail |
|---|---|
| Goal | Understand the workspace and reference materials before designing |
| Done | Workspace confirmed empty and not a git repo; Node 26.12.1 / npm 11.20.0 / Docker 29.2.1 / git 2.50.1 available; REA inspected and run (§5); HeyClicky investigated (§6) |
| Output | This document |
| Acceptance | Plan approved by the user |
| Risk | Plan drifts from what gets built → mitigated by the phase gates below |

### Phase 1 — Product foundation

| Field | Detail |
|---|---|
| Goal | App shell, design system, main screen layout — no voice, no lesson yet |
| Files | `index.html`, `main.tsx`, `App.tsx`, `index.css`, `IdentityBar`, `CoachPanel` shell, `StepProgress`, `LearningPathsPreview`, config files |
| Depends on | Phase 0 |
| Output | A static but real-looking AI Mitr screen at `npm run dev` |
| Acceptance | T2 passes; tokens in place; responsive at 1440/1024/820/390; keyboard focus visible |
| Risk | Over-designing. **Timebox styling**; the lesson loop matters more |
| Gate | Layout holds at all four widths before proceeding |

### Phase 2 — Simulated learning workspace

| Field | Detail |
|---|---|
| Goal | A genuinely interactive poster editor |
| Files | `workspace/*`, `posterReducer.ts`, `sampleData.ts`, `types/index.ts` |
| Depends on | Phase 1 |
| Output | All controls work; preview updates live; every control carries `data-mitr-target` |
| Acceptance | T13 passes; `posterReducer` unit tests green; every `TargetId` resolves to exactly one DOM node |
| Risk | Scope creep into a real design tool. **Five steps' worth of controls only** |
| Gate | A human can make a complete poster by hand, with no lesson running |

### Phase 3 — Lesson state engine

| Field | Detail |
|---|---|
| Goal | The 5-step lesson, progress, verification, recovery — driven by buttons, before voice exists |
| Files | `lessonReducer.ts`, `posterLesson.ts`, `tutorEngine.ts`, `HighlightOverlay.tsx`, `useTargetRect.ts`, `TutorControls.tsx` |
| Depends on | Phase 2 |
| Output | Full lesson completable with on-screen controls; subtitles show each instruction; highlight tracks the step |
| Acceptance | T11, T12, T14, T15 pass; every §12.1 row has a reducer test |
| Risk | The highlight mis-measures on scroll/resize → `ResizeObserver` + passive scroll listener from the start |
| Gate | **The whole lesson works end to end without any voice.** This is the most important gate in the plan: if voice fails on demo day, the product still demonstrates |

### Phase 4 — Voice interaction

| Field | Detail |
|---|---|
| Goal | Microphone, Hindi recognition, transcript, speech output, all ten commands |
| Files | `useSpeechRecognition.ts`, `useSpeechSynthesis.ts`, `intentEngine.ts`, `intentTable.ts`, `normalise.ts`, `VoiceOrb.tsx`, `TranscriptStrip.tsx`, `MicPermissionCard.tsx` |
| Depends on | Phase 3 |
| Output | Speaking drives the lesson; barge-in works; rate/repeat/back/stop respond |
| Acceptance | T3–T10 pass; all ten commands unit-tested; the confidence gate never fires an action below threshold |
| Risk | Recognition quality varies by accent and noise → `maxAlternatives: 3`, synonym breadth, and the confirm branch. **Test with a real Hindi speaker, not just the plan's own phrases** |
| Gate | All ten commands route correctly in a live browser, not only in unit tests |

### Phase 5 — Demo fallback

| Field | Detail |
|---|---|
| Goal | A full experience with no microphone support |
| Files | `DemoModePanel.tsx`, secure-context + capability detection |
| Depends on | Phase 4 |
| Output | Firefox, denied permission and insecure-context all land in Demo Mode automatically with a clear explanation |
| Acceptance | T18 passes; the **entire** lesson completes in Firefox; TTS and subtitles still work |
| Risk | Demo Mode degenerating into a chat box → it must fire the *same* `IntentEngine` with realistic learner phrases, and the editor/highlight loop must be untouched |
| Gate | A reviewer in Firefox can finish the lesson and reach the completion screen |

### Phase 6 — Independent practice and completion

| Field | Detail |
|---|---|
| Goal | The transfer moment — the part that makes this a teaching product |
| Files | `practiceChallenge.ts`, `CompletionScreen.tsx`, `useProgress.ts`, `useChime.ts` |
| Depends on | Phase 5 |
| Output | Guidance reduces; challenge verified genuinely; completion states repeatable capabilities and a new challenge |
| Acceptance | T16, T17 pass; progress survives reload |
| Risk | Practice feels like a repeat of the lesson → different poster goal, no highlighting, hints only on request |
| Gate | Someone who has never seen the app completes the unaided challenge |

### Phase 7 — Testing and polish

| Field | Detail |
|---|---|
| Goal | Verify the whole flow; fix usability problems; enforce tone and accessibility |
| Files | `__tests__/*`, copy pass over `content/*`, a11y pass |
| Depends on | Phase 6 |
| Output | T1–T19, T21, T22 green; no dead buttons; contrast and keyboard verified |
| Acceptance | Full §17.1 table except T20 (needs Phase 8) |
| Risk | Running out of time → this phase is **not** compressible; cut future-facing polish instead |
| Gate | Every string reviewed against §4.3's tone rule |

### Phase 8 — Docker and GitHub

| Field | Detail |
|---|---|
| Goal | A submission that works from a clean clone |
| Files | `Dockerfile`, `nginx.conf`, `docker-compose.yml`, `.dockerignore`, `.gitignore`, `.env.example`, `README.md`, `LICENSE` |
| Depends on | Phase 7 |
| Output | `docker compose up` serves the real app on port 3000 |
| Acceptance | **T20 and T21 pass, and the entire §17.3 checklist is executed from a fresh `mktemp -d`** |
| Risk | **Highest-consequence risk in the project.** A local dev server working tells us nothing. Mitigation: run §17.3 verbatim, in a new directory, against the public URL, logged out |
| Gate | §17.3 fully green, repo confirmed public in a logged-out window |

### Phase 9 — Demo and pitch

| Field | Detail |
|---|---|
| Goal | The video and the PDF |
| Depends on | Phase 8 (record against the Docker build) |
| Output | ≤ 3-min YouTube video; pitch deck PDF with selectable text |
| Acceptance | §18.2 checklist complete; deck covers all five mandated topics; every number labelled actual/target/projection |
| Risk | Recording a broken take late at night → rehearse the ten utterances first; keep the Phase 3 "works without voice" fallback in reserve |
| Gate | All four submission components present and linked |

### Critical path

```mermaid
flowchart LR
    P1[1 Foundation] --> P2[2 Workspace] --> P3[3 Lesson engine] --> P4[4 Voice] --> P5[5 Demo fallback] --> P6[6 Practice] --> P7[7 Test/polish] --> P8[8 Docker/GitHub] --> P9[9 Video/Deck]
    P3 -.->|"demo-safe<br/>fallback exists"| P9
```

**If time runs short, cut in this order:** sound effects → `prefers-reduced-motion` refinements → the
`en` response set → continuous listening mode → the live link. **Never cut:** Phase 3's gate, Phase 5,
Phase 6, Phase 8's checklist.

---

## 21. Scope control: must / should / future / explicitly not

### Must have (Round 2 fails without these)

- One complete voice-first poster lesson, 5 steps, each gated on a **verified learner action**.
- Browser `SpeechRecognition` (`hi-IN`) with real microphone input where supported.
- Browser `speechSynthesis` with Hindi output + **subtitles for every spoken line**.
- All ten required spoken commands, recognised and routed.
- A confidence gate that confirms rather than guessing.
- Highlight-one-control + dim-the-rest.
- Recovery that never restarts the lesson.
- Independent practice + completion screen.
- Demo Mode that completes the whole lesson without a microphone.
- Docker Compose serving the real app on port 3000, from a clean clone, with no keys.
- README, `.env.example`, public repo, video, deck.

### Should have

- Progress persistence across reload.
- Success chime + warm micro-feedback.
- Language selector (हिंदी / English).
- Continuous "हमेशा सुनो" listening mode with barge-in.
- Future-learning-path preview, honestly disabled.
- `prefers-reduced-motion` support.
- Hosted live link.

### Future scope (named, not built)

- Additional lessons: computer basics, internet, AI/ChatGPT, website, forms, online safety.
- Pluggable LLM intent engine behind `IntentRecogniser`.
- On-device speech recognition (WASM Whisper) to remove the network dependency.
- More languages (Marathi, Bengali, Tamil, Bhojpuri).
- Facilitator dashboard for community centres.
- Real-screen guidance with explicit, revocable permission — deliberately deferred.

### Explicitly NOT in this round

| Not building | Why |
|---|---|
| Real OS control, mouse/keyboard automation | The brief prefers a controlled simulated workspace; automation contradicts the teaching thesis |
| Screen capture of any kind | No permission prompt, no privacy exposure, no need — we own the workspace model |
| Any LLM/API integration | R6; and determinism is what makes the demo rehearsable |
| Accounts, auth, database, backend | Nothing in the flow needs them; each would threaten R6/R8 |
| A multi-lesson platform | One exceptional lesson beats seven shallow ones |
| REA at runtime or as a project dependency | Development-time instrument only |
| Any copied HeyClicky code, prompt, asset, sound, font or brand element | Proprietary; and unnecessary |
| A real Canva-grade editor | Only the controls the five steps need |
| Server-side rendering / Next.js | No benefit; added container complexity |
| Artificial code padding to reach 300 lines | The requirement is a floor, and we clear it honestly |

---

## 22. Assumptions and open questions

### Assumptions

| # | Assumption | If wrong |
|---|---|---|
| A1 | Judges will evaluate in a Chromium browser on `localhost` | Demo Mode covers every other case; the README states the requirement prominently |
| A2 | `hi-IN` recognition is good enough for ten short, distinct commands | Synonym breadth + `maxAlternatives: 3` + the confirm gate; Demo Mode as the floor |
| A3 | A Hindi `speechSynthesis` voice exists on the judge's machine | Cascading voice fallback; subtitles carry everything |
| A4 | A simulated editor is acceptable for "the main task performed by speaking" | The *learning task* is genuinely performed by voice; §14 notes the brief itself prefers simulation over OS control in Round 2 |
| A5 | ~1 day of build time remains before the deadline | Phase order is strict; §20's cut list is pre-agreed |
| A6 | Docker is available on the judging machine | A documented `npm install && npm run dev` path also exists |

### Open questions

| # | Question | Recommendation |
|---|---|---|
| Q1 | Default to push-to-talk or continuous listening? | **Push-to-talk default**, continuous as a toggle. Predictable for beginners, no hot mic, and more reliable on camera |
| Q2 | Is `hi-IN` or `en-IN` better for Hinglish? | **`hi-IN`.** Indian English words surface acceptably in Hindi recognition; the reverse is worse for Devanagari. Offer the switch |
| Q3 | Should wrong clicks be blocked or allowed-then-corrected? | **Block via the overlay** (pointer-events only through the cut-out) *and* keep the recovery path for keyboard users. Teaches without producing failure |
| Q4 | Should the poster download a real PNG? | **Yes** — canvas → `toDataURL` → anchor download. A tangible artefact is the emotional payoff, and it costs ~20 lines with no dependency |
| Q5 | How long should instructions be? | **One sentence, ≤ 12 words.** Longer lines are where beginners disengage; `simple` exists for re-explanation |
| Q6 | Progress in `localStorage` — worth the complexity? | **Yes.** Reload-resilience during a live demo justifies ~15 lines |
| Q7 | Does HeyClicky's ToS restrict the static analysis in §6? | **Not reviewed — genuine open item.** Our use is static inspection of a public download for education/interoperability, with independent implementation and zero code or asset reuse, which is the ordinary lane for this. Before publishing the repo, read `heyclicky.com/terms`; if it forbids analysis, reduce §6 to publicly-stated-behaviour evidence only. §6's facts are separable from the artifact track, so the plan survives that edit |
| Q8 | Name "AI Mitr" — trademark risk? | Not assessed. Low priority for a hackathon; worth a search before any public launch |

---

## 23. Final hackathon compliance checklist

### Component 1 — Public GitHub repository

| ☐ | Requirement |
|---|---|
| ☐ Repository is public (verified in a logged-out browser) |
| ☐ `docker-compose.yml` at the repo root |
| ☐ `docker compose up` starts the app with **one** command |
| ☐ App exposes port **3000** |
| ☐ Opening the port shows **AI Mitr**, not an nginx/default page |
| ☐ Starts with **no** secret API keys |
| ☐ `.env.example` present with placeholders only |
| ☐ Works with **no** `.env` file |
| ☐ ≥ 300 lines of original code (est. ~3,050) |
| ☐ README with installation and execution instructions |
| ☐ **Tested from a clean clone** (§17.3 executed verbatim) |

### Component 2 — YouTube demonstration

| ☐ | Requirement |
|---|---|
| ☐ Public or unlisted |
| ☐ ≤ 3 minutes |
| ☐ Shows the **actual product working**, not slides |
| ☐ Shows speaking, understanding, screen guidance, learner actions, error handling, completion |
| ☐ Recorded against the Docker build |

### Component 3 — Pitch deck PDF

| ☐ | Requirement |
|---|---|
| ☐ Problem and solution |
| ☐ Target users + approximate potential beneficiaries |
| ☐ Technical dependencies (voice tools, AI models, services) |
| ☐ What happens if services become expensive / unavailable / unreliable |
| ☐ Launch plan |
| ☐ Key information is **selectable text**, not baked into images |
| ☐ Every number labelled actual / proposed target / projection |

### Component 4 — Optional live link

| ☐ | Requirement |
|---|---|
| ☐ Hosted version works (bonus) |
| ☐ No core architecture change was needed to add it |

### Brief-specific requirements

| ☐ | Requirement |
|---|---|
| ☐ Main task is performed **by speaking** |
| ☐ Theme is Inclusive Education |
| ☐ Teaches rather than doing the task for the learner |
| ☐ Hindi / Hinglish / simple English all work |
| ☐ All ten required spoken commands implemented |
| ☐ Uncertain speech never triggers an action without confirmation |
| ☐ Subtitles for all speech |
| ☐ Never requests passwords or OTPs; sample data only |
| ☐ Mic permission requested only when needed, and explained |
| ☐ Keyboard-accessible; large readable text; adequate contrast |
| ☐ Unfinished modules clearly marked as future paths and genuinely inert |
| ☐ No dead buttons or broken navigation |
| ☐ Dedicated `REA REPOSITORY ANALYSIS AND ADAPTATION STRATEGY` section (§5) |
| ☐ Dedicated `HEYCLICKY PRODUCT REVERSE ENGINEERING — REA-ASSISTED INVESTIGATION` section (§6) |
| ☐ Feature comparison table with all seven required columns (§7.2) |
| ☐ No proprietary source, branding, assets or private APIs reused |

---

## 24. Sources

### REA (inspected locally, MIT licensed)

- Repository: `https://github.com/morluto/rea` — archive of `main`, retrieved 29 Nov 2026
- `LICENSE` — MIT, Copyright (c) 2026 morluto
- `README.md`, `DISCLAIMER.md`, `THIRD_PARTY_NOTICES.md`, `mcp.json`, `server.json`, `.nvmrc`
- `.agents/skills/reverse-engineer-anything/SKILL.md` (v63) and its references:
  `environments.md`, `runtime-observation.md`, `desktop-build.md`, `javascript-applications.md`,
  `connection-and-recovery.md`, `evidence-workflows.md`
- `docs/desktop-applications.md`, `docs/agent-environments.md`,
  `docs/guides/web/browser-scenario-contract.md`, `docs/guides/web/browser-observation.md`,
  `docs/guides/native/native-investigation.md`, `docs/reference/supported-targets.md`,
  `docs/reference/mcp-contracts.md`
- Website: `https://rea.tools/`, `https://rea.tools/guides/`, `https://rea.tools/guides/rl-environments/`
- CLI used: `rea-agents@6.10.1` via `npx`

### HeyClicky — public product surfaces

- `https://heyclicky.com/` · `https://heyclicky.com/for-mac` · `https://heyclicky.com/trust`
- `https://heyclicky.com/privacy-policy` · `https://heyclicky.com/changelog`
- Y Combinator launch: `https://www.ycombinator.com/launches/QNN-this-is-heyclicky-an-ai-buddy-that-lives-next-to-your-computer-cursor`
- Demo video referenced on the YC page: `https://youtu.be/ER8TCqFjaYI` (not analysed)
- Founder: `https://x.com/FarzaTV`

### HeyClicky — shipped artifact (static inspection)

- `https://github.com/farzaa/clicky-releases/releases/latest/download/HeyClicky.dmg`
  → resolved to `v1.1.7`, 209,560,595 bytes
- DMG SHA-256: `8b1a05b4d41b7921ec6ae63777e6a105350cf2cbb9f1f54d0d833a3c13f37599`
- Bundle directory snapshot SHA-256 (REA): `a49172aaec6ef9c82335a55076f16eb7561bcfd02f6f2ba0215ab11f9ab5aa52`
- `Info.plist` SHA-256: `7cbbf1def768039825ab2a1650b74b7bc6a5c883d37d5252468ee3d4fde063a5`
- Files read: `Contents/Info.plist`, `Contents/Resources/AGENTS.md`,
  `Contents/Resources/ATTRIBUTION.md`, `Contents/Resources/LICENSE`,
  `Contents/Resources/ClickyModelInstructions.md`, `Contents/Resources/clicky-draw-native.js` (header),
  `Contents/Resources/clicky-draw-pieces.js` (comments and API surface),
  `Contents/Resources/hi.lproj/Localizable.strings` (sampled), directory listings
- Third-party content noted inside the bundle: Hermes Agent skills from
  `https://github.com/nousresearch/hermes-agent` (MIT, Copyright (c) 2025 Nous Research);
  `blender.md` from `https://github.com/dev-gom/claude-code-marketplace` (MIT)

### Technical documentation

- Web Speech API — `https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API`
- `SpeechRecognition` — `https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition`
- `SpeechSynthesis` — `https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis`
- Secure contexts — `https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts`
- `prefers-reduced-motion` — `https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion`
- WCAG 2.1 AA — `https://www.w3.org/WAI/WCAG21/quickref/`
- Vite static deploy — `https://vite.dev/guide/static-deploy`
- nginx `try_files` — `https://nginx.org/en/docs/http/ngx_http_core_module.html#try_files`
- macOS `LSUIElement` — `https://developer.apple.com/documentation/bundleresources/information-property-list/lsuielement`
- ScreenCaptureKit — `https://developer.apple.com/documentation/screencapturekit`

---

## Evidence integrity statement

Every claim in §6 is tagged by authority: **Observed (shipped-artifact)** = read from the downloaded
v1.1.7 bundle; **public-statement** = HeyClicky's own website or changelog; **hypothesis** = our
inference, labelled as such. We did not execute HeyClicky, did not decompile its binaries, did not
intercept its network traffic, and did not access any account, private API or non-public resource. We
reproduce no HeyClicky source code, prompt text, asset, sound, font or brand element in AI Mitr. Where
REA produced empty or inconclusive results, we reported that rather than omitting it. Where we did not
verify something, §6.9 and §22 say so.

**End of plan. Awaiting approval before any implementation.**
