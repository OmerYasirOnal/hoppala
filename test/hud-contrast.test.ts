import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ZONES } from '../src/game/zones';

const lum = (c: number[]): number => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};

it('keeps the pause and sound icons readable on every sky (at least 3:1)', () => {
  const css = readFileSync('src/styles.css', 'utf8');
  const [r, g, b, a] = css.match(/--disc: rgba\(([^)]+)\)/)![1]!.split(',').map(Number) as [number, number, number, number];
  for (const z of ZONES) {
    for (const sky of [z.top, z.bottom]) {
      const disc = [r, g, b].map((v, i) => v * a + sky[i]! * (1 - a));
      expect(1.05 / (lum(disc) + 0.05), z.key).toBeGreaterThanOrEqual(3);
    }
  }
});
