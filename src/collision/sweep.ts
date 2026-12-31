import type { CollisionWorld } from './CollisionWorld.ts';
import type { Rect, Vec2 } from './geometry.ts';

/** Can a box (relative to its ground point) travel straight from a to b? */
export function clearLine(world: CollisionWorld, box: Rect, a: Vec2, b: Vec2, step = 3): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
  for (let i = 0; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n;
    const y = a.y + ((b.y - a.y) * i) / n;
    if (world.isBlocked({ x: x + box.x, y: y + box.y, w: box.w, h: box.h })) return false;
  }
  return true;
}
