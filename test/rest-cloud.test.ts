import { describe, expect, it, vi, beforeEach } from 'vitest';
import { mulberry32 } from '../src/core/rng';
import { createWorld, gravityOf, resolveRest, step } from '../src/game/sim';
import { TUNING, type Platform, type Stage, type World } from '../src/game/types';
import { loadSave, saveBest, setSaveKey } from '../src/storage';

const VIEW_H = 700;
const SIDE_IDS = 1_000_000;

/**
 * Exact positions recorded from the pre-rest-cloud HEAD sim (free run, gentleStart=true, 240 steps)
 * for seeds 1..20. [seed, round(x*1e4), round(y*1e4), round(maxAltitude*1e4), over].
 */
const GOLDEN_FREE_POSITIONS: readonly (readonly [number, number, number, number, boolean])[] = [
  [1, 2691607, -7496353, 8511766, false],
  [2, 3375588, -10148463, 10148463, false],
  [3, 1437791, 390271, 3990284, true],
  [4, 1483341, -4790635, 7887180, false],
  [5, 646837, -5493268, 5682157, false],
  [6, 3242600, -1323730, 5704285, true],
  [7, 800858, -5632039, 10012594, true],
  [8, 3303656, -8696206, 8696206, false],
  [9, 3077366, -6071797, 6940686, false],
  [10, 1306990, 1961667, 2418889, true],
  [11, 840894, -256987, 4637542, true],
  [12, 812407, -6135746, 6496302, false],
  [13, 1944736, -7658605, 9436129, false],
  [14, 1552501, 1961667, 2418889, true],
  [15, 2749261, -1552347, 5932902, true],
  [16, 2248870, -7001553, 7533255, false],
  [17, 2259253, 1961667, 2418889, true],
  [18, 1287605, -350141, 4730697, true],
  [19, 1562505, -9901419, 9901419, false],
  [20, 3118876, -1336270, 5716825, true],
];

function climbToCloud(w: World, rng: ReturnType<typeof mulberry32>, maxSteps = 2000): Platform {
  for (let i = 0; i < maxSteps; i++) {
    const cloud = w.platforms.find((p) => p.kind === 'rest' && p.id === w.activeRestId);
    if (cloud) return cloud;
    w.player.boostT = TUNING.boostDuration;
    step(w, TUNING.viewWidth / 2, rng);
  }
  throw new Error('no rest cloud spawned');
}

function landOn(w: World, plat: Platform, rng: ReturnType<typeof mulberry32>): void {
  w.player.boostT = 0;
  w.player.x = w.player.prevX = plat.x;
  w.player.y = plat.y - TUNING.playerR - 1;
  w.player.prevY = w.player.y;
  w.player.vy = 300;
  step(w, plat.x, rng);
}

describe('rest cloud course rules', () => {
  it('rule 1: rests is off by default and free runs without rests match old positions exactly for 20 seeds', () => {
    for (const [seed, ex, ey, eAlt, eOver] of GOLDEN_FREE_POSITIONS) {
      const rng = mulberry32(seed);
      const w = createWorld(rng, VIEW_H, true);
      expect(w.rests).toBe(false);
      for (let i = 0; i < 240; i++) {
        const target = 200 + Math.sin(i * 0.13 + seed) * 140;
        step(w, target, rng);
      }
      expect(w.platforms.some((p) => p.kind === 'rest')).toBe(false);
      expect([
        seed,
        Math.round(w.player.x * 1e4),
        Math.round(w.player.y * 1e4),
        Math.round(w.maxAltitude * 1e4),
        w.over,
      ]).toEqual([seed, ex, ey, eAlt, eOver]);
    }
  });

  it('rule 2 & 3: first cloud replaces the first chain platform above 800 px as a static 400-wide cloud', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const rng = mulberry32(seed);
      const w = createWorld(rng, VIEW_H, true, true);
      const cloud = climbToCloud(w, rng);
      expect(cloud.kind).toBe('rest');
      expect(cloud.w).toBe(TUNING.viewWidth);
      expect(cloud.x).toBe(TUNING.viewWidth / 2);
      expect(cloud.amp).toBe(0);
      expect(-cloud.y).toBeGreaterThanOrEqual(TUNING.restFirstAt);
      // Every chain platform below the cloud is still under 800 px altitude.
      const below = w.platforms.filter((p) => p.id < SIDE_IDS && p.kind !== 'phantom' && p.y > cloud.y);
      expect(below.length).toBeGreaterThan(0);
      const highestBelow = below.reduce((a, b) => (a.y < b.y ? a : b));
      expect(-highestBelow.y).toBeLessThan(TUNING.restFirstAt);
    }
  });

  it('rule 2: next cloud sits 2000 px above the cloud after wrong, and 2000 px above launch top after right', () => {
    // Wrong answer -> 2000 px above cloud.y
    {
      const rng = mulberry32(101);
      const w = createWorld(rng, VIEW_H, true, true);
      const first = climbToCloud(w, rng);
      landOn(w, first, rng);
      expect(w.resting).toBe(true);
      resolveRest(w, false);
      const second = climbToCloud(w, rng);
      expect(first.y - second.y).toBeGreaterThanOrEqual(TUNING.restGap);
      expect(first.y - second.y).toBeLessThan(TUNING.restGap + 240);
    }
    // Right answer -> 2000 px above the top of the 0.6s launch + coast
    {
      const rng = mulberry32(102);
      const w = createWorld(rng, VIEW_H, true, true);
      const first = climbToCloud(w, rng);
      landOn(w, first, rng);
      const gUp = gravityOf(w, -1);
      const expectedLaunchDist =
        TUNING.restBoost * Math.abs(TUNING.boostVy) + (TUNING.boostVy * TUNING.boostVy) / (2 * gUp);
      const expectedThreshold = first.y - TUNING.playerR - expectedLaunchDist - TUNING.restGap;
      resolveRest(w, true);
      const second = climbToCloud(w, rng);
      expect(second.y).toBeLessThanOrEqual(expectedThreshold);
      expect(expectedThreshold - second.y).toBeLessThan(240);
    }
  });

  it('rule 4: calm zone keeps enemies, pickups and side springs out between the platform below and 300 px above', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = mulberry32(seed);
      const w = createWorld(rng, VIEW_H, true, true);
      // Force climb to high altitude (>3500 px) where enemies, pickups and side springs all spawn.
      const first = climbToCloud(w, rng);
      landOn(w, first, rng);
      resolveRest(w, true);
      const second = climbToCloud(w, rng);
      // Climb past the calm zone so everything up to 300 px above the cloud is spawned.
      for (let i = 0; i < 40; i++) {
        w.player.boostT = TUNING.boostDuration;
        step(w, 200, rng);
      }
      const chainBelow = w.platforms
        .filter((p) => p.id < SIDE_IDS && p.kind !== 'phantom' && p.y > second.y)
        .reduce((a, b) => (a.y < b.y ? a : b));
      const top = second.y - TUNING.restCalmAbove;
      const bottom = chainBelow.y;
      for (const e of w.enemies) {
        expect(e.y < top || e.y > bottom, `enemy in calm zone seed ${seed}`).toBe(true);
      }
      for (const pk of w.pickups) {
        expect(pk.y < top || pk.y > bottom, `pickup in calm zone seed ${seed}`).toBe(true);
      }
      for (const pl of w.platforms) {
        if (pl.id >= SIDE_IDS) {
          expect(pl.y < top || pl.y > bottom, `side spring in calm zone seed ${seed}`).toBe(true);
        }
      }
    }
  });

  it('rule 5: landing on an unused cloud starts the rest, sets vy=0, emits rest, and does not charge the rocket', () => {
    const rng = mulberry32(202);
    const w = createWorld(rng, VIEW_H, true, true);
    w.stage = 2;
    w.charge = 3;
    w.chargeY = 0;
    const cloud = climbToCloud(w, rng);
    // Landing while boosting must NOT trigger rest.
    w.player.boostT = 0.5;
    w.player.x = cloud.x;
    w.player.y = cloud.y - TUNING.playerR - 1;
    w.player.vy = 300;
    step(w, cloud.x, rng);
    expect(w.resting).toBe(false);
    // Falling without boost triggers rest.
    landOn(w, cloud, rng);
    expect(w.resting).toBe(true);
    expect(w.player.vy).toBe(0);
    expect(w.events).toContain('rest');
    expect(w.charge).toBe(3); // untouched
  });

  it('rule 6: while resting time, enemies, platforms and combo stand still; camera eases cloud to 56% (moving down if needed)', () => {
    const rng = mulberry32(303);
    const w = createWorld(rng, VIEW_H, true, true);
    const cloud = climbToCloud(w, rng);
    // Add a moving platform and patrolling enemy outside the calm zone, plus an active combo.
    const mover: Platform = {
      id: 9000, kind: 'moving', x: 150, y: cloud.y - 450, w: 68, baseX: 150, amp: 50, speed: 3, phase: 0.4, broken: false,
    };
    w.platforms.push(mover);
    const foe = { id: 9001, x: 220, y: cloud.y - 480, baseX: 220, amp: 45, speed: 2.5, phase: 0.2, dead: false };
    w.enemies.push(foe);
    w.combo = 3;
    w.comboEndsAt = w.time + 1.0;

    landOn(w, cloud, rng);
    // Put camera high so it must move DOWN (cameraY increases) to place the cloud at 56%.
    w.cameraY = cloud.y - VIEW_H * 0.85;
    const camStart = w.cameraY;
    const timeAtRest = w.time;
    const moverX = mover.x;
    const foeX = foe.x;
    const comboLeft = w.comboEndsAt - w.time;

    for (let i = 0; i < 60; i++) step(w, 30, rng);

    expect(w.time).toBe(timeAtRest);
    expect(mover.x).toBe(moverX);
    expect(foe.x).toBe(foeX);
    expect(w.comboEndsAt - w.time).toBe(comboLeft);
    expect(w.cameraY).toBeGreaterThan(camStart); // moved down during rest
    const screenRatio = (cloud.y - w.cameraY) / VIEW_H;
    expect(screenRatio).toBeCloseTo(TUNING.restCameraLine, 2);
  });

  it('rule 7: landing above an unused cloud spends it and schedules the next 600 px above the landing', () => {
    const rng = mulberry32(404);
    const w = createWorld(rng, VIEW_H, true, true);
    const first = climbToCloud(w, rng);
    // Boost past the first cloud and land on a chain platform above it.
    for (let i = 0; i < 20; i++) {
      w.player.boostT = TUNING.boostDuration;
      step(w, 200, rng);
    }
    const above = w.platforms.find((p) => p.id < SIDE_IDS && p.kind !== 'phantom' && p.y < first.y - 100)!;
    expect(above).toBeDefined();
    landOn(w, above, rng);
    expect(w.resting).toBe(false);
    expect(w.activeRestId).not.toBe(first.id);

    // Landing on the spent first cloud later is just a normal bounce.
    landOn(w, first, rng);
    expect(w.resting).toBe(false);
    expect(w.events).toContain('bounce');

    // The replacement cloud comes at the first chain platform >= 600 px above `above.y`.
    const next = climbToCloud(w, rng);
    expect(above.y - next.y).toBeGreaterThanOrEqual(TUNING.restMissedGap);
    expect(above.y - next.y).toBeLessThan(TUNING.restMissedGap + 240);
  });

  it('rule 8: after answering, the cloud remains a plain safe floor with normal bounce', () => {
    const rng = mulberry32(505);
    const w = createWorld(rng, VIEW_H, true, true);
    const cloud = climbToCloud(w, rng);
    landOn(w, cloud, rng);
    expect(w.resting).toBe(true);
    resolveRest(w, false);
    expect(w.resting).toBe(false);
    expect(w.player.vy).toBe(TUNING.bounceVy);

    // Land on the exact same cloud again: plain safe bounce, no second rest.
    landOn(w, cloud, rng);
    expect(w.resting).toBe(false);
    expect(w.events).toContain('bounce');
    expect(w.events).not.toContain('rest');
    expect(w.player.vy).toBe(TUNING.bounceVy);
  });

  it('after a right answer, with no steering for 1.5 s the run is never over across 200 seeds and stages 0..3', () => {
    const steps15 = Math.ceil(1.5 / TUNING.dt); // 90 steps = 1.5 s
    for (const stage of [0, 1, 2, 3] as Stage[]) {
      for (let seed = 1; seed <= 200; seed++) {
        const rng = mulberry32(seed + stage * 1000);
        const w = createWorld(rng, VIEW_H, true, true);
        w.stage = stage;
        // Reach a high cloud (past 3000 px so enemies are active).
        const c1 = climbToCloud(w, rng);
        landOn(w, c1, rng);
        resolveRest(w, true);
        const c2 = climbToCloud(w, rng);
        landOn(w, c2, rng);
        expect(w.resting, `stage ${stage} seed ${seed}`).toBe(true);

        resolveRest(w, true);
        const holdX = w.player.x; // zero steering
        for (let i = 0; i < steps15; i++) {
          step(w, holdX, rng);
          expect(w.over, `died at step ${i}, stage ${stage}, seed ${seed}`).toBe(false);
        }
      }
    }
  });
});

describe('separate storage key for ?mola', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    setSaveKey('hoppala:v1');
  });

  it('keeps ?mola best scores isolated from the normal save key', () => {
    const store: Record<string, string> = {};
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store[k] ?? null,
      setItem: (k: string, v: string) => { store[k] = v; },
      removeItem: (k: string) => { delete store[k]; },
    });
    saveBest(420);
    setSaveKey('hoppala:mola:v1');
    expect(loadSave().best).toBe(0);
    saveBest(150);
    expect(loadSave().best).toBe(150);
    setSaveKey('hoppala:v1');
    expect(loadSave().best).toBe(420);
  });
});
