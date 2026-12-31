import Phaser from 'phaser';
import type { CharacterDef } from './characterDefs.ts';
import { DIRECTIONS, type Direction } from './movement.ts';

export type CharacterAnimState = 'idle' | 'walk';

export function characterAnimKey(def: CharacterDef, state: CharacterAnimState, dir: Direction): string {
  return `${def.id}-${state}-${dir}`;
}

/** Register idle + walk animations for all four directions (idempotent). */
export function registerCharacterAnimations(anims: Phaser.Animations.AnimationManager, def: CharacterDef): void {
  for (const dir of DIRECTIONS) {
    const rowStart = def.rows[dir] * def.framesPerRow;
    const make = (state: CharacterAnimState, frames: number[], frameRate: number) => {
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
  }
}
