import { describe, expect, it } from 'vitest';
import { recognise } from '../engine/intentEngine';
import type { Intent } from '../types';

function expectIntent(utterance: string, intent: Intent) {
  const result = recognise(utterance);
  expect(
    result.intent,
    `"${utterance}" → got ${result.intent} (${result.score}), expected ${intent}`,
  ).toBe(intent);
  expect(result.decision, `"${utterance}" should execute, not ${result.decision}`).toBe('execute');
}

describe('intent engine — the ten required commands', () => {
  it('मुझे पोस्टर बनाना सिखाओ → START_POSTER_LESSON', () => {
    expectIntent('मुझे पोस्टर बनाना सिखाओ', 'START_POSTER_LESSON');
  });

  it('the full demo utterance → START_POSTER_LESSON', () => {
    expectIntent('मुझे अपने सिलाई के काम के लिए पोस्टर बनाना सीखना है', 'START_POSTER_LESSON');
  });

  it('समझ नहीं आया → EXPLAIN_SIMPLER (and not NO)', () => {
    expectIntent('समझ नहीं आया', 'EXPLAIN_SIMPLER');
  });

  it('धीरे बोलो → SLOW_DOWN', () => {
    expectIntent('धीरे बोलो', 'SLOW_DOWN');
  });

  it('दोबारा बताओ → REPEAT', () => {
    expectIntent('दोबारा बताओ', 'REPEAT');
  });

  it('अब मुझे खुद करने दो → INDEPENDENT_PRACTICE', () => {
    expectIntent('अब मुझे खुद करने दो', 'INDEPENDENT_PRACTICE');
  });

  it('वापस चलो → GO_BACK', () => {
    expectIntent('वापस चलो', 'GO_BACK');
  });

  it('रुको → STOP_SPEAKING', () => {
    expectIntent('रुको', 'STOP_SPEAKING');
  });

  it('ये बटन क्या करता है → EXPLAIN_CONTROL', () => {
    expectIntent('ये बटन क्या करता है', 'EXPLAIN_CONTROL');
  });

  it('गलती हो गई → RECOVER', () => {
    expectIntent('गलती हो गई', 'RECOVER');
  });

  /**
   * The mixed-script case. "पोस्टर" also belongs to START_POSTER_LESSON, so
   * CHANGE_FONT has to win decisively rather than by a hair.
   */
  it('पोस्टर का font बदलना है → CHANGE_FONT, beating START_POSTER_LESSON', () => {
    const result = recognise('पोस्टर का font बदलना है');
    expect(result.intent).toBe('CHANGE_FONT');
    expect(result.decision).toBe('execute');
    expect(result.score).toBeGreaterThanOrEqual(result.runnerUp * 1.5);
  });
});

describe('intent engine — Hinglish and English', () => {
  it('accepts Latin-transliterated Hindi', () => {
    expectIntent('poster banana sikhao', 'START_POSTER_LESSON');
    expectIntent('dheere bolo', 'SLOW_DOWN');
    expectIntent('wapas chalo', 'GO_BACK');
    expectIntent('ruko', 'STOP_SPEAKING');
    expectIntent('galti ho gayi', 'RECOVER');
  });

  it('accepts plain English', () => {
    expectIntent('teach me to make a poster', 'START_POSTER_LESSON');
    expectIntent('slow down please', 'SLOW_DOWN');
    expectIntent('repeat that', 'REPEAT');
    expectIntent('stop', 'STOP_SPEAKING');
  });

  it('handles yes and no', () => {
    expectIntent('हाँ', 'YES');
    expectIntent('haan bilkul', 'YES');
    expectIntent('नहीं', 'NO');
  });
});

describe('intent engine — the confidence gate', () => {
  it('never executes on noise: unclear speech asks for clarification', () => {
    for (const noise of ['mmm', 'hello hello', 'कुछ भी', 'aaa bbb', '  ']) {
      const result = recognise(noise);
      expect(result.decision, `"${noise}" must not execute`).not.toBe('execute');
    }
  });

  it('empty input clarifies rather than throwing', () => {
    expect(recognise('').decision).toBe('clarify');
    expect(recognise('   ').intent).toBe('UNKNOWN');
  });

  it('a weak single signal asks to confirm rather than acting', () => {
    // "बताओ" alone scores 1.0 — enough to suspect REPEAT, not enough to act.
    const result = recognise('बताओ');
    expect(result.decision).toBe('confirm');
  });

  it('a tie does not execute: the margin rule holds', () => {
    const result = recognise('बताओ');
    if (result.decision === 'execute') {
      expect(result.score).toBeGreaterThanOrEqual(result.runnerUp * 1.5);
    }
  });

  it('scores recogniser alternatives and takes the best reading', () => {
    // The primary transcript is garbage; an alternative is correct. This is the
    // accented-speech path: maxAlternatives costs nothing and recovers intent.
    const result = recognise('ruk oh', ['रुको']);
    expect(result.intent).toBe('STOP_SPEAKING');
    expect(result.decision).toBe('execute');
  });

  it('bias helps YES/NO win while a confirmation is pending', () => {
    const biased = recognise('ठीक है', [], { bias: ['YES', 'NO'] });
    expect(biased.intent).toBe('YES');
    expect(biased.decision).toBe('execute');
  });
});
