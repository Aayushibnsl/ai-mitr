// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildInventory,
  clickHitsTarget,
  isReachable,
  paintTarget,
  verifySatisfied,
} from '../live/dom';
import { routeGoal } from '../live/planner';
import { STUDIO_GOALS } from '../studio/studioGoals';

/**
 * Reading a real interface.
 *
 * These cover the parts of the engine that teaching a real application forced
 * into existence. Each one is here because the real Excalidraw broke the naive
 * version first, and each failure mode is one that would make a lesson point
 * at nothing — the worst outcome for a learner who cannot read the screen.
 */

/** jsdom gives every element a zero-sized box, so say what we mean. */
function sized(el: Element, box: { x?: number; y?: number; w: number; h: number }): void {
  const { x = 0, y = 0, w, h } = box;
  el.getBoundingClientRect = () =>
    ({
      x,
      y,
      width: w,
      height: h,
      top: y,
      left: x,
      right: x + w,
      bottom: y + h,
      toJSON: () => ({}),
    }) as DOMRect;
}

afterEach(() => {
  document.body.innerHTML = '';
});

/**
 * The pattern that broke everything: a semantic control at `opacity: 0`
 * stretched over a styled label that draws the icon. Excalidraw's whole
 * toolbar is built this way, and so are most design systems' switches.
 */
function toolbarButton(testid: string, name: string) {
  const label = document.createElement('label');
  label.style.opacity = '1';
  const input = document.createElement('input');
  input.type = 'radio';
  input.setAttribute('data-testid', testid);
  input.setAttribute('aria-label', name);
  input.style.opacity = '0';
  const icon = document.createElement('div');
  label.append(input, icon);
  document.body.append(label);
  sized(label, { x: 100, y: 20, w: 36, h: 36 });
  sized(input, { x: 111, y: 31, w: 13, h: 13 });
  sized(icon, { x: 108, y: 28, w: 20, h: 20 });
  return { label, input, icon };
}

describe('controls whose body is their label', () => {
  it('marks the label the learner sees, not the invisible input', () => {
    const { label, input } = toolbarButton('toolbar-rectangle', 'Rectangle');
    // Ringing the input would draw a 13px circle inside a 36px button.
    expect(paintTarget(input)).toBe(label);
  });

  it('counts such a control as reachable, so the tutor is not blind to it', () => {
    const { input } = toolbarButton('toolbar-rectangle', 'Rectangle');
    expect(isReachable(input)).toBe(true);
  });

  it('leaves an ordinary visible control alone', () => {
    const button = document.createElement('button');
    button.style.opacity = '1';
    button.textContent = 'Save';
    document.body.append(button);
    sized(button, { w: 80, h: 30 });
    expect(paintTarget(button)).toBe(button);
    expect(isReachable(button)).toBe(true);
  });

  it('does not rescue a control whose label is hidden too', () => {
    const { label, input } = toolbarButton('toolbar-rectangle', 'Rectangle');
    label.style.display = 'none';
    expect(isReachable(input)).toBe(false);
  });

  it('accepts a click on the label body as a click on the control', () => {
    const { input, icon } = toolbarButton('toolbar-rectangle', 'Rectangle');
    // The learner clicks the icon; the browser forwards activation to the input.
    expect(clickHitsTarget(input, icon)).toBe(true);
    expect(clickHitsTarget(input, input)).toBe(true);
  });

  it('rejects a click somewhere else entirely', () => {
    const { input } = toolbarButton('toolbar-rectangle', 'Rectangle');
    const elsewhere = document.createElement('button');
    document.body.append(elsewhere);
    expect(clickHitsTarget(input, elsewhere)).toBe(false);
    expect(clickHitsTarget(input, null)).toBe(false);
  });
});

describe('the inventory', () => {
  it('reports a hidden-input control under its accessible name', () => {
    toolbarButton('toolbar-rectangle', 'Rectangle');
    const found = buildInventory(document, 'http://x/', 'Excalidraw').elements;
    expect(found.map((e) => e.name)).toContain('Rectangle');
    expect(found.find((e) => e.name === 'Rectangle')?.testid).toBe('toolbar-rectangle');
  });

  it('keeps a nameless control that the app itself identifies', () => {
    // Excalidraw's menu button has a test id and no label at all. An objective
    // can still target it, so dropping it would make the step unteachable.
    const button = document.createElement('button');
    button.setAttribute('data-testid', 'main-menu-trigger');
    button.style.opacity = '1';
    document.body.append(button);
    sized(button, { w: 36, h: 36 });

    const found = buildInventory(document, 'http://x/', 'Excalidraw').elements;
    const row = found.find((e) => e.testid === 'main-menu-trigger');
    expect(row).toBeDefined();
    // Recorded without a name rather than with an invented one, so no
    // developer string can ever be spoken to a learner.
    expect(row?.name).toBe('');
  });

  it('drops a control with neither a name nor a handle', () => {
    const anonymous = document.createElement('button');
    anonymous.style.opacity = '1';
    document.body.append(anonymous);
    sized(anonymous, { w: 36, h: 36 });
    expect(buildInventory(document, 'http://x/', 'x').elements).toHaveLength(0);
  });

  it('is scoped to the root it is given', () => {
    // The studio reads the hosted app, not AI Mitr's own chrome around it.
    const outside = document.createElement('button');
    outside.textContent = 'AI Mitr का बटन';
    outside.style.opacity = '1';
    document.body.append(outside);
    sized(outside, { w: 50, h: 20 });

    const stage = document.createElement('div');
    document.body.append(stage);
    const inside = document.createElement('button');
    inside.textContent = 'Library';
    inside.style.opacity = '1';
    stage.append(inside);
    sized(inside, { w: 50, h: 20 });

    const names = buildInventory(stage, 'http://x/', 'x').elements.map((e) => e.name);
    expect(names).toEqual(['Library']);
  });
});

describe('proving the learner did the work', () => {
  it('is satisfied when the app reports the element they made', () => {
    expect(
      verifySatisfied(document, { kind: 'scene-has', elementType: 'rectangle' }, {
        clicked: false,
        url: 'http://x/',
        sceneTypes: ['rectangle'],
      }),
    ).toBe(true);
  });

  it('is not satisfied by merely selecting the tool', () => {
    // The single most important distinction in this lesson: holding a pencil
    // is not drawing, and a click on the tool must not count as the drawing.
    expect(
      verifySatisfied(document, { kind: 'scene-has', elementType: 'rectangle' }, {
        clicked: true,
        url: 'http://x/',
        sceneTypes: [],
      }),
    ).toBe(false);
  });

  it('is not satisfied by a different kind of element', () => {
    expect(
      verifySatisfied(document, { kind: 'scene-has', elementType: 'text' }, {
        clicked: false,
        url: 'http://x/',
        sceneTypes: ['rectangle'],
      }),
    ).toBe(false);
  });

  it('treats an app that reports nothing as not done', () => {
    expect(
      verifySatisfied(document, { kind: 'scene-has', elementType: 'text' }, {
        clicked: true,
        url: 'http://x/',
      }),
    ).toBe(false);
  });
});

describe('the studio lesson', () => {
  const goal = STUDIO_GOALS[0]!;

  it('routes the ways a learner actually names the tool', () => {
    for (const said of [
      'मुझे Excalidraw चलाओ',
      'excalidraw सिखाओ',
      'एक्सेल ड्रॉ चलाओ',
      'एक्सकैलिड्रॉ खोलो',
      'मुझे पोस्टर बनाना सीखना है',
      'डिज़ाइन करना सिखाओ',
    ]) {
      expect(routeGoal(said, STUDIO_GOALS)?.id, `"${said}" did not route`).toBe(
        'excalidraw-studio',
      );
    }
  });

  it('does not route noise into a real application', () => {
    for (const noise of ['', 'mmm hello', 'क्या हाल है', 'zzz qqq']) {
      expect(routeGoal(noise, STUDIO_GOALS), `"${noise}" routed`).toBeNull();
    }
  });

  it('gives every step something real to aim at', () => {
    for (const objective of goal.objectives) {
      // Either the app's own stable handle, or proof from the app's scene.
      // Anything else would be a guessed selector.
      const targetable = Boolean(objective.testid) || Boolean(objective.sceneType);
      expect(targetable, `${objective.id} has no verified target`).toBe(true);
    }
  });

  it('teaches, rather than only instructing', () => {
    for (const objective of goal.objectives) {
      expect(objective.hints.hi.length, `${objective.id} has no hints`).toBeGreaterThan(0);
      // A step the learner cannot be re-taught in simpler words is a step that
      // loses whoever did not understand it the first time.
      expect(objective.simple.hi.length, `${objective.id} has no simpler retry`).toBeGreaterThan(10);
      expect(objective.why.hi.length, `${objective.id} explains nothing`).toBeGreaterThan(10);
    }
  });

  it('asks the learner to make something, not just to click', () => {
    const made = goal.objectives.filter((o) => o.sceneType);
    expect(made.length).toBeGreaterThanOrEqual(2);
  });

  it('has unique step ids, so progress cannot be mistaken', () => {
    const ids = goal.objectives.map((o) => o.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
