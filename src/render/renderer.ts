import { TUNING, type Platform, type World } from '../game/types';
import { phantomVisible, metersOf } from '../game/sim';
import { ZONES, zoneIndexAt, zoneProgress } from '../game/zones';
import { particleAt, easeOutPulse, platformPalette, shakeOffset, ballScale, landingFoot, LAND_SQUASH, type Particle } from './fx';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function skyAt(altitude: number): { top: string; bottom: string; stars: number } {
  const meters = altitude / 10;
  const i = zoneIndexAt(meters);
  const lo = ZONES[i]!;
  const hi = ZONES[Math.min(i + 1, ZONES.length - 1)]!;
  const t = zoneProgress(meters);
  const c = (a: [number, number, number], b: [number, number, number]) =>
    `rgb(${lerp(a[0], b[0], t) | 0},${lerp(a[1], b[1], t) | 0},${lerp(a[2], b[2], t) | 0})`;
  return { top: c(lo.top, hi.top), bottom: c(lo.bottom, hi.bottom), stars: Math.min(1, Math.max(0, (meters - 700) / 1000)) };
}

const PLATFORM_COLORS: Record<Platform['kind'], string> = {
  static: '#7ee08a',
  moving: '#6db7ff',
  crumbling: '#c9a06b',
  spring: '#7ee08a',
  phantom: '#e08ad0',
};

export interface RecordLine {
  meters: number;
  label: string;
}

export function createRenderer(canvas: HTMLCanvasElement): {
  resize(): void;
  draw(world: World, alpha?: number): void;
  viewHeight(): number;
  addPop(x: number, y: number, bonus: number, combo: number, time: number): void;
  burst(x: number, y: number, kind: 'dust' | 'spring' | 'break' | 'boost' | 'stomp', time: number): void;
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

  function burst(x: number, y: number, kind: 'dust' | 'spring' | 'break' | 'boost' | 'stomp', time: number): void {
    const spec = {
      dust: { n: 5, spread: 55, up: -35, g: 420, colors: ['rgba(255,255,255,0.75)'] },
      spring: { n: 8, spread: 85, up: -130, g: 520, colors: ['#ffd23e', 'rgba(255,255,255,0.85)'] },
      break: { n: 8, spread: 80, up: -45, g: 720, colors: ['#c9a06b', '#a8814f'] },
      boost: { n: 10, spread: 70, up: -70, g: 320, colors: ['#ff9f43', '#ffd23e'] },
      stomp: { n: 10, spread: 130, up: -85, g: 620, colors: ['#ffffff', '#ffd23e'] },
    }[kind];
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

  function drawDecor(world: World, camY: number): void {
    // soft drifting clouds low in the climb; fade out by the higher zones
    const zi = zoneIndexAt(world.maxAltitude / 10);
    const cloudiness = Math.max(0, 1 - zi / 4);
    if (cloudiness <= 0.02) return;
    ctx.fillStyle = `rgba(255,255,255,${0.1 * cloudiness})`;
    for (let i = 0; i < 6; i++) {
      const cx = (i * 137) % TUNING.viewWidth;
      const cy = ((((i * 271) % 1200) - ((camY * 0.3) % 1200)) + 1200) % 1200;
      if (cy > viewH + 40) continue;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 26, 12, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 18, cy + 4, 18, 10, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 16, cy + 3, 15, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlatform(p: Platform, camY: number, time: number, zTop: readonly [number, number, number]): void {
    // sim.ts culls broken platforms in the same step() that sets broken=true, so this never
    // renders a broken slab — the crumble drop-fade is drawn separately from the 'break' event
    // (renderer.crumble / drawCrumbles), which does NOT need the platform to survive.
    if (p.broken) return;
    const y = p.y - camY;

    let alpha = 1;
    if (p.kind === 'phantom') {
      const cycle = TUNING.phantomOn + TUNING.phantomOff;
      const tt = (((time + p.phase) % cycle) + cycle) % cycle;
      const a = phantomVisible(p, time) ? Math.min(1, tt / 0.25, (TUNING.phantomOn - tt) / 0.25) : 0;
      if (a <= 0) return;
      alpha = Math.max(0.18, a);
    }
    ctx.globalAlpha = alpha;

    const pal = platformPalette(zTop, p.kind);
    const left = p.x - p.w / 2;
    const h = TUNING.platformH;
    // body
    ctx.fillStyle = pal.body;
    ctx.beginPath();
    ctx.roundRect(left, y, p.w, h, 7);
    ctx.fill();
    // bottom edge (dimensional shadow)
    ctx.fillStyle = pal.edge;
    ctx.beginPath();
    ctx.roundRect(left, y + h - 3, p.w, 3, 3);
    ctx.fill();
    // top highlight band
    ctx.fillStyle = pal.top;
    ctx.beginPath();
    ctx.roundRect(left + 2, y + 1.5, p.w - 4, 2.5, 2);
    ctx.fill();

    if (p.kind === 'spring') {
      ctx.strokeStyle = '#ffd23e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - 8, y - 2);
      ctx.lineTo(p.x - 3, y - 8);
      ctx.lineTo(p.x + 3, y - 2);
      ctx.lineTo(p.x + 8, y - 8);
      ctx.stroke();
    } else if (p.kind === 'crumbling') {
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x - 8, y + 2);
      ctx.lineTo(p.x - 2, y + h - 3);
      ctx.lineTo(p.x + 5, y + 4);
      ctx.stroke();
    } else if (p.kind === 'moving') {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.moveTo(p.x - 5, y + h / 2);
      ctx.lineTo(p.x - 1, y + h / 2 - 3);
      ctx.lineTo(p.x - 1, y + h / 2 + 3);
      ctx.moveTo(p.x + 5, y + h / 2);
      ctx.lineTo(p.x + 1, y + h / 2 - 3);
      ctx.lineTo(p.x + 1, y + h / 2 + 3);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** Wings and rocket, behind the ball. (x, y) is the drawn center. */
  function drawGear(world: World, x: number, y: number, renderTime: number): void {
    const r = TUNING.playerR;
    const { stage, charge } = world;
    const boosting = world.player.boostT > 0;
    if (stage === 1 || stage === 2) {
      // spread and gently beating while gliding down, swept back on the way up
      const lift = world.player.vy > 0 ? -9 + Math.sin(renderTime * 14) * 3 : 8;
      for (const side of [-1, 1]) {
        const root = x + side * r * 0.6;
        const tip = x + side * (r + 17);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = 'rgba(28, 28, 40, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(root, y - 5);
        ctx.quadraticCurveTo(x + side * (r + 6), y - 8 + lift, tip, y + lift);
        ctx.quadraticCurveTo(x + side * (r + 9), y + 5 + lift * 0.4, x + side * (r + 7), y + 5 + lift * 0.4);
        ctx.quadraticCurveTo(x + side * (r + 2), y + 9, root, y + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    if (stage >= 2) {
      for (const side of [-1, 1]) {
        const cx = x + side * (r + 1);
        const flame = boosting ? 16 + Math.sin(renderTime * 60) * 4 : 0;
        if (flame > 0) {
          ctx.fillStyle = '#ff9f43';
          ctx.beginPath();
          ctx.moveTo(cx - 4, y + r);
          ctx.lineTo(cx + 4, y + r);
          ctx.lineTo(cx, y + r + flame);
          ctx.fill();
        }
        ctx.fillStyle = '#e4e9f5';
        ctx.beginPath();
        ctx.roundRect(cx - 5, y - 6, 10, r + 4, 2);
        ctx.fill();
        ctx.fillStyle = '#ff5a6e'; // nose and fin
        ctx.beginPath();
        ctx.moveTo(cx - 5, y - 6);
        ctx.quadraticCurveTo(cx - 3, y - 13, cx, y - 16);
        ctx.quadraticCurveTo(cx + 3, y - 13, cx + 5, y - 6);
        ctx.closePath();
        ctx.moveTo(cx + side * 5, y + 4);
        ctx.lineTo(cx + side * 10, y + r + 1);
        ctx.lineTo(cx + side * 5, y + r - 2);
        ctx.closePath();
        ctx.fill();
      }
      // charge gauge: one light per counted platform, over the head
      for (let i = 0; i < TUNING.rocketEvery; i++) {
        const a = Math.PI * (1.18 + (i / (TUNING.rocketEvery - 1)) * 0.64);
        const lit = boosting || i < charge;
        ctx.fillStyle = lit ? '#ffd23e' : 'rgba(255, 255, 255, 0.35)';
        ctx.strokeStyle = 'rgba(28, 28, 40, 0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * (r + 14), y + Math.sin(a) * (r + 14), lit ? 3.4 : 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  function drawPlayer(world: World, camY: number, px: number, py: number, time: number, renderTime: number): void {
    const r = TUNING.playerR;
    const vy = world.player.vy;
    // landing squash, timed on the interpolated clock so it starts on the frame that reaches the platform
    const pulse = landPulseTime >= 0 ? easeOutPulse(renderTime - landPulseTime, LAND_SQUASH) : 0;
    const { sx, sy } = ballScale(vy, pulse);
    // scale from the feet, so the squashed ball sits on the platform instead of shrinking off it
    const foot = landingFoot(py + r, landFoot, pulse);
    const y = foot - r * sy - camY;
    const blinking = time % 3.5 < 0.12;
    // launched, or coasting after a revive: a soft bubble says enemies can't hurt yet
    const shielded = (world.player.shield || world.player.graceT > 0) && world.player.boostT === 0;
    for (const ox of [0, -TUNING.viewWidth, TUNING.viewWidth]) {
      const x = px + ox;
      const reach = world.stage > 0 ? r + 18 : r;
      if (x < -reach || x > TUNING.viewWidth + reach) continue;
      if (shielded) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, r + 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      drawGear(world, x, y, renderTime);
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.ellipse(x, y, r * sx, r * sy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1c1c28';
      const look = vy < 0 ? -3 : 2;
      if (blinking) {
        ctx.strokeStyle = '#1c1c28';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x - 7, y - 3 + look);
        ctx.lineTo(x - 3, y - 3 + look);
        ctx.moveTo(x + 3, y - 3 + look);
        ctx.lineTo(x + 7, y - 3 + look);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(x - 5, y - 3 + look, 2.6, 0, Math.PI * 2);
        ctx.arc(x + 5, y - 3 + look, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function draw(world: World, alpha = 1): void {
    // sim time restarts with each run: drop effects timed on the previous run's clock, or they
    // would replay when the new run reaches the same second
    if (world.time < lastDrawTime) {
      shakeStart = -1;
      landPulseTime = -1;
      landFoot = null;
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

    const sky = skyAt(world.maxAltitude);
    const g = ctx.createLinearGradient(0, 0, 0, viewH);
    g.addColorStop(0, sky.top);
    g.addColorStop(1, sky.bottom);
    ctx.fillStyle = g;
    ctx.fillRect(-SHAKE_MAX - 2, -SHAKE_MAX - 2, TUNING.viewWidth + 2 * SHAKE_MAX + 4, viewH + 2 * SHAKE_MAX + 4);

    if (sky.stars > 0.05) {
      ctx.fillStyle = `rgba(255,255,255,${0.5 * sky.stars})`;
      for (let i = 0; i < 40; i++) {
        // deterministic star field scrolled with parallax
        const sx = ((i * 89) % TUNING.viewWidth) + (i % 3);
        const sy = (((i * 211) % 900) - ((camY * 0.15) % 900) + 900) % 900;
        if (sy < viewH) ctx.fillRect(sx, sy, 2, 2);
      }
    }

    drawDecor(world, camY);

    for (const line of recordLines) {
      // stomp points count toward the score, so each one brings the line closer
      const y = world.startY - (line.meters - world.stompBonus) * 10 - camY;
      if (metersOf(world) >= line.meters || y < 0 || y > viewH) continue;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(TUNING.viewWidth, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = 'left';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(10, 16, 32, 0.55)';
      ctx.beginPath();
      ctx.roundRect(6, y - 22, ctx.measureText(line.label).width + 14, 18, 9);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(line.label, 13, y - 8.5);
    }

    const zt = ZONES[zoneIndexAt(world.maxAltitude / 10)]!.top;
    for (const p of world.platforms) drawPlatform(p, camY, world.time, zt);

    // crumble drop-fade: a slab that just broke drops and fades over CRUMBLE_DUR, then is culled
    for (let i = crumbles.length - 1; i >= 0; i--) {
      const cr = crumbles[i]!;
      const age = world.time - cr.spawnTime;
      if (age < 0 || age > CRUMBLE_DUR) {
        crumbles.splice(i, 1);
        continue;
      }
      const t = age / CRUMBLE_DUR;
      const pal = platformPalette(zt, 'crumbling');
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.roundRect(cr.x - cr.w / 2, cr.y - camY + t * 40, cr.w, TUNING.platformH, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    for (const pk of world.pickups) {
      if (pk.taken) continue;
      const bob = Math.sin(world.time * 4 + pk.id) * 2;
      const y = pk.y - camY + bob;
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath();
      ctx.arc(pk.x, y, TUNING.pickupR - 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(pk.x, y - TUNING.pickupR + 1);
      ctx.lineTo(pk.x - 4, y + 2);
      ctx.lineTo(pk.x + 4, y + 2);
      ctx.fill();
    }

    // enemies: procedural monster, glow-accented by the current zone, wrap-x like the player
    for (const e of world.enemies) {
      if (e.dead) continue;
      const ey = e.y - camY;
      for (const ox of [0, -TUNING.viewWidth, TUNING.viewWidth]) {
        const ex = e.x + ox;
        if (ex < -TUNING.enemyR || ex > TUNING.viewWidth + TUNING.enemyR) continue;
        ctx.fillStyle = `rgba(${zt[0]},${zt[1]},${zt[2]},0.5)`; // zone-tinted glow halo
        ctx.beginPath();
        ctx.arc(ex, ey, TUNING.enemyR + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3a1d5c'; // dark body — high contrast in every zone
        ctx.beginPath();
        ctx.arc(ex, ey, TUNING.enemyR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; // light outline so the silhouette reads in dark zones
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(ex - 5, ey - 3, 3.2, 0, Math.PI * 2);
        ctx.arc(ex + 5, ey - 3, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1c1c28';
        ctx.beginPath();
        ctx.arc(ex - 5, ey - 3, 1.6, 0, Math.PI * 2);
        ctx.arc(ex + 5, ey - 3, 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ff5a6e'; // angry mouth
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ex - 6, ey + 7);
        ctx.lineTo(ex + 6, ey + 7);
        ctx.stroke();
      }
    }

    // what ended the run: ring it while the game-over poster waits
    if (world.killer) {
      ctx.strokeStyle = '#ff5a6e';
      ctx.lineWidth = 4;
      for (const ox of [0, -TUNING.viewWidth, TUNING.viewWidth]) {
        ctx.beginPath();
        ctx.arc(world.killer.x + ox, world.killer.y - camY, TUNING.enemyR + 10, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    const w = TUNING.viewWidth;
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
    drawPlayer(world, camY, px, py, world.time, world.time - (1 - alpha) * TUNING.dt);

    if (world.player.boostT > 0 && world.stage < 2) {
      ctx.fillStyle = 'rgba(255, 159, 67, 0.85)';
      ctx.beginPath();
      ctx.moveTo(px - 6, py - camY + TUNING.playerR - 2);
      ctx.lineTo(px + 6, py - camY + TUNING.playerR - 2);
      ctx.lineTo(px, py - camY + TUNING.playerR + 14 + Math.sin(world.time * 30) * 3);
      ctx.fill();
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
      ctx.fillStyle = pop.combo >= 3 ? '#ffd23e' : '#7ee08a';
      ctx.font = `bold ${14 + Math.min(pop.combo, 6) * 2}px system-ui, sans-serif`;
      ctx.fillText(`+${pop.bonus}${pop.combo >= 2 ? ` ×${pop.combo}` : ''}`, px, py);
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
