// Developer aid, enabled with `?debug` in the URL: draws every collider, the
// water collision field and every player's hitbox.

import Phaser from 'phaser';
import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Rect } from '../collision/geometry.ts';
import { DEPTH } from '../config/gameConfig.ts';

const TAG_COLORS: Record<string, number> = {
  tree: 0x40ff60,
  rock: 0xc0c0ff,
  building: 0xff6040,
  fence: 0xffc040,
  prop: 0xff60ff,
  plant: 0x60ffc0,
  hedge: 0x00ff90,
  boundary: 0xff0000,
};

export class DebugOverlay {
  private readonly dynamic: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, world: CollisionWorld) {
    const g = scene.add.graphics().setDepth(DEPTH.debug);
    for (const s of world.staticSolids) {
      g.lineStyle(1, TAG_COLORS[s.tag] ?? 0xffffff, 0.9);
      g.strokeRect(s.rect.x, s.rect.y, s.rect.w, s.rect.h);
    }
    // Water field, sampled every 4px.
    g.fillStyle(0x0040ff, 0.35);
    const b = world.bounds;
    for (let y = b.y; y < b.y + b.h; y += 4)
      for (let x = b.x; x < b.x + b.w; x += 4) if (world.isPointInField(x + 2, y + 2)) g.fillRect(x, y, 4, 4);
    g.lineStyle(1, 0x00ffff, 1);
    for (const o of world.walkableOverrides) g.strokeRect(o.x, o.y, o.w, o.h);
    this.dynamic = scene.add.graphics().setDepth(DEPTH.debug + 1);
  }

  drawHitboxes(rects: readonly Rect[]): void {
    this.dynamic.clear();
    this.dynamic.lineStyle(1, 0xffffff, 1);
    for (const r of rects) this.dynamic.strokeRect(r.x, r.y, r.w, r.h);
  }
}
