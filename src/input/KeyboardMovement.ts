import Phaser from 'phaser';
import type { Vec2 } from '../collision/geometry.ts';
import type { MovementSource } from './MovementSource.ts';

const KEY = Phaser.Input.Keyboard.KeyCodes;

/** WASD + arrow keys → 8-directional movement intent. */
export class KeyboardMovement implements MovementSource {
  private readonly keys: Record<'up' | 'down' | 'left' | 'right', Phaser.Input.Keyboard.Key[]>;

  constructor(scene: Phaser.Scene) {
    const kb = scene.input.keyboard;
    if (!kb) throw new Error('Keyboard input is not available');
    // addKey captures the key, so arrows/space never scroll the page.
    const add = (...codes: number[]) => codes.map((c) => kb.addKey(c, true, false));
    this.keys = {
      up: add(KEY.W, KEY.UP),
      down: add(KEY.S, KEY.DOWN),
      left: add(KEY.A, KEY.LEFT),
      right: add(KEY.D, KEY.RIGHT),
    };
    // Releasing keys while the window is unfocused would otherwise leave them
    // "held"; clear everything when focus is lost.
    scene.game.events.on(Phaser.Core.Events.BLUR, () => kb.resetKeys());
  }

  getMovement(): Vec2 {
    const held = (list: Phaser.Input.Keyboard.Key[]) => list.some((k) => k.isDown);
    const x = (held(this.keys.right) ? 1 : 0) - (held(this.keys.left) ? 1 : 0);
    const y = (held(this.keys.down) ? 1 : 0) - (held(this.keys.up) ? 1 : 0);
    // Normalisation to unit length happens in the motor.
    return { x, y };
  }
}
