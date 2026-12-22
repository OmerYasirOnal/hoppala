import { TUNING, type Platform, type PlatformKind, type Stage } from '../game/types';
import { BODY, COLORS, QUIFF, SCARF, SHADE, TAIL, WING } from './hoppala';
import { ENEMY, INK, INK_W, PLATFORMS, type Mood } from './look';

const TAU = Math.PI * 2;

export interface PlayerPose {
  sx: number;
  sy: number;
  vy: number;
  dx: number; // sideways speed, world units per step
  face: 1 | -1; // last steering direction
  time: number;
  blink: boolean;
  mood: Mood;
  still: boolean; // reduced motion
  stage: Stage;
  charge: number;
  boosting: boolean;
  shielded: boolean;
  gear: number; // size of the newest gear while it pops in (1 = settled)
}

/** Draws everything the player can touch. Collision shapes live in the sim; nothing here changes them. */
export function createActors(ctx: CanvasRenderingContext2D) {
  /** Contour first, fill on top: the outline grows outward and never eats the shape. */
  function paint(fill: string, path?: Path2D): void {
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W * 2;
    ctx.lineJoin = 'round';
    ctx.fillStyle = fill;
    if (path) {
      ctx.stroke(path);
      ctx.fill(path);
    } else {
      ctx.stroke();
      ctx.fill();
    }
  }

  function outline(kind: PlatformKind, x: number, y: number, w: number): void {
    const h = TUNING.platformH;
    const l = x - w / 2;
    const r = x + w / 2;
    ctx.beginPath();
    switch (PLATFORMS[kind].shape) {
      case 'arrows': // pointed ends: it goes sideways
        ctx.moveTo(l + 9, y);
        ctx.lineTo(r - 9, y);
        ctx.lineTo(r, y + h / 2);
        ctx.lineTo(r - 9, y + h);
        ctx.lineTo(l + 9, y + h);
        ctx.lineTo(l, y + h / 2);
        break;
      case 'cracked': // chipped ends, one piece until someone lands on it
        ctx.moveTo(l + 2, y);
        ctx.lineTo(r - 2, y);
        ctx.lineTo(r, y + 5);
        ctx.lineTo(r - 5, y + 8);
        ctx.lineTo(r - 4, y + h);
        ctx.lineTo(l + 7, y + h);
        ctx.lineTo(l + 4, y + 9);
        ctx.lineTo(l, y + 7);
        break;
      default:
        ctx.roundRect(l, y, w, h, 7);
    }
    ctx.closePath();
  }

  /** Big full-width sticker cloud: clearly unlike every platform, with a calm flat top at y for the feet. */
  function cloud(y: number): void {
    const w = TUNING.viewWidth;
    const outlineCloud = (): void => {
      ctx.beginPath();
      ctx.moveTo(-16, y + 4);
      ctx.quadraticCurveTo(22, y - 8, 62, y);
      ctx.quadraticCurveTo(106, y - 10, 152, y);
      ctx.quadraticCurveTo(200, y - 11, 248, y);
      ctx.quadraticCurveTo(294, y - 10, 338, y);
      ctx.quadraticCurveTo(378, y - 8, w + 16, y + 4);
      ctx.lineTo(w + 16, y + 36);
      ctx.quadraticCurveTo(374, y + 54, 332, y + 44);
      ctx.quadraticCurveTo(286, y + 60, 236, y + 46);
      ctx.quadraticCurveTo(200, y + 62, 164, y + 46);
      ctx.quadraticCurveTo(114, y + 60, 68, y + 44);
      ctx.quadraticCurveTo(26, y + 54, -16, y + 36);
      ctx.closePath();
    };

    outlineCloud();
    ctx.strokeStyle = INK;
    ctx.lineWidth = INK_W * 2.8;
    ctx.lineJoin = 'round';
    ctx.fillStyle = PLATFORMS.rest.body;
    ctx.stroke();
    ctx.fill();

    // soft belly shadow inside the cloud so it feels plush, not flat
    ctx.save();
    outlineCloud();
    ctx.clip();
    ctx.fillStyle = PLATFORMS.rest.edge;
    ctx.beginPath();
    ctx.moveTo(-16, y + 26);
    ctx.quadraticCurveTo(64, y + 36, 136, y + 28);
    ctx.quadraticCurveTo(200, y + 38, 264, y + 28);
    ctx.quadraticCurveTo(336, y + 36, w + 16, y + 26);
    ctx.lineTo(w + 16, y + 68);
    ctx.lineTo(-16, y + 68);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /** footGap = distance from the player's feet when above this platform, kick = 0..1 after a launch. */
  function platform(p: Platform, y: number, footGap: number, kick: number): void {
    if (p.kind === 'rest') {
      cloud(y);
      return;
    }
    const c = PLATFORMS[p.kind];
    const h = TUNING.platformH;
    const l = p.x - p.w / 2;
    if (p.kind === 'spring') spring(p.x, y, footGap, kick);
    if (c.shape === 'dashed') {
      // no solid contour: it is only there now and then
      ctx.beginPath();
      ctx.roundRect(l + 1, y + 1, p.w - 2, h - 2, 6);
      ctx.fillStyle = c.body;
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * 0.55;
      ctx.fill();
      ctx.globalAlpha = a;
      ctx.setLineDash([8, 5]);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5.4;
      ctx.stroke();
      ctx.strokeStyle = c.cap;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.setLineDash([]);
      return;
    }
    outline(p.kind, p.x, y, p.w);
    paint(c.body);
    const inset = c.shape === 'arrows' ? 9 : c.shape === 'cracked' ? 5 : 0;
    ctx.fillStyle = c.edge;
    ctx.beginPath();
    ctx.roundRect(l + inset, y + h - 4, p.w - inset * 2, 4, inset ? 0 : [0, 0, 7, 7]);
    ctx.fill();
    ctx.fillStyle = c.cap;
    ctx.beginPath();
    ctx.roundRect(l + (inset || 1), y, p.w - (inset || 1) * 2, 4.4, inset ? 0 : [6, 6, 2, 2]);
    ctx.fill();
    if (c.shape === 'arrows') {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (const s of [-1, 1]) {
        ctx.moveTo(p.x + s * 5.5, y + 2.5);
        ctx.lineTo(p.x + s * 10.5, y + 7);
        ctx.lineTo(p.x + s * 5.5, y + 11.5);
      }
      ctx.stroke();
    } else if (c.shape === 'cracked') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x + 4, y);
      ctx.lineTo(p.x - 1, y + 5);
      ctx.lineTo(p.x + 4, y + 8.5);
      ctx.lineTo(p.x, y + h);
      ctx.moveTo(p.x - 1, y + 5);
      ctx.lineTo(p.x - 9, y + 7.5);
      ctx.moveTo(p.x + p.w * 0.28, y);
      ctx.lineTo(p.x + p.w * 0.24, y + 6);
      ctx.stroke();
    }
  }

  /** The two halves of a slab that just broke: t = 0..1 of the fall. */
  function rubble(x: number, y: number, w: number, t: number): void {
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(x + s * (w / 4 + t * 6), y + 7 + t * t * 60);
      ctx.rotate(s * t * 0.7);
      ctx.beginPath();
      ctx.roundRect(-w / 4, -7, w / 2 - 2, TUNING.platformH, 3);
      paint(PLATFORMS.crumbling.body);
      ctx.restore();
    }
  }

  /** A real coil with a yellow pad: red and spikes are what hurts. It gives way under the feet and kicks out after the launch. */
  function spring(x: number, y: number, footGap: number, kick: number): void {
    const h = Math.max(3, Math.min(16, footGap)) + kick * 9;
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) ctx.lineTo(x + (i % 2 ? 8 : -8), y - (h * i) / 3);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = '#eef3ff';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(x - 14, y - h - 4, 28, 6.5, 3);
    paint('#ffc531');
    ctx.fillStyle = '#fff1b8';
    ctx.fillRect(x - 10, y - h - 3, 20, 1.8);
  }

  // spikes on the sides and below, a flat lid on top: the shape says where it is safe to land
  const R = TUNING.enemyR;
  const spiky = new Path2D();
  for (let i = 0; i <= 14; i++) {
    const a = -0.42 + (i / 14) * (Math.PI + 0.84);
    const r = i % 2 ? R + 4.5 : R - 2.5;
    spiky.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  spiky.arc(0, 0, R - 1, Math.PI + 0.42, -0.42);
  spiky.closePath();
  const lid = new Path2D('M-16.5-5Q-16.5-15.5-9-15.5L9-15.5Q16.5-15.5 16.5-5Z');

  /** look = -1..1 toward the player; squash 0..1 = flattened after a stomp */
  function enemy(x: number, y: number, look: number, squash: number, alpha = 1): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (squash > 0) {
      ctx.translate(0, R * squash);
      ctx.scale(1 + squash * 0.35, 1 - squash * 0.6);
    }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#fff'; // sticker rim: keeps the dark body visible in space
    ctx.lineWidth = INK_W * 4;
    ctx.stroke(spiky);
    ctx.stroke(lid);
    paint(ENEMY.body, spiky);
    paint(ENEMY.lid, lid);
    ctx.fillStyle = ENEMY.lidCap;
    ctx.beginPath();
    ctx.roundRect(-11, -R + 1.2, 22, 3.6, 1.8);
    ctx.fill();
    if (squash > 0) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const s of [-5.5, 5.5]) cross(s, 1, 3);
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    for (const s of [-1, 1]) {
      // slanted lids: angry even at this size
      ctx.moveTo(s * 1.5, 0.5);
      ctx.lineTo(s * 10, -3.5);
      ctx.quadraticCurveTo(s * 10.5, 5, s * 5.5, 5);
      ctx.quadraticCurveTo(s * 1.5, 5, s * 1.5, 0.5);
    }
    ctx.moveTo(-6, 8);
    ctx.lineTo(6, 8);
    ctx.lineTo(3.5, 11);
    ctx.lineTo(1.2, 8);
    ctx.lineTo(-1.2, 8);
    ctx.lineTo(-3.5, 11);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-5.5 + look * 1.6, 1.8, 1.9, 0, TAU);
    ctx.arc(5.5 + look * 1.6, 1.8, 1.9, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function cross(x: number, y: number, r: number): void {
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y + r);
    ctx.moveTo(x + r, y - r);
    ctx.lineTo(x - r, y + r);
  }

  /** Little rocket: the pickup and, from the second transformation on, Hoppala's own pair. */
  function rocket(x: number, y: number, s: number, flame: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    if (flame > 0) {
      ctx.beginPath();
      ctx.moveTo(-5, 9);
      ctx.quadraticCurveTo(0, 14 + flame * 22, 5, 9);
      paint('#ff8a2b');
      ctx.fillStyle = '#fff0a8';
      ctx.beginPath();
      ctx.moveTo(-2.5, 9);
      ctx.quadraticCurveTo(0, 11 + flame * 11, 2.5, 9);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(-10.5, 10);
    ctx.lineTo(10.5, 10);
    ctx.lineTo(5, 0);
    ctx.closePath();
    paint('#ff5a4e');
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.quadraticCurveTo(8, -6, 6, 9);
    ctx.lineTo(-6, 9);
    ctx.quadraticCurveTo(-8, -6, 0, -15);
    paint('#f6f8ff');
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.quadraticCurveTo(4.4, -10.5, 5.4, -6);
    ctx.lineTo(-5.4, -6);
    ctx.quadraticCurveTo(-4.4, -10.5, 0, -15);
    ctx.fill();
    ctx.fillStyle = '#4aa3f5';
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function pickup(x: number, y: number): void {
    ctx.fillStyle = 'rgba(255,240,170,0.45)';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, TAU);
    ctx.fill();
    rocket(x, y, 1, 0.25);
  }

  const shape = {
    body: new Path2D(BODY),
    shade: new Path2D(SHADE),
    quiff: new Path2D(QUIFF),
    scarf: new Path2D(SCARF),
    tail: new Path2D(TAIL),
    wing: new Path2D(WING),
  };

  /** x, foot = where the feet touch. The scarf trails the motion, so speed reads without extra effects. */
  function player(x: number, foot: number, o: PlayerPose): void {
    const r = TUNING.playerR;
    const up = Math.max(0, Math.min(1, -o.vy / 1050));
    const down = Math.max(0, Math.min(1, o.vy / 900));
    const lean = o.still ? 0 : Math.max(-0.3, Math.min(0.3, o.dx * 0.035));
    const wave = (speed: number, phase = 0): number => (o.still ? 0 : Math.sin(o.time * speed + phase));
    ctx.save();
    ctx.translate(x, foot);

    // gear behind the body: spread and gently beating while gliding down, swept back on the way up
    if (o.stage === 1 || o.stage === 2) {
      const s = o.stage === 1 ? o.gear : 1;
      const turn = o.vy > 0 ? -0.3 + wave(14) * 0.16 : 0.62;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(side * 11, -17);
        ctx.scale(side * s, s);
        ctx.rotate(turn);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = INK_W * 4;
        ctx.lineJoin = 'round';
        ctx.stroke(shape.wing);
        paint('#f6f8ff', shape.wing);
        ctx.strokeStyle = '#b9c6ea';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(6, -4);
        ctx.quadraticCurveTo(13, -7, 20, -7.4);
        ctx.moveTo(6, 0);
        ctx.quadraticCurveTo(10, -0.6, 14.6, -0.6);
        ctx.stroke();
        ctx.restore();
      }
    }
    if (o.stage >= 2 || o.boosting) {
      const s = o.stage === 2 ? o.gear : 1;
      for (const side of [-1, 1]) {
        rocket(side * (r + 9), -13, 0.95 * s, o.boosting ? 1.2 + wave(38, side) * 0.12 : 0);
      }
    }

    ctx.rotate(lean);
    ctx.scale(o.sx, o.sy);

    // scarf tails stream below on the way up, above on the way down, sideways with the steering
    const turn = o.still ? 0.75 : 0.2 + up * 1.0 - down * 1.35;
    const flap = wave(17) * 0.12 * Math.max(up, down);
    const tails = (rim: boolean): void => {
      for (const k of [1, 0]) {
        ctx.save();
        ctx.translate(-o.face * 14, -10.5);
        ctx.scale(-o.face, 1);
        ctx.rotate(turn + (k ? 0.46 - flap : flap));
        if (k) ctx.scale(0.78, 0.86);
        if (rim) ctx.stroke(shape.tail);
        else paint(k ? COLORS.scarfDark : COLORS.scarf, shape.tail);
        ctx.restore();
      }
    };
    const quiff = (rim: boolean): void => {
      ctx.save();
      ctx.translate(0, -28);
      ctx.scale(o.face, 1 + down * 0.16 - up * 0.14); // pressed down by the climb, lifted by the fall
      ctx.rotate(o.still ? 0 : -o.face * lean * 0.8);
      ctx.translate(0, 28);
      if (rim) ctx.stroke(shape.quiff);
      else paint(COLORS.quiff, shape.quiff);
      ctx.restore();
    };
    ctx.strokeStyle = o.stage === 3 ? '#9df1ff' : '#fff'; // sticker rim under the whole figure; it glows in low gravity
    ctx.lineWidth = INK_W * 4;
    ctx.lineJoin = 'round';
    tails(true);
    quiff(true);
    ctx.stroke(shape.body);
    ctx.stroke(shape.scarf);
    tails(false);

    // feet: tucked while rising, reaching for the platform while falling
    const drop = o.still ? 0 : down * 4 - up * 1.5;
    ctx.beginPath();
    ctx.ellipse(-6.5, -1 + drop, 4.8, 3.1, 0, 0, TAU);
    ctx.moveTo(11.3, -1 + drop);
    ctx.ellipse(6.5, -1 + drop, 4.8, 3.1, 0, 0, TAU);
    paint(COLORS.foot);

    quiff(false);
    paint(COLORS.body, shape.body);
    ctx.fillStyle = COLORS.shade;
    ctx.fill(shape.shade);
    paint(COLORS.scarf, shape.scarf);
    // the knot that holds the tails
    ctx.beginPath();
    ctx.arc(-o.face * 14.5, -10.5, 3.6, 0, TAU);
    paint(COLORS.scarf);

    face(o, up, down);
    ctx.restore();

    if (o.shielded) bubble(x, foot - r - 1);
    if (o.stage >= 2) gauge(x, foot - r, o);
  }

  function face(o: PlayerPose, up: number, down: number): void {
    const lx = Math.max(-2.6, Math.min(2.6, o.dx * 0.3 + o.face * 0.9));
    const ly = -22.4 - up * 1.4 + down * 1.4;
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (o.mood === 'hurt') {
      for (const s of [-5.6, 5.6]) cross(s + lx, ly, 2.4);
      ctx.stroke();
    } else if (o.mood === 'happy' || o.blink) {
      const b = o.mood === 'happy' ? -4.4 : 2; // happy arcs, or a plain blink
      for (const s of [-5.6, 5.6]) {
        ctx.moveTo(s - 3 + lx, ly + 0.6);
        ctx.quadraticCurveTo(s + lx, ly + b, s + 3 + lx, ly + 0.6);
      }
      ctx.stroke();
    } else {
      ctx.ellipse(-5.6 + lx, ly, 2.7, 3.4, 0, 0, TAU);
      ctx.ellipse(5.6 + lx, ly, 2.7, 3.4, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(-4.7 + lx, ly - 1.4, 1.1, 0, TAU);
      ctx.arc(6.5 + lx, ly - 1.4, 1.1, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = COLORS.mouth;
    ctx.beginPath();
    if (o.mood === 'scared' || o.mood === 'hurt') ctx.ellipse(lx, ly + 6, 1.9, 2.3, 0, 0, TAU);
    else ctx.arc(lx, ly + 3.6, up > 0.5 || o.mood === 'happy' ? 3.4 : 2.5, 0.1, Math.PI - 0.1);
    ctx.fill();
    ctx.lineCap = 'butt';
  }

  /** Rocket charge: one light per counted platform, over the head. */
  function gauge(x: number, y: number, o: PlayerPose): void {
    const n = TUNING.rocketEvery;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1.14 + (i / (n - 1)) * 0.72);
      const lit = o.boosting || i < o.charge;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 45, y - 1 + Math.sin(a) * 45, lit ? 3.8 : 3.4, 0, TAU);
      if (lit) paint('#ffe14a');
      else {
        ctx.fillStyle = 'rgba(29,33,72,0.8)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
  }

  /** Launched, or coasting after a revive: enemies can't hurt. Drawn over the figure, like glass. */
  function bubble(x: number, y: number): void {
    const r = 36;
    ctx.beginPath();
    ctx.arc(x, y - 3, r, 0, TAU);
    ctx.fillStyle = 'rgba(214,240,255,0.12)';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4;
    ctx.stroke();
    ctx.strokeStyle = '#e6f6ff';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(x, y - 3, r - 6, Math.PI * 1.08, Math.PI * 1.36);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }

  /** The comic star behind Hoppala at a transformation: t = 0..1. */
  function star(x: number, y: number, t: number, still: boolean): void {
    const size = still ? 1 : 0.45 + 0.75 * (1 - (1 - t) ** 3);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(still ? 0 : t * 0.5);
    ctx.scale(size, size);
    ctx.globalAlpha = 1 - t * t;
    ctx.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      const r = i % 2 ? 50 : i % 4 ? 70 : 84;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    paint('#ffe14a');
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, TAU);
    ctx.fillStyle = '#fff8e8';
    ctx.fill();
    ctx.restore();
  }

  return { platform, rubble, enemy, pickup, player, star };
}
