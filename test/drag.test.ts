import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attachDrag } from '../src/input/drag';

class FakeElement {
  constructor(private readonly inside: string[] = []) {}
  closest(selector: string): FakeElement | null {
    return selector.split(',').some((s) => this.inside.includes(s.trim())) ? this : null;
  }
}

function setup() {
  const listeners: Record<string, ((e: unknown) => void)[]> = {};
  const capture = vi.fn();
  const el = {
    clientWidth: 400,
    addEventListener: (type: string, fn: (e: unknown) => void) => { (listeners[type] ??= []).push(fn); },
    setPointerCapture: capture,
  } as unknown as HTMLElement;
  const drag = attachDrag(el, 400);
  const fire = (type: string, e: Record<string, unknown>): void => {
    for (const fn of listeners[type] ?? []) {
      fn({ button: 0, isPrimary: true, pointerType: 'touch', target: new FakeElement(), ...e });
    }
  };
  return { drag, fire, capture };
}

describe('attachDrag', () => {
  beforeEach(() => vi.stubGlobal('Element', FakeElement));
  afterEach(() => vi.unstubAllGlobals());

  it('moves the target by the finger delta', () => {
    const { drag, fire } = setup();
    fire('pointerdown', { pointerId: 1, clientX: 100 });
    fire('pointermove', { pointerId: 1, clientX: 130 });
    expect(drag.targetX()).toBe(230);
  });

  it('leaves modal controls alone: no capture and no steering from an overlay', () => {
    const { drag, fire, capture } = setup();
    const target = new FakeElement(['.modal-overlay']);
    fire('pointerdown', { pointerId: 1, clientX: 100, target, pointerType: 'mouse' });
    fire('pointermove', { pointerId: 1, clientX: 180, target, pointerType: 'mouse' });
    fire('pointermove', { pointerId: 2, clientX: 100, target });
    fire('pointermove', { pointerId: 2, clientX: 180, target });
    expect(capture).not.toHaveBeenCalled();
    expect(drag.targetX()).toBe(200);
  });

  it('hands steering to the finger still on screen when the first one lifts', () => {
    const { drag, fire } = setup();
    fire('pointerdown', { pointerId: 1, clientX: 100 });
    fire('pointerdown', { pointerId: 2, clientX: 300, isPrimary: false });
    fire('pointermove', { pointerId: 2, clientX: 320, isPrimary: false });
    expect(drag.targetX()).toBe(200); // the first finger still steers
    fire('pointerup', { pointerId: 1, clientX: 100 });
    fire('pointermove', { pointerId: 2, clientX: 330, isPrimary: false });
    fire('pointermove', { pointerId: 2, clientX: 350, isPrimary: false });
    expect(drag.targetX()).toBe(220); // continues from where it is, without a jump
  });

  it('ignores a hovering mouse', () => {
    const { drag, fire } = setup();
    fire('pointermove', { pointerId: 1, clientX: 100, pointerType: 'mouse' });
    fire('pointermove', { pointerId: 1, clientX: 180, pointerType: 'mouse' });
    expect(drag.targetX()).toBe(200);
  });
});
