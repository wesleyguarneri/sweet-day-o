// Tile indices in public/assets/tiles.png (layout produced by tools/pixel/tiles.mjs).

import type { TerrainLayerId } from './MapData.ts';

export const TILESET = {
  key: 'tiles',
  tileSize: 16,
  margin: 1,
  spacing: 2,
  columns: 16,
} as const;

export const GRASS_VARIANTS = 8;

export function grassTile(variant: number): number {
  return variant % GRASS_VARIANTS;
}

export function meadowTile(variant: number): number {
  return 8 + (variant % GRASS_VARIANTS);
}

const TERRAIN_ROW: Record<TerrainLayerId, number> = { dirt: 1, cobble: 2, soil: 3, water: 4 };
const WATER_FRAME_B_ROW = 5;

/** Alternate full-coverage tiles used to break up repetition. */
const FULL_VARIANTS: Partial<Record<TerrainLayerId, number[]>> = {
  dirt: [96, 97, 98],
  cobble: [99, 100, 101],
  soil: [102, 103],
};

/**
 * Tile index for a dual-grid terrain mask, or -1 for an empty cell.
 * `variantSeed` picks an alternate tile for fully covered cells.
 */
export function terrainTile(layer: TerrainLayerId, mask: number, variantSeed = 0, waterFrame = 0): number {
  if (mask === 0) return -1;
  if (layer === 'water') {
    // Open water mixes the standard tile with three glint variants per frame.
    if (mask === 15 && variantSeed % 4 !== 0) return (waterFrame === 0 ? 104 : 107) + (variantSeed % 3);
    return (waterFrame === 0 ? TERRAIN_ROW.water : WATER_FRAME_B_ROW) * 16 + mask;
  }
  const alts = FULL_VARIANTS[layer];
  if (mask === 15 && alts && variantSeed % 4 !== 0) return alts[variantSeed % alts.length];
  return TERRAIN_ROW[layer] * 16 + mask;
}
