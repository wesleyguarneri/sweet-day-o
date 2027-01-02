import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import { clearLine } from '../collision/sweep.ts';

/** Width (radians) of a spill to one side. */
const SPILL_ANGLE = (Math.PI * 2) / 3;

/**
 * Landing points for `count` fruit spilled at `from`. Every point can be
 * walked to in a straight line, so nothing ends up behind a wall. The spill
 * is wider the more there is; in tight corners fruit may pile up. With
 * `toward`, it lands on that side where there is room.
 */
export function scatterSpots(
  world: CollisionWorld,
  standBox: Rect,
  from: Vec2,
  count: number,
  random: () => number,
  toward?: Vec2,
): Vec2[] {
  const spots: Vec2[] = [];
  // Dropped fruit lands out of reach, or the next press would pick it up again.
  const minRadius = toward ? 22 : 14;
  const maxRadius = (toward ? 34 : 28) + Math.min(44, count * 0.7);
  for (let n = 0; n < count; n++) {
    let pick: Vec2 | null = null;
    for (let attempt = 0; attempt < 16; attempt++) {
      const angle: number = toward && (pick || attempt < 10) ? Math.atan2(toward.y, toward.x) + (random() - 0.5) * SPILL_ANGLE : random() * Math.PI * 2;
      const r = minRadius + Math.sqrt(random()) * (maxRadius - minRadius);
      const p: Vec2 = { x: Math.round(from.x + Math.cos(angle) * r), y: Math.round(from.y + Math.sin(angle) * r * 0.8) };
      if (!clearLine(world, standBox, from, p)) continue;
      pick = p;
      if (!spots.some((s) => Math.abs(s.x - p.x) < 9 && Math.abs(s.y - p.y) < 6)) break;
    }
    spots.push(pick ?? { x: Math.round(from.x), y: Math.round(from.y) });
  }
  return spots;
}
