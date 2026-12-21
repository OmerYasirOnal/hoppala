import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRenderer } from '../src/render/renderer';
import { createWorld } from '../src/game/sim';
import { mulberry32 } from '../src/core/rng';
import { bandColor, css } from '../src/render/look';

/** A 2D context that swallows every call; known members can be watched. */
const fakeContext = (known: Record<string, unknown> = {}): CanvasRenderingContext2D =>
  new Proxy({ measureText: () => ({ width: 30 }), getTransform: () => ({ a: 1, e: 0, f: 0 }), ...known } as Record<string, unknown>, {
    get: (o, k: string) => o[k] ?? (() => {}),
  }) as unknown as CanvasRenderingContext2D;

const skies: string[] = []; // first color laid down in each sky painted off screen
let reduced = false;

function setup(size = { clientWidth: 400, clientHeight: 800 }) {
  const translate = vi.fn();
  const fillText = vi.fn();
  const ctx = fakeContext({ translate, fillText });
  const parent = { ...size };
  const canvas = { getContext: () => ctx, parentElement: parent, style: {}, width: 0, height: 0 } as unknown as HTMLCanvasElement;
  const renderer = createRenderer(canvas);
  renderer.resize();
  return { renderer, translate, fillText, parent };
}

describe('renderer', () => {
  beforeEach(() => {
    skies.length = 0;
    reduced = false;
    vi.stubGlobal('window', { devicePixelRatio: 1 });
    vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
    vi.stubGlobal('Path2D', class { lineTo() {} arc() {} closePath() {} });
    vi.stubGlobal('document', {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => {
          const c: Record<string, unknown> = {};
          c.fillRect = () => skies.push(c.fillStyle as string);
          return new Proxy(c, { get: (o, k: string) => o[k] ?? (() => {}) });
        },
      }),
    });
  });

  it('changes the sky on the step that changes the zone name, stomp points included', () => {
    const { renderer } = setup();
    const w = createWorld(mulberry32(1), 800);
    w.maxAltitude = 960;
    renderer.draw(w);
    expect(skies).toEqual([css(bandColor(0, 0))]);
    w.time += 1;
    w.stompBonus = 4; // 96 m + 4: the HUD now says Sky
    renderer.draw(w);
    expect(skies).toEqual([css(bandColor(0, 0)), css(bandColor(1, 0))]);
  });

  it('paints each sky once and only copies it afterwards', () => {
    const { renderer } = setup();
    const w = createWorld(mulberry32(1), 800);
    for (let i = 0; i < 5; i++) {
      w.time += 0.1;
      renderer.draw(w);
    }
    expect(skies).toHaveLength(1);
  });

  it('never shakes the screen with reduced motion', () => {
    reduced = true;
    const { renderer, translate } = setup();
    const w = createWorld(mulberry32(1), 800);
    w.time = 5;
    renderer.shake(6, 5);
    w.time = 5.05;
    renderer.draw(w);
    expect(translate.mock.calls[0]).toEqual([0, 0]); // the first translate of a frame is the shake
  });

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
