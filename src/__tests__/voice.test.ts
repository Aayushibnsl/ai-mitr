import { describe, expect, it } from 'vitest';
import { isEcho } from '../hooks/useVoiceInput';
import { WisprError, assertNotOrgKey } from '../voice/wisprFlow';

/**
 * Echo suppression lets AI Mitr keep listening *while* it speaks, which is what
 * makes barge-in possible. Without it, the tutor hears its own instruction come
 * back through the speakers and answers itself.
 */
describe('echo suppression', () => {
  const spoken = 'अब दुकान का नाम, अपना काम, और फ़ोन नंबर भरिए';

  it('discards the tutor hearing its own instruction', () => {
    expect(isEcho('अब दुकान का नाम अपना काम और फ़ोन नंबर भरिए', spoken)).toBe(true);
  });

  it('discards a partial echo of the same line', () => {
    expect(isEcho('दुकान का नाम अपना काम और', spoken)).toBe(true);
  });

  it('lets a genuine learner question through', () => {
    expect(isEcho('ये बटन क्या करता है', spoken)).toBe(false);
    expect(isEcho('मुझे समझ नहीं आया भाई', spoken)).toBe(false);
  });

  /**
   * The interrupt commands are the whole reason barge-in exists, so a short
   * utterance is never treated as an echo even if the tutor is saying that word.
   */
  it('never suppresses a short interrupt command', () => {
    expect(isEcho('रुको', 'रुको रुको रुको')).toBe(false);
    expect(isEcho('बस', spoken)).toBe(false);
    expect(isEcho('दोबारा बताओ', 'दोबारा बताओ')).toBe(false);
  });

  it('is inert when nothing is being spoken', () => {
    expect(isEcho('कुछ भी', '')).toBe(false);
    expect(isEcho('', spoken)).toBe(false);
  });
});

/**
 * The single worst mistake available here is shipping the Wispr Flow
 * organisation key to every visitor's browser. The code refuses, rather than
 * relying on a comment in a config file.
 */
describe('Wispr Flow credential guard', () => {
  it('refuses an organisation key (fl-…) in the browser', () => {
    expect(() => assertNotOrgKey('fl-abc123secret')).toThrowError(WisprError);
    try {
      assertNotOrgKey('fl-abc123secret');
    } catch (error) {
      expect((error as WisprError).kind).toBe('org-key-in-browser');
      expect((error as WisprError).message).toContain('client token');
    }
  });

  it('accepts a short-lived client JWT', () => {
    expect(() => assertNotOrgKey('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.sig')).not.toThrow();
  });
});
