import { useCallback, useEffect, useRef, useState } from 'react';
import { normalise, tokens } from '../engine/normalise';

/**
 * Voice input, rebuilt around one hard rule: **one recognition object per
 * listening session, and results from an older session are discarded.**
 *
 * ## Why the previous version misbehaved
 *
 * It kept a single `SpeechRecognition` instance for the lifetime of the panel
 * and restarted it on every `onend`. Two failures followed:
 *
 *  - Chrome keeps the cumulative `results` list on the recognition object. After
 *    a stop/start cycle, previously-final results could be delivered again, so
 *    the tutor answered something the learner had said a minute ago.
 *  - `continuous = true` plus automatic restart fought press-and-hold: releasing
 *    called `stop()`, which fired `onend`, which restarted recognition, which
 *    then captured room noise and produced a late, unrelated transcript.
 *
 * ## The model now
 *
 * A *session* is one unit of listening with a monotonic `generation` number.
 * Every handler is bound to the generation that created it and returns
 * immediately if it is no longer current. Starting a session always builds a
 * fresh `SpeechRecognition`; ending one tears it down. Nothing is reused, so
 * nothing can leak across sessions.
 *
 * Two explicit modes, with different and simple semantics:
 *
 *  - `push`      one utterance. `continuous = false`. Never auto-restarts.
 *  - `handsfree` keeps listening. `continuous = true`. Restarts into a NEW
 *                generation when the browser ends the stream on its own.
 */

export type MicReason = 'ok' | 'unsupported' | 'insecure' | 'denied' | 'nodevice' | 'network';
export type VoiceMode = 'idle' | 'push' | 'handsfree';

export interface VoiceError {
  kind: 'denied' | 'nodevice' | 'network' | 'nospeech' | 'unsupported' | 'other';
  /** Whether the learner can simply try again. */
  retryable: boolean;
  detail: string;
}

export interface VoiceInput {
  supported: boolean;
  reason: MicReason;
  mode: VoiceMode;
  /** The browser is actively listening right now. */
  listening: boolean;
  /** Live partial transcript for the current utterance only. */
  interim: string;
  /** Last error, for the UI to show. Cleared when a new session starts. */
  error: VoiceError | null;
  /** Press-and-hold: begin one utterance. */
  beginPush: () => void;
  /** Release: finalise that utterance and stop. */
  endPush: () => void;
  /** Keep listening until stopped. */
  beginHandsFree: () => void;
  /** Stop whatever is running. */
  stop: () => void;
  clearError: () => void;
}

interface Options {
  lang: string;
  /** Called at most once per utterance, only from the current session. */
  onFinal: (transcript: string, alternatives: string[]) => void;
  onError?: (error: VoiceError) => void;
  /** Spoken text right now, for echo suppression in hands-free mode. */
  spokenNow?: () => string;
}

function getCtor(): typeof SpeechRecognition | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & {
    SpeechRecognition?: typeof SpeechRecognition;
    webkitSpeechRecognition?: typeof SpeechRecognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function probeMicrophone(): MicReason {
  if (typeof window === 'undefined') return 'unsupported';
  if (getCtor() === null) return 'unsupported';
  if (!window.isSecureContext) return 'insecure';
  return 'ok';
}

/**
 * Is this transcript just the tutor's own voice returning through the speakers?
 *
 * Tokenising MUST go through the shared Devanagari-safe normaliser: vowel signs
 * and the halant are `Mn` marks, not letters, so a `\p{L}` class shatters every
 * Hindi word into single characters.
 */
export function isEcho(transcript: string, spoken: string): boolean {
  const words = (value: string) => tokens(normalise(value)).filter((w) => w.length > 1);
  const heard = words(transcript);
  const said = new Set(words(spoken));
  if (heard.length === 0 || said.size === 0) return false;
  // Short interjections are the interrupt commands; never suppress them.
  if (heard.length <= 2) return false;
  return heard.filter((w) => said.has(w)).length / heard.length >= 0.6;
}

const RESTART_DELAY_MS = 300;
/** If the engine never reports `onstart`, the service is wedged. */
const START_TIMEOUT_MS = 4_000;
/** After release, how long to wait for the trailing final before giving up. */
const FINAL_TIMEOUT_MS = 5_000;

export function useVoiceInput({ lang, onFinal, onError, spokenNow }: Options): VoiceInput {
  const [reason, setReason] = useState<MicReason>(() => probeMicrophone());
  const [mode, setMode] = useState<VoiceMode>('idle');
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<VoiceError | null>(null);

  /** Monotonic session id. Everything is validated against this. */
  const genRef = useRef(0);
  const activeRef = useRef<SpeechRecognition | null>(null);
  const modeRef = useRef<VoiceMode>('idle');
  const restartTimerRef = useRef<number | null>(null);
  /** Guards against delivering two finals for one utterance in push mode. */
  const deliveredRef = useRef(false);
  /**
   * Watchdogs. Chrome's recogniser talks to a network service; when that service
   * is slow or unreachable it can fail to fire `onstart`, `onresult` or `onend`
   * at all. Without these the orb sticks on "listening" forever, which is
   * exactly the "sometimes nothing happens" the learner reported.
   */
  const startGuardRef = useRef<number | null>(null);
  const finalGuardRef = useRef<number | null>(null);

  const onFinalRef = useRef(onFinal);
  const onErrorRef = useRef(onError);
  const spokenNowRef = useRef(spokenNow);
  onFinalRef.current = onFinal;
  onErrorRef.current = onError;
  spokenNowRef.current = spokenNow;
  const langRef = useRef(lang);
  langRef.current = lang;

  const supported = reason !== 'unsupported' && reason !== 'insecure';

  /** Tear down the current session. Any later event from it is ignored. */
  const clearGuards = useCallback(() => {
    for (const ref of [startGuardRef, finalGuardRef]) {
      if (ref.current !== null) {
        window.clearTimeout(ref.current);
        ref.current = null;
      }
    }
  }, []);

  const teardown = useCallback(() => {
    genRef.current += 1; // invalidate every handler bound to the old generation
    clearGuards();
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    const recognition = activeRef.current;
    activeRef.current = null;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.onstart = null;
      recognition.onspeechstart = null;
      try {
        recognition.abort();
      } catch {
        /* already stopped */
      }
    }
    setListening(false);
    setInterim('');
  }, [clearGuards]);

  const raise = useCallback((kind: VoiceError['kind'], detail: string, retryable: boolean) => {
    const next: VoiceError = { kind, retryable, detail };
    setError(next);
    onErrorRef.current?.(next);
  }, []);

  /**
   * Build and start a brand-new recognition session.
   *
   * `generation` is captured by every handler; a handler whose generation is
   * stale does nothing. This is what makes an old utterance impossible to
   * deliver after the learner has moved on.
   */
  const startSession = useCallback(
    (nextMode: 'push' | 'handsfree') => {
      const Ctor = getCtor();
      if (!Ctor || !window.isSecureContext) {
        raise('unsupported', 'SpeechRecognition unavailable', false);
        return;
      }

      teardown();
      const generation = genRef.current;
      modeRef.current = nextMode;
      setMode(nextMode);
      setError(null);
      deliveredRef.current = false;

      const recognition = new Ctor();
      recognition.lang = langRef.current;
      recognition.continuous = nextMode === 'handsfree';
      recognition.interimResults = true;
      recognition.maxAlternatives = 3;

      const current = () => generation === genRef.current;

      recognition.onstart = () => {
        if (!current()) return;
        if (startGuardRef.current !== null) {
          window.clearTimeout(startGuardRef.current);
          startGuardRef.current = null;
        }
        setListening(true);
      };

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        if (!current()) return;

        let partial = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          if (!result) continue;
          const primary = result[0];
          if (!primary) continue;

          if (!result.isFinal) {
            partial += primary.transcript;
            continue;
          }

          const transcript = primary.transcript.trim();
          if (!transcript) continue;

          // Push mode is one utterance. Anything after the first final for this
          // session is a duplicate and must not reach the tutor.
          if (modeRef.current === 'push' && deliveredRef.current) continue;

          // Hands-free listens while the tutor talks, so filter its own voice.
          if (modeRef.current === 'handsfree') {
            const spoken = spokenNowRef.current?.() ?? '';
            if (spoken && isEcho(transcript, spoken)) {
              setInterim('');
              continue;
            }
          }

          const alternatives: string[] = [];
          for (let a = 1; a < result.length; a += 1) {
            const alt = result[a];
            if (alt?.transcript) alternatives.push(alt.transcript.trim());
          }

          deliveredRef.current = true;
          if (finalGuardRef.current !== null) {
            window.clearTimeout(finalGuardRef.current);
            finalGuardRef.current = null;
          }
          setInterim('');
          onFinalRef.current(transcript, alternatives);

          if (modeRef.current === 'push') {
            // Done with this utterance. Close the session immediately so no
            // further event from it can ever be delivered.
            teardown();
            modeRef.current = 'idle';
            setMode('idle');
            return;
          }
        }
        if (partial) setInterim(partial);
      };

      recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        if (!current()) return;
        switch (event.error) {
          case 'not-allowed':
          case 'service-not-allowed':
            setReason('denied');
            raise('denied', event.error, false);
            teardown();
            modeRef.current = 'idle';
            setMode('idle');
            break;
          case 'audio-capture':
            setReason('nodevice');
            raise('nodevice', event.error, false);
            teardown();
            modeRef.current = 'idle';
            setMode('idle');
            break;
          case 'network':
            setReason('network');
            raise('network', event.error, true);
            teardown();
            modeRef.current = 'idle';
            setMode('idle');
            break;
          case 'no-speech':
            // Not a failure, but the learner must be told, or silence looks
            // identical to the product being broken.
            raise('nospeech', event.error, true);
            break;
          case 'aborted':
            break;
          default:
            raise('other', event.error, true);
        }
      };

      recognition.onend = () => {
        if (!current()) return;
        setListening(false);
        setInterim('');

        // Only hands-free comes back, and it comes back as a NEW generation
        // rather than restarting the same object.
        if (modeRef.current === 'handsfree') {
          restartTimerRef.current = window.setTimeout(() => {
            restartTimerRef.current = null;
            if (modeRef.current === 'handsfree') startSession('handsfree');
          }, RESTART_DELAY_MS);
        } else {
          // Push mode ended. Close out now and cancel the release watchdog:
          // the orb must return to idle the moment the stream ends, instead of
          // sitting dead until FINAL_TIMEOUT_MS expires.
          //
          // Deliberately no error here. A hold that produced no transcript is
          // ordinary — the learner changed their mind, or released early — and
          // flashing a failure banner every time would make a working product
          // look broken. The watchdog in `endPush` still explains the case that
          // genuinely is broken: a stream that never ends at all.
          clearGuards();
          modeRef.current = 'idle';
          setMode('idle');
        }
      };

      activeRef.current = recognition;

      const giveUp = (kind: VoiceError['kind'], detail: string) => {
        if (!current()) return;
        raise(kind, detail, true);
        teardown();
        modeRef.current = 'idle';
        setMode('idle');
      };

      startGuardRef.current = window.setTimeout(() => {
        startGuardRef.current = null;
        giveUp('network', 'speech service did not start');
      }, START_TIMEOUT_MS);

      const attemptStart = (retry: boolean) => {
        try {
          recognition.start();
        } catch (err) {
          // Chrome throws InvalidStateError when a previous recognition is
          // still shutting down. One retry clears that; anything else is real.
          if (retry) {
            window.setTimeout(() => {
              if (current()) attemptStart(false);
            }, 250);
            return;
          }
          giveUp('other', String(err));
        }
      };
      attemptStart(true);
    },
    [clearGuards, raise, teardown],
  );

  const beginPush = useCallback(() => {
    if (!supported) {
      raise('unsupported', 'no recognition', false);
      return;
    }
    startSession('push');
  }, [raise, startSession, supported]);

  const endPush = useCallback(() => {
    if (modeRef.current !== 'push') return;
    const recognition = activeRef.current;
    if (!recognition) return;
    // stop() asks the engine to finalise what it already heard. The session
    // stays valid until that final arrives or `onend` closes it.
    const generation = genRef.current;
    try {
      recognition.stop();
      if (finalGuardRef.current !== null) window.clearTimeout(finalGuardRef.current);
      finalGuardRef.current = window.setTimeout(() => {
        finalGuardRef.current = null;
        // No trailing final arrived. Close the session so the orb cannot stick.
        if (generation !== genRef.current) return;
        if (!deliveredRef.current) raise('nospeech', 'no final after release', true);
        teardown();
        modeRef.current = 'idle';
        setMode('idle');
      }, FINAL_TIMEOUT_MS);
    } catch {
      teardown();
      modeRef.current = 'idle';
      setMode('idle');
    }
  }, [raise, teardown]);

  const beginHandsFree = useCallback(() => {
    if (!supported) {
      raise('unsupported', 'no recognition', false);
      return;
    }
    startSession('handsfree');
  }, [raise, startSession, supported]);

  const stop = useCallback(() => {
    modeRef.current = 'idle';
    setMode('idle');
    teardown();
  }, [teardown]);

  const clearError = useCallback(() => setError(null), []);

  // A language change must not be applied to a running session; restart it.
  useEffect(() => {
    if (modeRef.current === 'handsfree') startSession('handsfree');
    else if (modeRef.current === 'push') stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // Stop listening when the learner leaves, and on unmount.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') stop();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      stop();
    };
  }, [stop]);

  return {
    supported,
    reason,
    mode,
    listening,
    interim,
    error,
    beginPush,
    endPush,
    beginHandsFree,
    stop,
    clearError,
  };
}
