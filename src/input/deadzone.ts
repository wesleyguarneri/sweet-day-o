import type { Vec2 } from '../collision/geometry.ts';

/** Stick values below this magnitude are ignored (worn sticks drift). */
const DEADZONE = 0.25;

/** Rescale a stick so the deadzone edge is 0 and full tilt is 1. */
export function applyDeadzone(x: number, y: number, deadzone = DEADZONE): Vec2 {
  const mag = Math.hypot(x, y);
  if (mag < deadzone) return { x: 0, y: 0 };
  const scaled = Math.min(1, (mag - deadzone) / (1 - deadzone));
  return { x: (x / mag) * scaled, y: (y / mag) * scaled };
}
