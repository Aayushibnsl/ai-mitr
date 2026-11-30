// @vitest-environment jsdom
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useVoiceInput, isEcho, type VoiceError, type VoiceInput } from '../hooks/useVoiceInput';

/**
 * Tests for the bug the learner actually felt: "sometimes it starts responding
 * to something I said earlier instead of what I'm saying now."
 *
 * The old implementation reused one `SpeechRecognition` object across every
 * listening session and restarted it on `onend`. Chrome keeps its cumulative
 * `results` list on that object, so a stale final could be delivered again
 * after the learner had moved on.
 *
 * A fake recognition object lets us drive exactly that sequence and assert it
 * can no longer happen.
 */

interface FakeResult {
  isFinal: boolean;
  transcript: string;
  alternatives?: string[];
}

class FakeRecognition {
  static instances: FakeRecognition[] = [];

  lang = '';
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  started = false;
  aborted = false;
  stopped = false;

  onresult: ((event: SpeechRecognitionEvent) => void) | null = null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null = null;
  onend: (() => void) | null = null;
  onstart: (() => void) | null = null;
  onspeechstart: (() => void) | null = null;

  constructor() {
    FakeRecognition.instances.push(this);
  }

  /** When true, `start()` resolves but the engine never reports `onstart`. */
  static wedged = false;

  start() {
    this.started = true;
    if (!FakeRecognition.wedged) this.onstart?.();
  }

  stop() {
    this.stopped = true;
  }

  abort() {
    this.aborted = true;
  }

  /** Deliver results exactly as the browser would. */
  emit(results: FakeResult[], resultIndex = 0) {
    const list = results.map((r) => {
      const alts = [{ transcript: r.transcript, confidence: 0.9 }].concat(
        (r.alternatives ?? []).map((a) => ({ transcript: a, confidence: 0.5 })),
      );
      return Object.assign(
        { length: alts.length, isFinal: r.isFinal, item: (i: number) => alts[i] },
        alts,
      );
    });
    const event = {
      resultIndex,
      results: Object.assign({ length: list.length, item: (i: number) => list[i] }, list),
    } as unknown as SpeechRecognitionEvent;
    this.onresult?.(event);
  }

  fail(error: string) {
    this.onerror?.({ error, message: error } as SpeechRecognitionErrorEvent);
  }

  end() {
    this.onend?.();
  }
}

function Harness({
  onFinal,
  onError,
  lang = 'hi-IN',
  spokenNow,
  expose,
}: {
  onFinal: (t: string, a: string[]) => void;
  onError?: (e: VoiceError) => void;
  lang?: string;
  spokenNow?: () => string;
  expose: (api: VoiceInput) => void;
}) {
  const voice = useVoiceInput({ lang, onFinal, onError, spokenNow });
  expose(voice);
  return null;
}

let api: VoiceInput;
let finals: string[];
let errors: VoiceError[];

function mount(opts: { lang?: string; spokenNow?: () => string } = {}) {
  finals = [];
  errors = [];
  render(
    <Harness
      lang={opts.lang}
      spokenNow={opts.spokenNow}
      onFinal={(t) => finals.push(t)}
      onError={(e) => errors.push(e)}
      expose={(v) => {
        api = v;
      }}
    />,
  );
}

const latest = () => FakeRecognition.instances[FakeRecognition.instances.length - 1]!;

beforeEach(() => {
  FakeRecognition.instances = [];
  FakeRecognition.wedged = false;
  vi.useFakeTimers();
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
  (window as unknown as Record<string, unknown>).SpeechRecognition = FakeRecognition;
  (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('voice input — session isolation', () => {
  it('a fresh recognition object is created for every session', () => {
    mount();
    act(() => api.beginPush());
    expect(FakeRecognition.instances).toHaveLength(1);

    act(() => api.stop());
    act(() => api.beginPush());
    expect(FakeRecognition.instances).toHaveLength(2);
    expect(FakeRecognition.instances[0]).not.toBe(FakeRecognition.instances[1]);
  });

  it('delivers one final per push utterance', () => {
    mount();
    act(() => api.beginPush());
    act(() => latest().emit([{ isFinal: true, transcript: 'मुझे पोस्टर सिखाओ' }]));
    expect(finals).toEqual(['मुझे पोस्टर सिखाओ']);
  });

  it('ignores a second final from the same push session', () => {
    mount();
    act(() => api.beginPush());
    const session = latest();
    act(() => session.emit([{ isFinal: true, transcript: 'पहली बात' }]));
    act(() => session.emit([{ isFinal: true, transcript: 'दूसरी बात' }]));
    expect(finals).toEqual(['पहली बात']);
  });

  /** The reported bug, reproduced directly. */
  it('NEVER delivers a stale final from an abandoned session', () => {
    mount();
    act(() => api.beginPush());
    const first = latest();

    // The learner gives up on that utterance and starts a new one.
    act(() => api.stop());
    act(() => api.beginPush());
    const second = latest();
    expect(second).not.toBe(first);

    // The old session now fires late — exactly what used to reach the tutor.
    act(() => first.emit([{ isFinal: true, transcript: 'something I said earlier' }]));
    expect(finals).toEqual([]);

    // The current session still works.
    act(() => second.emit([{ isFinal: true, transcript: 'what I am saying now' }]));
    expect(finals).toEqual(['what I am saying now']);
  });

  /**
   * The narrower race the generation counter exists for.
   *
   * Detaching handlers in `teardown` stops most stale events, but a browser can
   * already have dispatched an event before teardown runs — the callback is
   * then held by the event loop, not by `recognition.onresult`. This captures
   * the handler first and invokes it afterwards, which is the only way to
   * exercise the generation check itself.
   */
  it('a handler captured before teardown refuses to fire afterwards', () => {
    mount();
    act(() => api.beginPush());
    const first = latest();
    const inFlight = first.onresult!;
    expect(inFlight).toBeTypeOf('function');

    act(() => api.stop());
    act(() => api.beginPush());

    // The in-flight callback still holds a reference to the old session.
    act(() => {
      const alts = [{ transcript: 'something I said earlier', confidence: 0.9 }];
      const result = Object.assign({ length: 1, isFinal: true, item: () => alts[0] }, alts);
      inFlight({
        resultIndex: 0,
        results: Object.assign({ length: 1, item: () => result }, [result]),
      } as unknown as SpeechRecognitionEvent);
    });

    expect(finals).toEqual([]);
  });

  it('a re-delivered result after stop/start cannot reach the tutor', () => {
    mount();
    act(() => api.beginPush());
    const session = latest();
    act(() => session.emit([{ isFinal: true, transcript: 'first utterance' }]));
    expect(finals).toEqual(['first utterance']);

    // The old object replays its cumulative results list, which is what Chrome
    // actually does when the same instance is restarted.
    act(() => session.emit([{ isFinal: true, transcript: 'first utterance' }]));
    act(() => session.end());
    expect(finals).toEqual(['first utterance']);
  });

  it('push mode never auto-restarts', () => {
    mount();
    act(() => api.beginPush());
    act(() => latest().end());
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(FakeRecognition.instances).toHaveLength(1);
    expect(api.mode).toBe('idle');
  });

  it('releasing a hold asks the engine to finalise, not abort', () => {
    mount();
    act(() => api.beginPush());
    const session = latest();
    act(() => api.endPush());
    expect(session.stopped).toBe(true);
    // The final that arrives after stop() must still be delivered.
    act(() => session.emit([{ isFinal: true, transcript: 'late but mine' }]));
    expect(finals).toEqual(['late but mine']);
  });
});

/**
 * Chrome's recogniser depends on a network service. When that service is slow
 * or unreachable it can fail to fire `onstart`, `onresult` or `onend` at all.
 * Without a watchdog the orb sticks on "listening" forever, which is what the
 * learner experiences as "sometimes nothing happens".
 */
describe('voice input — never gets stuck', () => {
  it('gives up when the engine never reports that it started', () => {
    FakeRecognition.wedged = true;
    try {
      mount();
      act(() => api.beginPush());
      expect(api.mode).toBe('push');
      expect(api.listening).toBe(false); // never confirmed

      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(api.mode).toBe('idle');
      expect(api.error?.kind).toBe('network');
      expect(api.error?.retryable).toBe(true);
    } finally {
      FakeRecognition.wedged = false;
    }
  });

  it('closes the session when no trailing final arrives after release', () => {
    mount();
    act(() => api.beginPush());
    act(() => api.endPush());
    expect(api.mode).toBe('push');

    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(api.mode).toBe('idle');
    expect(api.error?.kind).toBe('nospeech');
  });

  it('does not fire the trailing-final watchdog when a final did arrive', () => {
    mount();
    act(() => api.beginPush());
    act(() => api.endPush());
    act(() => latest().emit([{ isFinal: true, transcript: 'मदद चाहिए' }]));
    expect(finals).toEqual(['मदद चाहिए']);

    act(() => {
      vi.advanceTimersByTime(8000);
    });
    // Already delivered, so no spurious error.
    expect(api.error).toBeNull();
    expect(api.mode).toBe('idle');
  });

  it('retries a start that throws while the previous session closes', () => {
    mount();
    let throwOnce = true;
    const RealStart = FakeRecognition.prototype.start;
    FakeRecognition.prototype.start = function patched(this: FakeRecognition) {
      if (throwOnce) {
        throwOnce = false;
        throw new DOMException('already started', 'InvalidStateError');
      }
      RealStart.call(this);
    };
    try {
      act(() => api.beginPush());
      // The retry is scheduled, not immediate.
      act(() => {
        vi.advanceTimersByTime(400);
      });
      expect(api.mode).toBe('push');
      expect(latest().started).toBe(true);
    } finally {
      FakeRecognition.prototype.start = RealStart;
    }
  });

  it('a watchdog from an abandoned session cannot close the new one', () => {
    mount();
    act(() => api.beginPush());
    act(() => api.endPush());
    // The learner immediately starts a new utterance.
    act(() => api.beginPush());
    const fresh = latest();
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    // The old watchdog must not have torn down the new session's delivery path.
    act(() => fresh.emit([{ isFinal: true, transcript: 'नया वाक्य' }]));
    expect(finals).toEqual(['नया वाक्य']);
  });

  /**
   * Releasing the orb after saying nothing used to leave it dead for
   * FINAL_TIMEOUT_MS. The orb has to come back the moment the stream ends.
   */
  it('returns to idle as soon as the stream ends, without waiting for the watchdog', () => {
    mount();
    act(() => api.beginPush());
    act(() => api.endPush());

    act(() => latest().end());

    expect(api.mode).toBe('idle');
    expect(api.listening).toBe(false);
  });

  /**
   * A hold that produced nothing is ordinary — released early, changed their
   * mind. Flashing a failure every time would make a working product look
   * broken, which is the opposite of what this file is defending.
   */
  it('does not cry failure over an ordinary empty hold', () => {
    mount();
    act(() => api.beginPush());
    act(() => api.endPush());
    act(() => latest().end());
    act(() => {
      vi.advanceTimersByTime(6000);
    });

    expect(errors).toEqual([]);
  });

  /** But a stream that never ends at all IS broken, and must be explained. */
  it('still explains a release whose stream never ends', () => {
    mount();
    act(() => api.beginPush());
    act(() => api.endPush());
    // No `end()` — the engine has wedged.
    act(() => {
      vi.advanceTimersByTime(6000);
    });

    expect(errors.map((e) => e.kind)).toEqual(['nospeech']);
    expect(api.mode).toBe('idle');
  });

  it('does not report an empty utterance when one was actually delivered', () => {
    mount();
    act(() => api.beginPush());
    const session = latest();
    act(() => session.emit([{ isFinal: true, transcript: 'पोस्टर सिखाओ' }]));
    // Push tears down on the final, so this is the abandoned session ending.
    act(() => session.end());
    act(() => {
      vi.advanceTimersByTime(6000);
    });

    expect(finals).toEqual(['पोस्टर सिखाओ']);
    expect(errors).toEqual([]);
  });
});

describe('voice input — hands-free', () => {
  it('restarts into a NEW instance when the browser ends the stream', () => {
    mount();
    act(() => api.beginHandsFree());
    expect(FakeRecognition.instances).toHaveLength(1);
    expect(latest().continuous).toBe(true);

    act(() => latest().end());
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(FakeRecognition.instances).toHaveLength(2);
    expect(FakeRecognition.instances[1]).not.toBe(FakeRecognition.instances[0]);
  });

  it('stops restarting once stopped', () => {
    mount();
    act(() => api.beginHandsFree());
    act(() => api.stop());
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(FakeRecognition.instances).toHaveLength(1);
    expect(api.mode).toBe('idle');
  });

  it('discards the tutor hearing its own voice, but not an interruption', () => {
    const spoken = 'अब दुकान का नाम और फ़ोन नंबर भरिए';
    mount({ spokenNow: () => spoken });
    act(() => api.beginHandsFree());

    act(() => latest().emit([{ isFinal: true, transcript: 'अब दुकान का नाम और फ़ोन नंबर भरिए' }]));
    expect(finals).toEqual([]);

    act(() => latest().emit([{ isFinal: true, transcript: 'रुको' }]));
    expect(finals).toEqual(['रुको']);
  });
});

describe('voice input — errors are surfaced, never swallowed', () => {
  const cases: Array<[string, VoiceError['kind'], boolean]> = [
    ['not-allowed', 'denied', false],
    ['audio-capture', 'nodevice', false],
    ['network', 'network', true],
    ['no-speech', 'nospeech', true],
  ];

  it.each(cases)('%s surfaces as %s (retryable=%s)', (raw, kind, retryable) => {
    mount();
    act(() => api.beginPush());
    act(() => latest().fail(raw));
    expect(errors.map((e) => e.kind)).toContain(kind);
    expect(errors.find((e) => e.kind === kind)?.retryable).toBe(retryable);
    expect(api.error?.kind).toBe(kind);
  });

  it('no-speech does not end a hands-free session', () => {
    mount();
    act(() => api.beginHandsFree());
    act(() => latest().fail('no-speech'));
    expect(api.mode).toBe('handsfree');
  });

  it('a fatal error returns to idle so the UI can offer a fix', () => {
    mount();
    act(() => api.beginPush());
    act(() => latest().fail('not-allowed'));
    expect(api.mode).toBe('idle');
    expect(api.error?.retryable).toBe(false);
  });

  it('starting a new session clears the previous error', () => {
    mount();
    act(() => api.beginPush());
    act(() => latest().fail('network'));
    expect(api.error).not.toBeNull();
    act(() => api.beginPush());
    expect(api.error).toBeNull();
  });

  it('reports unsupported rather than failing silently', () => {
    delete (window as unknown as Record<string, unknown>).SpeechRecognition;
    delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
    mount();
    expect(api.supported).toBe(false);
    act(() => api.beginPush());
    expect(api.error?.kind).toBe('unsupported');
    expect(finals).toEqual([]);
  });
});

describe('voice input — interim transcript', () => {
  it('shows partial text and clears it on final', () => {
    mount();
    act(() => api.beginPush());
    act(() => latest().emit([{ isFinal: false, transcript: 'मुझे पोस' }]));
    expect(api.interim).toBe('मुझे पोस');
    act(() => latest().emit([{ isFinal: true, transcript: 'मुझे पोस्टर सिखाओ' }]));
    expect(api.interim).toBe('');
  });

  it('passes recogniser alternatives through', () => {
    const got: Array<[string, string[]]> = [];
    finals = [];
    errors = [];
    render(
      <Harness
        onFinal={(t, a) => got.push([t, a])}
        expose={(v) => {
          api = v;
        }}
      />,
    );
    act(() => api.beginPush());
    act(() =>
      latest().emit([{ isFinal: true, transcript: 'ruk oh', alternatives: ['रुको', 'रुक गया'] }]),
    );
    expect(got[0]?.[0]).toBe('ruk oh');
    expect(got[0]?.[1]).toEqual(['रुको', 'रुक गया']);
  });
});

describe('echo suppression keeps Hindi words intact', () => {
  it('matches whole words, not shattered characters', () => {
    expect(isEcho('अब दुकान का नाम और फ़ोन नंबर भरिए', 'अब दुकान का नाम और फ़ोन नंबर भरिए')).toBe(true);
    expect(isEcho('ये बटन क्या करता है', 'अब दुकान का नाम भरिए')).toBe(false);
  });
});
