/**
 * Hoppala's own shapes, shared by the game canvas, the menu cards and the app icon.
 * Local units: the feet touch (0, 0), y points down, the body is the 16-unit collision circle.
 */
export const BODY = 'M0 0C-9.2 0-16-6.8-16-15.8C-16-25-9.4-32-0-32C9.4-32 16-25 16-15.8C16-6.8 9.2 0 0 0Z';
export const SHADE = 'M16-15.8C16-6.8 9.2 0 0 0C-4.6 0-8.6-1.6-11.4-4.4C-3 -1.6 9.4-5 11.4-16C12.4-21.8 10.4-26.6 7.2-29.8C12.6-27.2 16-22 16-15.8Z';
/** The forelock: two points, combed toward where Hoppala is looking. */
export const QUIFF = 'M-8.5-27.5C-12.5-38.5-4.5-48.5 11-46.5C6.8-44.6 5.6-42.2 6.4-40C9.8-41.4 14.2-40.2 16.4-36.4C11.8-36.6 9.6-33.4 9.4-27.5Z';
/** Wound around the body and wider than it, so the scarf is part of the silhouette. */
export const SCARF = 'M-17.2-14.6Q0-6.6 17.2-14.6Q18.8-11 17.4-7Q0 1.6-17.4-7Q-18.8-11-17.2-14.6Z';
/** One tail pointing along +x from its knot; the pose turns it against the motion. */
export const TAIL = 'M-2-3.6C7-6 15-6 27.5-8.4L23.4-1.2L28.6 5.4C16 4.6 7 4.6-2 3.6Z';
/** Right wing from its root; mirrored for the left one. */
export const WING = 'M0-5C6-14 17-18.5 28-16C27.4-11.4 25-8.4 21.4-7C22-3.6 19.8-.8 15.4 0C14.8 3.4 11 5.2 6.4 4.6C3.6 4.4 1.4 3.6 0 2Z';

export const COLORS = {
  body: '#ffd23e',
  shade: '#ffb52e',
  quiff: '#ff8a3d',
  scarf: '#ff4f45',
  scarfDark: '#cf2f38',
  foot: '#ff8a3d',
  mouth: '#7c2030',
} as const;
