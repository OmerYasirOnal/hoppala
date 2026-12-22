export const TUNING = {
  viewWidth: 400,
  gravity: 2200,
  bounceVy: -1050,
  springMultiplier: 1.8,
  platformW: 68,
  openingWidth: 98,
  openingHeight: 700,
  openingSteer: 0.6, // free runs only: drag scale until the first landing (90 px drag -> 54 px, inside the ~60 px catch of the 98 px opening platform)
  platformH: 14,
  playerR: 16,
  dt: 1 / 60,
  maxGapFactor: 0.8,
  phantomOn: 1.6, // s visible per cycle
  phantomOff: 0.9, // s invisible per cycle
  boostVy: -1400, // px/s driven during a jetpack boost
  boostDuration: 1.2, // s
  reviveGrace: 0.7, // s after a revive boost ends: enemies can't kill while the flight coasts to its peak
  pickupR: 12,
  steerSmoothing: 0.5, // 1 = instant snap to the drag target; lower = smoother/eased horizontal follow
  enemyR: 15,
  stompVy: -1300, // stomp bounce impulse (stronger than a normal bounce, weaker than a spring)
  stompBonus: 3, // bonus meters added per combo level on a stomp
  comboWindow: 1.5, // s within which the next stomp extends the combo
  // transformations, in on-screen meters: each starts with its zone (zones.ts)
  wingsAt: 250,
  rocketAt: 700,
  lowGravityAt: 1100,
  wingsFall: 0.6, // gravity factor while falling on wings
  lowGravity: 0.72, // gravity factor from lowGravityAt on, both ways
  rocketEvery: 7, // new, higher platforms per launch
  rocketBoost: 0.4, // s
  stageLift: 0.5, // s of lift on reaching a stage
  sideSpringFrom: 700, // px (70 m): free runs offer optional side springs once the eased opening (openingHeight) is behind
  sideSpringChance: 0.18, // per chain gap
  sideSpringW: 46, // narrower than any chain platform: the long precise drag is the price of a 3x jump
  // rest clouds are paced by time, not height: a fast climber covers 200 m in 9 s and would be stopped all the time
  restFirstAt: 2, // s: the next platform to appear (one screen up) becomes the first rest cloud
  restEvery: 15, // s of play after an answer until the next cloud appears one screen up
  restGapBelow: 150, // px under a cloud: with restGapAbove more than the highest jump (348 px in low gravity)
  restGapAbove: 200, // px over a cloud, the widest gap of the normal course
  restCalmAbove: 300, // px above a rest cloud kept clear of enemies, pickups and side springs
  restBoost: 0.6, // s of rocket boost after a right answer
  restGrace: 1.55, // s after a right answer where enemy contact cannot end the run (covers the 1.5 s no-steer window)
  restCameraLine: 0.56, // fraction of viewHeight where the rest cloud sits while resting
} as const;

/** Peak height of a normal bounce: v² / 2g ≈ 250.6 px. */
export const JUMP_HEIGHT = (TUNING.bounceVy * TUNING.bounceVy) / (2 * TUNING.gravity);

export type PlatformKind = 'static' | 'moving' | 'crumbling' | 'spring' | 'phantom' | 'rest';

export interface Platform {
  id: number;
  kind: PlatformKind;
  x: number; // center (updated each step for moving platforms)
  y: number; // top edge (world y-down: smaller = higher)
  w: number;
  baseX: number;
  amp: number; // 0 for non-moving
  speed: number; // rad/s
  phase: number;
  broken: boolean;
}

export interface Player {
  x: number;
  y: number; // center
  vy: number;
  prevX: number;
  prevY: number;
  boostT: number; // remaining jetpack time; 0 = normal physics
  graceT: number; // revive only: remaining time enemy contact can't end the run
  shield: boolean; // launched (spring, jetpack): enemies can't end the run until the top of the flight
}

export interface Pickup {
  id: number;
  x: number;
  y: number; // center (world y-down)
  taken: boolean;
}

export interface Enemy {
  id: number;
  x: number; // center (updated each step for patrol)
  y: number; // center (world y-down)
  baseX: number;
  amp: number; // 0 = static
  speed: number; // rad/s
  phase: number;
  dead: boolean;
}

export interface StompFx {
  x: number;
  y: number;
  bonus: number;
  combo: number;
}

export interface BreakFx {
  x: number;
  y: number; // top edge of the slab
  w: number;
}

export type SimEvent = 'bounce' | 'spring' | 'break' | 'boost' | 'transform' | 'rocket' | 'stomp' | 'rest' | 'gameover';

/** 0 plain, 1 wings, 2 wings and rocket, 3 rocket in low gravity. Only ever rises within a run. */
export type Stage = 0 | 1 | 2 | 3;

export interface World {
  player: Player;
  platforms: Platform[];
  pickups: Pickup[];
  enemies: Enemy[];
  combo: number;
  maxCombo: number;
  stompBonus: number;
  comboEndsAt: number;
  stompFx: StompFx[];
  breakFx: BreakFx[]; // crumbling slabs that broke during the last step
  cameraY: number; // world y of the viewport top
  prevCameraY: number;
  viewHeight: number;
  time: number;
  startY: number;
  maxAltitude: number; // px climbed
  over: boolean;
  killer: { x: number; y: number } | null; // the enemy that ended the run; null after a fall
  nextSpawnY: number; // y of the highest platform placed so far
  lastChain: Platform; // highest main-chain platform placed so far
  sideSprings: boolean; // free runs only: optional narrow springs opposite the chain's path
  rests: boolean; // rest-cloud trial (?mola), off by default
  resting: boolean; // true while perched on an unused rest cloud awaiting an answer
  activeRestId: number | null; // id of the one currently unused rest cloud in the world, if any
  activeRestY: number; // y of that unused cloud (kept even if culled far below)
  nextRestAt: number; // from this time on the next chain platform becomes a rest cloud (Infinity while one is waiting)
  calmZones: { top: number; bottom: number }[]; // [cloudY - 300, belowY] intervals kept free of enemies, pickups and side springs
  stage: Stage;
  charge: number; // platforms counted toward the next rocket launch
  chargeY: number; // height of the last counted platform; only higher ones count
  idSeq: number;
  events: SimEvent[]; // emitted during the last step
}
