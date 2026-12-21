import { BODY, COLORS, QUIFF, SCARF, SHADE, TAIL } from '../render/hoppala';
import { INK } from '../render/look';

const ICONS = {
  pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="4"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 5.5H3.5C3.5 9 5 10.5 7.5 10.5M17 5.5h3.5C20.5 9 19 10.5 16.5 10.5M12 14v4M8 19.5h8"/>',
  map: '<circle cx="6" cy="18.5" r="2.5" fill="currentColor"/><circle cx="17.5" cy="5.5" r="2.5" fill="currentColor"/><path d="M9 18.5h6a3 3 0 0 0 0-6.5H9a3 3 0 0 1 0-6.5h5"/>',
  gear: '<circle cx="12" cy="12" r="6" stroke-width="3.5"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M5.5 18.5l2.1-2.1M16.4 7.6l2.1-2.1" stroke-width="3"/>',
  share: '<path d="M12 15V4M7.5 8L12 3.5 16.5 8M5 12.5V20h14v-7.5"/>',
  drag: '<path d="M7.5 7.5L3 12l4.5 4.5M16.5 7.5L21 12l-4.5 4.5M3.5 12h17"/>',
} as const;

export type IconName = keyof typeof ICONS;

/** One stroke weight, one size, drawn in the text color: no emoji, the same on every phone. */
export const icon = (name: IconName): string =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

/** A closed padlock centered on (x, y), for the journey map. */
export const lock = (x: number, y: number): string =>
  `<g transform="translate(${x} ${y})" fill="none" stroke="#fff" stroke-width="2"><path d="M-3-1v-2.4a3 3 0 0 1 6 0V-1"/><rect x="-5" y="-1" width="10" height="7.5" rx="2" fill="#fff" stroke="none"/></g>`;

const EYES = {
  calm: `<g fill="${INK}"><ellipse cx="-4.7" cy="-22.4" rx="2.7" ry="3.4"/><ellipse cx="6.5" cy="-22.4" rx="2.7" ry="3.4"/></g><g fill="#fff"><circle cx="-3.8" cy="-23.8" r="1.1"/><circle cx="7.4" cy="-23.8" r="1.1"/></g>`,
  happy: `<path d="M-7.7-21.8q3-5 6 0M3.5-21.8q3-5 6 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>`,
};

export type MascotMood = 'calm' | 'happy' | 'sad';

/** Hoppala for the cards and the app icon, from the same shapes as the game (render/hoppala.ts). Feet at (0, 0). */
export function figure(mood: MascotMood): string {
  const mouth = mood === 'sad'
    ? `<path d="M-2-16.2q2.9-2.6 5.8 0" fill="none" stroke="${COLORS.mouth}" stroke-width="2" stroke-linecap="round"/>`
    : `<path d="M-2.4-18.7h6.6a3.3 3.5 0 0 1-6.6 0z" fill="${COLORS.mouth}"/>`;
  const tails = mood === 'sad' ? [34, 60] : [12, 38];
  const shapes = `<path d="${TAIL}" fill="${COLORS.scarfDark}" transform="translate(-14 -10.5) scale(-1 1) rotate(${tails[1]}) scale(.78 .86)"/>
<path d="${TAIL}" fill="${COLORS.scarf}" transform="translate(-14 -10.5) scale(-1 1) rotate(${tails[0]})"/>
<ellipse cx="-6.5" cy="-1" rx="4.8" ry="3.1" fill="${COLORS.foot}"/><ellipse cx="6.5" cy="-1" rx="4.8" ry="3.1" fill="${COLORS.foot}"/>
<path d="${QUIFF}" fill="${COLORS.quiff}"/><path d="${BODY}" fill="${COLORS.body}"/>`;
  return `<g stroke="#fff" stroke-width="8.8" stroke-linejoin="round">${shapes}<path d="${SCARF}"/></g>
<g stroke="${INK}" stroke-width="4.4" stroke-linejoin="round" paint-order="stroke">${shapes}</g>
<path d="${SHADE}" fill="${COLORS.shade}"/>
<g stroke="${INK}" stroke-width="4.4" stroke-linejoin="round" paint-order="stroke" fill="${COLORS.scarf}"><path d="${SCARF}"/><circle cx="-14.5" cy="-10.5" r="3.6"/></g>
<g class="mascot-eyes">${mood === 'happy' ? EYES.happy : EYES.calm}</g>${mouth}`;
}

export function mascot(mood: MascotMood): string {
  return `<svg class="mascot ${mood}" viewBox="-46 -56 92 80" aria-hidden="true">
<g stroke="${INK}" stroke-width="2.2"><rect x="-32" y="6" width="64" height="14" rx="7" fill="#62d67c"/></g><rect x="-30.5" y="7" width="61" height="4.6" rx="2.3" fill="#c9fbb0"/>
<ellipse class="mascot-shadow" cx="0" cy="9.6" rx="14" ry="2"/>
<g class="mascot-hop">${figure(mood)}</g></svg>`;
}

/** The name as a sticker. SVG text, because older WebViews paint a CSS text stroke over the fill. */
export function wordmark(name: string): string {
  const n = [...name].length;
  const list = (even: number, odd: number, first = even): string => Array.from({ length: n }, (_, i) => (i === 0 ? first : i % 2 ? odd : even)).join(' ');
  const text = (extra: string): string =>
    `<text x="131.5" text-anchor="middle" letter-spacing="3" dy="${list(-6, 6, -3)}" rotate="${list(-3, 3)}" ${extra}>${name}</text>`;
  return `<h1 class="wordmark" aria-label="${name}"><svg viewBox="-4 0 268 80" aria-hidden="true">
<g stroke="${INK}" stroke-width="11" stroke-linejoin="round" fill="${INK}">${text('y="59"')}</g>
<g stroke="${INK}" stroke-width="11" stroke-linejoin="round" fill="${COLORS.body}" paint-order="stroke">${text('y="54"')}</g></svg></h1>`;
}
