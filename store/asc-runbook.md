# Hoppala release checklist

## Local candidate — 2026-12-18

- Branch `codex/release-readiness`, app commit `7026cbb`. No push, PR, merge or deployment.
- 1.11.0, iOS build 7 and Android versionCode 2. App Store public version 1.10.0.
  Public Google Play release unconfirmed. Check both consoles for build numbers before signing.
- Claude's `feat/store-review` at `f224fe0` remains separate. Keep its worktree.
- Latest web checks passed in a temporary copy (130 tests, TypeScript, production PWA, 19.4 KB gzip core, TR/EN guide at 320×568 in WebKit). Rebuild native apps before device QA.
- Previous candidate `ad85889` passed in a temporary copy with Firebase and ad serving off.
  127 tests, TypeScript, production PWA, 19.3 KB gzip core, unsigned iOS Release
  and Android release bundle. Mobile browser checks used Chromium and WebKit.
- iOS 27.3 launch failure fixed with the scene lifecycle. Verified the new unsigned
  Release build and a separate signed iPhone 11 QA install (`.qa`, sample ads,
  Firebase and Game Center disabled). The iOS simulator showed Test mode and
  Reward granted. Physical-device reward and resume are still unconfirmed.
  Do not submit this QA build. Rebuild from the tracked target with release signing.
- 2026-12-19 iOS 27 simulator, Debug, sample ads, Firebase off: early drag still lands
  the first Free jump; Haptics off sends no native haptic calls until switched back on;
  TR/EN menus, guide tip and privacy anchors are correct; Daily shows no revive; reward
  then resume works. Fixed: a revive ad open longer than 60 s lost its reward, and in-app
  privacy anchors sat under the status bar. Still needs a device check.
- 2026-12-19 gameplay prototype `5080a9d`: optional narrow side springs in Free runs
  from 70 m. Design, bot measurement and raw data are in
  docs/specs/2026-12-19-hoppala-side-springs-design.md. Daily courses are unchanged.
  Opening and first landing are unchanged. 133 tests, 19.7 KB gzip core. Seen working
  on an iOS 27 simulator (Debug, ads and Firebase off). Not yet tried by real players.
  Free-mode bests become easier for skilled players. Decide before release whether it
  ships in this candidate or the next one.
- 2026-12-19 fresh-eyes play review (web dist on localhost, then source). Fixed:
  `571b7a5` a revived Free run died to the first enemy as the boost ended (bots steering
  1.5 s late: 54 of 1052 revives within 2 s, now 0); `d0f6535` the landing squash floated
  5 css px above the platform, now drawn on it; `4a84dd1` on iPad the pause glyph sat on the
  dark letterbox bar, and platforms behind the cards read as bars inside the buttons.
  Daily and no-revive bot stats are byte-identical. Raw data:
  docs/specs/data/2026-12-19-revive-grace-and-contact.json. 138 tests, 19.9 KB gzip core.
  Played on a separate iOS 27 simulator (Debug, ads and Firebase off) through Web Inspector
  pointer events, not real touches: run, fall, game over, retry. Kept as is: eased opening
  (idle play reaches 70 m), screen-edge wrap with no hint, side springs, rare combos.
  Not verified: revive on native (needs ads), real players, a real device.
- 2026-12-19 TestFlight upload: 1.11.0 (7) from `7507097` (clean tree), bundle
  `com.omeryasironal.hoppala`, ASC app 6786738365. Build 7 was unused (previous upload 1.11.0 (6)).
  Checks: 138 tests, TypeScript, 19.9 KB gzip core, iOS payload identical to `dist`. Signed
  Release archive, App Store export with the existing Apple Distribution certificate (Xcode created
  the managed store profile, no new certificate), `altool` validate and upload with the local ASC
  API key. Apple processing VALID; internal IN_BETA_TESTING, external READY_FOR_BETA_SUBMISSION,
  not submitted. Auto-notify is on, so existing internal testers can see it. No invites.
  Differs from production 1.10.0: ads off (`VITE_AD_MODE` unset, AdMob calls compiled out) and
  Firebase not configured (no rankings or cloud saves). pnpm 10 is not installed locally and the
  pnpm 11 on PATH wants to purge node_modules, so scripts ran from `node_modules/.bin`.
  Before release: decide on Firebase and ads, then build 8 if either changes; device QA
  (touch, audio, revive and resume, first-run guide, Game Center); the "Before release" list below.
- 2026-12-21 end-to-end QA on local branch `qa/2026-12-21-uctan-uca` (from `69b7000`, not pushed).
  Fixed: drags hijacking modal controls and a second finger; blank or cropped play area on
  resize while paused and on iOS rotation; damaged or full localStorage; cloud best, queued
  scores and nickname being lost; audio staying silent after an iOS interruption and the pad
  playing under an Android ad; stale Daily button after midnight; Capacitor placeholder icon
  and splash on Android; service worker serving the previous version inside the Android app;
  wrapped landscape score; Turkish capitals in the English privacy text.
  155 tests, TypeScript, production build, 20.5 KB gzip core. Chromium and WebKit flows, iOS 27
  simulator and an Android 16 emulator (Debug, sample ads, Firebase off). Revive on native:
  reward then resume on both, an ad open for 64 s on iOS, dismissal without reward and
  no ad offline on Android.
  Build 7 has none of these fixes: a new build is needed to ship them.
  Open: with the real Android AdMob app ID, UMP answers "no form(s) configured", so Android
  ads stay off until a message is published in the AdMob console. Firestore rules were read,
  not run (no emulator): they accept any board ID and extra fields.
  Not verified: real devices, live Firebase, Game Center, a real phone call.
- 2026-12-22 transformations on local branch `feat/2026-12-22-donusum` (from `3cb0c6e`, not pushed).
  Spec and bot measurement: docs/specs/2026-12-22-hoppala-transformations-design.md. Contains
  `feat/store-review` (`f224fe0`), cherry-picked; that branch and its worktree are untouched.
  New for players: wings at 250 m, rocket at 700 m, low gravity from 1100 m; launches pass
  enemies; one new hazard per zone; record lines; the enemy that ended the run is ringed; next
  goal on the game-over card; automatic pause in the background; readable pause and sound icons.
  Without Firebase there is no nickname and no in-app list: the iOS trophy opens Game Center.
  216 tests, TypeScript, production build. Chromium and WebKit flows, also on a build with dummy
  Firebase values and the network blocked. iOS 27 simulator (Debug, sample ads): transformations,
  sign-in hint, background pause, reward then resume.
  Before a build: run a normal `pnpm install` with pnpm 10, then `cap sync` for both platforms
  (the review plugin was only copied into node_modules here). Daily courses change with this
  version, so release near a day change. Store texts are ready in metadata.md and
  play/listing.md; pictures came with the sticker look below.
  Not verified: real players and devices, the review sheet, Game Center signed in, Android.
- 2026-12-22 sticker look on local branch `feat/2026-12-22-cikartma` (from `fc134d3`, not pushed; contains everything above).
  Design, measurements and open points: docs/specs/2026-12-22-hoppala-sticker-look-design.md.
  New art, UI family, icons, launch screens and store pictures; softer bounce (switch back with
  `BOUNCE` in src/audio/sfx.ts); engine sound as long as the flight. Gameplay unchanged: 1000-seed bot
  results are identical. 225 tests, TypeScript, production build, 30 KB gzip core.
  Seen on Chromium, WebKit (390x844, 320x568, iPad, sideways), iOS 27 simulator and Android 16
  emulator (Debug, sample ads, Firebase off, review plugin left out of the Android test copy).
  Look at on a device: the iOS launch picture (the simulator shows launch screens black, old one
  included; the storyboard itself draws correctly) and frame rate on a mid-range Android phone.
- 2026-12-23 TestFlight, on owner request: 1.11.0 (9) from `43368c5` on this branch (sticker look, everything above).
  225 tests, TypeScript, 30.0 KB gzip core, iOS payload identical to `dist`. Ads and Firebase off, like build 7.
  1.11.0 (8) is a separate trial from `fayda/mola` (local repo hoppala-fayda, `26c3496`, built with VITE_MOLA=1):
  a rest cloud with one question; its save is kept apart. Both are marked internal testing only, so neither
  can be sent to review: the store needs build 10 or higher. Not tried on a real phone yet.
- JS Eval error at iOS launch: benign. Since the scene lifecycle (`ad85889`), Capacitor
  fires `resume` on cold launch before the page loads. Nothing listens to it. No fix.
- Next step after approval: push for a draft PR and CI. Obtain separate authorization
  for merge, deployment, console changes and submission.

## Before release

1. Confirm the publishing accounts, signing keys and current store versions.
   Build from a clean checkout with pnpm 10, the frozen lockfile and JDK 21.
   Configure the intended Firebase environment using .env.example. Without it
   rankings and cloud saves are unavailable. Never commit credentials.
2. Run `pnpm test` and `pnpm cap:sync` to build and copy web assets to both platforms.
   For separate ad configurations use `pnpm build` and `pnpm exec cap sync ios`
   or `pnpm exec cap sync android` per build. Check the actual signed artifacts.
3. On devices test offline launch after installation, touch, audio, pause, retry,
   privacy links, Game Center and online scores with authorized test accounts.
   Turn Haptics off mid-session and confirm no vibration on the next bounce or game over.
   On a fresh install confirm the first-run guide (goal + drag) in TR and EN, and that an
   early drag in Free mode still lands the first jump. Never test with live inventory.
4. Publish the approved privacy text before submitting. Confirm contact access,
   retention and manual deletion handling for Firebase Auth, cloud saves and scores.
   An alias alone cannot prove ownership. Local reset does not delete cloud data.
5. Use metadata.md and play/listing.md. Replace the stale live no-ads copy.
   Verify current app screenshots, Game Center IDs, age ratings, audience,
   Apple privacy labels, Google Data Safety and ads declaration against all active builds.
   Confirm the selected release track, distribution regions and manual release controls.

## Rewarded ads

- Default off. This candidate can ship with ad serving disabled. No network filter
  guarantees acceptable content. Keep ads off if zero exposure is required.
- Only with explicit approval, verify both account and app blocking controls, G rating,
  UMP messages and app-ads.txt. Block gambling (including simulations), alcohol,
  tobacco, interest-based finance, speculative offers, dating, sexual content,
  inappropriate violence and misleading ads. Apply these limits to game creatives too.
  Exclude unreviewed networks. Review advertisers, URLs and the Ad Review Center.
- For QA only, `VITE_AD_MODE=test` selects sample ads. Verify failure, refusal,
  withdrawal, reward, dismissal and reporting. For an approved production build only,
  `reviewed-ios` or `reviewed-android` enables that platform. Rebuild after changes.
  Recheck ad inventory regularly. If controls fail, suspend serving with authorization.

## How the agent operates ASC (browser automation)

ASC requires the user's Apple ID session. Per the machine rules (~/.claude/CLAUDE.md):
automation runs ONLY on the Brave binary with the isolated automation profile
(`~/.claude/brave-automation-profile`) — NEVER the user's real profile.

Bootstrap: launch HEADFUL Brave with the automation profile +
`--remote-debugging-port=9223` on `https://appstoreconnect.apple.com` → ask the USER to
log in (Apple ID + 2FA) in that window ONCE → then drive the forms over CDP. Verify each
field after typing (read back values). The user stays nearby for any re-auth prompt and
presses the FINAL "Submit to App Review" themselves.
