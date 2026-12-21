import { describe, it, expect } from 'vitest';
import { mulberry32 } from '../src/core/rng';
import { createWorld, step, phantomVisible, shortestWrapDelta, revive, steerScale, gravityOf, metersOf } from '../src/game/sim';
import { TUNING, type Platform, type Stage, type World } from '../src/game/types';
import { ZONES } from '../src/game/zones';

const VIEW_H = 700;
const SIDE_IDS = 1_000_000; // side springs use their own id range

function world(seed = 1) {
  return createWorld(mulberry32(seed), VIEW_H);
}

function plat(over: Partial<Platform>): Platform {
  return { id: 999, kind: 'static', x: 200, y: 0, w: 68, baseX: 200, amp: 0, speed: 0, phase: 0, broken: false, ...over };
}

describe('createWorld', () => {
  it('starts with a platform under the player and prefills one screen of platforms', () => {
    const w = world();
    expect(w.platforms.length).toBeGreaterThan(3);
    const start = w.platforms[0]!;
    expect(Math.abs(start.x - w.player.x)).toBeLessThan(1);
    expect(start.y).toBeGreaterThan(w.player.y);
    expect(w.over).toBe(false);
  });
});

describe('step physics', () => {
  it('bounces only when falling onto a platform top', () => {
    const w = world();
    w.platforms = [plat({ y: w.player.y + 40 })];
    w.player.vy = -100; // rising through — no bounce
    step(w, w.player.x, mulberry32(2));
    expect(w.events).not.toContain('bounce');
    // now place the player just above and falling
    w.player.y = w.platforms[0]!.y - TUNING.playerR - 1;
    w.player.vy = 300;
    let bounced = false;
    for (let i = 0; i < 10 && !bounced; i++) {
      step(w, w.player.x, mulberry32(3));
      bounced = w.events.includes('bounce');
    }
    expect(bounced).toBe(true);
    expect(w.player.vy).toBe(TUNING.bounceVy);
  });

  it('spring pads multiply the impulse and emit "spring"', () => {
    const w = world();
    w.platforms = [plat({ kind: 'spring', y: w.player.y + 30 })];
    w.player.y = w.platforms[0]!.y - TUNING.playerR - 1;
    w.player.vy = 300;
    let ev = false;
    for (let i = 0; i < 10 && !ev; i++) {
      step(w, w.player.x, mulberry32(4));
      ev = w.events.includes('spring');
    }
    expect(ev).toBe(true);
    expect(w.player.vy).toBeCloseTo(TUNING.bounceVy * TUNING.springMultiplier, 5);
  });

  it('reports where a crumbling slab broke, not where the player stood', () => {
    const w = world();
    w.platforms = [plat({ kind: 'crumbling', x: 170, baseX: 170, w: 60, y: 0 })];
    w.player.x = w.player.prevX = 200; // lands near the right edge
    w.player.y = -TUNING.playerR - 1;
    w.player.vy = 300;
    step(w, 200, mulberry32(2));
    expect(w.events).toContain('break');
    expect(w.breakFx).toEqual([{ x: 170, y: 0, w: 60 }]);
    step(w, 200, mulberry32(2));
    expect(w.breakFx).toEqual([]);
  });

  it('crumbling platforms break after one bounce and stop colliding', () => {
    const w = world();
    const c = plat({ kind: 'crumbling', y: 0 });
    w.platforms = [c];
    w.player.y = -TUNING.playerR - 1;
    w.player.vy = 300;
    let broke = false;
    for (let i = 0; i < 10 && !broke; i++) {
      step(w, w.player.x, mulberry32(5));
      broke = w.events.includes('break');
    }
    expect(broke).toBe(true);
    expect(c.broken).toBe(true);
    // falling again through the broken platform: no bounce
    w.player.y = -TUNING.playerR - 1;
    w.player.vy = 300;
    w.events = [];
    for (let i = 0; i < 10; i++) step(w, w.player.x, mulberry32(6));
    expect(w.events).not.toContain('bounce');
  });

  it('eases toward the wrapped target via the shortest path (incl. seam crossing)', () => {
    const w = world(); // player.x = 200
    // keep the player alive (high on screen, not falling) so it never dies during the
    // convergence — smoothing takes many steps, unlike the old instant-teleport control.
    const keepAlive = () => {
      w.player.y = w.cameraY + 0.2 * VIEW_H;
      w.player.vy = 0;
    };
    for (let i = 0; i < 60; i++) {
      keepAlive();
      step(w, 395, mulberry32(7));
    }
    expect(w.player.x).toBeCloseTo(395, 1);
    // from ~395 toward 12: shortest path is +17 across the seam (395 -> 400/0 -> 12)
    for (let i = 0; i < 60; i++) {
      keepAlive();
      step(w, 12, mulberry32(8));
    }
    expect(w.player.x).toBeCloseTo(12, 1);
  });

  it('smoothing moves the player a fixed fraction toward the target each step', () => {
    const w = world(); // x = 200
    step(w, 300, mulberry32(50));
    expect(w.player.x).toBeCloseTo(200 + 100 * TUNING.steerSmoothing, 5);
  });

  it('shortestWrapDelta returns the signed shortest horizontal delta across the seam', () => {
    expect(shortestWrapDelta(200, 300)).toBe(100);
    expect(shortestWrapDelta(390, 10)).toBe(20);
    expect(shortestWrapDelta(10, 390)).toBe(-20);
    expect(shortestWrapDelta(0, 200)).toBe(200);
    expect(shortestWrapDelta(200, 200)).toBe(0);
  });

  it('camera follows up but never scrolls down', () => {
    const w = world();
    const before = w.cameraY;
    w.player.y = w.cameraY + 0.2 * VIEW_H; // high on screen
    step(w, w.player.x, mulberry32(9));
    const raised = w.cameraY;
    expect(raised).toBeLessThan(before);
    w.player.y = w.cameraY + VIEW_H * 0.9; // low on screen
    step(w, w.player.x, mulberry32(10));
    expect(w.cameraY).toBe(raised);
  });

  it('keeps the board reachable while climbing (spawn integration)', () => {
    const w = world(42);
    // force a long climb by teleporting the camera up repeatedly
    for (let i = 0; i < 200; i++) {
      w.player.y = w.cameraY + 0.1 * VIEW_H;
      w.player.vy = 0;
      step(w, w.player.x, mulberry32(11));
    }
    const ys = w.platforms.map((p) => p.y).sort((a, b) => b - a);
    for (let i = 1; i < ys.length; i++) {
      expect(ys[i - 1]! - ys[i]!).toBeLessThanOrEqual(TUNING.maxGapFactor * ((TUNING.bounceVy * TUNING.bounceVy) / (2 * TUNING.gravity)) + 1e-6);
    }
  });

  it('ends the run when the player falls below the view and emits gameover once', () => {
    const w = world();
    w.platforms = []; // nothing to land on
    let i = 0;
    while (!w.over && i++ < 2000) step(w, w.player.x, mulberry32(12));
    expect(w.over).toBe(true);
    expect(w.events).toContain('gameover');
    const alt = w.maxAltitude;
    step(w, w.player.x, mulberry32(13)); // stepping a finished world is a no-op
    expect(w.maxAltitude).toBe(alt);
  });

  it('is deterministic: same seed + same input script → same result', () => {
    const run = () => {
      const w = world(777);
      for (let i = 0; i < 600; i++) step(w, 200, mulberry32(777 + i));
      return { alt: w.maxAltitude, n: w.platforms.length, over: w.over, bonus: w.stompBonus };
    };
    expect(run()).toEqual(run());
  });

  it('maxAltitude never decreases', () => {
    const w = world(3);
    let prev = 0;
    for (let i = 0; i < 300; i++) {
      step(w, 200, mulberry32(3));
      expect(w.maxAltitude).toBeGreaterThanOrEqual(prev);
      prev = w.maxAltitude;
    }
  });

  it('tracks previous positions for render interpolation', () => {
    const w = world();
    const x0 = w.player.x;
    const y0 = w.player.y;
    const cam0 = w.cameraY;
    step(w, x0, mulberry32(30));
    expect(w.player.prevX).toBe(x0);
    expect(w.player.prevY).toBe(y0);
    expect(w.prevCameraY).toBe(cam0);
  });

  it('lands on the first platform crossed in a fast sweep, not the lowest', () => {
    const w = world();
    w.platforms = [plat({ y: 50, x: 200 }), plat({ y: 20, x: 200 })];
    w.player.x = 200;
    w.player.y = 3; // foot at 19, just above the higher platform (y=20)
    w.player.vy = 2400; // one frame's fall spans both platforms
    step(w, 200, mulberry32(21));
    expect(w.events).toContain('bounce');
    expect(w.player.y).toBeCloseTo(20 - TUNING.playerR, 5);
  });
});

describe('v1.1 content', () => {
  it('phantoms collide only during their ON window', () => {
    const w = world();
    const ph = plat({ kind: 'phantom', y: 40, phase: 0 });
    w.platforms = [ph];
    // world.time starts at 0; after one step time=dt (<1.6s) → ON
    w.player.y = 40 - TUNING.playerR - 1;
    w.player.vy = 300;
    let bounced = false;
    for (let i = 0; i < 5 && !bounced; i++) {
      step(w, w.player.x, mulberry32(41));
      bounced = w.events.includes('bounce');
    }
    expect(bounced).toBe(true);
    // now force the OFF window and try again
    const w2 = world();
    const off = plat({ kind: 'phantom', y: 40, phase: TUNING.phantomOn + 0.1 }); // starts OFF
    w2.platforms = [off];
    w2.player.y = 40 - TUNING.playerR - 1;
    w2.player.vy = 300;
    step(w2, w2.player.x, mulberry32(42));
    expect(w2.events).not.toContain('bounce');
    expect(phantomVisible(off, 0.01)).toBe(false);
    expect(phantomVisible(ph, 0.01)).toBe(true);
  });

  it('collecting a pickup emits boost once and drives an ascent without collisions', () => {
    const w = world();
    w.platforms = [plat({ y: 200 })];
    w.pickups = [{ id: 9, x: w.player.x, y: w.player.y - 10, taken: false }];
    step(w, w.player.x, mulberry32(43));
    expect(w.events).toContain('boost');
    expect(w.pickups.every((pk) => pk.taken)).toBe(true);
    expect(w.player.boostT).toBeGreaterThan(0);
    // during boost: rises at boostVy and ignores platforms directly below? (none in path)
    const yBefore = w.player.y;
    step(w, w.player.x, mulberry32(44));
    expect(w.events).not.toContain('boost'); // once only
    expect(w.player.y).toBeLessThan(yBefore);
    expect(w.player.vy).toBe(TUNING.boostVy);
  });

  it('boost expires after boostDuration and normal physics resume', () => {
    const w = world();
    w.platforms = [];
    w.pickups = [];
    w.player.boostT = TUNING.boostDuration;
    const steps = Math.ceil(TUNING.boostDuration / TUNING.dt) + 2;
    for (let i = 0; i < steps; i++) step(w, w.player.x, mulberry32(45));
    expect(w.player.boostT).toBe(0);
    // gravity is acting again: vy grows more positive over subsequent steps
    const vy1 = w.player.vy;
    step(w, w.player.x, mulberry32(46));
    expect(w.player.vy).toBeGreaterThan(vy1);
  });

  it('seeded worlds now also spawn pickups/phantoms deterministically', () => {
    const run = () => {
      const w = world(4242);
      for (let i = 0; i < 400; i++) step(w, 200, mulberry32(4242 + i));
      return {
        alt: w.maxAltitude,
        plats: w.platforms.length,
        picks: w.pickups.length,
        enemies: w.enemies.length,
      };
    };
    expect(run()).toEqual(run());
  });
});

describe('v1.4 enemies', () => {
  const enemy = (over: Partial<import('../src/game/types').Enemy> = {}) => ({
    id: 1, x: 200, y: 0, baseX: 200, amp: 0, speed: 0, phase: 0, dead: false, ...over,
  });

  it('stomping an enemy from above kills it and bounces the player', () => {
    const w = world();
    w.platforms = [];
    w.enemies = [enemy({ x: 200, y: 0 })];
    w.player.x = 200;
    w.player.y = -TUNING.enemyR - TUNING.playerR - 1; // just above the enemy's top
    w.player.vy = 300; // falling
    let stomped = false;
    for (let i = 0; i < 10 && !stomped; i++) {
      step(w, 200, mulberry32(60));
      stomped = w.events.includes('stomp');
    }
    expect(stomped).toBe(true);
    expect(w.enemies.length).toBe(0); // killed → culled the same step
    expect(w.player.vy).toBe(TUNING.stompVy);
    expect(w.over).toBe(false);
  });

  it('rising into an enemy kills the player', () => {
    const w = world();
    w.platforms = [];
    w.enemies = [enemy({ x: 200, y: 0 })];
    w.player.x = 200;
    w.player.y = TUNING.enemyR + TUNING.playerR - 2; // just below, overlapping
    w.player.vy = -300; // rising
    step(w, 200, mulberry32(61));
    expect(w.over).toBe(true);
    expect(w.events).toContain('gameover');
    expect(w.enemies[0]!.dead).toBe(false);
    expect(w.killer).toEqual({ x: 200, y: 0 });
    revive(w);
    expect(w.killer).toBeNull();
  });

  it.each(['spring', 'jetpack'])('a %s launch passes enemies until its top, without killing them for points', (how) => {
    const w = world();
    if (how === 'spring') {
      w.platforms = [plat({ kind: 'spring', y: w.player.y + TUNING.playerR + 1 })];
      w.player.vy = 300;
    } else w.pickups = [{ id: 97, x: w.player.x, y: w.player.y, taken: false }];
    const drive = () => { w.platforms = w.platforms.filter((p) => p.id === 999); step(w, 200, mulberry32(63)); };
    for (let i = 0; i < 60 && !w.player.shield; i++) drive();
    expect(w.player.shield).toBe(true);
    let rising = 0;
    while (w.player.boostT > 0 || w.player.vy < -TUNING.gravity * TUNING.dt) {
      // an enemy on the player at every single step of the way up, once the boost is over
      if (w.player.boostT === 0) w.enemies = [enemy({ x: 200, y: w.player.y - 10 })];
      drive();
      expect(w.over).toBe(false);
      rising++;
    }
    expect(rising).toBeGreaterThan(30);
    expect(w.stompBonus).toBe(0);
    w.enemies = [enemy({ x: 200, y: w.player.y - 10 })]; // past the top the usual rule is back
    drive();
    expect(w.over).toBe(true);
  });

  it('a jetpack boost plows through enemies without dying', () => {
    const w = world();
    w.platforms = [];
    w.enemies = [enemy({ x: 200, y: 0 })];
    w.player.x = 200;
    w.player.y = 0; // overlapping the enemy
    w.player.boostT = TUNING.boostDuration;
    step(w, 200, mulberry32(62));
    expect(w.enemies.length).toBe(0); // killed → culled the same step
    expect(w.events).toContain('stomp');
    expect(w.over).toBe(false);
    expect(w.player.boostT).toBeGreaterThan(0);
  });

  it('patrolling enemies oscillate horizontally around baseX', () => {
    const w = world();
    w.platforms = [];
    w.enemies = [enemy({ x: 200, baseX: 200, amp: 50, speed: 2, phase: 0, y: 0 })];
    const xs = new Set<number>();
    for (let i = 0; i < 20; i++) {
      // keep the player low + fixed and far in x: no death, camera stays put (enemy never culled), no contact
      w.player.x = 20;
      w.player.y = 100;
      w.player.vy = 0;
      step(w, 20, mulberry32(63));
      if (w.enemies[0]) xs.add(Math.round(w.enemies[0].x));
    }
    expect(xs.size).toBeGreaterThan(1); // it moved
    expect(Math.max(...xs)).toBeLessThanOrEqual(251);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(149);
  });
});

describe('v1.5 stomp combo', () => {
  const enemy = (over: Partial<import('../src/game/types').Enemy> = {}) => ({
    id: 1, x: 200, y: 0, baseX: 200, amp: 0, speed: 0, phase: 0, dead: false, ...over,
  });
  // place an enemy at (200, ey), the player just above it and falling, then step until it stomps
  const stomp = (w: ReturnType<typeof world>, ey: number): boolean => {
    w.enemies = [enemy({ x: 200, y: ey })];
    w.player.x = 200;
    w.player.y = ey - TUNING.enemyR - TUNING.playerR - 1;
    w.player.vy = 300;
    let done = false;
    for (let i = 0; i < 6 && !done; i++) {
      step(w, 200, mulberry32(70 + i));
      done = w.events.includes('stomp');
    }
    return done;
  };

  it('a stomp starts the combo at 1 and adds stompBonus to the score bonus', () => {
    const w = world();
    w.platforms = [];
    expect(stomp(w, 0)).toBe(true);
    expect(w.combo).toBe(1);
    expect(w.stompBonus).toBe(TUNING.stompBonus);
    expect(w.stompFx.length).toBe(1);
    expect(w.stompFx[0]!.combo).toBe(1);
    expect(w.stompFx[0]!.bonus).toBe(TUNING.stompBonus);
  });

  it('chains the combo and escalates the bonus on quick successive stomps', () => {
    const w = world();
    w.platforms = [];
    expect(stomp(w, 0)).toBe(true);
    expect(w.combo).toBe(1);
    expect(stomp(w, -400)).toBe(true); // a few steps later — well within comboWindow
    expect(w.combo).toBe(2);
    expect(w.stompBonus).toBe(TUNING.stompBonus * 1 + TUNING.stompBonus * 2); // 3 + 6 = 9
  });

  it('resets the combo to 1 for a stomp after the window lapses', () => {
    const w = world();
    w.platforms = [];
    expect(stomp(w, 0)).toBe(true);
    w.comboEndsAt = w.time - 0.001; // force the window to have already lapsed
    expect(stomp(w, -400)).toBe(true);
    expect(w.combo).toBe(1);
  });

  it('maxCombo tracks the peak combo of the run and survives a reset', () => {
    const w = world();
    w.platforms = [];
    expect(stomp(w, 0)).toBe(true);
    expect(w.maxCombo).toBe(1);
    expect(stomp(w, -400)).toBe(true); // chain within the window
    expect(w.combo).toBe(2);
    expect(w.maxCombo).toBe(2);
    w.comboEndsAt = w.time - 0.001; // force the window to lapse
    expect(stomp(w, -800)).toBe(true);
    expect(w.combo).toBe(1); // combo reset
    expect(w.maxCombo).toBe(2); // peak preserved
  });
});

describe('revive', () => {
  it('clears over, grants a boost, and preserves score-bearing state', () => {
    const rng = mulberry32(1);
    const w = createWorld(rng, 700);
    for (let i = 0; i < 30; i++) step(w, TUNING.viewWidth / 2, rng);
    w.over = true;
    w.stompBonus = 42;
    w.combo = 3;
    const alt = w.maxAltitude;
    revive(w);
    expect(w.over).toBe(false);
    expect(w.player.boostT).toBe(TUNING.boostDuration);
    expect(w.maxAltitude).toBe(alt);
    expect(w.stompBonus).toBe(42);
    expect(w.combo).toBe(3);
    expect(w.events).toHaveLength(0);
  });

  it('respawns the player above the death line', () => {
    const w = createWorld(mulberry32(2), 700);
    w.over = true;
    revive(w);
    expect(w.player.y).toBeLessThan(w.cameraY + w.viewHeight); // smaller y = higher = above death line
    expect(w.player.prevY).toBe(w.player.y); // interpolation collapsed
  });

  it('lets the coasting flight pass an enemy right after the revive boost ends', () => {
    const rng = mulberry32(4);
    const w = createWorld(rng, VIEW_H);
    w.over = true;
    revive(w);
    const steps = Math.round(TUNING.boostDuration / TUNING.dt) + 2;
    for (let i = 0; i < steps; i++) step(w, w.player.x, rng);
    expect(w.player.boostT).toBe(0);
    expect(w.player.vy).toBeLessThan(0); // still rising
    w.enemies = [{ id: 99, x: w.player.x, y: w.player.y - 10, baseX: w.player.x, amp: 0, speed: 0, phase: 0, dead: false }];
    step(w, w.player.x, rng);
    expect(w.over).toBe(false);
  });

  it('ends the grace after the coast', () => {
    const rng = mulberry32(5);
    const w = createWorld(rng, VIEW_H);
    w.over = true;
    revive(w);
    const steps = Math.round((TUNING.boostDuration + TUNING.reviveGrace) / TUNING.dt) + 1;
    for (let i = 0; i < steps; i++) step(w, w.player.x, rng);
    expect(w.player.graceT).toBe(0);
    w.enemies = [{ id: 98, x: w.player.x, y: w.player.y, baseX: w.player.x, amp: 0, speed: 0, phase: 0, dead: false }];
    step(w, w.player.x, rng);
    expect(w.over).toBe(true);
  });

  it('does not immediately die again after reviving (boost carries it back)', () => {
    const rng = mulberry32(3);
    const w = createWorld(rng, 700);
    w.over = true;
    revive(w);
    step(w, TUNING.viewWidth / 2, rng);
    expect(w.over).toBe(false);
  });
});

it('gives a central first landing without changing later platforms or daily RNG', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const rng = mulberry32(seed);
    const free = createWorld(rng, VIEW_H, true);
    const daily = world(seed);
    const chain = (w: typeof free) => w.platforms.filter(p => p.y <= -TUNING.openingHeight && p.id < SIDE_IDS);
    expect(chain(free)).toEqual(chain(daily));
    for (let frame = 0; frame < 90; frame++) step(free, TUNING.viewWidth / 2, rng);
    expect(free.maxAltitude).toBeGreaterThan(300);
  }
});

describe('opening steer', () => {
  it('softens only free runs and only until the first landing', () => {
    expect(steerScale(true, false)).toBe(TUNING.openingSteer);
    expect(steerScale(true, true)).toBe(1);
    expect(steerScale(false, false)).toBe(1); // daily keeps full input
    expect(TUNING.openingSteer).toBeGreaterThanOrEqual(0.5); // a light touch, not a lock
  });

  it('a 90 px drag before the first landing still lands in a free run', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = mulberry32(seed);
      const w = createWorld(rng, VIEW_H, true);
      // the whole drag happens before landing, so the target settles at 90 px * scale
      const target = TUNING.viewWidth / 2 + 90 * steerScale(true, false);
      let landed = false;
      for (let frame = 0; frame < 180 && !landed && !w.over; frame++) {
        step(w, target, rng);
        landed = w.events.some((e) => e === 'bounce' || e === 'spring' || e === 'break');
      }
      expect(w.over, `seed ${seed}`).toBe(false);
      expect(landed, `seed ${seed}`).toBe(true);
    }
  });
});

describe('side springs (free runs)', () => {
  /** Climb a world with an invulnerable boost so the spawner fills far above the start. */
  function climb(w: ReturnType<typeof world>, rng: ReturnType<typeof mulberry32>, frames: number) {
    for (let f = 0; f < frames; f++) {
      w.player.boostT = TUNING.boostDuration;
      step(w, TUNING.viewWidth / 2, rng);
    }
  }

  it('never appear in daily runs and draw nothing from the run RNG', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const fr = mulberry32(seed);
      const dr = mulberry32(seed);
      const free = createWorld(fr, VIEW_H, true);
      const daily = createWorld(dr, VIEW_H);
      climb(free, fr, 400);
      climb(daily, dr, 400);
      expect(daily.platforms.some(p => p.id >= SIDE_IDS)).toBe(false);
      expect(free.platforms.filter(p => p.id < SIDE_IDS)).toEqual(daily.platforms);
      expect(free.enemies).toEqual(daily.enemies);
      expect(free.pickups).toEqual(daily.pickups);
      expect(fr()).toBe(dr()); // both streams advanced by exactly the same draws
    }
  });

  it('sit off the chain path, within one jump of the lower platform, after the opening', () => {
    let seen = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const rng = mulberry32(seed);
      const w = createWorld(rng, VIEW_H, true);
      const chain = new Map<number, Platform>();
      const sides: Platform[] = [];
      for (let f = 0; f < 500; f++) {
        w.player.boostT = TUNING.boostDuration;
        step(w, TUNING.viewWidth / 2, rng);
        for (const p of w.platforms) {
          if (p.id >= SIDE_IDS) { if (!sides.includes(p)) sides.push(p); } else if (p.kind !== 'phantom') chain.set(p.id, p);
        }
      }
      const ordered = [...chain.values()].sort((a, b) => b.y - a.y); // bottom to top
      for (const s of sides) {
        seen++;
        const upper = chain.get(s.id - SIDE_IDS)!;
        const lower = ordered[ordered.indexOf(upper) - 1]!;
        expect(s.kind).toBe('spring');
        expect(s.w).toBeLessThan(TUNING.platformW - 10);
        expect(-lower.y).toBeGreaterThanOrEqual(TUNING.sideSpringFrom);
        expect(s.y).toBeLessThan(lower.y); // above the lower platform...
        expect(lower.y - s.y).toBeLessThan(0.8 * (TUNING.bounceVy ** 2) / (2 * TUNING.gravity)); // ...within one bounce
        if (upper.amp > 0 || lower.amp > 0) continue; // a moving platform's path shifts; extra landings only help there
        // horizontal distance from the spring to the path lower -> upper (wrap-aware)
        const d = shortestWrapDelta(lower.x, upper.x);
        let clear = Infinity;
        for (let t = 0; t <= 1; t += 0.05) clear = Math.min(clear, Math.abs(shortestWrapDelta(lower.x + d * t, s.x)));
        expect(clear).toBeGreaterThan(70);
      }
    }
    expect(seen).toBeGreaterThan(100);
  });
});

describe('transformations', () => {
  const at = (stage: Stage): World => Object.assign(world(), { stage, enemies: [], pickups: [], platforms: [] });
  /** Drop the player onto one platform and return the events of the landing step. */
  const land = (w: World, over: Partial<Platform>): string[] => {
    const p = plat({ x: 200, ...over });
    w.platforms = [p];
    Object.assign(w.player, { x: 200, y: p.y - TUNING.playerR - 1, vy: 300, boostT: 0 });
    step(w, 200, mulberry32(70));
    return w.events;
  };

  it('starts each stage together with its zone', () => {
    const starts = [TUNING.wingsAt, TUNING.rocketAt, TUNING.lowGravityAt];
    expect(starts.every((m) => ZONES.some((z) => z.meters === m))).toBe(true);
  });

  it('counts stomp points toward a stage, like the score on screen', () => {
    const w = at(0);
    w.maxAltitude = 2470;
    step(w, 200, mulberry32(71));
    expect(w.stage).toBe(0);
    w.stompBonus = 3;
    expect(metersOf(w)).toBe(250);
    step(w, 200, mulberry32(71));
    expect(w.stage).toBe(1);
    expect(w.events).toContain('transform');
    expect(w.player.boostT).toBeCloseTo(TUNING.stageLift);
    expect(w.player.shield).toBe(true);
    step(w, 200, mulberry32(71));
    expect(w.events).not.toContain('transform'); // once
  });

  it('wings soften only the fall; the high zones weaken gravity both ways; nothing gets heavier', () => {
    const g = TUNING.gravity;
    expect([gravityOf(at(0), -1), gravityOf(at(0), 1)]).toEqual([g, g]);
    for (const s of [1, 2] as const) expect([gravityOf(at(s), -1), gravityOf(at(s), 1)]).toEqual([g, g * TUNING.wingsFall]);
    expect([gravityOf(at(3), -1), gravityOf(at(3), 1)]).toEqual([g * TUNING.lowGravity, g * TUNING.lowGravity]);
  });

  it('the rocket fires on the 7th new, higher platform and never counts one twice', () => {
    for (const stage of [2, 3] as const) {
      const w = at(stage);
      for (let i = 1; i < TUNING.rocketEvery; i++) {
        expect(land(w, { y: -i * 50 })).not.toContain('rocket');
        land(w, { y: -i * 50 }); // the same one again
        land(w, { y: -i * 50 + 40 }); // and a lower one
        expect(w.charge).toBe(i);
      }
      expect(land(w, { y: -TUNING.rocketEvery * 50 })).toContain('rocket');
      expect(w.charge).toBe(0);
      expect(w.player.boostT).toBeCloseTo(TUNING.rocketBoost);
      expect(w.player.shield).toBe(true);
    }
  });

  it('does not charge before the rocket stage', () => {
    const w = at(1);
    land(w, { y: -50 });
    expect(w.charge).toBe(0);
  });

  it('survives a revive and resets with a new run', () => {
    const w = Object.assign(at(2), { charge: 4, over: true });
    revive(w);
    expect([w.stage, w.charge]).toEqual([2, 4]);
    expect([world().stage, world().charge]).toEqual([0, 0]);
  });

  it('draws nothing from the run RNG: the course above is the same with and without them', () => {
    const course = (stage: Stage): string => {
      const rng = mulberry32(72);
      const w = createWorld(rng, VIEW_H);
      w.stage = stage;
      const seen = new Map<number, string>();
      for (let i = 0; i < 1500; i++) {
        w.player.y = -i * 10; // same climb for both; only the rules differ
        w.player.vy = -1;
        w.enemies = [];
        w.over = false;
        step(w, 200, rng);
        for (const p of w.platforms) seen.set(p.id, `${p.kind} ${p.baseX} ${p.y}`);
      }
      return [...seen].filter(([id]) => id < 400).map(([id, v]) => `${id} ${v}`).join();
    };
    expect(course(3)).toBe(course(0));
  });
});
