// Smooth top-down follow camera for one or more characters.
//
// * Frames the bounding box of all targets (one player, or a whole couch).
// * Exponential smoothing that is frame-rate independent.
// * Zoom is a whole number chosen from the viewport size, so pixels stay
//   square and crisp. With several players it steps down (at most to half the
//   base zoom) to keep everyone on screen, easing between steps.
// * Clamped to the map so nothing outside the world is ever shown.
// * maxSpread() tells the player manager how far apart players may get so the
//   group always fits at the most zoomed-out level.

import Phaser from 'phaser';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import type { Spread } from '../players/groupLeash.ts';
import { VIEW } from '../config/gameConfig.ts';
import { isTouchDevice } from '../input/touchDevice.ts';
import { GROUP_MARGIN, groupSpread, pickGroupZoom, pickZoom } from './cameraMath.ts';

/** Zoom for this window on this device. */
export function deviceZoom(width: number, height: number): number {
  return pickZoom(width, height, isTouchDevice() ? VIEW.touchMinZoom : VIEW.minZoom);
}

export interface CameraTarget {
  readonly x: number;
  readonly y: number;
}

const ZOOM_OUT_SECONDS = 0.2;
const ZOOM_IN_SECONDS = 0.45;

export class CameraController {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private targets: CameraTarget[] = [];
  private focus: Vec2 = { x: 0, y: 0 };
  private baseZoom = 1;
  private targetZoom = 1;
  private zoomFrom = 1;
  private zoomT = 1;
  private zoomDuration = ZOOM_IN_SECONDS;
  /** Higher = snappier. ~8 feels natural for a walking character. */
  smoothing = 8;

  constructor(camera: Phaser.Cameras.Scene2D.Camera, world: Rect) {
    this.camera = camera;
    camera.setBounds(world.x, world.y, world.w, world.h);
    camera.setRoundPixels(true);
  }

  setTargets(targets: CameraTarget[]): void {
    this.targets = targets;
  }

  /** Jump straight to the targets (no easing) — used on spawn. */
  snap(): void {
    this.targetZoom = this.desiredZoom();
    this.zoomT = 1;
    this.camera.setZoom(this.targetZoom);
    this.focus = this.desiredFocus();
    this.apply();
  }

  /** Centre on a point at the base zoom, ignoring the targets (menu tour). */
  lookAt(p: Vec2): void {
    this.targetZoom = this.baseZoom;
    this.zoomT = 1;
    this.camera.setZoom(this.baseZoom);
    this.focus = { ...p };
    this.apply();
  }

  /** Re-pick zoom for the current viewport size. */
  fitToViewport(width: number, height: number): void {
    this.baseZoom = deviceZoom(width, height);
    this.targetZoom = this.desiredZoom();
    this.zoomT = 1;
    this.camera.setZoom(this.targetZoom);
    this.apply();
  }

  /** The zoom the camera settles at for a single player. */
  get base(): number {
    return this.baseZoom;
  }

  /** Allowed player spread for the current viewport. */
  maxSpread(): Spread {
    return groupSpread(this.camera.width, this.camera.height, this.baseZoom);
  }

  update(dt: number): void {
    // Zoom: pick the whole-number target, ease toward it.
    const want = this.desiredZoom();
    if (want !== this.targetZoom) {
      this.zoomFrom = this.camera.zoom;
      this.zoomDuration = want < this.targetZoom ? ZOOM_OUT_SECONDS : ZOOM_IN_SECONDS;
      this.targetZoom = want;
      this.zoomT = 0;
    }
    if (this.zoomT < 1) {
      this.zoomT = Math.min(1, this.zoomT + dt / this.zoomDuration);
      const e = 1 - Math.pow(1 - this.zoomT, 3); // ease-out cubic
      this.camera.setZoom(this.zoomT >= 1 ? this.targetZoom : this.zoomFrom + (this.targetZoom - this.zoomFrom) * e);
    }

    const goal = this.desiredFocus();
    const t = 1 - Math.exp(-this.smoothing * dt);
    this.focus.x += (goal.x - this.focus.x) * t;
    this.focus.y += (goal.y - this.focus.y) * t;
    // Settle exactly once we are sub-pixel close, to avoid endless micro-drift.
    if (Math.abs(goal.x - this.focus.x) < 0.05) this.focus.x = goal.x;
    if (Math.abs(goal.y - this.focus.y) < 0.05) this.focus.y = goal.y;
    this.apply();
  }

  private bounds(): { minX: number; maxX: number; minY: number; maxY: number } | null {
    if (this.targets.length === 0) return null;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const t of this.targets) {
      minX = Math.min(minX, t.x);
      maxX = Math.max(maxX, t.x);
      minY = Math.min(minY, t.y);
      maxY = Math.max(maxY, t.y);
    }
    return { minX, maxX, minY, maxY };
  }

  private desiredZoom(): number {
    const b = this.bounds();
    if (!b || this.targets.length < 2) return this.baseZoom;
    return pickGroupZoom(b.maxX - b.minX, b.maxY - b.minY, this.camera.width, this.camera.height, this.baseZoom, this.targetZoom);
  }

  private desiredFocus(): Vec2 {
    const b = this.bounds();
    if (!b) return { ...this.focus };
    // Centre the margin-padded box: characters are tall, so this looks a
    // little above the feet.
    const top = b.minY - GROUP_MARGIN.top;
    const bottom = b.maxY + GROUP_MARGIN.bottom;
    return { x: (b.minX + b.maxX) / 2, y: (top + bottom) / 2 };
  }

  private apply(): void {
    // Snap the focus to the screen-pixel grid (1/zoom art px) so the world
    // never shimmers; Phaser clamps the scroll to the camera bounds.
    const z = this.camera.zoom;
    const fx = Math.round(this.focus.x * z) / z;
    const fy = Math.round(this.focus.y * z) / z;
    this.camera.centerOn(fx, fy);
  }
}
