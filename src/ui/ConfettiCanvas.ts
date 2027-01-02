import { Confetti } from './confetti.ts';
import { byId } from './dom.ts';

/** Screen pixels per confetti pixel: chunky, like the rest of the art. */
const SCALE = 3;

/** Draws the confetti over the game and behind the result card. */
export class ConfettiCanvas {
  private readonly canvas = byId<HTMLCanvasElement>('confetti');
  private confetti: Confetti | null = null;

  start(): void {
    this.confetti = new Confetti();
    this.canvas.hidden = false;
  }

  stop(): void {
    this.confetti = null;
    this.canvas.hidden = true;
  }

  update(dt: number): void {
    if (!this.confetti) return;
    const { canvas } = this;
    const w = Math.ceil(window.innerWidth / SCALE);
    const h = Math.ceil(window.innerHeight / SCALE);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    this.confetti.update(dt, w, h);
    const g = canvas.getContext('2d');
    g?.clearRect(0, 0, w, h);
    for (const p of this.confetti.pieces) {
      if (!g) break;
      // Turning over: it looks thinner edge on.
      const tall = Math.max(1, Math.round(p.h * Math.abs(Math.cos(p.turn))));
      g.fillStyle = p.color;
      g.fillRect(Math.round(p.x), Math.round(p.y), p.w, tall);
    }
    if (this.confetti.done) this.stop();
  }

  get count(): number {
    return this.confetti?.pieces.length ?? 0;
  }
}
