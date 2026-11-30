import { describe, expect, it } from 'vitest';
import { initialPosterState, posterReducer } from '../engine/posterReducer';
import { POSTER_LESSON } from '../content/posterLesson';
import { challengeDone } from '../content/practiceChallenge';
import type { PosterState } from '../types';

function apply(
  actions: Parameters<typeof posterReducer>[1][],
  from: PosterState = initialPosterState,
): PosterState {
  return actions.reduce(posterReducer, from);
}

describe('poster reducer', () => {
  it('starts empty', () => {
    expect(initialPosterState.designCreated).toBe(false);
    expect(initialPosterState.size).toBe('none');
    expect(initialPosterState.exported).toBe(false);
  });

  it('creates a design', () => {
    expect(apply([{ type: 'CREATE_DESIGN' }]).designCreated).toBe(true);
  });

  it('sets size, fields, theme and font', () => {
    const state = apply([
      { type: 'CREATE_DESIGN' },
      { type: 'SET_SIZE', size: 'whatsapp-square' },
      { type: 'SET_FIELD', field: 'shopName', value: 'शर्मा टेलर्स' },
      { type: 'SET_THEME', theme: 'teal' },
      { type: 'SET_FONT', font: 'rounded' },
    ]);
    expect(state.size).toBe('whatsapp-square');
    expect(state.shopName).toBe('शर्मा टेलर्स');
    expect(state.theme).toBe('teal');
    expect(state.font).toBe('rounded');
  });

  it('fills all three fields from the sample', () => {
    const state = apply([{ type: 'CREATE_DESIGN' }, { type: 'FILL_SAMPLE' }]);
    expect(state.shopName.length).toBeGreaterThan(0);
    expect(state.services.length).toBeGreaterThan(0);
    expect(state.phone.length).toBeGreaterThan(0);
  });

  /** State can never claim an export that could not have happened. */
  it('refuses to export without a design and a size', () => {
    expect(apply([{ type: 'EXPORT' }]).exported).toBe(false);
    expect(apply([{ type: 'CREATE_DESIGN' }, { type: 'EXPORT' }]).exported).toBe(false);
    expect(
      apply([
        { type: 'CREATE_DESIGN' },
        { type: 'SET_SIZE', size: 'whatsapp-square' },
        { type: 'EXPORT' },
      ]).exported,
    ).toBe(true);
  });

  it('resets', () => {
    const dirty = apply([{ type: 'CREATE_DESIGN' }, { type: 'FILL_SAMPLE' }]);
    expect(posterReducer(dirty, { type: 'RESET' })).toEqual(initialPosterState);
  });
});

describe('step verification — no step can be satisfied early', () => {
  const [create, size, content, style, exportStep] = POSTER_LESSON;

  it('has exactly five steps, all machine-verified', () => {
    expect(POSTER_LESSON).toHaveLength(5);
    // The central differentiation: no step falls back to the honour system.
    POSTER_LESSON.forEach((step) => expect(step.gate).toBe('verify'));
  });

  it('nothing verifies on an empty workspace', () => {
    POSTER_LESSON.forEach((step) => {
      expect(step.verify(initialPosterState), `${step.id} must not pass when empty`).toBe(false);
    });
  });

  it('creating a design satisfies step 1 only', () => {
    const state = apply([{ type: 'CREATE_DESIGN' }]);
    expect(create?.verify(state)).toBe(true);
    expect(size?.verify(state)).toBe(false);
    expect(content?.verify(state)).toBe(false);
    expect(style?.verify(state)).toBe(false);
    expect(exportStep?.verify(state)).toBe(false);
  });

  it('the wrong size does not satisfy step 2', () => {
    const state = apply([{ type: 'CREATE_DESIGN' }, { type: 'SET_SIZE', size: 'a4' }]);
    expect(size?.verify(state)).toBe(false);
    expect(size?.verify(posterReducer(state, { type: 'SET_SIZE', size: 'whatsapp-square' }))).toBe(
      true,
    );
  });

  /**
   * Step 3 is typing. An assistant observing a third-party app could only take
   * this on trust. Here partial input genuinely fails.
   */
  it('step 3 requires ALL three fields, not some', () => {
    const base = apply([{ type: 'CREATE_DESIGN' }, { type: 'SET_SIZE', size: 'whatsapp-square' }]);
    const nameOnly = posterReducer(base, {
      type: 'SET_FIELD',
      field: 'shopName',
      value: 'शर्मा टेलर्स',
    });
    expect(content?.verify(nameOnly)).toBe(false);

    const twoFields = posterReducer(nameOnly, {
      type: 'SET_FIELD',
      field: 'services',
      value: 'सिलाई',
    });
    expect(content?.verify(twoFields)).toBe(false);

    const shortPhone = posterReducer(twoFields, {
      type: 'SET_FIELD',
      field: 'phone',
      value: '98',
    });
    expect(content?.verify(shortPhone), 'a 2-character phone must not pass').toBe(false);

    // All three present → the step is genuinely satisfied.
    const full = apply([{ type: 'FILL_SAMPLE' }], base);
    expect(content?.verify(full)).toBe(true);
  });

  /** Step 4 is picking. Both a colour AND a font are required. */
  it('step 4 requires both a theme and a font', () => {
    const base = apply([
      { type: 'CREATE_DESIGN' },
      { type: 'SET_SIZE', size: 'whatsapp-square' },
      { type: 'FILL_SAMPLE' },
    ]);
    const themeOnly = posterReducer(base, { type: 'SET_THEME', theme: 'saffron' });
    expect(style?.verify(themeOnly)).toBe(false);
    const both = posterReducer(themeOnly, { type: 'SET_FONT', font: 'display' });
    expect(style?.verify(both)).toBe(true);
  });
});

describe('independent practice challenge', () => {
  const build = (services: string) =>
    apply([
      { type: 'CREATE_DESIGN' },
      { type: 'SET_SIZE', size: 'whatsapp-square' },
      { type: 'SET_FIELD', field: 'shopName', value: 'शर्मा टेलर्स' },
      { type: 'SET_FIELD', field: 'services', value: services },
      { type: 'EXPORT' },
    ]);

  it('passes only when the discount word is present', () => {
    expect(challengeDone(build('सिलाई, अल्टरेशन'))).toBe(false);
    expect(challengeDone(build('छूट 20% — सिलाई'))).toBe(true);
    expect(challengeDone(build('discount on all work'))).toBe(true);
  });

  it('requires the WhatsApp size and an export', () => {
    const noExport = apply([
      { type: 'CREATE_DESIGN' },
      { type: 'SET_SIZE', size: 'whatsapp-square' },
      { type: 'SET_FIELD', field: 'services', value: 'छूट' },
    ]);
    expect(challengeDone(noExport)).toBe(false);

    const wrongSize = apply([
      { type: 'CREATE_DESIGN' },
      { type: 'SET_SIZE', size: 'a4' },
      { type: 'SET_FIELD', field: 'services', value: 'छूट' },
      { type: 'EXPORT' },
    ]);
    expect(challengeDone(wrongSize)).toBe(false);
  });
});
