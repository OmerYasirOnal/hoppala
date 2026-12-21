# Hoppala: transformations, fair springs, a reason to retry (2026-12-22)

Owner-approved direction (2026-12-22): decisions B1a, B2a, B3a, B4a, B5b, B6a and section C of
the 2026-12-21 development plan. Bots measured it; no real player has tried it yet.

## Problem

Every new idea in a run used to arrive by 500 m, which a mid-skill bot reaches in about 12 s.
Later zones only changed the sky. Many deaths came right after a spring launch, too fast to see.

## Height measure

All thresholds the player sees (zones, transformations, low gravity) use the on-screen score:
`floor(maxAltitude / 10) + stompBonus`. A transformation therefore always lands on the same step
as its zone banner and shares it. Course generation keeps using raw altitude, so the course
depends only on the seed.

## Rules

| From | Rule | Numbers |
|---|---|---|
| 250 m (Clouds) | **Wings**: slower fall | gravity x 0.6 while falling |
| 700 m (Aurora) | **Rocket**: every 7th new, higher platform launches the player | 0.4 s boost |
| 1100 m (Stratosphere) | **Low gravity**: a rule of the place, not a power | gravity x 0.72; Wings stop, Rocket stays |

- Reaching each one gives a 0.5 s lift.
- A platform counts toward the Rocket once, and only if it is higher than the last counted one.
  Stomps do not count. The charge is shown beside the character.
- Forms reset with each run and survive a revive. Free and Daily follow the same rules.
- Nothing here draws from the run RNG: the same seed gives the same course.
- Reachability holds: every rule makes jumps higher or longer, never shorter.

## Fair launches

A launch (spring, side spring, jetpack, rocket, lift) shields the player until the top of the
flight. An enemy passed on the way up does nothing: no death, no kill, no points. A running
boost still plows through enemies and scores, as before. On the way down the old rules apply.
A soft bubble shows the shield (it replaces the revive blink, which faded the ball too often). The revive grace is unchanged.

## Hazard order

One new hazard per zone: moving 100 m, enemies 250 m, crumbling 450 m, phantom 700 m.
Ramps keep their length and caps and start later (moving starts earlier).

## Daily

Courses change once, with the release that carries this. Two app versions played on the same day
would not be on the same course, so release near a day change. There is no switch in the code.

## Feedback

- Zone banner gets a second line at 250, 700 and 1100 m; own sound; success haptic.
- Record lines: faint dashed lines at the best and at today's best, at the height where the
  current score would equal them (stomp points included). Hidden once passed.
- Game over: an enemy death holds the frame for 0.4 s with the enemy ringed; a fall does not
  wait. One line says what was close: the record if within 20 percent of it, else the next zone.

## Rankings without Firebase

In a build without Firebase configuration there is no nickname row and no in-app list. On iOS the
trophy opens Game Center; elsewhere there is no trophy. With Firebase configured nothing changes.

## Unfinished runs

Going to the background pauses the run, and pausing saves the score. Leaving to the menu settles the
run like a game over (record, leaderboards). A run killed from the app switcher keeps its record on
the device, but that score reaches Game Center only with a later game over.

## Not in scope

Currency, missions, skins, new enemies, analytics, new graphics style, a new bounce sound.

## Measurement

Same bot as the plan, 1000 seeds per skill, 120 s cap. Before is `3cb0c6e`, step 1 is fair launches
plus the hazard order, step 2 adds the transformations. Raw data (Turkish keys) is in
`docs/specs/data/2026-12-22-transformations-bot.jsonl`, in that order, Free then Daily.

| Free, median | Beginner | Middle | Good |
|---|---|---|---|
| Seconds: before, step 1, step 2 | 14.1, 14.7, 16.3 | 27.9, 33.4, 39.0 | 30.8, 42.4, 46.6 |
| Meters: before, step 1, step 2 | 446, 474, 563 | 937, 1064, 1430 | 886, 1056, 1410 |
| Enemy death within 0.7 s of a spring | 5.9%, 0, 0 | 9.9%, 0, 0.1% | 12.6%, 0, 0 |
| Runs that see Wings, Rocket, low gravity | 75, 34, 11% | 99, 85, 60% | 100, 83, 58% |

- Death within 2.5 s of a rocket launch is below the usual risk at that height (4.8% against 8.0%
  for the middle bot), so the launch does not drop players into trouble.
- Daily, median seconds: 13.8, 14.8, 15.4 / 31.4, 38.1, 41.1 / 32.1, 46.8, 47.5.
- The gain in time over step 1 is small. What changes is the feel of the climb, and a bot cannot
  say whether that is more fun. Old bests get easier to beat (middle bot, best tenth: 1716 to
  3571 m). Nothing new happens after 1100 m.
