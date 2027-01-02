// The more fruit a fox carries, the slower it runs. On Hard, guards chase at 68.4 px/s
// and dash at 83.8; an ordinary fox runs at 84.

export interface SpeedStage {
  /** The most fruit a fox can carry and still be in this stage. */
  readonly upTo: number;
  /** Multiplies the fox's ordinary speed. */
  readonly scale: number;
}

/** Fastest first. Even fully loaded, a fox just outruns a guard that isn't dashing. */
export const SPEED_STAGES: readonly SpeedStage[] = [
  { upTo: 9, scale: 1.12 }, // 94 px/s
  { upTo: 24, scale: 1 }, // 84
  { upTo: 39, scale: 0.92 }, // 77
  { upTo: Infinity, scale: 0.84 }, // 71
];

/** Which stage (0 = fastest) a fox carrying this much is in. */
export function speedStage(carried: number): number {
  return SPEED_STAGES.findIndex((s) => carried <= s.upTo);
}

export function carrySpeed(carried: number): number {
  return SPEED_STAGES[speedStage(carried)].scale;
}

/** How full the basket on a fox's back looks: 0 = empty, then one step per speed stage, up to 4 = nearly overflowing. */
export function basketLevel(carried: number): number {
  return carried === 0 ? 0 : speedStage(carried) + 1;
}

/** How worn out a fox looks: 0 = fresh, then one step each time its load slows it down. */
export function tiredLevel(carried: number): number {
  return speedStage(carried);
}

/** How much a fox keeps after one press of "drop": just little enough to reach the next faster stage, or one fruit less if it's already at its fastest. */
export function keepAfterDrop(carried: number): number {
  const stage = speedStage(carried);
  return stage > 0 ? SPEED_STAGES[stage - 1].upTo : Math.max(0, carried - 1);
}
