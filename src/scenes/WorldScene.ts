// The explorable orchard: composes map rendering, collision, the player
// character, input and the camera. Game logic lives in the modules it wires
// together, not here.

import Phaser from 'phaser';
import { CameraController } from '../camera/CameraController.ts';
import { Character } from '../characters/Character.ts';
import { PIP } from '../characters/characterDefs.ts';
import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import { MAX_FRAME_DT } from '../config/gameConfig.ts';
import { KeyboardMovement } from '../input/KeyboardMovement.ts';
import type { MovementSource } from '../input/MovementSource.ts';
import { AmbientLife } from '../world/AmbientLife.ts';
import { DebugOverlay } from '../world/DebugOverlay.ts';
import { type MapData, mapPixelBounds } from '../world/MapData.ts';
import { MapRenderer } from '../world/MapRenderer.ts';
import { buildOrchardMap } from '../world/OrchardLayout.ts';
import { buildCollisionWorld } from '../world/worldCollision.ts';

export class WorldScene extends Phaser.Scene {
  private map!: MapData;
  private collision!: CollisionWorld;
  private player!: Character;
  private cameraController!: CameraController;
  private ambient!: AmbientLife;
  private keyboard!: KeyboardMovement;
  private debug: DebugOverlay | null = null;

  constructor() {
    super('World');
  }

  create(): void {
    this.map = buildOrchardMap();
    new MapRenderer(this, this.map).build();
    this.collision = buildCollisionWorld(this.map);

    const spawn = this.map.spawnPoints[0];
    this.player = new Character(this, PIP, this.collision, spawn.x, spawn.y);
    this.keyboard = new KeyboardMovement(this);
    this.player.setMovementSource(this.keyboard);

    this.cameraController = new CameraController(this.cameras.main, mapPixelBounds(this.map));
    this.cameraController.setTargets([this.player]);
    this.cameraController.fitToViewport(this.scale.width, this.scale.height);
    this.cameraController.snap();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this));

    this.ambient = new AmbientLife(this, this.map);

    const params = new URLSearchParams(window.location.search);
    if (params.has('debug')) this.debug = new DebugOverlay(this, this.collision);
    if (import.meta.env.DEV || params.has('debug')) this.exposeTestHooks();
  }

  update(_time: number, deltaMs: number): void {
    // Clamp dt so a stalled tab can't produce a huge step through obstacles.
    const dt = Math.min(deltaMs / 1000, MAX_FRAME_DT);
    this.player.update(dt);
    this.cameraController.update(dt);
    this.ambient.update(dt);
    this.debug?.drawHitbox(this.player.motor.hitboxAt());
  }

  private onResize(size: Phaser.Structs.Size): void {
    this.cameraController.fitToViewport(size.width, size.height);
  }

  /** Development-only handle used by automated browser tests. */
  private exposeTestHooks(): void {
    const scene = this;
    (window as unknown as { __sweetDay: unknown }).__sweetDay = {
      get player() {
        return scene.player.motor.snapshot();
      },
      get camera() {
        const c = scene.cameras.main;
        return { scrollX: c.scrollX, scrollY: c.scrollY, zoom: c.zoom, width: c.width, height: c.height, worldView: { ...c.worldView } };
      },
      get anim() {
        return scene.player.sprite.anims.currentAnim?.key ?? null;
      },
      map: { width: this.map.widthTiles * this.map.tileSize, height: this.map.heightTiles * this.map.tileSize, objects: this.map.objects.length },
      teleport(x: number, y: number) {
        scene.player.motor.x = x;
        scene.player.motor.y = y;
        scene.cameraController.snap();
      },
      /** Steer with a fixed vector (null = back to keyboard). */
      steer(x: number | null, y = 0) {
        const fixed: MovementSource | null = x === null ? null : { getMovement: () => ({ x, y }) };
        scene.player.setMovementSource(fixed ?? scene.keyboard);
      },
      find(kind: string) {
        return scene.map.objects.filter((o) => o.kind === kind).map((o) => ({ x: o.x, y: o.y }));
      },
      isBlocked(x: number, y: number, w: number, h: number) {
        return scene.collision.isBlocked({ x, y, w, h });
      },
    };
  }
}
