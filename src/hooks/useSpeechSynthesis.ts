import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Tutor speech output — plan §9.3.
 *
 * Single-utterance discipline: speaking a new line always cancels the previous
 * one. This prevents the classic pile-up where a beginner hears three
 * overlapping instructions, and it gives us barge-in for free.
 */

export interface SpeechSynthesisHook {
  supported: boolean;
  speaking: boolean;
  /** True when a speak() call was made but the engine never started. */
  blocked: boolean;
  /** Call once from a real user gesture to unblock audio. */
  prime: () => void;
  /** The voice actually chosen, so behaviour is never mysterious. */
  voiceName: string | null;
  speak: (text: string, rate: number) => void;
  cancel: () => void;
}

/**
 * Voice selection cascade: an exact `hi-IN` voice, then any Hindi voice, then
 * any Indian-English voice, then the platform default. Subtitles carry every
 * word regardless, so a missing Hindi voice degrades gracefully.
 */
function pickVoice(
  voices: SpeechSynthesisVoice[],
  tag: string,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null;
  const want = tag.toLowerCase();
  const base = want.split('-')[0] ?? want;
  return (
    voices.find((v) => v.lang.toLowerCase() === want) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(base)) ??
    voices.find((v) => v.lang.toLowerCase().endsWith('-in')) ??
    voices.find((v) => v.default) ??
    voices[0] ??
    null
  );
}

export function useSpeechSynthesis(
  onDone?: () => void,
  langTag = 'hi-IN',
): SpeechSynthesisHook {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speaking, setSpeaking] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const primedRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!supported) return;

    function load() {
      setVoice(pickVoice(window.speechSynthesis.getVoices(), langTag));
    }
    load();
    // Voices load asynchronously on most browsers.
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, [supported, langTag]);

  const cancel = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback(
    (text: string, rate: number) => {
      if (!supported || !text.trim()) return;

      // Always cancel first — single-utterance discipline.
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = Math.max(0.5, Math.min(1.5, rate));
      utterance.pitch = 1;
      utterance.volume = 1;
      utterance.lang = voice?.lang ?? langTag;
      if (voice) utterance.voice = voice;

      utterance.onstart = () => {
        setSpeaking(true);
        setBlocked(false);
      };
      utterance.onend = () => {
        setSpeaking(false);
        onDoneRef.current?.();
      };
      utterance.onerror = () => {
        setSpeaking(false);
        // `not-allowed` means the browser refused audio without a gesture.
        setBlocked(true);
      };

      window.speechSynthesis.speak(utterance);

      // If nothing has started shortly after speak(), audio is being withheld.
      // Surfacing that beats letting the learner stare at a silent panel.
      window.setTimeout(() => {
        if (!window.speechSynthesis.speaking && !window.speechSynthesis.pending) {
          setBlocked(true);
        }
      }, 900);
    },
    [supported, voice, langTag],
  );

  /**
   * Speak a zero-length utterance from a real user gesture. Chrome treats that
   * as the activation it wants, so the first real line is not swallowed.
   */
  const prime = useCallback(() => {
    if (!supported || primedRef.current) return;
    primedRef.current = true;
    try {
      const warm = new SpeechSynthesisUtterance(' ');
      warm.volume = 0;
      window.speechSynthesis.speak(warm);
      setBlocked(false);
    } catch {
      /* ignore */
    }
  }, [supported]);

  // Never leave a voice talking to an empty room.
  useEffect(() => {
    return () => {
      if (supported) window.speechSynthesis.cancel();
    };
  }, [supported]);

  return { supported, speaking, blocked, prime, voiceName: voice?.name ?? null, speak, cancel };
}
