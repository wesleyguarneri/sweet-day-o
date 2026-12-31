// Local multiplayer: up to five foxes on one screen.
//
// Each game starts with a chosen number of foxes. Fox 1-4 begin on their own
// keyboard set (WASD, arrows, IJKL, numpad). Pressing a button on any other
// free control set, such as a gamepad, takes over a fox nobody is using yet;
// someone playing alone can switch controls at any time. Every fox has its
// own scarf colour and, with two or more, a "P#" tag. Foxes are kept close
// enough to share the screen.

import Phaser from 'phaser';
import { ASSET_KEYS } from '../assets/assetManifest.ts';
import { Character } from '../characters/Character.ts';
import { pipVariant } from '../characters/characterDefs.ts';
import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Vec2 } from '../collision/geometry.ts';
import { GamepadControls } from '../input/GamepadControls.ts';
import { KEYBOARD_SCHEMES, KeyboardControls } from '../input/KeyboardControls.ts';
import type { PlayerControls } from '../input/PlayerControls.ts';
import type { FruitKind } from '../fruit/fruitCatalog.ts';
import { GUARD_TUNING } from '../guards/guardTuning.ts';
import { type Spread, leashRect } from './groupLeash.ts';
import { MAX_LOCAL_PLAYERS } from './playerColors.ts';

export interface LocalPlayer {
  /** 0-based slot; also the colour index. Shown to people as index + 1. */
  readonly index: number;
  readonly character: Character;
  controls: PlayerControls | null;
  /** Has somebody pressed a button for this fox yet? */
  claimed: boolean;
  /** Fruit carried, in the order collected. */
  basket: FruitKind[];
  /** Seconds left of each after-effect of being caught. */
  stunned: number;
  immune: number;
  noPickup: number;
}

/** Longest simulation step (s); longer frames are split into several steps. */
const MAX_SUBSTEP = 1 / 60;

export class PlayerManager {
  readonly players: LocalPlayer[] = [];
  /** Bumped whenever the foxes or a count changes (cheap HUD dirty check). */
  version = 0;
  private readonly scene: Phaser.Scene;
  private readonly world: CollisionWorld;
  private readonly spawnPoints: readonly Vec2[];
  private readonly keyboards: KeyboardControls[];
  private readonly pads = new Map<number, GamepadControls>();
  private polled: PlayerControls[] = [];
  private spread: Spread = { w: Infinity, h: Infinity };

  constructor(scene: Phaser.Scene, world: CollisionWorld, spawnPoints: readonly Vec2[]) {
    this.scene = scene;
    this.world = world;
    this.spawnPoints = spawnPoints;
    const kb = scene.input.keyboard;
    if (!kb) throw new Error('Keyboard input is not available');
    this.keyboards = KEYBOARD_SCHEMES.map((s) => new KeyboardControls(kb, s));
    // Keys released while the window was unfocused would stay "held".
    const reset = () => kb.resetKeys();
    scene.game.events.on(Phaser.Core.Events.BLUR, reset);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.game.events.off(Phaser.Core.Events.BLUR, reset));
  }

  /** Start over with `count` foxes at the spawn points. */
  startGame(count: number): void {
    this.clear();
    const n = Math.min(MAX_LOCAL_PLAYERS, Math.max(1, count));
    for (let index = 0; index < n; index++) {
      const at = this.spawnPoints[index];
      const character = new Character(this.scene, pipVariant(index), this.world, at.x, at.y);
      const controls = this.keyboards[index] ?? null;
      character.setMovementSource(controls);
      if (n > 1) character.setTag(ASSET_KEYS.objects, `tag_${index + 1}`);
      this.players.push({ index, character, controls, claimed: false, basket: [], stunned: 0, immune: 0, noPickup: 0 });
    }
    this.version++;
  }

  /** Remove every fox (back to the menu). */
  clear(): void {
    for (const p of this.players) p.character.destroy();
    this.players.length = 0;
    this.version++;
  }

  setSpread(spread: Spread): void {
    this.spread = spread;
  }

  /** Every control set that exists right now (keyboard sets + connected pads). */
  allControls(): PlayerControls[] {
    const gp = this.scene.input.gamepad;
    if (gp) {
      for (const pad of gp.gamepads) {
        if (pad && pad.connected && !this.pads.has(pad.index)) this.pads.set(pad.index, new GamepadControls(gp, pad.index));
      }
    }
    return [...this.keyboards, ...this.pads.values()];
  }

  /** Read every control set. Call once per frame, before anything else here. */
  poll(): void {
    this.polled = this.allControls();
    for (const c of this.polled) c.poll();
  }

  /** Menu input this frame from any control set. */
  menuInput(): { step: number; confirm: boolean } {
    const active = this.polled.filter((c) => c.isConnected());
    return {
      step: active.map((c) => c.menuStep()).find((n) => n !== 0) ?? 0,
      confirm: active.some((c) => c.actionPressed()),
    };
  }

  /** Everyone stands still. */
  halt(): void {
    for (const p of this.players) p.character.halt();
  }

  /**
   * Hand out newly used controls and move every fox (each limited by the
   * others so the group stays on screen). Returns the players who pressed
   * their action button this frame.
   */
  update(dt: number): LocalPlayer[] {
    for (const c of this.polled) if (c.isConnected() && c.anyPressed()) this.claim(c);
    for (const p of this.players) {
      p.stunned = Math.max(0, p.stunned - dt);
      p.immune = Math.max(0, p.immune - dt);
      p.noPickup = Math.max(0, p.noPickup - dt);
      // Blink while the guards can't catch this fox.
      p.character.sprite.setAlpha(p.immune > 0 && Math.floor(p.immune * 8) % 2 === 0 ? 0.45 : 1);
    }

    // Long frames are split into small steps (no tunnelling through thin
    // obstacles, true speed even at low frame rates). Within a step players
    // move one after another and each sees the others' latest positions, so
    // the spread limit holds exactly.
    const steps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP - 1e-9));
    const sub = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (const p of this.players) {
        if (p.stunned > 0) {
          p.character.halt();
          continue;
        }
        const others = this.players.filter((o) => o !== p).map((o) => ({ x: o.character.x, y: o.character.y }));
        p.character.update(sub, leashRect(others, this.spread));
      }
    }

    return this.players.filter((p) => p.stunned === 0 && p.controls?.isConnected() && p.controls.actionPressed());
  }

  /** Fruit gathered by everyone this round. */
  get teamFruit(): number {
    return this.players.reduce((n, p) => n + p.basket.length, 0);
  }

  /** New round: same players, back at the start with empty counters. */
  resetRound(): void {
    for (const p of this.players) {
      const at = this.spawnPoints[p.index];
      if (at) p.character.teleport(at.x, at.y);
      p.basket = [];
      p.stunned = p.immune = p.noPickup = 0;
      p.character.sprite.setAlpha(1);
    }
    this.version++;
  }

  addFruit(player: LocalPlayer, kind: FruitKind): void {
    player.basket.push(kind);
    this.version++;
  }

  /** A guard caught this fox: empties its basket and returns what was in it. */
  catchFox(player: LocalPlayer): FruitKind[] {
    const dropped = player.basket;
    player.basket = [];
    player.stunned = GUARD_TUNING.stunSeconds;
    player.immune = GUARD_TUNING.immuneSeconds;
    player.noPickup = GUARD_TUNING.noPickupSeconds;
    this.version++;
    return dropped;
  }

  /** A button was pressed on `c`: decide which fox, if any, it now controls. */
  private claim(c: PlayerControls): void {
    if (this.players.some((p) => p.claimed && p.controls === c)) return;
    const fox =
      this.players.length === 1
        ? this.players[0]
        : (this.players.find((p) => !p.claimed && p.controls === c) ?? this.players.find((p) => !p.claimed));
    if (!fox) return;
    // Two foxes must never share one control set.
    for (const p of this.players) {
      if (p === fox || p.controls !== c) continue;
      p.controls = null;
      p.character.setMovementSource(null);
    }
    fox.controls = c;
    fox.claimed = true;
    fox.character.setMovementSource(c);
  }
}
