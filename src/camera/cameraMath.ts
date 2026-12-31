// Engine-free camera maths: whole-number zoom selection and the group spread
// limit for local multiplayer.

import { VIEW } from '../config/gameConfig.ts';
import type { Spread } from '../players/groupLeash.ts';

/** Whole-number zoom that shows roughly VIEW.targetWidth x targetHeight art px. */
export function pickZoom(viewWidth: number, viewHeight: number, minZoom: number = VIEW.minZoom): number {
  const z = Math.round(Math.min(viewWidth / VIEW.targetWidth, viewHeight / VIEW.targetHeight));
  return Math.min(VIEW.maxZoom, Math.max(minZoom, z));
}

/** Most zoomed-out level allowed for a base zoom (keeps the art readable). */
export function minGroupZoom(baseZoom: number): number {
  return Math.max(1, Math.ceil(baseZoom / 2));
}

/** Screen margin (world px) kept around the group: room for heads and tags. */
export const GROUP_MARGIN = { x: 24, top: 40, bottom: 16 } as const;
/** Slack (world px) the group must leave to *stay* at the current zoom — we
 * start zooming out a little before anyone reaches the screen edge. */
const STAY_SLACK = 16;
/** Slack required to zoom back *in* (larger than STAY_SLACK → no flicker). */
const ZOOM_IN_SLACK = 40;

/**
 * Largest whole zoom in [minZoom, baseZoom] at which a group of size
 * (spanW x spanH) plus margins fits in the viewport. `current` adds
 * hysteresis: staying needs a little slack, zooming in needs more.
 */
export function pickGroupZoom(
  spanW: number,
  spanH: number,
  viewW: number,
  viewH: number,
  baseZoom: number,
  current: number,
): number {
  const minZ = minGroupZoom(baseZoom);
  const needW = spanW + GROUP_MARGIN.x * 2;
  const needH = spanH + GROUP_MARGIN.top + GROUP_MARGIN.bottom;
  for (let z = baseZoom; z > minZ; z--) {
    const slack = z > current ? ZOOM_IN_SLACK : z === current ? STAY_SLACK : 0;
    if (needW + slack <= viewW / z && needH + slack <= viewH / z) return z;
  }
  return minZ;
}

/** How far apart (world px) players may stand so the group fits at `minZoom`. */
export function groupSpread(viewW: number, viewH: number, baseZoom: number): Spread {
  const z = minGroupZoom(baseZoom);
  return {
    w: Math.max(16, viewW / z - GROUP_MARGIN.x * 2),
    h: Math.max(16, viewH / z - GROUP_MARGIN.top - GROUP_MARGIN.bottom),
  };
}
