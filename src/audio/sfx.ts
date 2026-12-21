import { TUNING } from '../game/types';

type SfxName = 'bounce' | 'spring' | 'break' | 'boost' | 'transform' | 'rocket' | 'stomp' | 'record' | 'gameover';

/** The hop heard about twice a second. 'soft' is a round low hop; 'classic' is the square blip up to 1.11.0.
 *  This one word is the whole switch. */
const BOUNCE = 'soft' as 'soft' | 'classic';

/** [frequency Hz, duration s, type] per effect — synthesized, no audio files. */
const FX: Record<SfxName, [number, number, OscillatorType]> = {
  bounce: [420, 0.07, 'square'],
  spring: [660, 0.16, 'square'],
  break: [180, 0.12, 'sawtooth'],
  boost: [440, 0.25, 'triangle'],
  transform: [520, TUNING.stageLift, 'triangle'],
  rocket: [300, 0.3, 'triangle'],
  stomp: [520, 0.1, 'square'],
  record: [880, 0.25, 'triangle'],
  gameover: [140, 0.4, 'sine'],
};

export function createSfx(): {
  play(name: SfxName, pitch?: number): void;
  /** The engine: a soft rush of air that lasts exactly as long as the flight. */
  thrust(seconds: number): void;
  /** Cut the engine (pause, menu). */
  hush(): void;
  setMuted(b: boolean): void;
  unlock(): void;
} {
  let ctx: AudioContext | null = null;
  let muted = false;
  let engine: { gain: GainNode; source: AudioBufferSourceNode } | null = null;
  let air: AudioBuffer | null = null;

  /** Low sine gliding up with a little second harmonic, as loud over its attack as the classic blip. */
  function softBounce(ac: AudioContext): void {
    const at = ac.currentTime;
    const out = ac.createGain();
    out.gain.setValueAtTime(0, at);
    out.gain.linearRampToValueAtTime(0.09, at + 0.003);
    out.gain.setTargetAtTime(0, at + 0.003, 1 / 26);
    out.connect(ac.destination);
    for (const [k, level] of [[1, 1], [2, 0.18]] as const) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      gain.gain.value = level;
      osc.frequency.setValueAtTime(250 * k, at);
      osc.frequency.exponentialRampToValueAtTime(480 * k, at + 0.09);
      osc.connect(gain).connect(out);
      osc.start(at);
      osc.stop(at + 0.2);
    }
  }

  function hush(): void {
    if (!engine || !ctx) return;
    const { gain, source } = engine;
    engine = null;
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    source.stop(ctx.currentTime + 0.12);
  }

  /** iOS also parks a context as 'interrupted' (a call, Siri, backgrounding), not only 'suspended'. */
  function wake(ac: AudioContext): void {
    if (ac.state !== 'running') void ac.resume().catch(() => {});
  }

  function ensure(): AudioContext | null {
    if (muted) return null;
    try {
      ctx ??= new AudioContext();
      wake(ctx);
      return ctx;
    } catch {
      return null;
    }
  }

  return {
    /** Create/resume the context inside a user gesture (iOS requirement).
     *  Created even while muted so a later unmute can produce sound. */
    unlock() {
      try {
        ctx ??= new AudioContext();
        wake(ctx);
      } catch {
        /* audio unavailable — play silently */
      }
    },
    play(name, pitch = 1) {
      const ac = ensure();
      if (!ac) return;
      if (name === 'bounce' && BOUNCE === 'soft') return softBounce(ac);
      const [freq, dur, type] = FX[name];
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq * pitch, ac.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(60, freq * pitch * (name === 'gameover' ? 0.4 : 1.4)), ac.currentTime + dur);
      gain.gain.setValueAtTime(0.12, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    },
    thrust(seconds) {
      const ac = ensure();
      if (!ac) return;
      hush();
      if (!air) {
        air = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = air.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      const at = ac.currentTime;
      const source = ac.createBufferSource();
      const band = ac.createBiquadFilter();
      const gain = ac.createGain();
      source.buffer = air;
      source.loop = true;
      band.type = 'bandpass';
      band.Q.value = 0.8;
      band.frequency.setValueAtTime(350, at);
      band.frequency.linearRampToValueAtTime(900, at + seconds * 0.4);
      band.frequency.linearRampToValueAtTime(400, at + seconds);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.1, at + 0.05);
      gain.gain.setValueAtTime(0.1, at + seconds * 0.6);
      gain.gain.linearRampToValueAtTime(0, at + seconds);
      source.connect(band).connect(gain).connect(ac.destination);
      source.start(at);
      source.stop(at + seconds);
      engine = { gain, source };
      source.onended = () => { if (engine?.source === source) engine = null; };
    },
    hush,
    setMuted(b) {
      muted = b;
      if (b) hush();
    },
  };
}
