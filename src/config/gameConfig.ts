// Global, engine-agnostic constants for Sweet Day-O.

/** Size of one map tile (and of one tileset cell) in art pixels. */
export const TILE_SIZE = 16;

/** Map dimensions for the orchard, in tiles. */
export const MAP_WIDTH_TILES = 96;
export const MAP_HEIGHT_TILES = 72;

/**
 * Camera zoom is always a whole number so pixel art stays crisp. The zoom is
 * chosen so roughly this many art pixels are visible across the viewport.
 */
export const VIEW = {
  targetWidth: 360,
  targetHeight: 250,
  minZoom: 1,
  /** Phones: anything smaller is too tiny to see. */
  touchMinZoom: 2,
  maxZoom: 8,
} as const;

/** Render ordering. Y-sorted objects use OBJECTS + their ground y. */
export const DEPTH = {
  grass: 0,
  dirt: 1,
  cobble: 2,
  soil: 3,
  water: 4,
  decal: 5,
  objects: 10,
  /** Above every y-sorted object (max world y is ~1200). */
  fallingFruit: 20_000,
  tags: 30_000,
  debug: 100_000,
} as const;

export const BACKGROUND_COLOR = '#1f3a26';

/**
 * Longest frame (seconds) we simulate. Movement inside a frame is split into
 * 1/60 s steps, so this only caps catch-up after a stall (e.g. a background tab).
 */
export const MAX_FRAME_DT = 1 / 4;
