import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Lang, TargetId, VoiceStatus } from './types';
import { CompletionScreen } from './components/CompletionScreen';
import { DemoModePanel } from './components/DemoModePanel';
import { HighlightOverlay } from './components/HighlightOverlay';
import { LearningPathsPreview } from './components/LearningPathsPreview';
import { MicPermissionCard } from './components/MicPermissionCard';
import { NotchDock } from './components/NotchDock';
import { Cheer, PaperCard, StepRail, SuggestionPills } from './components/Paper';
import { PracticePanel } from './components/PracticePanel';
import { RealSiteCard } from './components/RealSiteCard';
import { StudioCard } from './studio/StudioCard';
import { LiveStudio } from './studio/LiveStudio';
import { STUDIO_GOALS } from './studio/studioGoals';
import { routeGoal } from './live/planner';
import { PosterWorkspace } from './components/workspace/PosterWorkspace';
import { exportPosterPng } from './components/workspace/PosterPreview';
import { LESSON_TASK, POSTER_LESSON } from './content/posterLesson';
import { RESPONSES } from './content/responses';
import { recognise } from './engine/intentEngine';
import {
  activeTarget,
  currentStepIndex,
  initialLessonState,
  lessonReducer,
} from './engine/lessonReducer';
import { initialPosterState, posterReducer } from './engine/posterReducer';
import { useChime } from './hooks/useChime';
import { useIdleTimer } from './hooks/useIdleTimer';
import { usePersistProgress, useProgress } from './hooks/useProgress';
import { probeMicrophone, useVoiceInput } from './hooks/useVoiceInput';
import { useSpeechSynthesis } from './hooks/useSpeechSynthesis';
import { useTargetRect } from './hooks/useTargetRect';
import { useWisprDictation } from './hooks/useWisprDictation';

const IDLE_MS = 15_000;

/** Vocabulary a recogniser is unlikely to know, sent to Wispr as dictionary_context. */
const DICTIONARY = ['पोस्टर', 'सिलाई', 'अल्टरेशन', 'ब्लाउज़', 'WhatsApp', 'मित्र', 'फ़ॉन्ट', 'छूट'];

const SUGGESTIONS = [
  { text: 'समझ नहीं आया' },
  { text: 'दोबारा बताओ' },
  { text: 'ये बटन क्या करता है' },
  { text: 'अब मुझे खुद करने दो' },
];

export default function App() {
  const [lesson, dispatchLesson] = useReducer(lessonReducer, initialLessonState);
  const [poster, dispatchPoster] = useReducer(posterReducer, initialPosterState);

  const [lang, setLang] = useState<Lang>('hi');
  const [demoMode, setDemoMode] = useState(false);
  // True while a real application is being taught in place of the page.
  const [studio, setStudio] = useState(false);
  const [micGranted, setMicGranted] = useState(false);
  const [lastHeard, setLastHeard] = useState('');
  const [pillsHidden, setPillsHidden] = useState(false);
  const [useWispr, setUseWispr] = useState(false);

  const micProbe = useMemo(() => probeMicrophone(), []);
  const chime = useChime();
  const { saved, save, clear } = useProgress();

  // ------------------------------------------------------------------ speech out
  const spokenNowRef = useRef('');

  const handleSpeechDone = useCallback(() => {
    spokenNowRef.current = '';
    dispatchLesson({ type: 'SPEECH_DONE' });
  }, []);

  const tts = useSpeechSynthesis(handleSpeechDone);

  const spokenNow = useCallback(() => spokenNowRef.current, []);

  const spokenRef = useRef(0);
  useEffect(() => {
    const utterance = lesson.utterance;
    if (!utterance || utterance.id === spokenRef.current) return;
    spokenRef.current = utterance.id;
    spokenNowRef.current = utterance.text;
    tts.speak(utterance.text, lesson.rate);
  }, [lesson.utterance, lesson.rate, tts]);

  // ------------------------------------------------------------------- speech in
  const phaseRef = useRef(lesson.phase.kind);
  phaseRef.current = lesson.phase.kind;
  const posterRef = useRef(poster);
  posterRef.current = poster;

  /** Drive the built-in practice lesson, which needs no network at all. */
  const routeToPractice = useCallback(
    (transcript: string, alternatives: string[] = []) => {
      setLastHeard(transcript);
      dispatchLesson({ type: 'TRANSCRIPT_FINAL', transcript });

      const phase = phaseRef.current;
      const bias = phase === 'confirming' || phase === 'understanding' ? (['YES', 'NO'] as const) : undefined;
      const result = recognise(transcript, alternatives, bias ? { bias } : {});

      // "रुको" must silence Mitr at once, before any new line is queued.
      if (result.intent === 'STOP_SPEAKING' && result.decision === 'execute') {
        spokenNowRef.current = '';
        tts.cancel();
      }

      dispatchLesson({ type: 'INTENT', result, poster: posterRef.current });
    },
    [tts],
  );

  /*
   * Everything the learner says arrives here first.
   *
   * Asking to be taught a real application wins over the built-in practice
   * lesson, because that is what the learner actually asked for: say "Excalidraw
   * chalao" and the real Excalidraw opens and teaches, rather than a rehearsal
   * of it. The practice lesson stays for anyone with no usable network.
   */
  const routeUtterance = useCallback(
    (transcript: string, alternatives: string[] = []) => {
      if (routeGoal(transcript, STUDIO_GOALS)) {
        setLastHeard(transcript);
        tts.cancel();
        setStudio(true);
        return;
      }
      routeToPractice(transcript, alternatives);
    },
    [routeToPractice, tts],
  );

  const handleMicError = useCallback((reason: string) => {
    switch (reason) {
      case 'denied':
        setDemoMode(true);
        dispatchLesson({ type: 'RECOGNITION_ERROR', message: RESPONSES.micDenied });
        break;
      case 'nodevice':
        setDemoMode(true);
        dispatchLesson({ type: 'RECOGNITION_ERROR', message: RESPONSES.micUnsupported });
        break;
      case 'network':
        setDemoMode(true);
        dispatchLesson({ type: 'RECOGNITION_ERROR', message: RESPONSES.networkError });
        break;
      default:
        break; // no-speech and friends are not errors worth a banner
    }
  }, []);

  // Barge-in lives in `onOrbDown`: pressing to speak cancels Mitr mid-sentence.
  // In always-listen there is deliberately no speech-onset interrupt — the
  // recogniser hears Mitr's own voice through the speakers, so cancelling on
  // onset would make it chop off its own instructions. There, interrupting is
  // handled one level up, on the transcript: "रुको" is short enough that echo
  // suppression never discards it, and it stops speech at once.

  const mic = useVoiceInput({
    lang: lang === 'hi' ? 'hi-IN' : 'en-IN',
    onFinal: routeUtterance,
    onError: (err) => handleMicError(err.kind),
    spokenNow,
  });

  const wispr = useWisprDictation({ onFinal: routeUtterance, dictionary: DICTIONARY });
  const wisprActive = wispr.configured && useWispr;

  // --------------------------------------------------------- workspace plumbing
  useEffect(() => {
    dispatchLesson({ type: 'POSTER_CHANGED', poster });
  }, [poster]);

  const resetSeqRef = useRef(lesson.workspaceResetSeq);
  useEffect(() => {
    if (lesson.workspaceResetSeq !== resetSeqRef.current) {
      resetSeqRef.current = lesson.workspaceResetSeq;
      dispatchPoster({ type: 'RESET' });
    }
  }, [lesson.workspaceResetSeq]);

  const stepRef = useRef<number | null>(null);
  useEffect(() => {
    const index = currentStepIndex(lesson);
    if (index !== null && stepRef.current !== null && index > stepRef.current) chime('step');
    if (lesson.phase.kind === 'completed') chime('done');
    stepRef.current = index;
  }, [lesson, chime]);

  // ------------------------------------------------------------------- progress
  const started = lesson.phase.kind !== 'welcome' && lesson.phase.kind !== 'listening';
  usePersistProgress(currentStepIndex(lesson), lesson.rate, started, save);

  useIdleTimer(
    lesson.phase.kind === 'guided' || lesson.phase.kind === 'practice',
    IDLE_MS,
    lesson.subtitle,
    () => dispatchLesson({ type: 'IDLE' }),
  );

  // ------------------------------------------------------------------ highlight
  const stepIndex = currentStepIndex(lesson);
  const step = stepIndex === null ? null : POSTER_LESSON[stepIndex];
  const target = activeTarget(lesson) as TargetId | null;
  const box = useTargetRect(target, [poster.designCreated, lesson.phase.kind, stepIndex]);
  const verified = step ? step.verify(poster) : false;

  // ---------------------------------------------------------------- interaction
  const micUsable = micProbe === 'ok' && !demoMode;
  const releaseTimer = useRef<number | null>(null);

  const onOrbDown = useCallback(() => {
    if (tts.speaking) {
      spokenNowRef.current = '';
      tts.cancel();
    }
    if (wisprActive) {
      wispr.press();
      return;
    }
    if (!micUsable) return;
    if (releaseTimer.current !== null) {
      window.clearTimeout(releaseTimer.current);
      releaseTimer.current = null;
    }
    if (!micGranted) setMicGranted(true);
    dispatchLesson({ type: 'MIC_PRESSED' });
    mic.beginPush();
  }, [micGranted, micUsable, mic, tts, wisprActive, wispr]);

  const onOrbUp = useCallback(() => {
    if (wisprActive) {
      wispr.release();
      return;
    }
    if (!micUsable) return;
    // Force the utterance to finalise. In push-to-talk, disarm after a short
    // grace period so the final result still lands; in always-on, stay armed.
    // The session closes itself once the final arrives, so there is no grace
    // window during which a restart could capture stray audio.
    mic.endPush();
  }, [micUsable, mic, wisprActive, wispr]);

  /**
   * Always-on is derived from the voice hook, never stored separately. A stored
   * flag drifts: an error (denied mic, wedged speech service) tears the session
   * down inside the hook, and the dock goes on showing "listening" while nothing
   * is. Reading the hook's own mode makes that state impossible to misreport.
   */
  const alwaysOn = mic.mode === 'handsfree';

  const toggleAlways = useCallback(() => {
    if (alwaysOn) {
      mic.stop();
      return;
    }
    if (!micGranted) setMicGranted(true);
    mic.beginHandsFree();
  }, [alwaysOn, mic, micGranted]);

  useEffect(() => {
    return () => {
      if (releaseTimer.current !== null) window.clearTimeout(releaseTimer.current);
    };
  }, []);

  const handleExport = useCallback(() => {
    dispatchPoster({ type: 'EXPORT' });
    exportPosterPng(poster);
  }, [poster]);

  const handleRestart = useCallback(() => {
    spokenNowRef.current = '';
    tts.cancel();
    mic.stop();
    clear();
    setLastHeard('');
    dispatchLesson({ type: 'RESTART' });
  }, [clear, mic, tts]);

  const say = useCallback((text: string) => routeUtterance(text), [routeUtterance]);

  // ----------------------------------------------------------------- voice state
  const status: VoiceStatus = tts.speaking
    ? 'speaking'
    : wispr.recording
      ? 'listening'
      : mic.listening
        ? 'listening'
        : wispr.busy || lesson.phase.kind === 'understanding'
          ? 'thinking'
          : !micUsable && !wisprActive
            ? 'unsupported'
            : lesson.notice
              ? 'error'
              : 'idle';

  const demoReason =
    micProbe === 'unsupported'
      ? RESPONSES.micUnsupported
      : micProbe === 'insecure'
        ? RESPONSES.micInsecure
        : RESPONSES.micDenied;

  const showMicCard = !micGranted && !demoMode && micProbe === 'ok' && lesson.phase.kind === 'welcome';
  const inPractice = lesson.phase.kind === 'practice';
  const complete = lesson.phase.kind === 'completed';
  const recovering = lesson.phase.kind === 'recovering';

  if (studio) {
    return <LiveStudio onExit={() => setStudio(false)} />;
  }

  return (
    <div className="min-h-dvh">
      <NotchDock
        status={status}
        subtitle={lesson.subtitle}
        notice={lesson.notice ?? wispr.error}
        interim={mic.interim}
        lastHeard={lastHeard}
        armed={mic.mode !== 'idle'}
        rate={lesson.rate}
        onOrbDown={onOrbDown}
        onOrbUp={onOrbUp}
        onToggleAlways={toggleAlways}
        alwaysOn={alwaysOn}
        onRepeat={() => say('दोबारा बताओ')}
        onSlower={() => say('धीरे बोलो')}
        onHint={() => dispatchLesson({ type: 'REQUEST_HINT' })}
        onBack={() => say('वापस चलो')}
        canBack={stepIndex !== null && stepIndex > 0}
        canHint={stepIndex !== null || inPractice}
        micUsable={micUsable || wisprActive}
      />

      <main className="mx-auto max-w-5xl px-4 pb-10 pt-[11.5rem] sm:px-6">
        {/* ----------------------------------------------------- brand row */}
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <span className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-[0.6rem] bg-ink text-white ink-glow">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="7" stroke="currentColor" strokeWidth="2.4" />
                <circle cx="12" cy="12" r="2.4" fill="currentColor" />
              </svg>
            </span>
            <span className="text-[1.05rem] font-extrabold tracking-tight">AI Mitr</span>
            <span className="hand hidden text-[0.95rem] text-dim sm:inline">
              सीखने में आपका मित्र
            </span>
          </span>

          <div className="ms-auto flex flex-wrap items-center gap-1.5">
            {started && (
              <span className="rounded-full bg-panel/80 px-2.5 py-1 text-[0.66rem] font-bold text-dim ring-1 ring-edge">
                {LESSON_TASK}
              </span>
            )}
            {wispr.configured && (
              <button
                type="button"
                onClick={() => setUseWispr((v) => !v)}
                aria-pressed={useWispr}
                title="Wispr Flow से बोलिए"
                className={`rounded-full px-2.5 py-1 text-[0.66rem] font-bold transition-colors ${
                  useWispr ? 'bg-ink text-white' : 'bg-panel/80 text-dim ring-1 ring-edge hover:text-chalk'
                }`}
              >
                Wispr Flow{wispr.lastLatencyMs ? ` · ${wispr.lastLatencyMs}ms` : ''}
              </button>
            )}
            {/*
              This sets the language the MICROPHONE listens for, not the
              interface language. AI Mitr's interface is Hindi by design — its
              learner is someone for whom an English interface is the barrier.
              Labelling this "भाषा" alone made it look like a UI switch that
              did nothing, so it says what it actually does.
            */}
            <label className="flex items-center gap-1.5 rounded-full bg-panel/80 px-2.5 py-1 ring-1 ring-edge">
              <span aria-hidden="true" className="text-[0.68rem] font-bold text-dim">
                🎙️
              </span>
              <select
                aria-label="माइक किस भाषा में सुने — voice input language"
                value={lang}
                onChange={(e) => setLang(e.target.value as Lang)}
                className="bg-transparent text-[0.68rem] font-bold text-chalk focus:outline-none"
              >
                <option value="hi">हिंदी सुनो</option>
                <option value="en">Listen in English</option>
              </select>
            </label>
            <button
              type="button"
              onClick={() => setDemoMode((d) => !d)}
              aria-pressed={demoMode}
              className={`rounded-full px-2.5 py-1 text-[0.68rem] font-bold transition-colors ${
                demoMode ? 'bg-ink text-white' : 'bg-panel/80 text-dim ring-1 ring-edge hover:text-chalk'
              }`}
            >
              डेमो मोड
            </button>
            <button
              type="button"
              onClick={handleRestart}
              className="rounded-full bg-panel/80 px-2.5 py-1 text-[0.68rem] font-bold text-dim ring-1 ring-edge transition-colors hover:text-chalk"
            >
              फिर से
            </button>
          </div>
        </div>

        {micProbe === 'insecure' && (
          <p className="mb-4 rounded-[0.7rem] border border-warn/35 bg-warn/12 px-4 py-3 text-[0.84rem] font-semibold text-warn">
            ⚠️ माइक के लिए <code className="font-mono">http://localhost:3000</code> पर खोलिए। तब तक
            डेमो मोड इस्तेमाल कर सकते हैं।
          </p>
        )}

        {complete ? (
          <CompletionScreen poster={poster} onRestart={handleRestart} />
        ) : (
          <>
            {showMicCard && (
              <div className="mb-4">
                <MicPermissionCard
                  onAllow={() => {
                    setMicGranted(true);
                    onOrbDown();
                    window.setTimeout(onOrbUp, 2500);
                  }}
                  onSkip={() => {
                    setMicGranted(true);
                    setDemoMode(true);
                  }}
                />
              </div>
            )}

            {/* ------------------------------------------- step badges */}
            {stepIndex !== null && (
              <div className="mb-3.5 overflow-x-auto pb-1">
                <StepRail steps={POSTER_LESSON} current={stepIndex} />
              </div>
            )}

            <div className="grid gap-4 lg:grid-cols-[1fr_15rem]">
              <div className="flex min-w-0 flex-col gap-4">
                <StudioCard
                  onOpen={() => setStudio(true)}
                  onPractice={() => routeToPractice('मुझे पोस्टर बनाना सीखना है')}
                />

                {inPractice && (
                  <PracticePanel
                    poster={poster}
                    onHint={() => dispatchLesson({ type: 'REQUEST_HINT' })}
                  />
                )}

                <PosterWorkspace poster={poster} dispatch={dispatchPoster} onExport={handleExport} />

                <SuggestionPills
                  items={SUGGESTIONS}
                  onPick={say}
                  onDismiss={() => setPillsHidden(true)}
                  hidden={pillsHidden}
                  onRestore={() => setPillsHidden(false)}
                />

                {(!micUsable || demoMode) && !wisprActive && (
                  <DemoModePanel reason={demoReason} onUtterance={say} onTyped={say} />
                )}

                <RealSiteCard />

                <LearningPathsPreview
                  onFutureClick={() => tts.speak(RESPONSES.futurePath, lesson.rate)}
                />
              </div>

              {/* --------------------------------- paper explanation rail */}
              <aside className="flex flex-col gap-3" aria-label="मित्र की पर्ची">
                {step && (
                  <PaperCard
                    tone={recovering ? 'peach' : verified ? 'mint' : 'butter'}
                    title={recovering ? 'घबराइए नहीं' : verified ? 'हो गया' : `चरण ${stepIndex! + 1}`}
                    icon={recovering ? '🫱' : verified ? '✓' : '✏️'}
                    tilt={-1.1}
                  >
                    {verified ? step.why : step.simple}
                  </PaperCard>
                )}

                {verified && (
                  <div className="flex justify-center">
                    <Cheer>शाबाश!</Cheer>
                  </div>
                )}

                {!step && !inPractice && (
                  <PaperCard tone="sky" title="कैसे शुरू करें" icon="🎙️" tilt={0.8}>
                    नीले गोले को दबाकर बोलिए — “मुझे Excalidraw चलाओ”। असली ऐप खुलकर सिखाएगा। आपकी
                    आवाज़ कहीं सेव नहीं होती।
                  </PaperCard>
                )}

                <PaperCard tone="news" title="मित्र का वादा" icon="🤝" tilt={0.6}>
                  मैं आपका काम खुद नहीं करूँगा। हर कदम आप करेंगे, मैं सिर्फ़ रास्ता दिखाऊँगा।
                </PaperCard>
              </aside>
            </div>
          </>
        )}

        {saved && saved.started && lesson.phase.kind === 'welcome' && (
          <p className="mt-4 rounded-[0.7rem] border border-edge bg-panel/70 px-4 py-3 text-[0.8rem]">
            पिछली बार आप चरण {saved.stepIndex + 1} पर थे।{' '}
            <button
              type="button"
              className="font-bold text-ink underline"
              onClick={() =>
                dispatchLesson({ type: 'HYDRATE', stepIndex: saved.stepIndex, rate: saved.rate })
              }
            >
              वहीं से जारी रखें
            </button>
          </p>
        )}

        <footer className="mt-8 border-t border-edge pt-4 text-[0.68rem] leading-relaxed text-dim">
          AI Mitr — भारत के लिए आवाज़-पहले डिजिटल शिक्षण साथी. यह प्रोटोटाइप ब्राउज़र की अपनी Web Speech
          सुविधाओं और एक नियम-आधारित शिक्षण इंजन पर चलता है; कोई AI मॉडल API या secret key ज़रूरी नहीं.
          Chrome में आवाज़ पहचान ब्राउज़र की सेवा से होती है, इसलिए इंटरनेट चाहिए.
          {tts.voiceName ? ` आवाज़: ${tts.voiceName}.` : ''}
        </footer>
      </main>

      <HighlightOverlay
        box={target && box ? box : null}
        shape={step?.shape ?? 'ring'}
        label={step?.label ?? ''}
        stepNumber={(stepIndex ?? 0) + 1}
        verified={verified}
        onBlockedClick={() => {
          if (target) dispatchLesson({ type: 'WRONG_TARGET_CLICK', target });
        }}
      />
    </div>
  );
}
