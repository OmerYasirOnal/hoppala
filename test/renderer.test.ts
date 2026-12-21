import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRenderer } from '../src/render/renderer';
import { createWorld } from '../src/game/sim';
import { mulberry32 } from '../src/core/rng';

function setup(size = { clientWidth: 400, clientHeight: 800 }) {
  const translate = vi.fn();
  const fillText = vi.fn();
  const ctx = new Proxy({ translate, fillText, measureText: () => ({ width: 30 }) } as Record<string, unknown>, {
    get: (o, k: string) => o[k] ?? (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}),
  });
  const parent = { ...size };
  const canvas = { getContext: () => ctx, parentElement: parent, style: {}, width: 0, height: 0 } as unknown as HTMLCanvasElement;
  const renderer = createRenderer(canvas);
  renderer.resize();
  return { renderer, translate, fillText, parent };
}

describe('renderer', () => {
  beforeEach(() => vi.stubGlobal('window', { devicePixelRatio: 1 }));

  it('does not replay the previous run\'s stomp shake in the next run', () => {
    const { renderer, translate } = setup();
    const first = createWorld(mulberry32(1), 800);
    first.time = 5;
    renderer.shake(6, 5);
    renderer.draw(first);
    const next = createWorld(mulberry32(2), 800);
    renderer.draw(next);
    next.time = 5.05;
    translate.mockClear();
    renderer.draw(next);
    expect(translate).toHaveBeenCalledWith(0, 0);
  });

  it('draws a record line until the run passes it, and stomp points bring it closer', () => {
    const { renderer, fillText } = setup();
    const w = createWorld(mulberry32(3), 800);
    renderer.setRecordLines([{ meters: 30, label: 'Best' }, { meters: 900, label: 'Today' }]);
    renderer.draw(w);
    expect(fillText.mock.calls.map((c) => c[0])).toEqual(['Best']); // the other one is far above the view
    const before = fillText.mock.calls[0]![2] as number;
    w.stompBonus = 5;
    renderer.draw(w);
    expect(fillText.mock.calls[1]![2]).toBeCloseTo(before + 50);
    fillText.mockClear();
    w.stompBonus = 30;
    renderer.draw(w);
    expect(fillText).not.toHaveBeenCalled();
  });

  it('keeps the last usable view height while the page has no size', () => {
    const { renderer, parent } = setup();
    parent.clientWidth = 0;
    parent.clientHeight = 0;
    renderer.resize();
    expect(renderer.viewHeight()).toBe(800);
  });
});
