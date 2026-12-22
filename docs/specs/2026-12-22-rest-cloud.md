# Rest cloud: one calm question inside the normal game

The owner rejected the three `?deneme` trials: a question on every bounce (about one second each) made the game hard to
play. This trial keeps the normal game exactly as it is and puts the question where nothing moves.

**Success:** a person who has never seen it plays a normal run, lands on a cloud, reads one question with no hurry, taps one
of two big buttons and is jumping again. Nobody has to read anything while jumping.

## Entry

`/?mola` boots the normal game with rest clouds in free runs. Without the parameter, and in daily runs, nothing changes:
same world, same random draws, same pixels. In `?mola` do not register the service worker, do not submit scores online or
to the platform, and keep best scores under a separate storage key.

## The course

1. World flag `rests`, off by default. With it off, `createWorld`, `step` and every existing test behave identically.
2. **Paced by time, not height.** The first cloud is the first platform to appear after 2 s of play, the next one the first
   to appear 15 s after an answer. Platforms appear one screen above, so a few more seconds pass until the landing. The first
   version used metres (80, then 200): a quick player was stopped after 3 s and then every 9 s. Measured with simulated
   players, quick and slow: first landing after 7 to 11 s, then every 21 to 24 s.
3. **The cloud** replaces that chain platform at the same y: static, 400 wide (the whole view, so it cannot be missed),
   150 px above the platform below and 200 px below a wide, still platform, so no plain jump passes it,
   drawn as the big white cloud with the thick outline of the sticker look, clearly different from every platform.
4. **Calm around it:** no enemy, pickup or side spring between the platform below it and 300 px above it.
5. **Landing on it** (falling, no boost) starts the rest: `vy = 0`, event `rest`. It does not count toward the rocket charge.
6. **While resting** time, enemies, platforms and the combo clock stand still. Only the camera eases so that the cloud sits
   at 56% of the view (it may move down here, and only here).
7. **Missed:** if the player lands above an unused cloud (spring, jetpack), that cloud is spent and the next
   platform to appear is a cloud again.
8. After the answer the cloud stays as a plain safe floor: landing on it again is a normal bounce.

## The question

- **Top panel**, between the HUD and the ball: a small caption and one big prompt. No timer, no bar, no countdown, no score loss.
- **Two buttons** side by side at the bottom in thumb reach, each at least 88 px high, text at least 22 px, whole word visible
  at 320 px wide. They ignore taps for the first 350 ms, and a finger that was already dragging cannot press one by lifting.
- **Right:** the button turns green with a tick, the pair is shown ("bridge = köprü") for 700 ms, then the launch: boost 0.6 s,
  shield, the rocket sound and burst. The player needs no finger on the screen for the first 1.5 s.
- **Wrong:** no red, no loss. The right answer lights up, the pair is shown, and one wide button "Devam" waits as long as the
  player likes. Then a normal bounce from the cloud.
- Pause, going to the background and the main menu work during a rest: after resuming, the same question is still there.
- Reduced motion, screen reader labels and keyboard (left/right arrow, Enter) work as in the rest of the UI.

## What is asked

Menu, only in `?mola`: one row "Molada ne sorulsun?" with three choices, remembered.

| Set | Caption | Prompt | Buttons |
|---|---|---|---|
| İngilizce (default) | İngilizcesi hangisi? | 🌉 köprü | bridge / anchor |
| Bayraklar | Hangi ülkenin bayrağı? | big flag | Japonya / Kanada |
| Japon harfleri | Nasıl okunur? | か | ka / ki |

- Flags and kana: take the data from `git show fayda/deneme:src/deneme/content/flags.ts` and `.../kana.ts`.
- English: 48 concrete everyday nouns, each with one clear emoji, ordered from easy (A1) to harder (B1), such as hedgehog,
  lighthouse, windmill, magnet. One undisputed Turkish translation each. No brands, alcohol, gambling, religion or politics.
- The wrong option comes from the same set, near the same difficulty, never another valid answer. Left and right are random.

## Which question comes

Pure module, seeded, with its own random source (never the world's):

- An item answered wrong comes back after two other questions. Right: after 4, 8, 16 and so on, doubling without a
  cap (with a cap at 16 the reviews crowded out new items: 17 of 48 words in 90 questions).
- Right at first sight means probably known: it skips the shortest gap and the next new item is five steps harder. The items
  passed over come at the end.
- Due items first, otherwise the next new one in order. Never the same item twice in a row.
- Kept in storage per set, survives a corrupt or missing save.

## After the run

The normal game-over card gets one extra line, "Molada 3 / 4 bildin", and the pairs of this run as small chips, right ones
first. Without a question in the run, nothing extra is shown. Nothing else on the card changes, and "play again" stays visible at 320x568.

## Checks

- Tests for every numbered rule and for the question order. A test that a free run without `rests` matches the old
  positions exactly for 20 seeds.
- After a right answer: with no steering for 1.5 s the run is never over, in 200 seeds, at stages 0 to 3.
- `tsc`, all tests, build, core bundle under 60 KB gzip (load the content lazily).
