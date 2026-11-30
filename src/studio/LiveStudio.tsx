import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { HighlightOverlay } from '../components/HighlightOverlay';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis';
import { useVoiceInput } from '../hooks/useVoiceInput';
import { RealExcalidraw, sceneTypesOf } from './excalidrawHost';
import { StudioLoadBoundary } from './StudioLoadBoundary';
import type { SceneElement } from './excalidrawHost';
import { useStudioCoach } from './useStudioCoach';

/**
 * The studio — AI Mitr teaching a real application, on the web, with nothing
 * to install.
 *
 * The app below the dock is the genuine Excalidraw. The tutor reads its
 * accessibility tree, rings its real toolbar, and advances only when
 * Excalidraw itself confirms the learner did the work. Judges can open this at
 * localhost and be taught a real tool in Hindi within one click.
 */

interface Props {
  onExit: () => void;
}

/** Quick replies that cover what learners actually say when stuck. */
const QUICK = [
  { label: 'समझ नहीं आया', say: 'समझ नहीं आया' },
  { label: 'मदद चाहिए', say: 'मदद चाहिए' },
  { label: 'दोबारा बताओ', say: 'दोबारा बताओ' },
  { label: 'मैं कहाँ हूँ', say: 'मैं कहाँ हूँ' },
];

export function LiveStudio({ onExit }: Props) {
  const coach = useStudioCoach('hi');
  const [typed, setTyped] = useState('');
  const startedRef = useRef(false);

  /*
   * The hosted app starts below the dock, measured rather than guessed.
   *
   * Excalidraw puts its toolbar along the top edge, so a dock of assumed
   * height would sit on top of the very control the tutor is ringing — the
   * learner would see the ring and be unable to reach it. The dock's height
   * changes with the length of Mitr's line, so it is observed.
   */
  const dockRef = useRef<HTMLDivElement | null>(null);
  const [dockHeight, setDockHeight] = useState(112);
  useEffect(() => {
    const node = dockRef.current;
    if (!node) return;
    const measure = () => setDockHeight(node.getBoundingClientRect().height);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const tts = useSpeechSynthesis(undefined, 'hi-IN');
  const spokenRef = useRef('');

  const mic = useVoiceInput({
    lang: 'hi-IN',
    onFinal: (text) => coach.hear(text),
    spokenNow: () => spokenRef.current,
  });

  // Open the lesson once. The intro speaks while Excalidraw loads, so the wait
  // is filled with teaching rather than a spinner.
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    // The studio is always reached by a click or a spoken command, so there is
    // a user gesture behind this mount. Priming here spends it on unblocking
    // audio, rather than letting the first instruction be silently swallowed.
    tts.prime();
    coach.begin();
  }, [coach, tts]);

  // Speak each new line exactly once, keyed on the sequence number the session
  // bumps for every line change.
  const seq = coach.state.seq;
  const line = coach.state.line;
  useEffect(() => {
    if (!line) return;
    spokenRef.current = line;
    tts.speak(line, 1);
    // `seq` is the trigger; `line` is read from the same render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seq]);

  /*
   * Say something when the download is taking a long time.
   *
   * A spinner that never resolves reads as a broken product. Naming the likely
   * cause and pointing at the offline lesson respects a learner on a slow
   * connection, which is most of the people this is built for.
   */
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (coach.ready) return;
    const timer = window.setTimeout(() => setSlow(true), 12_000);
    return () => window.clearTimeout(timer);
  }, [coach.ready]);

  const onScene = useCallback(
    (elements: readonly SceneElement[]) => coach.reportScene(sceneTypesOf(elements)),
    [coach],
  );

  const submitTyped = () => {
    const text = typed.trim();
    if (!text) return;
    setTyped('');
    coach.hear(text);
  };

  const done = coach.state.phase.kind === 'done';

  return (
    <div className="fixed inset-0 z-0 bg-shell">
      {/* The real application. Everything above it is only guidance. */}
      <div
        ref={coach.rootRef}
        data-studio="stage"
        className="absolute inset-x-0 bottom-0"
        style={{ top: dockHeight + 18 }}
      >
        <StudioLoadBoundary onFallback={onExit}>
          <Suspense
            fallback={
              <div className="flex h-full items-center justify-center px-6 text-center">
                <p className="text-[0.9rem] text-dim">
                  {slow
                    ? 'असली Excalidraw आने में देर लग रही है — धीमा इंटरनेट हो सकता है। थोड़ा और रुकिए, या “बंद करें” दबाकर बिना इंटरनेट वाला पाठ कर लीजिए।'
                    : 'असली Excalidraw खुल रहा है… एक पल'}
                </p>
              </div>
            }
          >
            <RealExcalidraw
              theme="dark"
              langCode="hi-IN"
              onChange={onScene}
              UIOptions={{ canvasActions: { loadScene: false } }}
            />
          </Suspense>
        </StudioLoadBoundary>
      </div>

      {/* The ring. Dimming the rest is what makes a wrong click nearly impossible. */}
      <HighlightOverlay
        box={done ? null : coach.box}
        shape={coach.shape}
        label={coach.label}
        stepNumber={coach.stepNumber}
        verified={coach.verified}
        onBlockedClick={() => coach.hear('मदद चाहिए')}
      />

      {/* Mitr's dock. Above the overlay, so the tutor is never dimmed. */}
      <div ref={dockRef} className="pointer-events-none fixed inset-x-0 top-0 z-[60] px-3 pt-3">
        <div className="pointer-events-auto mx-auto flex max-w-5xl items-start gap-3 rounded-[0.8rem] border border-edge bg-panel/95 px-3.5 py-2.5 shadow-lg backdrop-blur">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[0.7rem] font-bold text-ink-soft">AI Mitr</span>
              {coach.totalSteps > 0 && coach.stepNumber > 0 && !done && (
                <span
                  data-studio="step"
                  className="rounded-full bg-white/10 px-2 py-0.5 text-[0.6rem] font-bold text-dim"
                >
                  क़दम {coach.stepNumber}/{coach.totalSteps}
                </span>
              )}
              {!coach.ready && (
                <span className="text-[0.6rem] text-dim/70">Excalidraw लोड हो रहा है…</span>
              )}
            </div>
            <p
              data-studio="line"
              aria-live="polite"
              className="mt-0.5 text-[0.86rem] leading-snug text-chalk"
            >
              {line}
            </p>
            {coach.state.notice && (
              <p className="mt-1 text-[0.7rem] text-amber-300/90">{coach.state.notice}</p>
            )}
            {mic.interim && (
              <p className="mt-1 text-[0.72rem] italic text-dim">“{mic.interim}”</p>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {QUICK.map((q) => (
                <button
                  key={q.say}
                  type="button"
                  onClick={() => coach.hear(q.say)}
                  className="rounded-full border border-edge bg-shell/70 px-2.5 py-1 text-[0.68rem] text-dim transition hover:text-chalk"
                >
                  {q.label}
                </button>
              ))}
            </div>

            <div className="mt-2 flex items-center gap-2">
              <input
                id="mitr-studio-typed"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') submitTyped();
                }}
                placeholder="माइक न हो तो यहाँ लिखिए…"
                aria-label="मित्र से बात कीजिए — टाइप करके"
                className="min-w-0 flex-1 rounded-[0.5rem] border border-edge bg-shell/80 px-2.5 py-1.5 text-[0.78rem] text-chalk outline-none placeholder:text-dim/60 focus:border-ink"
              />
              <button
                type="button"
                onClick={submitTyped}
                className="rounded-[0.5rem] bg-ink px-3 py-1.5 text-[0.75rem] font-bold text-white transition hover:bg-ink-deep"
              >
                भेजें
              </button>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-center gap-1.5">
            {mic.supported && (
              <button
                type="button"
                aria-label="बोलने के लिए दबाकर रखिए"
                data-studio="mic"
                onPointerDown={() => {
                  tts.prime();
                  mic.beginPush();
                }}
                onPointerUp={() => mic.endPush()}
                onPointerLeave={() => mic.endPush()}
                className={`grid h-11 w-11 place-items-center rounded-full border text-[1.05rem] transition ${
                  mic.listening
                    ? 'border-ink bg-ink text-white'
                    : 'border-edge bg-shell/80 text-dim hover:text-chalk'
                }`}
              >
                🎙️
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                tts.cancel();
                onExit();
              }}
              className="rounded-[0.5rem] border border-edge px-2.5 py-1 text-[0.68rem] text-dim transition hover:text-chalk"
            >
              बंद करें
            </button>
          </div>
        </div>
      </div>

      {done && (
        <div className="pointer-events-none fixed inset-0 z-[70] grid place-items-center px-4">
          <div className="pointer-events-auto max-w-md rounded-[0.9rem] border border-edge bg-panel px-5 py-5 text-center shadow-2xl">
            <p className="text-[1.6rem]">🎉</p>
            <h2 className="mt-1 text-[1.05rem] font-bold text-chalk">
              आपने असली Excalidraw में पोस्टर बना लिया
            </h2>
            <p className="mt-2 text-[0.8rem] leading-relaxed text-dim">
              ये कोई नक़ल नहीं थी — वही Excalidraw जो दुनिया भर में इस्तेमाल होता है। जो आपने अभी
              किया, वो आप अकेले भी कर सकते हैं।
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={coach.restart}
                className="rounded-[0.55rem] bg-ink px-3.5 py-1.5 text-[0.78rem] font-bold text-white transition hover:bg-ink-deep"
              >
                फिर से सिखाओ
              </button>
              <button
                type="button"
                onClick={onExit}
                className="rounded-[0.55rem] border border-edge px-3.5 py-1.5 text-[0.78rem] text-dim transition hover:text-chalk"
              >
                और क्या सीख सकता हूँ?
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
