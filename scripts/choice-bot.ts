/**
 * Headless jump-choice report. Plays the real sim with simple bot policies and measures,
 * per jump, whether the player faces a real choice between a safe landing and a
 * skill-demanding advantage (spring, stomp, jetpack). Dev tool only, never shipped.
 *
 *   pnpm exec vite build --ssr scripts/choice-bot.ts --outDir /tmp/x && node /tmp/x/choice-bot.js [seeds] [out.json]
 */
import { mulberry32, type Rng } from '../src/core/rng';
import { createWorld, step, shortestWrapDelta } from '../src/game/sim';
import { JUMP_HEIGHT, TUNING, type Platform, type World } from '../src/game/types';

const VIEW_H = 870; // iPhone 17 logical height at 400 px width
const R = TUNING.playerR;

type Policy = 'safe' | 'greedy' | 'skilled' | 'noisy' | 'idle';
type Kind = 'safe' | 'reward' | 'risky';

interface Option {
  kind: Kind;
  what: string; // platform kind, 'enemy' or 'pickup'
  x: number;
  y: number; // landing/target top y (world)
  dx: number; // absolute horizontal distance to cover from the jump start
  gain: number; // px of altitude the landing itself is worth (bounce height for springs/stomps)
  ref: Platform | { id: number } | null;
}

function wrapDist(a: number, b: number): number {
  const d = Math.abs(a - b) % TUNING.viewWidth;
  return Math.min(d, TUNING.viewWidth - d);
}

/** Every landing the player could aim for from a jump that starts at `foot` with upward speed `vy`. */
export function optionsFrom(w: World, x: number, foot: number, vy: number): Option[] {
  const apexFoot = foot - (vy * vy) / (2 * TUNING.gravity);
  const opts: Option[] = [];
  for (const p of w.platforms) {
    if (p.broken || p.y >= foot - 4 || p.y < apexFoot + 6) continue; // must be above the start, below the apex
    const dx = wrapDist(x, p.x);
    let kind: Kind = 'safe';
    let gain = JUMP_HEIGHT;
    if (p.kind === 'spring') { kind = 'reward'; gain = JUMP_HEIGHT * TUNING.springMultiplier ** 2; }
    else if (p.kind === 'phantom' || p.kind === 'crumbling') kind = 'risky';
    opts.push({ kind, what: p.kind, x: p.x, y: p.y, dx, gain: foot - p.y + gain, ref: p });
  }
  for (const e of w.enemies) {
    if (e.dead) continue;
    const top = e.y - TUNING.enemyR;
    if (top >= foot - 4 || top < apexFoot + 6) continue;
    const gain = (TUNING.stompVy * TUNING.stompVy) / (2 * TUNING.gravity) + TUNING.stompBonus * 10;
    opts.push({ kind: 'reward', what: 'enemy', x: e.x, y: top, dx: wrapDist(x, e.x), gain: foot - top + gain, ref: e });
  }
  for (const pk of w.pickups) {
    if (pk.taken || pk.y >= foot || pk.y < apexFoot) continue;
    opts.push({ kind: 'reward', what: 'pickup', x: pk.x, y: pk.y, dx: wrapDist(x, pk.x), gain: foot - pk.y + 1700, ref: pk });
  }
  return opts;
}

/** Skill cost: how far the finger must travel, relative to how forgiving the target is. */
function cost(o: Option): number {
  const width = o.what === 'enemy' ? 2 * (R + TUNING.enemyR) : o.what === 'pickup' ? 2 * (R + TUNING.pickupR) : 68 + 1.4 * R;
  const timing = o.what === 'moving' || o.what === 'phantom' ? 1.5 : o.what === 'enemy' ? 1 : 0;
  return o.dx / width + timing;
}

function bestSafe(opts: Option[]): Option | null {
  // a comfortable climber: highest safe landing within an easy reach, else the easiest safe one
  const safe = opts.filter((o) => o.kind === 'safe');
  const easy = safe.filter((o) => o.dx <= 130);
  const pool = easy.length ? easy : safe;
  if (!pool.length) return null;
  return pool.reduce((a, b) => (b.gain - b.dx * 0.5 > a.gain - a.dx * 0.5 ? b : a));
}

function bestReward(opts: Option[]): Option | null {
  const rewards = opts.filter((o) => o.kind === 'reward');
  if (!rewards.length) return null;
  return rewards.reduce((a, b) => (b.gain - b.dx > a.gain - a.dx ? b : a));
}

interface Jump {
  t: number;
  alt: number;
  options: number;
  safe: boolean;
  reward: boolean;
  choice: boolean; // a reward exists that costs more skill than the best safe landing
  rewardWhat: string | null;
}

interface RunResult {
  seed: number;
  policy: Policy;
  mode: 'free' | 'daily';
  died: boolean;
  diedAt: number;
  cause: string;
  m60: number;
  m180: number;
  meters: number;
  stomps: number;
  springs: number;
  jumps: Jump[];
}

const meters = (w: World) => Math.floor(w.maxAltitude / 10) + w.stompBonus;

/** One run of up to `seconds` with a bot. `err` draws human-like aim error. */
export function playRun(seed: number, policy: Policy, mode: 'free' | 'daily', seconds = 240): RunResult {
  const rng: Rng = mulberry32(seed);
  const err = mulberry32(seed ^ 0x5bd1e995);
  const w = createWorld(rng, VIEW_H, mode === 'free');
  let target = TUNING.viewWidth / 2;
  let aim: Option | null = null;
  let aimErr = 0;
  let m60 = -1, m180 = -1, stomps = 0, springs = 0, cause = '';
  const jumps: Jump[] = [];

  const decide = (foot: number, vy: number) => {
    const opts = optionsFrom(w, w.player.x, foot, vy);
    const s = bestSafe(opts);
    const r = bestReward(opts);
    const choice = !!(s && r && cost(r) > cost(s) + 0.25);
    jumps.push({ t: w.time, alt: w.maxAltitude, options: opts.length, safe: !!s, reward: !!r, choice, rewardWhat: r?.what ?? null });
    if (policy === 'idle') { aim = null; return; }
    const any = opts.length ? opts.reduce((a, b) => (cost(b) < cost(a) ? b : a)) : null;
    const takesRewards = policy === 'greedy' || policy === 'skilled' || policy === 'noisy';
    aim = takesRewards && r ? r : s ?? r ?? any;
    // aim error grows with the distance the finger travels (one-thumb relative drag)
    const skill = policy === 'skilled' ? 0.5 : policy === 'noisy' ? 2 : 1;
    const sd = aim ? (4 + 0.1 * aim.dx) * skill : 0;
    aimErr = (err() + err() + err() - 1.5) * 2 * sd;
  };

  decide(w.player.y + R, Math.abs(w.player.vy));
  const steps = Math.round(seconds / TUNING.dt);
  for (let i = 0; i < steps && !w.over; i++) {
    const p = w.player;
    const foot = p.y + R;
    // missed the aim (or it broke): re-aim at the easiest platform still below, like a player catching a fall
    const bottom = w.cameraY + w.viewHeight;
    const alive = (o: Option) => {
      const ref = o.ref as (Platform & { dead?: boolean; taken?: boolean }) | null;
      if (!ref) return false;
      if ('kind' in ref) return w.platforms.includes(ref) && !ref.broken;
      return !(ref.dead || ref.taken);
    };
    if (policy !== 'idle' && p.vy > 0 && (!aim || aim.y < foot - 2 || aim.y > bottom || !alive(aim))) {
      let best: Platform | null = null;
      for (const q of w.platforms) {
        if (q.broken || q.y < foot || q.y > bottom) continue;
        if (!best || wrapDist(p.x, q.x) + (q.y - foot) * 0.2 < wrapDist(p.x, best.x) + (best.y - foot) * 0.2) best = q;
      }
      if (best) { aim = { kind: 'safe', what: best.kind, x: best.x, y: best.y, dx: wrapDist(p.x, best.x), gain: 0, ref: best }; aimErr = 0; }
    }
    if (aim) {
      const ref = aim.ref as { x?: number } | null;
      const ax = ref && typeof ref.x === 'number' ? ref.x : aim.x;
      // relative drag: the bot's finger moves the target; a thumb closes the gap over a few frames
      target += shortestWrapDelta(target, ax + aimErr) * 0.35;
    }
    // keep the body clear of enemies: never cross an enemy's column while level with it, rise beside
    // the one we want to stomp and only slide over it once the feet are above its top
    for (const e of w.enemies) {
      if (e.dead) continue;
      const clear = R + TUNING.enemyR + 10;
      const above = foot < e.y - TUNING.enemyR - 2;
      if (aim && aim.ref === e && above) continue; // stomp approach
      const dy = e.y - p.y; // + = enemy below
      const look = Math.abs(p.vy) * 0.12 + 12; // ~7 frames ahead: steering settles in about 3
      const soon = p.vy < 0 ? dy < clear && dy > -clear - look : dy > -clear && dy < clear + look;
      if (!soon) continue;
      const here = shortestWrapDelta(e.x, p.x);
      const side = here >= 0 ? 1 : -1;
      const there = shortestWrapDelta(e.x, target);
      if (Math.abs(here) < clear || Math.sign(there) !== side || Math.abs(there) < clear) target = e.x + side * clear;
    }
    step(w, target, rng);
    for (const e of w.events) {
      if (e === 'gameover' && process.env.TRACE) console.error(JSON.stringify({ seed, t: +w.time.toFixed(2), px: +p.x.toFixed(0), foot: +(p.y + R).toFixed(0), bottom: +(w.cameraY + w.viewHeight).toFixed(0), target: +target.toFixed(0), aim: aim && { what: aim.what, x: +aim.x.toFixed(0), y: +aim.y.toFixed(0), err: +aimErr.toFixed(0) }, below: w.platforms.filter((q) => q.y > p.y).map((q) => [q.kind, +q.x.toFixed(0), +q.y.toFixed(0), q.broken]) }));
      if (e === 'gameover') {
        if (w.player.y - R > w.cameraY + w.viewHeight) cause = `fall:${aim?.what ?? 'none'}`;
        else {
          const hit = w.enemies.find((q) => !q.dead && wrapDist(q.x, p.x) ** 2 + (q.y - p.y) ** 2 <= (R + TUNING.enemyR) ** 2);
          const rung = hit && hit.id >= 1_000_000 ? 'rung' : 'enemy';
          const aiming = aim?.what === 'enemy' ? (aim.ref === hit ? 'aimed-it' : 'aimed-other') : 'not-aiming';
          cause = `${rung}:${p.vy < 0 ? 'rising' : 'falling'}:${aiming}`;
        }
      }
      if (e === 'stomp') stomps++;
      if (e === 'spring') springs++;
      if (e === 'bounce' || e === 'spring' || e === 'break' || e === 'stomp') {
        decide(w.player.y + R, Math.abs(w.player.vy));
      }
    }
    if (m60 < 0 && w.time >= 60) m60 = meters(w);
    if (m180 < 0 && w.time >= 180) m180 = meters(w);
  }
  return {
    seed, policy, mode, died: w.over, diedAt: w.over ? w.time : -1, cause,
    m60: m60 < 0 ? meters(w) : m60, m180: m180 < 0 ? meters(w) : m180, meters: meters(w), stomps, springs, jumps,
  };
}

function summarize(runs: RunResult[], keep: (j: Jump) => boolean) {
  const js = runs.flatMap((r) => r.jumps.filter(keep));
  const n = js.length || 1;
  const byWhat: Record<string, number> = {};
  for (const j of js) if (j.choice && j.rewardWhat) byWhat[j.rewardWhat] = (byWhat[j.rewardWhat] ?? 0) + 1;
  return {
    jumps: js.length,
    optionsPerJump: +(js.reduce((a, j) => a + j.options, 0) / n).toFixed(2),
    rewardReachable: +(js.filter((j) => j.reward).length / n).toFixed(3),
    choiceRate: +(js.filter((j) => j.choice).length / n).toFixed(3),
    choicesByReward: byWhat,
  };
}

function policyStats(runs: RunResult[]) {
  const n = runs.length;
  const avg = (f: (r: RunResult) => number) => +(runs.reduce((a, r) => a + f(r), 0) / n).toFixed(1);
  const deaths = runs.filter((r) => r.died);
  return {
    runs: n,
    deathRate60: +(runs.filter((r) => r.died && r.diedAt < 60).length / n).toFixed(3),
    deathRate240: +(deaths.length / n).toFixed(3),
    firstLandingFail: +(runs.filter((r) => r.died && r.diedAt < 3).length / n).toFixed(3),
    m60: avg((r) => r.m60),
    medianFinal: [...runs].map((r) => r.meters).sort((a, b) => a - b)[Math.floor(n / 2)],
    m180: avg((r) => r.m180),
    secondsTo300m: avg((r) => { const j = r.jumps.find((x) => x.alt >= 3000); return j ? j.t : 240; }),
    stompsPerRun: avg((r) => r.stomps),
    springsPerRun: avg((r) => r.springs),
    causes: runs.reduce((a, r) => { if (r.died) a[r.cause] = (a[r.cause] ?? 0) + 1; return a; }, {} as Record<string, number>),
  };
}

export function report(seeds: number) {
  const out: Record<string, unknown> = {};
  for (const mode of ['free', 'daily'] as const) {
    const res: Record<string, RunResult[]> = {};
    for (const policy of ['safe', 'greedy', 'skilled', 'noisy'] as const) {
      res[policy] = [];
      for (let s = 1; s <= seeds; s++) res[policy].push(playRun(s * 7919 + (mode === 'daily' ? 1 : 0), policy, mode));
    }
    out[mode] = {
      choices: {
        first60s: summarize(res.safe!, (j) => j.t < 60),
        later60to240s: summarize(res.safe!, (j) => j.t >= 60),
        alt0to300m: summarize(res.safe!, (j) => j.alt < 3000),
        alt300to1000m: summarize(res.safe!, (j) => j.alt >= 3000 && j.alt < 10000),
        alt1000mUp: summarize(res.safe!, (j) => j.alt >= 10000),
      },
      safe: policyStats(res.safe!),
      greedy: policyStats(res.greedy!),
      skilled: policyStats(res.skilled!),
      noisy: policyStats(res.noisy!),
    };
  }
  return out;
}

const argSeeds = Number(process.argv[2] ?? 200);
const r = report(argSeeds);
const outPath = process.argv[3];
if (outPath) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(outPath, JSON.stringify(r, null, 2));
}
console.log(JSON.stringify(r, null, 2));
