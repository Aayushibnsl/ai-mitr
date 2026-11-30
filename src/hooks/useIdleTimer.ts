import { useEffect, useRef } from 'react';

/**
 * Offer a hint when a learner stalls — plan §8 Stage 5.
 *
 * Deliberately gentle: it offers help, it never advances the lesson and it
 * never nags. The timer resets on any pointer, key or utterance activity, and
 * on every change to `resetKey` (a new step, a new spoken line).
 */
export function useIdleTimer(
  enabled: boolean,
  delayMs: number,
  resetKey: unknown,
  onIdle: () => void,
) {
  const onIdleRef = useRef(onIdle);
  onIdleRef.current = onIdle;

  useEffect(() => {
    if (!enabled) return;

    let timer = window.setTimeout(() => onIdleRef.current(), delayMs);

    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => onIdleRef.current(), delayMs);
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'input'];
    events.forEach((e) => window.addEventListener(e, reset));

    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [enabled, delayMs, resetKey]);
}
