import { StrictMode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import { probeMicrophone, useVoiceInput, type VoiceError } from '../hooks/useVoiceInput';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import type { Goal, PageInventory } from './planner';
import type { FromContent } from './types';
import { LIVE_GOALS } from './goals';
import { SPEECH_LANG, t, ui, type Lang } from './i18n';
import type { TutorLlm } from './tutorLlm';
import { readTutorConfig } from './tutorConfig';
import { createTab, extensionUrl, onMessage, runtimeAlive, sendMessage } from './runtime';
import {
  advance,
  currentGoal,
  currentObjective,
  handleIntent,
  makeInitialState,
  routeLiveIntent,
  setLang as setStateLang,
  startGoal,
  stepDone,
  type LiveState,
} from './session';

/** A tap is a tap below this; above it, it was a press-and-hold. */
const TAP_MS = 350;

/** Maps a recognition failure to the string that explains it to the learner. */
const ERROR_KEY: Record<VoiceError['kind'], string> = {
  denied: 'errDenied',
  nodevice: 'errNoDevice',
  network: 'errNetwork',
  nospeech: 'errNoSpeech',
  unsupported: 'errUnsupported',
  other: 'errOther',
};

/**
 * AI Mitr side panel — the voice coach for real websites.
 *
 * Interaction design notes, each one a fix for something that was broken:
 *
 *  - The orb accepts BOTH press-and-hold and tap-to-toggle. Requiring a hold is
 *    hostile to the exact learner this product is for, and a hold that loses
 *    the pointer used to leave the mic stuck on.
 *  - There is always a text box. If the microphone is unavailable for any
 *    reason, the learner must still be able to talk to Mitr.
 *  - The language selector changes recognition, the voice, the UI and the
 *    lesson content together.
 *  - Speech synthesis is primed from the first real gesture, and if audio is
 *    withheld anyway the panel says so instead of appearing dead.
 *  - The goal picker calls `startGoal` directly rather than routing a keyword
 *    through the matcher, so a button can never fail to start its own lesson.
 */
function Panel() {
  const [lang, setLang] = useState<Lang>('hi');
  const [state, setState] = useState<LiveState>(() => makeInitialState('hi'));
  const [tabId, setTabId] = useState<number | null>(null);
  const [heard, setHeard] = useState('');
  const [micState, setMicState] = useState<PermissionState | 'unknown'>('unknown');
  const [voiceError, setVoiceError] = useState<VoiceError | null>(null);
  const [contextDead, setContextDead] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const tabRef = useRef<number | null>(null);
  tabRef.current = tabId;
  const langRef = useRef(lang);
  langRef.current = lang;

  const micProbe = useMemo(() => probeMicrophone(), []);
  const spokenRef = useRef('');

  /**
   * The conversational tutor, loaded on demand.
   *
   * Without a key or proxy this is null and the SDK is never fetched at all,
   * which keeps the default extension bundle small. With one configured, the
   * chunk is imported once and reused.
   */
  const tutorRef = useRef<Promise<TutorLlm | null> | null>(null);
  const tutorConfigured = useMemo(() => readTutorConfig() !== null, []);
  const loadTutor = useCallback((): Promise<TutorLlm | null> => {
    if (!tutorRef.current) {
      tutorRef.current = (async () => {
        const config = readTutorConfig();
        if (!config) return null;
        const { TutorLlm: Ctor } = await import('./tutorLlm');
        const instance = new Ctor(config);
        return instance.enabled ? instance : null;
      })().catch(() => null);
    }
    return tutorRef.current;
  }, []);

  const tts = useSpeechSynthesis(undefined, SPEECH_LANG[lang]);

  /* ------------------------------------------------------------- speaking */
  const spokenSeqRef = useRef(-1);
  useEffect(() => {
    if (state.seq === spokenSeqRef.current || !state.line) return;
    spokenSeqRef.current = state.seq;
    spokenRef.current = state.line;
    tts.speak(state.line, 0.95);
  }, [state.seq, state.line, tts]);

  /**
   * Watch for the extension context dying. Chrome terminates MV3 service
   * workers freely, and reloading the extension invalidates open pages. Telling
   * the learner to reopen the panel beats a frozen, silent UI.
   */
  useEffect(() => {
    const id = window.setInterval(() => {
      setContextDead(!runtimeAlive());
    }, 4000);
    return () => window.clearInterval(id);
  }, []);

  /* ---------------------------------------------- microphone permission */
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const status = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        if (cancelled) return;
        setMicState(status.state);
        status.onchange = () => setMicState(status.state);
      } catch {
        setMicState('unknown');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Chrome often will not show a permission prompt inside a side panel. Opening
   * the same page as a normal tab is where the prompt can appear, and the grant
   * then persists for the whole extension origin.
   */
  const grantMic = useCallback(() => {
    void createTab(extensionUrl('panel.html?grant=mic'));
  }, []);

  /* ------------------------------------------------- chrome plumbing */
  const relay = useCallback(async (message: unknown): Promise<unknown> => {
    const id = tabRef.current;
    if (id === null) return null;
    const result = await sendMessage<{ ok: boolean; result?: unknown }>({
      type: 'MITR_RELAY',
      tabId: id,
      message,
    });
    return result?.result ?? null;
  }, []);

  const readInventory = useCallback(async (): Promise<PageInventory | null> => {
    const result = (await relay({ type: 'MITR_INVENTORY' })) as
      | { ok: boolean; inventory: PageInventory }
      | null;
    return result?.inventory ?? null;
  }, [relay]);

  const openAndStart = useCallback(
    async (goal: Goal) => {
      const opened = await sendMessage<{ ok: boolean; tabId?: number }>({
        type: 'MITR_OPEN_SITE',
        url: goal.site.url,
      });

      if (!opened?.ok || opened.tabId === undefined) {
        setState((s) => ({
          ...s,
          seq: s.seq + 1,
          notice:
            langRef.current === 'hi'
              ? `${goal.site.name} नहीं खुल सका।`
              : `Could not open ${goal.site.name}.`,
          line:
            langRef.current === 'hi'
              ? `मैं ${goal.site.name} नहीं खोल सका। कृपया एक्सटेंशन को इस वेबसाइट की अनुमति दीजिए, फिर दोबारा कोशिश कीजिए।`
              : `I could not open ${goal.site.name}. Please allow the extension on that site and try again.`,
        }));
        return;
      }

      setTabId(opened.tabId);
      tabRef.current = opened.tabId;

      // Give a single-page app time to render, then read the real page. Retry,
      // because a heavy editor can take several seconds to paint its toolbar,
      // and re-request injection each round: the guide cannot be injected until
      // the document exists, so the first attempt often lands too early.
      let inventory: PageInventory | null = null;
      for (let attempt = 0; attempt < 10 && !inventory; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 1200 : 1000));
        await sendMessage({ type: 'MITR_INJECT', tabId: opened.tabId });
        inventory = await readInventory();
        if (inventory && inventory.elements.length === 0) inventory = null;
      }

      if (!inventory) {
        setState((s) => ({
          ...s,
          seq: s.seq + 1,
          line:
            langRef.current === 'hi'
              ? 'पन्ना खुल गया, पर मैं उसे पढ़ नहीं पाया। एक बार पन्ना दोबारा लोड कीजिए।'
              : 'The page opened but I could not read it. Try reloading the page.',
        }));
        return;
      }
      setState((s) => advance(s, 0, inventory as PageInventory));
    },
    [readInventory],
  );

  // Drive the open-site step whenever the session enters `opening`.
  const openedForRef = useRef<string | null>(null);
  useEffect(() => {
    if (state.phase.kind !== 'opening') {
      if (state.phase.kind === 'idle') openedForRef.current = null;
      return;
    }
    const goal = state.phase.goal;
    if (openedForRef.current === goal.id) return;
    openedForRef.current = goal.id;
    void openAndStart(goal);
  }, [state.phase, openAndStart]);

  /** Arm the current step in the page whenever it changes. */
  const armedKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const armed = state.armed;
    const key = armed ? `${armed.id}:${armed.stepNumber}` : null;
    if (key === armedKeyRef.current) return;
    armedKeyRef.current = key;
    if (armed) void relay({ type: 'MITR_ARM', step: armed });
    else void relay({ type: 'MITR_DISARM' });
  }, [state.armed, relay]);

  /* -------------------------------------- messages from the page */
  useEffect(() => {
    const listener = (message: FromContent) => {
      switch (message.type) {
        case 'MITR_STEP_DONE':
          void (async () => {
            const inventory = await readInventory();
            setState((s) => stepDone(s, inventory));
          })();
          break;
        case 'MITR_TARGET_MISSING':
          setState((s) => ({
            ...s,
            notice:
              langRef.current === 'hi'
                ? 'वो बटन इस स्क्रीन पर नहीं मिला।'
                : 'That button was not found on this screen.',
          }));
          break;
        default:
          break;
      }
    };
    return onMessage<FromContent>(listener);
  }, [readInventory]);

  /* ------------------------------------------------------------ voice in */
  const submit = useCallback(
    (text: string) => {
      const utterance = text.trim();
      if (!utterance) return;
      setHeard(utterance);

      const intent = routeLiveIntent(utterance);
      if (intent === 'STOP') {
        spokenRef.current = '';
        tts.cancel();
      }

      const current = stateRef.current;

      if (current.phase.kind === 'idle' || intent === 'SWITCH') {
        setState(handleIntent(current, 'SWITCH', utterance));
        return;
      }

      if (intent === 'WHERE_AM_I') {
        void (async () => {
          const inventory = await readInventory();
          setState((s) =>
            handleIntent({ ...s, inventory: inventory ?? s.inventory }, intent, utterance),
          );
        })();
        return;
      }

      // Anything the rule router cannot place goes to the LLM tutor, grounded in
      // the real page. Without a key, the deterministic clarification runs.
      if (intent === 'UNKNOWN' && tutorConfigured) {
        setState((s) => ({
          ...s,
          seq: s.seq + 1,
          line: langRef.current === 'hi' ? 'एक पल, देख रहा हूँ…' : 'One moment, let me look…',
        }));
        void (async () => {
          const tutor = await loadTutor();
          if (!tutor) {
            setState((s) => handleIntent(s, 'UNKNOWN', utterance));
            return;
          }
          const inventory = await readInventory();
          try {
            const reply = await tutor.answer(utterance, {
              inventory: inventory ?? stateRef.current.inventory,
              goal: currentGoal(stateRef.current),
              objective: currentObjective(stateRef.current),
              history: stateRef.current.transcriptLog,
              lang: langRef.current,
            });
            setState((s) => ({
              ...s,
              seq: s.seq + 1,
              inventory: inventory ?? s.inventory,
              line: reply || s.line,
            }));
          } catch {
            setState((s) => handleIntent(s, 'UNKNOWN', utterance));
          }
        })();
        return;
      }

      setState(handleIntent(current, intent, utterance));
    },
    [loadTutor, readInventory, tts, tutorConfigured],
  );

  /**
   * Recognition errors are shown, never swallowed. Silently ignoring them is
   * what made the product feel dead: a network failure or a denied microphone
   * looked exactly like "it isn't recognising what I'm saying".
   */
  const onVoiceError = useCallback((err: VoiceError) => {
    setVoiceError(err);
  }, []);

  const mic = useVoiceInput({
    lang: SPEECH_LANG[lang],
    onFinal: submit,
    onError: onVoiceError,
    spokenNow: () => spokenRef.current,
  });

  /* ---------------------------------------------------------------- orb */
  const pressAtRef = useRef(0);
  const holdingRef = useRef(false);

  const orbDown = useCallback(() => {
    // Any press is a real gesture: use it to unblock audio.
    tts.prime();
    setVoiceError(null);
    mic.clearError();
    if (tts.speaking) {
      spokenRef.current = '';
      tts.cancel();
    }

    // Already listening (from a previous tap)? This press turns it off.
    if (mic.mode !== 'idle') {
      mic.stop();
      holdingRef.current = false;
      return;
    }

    pressAtRef.current = Date.now();
    holdingRef.current = true;
    mic.beginPush();
  }, [mic, tts]);

  const orbUp = useCallback(() => {
    if (!holdingRef.current) return;
    holdingRef.current = false;
    const held = Date.now() - pressAtRef.current;

    if (held < TAP_MS) {
      // A tap, not a hold: switch to hands-free so the learner can speak freely.
      // This starts a NEW session rather than reusing the push one.
      mic.beginHandsFree();
      return;
    }
    // A hold: ask the engine to finalise what it heard. The session closes
    // itself once that final arrives.
    mic.endPush();
  }, [mic]);

  const changeLang = useCallback(
    (next: Lang) => {
      setLang(next);
      setState((s) => setStateLang(s, next));
    },
    [],
  );

  const restart = useCallback(() => {
    tts.cancel();
    mic.stop();
    setVoiceError(null);
    setHeard('');
    armedKeyRef.current = null;
    openedForRef.current = null;
    void relay({ type: 'MITR_DISARM' });
    setState(makeInitialState(langRef.current));
  }, [mic, relay, tts]);

  const objective = currentObjective(state);
  const goal = currentGoal(state);
  const phase = state.phase;
  const stepNo = 'index' in phase ? phase.index + 1 : null;
  const listening = mic.listening || mic.mode !== 'idle';
  const micBlocked = micProbe !== 'ok' || micState === 'denied';

  const statusLine = tts.speaking
    ? ui('speaking', lang)
    : listening
      ? ui('listening', lang)
      : ui('holdToSpeak', lang);

  return (
    <div className="flex min-h-dvh flex-col gap-2.5 p-3">
      {/* -------------------------------------------------------- header */}
      <header className="flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink text-white ink-glow">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="2.6" />
            <circle cx="12" cy="12" r="2.4" fill="currentColor" />
          </svg>
        </span>
        <span className="text-[0.95rem] font-extrabold">AI Mitr</span>

        <label className="sr-only" htmlFor="mitr-lang">
          Language
        </label>
        <select
          id="mitr-lang"
          data-testid="lang-select"
          value={lang}
          onChange={(e) => changeLang(e.target.value as Lang)}
          className="ms-auto rounded-full bg-panel-2 px-2 py-1 text-[0.7rem] font-bold text-chalk"
        >
          <option value="hi">हिंदी</option>
          <option value="en">English</option>
        </select>

        <button
          type="button"
          data-testid="restart"
          onClick={restart}
          className="rounded-full bg-panel-2 px-2 py-1 text-[0.68rem] font-bold text-dim hover:text-chalk"
        >
          {lang === 'hi' ? 'फिर से' : 'Reset'}
        </button>
      </header>

      {goal && (
        <p className="text-[0.64rem] font-bold text-dim" data-testid="task-chip">
          {t(goal.task, lang)}
          {stepNo ? ` · ${stepNo}/${goal.objectives.length}` : ''}
        </p>
      )}

      {/* ----------------------------------------------------------- orb */}
      <div className="flex items-center gap-3 rounded-2xl border border-edge bg-panel p-3">
        <button
          type="button"
          data-testid="orb"
          onPointerDown={(e) => {
            e.preventDefault();
            orbDown();
          }}
          onPointerUp={orbUp}
          onPointerLeave={orbUp}
          onPointerCancel={orbUp}
          aria-label={statusLine}
          aria-pressed={listening}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-all active:scale-95 ${
            listening || tts.speaking ? 'mitr-listening bg-ink text-white' : 'bg-panel-2 text-chalk hover:bg-ink/60'
          }`}
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z" />
            <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
            <path d="M12 18v3" />
          </svg>
        </button>

        <div className="min-w-0 flex-1">
          <p className="text-[0.62rem] font-bold uppercase tracking-wider text-ink" data-testid="status">
            {statusLine}
          </p>
          <p className="mt-0.5 text-[0.6rem] text-dim">
            {lang === 'hi'
              ? 'दबाकर रखिए, या एक बार दबाइए तो लगातार सुनूँगा'
              : 'Hold to talk, or tap once to keep listening'}
          </p>
        </div>

        {listening && (
          <button
            type="button"
            data-testid="stop-listening"
            onClick={() => mic.stop()}
            className="rounded-full bg-ink px-2.5 py-1 text-[0.62rem] font-bold text-white"
          >
            {ui('ctlStop', lang)}
          </button>
        )}
      </div>

      {contextDead && (
        <p
          className="rounded-xl bg-warn/20 px-3 py-2 text-[0.74rem] font-bold text-warn"
          data-testid="context-dead"
          lang={lang}
        >
          {lang === 'hi'
            ? 'एक्सटेंशन दोबारा लोड हुआ है। पैनल बंद करके फिर खोलिए।'
            : 'The extension reloaded. Close this panel and open it again.'}
        </p>
      )}

      {(voiceError || micBlocked) && (
        <div className="rounded-xl bg-warn/15 p-2.5" data-testid="mic-warning">
          <p className="text-[0.72rem] font-semibold text-warn" lang={lang}>
            {voiceError ? ui(ERROR_KEY[voiceError.kind], lang) : ui('micBlocked', lang)}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {voiceError?.retryable && (
              <button
                type="button"
                data-testid="voice-retry"
                onClick={() => {
                  setVoiceError(null);
                  mic.clearError();
                  mic.beginPush();
                }}
                className="rounded-full bg-warn px-3 py-1 text-[0.68rem] font-bold text-black"
              >
                {ui('tryAgain', lang)}
              </button>
            )}
            {(micBlocked || voiceError?.kind === 'denied') && (
              <button
                type="button"
                data-testid="grant-mic"
                onClick={grantMic}
                className="rounded-full bg-warn px-3 py-1 text-[0.68rem] font-bold text-black"
              >
                {ui('grantMic', lang)}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setVoiceError(null);
                mic.clearError();
              }}
              className="rounded-full bg-panel-2 px-3 py-1 text-[0.68rem] font-bold text-dim"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {tts.blocked && (
        <p className="rounded-xl bg-panel-2 px-2.5 py-1.5 text-[0.68rem] text-dim" data-testid="sound-warning">
          {ui('soundBlocked', lang)}
        </p>
      )}

      {/* ------------------------------------------------- what Mitr says */}
      <div aria-live="polite" className="rounded-2xl bg-ink/12 p-3" data-testid="mitr-line">
        <p className="text-[0.95rem] font-semibold leading-relaxed text-chalk" lang={lang}>
          {state.line}
        </p>
      </div>

      {state.notice && (
        <p className="rounded-xl bg-warn/15 px-3 py-2 text-[0.72rem] font-semibold text-warn" data-testid="notice" lang={lang}>
          {state.notice}
        </p>
      )}

      {/* Seeing the words appear is the difference between "it is listening"
          and "it is broken". Shown whenever a session is open, even if empty. */}
      {(listening || mic.interim || heard) && (
        <div
          className={`rounded-xl border px-2.5 py-2 ${
            mic.interim ? 'border-ink bg-ink/10' : 'border-edge bg-panel/60'
          }`}
          data-testid="heard"
        >
          <p className="text-[0.58rem] font-bold uppercase tracking-wider text-dim">
            {ui('youSaid', lang)}
          </p>
          <p className="text-[0.84rem] font-medium text-chalk" lang={lang} data-testid="heard-text">
            {mic.interim ? (
              <span className="italic">{mic.interim}…</span>
            ) : (
              heard || <span className="text-dim">{ui('heardNothingYet', lang)}</span>
            )}
          </p>
        </div>
      )}

      {/* ------------------------------------------------------ text input */}
      <form
        data-testid="text-form"
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          tts.prime();
          const input = e.currentTarget.elements.namedItem('say') as HTMLInputElement | null;
          if (input?.value) {
            submit(input.value);
            input.value = '';
          }
        }}
      >
        <label className="sr-only" htmlFor="mitr-say">
          {ui('typeInstead', lang)}
        </label>
        <input
          id="mitr-say"
          name="say"
          data-testid="text-input"
          type="text"
          placeholder={ui('typeInstead', lang)}
          className="min-w-0 flex-1 rounded-full border border-edge bg-panel px-3 py-2 text-[0.82rem] text-chalk placeholder:text-dim/70 focus:border-ink focus:outline-none"
        />
        <button
          type="submit"
          data-testid="text-send"
          className="rounded-full bg-ink px-3.5 py-2 text-[0.76rem] font-bold text-white"
        >
          {ui('send', lang)}
        </button>
      </form>

      {/* -------------------------------------------------------- controls */}
      <div className="grid grid-cols-2 gap-1.5">
        {(['ctlRepeat', 'ctlSimpler', 'ctlHint', 'ctlWhere', 'ctlDone', 'ctlBack'] as const).map(
          (key) => (
            <button
              key={key}
              type="button"
              data-testid={`ctl-${key}`}
              onClick={() => {
                tts.prime();
                submit(ui(key, lang));
              }}
              className="rounded-xl border border-edge bg-panel px-2 py-2 text-[0.72rem] font-semibold text-chalk transition-colors hover:border-ink hover:bg-ink/15"
              lang={lang}
            >
              {ui(key, lang)}
            </button>
          ),
        )}
      </div>

      {objective && (
        <div className="paper-raise rounded-xl bg-cream p-2.5 text-screen-ink">
          <p className="hand text-[0.88rem] font-bold text-black/70">{t(objective.label, lang)}</p>
          <p className="mt-1 text-[0.8rem] leading-relaxed" lang={lang}>
            {t(objective.simple, lang)}
          </p>
        </div>
      )}

      {/* ----------------------------------------------------- goal picker */}
      {(phase.kind === 'idle' || phase.kind === 'done') && (
        <div className="flex flex-col gap-1.5">
          <p className="text-[0.62rem] font-bold uppercase tracking-wider text-dim">
            {ui('pickLesson', lang)}
          </p>
          {LIVE_GOALS.map((g) => (
            <button
              key={g.id}
              type="button"
              data-testid={`goal-${g.id}`}
              onClick={() => {
                tts.prime();
                setState((s) => startGoal(s, g));
              }}
              className="rounded-xl border border-edge bg-panel px-3 py-2 text-start transition-colors hover:border-ink hover:bg-ink/10"
            >
              <span className="block text-[0.8rem] font-bold text-chalk" lang={lang}>
                {t(g.title, lang)}
              </span>
              <span className="block text-[0.64rem] text-dim">
                {g.site.name} · {g.verified ? ui('verified', lang) : ui('inYourBrowser', lang)}
              </span>
            </button>
          ))}
        </div>
      )}

      <footer className="mt-auto pt-2 text-[0.58rem] leading-relaxed text-dim" lang={lang}>
        {ui('promise', lang)}
      </footer>
    </div>
  );
}

/**
 * When opened as a normal tab with ?grant=mic, ask for the microphone. A side
 * panel usually cannot show that prompt; a tab can, and the grant then applies
 * to the whole extension origin.
 */
function MicGrant() {
  const [status, setStatus] = useState<'asking' | 'granted' | 'denied'>('asking');

  useEffect(() => {
    void (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
        setStatus('granted');
      } catch {
        setStatus('denied');
      }
    })();
  }, []);

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-[1.3rem] font-extrabold">AI Mitr · माइक की अनुमति</h1>
      {status === 'asking' && (
        <p className="text-dim">अनुमति माँग रहा हूँ… ब्राउज़र का सवाल आए तो “Allow” दबाइए।</p>
      )}
      {status === 'granted' && (
        <>
          <p className="text-[1rem] font-semibold text-good">
            ✓ हो गया! अब ये टैब बंद कर दीजिए और साइड पैनल में बोलिए।
          </p>
          <p className="text-[0.85rem] text-dim">
            Done. Close this tab and talk to Mitr in the side panel.
          </p>
        </>
      )}
      {status === 'denied' && (
        <>
          <p className="text-[0.95rem] font-semibold text-warn">
            अनुमति नहीं मिली। कोई बात नहीं — साइड पैनल में लिखकर भी बात कर सकते हैं।
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full bg-ink px-5 py-2.5 font-bold text-white"
          >
            फिर कोशिश करें
          </button>
        </>
      )}
    </div>
  );
}

const container = document.getElementById('root');
if (container) {
  const wantsGrant = new URLSearchParams(window.location.search).get('grant') === 'mic';
  createRoot(container).render(
    <StrictMode>{wantsGrant ? <MicGrant /> : <Panel />}</StrictMode>,
  );
}
