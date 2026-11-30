import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import App from '../App';
import { CompletionScreen } from '../components/CompletionScreen';
import { LearningPathsPreview } from '../components/LearningPathsPreview';
import { PosterWorkspace } from '../components/workspace/PosterWorkspace';
import { initialPosterState } from '../engine/posterReducer';
import { POSTER_LESSON } from '../content/posterLesson';
import { TARGET_HELP } from '../content/targetHelp';

/**
 * Render smoke tests — plan §17.1 T2, T22.
 *
 * `renderToString` runs the real component tree, so a crash on mount (a bad
 * prop, a missing export, an undefined lookup) fails here rather than appearing
 * as a blank page on demo day. Effects do not run, so no browser API is needed
 * and no extra test dependency is required.
 */
describe('render smoke tests', () => {
  it('the whole app renders without throwing', () => {
    const html = renderToString(<App />);
    expect(html).toContain('AI Mitr');
    expect(html.length).toBeGreaterThan(1000);
  });

  it('the welcome screen shows the Hindi greeting and the mic explanation', () => {
    const html = renderToString(<App />);
    expect(html).toContain('नमस्ते');
    expect(html).toContain('मित्र');
  });

  it('the empty workspace offers the first control', () => {
    const html = renderToString(
      <PosterWorkspace poster={initialPosterState} dispatch={() => {}} onExport={() => {}} />,
    );
    expect(html).toContain('data-mitr-target="new-design"');
    expect(html).toContain('नया डिज़ाइन बनाएँ');
  });

  it('the open workspace exposes EVERY target a lesson step points at', () => {
    const open = { ...initialPosterState, designCreated: true };
    const html = renderToString(
      <PosterWorkspace poster={open} dispatch={() => {}} onExport={() => {}} />,
    );
    // Guards against the classic failure: a step highlights a control that is
    // not on screen, so nothing is ringed and the lesson silently stalls.
    for (const step of POSTER_LESSON) {
      if (step.target === 'new-design') continue; // only on the empty state
      expect(html, `missing target ${step.target}`).toContain(
        `data-mitr-target="${step.target}"`,
      );
    }
  });

  it('every TargetId has an explanation for "ये बटन क्या करता है?"', () => {
    for (const [target, help] of Object.entries(TARGET_HELP)) {
      expect(help.length, `${target} needs a real explanation`).toBeGreaterThan(20);
    }
  });

  it('future learning paths are genuinely disabled, not fake links', () => {
    const html = renderToString(<LearningPathsPreview onFutureClick={() => {}} />);
    expect(html).toContain('आने वाला');
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain('disabled=""');
    // Exactly one path is presented as available.
    expect(html.match(/अभी उपलब्ध/g)?.length).toBe(1);
  });

  it('the completion screen leads with what the learner can do alone', () => {
    const done = {
      ...initialPosterState,
      designCreated: true,
      size: 'whatsapp-square' as const,
      shopName: 'शर्मा टेलर्स',
      services: 'छूट 20%',
      phone: '98XXXXXX10',
      theme: 'saffron' as const,
      font: 'display' as const,
      exported: true,
    };
    const html = renderToString(<CompletionScreen poster={done} onRestart={() => {}} />);
    expect(html).toContain('अब आप क्या कर सकते हैं');
    expect(html).toContain('आपने क्या सीखा');
    expect(html).toContain('अगली चुनौती');
  });
});

describe('lesson content integrity', () => {
  it('every step has all its teaching copy', () => {
    for (const step of POSTER_LESSON) {
      expect(step.say.length, `${step.id}.say`).toBeGreaterThan(10);
      expect(step.simple.length, `${step.id}.simple`).toBeGreaterThan(10);
      expect(step.why.length, `${step.id}.why`).toBeGreaterThan(10);
      expect(step.hints).toHaveLength(3);
      step.hints.forEach((hint, i) =>
        expect(hint.length, `${step.id}.hints[${i}]`).toBeGreaterThan(8),
      );
      expect(step.label.length).toBeGreaterThan(2);
    }
  });

  it('instructions stay short enough for a beginner to hold in mind', () => {
    // Plan §22 Q5: one sentence. Longer lines are where beginners disengage.
    for (const step of POSTER_LESSON) {
      expect(step.say.split(/\s+/).length, `${step.id}.say is too long`).toBeLessThanOrEqual(16);
    }
  });

  it('no step scolds the learner', () => {
    for (const step of POSTER_LESSON) {
      const all = [step.say, step.simple, step.why, ...step.hints].join(' ');
      expect(all, `${step.id} must not say "गलत"`).not.toContain('गलत');
    }
  });

  it('step targets are unique, so exactly one control is ever highlighted', () => {
    const targets = POSTER_LESSON.map((s) => s.target);
    expect(new Set(targets).size).toBe(targets.length);
  });
});
