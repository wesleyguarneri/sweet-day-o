import type { Vec2 } from '../collision/geometry.ts';
import { applyDeadzone } from './deadzone.ts';

/** Share of the stick's travel that already gives full speed. */
const FULL_SPEED_AT = 0.7;
const DEADZONE = 0.2;

/** Turn a finger's offset from the stick's centre into a movement and a knob position (px). */
export function readStick(dx: number, dy: number, travel: number): { move: Vec2; knob: Vec2 } {
  const mag = Math.hypot(dx, dy);
  const k = mag > travel ? travel / mag : 1;
  const full = travel * FULL_SPEED_AT;
  return { move: applyDeadzone(dx / full, dy / full, DEADZONE), knob: { x: dx * k, y: dy * k } };
}
