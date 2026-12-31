// Small touches that make the orchard feel alive: butterflies drifting over
// flower beds. Purely cosmetic — no collision, no gameplay.

import Phaser from 'phaser';
import { ASSET_KEYS } from '../assets/assetManifest.ts';
import { DEPTH } from '../config/gameConfig.ts';
import type { MapData } from './MapData.ts';
import { Rng } from './rng.ts';

interface Butterfly {
  sprite: Phaser.GameObjects.Sprite;
  homeX: number;
  homeY: number;
  rx: number;
  ry: number;
  speed: number;
  phase: number;
}

const COLORS = ['white', 'yellow', 'pink'] as const;
const FLOWER_KINDS = new Set(['flowers_red', 'flowers_yellow', 'flowers_blue', 'flowers_white', 'flowers_pink', 'flowers_purple', 'tulips', 'sunflower']);

export class AmbientLife {
  private readonly butterflies: Butterfly[] = [];
  private time = 0;

  constructor(scene: Phaser.Scene, map: MapData, count = 14) {
    for (const color of COLORS) {
      const key = `butterfly-${color}`;
      if (!scene.anims.exists(key)) {
        scene.anims.create({
          key,
          frames: [0, 1].map((f) => ({ key: ASSET_KEYS.objects, frame: `butterfly_${color}_${f}` })),
          frameRate: 8,
          repeat: -1,
        });
      }
    }
    const flowers = map.objects.filter((o) => FLOWER_KINDS.has(o.kind));
    const rng = new Rng(0xb077e);
    for (let i = 0; i < count && flowers.length > 0; i++) {
      const home = flowers[Math.floor(rng.next() * flowers.length)];
      const color = COLORS[i % COLORS.length];
      const sprite = scene.add.sprite(home.x, home.y - 12, ASSET_KEYS.objects, `butterfly_${color}_0`);
      sprite.play({ key: `butterfly-${color}`, startFrame: i % 2 });
      this.butterflies.push({
        sprite,
        homeX: home.x,
        homeY: home.y - 14,
        rx: rng.range(10, 26),
        ry: rng.range(6, 14),
        speed: rng.range(0.5, 1.1),
        phase: rng.range(0, Math.PI * 2),
      });
    }
  }

  update(dt: number): void {
    this.time += dt;
    for (const b of this.butterflies) {
      const t = this.time * b.speed + b.phase;
      const x = b.homeX + Math.sin(t) * b.rx + Math.sin(t * 2.3) * 3;
      const y = b.homeY + Math.sin(t * 1.7) * b.ry + Math.sin(t * 5) * 1.5;
      b.sprite.setPosition(Math.round(x), Math.round(y));
      b.sprite.setFlipX(Math.cos(t) < 0);
      // Fly above whatever they hover over.
      b.sprite.setDepth(DEPTH.objects + y + 24);
    }
  }
}
