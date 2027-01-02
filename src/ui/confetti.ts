// Paper confetti for a win: two cannons in the bottom corners, then a shower
// from above. Only the sums are here; ConfettiCanvas draws it.

export interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Size in art pixels, seen flat on. */
  w: number;
  h: number;
  color: string;
  /** Where it is in its flutter (radians), and how fast it turns. */
  turn: number;
  spin: number;
}

/** The foxes' scarves and the fruit. */
const COLORS = ['#3cc0b4', '#e85a62', '#f4c838', '#a06cd8', '#ff9a3c', '#8fd14f', '#ff9fb0', '#fff3dc'] as const;
/** When the cannons go off (s). */
const BLASTS = [0, 0.7, 1.5] as const;
const BLAST_PIECES = 45;
const SHOWER = { from: 0.5, to: 6, perSecond: 28 } as const;
const GRAVITY = 190;
/** Paper soon slows down to this falling speed (px/s). */
const FALL = 42;

export class Confetti {
  readonly pieces: Piece[] = [];
  private age = 0;
  private blasts = 0;
  private due = 0;
  private readonly random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  /** Everything has been thrown and has fallen out of sight. */
  get done(): boolean {
    return this.age > SHOWER.to && this.pieces.length === 0;
  }

  /** Advance by dt seconds on a screen of w × h art pixels. */
  update(dt: number, w: number, h: number): void {
    this.age += dt;
    while (this.blasts < BLASTS.length && this.age >= BLASTS[this.blasts]) {
      this.blasts++;
      for (let i = 0; i < BLAST_PIECES; i++) {
        this.blast(0, 1, w, h);
        this.blast(w, -1, w, h);
      }
    }
    if (this.age > SHOWER.from && this.age <= SHOWER.to) {
      // Wider screens need more paper.
      this.due += dt * SHOWER.perSecond * Math.min(2, Math.max(0.6, w / 400));
      for (; this.due >= 1; this.due--) this.add(this.random() * w, -4, (this.random() - 0.5) * 20, FALL);
    }
    for (const p of this.pieces) {
      p.vx *= Math.exp(-1.3 * dt);
      p.vy = Math.min(FALL + p.w * 3, p.vy + GRAVITY * dt);
      p.turn += p.spin * dt;
      p.x += (p.vx + Math.sin(p.turn * 0.5) * 12) * dt;
      p.y += p.vy * dt;
    }
    for (let i = this.pieces.length - 1; i >= 0; i--) if (this.pieces[i].y > h + 6) this.pieces.splice(i, 1);
  }

  /** One piece from a cannon in a bottom corner, up and inward. */
  private blast(x: number, dir: 1 | -1, w: number, h: number): void {
    // Just fast enough for the quickest to reach the top.
    const up = Math.sqrt(2 * GRAVITY * h) * (0.5 + this.random() * 0.5);
    this.add(x, h, dir * w * (0.1 + this.random() * 0.75), -up);
  }

  private add(x: number, y: number, vx: number, vy: number): void {
    const r = this.random;
    this.pieces.push({
      x, y, vx, vy,
      w: 2 + Math.floor(r() * 2),
      h: 2 + Math.floor(r() * 3),
      color: COLORS[Math.floor(r() * COLORS.length)],
      turn: r() * Math.PI * 2,
      spin: 4 + r() * 8,
    });
  }
}
