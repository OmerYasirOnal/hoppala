import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ZONES } from '../src/game/zones';
import { BANDS, bandColor } from '../src/render/look';
import { contrast } from './contrast';

it('keeps the HUD text and icons readable on every sky (at least 4.5:1)', () => {
  const css = readFileSync('src/styles.css', 'utf8');
  const [r, g, b, a] = css.match(/--disc: rgba\(([^)]+)\)/)![1]!.split(',').map(Number) as [number, number, number, number];
  ZONES.forEach((z, i) => {
    for (let band = 0; band < BANDS; band++) {
      const sky = bandColor(i, band);
      const disc = [r, g, b].map((v, k) => v * a + sky[k]! * (1 - a));
      expect(contrast([255, 255, 255], disc), z.key).toBeGreaterThanOrEqual(4.5);
    }
  });
});
