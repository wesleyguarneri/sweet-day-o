// Fruit on trees, shaking, falling, lying on the ground and being collected.
//
//  hanging ──shake──▶ falling ──lands──▶ on ground ──pick up──▶ collected
//     ▲                                                              │
//     └──────────────────────── regrows after a while ◀──────────────┘
//
// Tree state lives in FruitTreeState (engine-free); this class owns the
// sprites and animations.

import Phaser from 'phaser';
import { ASSET_KEYS } from '../assets/assetManifest.ts';
import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import { DEPTH } from '../config/gameConfig.ts';
import type { MapData } from '../world/MapData.ts';
import { type ObjectKind, objectDef } from '../world/objectCatalog.ts';
import type { Sounds } from '../audio/Sounds.ts';
import {
  FRUIT_KINDS,
  FRUIT_SPRITE,
  FRUIT_TUNING,
  type FruitKind,
  EXTRA_FRUIT,
  fruitFrame,
  fruitOfTree,
  fruitSpots,
  TREES_BY_FOXES, type Hands, treeHands, treeIsThere,
  rollFruitCount,
} from './fruitCatalog.ts';
import { FruitTreeState } from './FruitTreeState.ts';
import type { FruitRows, LooseRow } from '../online/gameProtocol.ts';
import { scatterSpots } from './scatter.ts';
import { findLandingSpot } from './landing.ts';

/** How long a guest waits for the host before trying the same fruit again (ms). */
const ASK_MS = 600;
/** A great tree creaks this often while a fox struggles with it (s). */
const CREAK_SECONDS = 0.6;

export interface FruitTree {
  kind: FruitKind;
  /** Takes two foxes, then drops everything at once. */
  great: boolean;
  /** How many foxes it takes. */
  readonly hands: Hands;
  /** As placed on the map; decides with how many foxes the tree is there. */
  readonly placed: ObjectKind;
  /** False while the tree is left out of the round (see `setFoxCount`). */
  present: boolean;
  /** Tree ground anchor (world px). */
  x: number;
  y: number;
  /** Trunk centre used for "close enough to shake". */
  trunk: Vec2;
  halfWidth: number;
  /** Tree sprite mirrored? Fruit positions and sprites mirror with it. */
  flip: boolean;
  state: FruitTreeState;
  spots: Vec2[];
  hanging: (Phaser.GameObjects.Image | null)[];
  sprite: Phaser.GameObjects.Image | null;
  /** Seconds until the next creak. */
  creakIn: number;
}

interface GroundFruit {
  id: number;
  kind: FruitKind;
  x: number;
  y: number;
  image: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Image;
  collectible: boolean;
  /** Guest: we've asked the host for this one; skip it until this time (ms). */
  askedUntil: number;
}

export interface Collector {
  readonly x: number;
  readonly y: number;
}

export class FruitSystem {
  readonly trees: FruitTree[] = [];
  readonly ground: GroundFruit[] = [];
  private readonly scene: Phaser.Scene;
  private readonly world: CollisionWorld;
  private readonly standBox: Rect;
  private readonly random: () => number;
  private readonly sounds: Sounds;
  /** Fruit on its way down, so a new round can cancel it. */
  private readonly falling = new Set<{ stop(): void }>();
  /** Every fruit off the trees and not yet collected, in the form sent to guests. */
  private readonly loose = new Map<number, LooseRow>();
  private nextId = 1;
  /** Bumped whenever a tree or loose fruit changes. */
  revision = 0;

  /**
   * @param treeSprites map from "kind x,y" of each placed tree to its image, so
   *   shaking can wobble the right sprite.
   * @param standBox hitbox of a character relative to its feet; fruit only
   *   lands where a character can stand.
   */
  constructor(
    scene: Phaser.Scene,
    map: MapData,
    world: CollisionWorld,
    treeSprites: ReadonlyMap<string, Phaser.GameObjects.Image>,
    standBox: Rect,
    sounds: Sounds,
    random: () => number = Math.random,
  ) {
    this.scene = scene;
    this.world = world;
    this.standBox = standBox;
    this.random = random;
    this.sounds = sounds;
    for (const o of map.objects) {
      const kind = fruitOfTree(o.kind);
      if (!kind) continue;
      const def = objectDef(o.kind);
      const c = def.colliders[0];
      const flip = !!o.flipX;
      // Mirroring a sprite about its anchor maps pixel offset dx to -dx - 1.
      const hands = treeHands(o.kind);
      const spots = fruitSpots(hands).map((s) => ({ x: flip ? -s.x - 1 : s.x, y: s.y }));
      const tree: FruitTree = {
        kind,
        great: hands > 1,
        hands,
        placed: o.kind,
        present: true,
        x: o.x,
        y: o.y,
        trunk: { x: o.x + c.x + c.w / 2, y: o.y + c.y + c.h / 2 },
        halfWidth: c.w / 2,
        flip,
        state: new FruitTreeState(spots.length),
        spots,
        hanging: [],
        sprite: treeSprites.get(`${o.kind} ${o.x},${o.y}`) ?? null,
        creakIn: 0,
      };
      this.fillTree(tree);
      this.trees.push(tree);
    }
  }

  get hangingTotal(): number {
    return this.trees.reduce((n, t) => n + t.state.hangingCount, 0);
  }

  /**
   * Put the trees for this many foxes on the map: more foxes need more fruit,
   * and one fox alone can't use a great tree. Call `reset` afterwards.
   */
  setFoxCount(foxes: number): void {
    for (const tag of Object.keys(TREES_BY_FOXES) as (keyof typeof TREES_BY_FOXES)[]) this.world.setPresent(tag, TREES_BY_FOXES[tag](foxes));
    for (const t of this.trees) {
      t.present = treeIsThere(t.placed, foxes);
      t.sprite?.setVisible(t.present);
    }
  }

  /** Roll how much fruit this tree bears and hang it. */
  private fillTree(tree: FruitTree): void {
    tree.state.fill(rollFruitCount(this.random()) + EXTRA_FRUIT[tree.hands], this.random);
    this.hangAll(tree);
  }

  /** Make the sprites match the tree's state. */
  private hangAll(tree: FruitTree): void {
    for (const img of tree.hanging) img?.destroy();
    tree.hanging = tree.state.spots.map((s, i) => (s.hanging ? this.makeHanging(tree, i) : null));
  }

  private makeHanging(tree: FruitTree, i: number): Phaser.GameObjects.Image {
    const s = tree.spots[i];
    const img = this.scene.add.image(hangX(tree, i), tree.y + s.y - FRUIT_SPRITE.spotY, ASSET_KEYS.objects, fruitFrame(tree.kind));
    img.setOrigin(0, 0);
    img.setFlipX(tree.flip);
    // Just above its tree in the y-sort, so it follows the tree's layering.
    img.setDepth(DEPTH.objects + tree.y + 0.01);
    return img;
  }

  /** The fruit tree whose trunk is nearest to `p` and within reach, if any. */
  treeInReach(p: Vec2): FruitTree | null {
    let best: FruitTree | null = null;
    let bestD = Infinity;
    for (const t of this.trees) {
      if (!t.present) continue;
      const d = Math.hypot(t.trunk.x - p.x, t.trunk.y - p.y);
      if (d <= (t.great ? FRUIT_TUNING.greatShakeReach : FRUIT_TUNING.shakeReach) && d < bestD) {
        best = t;
        bestD = d;
      }
    }
    return best;
  }

  /**
   * Shake a tree: everything on it falls. A bare tree doesn't react.
   * `characters` are everyone's positions: fruit lands away from them so it
   * can be seen on the ground. Returns how many fruit fell.
   */
  shake(tree: FruitTree, characters: readonly Vec2[]): number {
    if (!tree.state.canShake || !tree.state.hangingCount) return 0;
    const room = FRUIT_TUNING.maxGroundFruit - this.ground.length - this.falling.size;
    // Only take fruit off the tree if it has somewhere to land.
    const landings: Vec2[] = [];
    const taken = this.ground.map((g) => ({ x: g.x, y: g.y }));
    const find = (occupied: readonly Vec2[]) =>
      findLandingSpot(
        this.world,
        this.standBox,
        tree.trunk.x,
        tree.trunk.y,
        this.random,
        occupied,
        characters,
        FRUIT_TUNING.landingClearance,
        60,
        tree.great ? FRUIT_TUNING.greatLandingMin : undefined,
        tree.great ? FRUIT_TUNING.greatLandingMax : undefined,
      );
    for (let k = 0; k < Math.min(tree.state.hangingCount, Math.max(0, room)); k++) {
      // On crowded ground, fruit may land on top of other fruit.
      const spot = find([...taken, ...landings]) ?? find([]);
      if (spot) landings.push(spot);
    }
    const dropped = tree.state.shake(this.random, landings.length);
    dropped.forEach((spotIndex, k) => {
      const img = tree.hanging[spotIndex];
      tree.hanging[spotIndex] = null;
      if (img) this.fall(tree.kind, img, landings[k]);
    });
    this.wobble(tree);
    return dropped.length;
  }

  /** A fox is struggling with a great tree: it creaks and barely moves. */
  strain(tree: FruitTree, dt: number): void {
    tree.creakIn -= dt;
    if (tree.creakIn > 0) return;
    tree.creakIn = CREAK_SECONDS;
    this.sway(tree, [1, 0]);
    this.sounds.play('strain', tree.trunk);
  }

  /** Little left-right shiver of a shaken tree. */
  private wobble(tree: FruitTree): void {
    tree.creakIn = CREAK_SECONDS;
    this.sway(tree, tree.great ? [2, -2, 2, -2, 1, -1, 1, 0] : [1, -1, 1, -1, 0]);
    this.sounds.play(tree.great ? 'greatShake' : 'shake', tree.trunk);
  }

  /** Move the tree and the fruit still on it sideways by each of these in turn (whole pixels only). */
  private sway(tree: FruitTree, pattern: readonly number[]): void {
    pattern.forEach((dx, i) => {
      this.scene.time.delayedCall(i * 50, () => {
        tree.sprite?.setX(tree.x + dx);
        tree.hanging.forEach((h, k) => h?.setX(hangX(tree, k) + dx));
      });
    });
  }

  private fall(kind: FruitKind, img: Phaser.GameObjects.Image, land: Vec2, id = this.nextId++): void {
    this.loose.set(id, [id, FRUIT_KINDS.indexOf(kind), land.x, land.y, Math.round(img.x), Math.round(img.y)]);
    this.revision++;
    const startX = img.x + FRUIT_SPRITE.w / 2;
    const startY = img.y + FRUIT_SPRITE.groundY;
    img.setOrigin(0.5, FRUIT_SPRITE.groundY / FRUIT_SPRITE.h);
    img.setPosition(startX, startY);
    img.setDepth(DEPTH.fallingFruit);
    const shadow = this.scene.add.image(land.x, land.y, ASSET_KEYS.objects, 'fruit_shadow').setDepth(DEPTH.decal).setAlpha(0);
    const tween = this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: FRUIT_TUNING.fallTime * 1000,
      ease: 'Linear',
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        // Gravity: accelerate down; small sideways drift to the landing spot.
        const x = startX + (land.x - startX) * t;
        const y = startY + (land.y - startY) * t * t;
        img.setPosition(Math.round(x), Math.round(y));
        shadow.setAlpha(t);
      },
      onComplete: () => {
        this.falling.delete(drop);
        img.setPosition(land.x, land.y);
        img.setDepth(DEPTH.objects + land.y);
        if (!this.loose.has(id)) {
          // Guest: already collected on the host's screen.
          img.destroy();
          shadow.destroy();
          return;
        }
        const g: GroundFruit = { id, kind, x: land.x, y: land.y, image: img, shadow, collectible: false, askedUntil: 0 };
        this.ground.push(g);
        this.sounds.play('land', land);
        // A tiny bounce, then it can be picked up.
        this.scene.tweens.add({
          targets: img,
          y: land.y - 3,
          duration: 90,
          yoyo: true,
          ease: 'Quad.easeOut',
          onComplete: () => {
            img.setY(land.y);
            g.collectible = true;
          },
        });
      },
    });
    const drop = {
      stop: () => {
        tween.remove();
        img.destroy();
        shadow.destroy();
      },
    };
    this.falling.add(drop);
  }

  /** Fruit a fox drops: `kinds` spill out around `from`, or to one side of it. */
  spill(from: Vec2, kinds: readonly FruitKind[], toward?: Vec2): void {
    const spots = scatterSpots(this.world, this.standBox, from, kinds.length, this.random, toward);
    kinds.forEach((kind, i) => {
      const img = this.scene.add.image(from.x - FRUIT_SPRITE.w / 2, from.y - 18, ASSET_KEYS.objects, fruitFrame(kind)).setOrigin(0, 0);
      this.fall(kind, img, spots[i]);
    });
  }

  /** The whole fruit situation, for guests. */
  rows(): FruitRows {
    return {
      trees: this.trees.map((t) => t.state.spots.reduce((mask, s, i) => (s.hanging ? mask | (1 << i) : mask), 0)),
      loose: [...this.loose.values()],
    };
  }

  /** Guest: make trees and ground match the host's, animating what changed. */
  mirror(rows: FruitRows, foxes: readonly Collector[]): void {
    this.trees.forEach((t, ti) => {
      let shaken = false;
      t.state.spots.forEach((spot, i) => {
        const has = ((rows.trees[ti] ?? 0) & (1 << i)) !== 0;
        if (has === spot.hanging) return;
        spot.hanging = has;
        if (has) {
          const img = this.makeHanging(t, i).setAlpha(0);
          this.scene.tweens.add({ targets: img, alpha: 1, duration: 400 });
          t.hanging[i] = img;
        } else {
          t.hanging[i]?.destroy();
          t.hanging[i] = null;
          shaken = true;
        }
      });
      if (shaken) this.wobble(t);
    });

    const current = new Set(rows.loose.map((row) => row[0]));
    for (const id of [...this.loose.keys()]) if (!current.has(id)) this.loose.delete(id);
    for (let gi = this.ground.length - 1; gi >= 0; gi--) {
      const g = this.ground[gi];
      if (current.has(g.id)) continue;
      this.ground.splice(gi, 1);
      this.collectAnimation(g, nearest(foxes, g));
    }
    for (const [id, kindIndex, x, y, fromX, fromY] of rows.loose) {
      const kind = FRUIT_KINDS[kindIndex];
      if (this.loose.has(id) || !kind) continue;
      const img = this.scene.add.image(fromX, fromY, ASSET_KEYS.objects, fruitFrame(kind)).setOrigin(0, 0);
      this.fall(kind, img, { x, y }, id);
    }
  }

  /**
   * New round: clear the ground and fill every tree. Online guests start with
   * bare trees (`bare`); the host's first snapshot fills them.
   */
  reset(bare = false): void {
    for (const drop of this.falling) drop.stop();
    this.falling.clear();
    for (const g of this.ground) {
      this.scene.tweens.killTweensOf(g.image);
      g.image.destroy();
      g.shadow.destroy();
    }
    this.ground.length = 0;
    this.loose.clear();
    this.revision++;
    for (const t of this.trees) {
      if (!bare && t.present) {
        this.fillTree(t);
        continue;
      }
      t.state.fill(0, this.random);
      this.hangAll(t);
    }
  }

  /** Advance regrowth. */
  update(dt: number): void {
    for (const t of this.trees) {
      for (const i of t.state.update(dt)) {
        const img = this.makeHanging(t, i);
        img.setAlpha(0);
        this.scene.tweens.add({ targets: img, alpha: 1, duration: 400 });
        t.hanging[i] = img;
        this.revision++;
      }
    }
  }

  /** The fruit a fox at `p` is standing over (the nearest, if several). */
  fruitUnder(p: Vec2): number | null {
    let best: number | null = null;
    let bestD: number = FRUIT_TUNING.pickupRadius;
    for (const g of this.ground) {
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (!g.collectible || g.askedUntil > this.scene.time.now || d > bestD) continue;
      best = g.id;
      bestD = d;
    }
    return best;
  }

  /** Guest: the host has been asked for this fruit, so the next press goes to another one. */
  markAsked(id: number): void {
    const g = this.ground.find((f) => f.id === id);
    if (g) g.askedUntil = this.scene.time.now + ASK_MS;
  }

  /** Take one fruit off the ground. Null if it has gone or is further than `reach` from `p`. */
  pickUp(id: number, p: Vec2, reach: number = FRUIT_TUNING.pickupRadius): FruitKind | null {
    const gi = this.ground.findIndex((g) => g.id === id);
    const g = this.ground[gi];
    if (!g?.collectible || Math.hypot(g.x - p.x, g.y - p.y) > reach) return null;
    this.ground.splice(gi, 1);
    this.loose.delete(g.id);
    this.revision++;
    this.collectAnimation(g, p);
    return g.kind;
  }

  /** Fruit hops up toward the collector's head and fades out. */
  private collectAnimation(g: GroundFruit, c: Collector): void {
    this.sounds.play('pickup', g);
    this.scene.tweens.killTweensOf(g.image);
    g.shadow.destroy();
    g.image.setDepth(DEPTH.fallingFruit);
    this.scene.tweens.add({
      targets: g.image,
      x: Math.round(c.x),
      y: Math.round(c.y) - 20,
      alpha: 0,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => g.image.destroy(),
    });
  }
}

/** World x of the left edge of the fruit on spot `i`: its spot pixel lands exactly on the tree's. */
function hangX(tree: FruitTree, i: number): number {
  return tree.x + tree.spots[i].x - (tree.flip ? FRUIT_SPRITE.w - 1 - FRUIT_SPRITE.spotX : FRUIT_SPRITE.spotX);
}

function nearest(foxes: readonly Collector[], p: Vec2): Collector {
  let best: Collector = p;
  let bestD = Infinity;
  for (const f of foxes) {
    const d = Math.hypot(f.x - p.x, f.y - p.y);
    if (d < bestD) {
      best = f;
      bestD = d;
    }
  }
  return best;
}
