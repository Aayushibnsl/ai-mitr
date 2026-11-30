import { describe, expect, it } from 'vitest';
import { digitsOnly, normalise, tokens } from '../engine/normalise';

describe('normalise', () => {
  it('lowercases and collapses whitespace', () => {
    expect(normalise('  Hello   WORLD  ')).toBe('hello world');
  });

  it('strips punctuation including the Devanagari danda', () => {
    expect(normalise('रुको!')).toBe('रुको');
    expect(normalise('ये बटन क्या करता है?')).toBe('ये बटन क्या करता है');
    expect(normalise('मुझे पोस्टर सिखाओ।')).toBe('मुझे पोस्टर सिखाओ');
  });

  it('maps Devanagari digits to ASCII', () => {
    expect(normalise('९८७६')).toBe('9876');
  });

  /**
   * The subtle one. फ़ has both a precomposed form (U+095E) and a decomposed
   * form (फ + U+093C). Both must normalise to the same keyword, or a Hindi
   * recogniser's choice of encoding silently breaks intent matching.
   */
  it('strips nukta from BOTH precomposed and decomposed forms', () => {
    const precomposed = 'फ़ॉन्ट'; // uses U+095E
    const decomposed = 'फ़ॉन्ट'; // फ + nukta
    expect(normalise(precomposed)).toBe(normalise(decomposed));
    expect(normalise(precomposed)).not.toContain('़');
  });

  it('normalises ड़ consistently', () => {
    expect(normalise('गड़बड़')).toBe(normalise('गड़बड़'));
    expect(normalise('गड़बड़')).not.toContain('़');
  });

  it('tokenises', () => {
    expect(tokens(normalise('धीरे बोलो'))).toEqual(['धीरे', 'बोलो']);
    expect(tokens('')).toEqual([]);
  });

  it('extracts digits for phone validation', () => {
    expect(digitsOnly('98XXXXXX10')).toBe('9810');
    expect(digitsOnly('९८-१२')).toBe('9812');
  });
});
