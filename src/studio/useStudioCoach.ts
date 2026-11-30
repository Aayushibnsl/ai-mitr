import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Box } from '../hooks/useTargetRect';
import type { LiveState } from '../live/session';
import {
  advance,
  handleIntent,
  makeInitialState,
  routeLiveIntent,
  startGoal,
  stepDone,
} from '../live/session';
import { buildInventory, clickHitsTarget, findTarget, paintTarget, verifySatisfied } from '../live/dom';
import type { Lang } from '../live/i18n';
import { routeGoal } from '../live/planner';
import { STUDIO_GOALS } from './studioGoals';

/**
 * The coach that teaches a real app hosted inside our own page.
 *
 * All the teaching judgement lives in `src/live/session.ts` and
 * `src/live/planner.ts`, unchanged and shared with the Chrome extension. This
 * hook is only the wiring between that brain and a live DOM: read what is on
 * screen, measure the control the step points at, watch for the learner to do
 * the work, report it.
 *
 * It never clicks, types, or submits. Every step advances because the learner
 * acted — the ring tells them where, and the app itself is the witness.
 */

/** How often to re-measure and re-check. Fast enough to feel immediate. */
const TICK_MS = 160;

/** A beat between the learner succeeding and the next instruction. */
const CELEBRATE_MS = 850;

export interface StudioCoach {
  state: LiveState;
  /** The container the hosted app is mounted into. */
  rootRef: React.RefObject<HTMLDivElement | null>;
  /** Where to draw the mark, in viewport coordinates. */
  box: Box | null;
  shape: 'ring' | 'frame';
  label: string;
  stepNumber: number;
  totalSteps: number;
  /** The step's predicate is already true: the mark turns into a tick. */
  verified: boolean;
  /** True once the hosted app has rendered enough to be taught. */
  ready: boolean;
  begin: () => void;
  /** The learner said something, by voice or by typing. */
  hear: (utterance: string) => void;
  /** Excalidraw told us what is on the canvas. */
  reportScene: (types: string[]) => void;
  restart: () => void;
}


/**
 * Where the mark belongs for an armed step, in viewport coordinates.
 *
 * A step with a locator points at one control, and the mark goes on the body
 * the learner can see — the label, when the control itself is an invisible
 * input. A step without a locator asks the learner to make something, so the
 * drawing surface is marked instead.
 */
function measureBox(root: Element, armed: LiveState['armed']): Box | null {
  if (!armed) return null;
  const measured = armed.locator
    ? (() => {
        const found = findTarget(root, armed);
        return found ? paintTarget(found) : null;
      })()
    : root.querySelector('canvas');
  if (!measured) return null;
  const r = measured.getBoundingClientRect();
  if (r.width <= 0 && r.height <= 0) return null;
  return { x: r.x, y: r.y, width: r.width, height: r.height };
}

export function useStudioCoach(lang: Lang = 'hi'): StudioCoach {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<LiveState>(() => makeInitialState(lang));
  const [box, setBox] = useState<Box | null>(null);
  const [verified, setVerified] = useState(false);
  const [ready, setReady] = useState(false);

  /** Scene contents as the hosted app last reported them. */
  const sceneRef = useRef<readonly string[]>([]);
  /** Whether the learner has clicked the armed target since it was armed. */
  const clickedRef = useRef(false);
  /** Guards against firing `stepDone` repeatedly while the beat plays out. */
  const settlingRef = useRef(false);

  const inventory = useCallback(() => {
    const root = rootRef.current;
    if (!root) return null;
    const inv = buildInventory(root, window.location.href, 'Excalidraw');
    return inv.elements.length > 0 ? inv : null;
  }, []);

  // The tick loop reads state through a ref so it can stay a single interval
  // rather than being torn down and rebuilt on every line change.
  const stateRef = useRef(state);
  stateRef.current = state;

  /*
   * Clear the previous step's evidence the moment a new step is armed.
   *
   * Doing this from the tick loop instead would throw away a click that landed
   * between arming and the first tick — and an eager learner clicking the
   * instant the ring appears is exactly the person this product is for. A
   * layout effect runs before the browser can deliver another click.
   */
  const armedId = state.armed?.id ?? null;
  useLayoutEffect(() => {
    clickedRef.current = false;
    settlingRef.current = false;
    /*
     * Re-measure now, not on the next tick.
     *
     * The dimmed panels around the mark physically block clicks, which is what
     * makes a wrong click nearly impossible. Left pointing at the step the
     * learner just finished, those same panels would cover the thing they are
     * now being asked to do, and swallow the click of anyone quick. The mark
     * moves with the instruction.
     */
    const root = rootRef.current;
    setBox(root ? measureBox(root, stateRef.current.armed) : null);
    setVerified(false);
  }, [armedId]);

  /* ------------------------------------------------- the learner's clicks */

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    // Capture phase, so the click is seen even if the app stops it bubbling.
    // Observing only: the event is never cancelled and never synthesised.
    const onClick = (event: Event) => {
      const armed = stateRef.current.armed;
      if (!armed?.locator) return;
      const target = findTarget(root, armed);
      if (target && clickHitsTarget(target, event.target)) clickedRef.current = true;
    };
    root.addEventListener('click', onClick, { capture: true });
    return () => root.removeEventListener('click', onClick, { capture: true });
  }, [ready]);

  /* --------------------------------------- measuring and verifying, live */

  useEffect(() => {
    const timer = window.setInterval(() => {
      const root = rootRef.current;
      if (!root) return;

      if (!ready && root.querySelector('canvas')) setReady(true);

      const armed = stateRef.current.armed;
      if (!armed) {
        setBox(null);
        setVerified(false);
        return;
      }

      setBox(measureBox(root, armed));

      const satisfied = verifySatisfied(root, armed.verify, {
        clicked: clickedRef.current,
        url: window.location.href,
        sceneTypes: sceneRef.current,
      });
      setVerified(satisfied);

      if (satisfied && !settlingRef.current) {
        settlingRef.current = true;
        // Let the tick land and be seen before the next instruction arrives.
        window.setTimeout(() => {
          setState((previous) => stepDone(previous, inventory() ?? previous.inventory));
        }, CELEBRATE_MS);
      }
    }, TICK_MS);

    return () => window.clearInterval(timer);
  }, [inventory, ready]);

  /* ------------------------------------------------------------ lifecycle */

  const begin = useCallback(() => {
    setState((previous) => startGoal(previous, STUDIO_GOALS[0]!));
  }, []);

  // Once the app is up and a goal is open, plan the first step against what is
  // really on screen. Waiting for `ready` is what keeps the first instruction
  // from being "I cannot see that button" while Excalidraw is still mounting.
  useEffect(() => {
    if (!ready) return;
    if (state.phase.kind !== 'opening') return;
    const inv = inventory();
    if (!inv) return;
    setState((previous) => advance(previous, 0, inv));
  }, [inventory, ready, state.phase.kind]);

  const hear = useCallback(
    (utterance: string) => {
      const text = utterance.trim();
      if (!text) return;
      setState((previous) => {
        const intent = routeLiveIntent(text);

        /*
         * Asking for a different site, mid-lesson.
         *
         * The session brain would happily open, say, the ChatGPT lesson — but
         * ChatGPT cannot be hosted in this page, so its objectives would be
         * planned against Excalidraw's toolbar and every step would report
         * "I cannot see that". Saying what is and is not possible is better
         * than a lesson that quietly points at nothing.
         */
        if (intent === 'SWITCH' && !routeGoal(text, STUDIO_GOALS)) {
          return {
            ...previous,
            line:
              'वो वेबसाइट इस पन्ने के अंदर नहीं खुल सकती — ब्राउज़र की सुरक्षा का नियम है। अभी हम असली Excalidraw सीख रहे हैं। चाहें तो “बंद करें” दबाइए, वहाँ और रास्ते मिलेंगे।',
            seq: previous.seq + 1,
            notice: null,
            transcriptLog: [...previous.transcriptLog, { who: 'learner' as const, text }].slice(-24),
          };
        }

        const next = handleIntent(previous, intent, text);
        // "Where am I" and friends answer from the inventory, so refresh it.
        const inv = inventory();
        return inv ? { ...next, inventory: inv } : next;
      });
    },
    [inventory],
  );

  const reportScene = useCallback((types: string[]) => {
    sceneRef.current = types;
  }, []);

  const restart = useCallback(() => {
    clickedRef.current = false;
    settlingRef.current = false;
    sceneRef.current = [];
    setState(makeInitialState(lang));
    setBox(null);
    setVerified(false);
  }, [lang]);

  const armed = state.armed;

  return {
    state,
    rootRef,
    box,
    shape: armed?.shape === 'frame' ? 'frame' : 'ring',
    label: armed?.label ?? '',
    stepNumber: armed?.stepNumber ?? 0,
    totalSteps: armed?.totalSteps ?? STUDIO_GOALS[0]!.objectives.length,
    verified,
    ready,
    begin,
    hear,
    reportScene,
    restart,
  };
}
