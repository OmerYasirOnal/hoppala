import { TUNING } from '../game/types';
import { ZONES, zoneIndexAt, zoneProgress } from '../game/zones';
import { BANDS, SKIES, bandColor, css, mix, skyShift, type RGB } from './look';

const W = TUNING.viewWidth;
const TAU = Math.PI * 2;
const PAD = 8; // the screen shake must not show an edge
/** Cloud strength per zone; none above the air. */
const CLOUDS = [0.35, 0.5, 0.65, 0.28, 0, 0, 0, 0];

export interface Scene {
  camY: number;
  meters: number; // the number on the screen, so the sky and the zone name change together
  altitude: number; // px climbed
  time: number;
  viewH: number;
}

/**
 * Background: a sky of flat rings, one landmark per zone, clouds and stars. Never outlined, always
 * low contrast. The sky with its aurora or nebula is painted once per zone and then only copied.
 */
export function createScenery(ctx: CanvasRenderingContext2D, still: boolean): (s: Scene) => void {
  const baked: { canvas: HTMLCanvasElement; key: string }[] = [0, 1].map(() => ({ canvas: document.createElement('canvas'), key: '' }));
  let zone = -1;
  let from = 0;
  let changedAt = 0;
  let lastTime = 0;

  function disc(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }

  /** An aurora curtain: flat round-topped rays of uneven height over one smooth, wavy hem. */
  function curtain(c: CanvasRenderingContext2D, y: number, h: number, phase: number, fill: string): void {
    const hem = (x: number): number => y + Math.sin(x / 62 + phase) * 34 + Math.sin(x / 27 + phase * 2) * 9;
    const r = 8.5;
    const end = W + PAD;
    c.fillStyle = fill;
    c.beginPath();
    for (let i = 0; i * r * 2 - PAD < end; i++) {
      const x = i * r * 2 - PAD + r;
      const ray = h * (0.55 + 0.45 * Math.abs(Math.sin(i * 1.9 + phase * 3)));
      c.arc(x, hem(x) - ray + r, r, Math.PI, 0);
    }
    for (let x = end + 2 * r; x > -PAD - 6; x -= 6) c.lineTo(x, hem(x));
    c.fill();
  }

  /** One flat swirl arm pair, for the cosmos. */
  function galaxy(c: CanvasRenderingContext2D, x: number, y: number, size: number, tilt: number, fill: string, core: string): void {
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    c.scale(size, size * 0.52);
    c.fillStyle = fill;
    for (const half of [0, Math.PI]) {
      c.beginPath();
      for (let i = 0; i <= 30; i++) {
        const a = half + (i / 30) * 4.4;
        const r = 14 + (i / 30) * 86;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      for (let i = 30; i >= 0; i--) {
        const a = half + (i / 30) * 4.4 + 0.75 * Math.sin((i / 30) * Math.PI);
        const r = 14 + (i / 30) * 86;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.fill();
    }
    disc(c, 0, 0, 24, core);
    c.restore();
  }

  /** Everything in a zone's sky that never moves. */
  function paintSky(c: CanvasRenderingContext2D, z: number, H: number): void {
    const s = SKIES[z]!;
    c.fillStyle = css(bandColor(z, 0));
    c.fillRect(-PAD, -PAD, W + PAD * 2, H + PAD * 2);
    for (let b = 1; b < BANDS; b++) disc(c, W / 2, H + 260, H * (1.18 - b * 0.2) + 100, css(bandColor(z, b)));
    if (z === 4) {
      curtain(c, H * 0.36, 190, 0.4, css([128, 118, 226], 0.22));
      curtain(c, H * 0.36, 96, 0.4, css([150, 140, 240], 0.2));
      curtain(c, H * 0.58, 210, 2.6, css([84, 236, 168], 0.18));
      curtain(c, H * 0.58, 100, 2.6, css([120, 246, 190], 0.22));
    } else if (z === 7) {
      galaxy(c, 112, H * 0.24, 1.5, -0.45, css(s.far, 0.4), css(mix(s.far, [255, 255, 255], 0.4), 0.5));
      galaxy(c, 318, H * 0.72, 1.05, 0.5, css(s.near, 0.5), css(mix(s.near, [255, 255, 255], 0.4), 0.5));
    }
  }

  function sky(z: number, H: number): void {
    const m = ctx.getTransform();
    const scale = m.a; // device pixels per world unit
    const pad = Math.ceil(PAD * scale);
    const key = `${z}|${H | 0}|${scale.toFixed(3)}`;
    let slot = baked.find((b) => b.key === key);
    if (!slot) {
      // keep the other visible sky while the two are on screen together
      const other = z === zone ? from : zone;
      slot = baked.find((b) => !b.key.startsWith(`${other}|`)) ?? baked[0]!;
      slot.key = key;
      slot.canvas.width = Math.ceil(W * scale) + pad * 2;
      slot.canvas.height = Math.ceil(H * scale) + pad * 2;
      const c = slot.canvas.getContext('2d', { alpha: false })!;
      c.setTransform(scale, 0, 0, scale, pad, pad);
      paintSky(c, z, H);
    }
    // on whole pixels this is a plain copy; anywhere else every pixel would be resampled
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(slot.canvas, Math.round(m.e) - pad, Math.round(m.f) - pad);
    ctx.restore();
  }

  function cloudPath(x: number, y: number, s: number): void {
    ctx.moveTo(x + 24 * s, y + s);
    ctx.arc(x + 24 * s, y - 9 * s, 10 * s, Math.PI / 2, -Math.PI / 2, true);
    ctx.arc(x + 6 * s, y - 19 * s, 16 * s, -0.2, Math.PI, true);
    ctx.arc(x - 20 * s, y - 10 * s, 11 * s, -Math.PI / 2, Math.PI / 2, true);
    ctx.closePath();
  }

  /** One depth of clouds, tiled vertically. Nearer = bigger, faster, fewer. */
  function clouds(camY: number, H: number, n: number, depth: number, size: number, alpha: number): void {
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.beginPath();
    const span = 1200;
    for (let i = 0; i < n; i++) {
      const cy = ((((i * span) / n + ((i * 97) % 60) - camY * depth) % span) + span) % span;
      if (cy > H + 60) continue;
      cloudPath((i * 167 + depth * 300) % W, cy, size * (0.8 + ((i * 7) % 5) * 0.12));
    }
    ctx.fill();
  }

  function stars(camY: number, H: number, strength: number): void {
    for (let layer = 0; layer < 2; layer++) {
      ctx.fillStyle = `rgba(255,255,255,${(layer ? 0.75 : 0.4) * strength})`;
      const n = layer ? 14 : 34;
      const r = layer ? 2.6 : 1.7;
      for (let k = 0; k < n; k++) {
        const sy = ((((k * 211 + layer * 137) % 900) - camY * (layer ? 0.1 : 0.05)) % 900 + 900) % 900;
        if (sy <= H) ctx.fillRect((k * 89 + layer * 41) % W, sy, r, r);
      }
    }
  }

  function ridge(base: number, amp: number, step: number, seed: number, fill: string, H: number): void {
    if (base - amp > H) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-20, H + 20);
    for (let i = 0, x = -20; x <= W + step; i++, x += step) {
      const h = ((i * 37 + seed * 53) % 10) / 10;
      ctx.lineTo(x, base - (i % 2 ? amp * (0.55 + h * 0.45) : amp * h * 0.3));
    }
    ctx.lineTo(W + 20, H + 20);
    ctx.fill();
  }

  const slope = (x: number, amp: number, phase: number): number => Math.sin(x / 74 + phase) * amp + Math.sin(x / 31 + phase * 2) * amp * 0.18;
  function hill(base: number, amp: number, phase: number, fill: string, H: number): void {
    if (base - amp * 1.2 > H) return;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-20, H + 20);
    for (let x = -20; x <= W + 20; x += 20) ctx.lineTo(x, base - slope(x, amp, phase));
    ctx.lineTo(W + 20, H + 20);
    ctx.fill();
  }

  function balloon(x: number, y: number, r: number, c: RGB): void {
    disc(ctx, x, y, r, css(c, 0.75));
    ctx.beginPath();
    ctx.moveTo(x - r * 0.72, y + r * 0.7);
    ctx.lineTo(x + r * 0.72, y + r * 0.7);
    ctx.lineTo(x + r * 0.2, y + r * 1.5);
    ctx.lineTo(x - r * 0.2, y + r * 1.5);
    ctx.fill();
    ctx.fillRect(x - r * 0.24, y + r * 1.7, r * 0.48, r * 0.36);
  }

  /** The one thing that tells this zone apart. q = 0..1 through the zone, going on past 1 in the last one. */
  function landmark(z: number, q: number, s: Scene): void {
    const H = s.viewH;
    const { far, near, bottom } = SKIES[z]!;
    if (z === 0) {
      // the ground is real: it stays where it is and sinks out of view as you climb
      const fy = H - 170 + s.altitude * 0.14;
      hill(fy, 46, 0.6, css(far), H);
      ctx.fillStyle = css(mix(far, near, 0.45));
      ctx.beginPath();
      for (const [tx, r] of [[48, 17], [76, 12], [268, 13], [336, 19], [364, 12]] as const) {
        const ty = fy - slope(tx, 46, 0.6) - r * 0.9;
        ctx.moveTo(tx + r, ty);
        ctx.arc(tx, ty, r, 0, TAU);
        ctx.rect(tx - 2, ty, 4, r * 1.6);
      }
      ctx.fill();
      hill(H - 62 + s.altitude * 0.3, 34, 3.1, css(near), H);
    } else if (z === 1) {
      disc(ctx, 318, H * (0.2 + 0.22 * q), 34, 'rgba(255,240,190,0.8)');
      balloon(74, H * (0.42 + 0.34 * q), 26, near);
      balloon(352, H * (0.62 + 0.26 * q), 15, near);
    } else if (z === 2) {
      // a sea of clouds to rise out of
      for (const [k, base, r] of [[0, 0.86, 62], [1, 0.95, 74]] as const) {
        const y = H * (base + (0.3 + k * 0.14) * q);
        if (y - r > H) continue;
        ctx.fillStyle = css(k ? near : far, 0.85);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const cx = i * 84 - 10 + k * 40;
          ctx.moveTo(cx + r, y);
          ctx.arc(cx, y, r * (0.8 + ((i * 3 + k) % 4) * 0.1), 0, TAU);
        }
        ctx.rect(-PAD, y, W + PAD * 2, H - y + PAD);
        ctx.fill();
      }
    } else if (z === 3) {
      disc(ctx, 150, H * (0.66 + 0.2 * q), 82, 'rgba(255,226,150,0.95)');
      ridge(H * (0.84 + 0.25 * q), 110, 58, 2, css(far), H);
      ridge(H * (0.95 + 0.4 * q), 90, 44, 5, css(near), H);
    } else if (z === 4) {
      ridge(H * (0.9 + 0.3 * q), 80, 66, 3, css(far), H);
      ridge(H * (0.99 + 0.4 * q), 70, 50, 7, css(near), H);
    } else if (z === 5) {
      // the planet curves away below: you have left the ground for good
      const y = H * (0.82 + 0.22 * q) + 560;
      disc(ctx, W / 2, y, 584, css(near, 0.16));
      disc(ctx, W / 2, y, 570, css(near, 0.3));
      disc(ctx, W / 2, y, 556, css(far, 0.9));
    } else if (z === 6) {
      const y = H * (0.24 + 0.3 * q);
      disc(ctx, 292, y, 44, css(far, 0.85));
      ctx.strokeStyle = css(mix(far, [255, 255, 255], 0.35), 0.7);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(292, y, 72, 15, -0.35, -1, Math.PI + 1);
      ctx.stroke();
      const my = H * (0.6 + 0.24 * q);
      disc(ctx, 76, my, 17, css(near, 0.9));
      disc(ctx, 71, my - 4, 4, css(bottom, 0.6));
      disc(ctx, 81, my + 5, 3, css(bottom, 0.6));
    }
  }

  function scene(z: number, s: Scene): void {
    sky(z, s.viewH);
    const lit = [0, 0, 0, 0, 0.45, 0.65, 0.85, 1][z]!;
    if (lit > 0) stars(s.camY, s.viewH, lit);
    const q = z === ZONES.length - 1 ? 0 : z < zone ? 1 : zoneProgress(s.meters);
    landmark(z, q, s);
    const amount = CLOUDS[z]!;
    if (amount > 0) {
      clouds(s.camY, s.viewH, 6, 0.12, 0.75, amount * 0.6);
      clouds(s.camY, s.viewH, 5, 0.28, 1.5, amount);
    }
  }

  return (s) => {
    const z = zoneIndexAt(s.meters);
    if (zone < 0 || s.time < lastTime) from = zone = z; // a new run starts in its own sky
    else if (z !== zone) {
      from = zone;
      zone = z;
      changedAt = s.time;
    }
    lastTime = s.time;
    const t = from === zone ? 1 : skyShift(s.time - changedAt, still);
    scene(zone, s);
    if (t >= 1) return;
    // the old world sinks below a curved horizon, the new sky is already above it
    const r = s.viewH * 1.1;
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, t * (s.viewH + 40) - 24 + r, r, 0, TAU);
    ctx.clip();
    scene(from, s);
    ctx.restore();
  };
}
