// Data describing each character: Pip the fox (in four scarf colours, one per
// local player) and the wolf guard.

import { GUARD_TUNING } from '../guards/guardTuning.ts';
import type { Effort, MotorConfig } from './CharacterMotor.ts';
import type { Direction } from './movement.ts';

export interface CharacterDef {
  id: string;
  displayName: string;
  /** Texture key of the spritesheet (see assets/assetManifest.ts). */
  textureKey: string;
  frameWidth: number;
  frameHeight: number;
  /** Pixel inside a frame that sits on the character's ground position. */
  anchor: { x: number; y: number };
  /** Spritesheet row for each facing direction. */
  rows: Record<Direction, number>;
  framesPerRow: number;
  idleFrames: number[];
  walkFrames: number[];
  idleFrameRate: number;
  walkFrameRate: number;
  /** Shaking and struggling with a trunk; only drawn from the side. */
  efforts?: Record<Effort, { frames: number[]; frameRate: number }> & { rows: { left: number; right: number } };
  motor: MotorConfig;
}

export const PIP: CharacterDef = {
  id: 'pip-1',
  displayName: 'Pip',
  textureKey: 'pip-1',
  // 16x20 fox with room around it for the tail, scarf and ears to move.
  frameWidth: 24,
  frameHeight: 22,
  anchor: { x: 12, y: 20 },
  rows: { down: 0, up: 1, left: 2, right: 3, 'down-left': 6, 'down-right': 7, 'up-left': 8, 'up-right': 9 },
  framesPerRow: 8,
  idleFrames: [0, 1, 2, 3],
  walkFrames: [4, 5, 6, 7],
  idleFrameRate: 3,
  walkFrameRate: 10,
  efforts: {
    rows: { left: 4, right: 5 },
    shake: { frames: [0, 1, 2, 3], frameRate: 16 },
    heave: { frames: [4, 5, 6, 7], frameRate: 8 },
  },
  motor: {
    speed: 84,
    acceleration: 1100,
    deceleration: 1400,
    // feet-sized box: 10 x 6 px centred on the feet
    hitbox: { x: -5, y: -5, w: 10, h: 6 },
  },
};

/** The basket on a fox's back. Its frames follow the fox sheet's; each level has its own set. */
export const BASKET = { textureKey: 'basket', frameWidth: 36, frameHeight: 34, anchor: { x: 18, y: 30 }, framesPerLevel: 80, levels: 5 } as const;

/**
 * Tired faces laid over a loaded fox. Frames and anchor are the fox sheet's;
 * each level has its own set, then again with the tongue out.
 */
export const TIRED = {
  textureKey: 'tired',
  framesPerLevel: 80,
  levels: 3,
  /** Seconds between puffs of breath, per level. */
  puffEvery: [1.5, 0.9, 0.5],
  /** The tongue only comes out now and then: with every so many puffs, per level, and for this long (s). */
  tonguePuffs: [3, 4, 5],
  tongueSeconds: 0.35,
} as const;

/** A computer-controlled wolf in a guard's uniform. `speed` is its dash speed. */
export const WOLF_GUARD: CharacterDef = {
  ...PIP,
  id: 'guard',
  displayName: 'Guard',
  textureKey: 'guard',
  frameWidth: 16,
  frameHeight: 28,
  anchor: { x: 8, y: 26 },
  rows: { down: 0, up: 1, left: 2, right: 3, 'down-left': 4, 'down-right': 5, 'up-left': 6, 'up-right': 7 },
  walkFrameRate: 9,
  efforts: undefined,
  motor: { ...PIP.motor, speed: GUARD_TUNING.dashSpeed, acceleration: 700 },
};

/** Pip wearing player `index`'s scarf colour (index 0..3 → fox_1..fox_4.png). */
export function pipVariant(index: number): CharacterDef {
  return { ...PIP, id: `pip-${index + 1}`, textureKey: `pip-${index + 1}` };
}
