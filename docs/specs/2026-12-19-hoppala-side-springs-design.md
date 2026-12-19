# Hoppala: side springs (free runs), 2026-12-19

## Question

Does the player get an interesting choice on each jump between a safe landing and a
skill-demanding platform with an advantage?

Before this change, mostly no. Only 10-13% of jumps offered any reward (spring, stomp or
jetpack). When one was on offer, taking it was the dominant strategy: the bot that took every
reward climbed higher and also died less than the bot that played safe. So the reward came
with no tradeoff.

## Change

In free runs from 70 m, 18% of chain gaps get a narrow spring (46 px against the chain's
56-68 px).

- **Placement:** on the far side of the screen from the path between the two chain platforms.
  On a still chain it is more than 70 px from that path; a test checks this. It sits 30% of
  the gap below the upper platform, so one jump from the lower platform reaches it.
- **Reward:** about three rows of height from a single landing.
- **Price:** a long, precise drag. If the player misses, they fall back to the chain. If they
  then fail to catch a platform, especially after a big launch, the run ends.
- **The chain is unchanged:** it is still the guaranteed, reachable route.
- **Reuses existing behavior:** the `spring` platform kind. No new UI, menu, currency or input.
- **No RNG draws:** a hash of seeded positions decides placement. Free-run chain, enemies and
  pickups are therefore unchanged. Daily runs get no side springs, so daily courses and scores
  stay identical and comparable across app versions.
- **Opening untouched:** the eased opening (0-70 m) and the first landing do not change.

## Measurement

The tool is `scripts/choice-bot.ts`. It runs the real sim with 2000 seeds, a 240 s cap and a
400x870 view. Policies:

- **safe:** takes the highest easy safe landing.
- **greedy:** takes rewards when reachable, with aim error 4 px + 10% of the drag distance.
- **skilled:** greedy with half that error.
- **noisy:** greedy with double that error.

Raw data is in `docs/specs/data/`.

| Free mode | Before | After |
|---|---|---|
| Jumps with a real choice, 0-300 m | 10.4% | 29.2% |
| Jumps with a real choice, first 60 s | 11.3% | 19.2% |
| Jumps with a real choice, above 1000 m | 6.5% | 9.6% |
| Safe bot, death within 60 s | 17.3% | 16.3% (-1.0 ± 2.3 pt, 95% CI) |
| Safe bot, median final meters | 1791 | 2079 |
| Skilled bot, median final meters | 3267 | 4547 (+39%) |
| Skilled bot, death within 60 s | 10.2% | 12.8% (+2.6 ± 2.0 pt) |
| Noisy bot, death within 60 s | 32.3% | 46.8% (+14.5 ± 3.0 pt) |
| Noisy bot, median final meters | 1073 | 1206 (below the safe bot) |
| First-landing failures (all bots) | 0 | 0 |

Daily mode numbers are identical before and after.

Reading the table:

- The reward now depends on skill. A precise player gains a lot for little extra risk.
- A sloppy player who chases every spring dies much more often and ends below the safe
  player.
- Players who ignore side springs are not hurt.

## Rejected: stomp ladder

The research favourite was a column of stationary enemies beside the chain, each one stomp
bounce above the last (`docs/specs/data/2026-12-19-choice-bot-stomp-ladder-rejected-300.json`,
300 seeds).

- It doubled the share of jumps with a real choice.
- It raised the safe bot's 60 s death rate from 14.7% to 27% and lowered every policy's
  median score.

Every added enemy is a body-contact hazard for everyone, including players who never go for
it. It was dropped.

## Caveats

- The bots are proxies, not players. They climb faster than people do (about 1100 m per
  minute), so "first 60 s" in bot time covers more height than a person climbs in their first
  minute. The altitude bands are closer to what a person experiences.
- Free-mode scores rise for skilled players. Global-board bests set before this change will
  be easier to beat. Daily boards are unaffected.
- The side spring looks like a normal spring and is only narrower. Whether players read it as
  an invitation needs a device test with real people.

## Sources

The research summary informed the design.

- Sid Meier on interesting decisions: https://gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions
- Risk and player behaviour: https://www.gamedeveloper.com/design/a-better-carrot-a-better-stick-on-risks-and-player-behaviorism
- Optional risky routes: https://gamedeveloper.com/design/design-debate-risky-rewards-or-rewarding-risk-
- Icy Tower combo floors: https://en.wikipedia.org/wiki/Icy_Tower
- Downwell risk-reward: https://www.gamedeveloper.com/design/downwell-design-analysis
