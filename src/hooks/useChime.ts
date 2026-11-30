import { useCallback, useRef } from 'react';

/**
 * Success feedback — plan §7.2.
 *
 * Beginners need unambiguous confirmation that something worked. HeyClicky
 * ships ~60 .wav files for this; we synthesise two short tones with WebAudio
 * instead, so there are no audio assets to download, nothing proprietary is
 * reused, and the Docker image stays small.
 */
type Chime = 'step' | 'done';

export function useChime() {
  const ctxRef = useRef<AudioContext | null>(null);

  return useCallback((kind: Chime) => {
    try {
      if (!ctxRef.current) {
        const Ctor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        ctxRef.current = new Ctor();
      }
      const ctx = ctxRef.current;
      if (ctx.state === 'suspended') void ctx.resume();

      // A rising two-note figure for a completed step; a brighter triad for the
      // end of the lesson. Short, soft, never startling.
      const notes = kind === 'step' ? [660, 880] : [660, 880, 1175];
      const now = ctx.currentTime;

      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;

        const start = now + i * 0.09;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.085, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.28);

        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.3);
      });
    } catch {
      /* audio is a nicety; subtitles and the green ring carry the message */
    }
  }, []);
}
