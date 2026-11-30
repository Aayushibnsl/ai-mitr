import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Progress persistence — plan §11.5.
 *
 * One key, no PII, clearable from the UI. The justification is narrow and
 * practical: during a live demo an accidental reload must not restart the
 * lesson. Every read and write is wrapped, because storage can throw in a
 * private window or with site data blocked.
 */

const KEY = 'aimitr.progress.v1';

export interface Progress {
  stepIndex: number;
  rate: number;
  started: boolean;
}

export function readProgress(): Progress | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Progress>;
    if (typeof parsed.stepIndex !== 'number') return null;
    return {
      stepIndex: parsed.stepIndex,
      rate: typeof parsed.rate === 'number' ? parsed.rate : 0.95,
      started: parsed.started === true,
    };
  } catch {
    return null;
  }
}

export function useProgress() {
  const [saved] = useState<Progress | null>(() => {
    if (typeof window === 'undefined') return null;
    return readProgress();
  });
  const hydratedRef = useRef(false);

  const save = useCallback((progress: Progress) => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(progress));
    } catch {
      /* private window or storage blocked — progress is a nicety, not a need */
    }
  }, []);

  const clear = useCallback(() => {
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const markHydrated = useCallback(() => {
    hydratedRef.current = true;
  }, []);

  return { saved, save, clear, markHydrated, hydrated: hydratedRef };
}

/** Persist whenever the step or rate changes. */
export function usePersistProgress(
  stepIndex: number | null,
  rate: number,
  started: boolean,
  save: (p: Progress) => void,
) {
  useEffect(() => {
    if (stepIndex === null || !started) return;
    save({ stepIndex, rate, started });
  }, [stepIndex, rate, started, save]);
}
