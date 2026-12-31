import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import { clearLine } from '../collision/sweep.ts';

/**
 * Landing points for `count` fruit spilled at `from`. Every point can be
 * walked to in a straight line, so nothing ends up behind a wall. The spill
 * is wider the more there is; in tight corners fruit may pile up.
 */
export function scatterSpots(
  world: CollisionWorld,
  standBox: Rect,
  from: Vec2,
  count: number,
  random: () => number,
): Vec2[] {
  const spots: Vec2[] = [];
  const maxRadius = 28 + Math.min(44, count * 0.7);
  for (let n = 0; n < count; n++) {
    let pick: Vec2 | null = null;
    for (let attempt = 0; attempt < 16; attempt++) {
      const angle = random() * Math.PI * 2;
      const r = 14 + Math.sqrt(random()) * (maxRadius - 14);
      const p = { x: Math.round(from.x + Math.cos(angle) * r), y: Math.round(from.y + Math.sin(angle) * r * 0.8) };
      if (!clearLine(world, standBox, from, p)) continue;
      pick = p;
      if (!spots.some((s) => Math.abs(s.x - p.x) < 5 && Math.abs(s.y - p.y) < 4)) break;
    }
    spots.push(pick ?? { x: Math.round(from.x), y: Math.round(from.y) });
  }
  return spots;
}
