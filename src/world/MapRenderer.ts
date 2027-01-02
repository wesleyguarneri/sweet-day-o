// Turns MapData into Phaser display objects: tilemap layers for the ground
// (grass + dual-grid autotiled terrain, with two-frame animated water) and
// y-sorted sprites for every environment object.

import Phaser from 'phaser';
import { ASSET_KEYS } from '../assets/assetManifest.ts';
import { DEPTH } from '../config/gameConfig.ts';
import type { MapData, TerrainLayerId } from './MapData.ts';
import { objectDef } from './objectCatalog.ts';
import { hash2 } from './rng.ts';
import { TILESET, terrainTile } from './tileset.ts';

const WATER_FRAME_MS = 650;

export class MapRenderer {
  private readonly scene: Phaser.Scene;
  private readonly map: MapData;
  private waterLayers: Phaser.Tilemaps.TilemapLayer[] = [];
  /** Image of every placed object, keyed "kind x,y" (used to animate trees). */
  readonly objectImages = new Map<string, Phaser.GameObjects.Image>();

  constructor(scene: Phaser.Scene, map: MapData) {
    this.scene = scene;
    this.map = map;
  }

  build(): void {
    this.buildGround();
    this.buildObjects();
  }

  private buildGround(): void {
    const { widthTiles: W, heightTiles: H, tileSize: T } = this.map;
    // One tile larger than the map: dual-grid layers are offset by half a tile.
    const tilemap = this.scene.make.tilemap({ tileWidth: T, tileHeight: T, width: W + 1, height: H + 1 });
    const tileset = tilemap.addTilesetImage(TILESET.key, ASSET_KEYS.tiles, T, T, TILESET.margin, TILESET.spacing);
    if (!tileset) throw new Error('Failed to create tileset');

    const grass = tilemap.createBlankLayer('grass', tileset, 0, 0, W, H);
    if (!grass) throw new Error('Failed to create grass layer');
    const grassData: number[][] = [];
    for (let y = 0; y < H; y++) grassData.push(Array.from(this.map.grass.subarray(y * W, (y + 1) * W)));
    grass.putTilesAt(grassData, 0, 0, false);
    grass.setDepth(DEPTH.grass);

    const layers: [TerrainLayerId, number][] = [
      ['dirt', DEPTH.dirt],
      ['cobble', DEPTH.cobble],
      ['soil', DEPTH.soil],
    ];
    for (const [id, depth] of layers) this.terrainLayer(tilemap, tileset, id, 0).setDepth(depth);

    // Water: two pre-built frames; we flip visibility for a gentle shimmer.
    this.waterLayers = [0, 1].map((frame) => this.terrainLayer(tilemap, tileset, 'water', frame).setDepth(DEPTH.water));
    this.waterLayers[1].setVisible(false);
    let frame = 0;
    this.scene.time.addEvent({
      delay: WATER_FRAME_MS,
      loop: true,
      callback: () => {
        frame = 1 - frame;
        this.waterLayers[0].setVisible(frame === 0);
        this.waterLayers[1].setVisible(frame === 1);
      },
    });
  }

  private terrainLayer(
    tilemap: Phaser.Tilemaps.Tilemap,
    tileset: Phaser.Tilemaps.Tileset,
    id: TerrainLayerId,
    waterFrame: number,
  ): Phaser.Tilemaps.TilemapLayer {
    const { widthTiles: W, heightTiles: H, tileSize: T } = this.map;
    const field = this.map.terrain[id];
    const layer = tilemap.createBlankLayer(`${id}-${waterFrame}`, tileset, -T / 2, -T / 2, W + 1, H + 1);
    if (!layer) throw new Error(`Failed to create ${id} layer`);
    const data: number[][] = [];
    for (let j = 0; j <= H; j++) {
      const row: number[] = [];
      for (let i = 0; i <= W; i++) {
        const seed = Math.floor(hash2(i, j, 7) * 1000);
        row.push(terrainTile(id, field.displayMask(i, j), seed, waterFrame));
      }
      data.push(row);
    }
    layer.putTilesAt(data, 0, 0, false);
    return layer;
  }

  private buildObjects(): void {
    const anims = this.scene.anims;
    for (const o of this.map.objects) {
      const def = objectDef(o.kind);
      const img = this.scene.add.image(o.x, o.y, ASSET_KEYS.objects, def.frame);
      img.setOrigin(def.ax / def.w, def.ay / def.h);
      img.setFlipX(!!o.flipX);
      img.setDepth(def.layer === 'decal' ? DEPTH.decal : DEPTH.objects + o.y);
      if (def.layer === 'ysort') this.objectImages.set(`${o.kind} ${o.x},${o.y}`, img);

      if (def.attachment) {
        const a = def.attachment;
        const key = `${o.kind}-attachment`;
        if (!anims.exists(key)) {
          anims.create({
            key,
            frames: a.frames.map((frame) => ({ key: ASSET_KEYS.objects, frame })),
            frameRate: a.frameRate,
            repeat: -1,
          });
        }
        const s = this.scene.add.sprite(o.x + a.dx, o.y + a.dy, ASSET_KEYS.objects, a.frames[0]);
        s.setDepth(DEPTH.objects + o.y + 0.5);
        s.play(key);
      }
    }
  }
}
