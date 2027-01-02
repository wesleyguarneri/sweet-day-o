// Engine-free rules of one round. The foxes share a single fruit goal, which
// grows with the number of foxes, and have three minutes to reach it. If time
// runs out first, the guards win.

/** Fruit the team needs per fox: 30 alone, 60 for two, 90 for three… */
export const FRUIT_GOAL_PER_PLAYER = 30;

/** Longest a round can last (seconds). */
export const ROUND_SECONDS = 180;

/** Guards stand still for this long at the start of a round (seconds). */
export const GUARD_HOLD_SECONDS = 5;

/** Seconds after a round ends before a button press can choose what's next,
 * so someone still mashing "shake" doesn't skip the result. */
export const RESTART_DELAY = 1;
/** After a win the foxes cheer first; the card shows up during this time (s, see #menu-result.win). */
export const CHEER_SECONDS = 2;

export type Outcome = 'foxes' | 'guards';

export function teamGoal(playerCount: number): number {
  return FRUIT_GOAL_PER_PLAYER * Math.max(1, playerCount);
}

/** Guards in a round, however many foxes there are (unless switched off in Settings). */
export const GUARD_COUNT = 2;

export class Round {
  /** Seconds played; stops when the round ends. */
  elapsed = 0;
  outcome: Outcome | null = null;
  private endedFor = 0;

  get over(): boolean {
    return this.outcome !== null;
  }

  /** Whole seconds left on the clock. */
  get secondsLeft(): number {
    return Math.max(0, Math.ceil(ROUND_SECONDS - this.elapsed - 1e-6));
  }

  /** Whole seconds until the guards may move (0 once they can). */
  get guardHoldLeft(): number {
    return Math.max(0, Math.ceil(GUARD_HOLD_SECONDS - this.elapsed - 1e-6));
  }

  /** True once a button press may leave the result screen. */
  get acceptsInput(): boolean {
    return this.over && this.endedFor >= (this.outcome === 'foxes' ? CHEER_SECONDS : RESTART_DELAY);
  }

  /** Advance the round. Returns the outcome only on the step the round ends. */
  update(dt: number, teamFruit: number, playerCount: number): Outcome | null {
    if (this.over) {
      this.endedFor += dt;
      return null;
    }
    this.elapsed += dt;
    // Reaching the goal on the very last step still counts.
    if (teamFruit >= teamGoal(playerCount)) this.outcome = 'foxes';
    else if (this.elapsed >= ROUND_SECONDS - 1e-6) this.outcome = 'guards';
    return this.outcome;
  }

  restart(): void {
    this.elapsed = 0;
    this.outcome = null;
    this.endedFor = 0;
  }
}
