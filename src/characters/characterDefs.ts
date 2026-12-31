// Data describing each playable character. Only Pip exists for now; future
// characters (and per-player colour variants) are new entries here.

import type { MotorConfig } from './CharacterMotor.ts';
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
  motor: MotorConfig;
}

export const PIP: CharacterDef = {
  id: 'pip',
  displayName: 'Pip',
  textureKey: 'pip',
  frameWidth: 16,
  frameHeight: 20,
  anchor: { x: 8, y: 18 },
  rows: { down: 0, up: 1, left: 2, right: 3 },
  framesPerRow: 8,
  idleFrames: [0, 1, 2, 3],
  walkFrames: [4, 5, 6, 7],
  idleFrameRate: 3,
  walkFrameRate: 10,
  motor: {
    speed: 84,
    acceleration: 1100,
    deceleration: 1400,
    // feet-sized box: 10 x 6 px centred on the feet
    hitbox: { x: -5, y: -5, w: 10, h: 6 },
  },
};
