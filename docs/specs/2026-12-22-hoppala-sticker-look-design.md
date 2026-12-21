# Hoppala: the sticker look

Status: built on `feat/2026-12-22-cikartma`, not released. Rendering, UI, sound and store art only.
Simulation, collision, tuning and daily courses are untouched.

## Rules

- **One ink, white rim.** Things you play with have an ink contour; Hoppala and the enemies also have a white
  rim. Scenery never has a contour, so it cannot be mistaken for a platform.
- **Shape before color.** Slab, arrow ends, cracked plank, dashed frame, coil: the five platforms differ in
  gray scale. An enemy has spikes at the sides and below, and a flat lid in the green of a platform on top.
  Red and spikes mean danger, so the spring pad is yellow.
- **Contrast is tested** (`test/look.test.ts`, `test/hud-contrast.test.ts`): platforms and enemy lid against body at
  least 3:1, HUD at least 4.5:1, for every band of every sky.
- **The sky and the zone name change on the same step**, stomp points included. The old world sinks below a
  curved horizon in 0.8 s; at once with reduced motion.
- **Record lines** are white dots over ink with a dark tag at the left edge: thinner than any platform.
- **Hoppala** is a scarf and a forelock on a round body. The tail trails the motion and the face follows what
  happens (`moodOf`). Wings, two side rockets, gauge and bubble share the contour. In low gravity the rim glows.
- **Reduced motion** also stops the screen shake, the pops and the mascot.

## Where things are

| File | What |
|---|---|
| `src/render/look.ts` | colors, shapes per platform, pure decisions |
| `src/render/hoppala.ts` | the figure's paths, shared by game, cards and icons |
| `src/render/actors.ts`, `scenery.ts` | drawing |
| `src/ui/icons.ts`, `src/styles.css` | line icons, mascot, wordmark, cards |
| `scripts/build-icons.mjs` | every icon and launch image, from the same paths |

## Frame cost

Median ms per frame in the middle of each zone. Headless Chromium, software canvas, CPU slowed 4x: only for
comparing builds with each other, not a phone figure.

| | Meadow | Sky | Clouds | Dawn | Aurora | Stratosphere | Space | Cosmos |
|---|---|---|---|---|---|---|---|---|
| before (`fc134d3`) | 10.3 | 10.4 | 10.3 | 10.5 | 10.4 | 10.4 | 10.4 | 10.4 |
| trial | 3.4 | 4.0 | 3.4 | 3.4 | 14.9 | 3.7 | 3.8 | 13.5 |
| now | 2.9 | 3.1 | 3.6 | 3.7 | 3.1 | 3.4 | 3.6 | 3.1 |

Each sky is painted once off screen and copied on whole pixels; off the pixel grid the copy alone costs 9 ms.
iPhone simulator: 60 fps from Meadow to Space. Android emulator without a GPU: 50 ms per frame before, 52 to 67 now.

## Open

Not measured: frame rate, heat and battery on real phones. Not tested with people: that the lid reads as
"land here". Android uses its own system font, so the wordmark is less round there.
