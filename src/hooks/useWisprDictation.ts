import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WavRecorder } from '../voice/recordWav';
import { WisprError, readWisprConfig, transcribe, warmup } from '../voice/wisprFlow';

/**
 * Optional Wispr Flow dictation, as a push-to-talk alternative to the browser's
 * built-in recogniser.
 *
 * Disabled unless `VITE_WISPR_TOKEN` or `VITE_WISPR_TOKEN_URL` is set, so with
 * no configuration this hook reports `configured: false` and does nothing. The
 * app's keyless default path is untouched.
 *
 * Push-to-talk rather than continuous, because the REST endpoint transcribes a
 * complete utterance: hold to speak, release to send. That matches HeyClicky's
 * own "Listening… release to send" interaction.
 */
export interface WisprDictationHook {
  configured: boolean;
  recording: boolean;
  busy: boolean;
  error: string | null;
  lastLatencyMs: number | null;
  press: () => void;
  release: () => void;
}

interface Options {
  onFinal: (transcript: string) => void;
  /** Words the recogniser is unlikely to know, sent as dictionary_context. */
  dictionary?: string[];
}

export function useWisprDictation({ onFinal, dictionary }: Options): WisprDictationHook {
  const config = useMemo(() => readWisprConfig(), []);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastLatencyMs, setLatency] = useState<number | null>(null);

  const recorderRef = useRef<WavRecorder | null>(null);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;

  // Cut first-request latency, as the docs recommend.
  useEffect(() => {
    if (config) void warmup(config);
  }, [config]);

  useEffect(() => {
    return () => recorderRef.current?.cancel();
  }, []);

  const press = useCallback(() => {
    if (!config || busy || recording) return;
    setError(null);
    const recorder = new WavRecorder();
    recorderRef.current = recorder;
    recorder
      .start()
      .then(() => setRecording(true))
      .catch((err: unknown) => {
        setRecording(false);
        setError(
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'माइक की अनुमति नहीं मिली।'
            : `माइक चालू नहीं हो सका: ${String(err)}`,
        );
      });
  }, [config, busy, recording]);

  const release = useCallback(() => {
    const recorder = recorderRef.current;
    if (!config || !recorder) return;

    setRecording(false);
    setBusy(true);
    const startedAt = performance.now();

    recorder
      .stop()
      .then(async (recording) => {
        if (!recording || recording.durationSeconds < 0.2) {
          setError('बहुत छोटी आवाज़ — ज़रा और बोलिए।');
          return;
        }
        const result = await transcribe(recording.base64, config, {
          dictionary,
          bytes: recording.bytes,
          seconds: recording.durationSeconds,
        });
        setLatency(Math.round(performance.now() - startedAt));
        if (result.text) onFinalRef.current(result.text);
        else setError('कुछ सुनाई नहीं दिया — फिर से बोलिए।');
      })
      .catch((err: unknown) => {
        if (err instanceof WisprError) {
          setError(
            err.kind === 'org-key-in-browser'
              ? 'Wispr Flow का organisation key ब्राउज़र में इस्तेमाल नहीं हो सकता — client token लगाइए।'
              : err.kind === 'auth'
                ? 'Wispr Flow token अमान्य या समाप्त हो गया।'
                : err.message,
          );
        } else {
          setError(String(err));
        }
      })
      .finally(() => {
        setBusy(false);
        recorderRef.current = null;
      });
  }, [config, dictionary]);

  return {
    configured: config !== null,
    recording,
    busy,
    error,
    lastLatencyMs,
    press,
    release,
  };
}
