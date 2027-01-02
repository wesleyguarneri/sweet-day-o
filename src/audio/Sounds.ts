// Every sound effect, made on the spot with the Web Audio API (no files).
// Sounds with a position fade out when they happen off screen.

import type { Rect, Vec2 } from '../collision/geometry.ts';

export type SoundName =
  | 'click' | 'start' | 'guards' | 'shake' | 'strain' | 'greatShake' | 'land' | 'pickup' | 'drop' | 'alert' | 'caught' | 'win' | 'lose';

/** How far outside the view (px) a sound can still be heard. */
const EARSHOT = 120;
/** The same sound never starts twice within this time (s). */
const MIN_GAP = 0.04;
const VOLUME = 0.5;

export class Sounds {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private muted: boolean;
  private view: Rect | null = null;
  private readonly last = new Map<SoundName, number>();

  constructor(muted: boolean) {
    this.muted = muted;
    // Browsers only allow sound after the player has done something.
    const wake = () => this.wake();
    for (const type of ['pointerdown', 'keydown', 'touchend'] as const) window.addEventListener(type, wake, { capture: true });
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.context) this.master.gain.setTargetAtTime(muted ? 0 : VOLUME, this.context.currentTime, 0.01);
  }

  /** The part of the world on screen. */
  listen(view: Rect): void {
    this.view = view;
  }

  /** Play a sound; `at` is where in the world it happens (everywhere if left out). */
  play(name: SoundName, at?: Vec2): void {
    if (this.muted || !this.context || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const volume = at ? this.loudness(at) : 1;
    if (volume <= 0 || now - (this.last.get(name) ?? -1) < MIN_GAP) return;
    this.last.set(name, now);
    this.recipes[name](volume);
  }

  private wake(): void {
    if (!this.context) {
      try {
        this.context = new AudioContext();
      } catch {
        return; // no audio device
      }
      const c = this.context;
      this.master = c.createGain();
      this.master.gain.value = this.muted ? 0 : VOLUME;
      this.master.connect(c.destination);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.context.state !== 'running') void this.context.resume().catch(() => undefined);
  }

  private loudness(at: Vec2): number {
    const v = this.view;
    if (!v) return 1;
    const dx = Math.max(v.x - at.x, 0, at.x - v.x - v.w);
    const dy = Math.max(v.y - at.y, 0, at.y - v.y - v.h);
    return Math.max(0, 1 - Math.hypot(dx, dy) / EARSHOT);
  }

  // --- building blocks ------------------------------------------------------------

  /** Volume that jumps up and dies away. */
  private envelope(volume: number, delay: number, seconds: number): { out: GainNode; from: number } {
    const c = this.context as AudioContext;
    const from = c.currentTime + delay;
    const out = c.createGain();
    out.gain.setValueAtTime(0.0001, from);
    out.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), from + 0.008);
    out.gain.exponentialRampToValueAtTime(0.0001, from + seconds);
    out.connect(this.master as GainNode);
    return { out, from };
  }

  private tone(type: OscillatorType, from: number, to: number, seconds: number, volume: number, delay = 0): void {
    const c = this.context as AudioContext;
    const env = this.envelope(volume, delay, seconds);
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, env.from);
    osc.frequency.exponentialRampToValueAtTime(to, env.from + seconds);
    osc.connect(env.out);
    osc.start(env.from);
    osc.stop(env.from + seconds + 0.02);
  }

  /** Rustling leaves: filtered noise. */
  private rustle(frequency: number, seconds: number, volume: number, delay = 0): void {
    const c = this.context as AudioContext;
    const env = this.envelope(volume, delay, seconds);
    const source = c.createBufferSource();
    source.buffer = this.noise;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.8;
    source.connect(filter).connect(env.out);
    source.start(env.from, Math.random() * 0.5, seconds + 0.02);
  }

  /** A branch of leaves swept one way: a hiss that swells and fades. */
  private swish(frequency: number, seconds: number, volume: number, delay: number): void {
    const c = this.context as AudioContext;
    const from = c.currentTime + delay;
    const source = c.createBufferSource();
    source.buffer = this.noise;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.6;
    filter.frequency.setValueAtTime(frequency * 0.7, from);
    filter.frequency.linearRampToValueAtTime(frequency, from + seconds * 0.4);
    filter.frequency.linearRampToValueAtTime(frequency * 0.6, from + seconds);
    const out = c.createGain();
    out.gain.setValueAtTime(0, from);
    out.gain.linearRampToValueAtTime(volume, from + seconds * 0.35);
    out.gain.linearRampToValueAtTime(0, from + seconds);
    source.connect(filter).connect(out).connect(this.master as GainNode);
    source.start(from, Math.random() * 0.4, seconds + 0.02);
  }

  /** Leaves brushing past each other: `sweeps` back and forth, with lots of tiny crackles at random moments. */
  private leaves(sweeps: number, gap: number, pitch: number, volume: number): void {
    for (let i = 0; i < sweeps; i++) this.swish(pitch * (i % 2 ? 0.8 : 1), gap * 1.7, volume * (1 - (i / sweeps) * 0.5), i * gap);
    const crackles = Math.round(sweeps * 7);
    for (let i = 0; i < crackles; i++) {
      const at = Math.random();
      this.rustle(pitch * (1 + Math.random()), 0.015 + Math.random() * 0.03, volume * (0.3 + Math.random() * 0.6) * (1 - at * 0.6), at * sweeps * gap);
    }
  }

  private notes(pitches: readonly number[], gap: number, seconds: number, volume: number): void {
    pitches.forEach((p, i) => this.tone('triangle', p, p, seconds, volume, i * gap));
  }

  private readonly recipes: Record<SoundName, (v: number) => void> = {
    click: (v) => this.tone('triangle', 520, 680, 0.07, 0.25 * v),
    start: (v) => this.notes([392, 523, 659, 784], 0.09, 0.2, 0.3 * v),
    // A guard's whistle: they're off.
    guards: (v) => {
      for (const d of [0, 0.16]) this.tone('sine', 1500, 1750, d ? 0.35 : 0.12, 0.22 * v, d);
    },
    shake: (v) => this.leaves(4, 0.11, 4200, 0.45 * v),
    strain: (v) => {
      this.tone('sawtooth', 95 + Math.random() * 15, 140, 0.22, 0.07 * v);
      this.leaves(1, 0.16, 3200, 0.16 * v);
    },
    greatShake: (v) => {
      this.tone('sine', 110, 45, 0.4, 0.6 * v);
      this.leaves(7, 0.13, 3300, 0.6 * v);
    },
    land: (v) => this.tone('sine', 190, 85, 0.09, 0.3 * v),
    pickup: (v) => {
      const p = 620 * (1 + Math.random() * 0.12);
      this.tone('triangle', p, p * 1.6, 0.1, 0.35 * v);
    },
    drop: (v) => {
      this.tone('triangle', 560, 260, 0.14, 0.32 * v);
      this.rustle(1500, 0.12, 0.2 * v);
    },
    alert: (v) => {
      this.tone('square', 880, 880, 0.07, 0.1 * v);
      this.tone('square', 1175, 1175, 0.13, 0.1 * v, 0.08);
    },
    caught: (v) => {
      this.tone('sawtooth', 620, 150, 0.32, 0.2 * v);
      this.rustle(900, 0.2, 0.3 * v);
    },
    // Confetti cannons (in time with ui/confetti.ts), a brass fanfare and a last big chord.
    win: (v) => {
      for (const d of [0, 0.7, 1.5]) {
        this.tone('sine', 240, 60, 0.16, 0.4 * v, d);
        this.rustle(2600, 0.3, 0.3 * v, d);
      }
      const brass = (pitch: number, at: number, seconds: number, volume: number) => {
        this.tone('sawtooth', pitch, pitch, seconds, volume * 0.3 * v, at);
        this.tone('triangle', pitch, pitch, seconds, volume * v, at);
      };
      for (const [pitch, at, seconds] of [[523, 0.05, 0.16], [523, 0.2, 0.16], [523, 0.35, 0.16], [659, 0.5, 0.35], [523, 0.8, 0.18], [659, 0.95, 0.18], [784, 1.1, 0.4]]) brass(pitch, at, seconds, 0.24);
      for (const pitch of [523, 659, 784, 1047]) brass(pitch, 1.5, 1.3, 0.14);
      [1047, 1319, 1568, 2093, 1568, 2093].forEach((p, i) => this.tone('triangle', p, p, 0.2, 0.1 * v, 1.6 + i * 0.1));
    },
    lose: (v) => this.notes([392, 349, 311, 262], 0.18, 0.35, 0.32 * v),
  };
}
