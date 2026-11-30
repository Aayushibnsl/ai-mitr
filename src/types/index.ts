/**
 * AI Mitr — shared type contracts.
 *
 * Design rule (see AI_MITR_BUILD_PLAN.md §11.3): `TargetId` is a union, never a
 * string. A lesson step that names a control which does not exist is therefore a
 * compile error, not a silent runtime miss on demo day.
 */

/** Every control in the simulated workspace that a lesson step may point at. */
export type TargetId =
  | 'new-design'
  | 'size-whatsapp'
  | 'size-a4'
  | 'size-story'
  | 'field-shopname'
  | 'field-services'
  | 'field-phone'
  | 'sample-fill'
  | 'theme-picker'
  | 'font-picker'
  | 'export-button'
  // Group targets, used with `shape: 'frame'` to mark an AREA rather than one
  // control — the ring/frame distinction from plan §10.4.
  | 'content-group'
  | 'style-group';

export type PosterSize = 'none' | 'whatsapp-square' | 'a4' | 'story';
export type PosterTheme = 'default' | 'saffron' | 'teal' | 'rose';
export type PosterFont = 'default' | 'display' | 'rounded';

/**
 * The authoritative model of "what is on screen".
 *
 * Because AI Mitr owns its workspace, this state IS the screen. There is no
 * screen capture, no OCR and no vision model anywhere in the product.
 */
export interface PosterState {
  designCreated: boolean;
  size: PosterSize;
  shopName: string;
  services: string;
  phone: string;
  theme: PosterTheme;
  font: PosterFont;
  exported: boolean;
}

export type PosterAction =
  | { type: 'CREATE_DESIGN' }
  | { type: 'SET_SIZE'; size: Exclude<PosterSize, 'none'> }
  | { type: 'SET_FIELD'; field: 'shopName' | 'services' | 'phone'; value: string }
  | { type: 'FILL_SAMPLE' }
  | { type: 'SET_THEME'; theme: Exclude<PosterTheme, 'default'> }
  | { type: 'SET_FONT'; font: Exclude<PosterFont, 'default'> }
  | { type: 'EXPORT' }
  | { type: 'RESET' };

export type StepId = 'create' | 'size' | 'content' | 'style' | 'export';

/**
 * A lesson step is declarative data (REA pattern P3, plan §5.4).
 *
 * `gate` encodes the two-mode rule recovered from HeyClicky's own shipped
 * drawing API (plan §6.5.1): a step is either machine-verifiable or it waits for
 * the learner to say "continue" — never both. The Round 2 poster lesson uses
 * `verify` for all five steps, including the typing and picking steps that an
 * assistant looking at a third-party app could only take on trust.
 */
export interface LessonStep {
  id: StepId;
  /** The ONE control highlighted during this step. */
  target: TargetId;
  /** Secondary controls that are also legitimately clickable in this step. */
  alsoAllowed?: TargetId[];
  /** Draw a dashed area frame instead of a tight ring (a group of fields). */
  shape: 'ring' | 'frame';
  gate: 'verify' | 'confirm';
  /** Readiness, independent of the click. Never infer readiness from the event. */
  verify: (s: PosterState) => boolean;
  /** Short spoken instruction. One sentence. */
  say: string;
  /** The "समझ नहीं आया" re-explanation, in simpler words. */
  simple: string;
  /** Spoken after success — the transferable fact, not just the click. */
  why: string;
  /** Escalating hints. */
  hints: [string, string, string];
  /** Progress label. */
  label: string;
}

export type Intent =
  | 'START_POSTER_LESSON'
  | 'EXPLAIN_SIMPLER'
  | 'SLOW_DOWN'
  | 'REPEAT'
  | 'INDEPENDENT_PRACTICE'
  | 'GO_BACK'
  | 'STOP_SPEAKING'
  | 'EXPLAIN_CONTROL'
  | 'RECOVER'
  | 'CHANGE_FONT'
  | 'HELP'
  | 'YES'
  | 'NO'
  | 'UNKNOWN';

/** What the intent engine decided to do about an utterance. */
export type IntentDecision = 'execute' | 'confirm' | 'clarify';

export interface IntentResult {
  intent: Intent;
  decision: IntentDecision;
  score: number;
  runnerUp: number;
  /** The normalised text that was actually matched. */
  matched: string;
  /** The raw transcript as heard. */
  transcript: string;
}

export type RecoveryReason = 'wrongClick' | 'confused' | 'mistake';

export type LessonPhase =
  | { kind: 'welcome' }
  | { kind: 'listening' }
  | { kind: 'understanding'; transcript: string }
  | { kind: 'confirming'; intent: Intent }
  | { kind: 'intro' }
  | { kind: 'guided'; stepIndex: number }
  | { kind: 'recovering'; stepIndex: number; reason: RecoveryReason }
  | { kind: 'practice'; challengeDone: boolean }
  | { kind: 'completed' };

/** An utterance the shell should speak. Keeps the reducer pure. */
export interface Utterance {
  id: number;
  text: string;
}

export interface LessonState {
  phase: LessonPhase;
  /** Speech rate, 0.6 – 1.2. */
  rate: number;
  /** How many hints the learner has already been offered for this step. */
  hintLevel: number;
  /** The subtitle currently displayed. Every spoken line is also text. */
  subtitle: string;
  /** Pending utterance for the speech layer. */
  utterance: Utterance | null;
  /** The last substantive instruction, for "दोबारा बताओ". */
  lastInstruction: string;
  /** Transient non-spoken notice (e.g. a recognition error explanation). */
  notice: string | null;
  /** Whether guidance highlighting is active (off during independent practice). */
  guidanceOn: boolean;
  utteranceSeq: number;
  /**
   * Bumped when the workspace must be cleared (entering practice, restarting).
   * Keeps the lesson reducer pure: it signals intent, the shell performs it.
   */
  workspaceResetSeq: number;
  /** Rotates praise so repeated success does not sound robotic. */
  praiseCount: number;
}

export type LessonAction =
  | { type: 'MIC_PRESSED' }
  | { type: 'LISTENING_STOPPED' }
  | { type: 'TRANSCRIPT_FINAL'; transcript: string }
  | { type: 'RECOGNITION_ERROR'; message: string }
  | { type: 'INTENT'; result: IntentResult; poster: PosterState }
  | { type: 'POSTER_CHANGED'; poster: PosterState }
  | { type: 'WRONG_TARGET_CLICK'; target: TargetId }
  | { type: 'IDLE' }
  | { type: 'SPEECH_DONE' }
  | { type: 'REQUEST_HINT' }
  | { type: 'RESTART' }
  | { type: 'RESUME_FROM_RECOVERY' }
  | { type: 'HYDRATE'; stepIndex: number; rate: number };

export type VoiceStatus =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error'
  | 'unsupported';

export type Lang = 'hi' | 'en';
