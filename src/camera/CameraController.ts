// Smooth top-down follow camera.
//
// * Follows the centroid of any number of targets (one player today; several
//   players later).
// * Exponential smoothing that is frame-rate independent.
// * Integer zoom chosen from the viewport size so pixels stay square & crisp.
// * Clamped to the map so nothing outside the world is ever shown.

import Phaser from 'phaser';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import { VIEW } from '../config/gameConfig.ts';

export interface CameraTarget {
  readonly x: number;
  readonly y: number;
}

/** Whole-number zoom that shows roughly VIEW.targetWidth x targetHeight art px. */
export function pickZoom(viewWidth: number, viewHeight: number): number {
  const z = Math.round(Math.min(viewWidth / VIEW.targetWidth, viewHeight / VIEW.targetHeight));
  return Math.min(VIEW.maxZoom, Math.max(VIEW.minZoom, z));
}

export class CameraController {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private targets: CameraTarget[] = [];
  private focus: Vec2 = { x: 0, y: 0 };
  /** Higher = snappier. ~8 feels natural for a walking character. */
  smoothing = 8;
  /** Vertical framing offset: characters are tall, so look slightly above the feet. */
  private readonly lookOffsetY = -8;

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
    this.focus = this.desiredFocus();
    this.apply();
  }

  /** Re-pick zoom for the current viewport size. */
  fitToViewport(width: number, height: number): void {
    this.camera.setZoom(pickZoom(width, height));
    this.apply();
  }

  update(dt: number): void {
    const goal = this.desiredFocus();
    const t = 1 - Math.exp(-this.smoothing * dt);
    this.focus.x += (goal.x - this.focus.x) * t;
    this.focus.y += (goal.y - this.focus.y) * t;
    // Settle exactly once we are sub-pixel close, to avoid endless micro-drift.
    if (Math.abs(goal.x - this.focus.x) < 0.05) this.focus.x = goal.x;
    if (Math.abs(goal.y - this.focus.y) < 0.05) this.focus.y = goal.y;
    this.apply();
  }

  private desiredFocus(): Vec2 {
    if (this.targets.length === 0) return { ...this.focus };
    let x = 0;
    let y = 0;
    for (const t of this.targets) {
      x += t.x;
      y += t.y;
    }
    return { x: x / this.targets.length, y: y / this.targets.length + this.lookOffsetY };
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
