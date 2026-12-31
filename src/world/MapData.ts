// Engine-agnostic description of a playable map. Map builders (the authored
// orchard today; Tiled/JSON loaders or more maps later) produce this, and the
// renderer + collision builder consume it.

import type { Rect, Vec2 } from '../collision/geometry.ts';
import type { ObjectKind } from './objectCatalog.ts';
import type { TerrainField } from './TerrainField.ts';

export type TerrainLayerId = 'dirt' | 'cobble' | 'soil' | 'water';
export const TERRAIN_LAYERS: readonly TerrainLayerId[] = ['dirt', 'cobble', 'soil', 'water'];

export interface PlacedObject {
  kind: ObjectKind;
  /** World position of the object's ground anchor (see objectCatalog). */
  x: number;
  y: number;
  flipX?: boolean;
}

export type RegionKind = 'clearing' | 'orchard' | 'farm' | 'pond' | 'meadow' | 'woodland' | 'village';

/** Named areas — useful for future gameplay (fruit spawns, hunter patrols...). */
export interface MapRegion {
  id: string;
  name: string;
  kind: RegionKind;
  /** Bounds in world pixels. */
  bounds: Rect;
}

export interface MapData {
  id: string;
  name: string;
  tileSize: number;
  widthTiles: number;
  heightTiles: number;
  /** Grass tile index per map tile (row-major). */
  grass: Uint16Array;
  terrain: Record<TerrainLayerId, TerrainField>;
  objects: PlacedObject[];
  /** Extra solid rectangles not tied to a sprite (e.g. the dense forest edge). */
  blockers: Rect[];
  /** Areas that are walkable even over water (docks, bridges). */
  walkableOverrides: Rect[];
  /** Spawn points in world px; index 0 is the single-player start. */
  spawnPoints: Vec2[];
  /** Where guards start, in the order they are used. */
  guardPosts: Vec2[];
  regions: MapRegion[];
}

export function mapPixelBounds(map: MapData): Rect {
  return { x: 0, y: 0, w: map.widthTiles * map.tileSize, h: map.heightTiles * map.tileSize };
}
