import type { Vec2 } from '../collision/geometry.ts';

/**
 * Anything that can steer a character: the local keyboard now; a gamepad,
 * a network-replicated player or an AI hunter later.
 */
export interface MovementSource {
  /** Desired movement direction; components in [-1, 1]. */
  getMovement(): Vec2;
}
