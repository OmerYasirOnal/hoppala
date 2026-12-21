import { describe, expect, it } from 'vitest';
import { BANDS, ENEMY, INK, PLATFORMS, SKIES, SKY_SHIFT, bandColor, moodOf, popIn, skyShift, type RGB } from '../src/render/look';
import { ZONES } from '../src/game/zones';
import { contrast, rgb } from './contrast';

describe('shapes', () => {
  it('gives every platform its own silhouette; a spring is a slab with a coil on it', () => {
    const shapes = (['static', 'moving', 'crumbling', 'phantom'] as const).map((k) => PLATFORMS[k].shape);
    expect(new Set(shapes).size).toBe(4);
    expect(PLATFORMS.spring).toEqual(PLATFORMS.static);
  });

  it('separates the lid from the body of an enemy by brightness, not only by hue', () => {
    expect(contrast(rgb(ENEMY.lid), rgb(ENEMY.body))).toBeGreaterThanOrEqual(3);
    expect(ENEMY.lid).toBe(PLATFORMS.static.body); // same green: land here
  });

  it('keeps every platform at 3:1 against every sky band by its contour or its fill', () => {
    for (let z = 0; z < ZONES.length; z++) {
      for (let b = 0; b < BANDS; b++) {
        for (const p of Object.values(PLATFORMS)) {
          const best = Math.max(...[INK, p.body, p.cap].map((c) => contrast(rgb(c), bandColor(z, b))));
          expect(best, `${ZONES[z]!.key} ${b} ${p.shape}`).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });
});

describe('skies', () => {
  const far = (a: RGB, b: RGB): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  it('has one sky per zone, and the next one never looks the same', () => {
    expect(SKIES).toHaveLength(ZONES.length);
    for (let z = 1; z < ZONES.length; z++) {
      const middle = Math.floor(BANDS / 2);
      expect(far(bandColor(z, middle), bandColor(z - 1, middle)), ZONES[z]!.key).toBeGreaterThan(40);
    }
  });

  it('starts the change on the step that enters the zone and finishes it', () => {
    expect(skyShift(0, false)).toBe(0);
    expect(skyShift(SKY_SHIFT / 2, false)).toBeCloseTo(0.5);
    expect(skyShift(SKY_SHIFT, false)).toBe(1);
  });

  it('switches at once with reduced motion', () => {
    expect(skyShift(0, true)).toBe(1);
    expect(popIn(0, true)).toBe(1);
  });
});

describe('moods', () => {
  it('smiles after a stomp or a spring, gasps in a fast fall, and shows the hit', () => {
    expect(moodOf({ over: false, vy: -500, sinceJoy: 9 })).toBe('calm');
    expect(moodOf({ over: false, vy: 900, sinceJoy: 0.1 })).toBe('happy');
    expect(moodOf({ over: false, vy: 900, sinceJoy: 9 })).toBe('scared');
    expect(moodOf({ over: true, vy: 900, sinceJoy: 0.1 })).toBe('hurt');
  });

  it('pops new gear in past its size and settles', () => {
    expect(popIn(0, false)).toBeCloseTo(0);
    expect(Math.max(...[0.1, 0.2, 0.3, 0.4].map((a) => popIn(a, false)))).toBeGreaterThan(1.05);
    expect(popIn(0.45, false)).toBe(1);
  });
});
