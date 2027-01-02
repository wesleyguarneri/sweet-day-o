// The more fruit a fox carries, the slower it runs. On Hard, guards chase at 71.8 px/s
// and dash at 88; an ordinary fox runs at 84.

export interface SpeedStage {
  /** The most fruit a fox can carry and still be in this stage. */
  readonly upTo: number;
  /** Multiplies the fox's ordinary speed. */
  readonly scale: number;
}

/** Fastest first. Fully loaded, a fox outruns a guard that isn't dashing on Easy and Normal, but not quite on Hard. */
export const SPEED_STAGES: readonly SpeedStage[] = [
  { upTo: 9, scale: 1.12 }, // 94 px/s
  { upTo: 24, scale: 1 }, // 84
  { upTo: 34, scale: 0.92 }, // 77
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

/** How worn out a fox looks, one step each time its load slows it down: 0 = fresh, 1 = panting, 2 = red cheeks, 3 = red in the face. */
export function tiredLevel(carried: number): number {
  return speedStage(carried);
}
