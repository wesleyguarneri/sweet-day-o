import Phaser from 'phaser';
import type { Effort } from './CharacterMotor.ts';
import type { CharacterDef } from './characterDefs.ts';
import { DIRECTIONS, type Direction } from './movement.ts';

export type CharacterAnimState = 'idle' | 'walk' | Effort;

export function characterAnimKey(def: CharacterDef, state: CharacterAnimState, dir: Direction): string {
  return `${def.id}-${state}-${dir}`;
}

/** Register idle + walk animations for all eight directions, and shaking a tree for the sides (idempotent). */
export function registerCharacterAnimations(anims: Phaser.Animations.AnimationManager, def: CharacterDef): void {
  for (const dir of DIRECTIONS) {
    const make = (state: CharacterAnimState, frames: number[], frameRate: number, row = def.rows[dir]) => {
      const rowStart = row * def.framesPerRow;
      const key = characterAnimKey(def, state, dir);
      if (anims.exists(key)) return;
      anims.create({
        key,
        frames: anims.generateFrameNumbers(def.textureKey, { frames: frames.map((f) => rowStart + f) }),
        frameRate,
        repeat: -1,
      });
    };
    make('idle', def.idleFrames, def.idleFrameRate);
    make('walk', def.walkFrames, def.walkFrameRate);
    if (!def.efforts || (dir !== 'left' && dir !== 'right')) continue;
    for (const state of ['shake', 'heave'] as const) make(state, def.efforts[state].frames, def.efforts[state].frameRate, def.efforts.rows[dir]);
  }
}
