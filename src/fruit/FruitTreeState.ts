// Engine-free state of one fruit tree: which spots carry fruit, regrowth
// timers and the shake cooldown.

import { FRUIT_TUNING } from './fruitCatalog.ts';

export type RandomFn = () => number;

export interface FruitSpotState {
  /** Does fruit grow here this round? */
  bears: boolean;
  hanging: boolean;
  /** Seconds until regrowth (only meaningful while not hanging). */
  regrowIn: number;
}

export class FruitTreeState {
  readonly spots: FruitSpotState[];
  private cooldown = 0;

  constructor(spotCount: number) {
    this.spots = Array.from({ length: spotCount }, () => ({ bears: true, hanging: true, regrowIn: 0 }));
  }

  get hangingCount(): number {
    return this.spots.reduce((n, s) => n + (s.hanging ? 1 : 0), 0);
  }

  get canShake(): boolean {
    return this.cooldown <= 0;
  }

  /**
   * Shake the tree. Returns the indices of the spots whose fruit falls (empty
   * array if on cooldown or bare). `maxDrops` lets the caller cap the drop
   * count (e.g. when the ground is full).
   */
  shake(random: RandomFn, maxDrops: number = FRUIT_TUNING.dropsPerShake): number[] {
    if (!this.canShake) return [];
    this.cooldown = FRUIT_TUNING.shakeCooldown;
    const hanging = this.spots.map((s, i) => (s.hanging ? i : -1)).filter((i) => i >= 0);
    const dropped: number[] = [];
    const count = Math.min(Math.max(0, maxDrops), hanging.length);
    for (let k = 0; k < count; k++) {
      const pick = Math.floor(random() * hanging.length);
      const index = hanging.splice(Math.min(pick, hanging.length - 1), 1)[0];
      const spot = this.spots[index];
      spot.hanging = false;
      spot.regrowIn = FRUIT_TUNING.regrowSeconds;
      dropped.push(index);
    }
    return dropped;
  }

  /** New round: `count` random spots bear fruit, now and when it regrows; the rest stay empty. */
  fill(count: number, random: RandomFn): void {
    this.cooldown = 0;
    const order = this.spots.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const chosen = new Set(order.slice(0, count));
    this.spots.forEach((s, i) => {
      s.bears = s.hanging = chosen.has(i);
      s.regrowIn = 0;
    });
  }

  /** Advance timers. Returns the indices of spots that regrew this step. */
  update(dt: number): number[] {
    this.cooldown = Math.max(0, this.cooldown - dt);
    const regrown: number[] = [];
    this.spots.forEach((s, i) => {
      if (s.hanging || !s.bears) return;
      s.regrowIn -= dt;
      if (s.regrowIn <= 0) {
        s.hanging = true;
        s.regrowIn = 0;
        regrown.push(i);
      }
    });
    return regrown;
  }
}
