import { CollisionWorld } from '../collision/CollisionWorld.ts';
import { type MapData, mapPixelBounds } from './MapData.ts';
import { worldColliders, objectDef } from './objectCatalog.ts';

/**
 * How far (in bilinear field units) characters may wade onto the drawn
 * shoreline before water blocks them. Lets feet touch the water's edge.
 */
const SHORE_MARGIN = 0.08;

/** What guards can't see through: hedges, buildings and thick woods. */
export function buildSightWorld(map: MapData): CollisionWorld {
  const world = new CollisionWorld(mapPixelBounds(map));
  for (const o of map.objects) {
    const tag = objectDef(o.kind).tag;
    if (tag !== 'hedge' && tag !== 'building') continue;
    for (const c of worldColliders(o.kind, o.x, o.y, o.flipX)) world.addStatic(c, tag);
  }
  for (const r of map.blockers) world.addStatic(r, 'boundary');
  return world;
}

/** Build the static collision world for a map. */
export function buildCollisionWorld(map: MapData): CollisionWorld {
  const world = new CollisionWorld(mapPixelBounds(map));
  for (const o of map.objects) {
    const tag = objectDef(o.kind).tag;
    for (const c of worldColliders(o.kind, o.x, o.y, o.flipX)) world.addStatic(c, tag);
  }
  for (const r of map.blockers) world.addStatic(r, 'boundary');
  const water = map.terrain.water;
  world.addField((x, y) => water.containsPoint(x, y, map.tileSize, SHORE_MARGIN));
  for (const r of map.walkableOverrides) world.addWalkableOverride(r);
  return world;
}
