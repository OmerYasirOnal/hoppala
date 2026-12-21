import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRenderer } from '../src/render/renderer';
import { createWorld } from '../src/game/sim';
import { mulberry32 } from '../src/core/rng';

function setup(size = { clientWidth: 400, clientHeight: 800 }) {
  const translate = vi.fn();
  const ctx = new Proxy({ translate } as Record<string, unknown>, {
    get: (o, k: string) => o[k] ?? (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}),
  });
  const parent = { ...size };
  const canvas = { getContext: () => ctx, parentElement: parent, style: {}, width: 0, height: 0 } as unknown as HTMLCanvasElement;
  const renderer = createRenderer(canvas);
  renderer.resize();
  return { renderer, translate, parent };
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

  it('keeps the last usable view height while the page has no size', () => {
    const { renderer, parent } = setup();
    parent.clientWidth = 0;
    parent.clientHeight = 0;
    renderer.resize();
    expect(renderer.viewHeight()).toBe(800);
  });
});
