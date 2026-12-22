import type { PlatformKind } from '../game/types';

/**
 * The sticker look, one rule: whatever has an ink contour can be touched, whatever has none is scenery.
 */
export type RGB = readonly [number, number, number];

export const INK = '#1d2148';
/** Visible contour width, world units. */
export const INK_W = 2.2;

export interface Sky {
  top: RGB;
  mid?: RGB; // keeps a warm sky from turning grey halfway
  bottom: RGB;
  far: RGB; // tint of the distant silhouettes
  near: RGB; // tint of the closer ones
}

/** One sky per zone, in ZONES order. Always darker at the top: up reads as farther. */
export const SKIES: readonly Sky[] = [
  { top: [70, 178, 226], bottom: [204, 240, 206], far: [138, 214, 140], near: [92, 186, 112] },
  { top: [54, 124, 240], bottom: [150, 212, 255], far: [186, 226, 255], near: [214, 238, 255] },
  { top: [118, 108, 226], bottom: [222, 200, 255], far: [224, 212, 255], near: [240, 230, 255] },
  { top: [116, 66, 178], mid: [232, 98, 142], bottom: [255, 168, 104], far: [196, 88, 136], near: [142, 62, 134] },
  { top: [14, 44, 96], bottom: [30, 148, 144], far: [24, 112, 128], near: [18, 82, 110] },
  { top: [22, 34, 108], bottom: [70, 122, 220], far: [82, 150, 236], near: [128, 196, 250] },
  { top: [18, 14, 58], bottom: [66, 54, 146], far: [112, 98, 206], near: [96, 84, 178] },
  { top: [48, 12, 82], bottom: [170, 52, 138], far: [214, 84, 156], near: [92, 84, 210] },
];

/** Flat color rings in a sky, top to bottom. */
export const BANDS = 5;

export const css = (c: RGB, a = 1): string => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
export const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export function bandColor(zone: number, band: number): RGB {
  const s = SKIES[zone]!;
  const k = band / (BANDS - 1);
  if (!s.mid) return mix(s.top, s.bottom, k);
  return k < 0.5 ? mix(s.top, s.mid, k * 2) : mix(s.mid, s.bottom, k * 2 - 1);
}

export type Shape = 'slab' | 'arrows' | 'cracked' | 'dashed' | 'cloud';

interface Paint {
  shape: Shape;
  body: string;
  cap: string;
  edge: string;
}
/** Green on top means "land here", on platforms and on enemies alike. */
const GREEN = { body: '#62d67c', cap: '#c9fbb0', edge: '#1f7a4c' };

/** Every kind has its own silhouette and its own color, so it still reads without color. */
export const PLATFORMS: Record<PlatformKind, Paint> = {
  static: { shape: 'slab', ...GREEN },
  spring: { shape: 'slab', ...GREEN }, // told apart by the coil
  moving: { shape: 'arrows', body: '#4aa3f5', cap: '#c4e9ff', edge: '#2563b8' },
  crumbling: { shape: 'cracked', body: '#d39a5c', cap: '#f4cd93', edge: '#8a5a30' },
  phantom: { shape: 'dashed', body: '#cdb8ff', cap: '#ffffff', edge: '#8c74cf' },
  rest: { shape: 'cloud', body: '#ffffff', cap: '#ffffff', edge: '#d6e5ff' },
};

/** The lid is far lighter than the body, so it stands out without color vision too. */
export const ENEMY = { body: '#a81e4c', lid: GREEN.body, lidCap: GREEN.cap };

/** How long the next zone's sky takes to come down. It starts on the step that changes the zone name. */
export const SKY_SHIFT = 0.8;

/** 0 = the old sky still fills the view, 1 = the new one does. Instant with reduced motion. */
export function skyShift(age: number, still: boolean): number {
  if (still || age >= SKY_SHIFT || age < 0) return 1;
  const k = age / SKY_SHIFT;
  return k * k * (3 - 2 * k);
}

/** Size of gear that just appeared: grows past its size once and settles. */
export function popIn(age: number, still: boolean, window = 0.45): number {
  if (still || age >= window || age < 0) return 1;
  const k = age / window - 1;
  return 1 + 2.7 * k * k * k + 1.7 * k * k;
}

export type Mood = 'calm' | 'happy' | 'scared' | 'hurt';

export function moodOf(o: { over: boolean; vy: number; sinceJoy: number }): Mood {
  if (o.over) return 'hurt';
  if (o.sinceJoy >= 0 && o.sinceJoy < 0.45) return 'happy';
  return o.vy > 620 ? 'scared' : 'calm';
}
