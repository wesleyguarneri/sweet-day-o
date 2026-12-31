// The explorable orchard: composes map rendering, collision, local players,
// fruit and the camera. Game logic lives in the modules it wires together.

import Phaser from 'phaser';
import { CameraController } from '../camera/CameraController.ts';
import { ScenicPath } from '../camera/scenicPath.ts';
import { PIP } from '../characters/characterDefs.ts';
import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import { MAX_FRAME_DT } from '../config/gameConfig.ts';
import { FruitSystem } from '../fruit/FruitSystem.ts';
import { Round, teamGoal } from '../game/Round.ts';
import type { MovementSource } from '../input/MovementSource.ts';
import { PlayerManager } from '../players/PlayerManager.ts';
import { HUD_REGISTRY_KEY } from '../ui/HudScene.ts';
import { StartMenu } from '../ui/StartMenu.ts';
import { WinDialog } from '../ui/WinDialog.ts';
import { AmbientLife } from '../world/AmbientLife.ts';
import { DebugOverlay } from '../world/DebugOverlay.ts';
import { type MapData, mapPixelBounds } from '../world/MapData.ts';
import { MapRenderer } from '../world/MapRenderer.ts';
import { buildOrchardMap, MENU_TOUR } from '../world/OrchardLayout.ts';
import { buildCollisionWorld } from '../world/worldCollision.ts';

/** How fast the camera drifts over the map behind the start menu (px/s). */
const MENU_PAN_SPEED = 36;

export class WorldScene extends Phaser.Scene {
  private map!: MapData;
  private collision!: CollisionWorld;
  private players!: PlayerManager;
  private fruit!: FruitSystem;
  private cameraController!: CameraController;
  private ambient!: AmbientLife;
  private debug: DebugOverlay | null = null;
  private readonly round = new Round();
  private winDialog!: WinDialog;
  private menu!: StartMenu;
  private inMenu = true;
  private tour!: ScenicPath;
  private tourDistance = 0;
  /** People who ask their system for less motion get a still view. */
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    super('World');
  }

  create(): void {
    this.map = buildOrchardMap();
    const renderer = new MapRenderer(this, this.map);
    renderer.build();
    this.collision = buildCollisionWorld(this.map);
    this.fruit = new FruitSystem(this, this.map, this.collision, renderer.objectImages, PIP.motor.hitbox);

    this.players = new PlayerManager(this, this.collision, this.map.spawnPoints);
    this.players.addFirstPlayer();

    this.cameraController = new CameraController(this.cameras.main, mapPixelBounds(this.map));
    this.cameraController.setTargets(this.players.players.map((p) => p.character));
    this.cameraController.fitToViewport(this.scale.width, this.scale.height);
    this.cameraController.snap();
    this.players.setSpread(this.cameraController.maxSpread());
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this));

    this.ambient = new AmbientLife(this, this.map);
    this.winDialog = new WinDialog(() => this.playAgain());

    const T = this.map.tileSize;
    this.tour = new ScenicPath(MENU_TOUR.map(([x, y]) => ({ x: x * T, y: y * T })));
    this.menu = new StartMenu(() => this.startGame());
    this.menu.show();

    const params = new URLSearchParams(window.location.search);
    if (params.has('debug')) this.debug = new DebugOverlay(this, this.collision);
    if (import.meta.env.DEV || params.has('debug')) this.exposeTestHooks();
  }

  update(_time: number, deltaMs: number): void {
    // Clamp dt so a stalled tab can't produce a huge step through obstacles.
    const dt = Math.min(deltaMs / 1000, MAX_FRAME_DT);

    if (this.inMenu) {
      this.updateMenu(dt);
      return;
    }

    const before = this.players.players.length;
    const shakers = this.players.update(dt, this.round.won);
    if (this.round.acceptsRestart && this.players.anyActionPressed()) this.playAgain();
    if (this.players.players.length !== before) {
      this.cameraController.setTargets(this.players.players.map((p) => p.character));
    }

    const collectors = this.players.players.map((p) => p.character);
    const positions = collectors.map((c) => ({ x: c.x, y: c.y }));
    for (const p of shakers) this.fruit.shake({ x: p.character.x, y: p.character.y }, positions);
    // Once the round is won, fruit stays where it is and the counts are final.
    for (const pick of this.fruit.update(dt, this.round.won ? [] : collectors)) {
      this.players.addFruit(this.players.players[pick.collector]);
    }
    if (this.round.update(dt, this.players.teamFruit, this.players.players.length)) {
      this.winDialog.show(this.players.teamFruit, this.players.players.length);
    }

    this.cameraController.update(dt);
    this.ambient.update(dt);
    this.debug?.drawHitboxes(this.players.players.map((p) => p.character.motor.hitboxAt()));
  }

  /** Behind the menu: the camera tours the map and the foxes wait. */
  private updateMenu(dt: number): void {
    this.players.update(dt, true);
    if (this.players.anyActionPressed()) {
      this.startGame();
      return;
    }
    if (!this.reducedMotion.matches) this.tourDistance += MENU_PAN_SPEED * dt;
    this.cameraController.lookAt(this.tour.pointAt(this.tourDistance));
    this.ambient.update(dt);
  }

  private startGame(): void {
    if (!this.inMenu) return;
    this.inMenu = false;
    this.menu.hide();
    this.cameraController.snap();
    // The HUD draws nothing until it is given the players.
    this.registry.set(HUD_REGISTRY_KEY, this.players);
  }

  /** Start the next round with the same players. */
  private playAgain(): void {
    if (!this.round.won) return;
    this.winDialog.hide();
    this.round.restart();
    this.fruit.reset();
    this.players.resetRound();
    this.cameraController.snap();
  }

  private onResize(size: Phaser.Structs.Size): void {
    this.cameraController.fitToViewport(size.width, size.height);
    this.players.setSpread(this.cameraController.maxSpread());
  }

  /** Development-only handle used by automated browser tests. */
  private exposeTestHooks(): void {
    const scene = this;
    const player = (i: number) => scene.players.players.find((p) => p.index === i);
    (window as unknown as { __sweetDay: unknown }).__sweetDay = {
      /** Player 1's motor state (Phase 1 compatibility). */
      get player() {
        return player(0)?.character.motor.snapshot();
      },
      get players() {
        return scene.players.players.map((p) => ({
          index: p.index,
          controls: p.controls.id,
          fruit: p.fruit,
          anim: p.character.sprite.anims.currentAnim?.key ?? null,
          texture: p.character.sprite.texture.key,
          tag: p.character.tagFrame,
          ...p.character.motor.snapshot(),
        }));
      },
      get inMenu() {
        return scene.inMenu;
      },
      get round() {
        const n = scene.players.players.length;
        return { won: scene.round.won, total: scene.players.teamFruit, goal: teamGoal(n) };
      },
      addFruit(amount: number, index = 0) {
        const p = player(index);
        if (p) scene.players.addFruit(p, amount);
      },
      get camera() {
        const c = scene.cameras.main;
        return { scrollX: c.scrollX, scrollY: c.scrollY, zoom: c.zoom, width: c.width, height: c.height, worldView: { ...c.worldView } };
      },
      get anim() {
        return player(0)?.character.sprite.anims.currentAnim?.key ?? null;
      },
      get spread() {
        return scene.cameraController.maxSpread();
      },
      get fruit() {
        return {
          hanging: scene.fruit.hangingTotal,
          ground: scene.fruit.ground.map((g) => ({ kind: g.kind, x: g.x, y: g.y, collectible: g.collectible })),
          trees: scene.fruit.trees.map((t) => ({ kind: t.kind, x: t.x, y: t.y, trunk: t.trunk, hanging: t.state.hangingCount })),
        };
      },
      map: { width: this.map.widthTiles * this.map.tileSize, height: this.map.heightTiles * this.map.tileSize, objects: this.map.objects.length },
      teleport(x: number, y: number, index = 0) {
        player(index)?.character.teleport(x, y);
        scene.cameraController.snap();
      },
      /** Steer a player with a fixed vector (null = back to their controls). */
      steer(x: number | null, y = 0, index = 0) {
        const p = player(index);
        if (!p) return;
        const fixed: MovementSource | null = x === null ? null : { getMovement: () => ({ x, y }) };
        p.character.setMovementSource(fixed ?? p.controls);
      },
      shake(index = 0) {
        const p = player(index);
        const all = scene.players.players.map((q) => ({ x: q.character.x, y: q.character.y }));
        return p ? scene.fruit.shake({ x: p.character.x, y: p.character.y }, all) : -1;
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
