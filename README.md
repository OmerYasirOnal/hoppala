# Hoppala 🟡

Endless vertical jumper for mobile browsers, iOS and Android. Drag to steer, bounce forever,
climb from the ground into the stars.

**Play:** https://hoppala.vercel.app — add it to your home screen, works offline.
Two modes: free play and a daily board everyone shares (Wordle-style). Watch for
phantom platforms and grab jetpack boosts.

![Hoppala gameplay](docs/media/hoppala.gif)

## How it's built

- Vanilla TypeScript + Canvas 2D — no game engine, **no game engine**, < 60KB gzip.
- Pure, deterministic simulation (`src/game/`) with a seeded PRNG — physics, procedural
  platform generation and the difficulty curve are all unit-tested (Vitest), including a
  cap on vertical gaps between consecutive platforms.
- Fixed-timestep loop, relative-drag steering (Pointer Events), altitude-reactive
  procedural rendering, WebAudio-synthesized sfx, PWA offline support.

## Develop

pnpm 10 · pnpm install --frozen-lockfile · `pnpm dev` · `pnpm test` · `pnpm build`

## Release

[App Store](https://apps.apple.com/app/id6786738365) · [Privacy](https://hoppala.vercel.app/privacy.html)

See [release status and checks](store/asc-runbook.md) before building a store submission.
Use [CLAUDE.md](CLAUDE.md) for shared architecture rules. Work on separate branches
and leave other active worktrees intact. Plans and screenshots are historical unless
the release checklist identifies them as current.
