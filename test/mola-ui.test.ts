import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMolaUI, RIGHT_HOLD_MS, TAP_GUARD_MS } from '../src/mola/ui';
import type { MolaQuestion } from '../src/mola/types';

class FakeEl {
  tagName: string;
  className = '';
  textContent = '';
  disabled = false;
  type = '';
  children: FakeEl[] = [];
  parent: FakeEl | null = null;
  attrs = new Map<string, string>();
  listeners = new Map<string, ((e: Record<string, unknown>) => void)[]>();
  classList = {
    add: (...cs: string[]) => {
      const set = new Set(this.className.split(/\s+/).filter(Boolean));
      for (const c of cs) set.add(c);
      this.className = [...set].join(' ');
    },
    remove: (...cs: string[]) => {
      const set = new Set(this.className.split(/\s+/).filter(Boolean));
      for (const c of cs) set.delete(c);
      this.className = [...set].join(' ');
    },
    toggle: (c: string, force?: boolean) => {
      const has = this.classList.contains(c);
      const on = force ?? !has;
      if (on) this.classList.add(c);
      else this.classList.remove(c);
      return on;
    },
    contains: (c: string) => this.className.split(/\s+/).includes(c),
  };

  constructor(tag: string) {
    this.tagName = tag.toUpperCase();
  }
  setAttribute(k: string, v: string) { this.attrs.set(k, v); }
  getAttribute(k: string) { return this.attrs.get(k) ?? null; }
  append(...els: FakeEl[]) {
    for (const el of els) {
      el.parent = this;
      this.children.push(el);
    }
  }
  remove() {
    if (!this.parent) return;
    this.parent.children = this.parent.children.filter((c) => c !== this);
    this.parent = null;
  }
  addEventListener(type: string, fn: (e: Record<string, unknown>) => void) {
    const arr = this.listeners.get(type) ?? [];
    arr.push(fn);
    this.listeners.set(type, arr);
  }
  dispatch(type: string, ev: Record<string, unknown> = {}) {
    const event = { stopPropagation() {}, preventDefault() {}, detail: 1, pointerId: 1, ...ev };
    for (const fn of this.listeners.get(type) ?? []) fn(event);
  }
  focus() {
    (globalThis.document as unknown as { activeElement: FakeEl | null }).activeElement = this;
  }
  findAll(cls: string): FakeEl[] {
    const out: FakeEl[] = [];
    if (this.classList.contains(cls)) out.push(this);
    for (const c of this.children) out.push(...c.findAll(cls));
    return out;
  }
}

const SAMPLE: MolaQuestion = {
  item: {
    id: 'bridge',
    prompt: '🌉 köprü',
    promptKind: 'word',
    answer: 'bridge',
    pair: 'bridge = köprü',
    speechPrompt: 'köprü',
  },
  choices: ['bridge', 'anchor'],
  correctIndex: 0,
};

describe('mola UI interactions', () => {
  let root: FakeEl;
  let winListeners: Map<string, ((e: Record<string, unknown>) => void)[]>;

  beforeEach(() => {
    vi.useFakeTimers();
    root = new FakeEl('div');
    winListeners = new Map();
    vi.stubGlobal('document', {
      activeElement: null,
      createElement: (tag: string) => new FakeEl(tag),
    });
    vi.stubGlobal('window', {
      addEventListener: (type: string, fn: (e: Record<string, unknown>) => void) => {
        const arr = winListeners.get(type) ?? [];
        arr.push(fn);
        winListeners.set(type, arr);
      },
      removeEventListener: (type: string, fn: (e: Record<string, unknown>) => void) => {
        const arr = (winListeners.get(type) ?? []).filter((f) => f !== fn);
        winListeners.set(type, arr);
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function fireKey(key: string) {
    for (const fn of winListeners.get('keydown') ?? []) {
      fn({ key, preventDefault() {} });
    }
  }

  it('ignores taps during the first 350 ms and ignores a prior dragging finger lifting on a button', () => {
    let now = 1000;
    const onAnswer = vi.fn();
    const onComplete = vi.fn();
    const ui = createMolaUI(root as unknown as HTMLElement);
    ui.show({
      set: 'en',
      lang: 'tr',
      question: SAMPLE,
      now: () => now,
      isDragging: () => false,
      onAnswer,
      onComplete,
    });
    const [left] = root.findAll('mola-btn');

    // Too early (200 ms < 350 ms)
    now = 1200;
    left!.dispatch('pointerdown', { pointerId: 1 });
    left!.dispatch('click', { detail: 1 });
    expect(onAnswer).not.toHaveBeenCalled();

    // Past 350 ms, but no fresh pointerdown (simulates a finger that was already dragging lifting here)
    now = 1500;
    left!.dispatch('click', { detail: 1 });
    expect(onAnswer).not.toHaveBeenCalled();

    // Fresh pointerdown + click after 350 ms succeeds
    left!.dispatch('pointerdown', { pointerId: 2 });
    left!.dispatch('click', { detail: 1 });
    expect(onAnswer).toHaveBeenCalledWith(true);
    expect(left!.classList.contains('correct')).toBe(true);
    expect(root.findAll('mola-pair')[0]!.textContent).toBe('bridge = köprü');
    expect(onComplete).not.toHaveBeenCalled();

    vi.advanceTimersByTime(RIGHT_HOLD_MS);
    expect(onComplete).toHaveBeenCalledWith(true);
    expect(ui.isOpen()).toBe(false);
  });

  it('shows no red on wrong answer, highlights the right choice, and waits for Devam', () => {
    let now = 0;
    const onAnswer = vi.fn();
    const onComplete = vi.fn();
    const ui = createMolaUI(root as unknown as HTMLElement);
    ui.show({ set: 'en', lang: 'tr', question: SAMPLE, now: () => now, onAnswer, onComplete });
    const [left, right] = root.findAll('mola-btn');
    const cont = root.findAll('mola-continue')[0]!;

    now = TAP_GUARD_MS + 10;
    right!.dispatch('pointerdown', { pointerId: 3 });
    right!.dispatch('click', { detail: 1 });

    expect(onAnswer).toHaveBeenCalledWith(false);
    expect(right!.classList.contains('dimmed')).toBe(true);
    expect(left!.classList.contains('reveal')).toBe(true);
    expect(cont.classList.contains('hidden')).toBe(false);
    expect(cont.textContent).toBe('Devam');

    // Waits indefinitely until Devam is tapped
    vi.advanceTimersByTime(10_000);
    expect(onComplete).not.toHaveBeenCalled();

    // The second tap of a double tap lands on Devam, which just appeared there: it must not skip the answer.
    now += 120;
    cont.dispatch('pointerdown', { pointerId: 4 });
    cont.dispatch('click', { detail: 1 });
    expect(onComplete).not.toHaveBeenCalled();

    now += TAP_GUARD_MS;
    cont.dispatch('pointerdown', { pointerId: 5 });
    cont.dispatch('click', { detail: 1 });
    expect(onComplete).toHaveBeenCalledWith(false);
    expect(ui.isOpen()).toBe(false);
  });

  it('supports keyboard navigation (left/right arrows and Enter) and preserves state across pause/resume', () => {
    let now = 0;
    const onAnswer = vi.fn();
    const onComplete = vi.fn();
    const ui = createMolaUI(root as unknown as HTMLElement);
    ui.show({ set: 'en', lang: 'en', question: SAMPLE, now: () => now, onAnswer, onComplete });

    // Pause before answering: keyboard is ignored and question stays intact on resume
    ui.setPaused(true);
    now = TAP_GUARD_MS + 50;
    fireKey('ArrowLeft');
    fireKey('Enter');
    expect(onAnswer).not.toHaveBeenCalled();

    ui.setPaused(false);
    fireKey('ArrowLeft');
    fireKey('Enter');
    expect(onAnswer).toHaveBeenCalledWith(true);

    // Pause halfway through the 700 ms hold
    now += 300;
    vi.advanceTimersByTime(300);
    ui.setPaused(true);
    vi.advanceTimersByTime(2000);
    expect(onComplete).not.toHaveBeenCalled();

    // Resume: remaining 400 ms finishes the hold
    ui.setPaused(false);
    vi.advanceTimersByTime(400);
    expect(onComplete).toHaveBeenCalledWith(true);
  });
});
