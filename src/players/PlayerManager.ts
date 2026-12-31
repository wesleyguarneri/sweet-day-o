// Local multiplayer: up to five players on one screen.
//
// Player 1 starts on WASD. Anyone else joins by pressing a key of an unused
// keyboard control set (arrows, IJKL, numpad) or any input on a gamepad. Each
// player gets their own scarf colour and a "P#" tag (shown once two or more
// are playing). Players are kept close enough to share the screen.

import Phaser from 'phaser';
import { ASSET_KEYS } from '../assets/assetManifest.ts';
import { Character } from '../characters/Character.ts';
import { pipVariant } from '../characters/characterDefs.ts';
import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Vec2 } from '../collision/geometry.ts';
import { GamepadControls } from '../input/GamepadControls.ts';
import { KEYBOARD_SCHEMES, KeyboardControls } from '../input/KeyboardControls.ts';
import type { PlayerControls } from '../input/PlayerControls.ts';
import { type Spread, leashRect } from './groupLeash.ts';
import { MAX_LOCAL_PLAYERS } from './playerColors.ts';

export interface LocalPlayer {
  /** 0-based slot; also the colour index. Shown to people as index + 1. */
  readonly index: number;
  readonly character: Character;
  readonly controls: PlayerControls;
  fruit: number;
}

/** Longest simulation step (s); longer frames are split into several steps. */
const MAX_SUBSTEP = 1 / 60;

/** Minimum distance (px) between a newly spawned player and anyone else. */
const SPAWN_SEPARATION = 14;

export class PlayerManager {
  readonly players: LocalPlayer[] = [];
  /** Bumped whenever players join/leave or a count changes (cheap HUD dirty check). */
  version = 0;
  private readonly scene: Phaser.Scene;
  private readonly world: CollisionWorld;
  private readonly spawnPoints: readonly Vec2[];
  private readonly keyboards: KeyboardControls[];
  private readonly pads = new Map<number, GamepadControls>();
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

  /** Add player 1 on the default keyboard set at the first spawn point. */
  addFirstPlayer(): LocalPlayer {
    const p = this.join(this.keyboards[0], this.spawnPoints[0]);
    if (!p) throw new Error('Could not create player 1');
    return p;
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

  /**
   * Per-frame update: poll inputs, handle joins, move every character (each
   * limited by the others so the group stays on screen). Returns the players
   * who pressed their action button this frame.
   *
   * While `paused` (the menu or win prompt is up) nobody can join, walk or shake;
   * use anyActionPressed() to read the prompt's confirm button.
   */
  update(dt: number, paused = false): LocalPlayer[] {
    const controls = this.allControls();
    for (const c of controls) c.poll();
    if (paused) {
      for (const p of this.players) p.character.halt();
      return [];
    }

    // Joining: any fresh press on a control set nobody is using.
    for (const c of controls) {
      if (this.players.length >= MAX_LOCAL_PLAYERS) break;
      if (!c.isConnected() || !c.anyPressed() || this.ownerOf(c)) continue;
      this.join(c, null);
    }

    // Long frames are split into small steps (no tunnelling through thin
    // obstacles, true speed even at low frame rates). Within a step players
    // move one after another and each sees the others' latest positions, so
    // the spread limit holds exactly.
    const steps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP - 1e-9));
    const sub = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (const p of this.players) {
        const others = this.players.filter((o) => o !== p).map((o) => ({ x: o.character.x, y: o.character.y }));
        p.character.update(sub, leashRect(others, this.spread));
      }
    }

    return this.players.filter((p) => p.controls.isConnected() && p.controls.actionPressed());
  }

  /** Did any control set, in use or not, press its action button this frame? */
  anyActionPressed(): boolean {
    return this.allControls().some((c) => c.isConnected() && c.actionPressed());
  }

  /** Fruit gathered by everyone this round. */
  get teamFruit(): number {
    return this.players.reduce((n, p) => n + p.fruit, 0);
  }

  /** New round: same players, back at the start with empty counters. */
  resetRound(): void {
    for (const p of this.players) {
      const at = this.spawnPoints[p.index];
      if (at) p.character.teleport(at.x, at.y);
      p.fruit = 0;
    }
    this.version++;
  }

  addFruit(player: LocalPlayer, amount = 1): void {
    player.fruit += amount;
    this.version++;
  }

  private ownerOf(c: PlayerControls): LocalPlayer | undefined {
    return this.players.find((p) => p.controls.id === c.id);
  }

  /** Create a player bound to `controls`, at `at` or a free spot near the group. */
  join(controls: PlayerControls, at: Vec2 | null): LocalPlayer | null {
    if (this.players.length >= MAX_LOCAL_PLAYERS || this.ownerOf(controls)) return null;
    const index = this.freeSlot();
    const pos = at ?? this.findSpawn();
    if (index < 0 || !pos) return null;
    const character = new Character(this.scene, pipVariant(index), this.world, pos.x, pos.y);
    character.setMovementSource(controls);
    const player: LocalPlayer = { index, character, controls, fruit: 0 };
    this.players.push(player);
    this.players.sort((a, b) => a.index - b.index);
    this.refreshTags();
    this.version++;
    return player;
  }

  private freeSlot(): number {
    for (let i = 0; i < MAX_LOCAL_PLAYERS; i++) if (!this.players.some((p) => p.index === i)) return i;
    return -1;
  }

  /** Tags only help once there's more than one fox on screen. */
  private refreshTags(): void {
    const show = this.players.length > 1;
    for (const p of this.players) p.character.setTag(ASSET_KEYS.objects, show ? `tag_${p.index + 1}` : null);
  }

  /**
   * A free standing spot near the middle of the group: not blocked, not on top
   * of another player, and within the spread limit of everyone.
   */
  private findSpawn(): Vec2 | null {
    if (this.players.length === 0) return this.spawnPoints[0] ?? null;
    const cx = this.players.reduce((s, p) => s + p.character.x, 0) / this.players.length;
    const cy = this.players.reduce((s, p) => s + p.character.y, 0) / this.players.length;
    const hb = this.players[0].character.def.motor.hitbox;
    const others = this.players.map((p) => ({ x: p.character.x, y: p.character.y }));
    const leash = leashRect(others, this.spread);
    for (let r = 0; r <= 96; r += 6) {
      const steps = r === 0 ? 1 : 16;
      for (let k = 0; k < steps; k++) {
        const a = (k / steps) * Math.PI * 2 + Math.PI / 2; // start below the group
        const x = Math.round(cx + Math.cos(a) * r);
        const y = Math.round(cy + Math.sin(a) * r);
        if (this.world.isBlocked({ x: x + hb.x, y: y + hb.y, w: hb.w, h: hb.h })) continue;
        if (others.some((o) => Math.hypot(o.x - x, o.y - y) < SPAWN_SEPARATION)) continue;
        if (leash && (x < leash.x || x > leash.x + leash.w || y < leash.y || y > leash.y + leash.h)) continue;
        return { x, y };
      }
    }
    return null;
  }
}
