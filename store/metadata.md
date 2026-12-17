# Hoppala 1.11.0 — App Store Connect draft

## Turkish (tr)

**Name** Hoppala: Zıplama Oyunu
**Subtitle** Her gün yeni bir parkur
**Keywords** `platform,internetsiz,tek parmak,rekor,jetpack,sonsuz,arcade,tırmanış,çevrimdışı`

**Promotional text**

Çayırdan uzaya ne kadar yükselebilirsin? Tek parmağınla yön ver, jetpack yakala ve günlük parkurda rekorunu kır.

**Description**

Hoppala’da karakterin kendiliğinden zıplar. Parmağını sağa sola sürükle, bir sonraki platforma in ve sekiz bölgede gökyüzünün ötesine tırman.

• Serbest modda kendi rekorunu geç. Günlük modda herkes aynı tarih için aynı parkurda yarışır.
• Yaylarla yüksel, kırılan platformlara dikkat et ve düşmanların üstüne art arda zıplayarak bonus kazan.
• Yükseldikçe değişen müziği dinle veya ayarlardan kapat.
• İnternetsiz oyna. Çevrimiçi sıralamalar bağlantı gerektirir.

**What’s new**

Serbest modda ilk inişler kolaylaştı. Tur sonunda tek dokunuşla tekrar oynayabilir, ayarlardan gizlilik ve veri silme bilgilerine ulaşabilirsin. Yeni ortam müziği yükseldikçe değişiyor.

## English (en-US)

**Name** Hoppala: Endless Jump
**Subtitle** A new climb every day
**Keywords** `platformer,offline,arcade,one finger,bounce,jetpack,vertical,high score,daily,challenge`

**Promotional text**

How high can you climb with one finger? Catch a jetpack, chain your stomps and beat your best on today's course.

**Description**

Bounce from the meadow to the stars in Hoppala. Your character jumps automatically. Drag left or right to land on the next platform and climb through eight zones.

• Chase your best in Free mode. In the daily challenge, everyone gets the same course for each date.
• Ride springs, dodge crumbling platforms and stomp enemies in a row for bonus points.
• Listen to the music change as you climb, or turn it off in Settings.
• Play offline. Online rankings require a connection.

**What’s new**

Enjoy a gentler start in Free mode, quicker retries and new music that changes with altitude. Find privacy and deletion information in Settings.

## Shared metadata

- Marketing URL https://hoppala.vercel.app/
- Privacy policy https://hoppala.vercel.app/privacy.html
- Support URL https://hoppala.vercel.app/privacy.html#deletion (verify contact and deployment before use)
- Free. Review category, age questionnaire, Game Center and privacy against the selected build.
- If rewarded ads are enabled, append the matching disclosure to both store descriptions.
  - TR — Serbest modda uygun turların sonunda istersen bir reklam izleyerek bir kez devam edebilirsin.
  - EN — After eligible Free runs you can choose to watch one ad to continue once.

## Game Center leaderboard definitions (for ASC setup)

IDs below match what's already wired in the app
(`src/platform/native-install.ts` → `LEADERBOARDS`), so ASC's leaderboard IDs
must match exactly or score submission will silently fail.

### 1. Free / classic run

| Field | Value |
|---|---|
| Leaderboard ID | `hoppala.free.best` |
| Reference name (internal) | Hoppala — Free Best |
| Name (tr) | Serbest Rekor |
| Name (en) | Free Best |
| Score format | Integer |
| Score format suffix | "m" (score includes stomp bonuses) |
| Sort order | High to Low |
| Recurrence | None (all-time) |

### 2. Daily board

| Field | Value |
|---|---|
| Leaderboard ID | `hoppala.daily` |
| Reference name (internal) | Hoppala — Daily |
| Name (tr) | Günlük Tahta |
| Name (en) | Daily Board |
| Score format | Integer |
| Score format suffix | "m" (same unit as free — daily mode uses the same `meters()` scoring, just a fixed daily RNG seed) |
| Sort order | High to Low |
| Recurrence | Recurring, resets daily (00:00 local per `src/core/daily.ts` `dayNumber`/`dateKey`) |

Both leaderboards score the same unit (height plus stomp bonuses) — the game only ever tracks one score dimension, so there's no
"m" vs. unitless split between them.

---

## Historical 1.0 screenshot provenance (do not submit)

All screenshots are PNG, portrait, one consistent target size per capture
method (iOS Simulator captures at the simulator's native resolution; the web
build was driven at a fixed CSS viewport so all its captures share one pixel
size).

| # | File | Resolution | Source | What it shows |
|---|---|---|---|---|
| 1 | `01-menu-1320x2868.png` | 1320×2868 | iOS Simulator — iPhone 17 Pro Max (booted via `xcrun simctl`), native build installed from `xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator`, captured with `xcrun simctl io booted screenshot` | Menu screen: title, "Drag to steer" hint, Free / Daily #<day> buttons, scrolling platform background. Includes the simulator status bar (time/Dynamic Island/battery) since simctl can't hide it without extra tooling. |
| 2 | `02-midrun-phantoms-1290x2796.png` | 1290×2796 | Web build (`pnpm dev`, Vite on :5173) driven headlessly via Chrome DevTools Protocol on Brave, viewport emulated at 430×932 CSS px @3x DPR | Mid-run gameplay at 618m altitude with a phantom platform (pink, `#e08ad0`) rendered at full visible-window opacity next to the player, plus static/moving platforms in view. |
| 3 | `03-boost-1290x2796.png` | 1290×2796 | Web build via CDP, same viewport as #2 | A boost moment: the player sits on a jetpack pickup with the flame sprite rendered (`world.player.boostT > 0` render path in `src/render/renderer.ts`) at 4082m. |
| 4 | `04-gameover-share-1290x2796.png` | 1290×2796 | Web build via CDP, same viewport as #2 | Game-over / share screen: final score (133m), best-score line, "Again" and "Share" buttons — the real `ui.showGameOver()` render path. |
| 5 | `05-daily-badge-1290x2796.png` | 1290×2796 | Web build via CDP, same viewport as #2 | Daily mode HUD early in a run: score "37 m" plus the `#183` day badge (`#daybadge` element, real daily-mode identity from `src/core/daily.ts`). |

### 6.5-inch variant set (ASC 1284×2778 bucket)

Derived from the above originals using center-crop resize (sharp with `fit: 'cover'`). Stored in `store/screenshots/65in/`:

| # | File | Resolution | Derived from |
|---|---|---|---|
| 1 | `01-menu-1284x2778.png` | 1284×2778 | Original `01-menu-1320x2868.png` (1320×2868) |
| 2 | `02-midrun-phantoms-1284x2778.png` | 1284×2778 | Original `02-midrun-phantoms-1290x2796.png` (1290×2796) |
| 3 | `03-boost-1284x2778.png` | 1284×2778 | Original `03-boost-1290x2796.png` (1290×2796) |
| 4 | `04-gameover-share-1284x2778.png` | 1284×2778 | Original `04-gameover-share-1290x2796.png` (1290×2796) |
| 5 | `05-daily-badge-1284x2778.png` | 1284×2778 | Original `05-daily-badge-1290x2796.png` (1290×2796) |

### How gameplay states were reached (web build, CDP)

The web build's game loop (`src/core/loop.ts`) advances physics off real
wall-clock time, and platform difficulty (moving/crumbling/phantom ratios,
boost-pickup odds) only ramps up after several thousand px of climbed
altitude (`difficultyAt()` in `src/game/spawner.ts`) — reaching phantom/boost
states through literally-simulated real-time play would take tens of minutes
of scripted input per shot. To capture these states within reasonable effort,
a small **temporary, dev-only debug hook** was added to `src/main.ts`
(`window.__shot`, guarded to this working session only) exposing:

- `pause()` / a paused render loop, so the state doesn't drift between
  scripting a state and taking the screenshot.
- `warp(deltaPx)` — advances `world.cameraY` by `deltaPx` and calls the
  game's real `update()` once, which internally calls the same
  `fillPlatforms()` used by normal play — this generates a real, valid chunk
  of the platform chain (with real altitude-gated ratios) up to the new
  camera height in one call, instead of requiring thousands of physics ticks.
- `snapToPhantom()` / `snapToBoost()` — after a `warp()`, scan the
  now-generated `world.platforms`/`world.pickups` for a phantom platform or
  boost pickup and reposition the player next to it, then call the real
  `renderer.draw()` — so the pixels captured are the game's actual render
  path, not a mockup.
- `forceGameOver()` — moves the player below the death line and calls
  `update()`, triggering the real game-over path (`ui.showGameOver`,
  `bridge.submitScore`, etc.).

This hook was **reverted before committing** (`git checkout -- src/main.ts`);
it never shipped and is not part of the committed diff. The rendered pixels
in shots 2-5 are the game's real Canvas 2D render output for a state that's
reachable in normal play (the generator, difficulty ramp, and render code are
all unmodified) — only *how quickly* that state was reached was accelerated
for screenshot purposes.

The iOS Simulator shot (menu) required no such hook since the menu is
reachable at app launch with no input.
