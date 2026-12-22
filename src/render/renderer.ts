import { TUNING, type Platform, type World } from '../game/types';
import { phantomVisible, metersOf } from '../game/sim';
import { particleAt, easeOutPulse, shakeOffset, ballScale, landingFoot, LAND_SQUASH, type Particle } from './fx';
import { createActors, type PlayerPose } from './actors';
import { createScenery } from './scenery';
import { INK, moodOf, popIn } from './look';

const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';

export interface RecordLine {
  meters: number;
  label: string;
}

export type BurstKind = 'dust' | 'spring' | 'break' | 'boost' | 'stomp' | 'transform';

export function createRenderer(canvas: HTMLCanvasElement): {
  resize(): void;
  draw(world: World, alpha?: number): void;
  viewHeight(): number;
  addPop(x: number, y: number, bonus: number, combo: number, time: number): void;
  burst(x: number, y: number, kind: BurstKind, time: number): void;
  crumble(x: number, y: number, w: number, time: number): void;
  shake(amp: number, time: number): void;
  /** Heights to beat in this run, in on-screen meters; a passed one disappears. */
  setRecordLines(lines: RecordLine[]): void;
} {
  const ctx = canvas.getContext('2d')!;
  let viewH = 700;
  let cssW = 400;
  let cssH = 700;
  const pops: { x: number; y: number; bonus: number; combo: number; spawnTime: number }[] = [];
  const particles: Particle[] = [];
  const MAX_PARTICLES = 120;
  let prevPlayerVy = 0;
  let landPulseTime = -1;
  let landFoot: number | null = null; // foot height of the last landing, when the renderer saw its step
  // crumbling slabs that just broke: a renderer-owned drop-fade, fed by the 'break' event
  // (the sim removes the platform the same step, so it can't come from world.platforms).
  const crumbles: { x: number; y: number; w: number; spawnTime: number }[] = [];
  const CRUMBLE_DUR = 0.35;
  const SHAKE_MAX = 6; // world units — hard cap so it never disorients
  let shakeAmp = 0;
  let shakeStart = -1;
  let lastDrawTime = 0;
  let recordLines: RecordLine[] = [];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scenery = createScenery(ctx, still);
  const actors = createActors(ctx);
  // cosmetic memory of the last contact: which platform dips, which coil kicks, who smiles
  let hitX = 0;
  let hitY = 0;
  let hitTime = -9;
  let joyTime = -9;
  let transformTime = -9;
  let face: 1 | -1 = 1;
  const flats: { x: number; y: number; spawnTime: number }[] = []; // stomped enemies, falling flat

  function resize(): void {
    const parent = canvas.parentElement!;
    // a hidden page or frame has no size: 0/0 would turn the camera into NaN for good
    if (parent.clientWidth === 0 || parent.clientHeight === 0) return;
    cssW = Math.min(parent.clientWidth, (parent.clientHeight * 9) / 16);
    cssH = parent.clientHeight;
    viewH = (TUNING.viewWidth * cssH) / cssW;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform((cssW * dpr) / TUNING.viewWidth, 0, 0, (cssW * dpr) / TUNING.viewWidth, 0, 0);
  }

  function burst(x: number, y: number, kind: BurstKind, time: number): void {
    const spec = {
      dust: { n: 5, spread: 55, up: -35, g: 420, colors: ['rgba(255,255,255,0.9)'] },
      spring: { n: 8, spread: 85, up: -130, g: 520, colors: ['#ffd23e', 'rgba(255,255,255,0.85)'] },
      break: { n: 8, spread: 80, up: -45, g: 720, colors: ['#d39a5c', '#8a5a30'] },
      boost: { n: 10, spread: 70, up: -70, g: 320, colors: ['#ff9f43', '#ffd23e'] },
      stomp: { n: 10, spread: 130, up: -85, g: 620, colors: ['#ffffff', '#ffd23e'] },
      transform: { n: 18, spread: 280, up: TUNING.boostVy * 0.7, g: 1500, // flies along with the lift
        colors: ['#ffffff', '#ffe14a', '#ff4f45', '#4aa3f5'] },
    }[kind];
    if (kind === 'stomp') flats.push({ x, y, spawnTime: time });
    if (kind === 'stomp' || kind === 'spring' || kind === 'transform') joyTime = time;
    if (kind === 'transform') transformTime = time;
    if (kind === 'dust' || kind === 'spring') {
      hitX = x;
      hitY = y;
      hitTime = time;
    }
    for (let i = 0; i < spec.n; i++) {
      // deterministic pseudo-spread from index+time (cosmetic, no Math.random → replays match)
      const ang = (i / spec.n) * Math.PI * 2 + time * 2.7;
      const sp = spec.spread * (0.45 + (((i * 37) % 10) / 10) * 0.55);
      if (particles.length >= MAX_PARTICLES) particles.shift();
      particles.push({
        x0: x,
        y0: y,
        vx: Math.cos(ang) * sp,
        vy: spec.up - Math.abs(Math.sin(ang)) * sp * 0.5,
        spawnTime: time,
        life: 0.45 + (((i * 13) % 5) / 10),
        size: 2.5 + (((i * 7) % 3) * 0.6),
        color: spec.colors[i % spec.colors.length]!,
        gravity: spec.g,
      });
    }
  }

  function crumble(x: number, y: number, w: number, time: number): void {
    if (crumbles.length >= 24) crumbles.shift();
    crumbles.push({ x, y, w, spawnTime: time });
  }

  /** Phantoms fade in and out around their solid window. */
  function phantomAlpha(p: Platform, time: number): number {
    if (p.kind !== 'phantom') return 1;
    if (!phantomVisible(p, time)) return 0;
    const cycle = TUNING.phantomOn + TUNING.phantomOff;
    const tt = (((time + p.phase) % cycle) + cycle) % cycle;
    return Math.max(0.18, Math.min(1, tt / 0.25, (TUNING.phantomOn - tt) / 0.25));
  }

  /** A row of loose dots across the whole view under a dark tag: nothing like a platform, readable on any sky. */
  function drawRecordLine(label: string, y: number): void {
    ctx.lineCap = 'round';
    ctx.setLineDash([0.1, 13]);
    ctx.beginPath();
    ctx.moveTo(6, y);
    ctx.lineTo(TUNING.viewWidth, y);
    ctx.strokeStyle = 'rgba(29, 33, 72, 0.6)';
    ctx.lineWidth = 5.4;
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = 'butt';
    ctx.textAlign = 'left';
    ctx.font = `800 13px ${FONT}`;
    ctx.fillStyle = 'rgba(29, 33, 72, 0.86)';
    ctx.beginPath();
    ctx.roundRect(-8, y - 25, ctx.measureText(label).width + 26, 19, [0, 9, 9, 0]);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(label, 9, y - 11);
  }

  function draw(world: World, alpha = 1): void {
    // sim time restarts with each run: drop effects timed on the previous run's clock, or they
    // would replay when the new run reaches the same second
    if (world.time < lastDrawTime) {
      shakeStart = -1;
      landPulseTime = -1;
      landFoot = null;
      hitTime = joyTime = transformTime = -9;
    }
    lastDrawTime = world.time;
    let sdx = 0;
    let sdy = 0;
    if (shakeStart >= 0) {
      const o = shakeOffset(shakeAmp, world.time - shakeStart);
      sdx = o.dx;
      sdy = o.dy;
    }
    ctx.save();
    ctx.translate(sdx, sdy);

    const camY = world.prevCameraY + (world.cameraY - world.prevCameraY) * alpha;

    scenery({ camY, meters: metersOf(world), altitude: world.maxAltitude, time: world.time, viewH });

    for (const line of recordLines) {
      // stomp points count toward the score, so each one brings the line closer
      const y = world.startY - (line.meters - world.stompBonus) * 10 - camY;
      if (metersOf(world) >= line.meters || y < 0 || y > viewH) continue;
      drawRecordLine(line.label, y);
    }

    const w = TUNING.viewWidth;
    const footNow = world.player.y + TUNING.playerR;
    const since = world.time - hitTime;
    const wobble = !still && since >= 0 && since < 0.45 ? Math.sin(since * 22) * (1 - since / 0.45) : 0;
    for (const p of world.platforms) {
      // sim.ts culls a broken platform in the step that breaks it; its fall is drawn from the 'break' event
      const pad = p.kind === 'rest' ? 72 : 10;
      if (p.broken || p.y - camY > viewH + pad || p.y - camY < -(p.kind === 'rest' ? 72 : 40)) continue;
      const a = phantomAlpha(p, world.time);
      if (a <= 0) continue;
      ctx.globalAlpha = a;
      const hit = p.kind !== 'rest' && Math.abs(p.y - hitY) < 1 && Math.abs(p.x - hitX) < p.w;
      const above = Math.abs(p.x - world.player.x) < p.w / 2 + 12 && footNow <= p.y + 1;
      actors.platform(p, p.y - camY + (hit ? wobble * 4 : 0), above ? p.y - footNow : 99, hit ? Math.max(0, wobble) : 0);
    }
    ctx.globalAlpha = 1;

    // crumble drop-fade: the two halves of a slab that just broke tip apart and fall over CRUMBLE_DUR, then is culled
    for (let i = crumbles.length - 1; i >= 0; i--) {
      const cr = crumbles[i]!;
      const age = world.time - cr.spawnTime;
      if (age < 0 || age > CRUMBLE_DUR) {
        crumbles.splice(i, 1);
        continue;
      }
      const t = age / CRUMBLE_DUR;
      ctx.globalAlpha = 1 - t * t;
      actors.rubble(cr.x, cr.y - camY, cr.w, t);
      ctx.globalAlpha = 1;
    }

    for (const pk of world.pickups) {
      const y = pk.y - camY;
      if (!pk.taken && y > -40 && y < viewH + 40) actors.pickup(pk.x, y + (still ? 0 : Math.sin(world.time * 4 + pk.id) * 2));
    }

    for (const e of world.enemies) {
      const ey = e.y - camY;
      if (e.dead || ey > viewH + 30 || ey < -30) continue;
      const look = Math.max(-1, Math.min(1, (world.player.x - e.x) / 80));
      for (const ox of [0, -w, w]) {
        if (e.x + ox > -24 && e.x + ox < w + 24) actors.enemy(e.x + ox, ey, look, 0);
      }
    }
    for (let i = flats.length - 1; i >= 0; i--) {
      const f = flats[i]!;
      const t = (world.time - f.spawnTime) / 0.4;
      if (t < 0 || t > 1) flats.splice(i, 1);
      else actors.enemy(((f.x % w) + w) % w, f.y - camY + t * t * 90, 0, 1, 1 - t * t);
    }

    // what ended the run: ring it while the game-over poster waits
    if (world.killer) {
      for (const ox of [0, -w, w]) {
        ctx.beginPath();
        ctx.arc(world.killer.x + ox, world.killer.y - camY, TUNING.enemyR + 13, 0, Math.PI * 2);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 9;
        ctx.stroke();
        ctx.strokeStyle = '#ffe14a';
        ctx.lineWidth = 4.6;
        ctx.stroke();
      }
    }

    const rawDx = world.player.x - world.player.prevX;
    const dx = ((rawDx + w * 1.5) % w) - w / 2;
    const px = (((world.player.prevX + dx * alpha) % w) + w) % w;
    const py = world.player.prevY + (world.player.y - world.player.prevY) * alpha;
    // a landing step: remember where the feet touched, so the splat is drawn on the platform
    const landedNow = world.events.some((e) => e === 'bounce' || e === 'spring' || e === 'break' || e === 'stomp');
    if (landedNow && landPulseTime !== world.time) {
      landPulseTime = world.time;
      landFoot = world.player.y + TUNING.playerR;
    } else if (prevPlayerVy > 0 && world.player.vy < 0 && landPulseTime !== world.time) {
      // the landing step was skipped by a multi-step frame: splat without pinning
      landPulseTime = world.time;
      landFoot = null;
    }
    prevPlayerVy = world.player.vy;
    const renderTime = world.time - (1 - alpha) * TUNING.dt;
    const { vy, boostT, graceT, shield } = world.player;
    // landing squash, timed on the interpolated clock so it starts on the frame that reaches the platform
    const pulse = !world.resting && landPulseTime >= 0 ? easeOutPulse(renderTime - landPulseTime, LAND_SQUASH) : 0;
    const { sx, sy } = ballScale(vy, pulse);
    // scale from the feet, so the squashed ball sits on the platform instead of shrinking off it
    const foot = landingFoot(py + TUNING.playerR, landFoot, pulse) - camY;
    if (Math.abs(dx) > 0.8) face = dx > 0 ? 1 : -1;
    const sinceTransform = world.time - transformTime;
    const pose: PlayerPose = {
      sx, sy, vy, dx, face, time: renderTime, still,
      blink: world.time % 3.5 < 0.12,
      mood: moodOf({ over: world.over, vy, sinceJoy: world.time - joyTime }),
      stage: world.stage,
      charge: world.charge,
      // the lift that comes with the wings has no rocket yet
      boosting: boostT > 0 && !(world.stage === 1 && sinceTransform >= 0 && sinceTransform < TUNING.stageLift + 0.1),
      shielded: (shield || graceT > 0) && boostT === 0,
      gear: popIn(sinceTransform, still),
    };
    // only springs, stomps and rockets leave a streak: it marks the big jumps, not every hop
    const fast = still ? 0 : Math.min(1, Math.max(0, (-vy - 1080) / 500));
    for (const ox of [0, -w, w]) {
      const x = px + ox;
      if (x < -44 || x > w + 44) continue;
      if (sinceTransform >= 0 && sinceTransform < 0.6) actors.star(x, foot - TUNING.playerR, sinceTransform / 0.6, still);
      if (fast > 0) {
        ctx.globalAlpha = 0.34 * fast;
        ctx.fillStyle = '#fff6cf';
        ctx.beginPath();
        ctx.moveTo(x - 12, foot - 10);
        ctx.quadraticCurveTo(x - dx * 2, foot + 60 + 90 * fast, x + 12, foot - 10);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      actors.player(x, foot, pose);
    }

    const POP_DURATION = 0.8;
    ctx.textAlign = 'center';
    for (let i = pops.length - 1; i >= 0; i--) {
      const pop = pops[i]!;
      const age = world.time - pop.spawnTime;
      if (age < 0 || age > POP_DURATION) {
        pops.splice(i, 1);
        continue;
      }
      const t = age / POP_DURATION;
      const px = (((pop.x % TUNING.viewWidth) + TUNING.viewWidth) % TUNING.viewWidth);
      const py = pop.y - camY - t * 26; // rise
      ctx.globalAlpha = 1 - t;
      const text = `+${pop.bonus}${pop.combo >= 2 ? ` ×${pop.combo}` : ''}`;
      ctx.font = `900 ${17 + Math.min(pop.combo, 6) * 2}px ${FONT}`;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.strokeText(text, px, py);
      ctx.fillStyle = pop.combo >= 3 ? '#ffe14a' : '#fff';
      ctx.fillText(text, px, py);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    const pw = TUNING.viewWidth;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]!;
      const s = particleAt(p, world.time);
      if (s.dead) {
        particles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(((s.x % pw) + pw) % pw, s.y - camY, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  function shake(amp: number, time: number): void {
    if (still) return;
    shakeAmp = Math.min(SHAKE_MAX, amp);
    shakeStart = time;
  }

  return {
    resize,
    draw,
    viewHeight: () => viewH,
    addPop(x: number, y: number, bonus: number, combo: number, time: number): void {
      pops.push({ x, y, bonus, combo, spawnTime: time });
    },
    burst,
    crumble,
    shake,
    setRecordLines(lines) {
      recordLines = lines;
    },
  };
}
