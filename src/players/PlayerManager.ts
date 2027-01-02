// The foxes: up to four on one screen, or one per person online.
//
// Each game starts with a chosen number of foxes. Fox 1-4 begin on their own
// keyboard set (WASD, arrows, IJKL, numpad). Pressing a button on any other
// free control set, such as a gamepad, takes over a fox nobody is using yet;
// someone playing alone can switch controls at any time. Every fox has its
// own scarf colour and, with two or more, a "P#" tag. Foxes are kept close
// enough to share the screen.
//
// Online, each person controls one fox with any control set and has their own
// screen, so foxes can go anywhere. The others are moved by their owners.
//
// On phones and tablets the on-screen stick belongs to one fox, chosen before
// the round.

import Phaser from 'phaser';
import { ASSET_KEYS } from '../assets/assetManifest.ts';
import { Character } from '../characters/Character.ts';
import type { Effort } from '../characters/CharacterMotor.ts';
import { pipVariant } from '../characters/characterDefs.ts';
import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Vec2 } from '../collision/geometry.ts';
import { GamepadControls } from '../input/GamepadControls.ts';
import { KEYBOARD_SCHEMES, KeyboardControls } from '../input/KeyboardControls.ts';
import type { PlayerControls } from '../input/PlayerControls.ts';
import { TouchControls } from '../input/TouchControls.ts';
import type { FruitKind } from '../fruit/fruitCatalog.ts';
import type { Side } from '../fruit/treeSides.ts';
import { basketLevel, carrySpeed, tiredLevel } from '../game/carrySpeed.ts';
import { GUARD_TUNING } from '../guards/guardTuning.ts';
import type { Pose } from '../online/gameProtocol.ts';
import { RemoteMover } from '../online/RemoteMover.ts';
import { type Spread, leashRect } from './groupLeash.ts';
import { MAX_LOCAL_PLAYERS } from './playerColors.ts';

export interface Bracing {
  kind: Effort;
  /** Seconds since it started. */
  age: number;
  /** Which way the trunk is. */
  readonly toward: Vec2;
  /** Direction held since before the press: it doesn't count as letting go. */
  held: Vec2 | null;
}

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
  /** Seconds until the button may drop fruit, so quick presses at a pile or tree don't. */
  noDrop: number;
  /** Set while this fox is braced against a tree (foxes on this computer only). */
  effort: Bracing | null;
  /** Set when somebody on another computer controls this fox. */
  remote: RemoteMover | null;
}

/** Longest simulation step (s); longer frames are split into several steps. */
const MAX_SUBSTEP = 1 / 60;
/** How long shaking a tree takes (s)… */
const SHAKE_SECONDS = 0.45;
/** …and how long before a fox can run off in the middle of it. */
const ROOTED_SECONDS = 0.2;
/** No dropping for this long (s) after shaking: the fruit has to land first. */
const NO_DROP_AFTER_SHAKE = 1;

export class PlayerManager {
  readonly players: LocalPlayer[] = [];
  /** Bumped whenever the foxes or a count changes (cheap HUD dirty check). */
  version = 0;
  private readonly scene: Phaser.Scene;
  private readonly world: CollisionWorld;
  private readonly spawnPoints: readonly Vec2[];
  private readonly keyboards: KeyboardControls[];
  readonly touch = new TouchControls();
  private readonly pads = new Map<number, GamepadControls>();
  private polled: PlayerControls[] = [];
  private sharedScreen = true;
  private listening = true;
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

  /** Start over with `count` foxes sharing this screen; on a phone, `touchFox` gets the on-screen stick. */
  startGame(count: number, touchFox = 0): void {
    this.clear();
    this.sharedScreen = true;
    const n = Math.min(MAX_LOCAL_PLAYERS, Math.max(1, count));
    for (let index = 0; index < n; index++) {
      this.add(index, index === touchFox ? this.mainControls(index) : (this.keyboards[index] ?? null), false, n > 1);
    }
  }

  /** Start over with one fox per person in an online room; `me` is ours. */
  startOnline(slots: readonly number[], me: number): void {
    this.clear();
    this.sharedScreen = false;
    for (const slot of slots) this.add(slot, slot === me ? this.mainControls(0) : null, slot !== me, slots.length > 1);
  }

  /** The stick on a phone, otherwise a keyboard set. */
  private mainControls(keyboard: number): PlayerControls | null {
    return this.touch.isConnected() ? this.touch : (this.keyboards[keyboard] ?? null);
  }

  private add(index: number, controls: PlayerControls | null, remote: boolean, tagged: boolean): void {
    const at = this.spawnPoints[index];
    const character = new Character(this.scene, pipVariant(index), this.world, at.x, at.y);
    character.setMovementSource(controls);
    character.setBasket(0);
    if (tagged) character.setTag(ASSET_KEYS.objects, `tag_${index + 1}`);
    this.players.push({
      index,
      character,
      controls,
      claimed: controls === this.touch,
      basket: [],
      stunned: 0,
      immune: 0,
      noPickup: 0,
      noDrop: 0,
      effort: null,
      remote: remote ? new RemoteMover(character) : null,
    });
    this.version++;
  }

  /** Take one fox out of the game (its player left the room). */
  remove(index: number): LocalPlayer | null {
    const i = this.players.findIndex((p) => p.index === index);
    if (i < 0) return null;
    const [gone] = this.players.splice(i, 1);
    gone.character.destroy();
    this.version++;
    return gone;
  }

  /** Another player's fox moved. */
  setRemotePose(index: number, pose: Pose): void {
    this.players.find((p) => p.index === index)?.remote?.set(pose);
  }

  /** Guest: what the host says about a fox. Our own fox keeps its position. True if it has just been caught. */
  applyRemote(index: number, pose: Pose, carried: number, immune: number): boolean {
    const p = this.players.find((q) => q.index === index);
    if (!p) return false;
    p.remote?.set(pose);
    if (p.basket.length !== carried) {
      p.basket = Array.from({ length: carried }, () => 'apple');
      this.version++;
    }
    // Immunity only ever jumps up when a guard has just caught this fox.
    const caught = immune > p.immune + 1;
    if (caught) {
      p.effort = null;
      p.stunned = GUARD_TUNING.stunSeconds;
      p.noPickup = GUARD_TUNING.noPickupSeconds;
    }
    p.immune = immune;
    return caught;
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

  /** Every control set that exists right now (keyboard sets, connected pads, touch). */
  allControls(): PlayerControls[] {
    const gp = this.scene.input.gamepad;
    if (gp) {
      for (const pad of gp.gamepads) {
        if (pad && pad.connected && !this.pads.has(pad.index)) this.pads.set(pad.index, new GamepadControls(gp, pad.index));
      }
    }
    return [...this.keyboards, ...this.pads.values(), this.touch];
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

  /** While someone has the menu open online, the foxes on this computer ignore their controls. */
  setListening(listening: boolean): void {
    this.listening = listening;
    for (const p of this.players) if (!p.remote) p.character.setMovementSource(listening ? p.controls : null);
  }

  /** Everyone stands still. */
  halt(): void {
    for (const p of this.players) {
      p.effort = null;
      p.character.halt();
    }
  }

  /** They won! Everyone jumps, one just after the other. `time` is seconds since the win. */
  cheer(time: number): void {
    this.players.forEach((p, i) => p.character.cheer(time - i * 0.12));
  }

  /** Start shaking or struggling with a tree standing on this `side` of its trunk; `at` is where to stand. */
  brace(p: LocalPlayer, kind: Effort, side: Side, at: Vec2 | null): void {
    const { x, y } = p.character.intent();
    const toward = side === 0 ? { x: 0, y: -1 } : { x: -side, y: 0 };
    p.effort = { kind, age: 0, toward, held: x !== 0 || y !== 0 ? { x, y } : null };
    p.noDrop = NO_DROP_AFTER_SHAKE;
    p.character.brace(kind, side === 0 ? 'up' : side === 1 ? 'left' : 'right', at);
  }

  /** The great tree gave way: end the struggle with a shake. */
  finishHeave(p: LocalPlayer): void {
    if (p.effort?.kind !== 'heave') return;
    p.effort = { ...p.effort, kind: 'shake', age: 0, held: null };
    p.noDrop = NO_DROP_AFTER_SHAKE;
    p.character.brace('shake', p.character.motor.facing, null);
  }

  /** Time passes for a braced fox; moving away ends it. */
  private updateEffort(p: LocalPlayer, dt: number): void {
    const e = p.effort;
    if (!e) return;
    e.age += dt;
    const { x, y } = p.character.intent();
    const length = Math.hypot(x, y);
    if (e.held && x * e.held.x + y * e.held.y < 0.8 * length * Math.hypot(e.held.x, e.held.y)) e.held = null;
    if (length === 0) e.held = null;
    const leaving = length > 0 && !e.held && x * e.toward.x + y * e.toward.y < 0.5 * length;
    const done = e.kind === 'shake' ? e.age >= SHAKE_SECONDS || (e.age >= ROOTED_SECONDS && length > 0) : leaving;
    if (!done) return;
    p.effort = null;
    p.character.motor.effort = null;
  }

  /**
   * Hand out newly used controls and move every fox (each limited by the
   * others so the group stays on screen). Returns the players who pressed
   * their action button this frame.
   */
  update(dt: number): LocalPlayer[] {
    const { listening } = this;
    for (const c of this.polled) if (listening && c.isConnected() && c.anyPressed()) this.claim(c);
    for (const p of this.players) {
      p.stunned = Math.max(0, p.stunned - dt);
      p.immune = Math.max(0, p.immune - dt);
      p.noPickup = Math.max(0, p.noPickup - dt);
      p.noDrop = Math.max(0, p.noDrop - dt);
      p.character.motor.speedScale = carrySpeed(p.basket.length);
      p.character.setBasket(basketLevel(p.basket.length));
      p.character.setTired(tiredLevel(p.basket.length));
      p.character.breathe(dt);
      if (!p.remote) this.updateEffort(p, dt);
      // Blink while the guards can't catch this fox.
      p.character.setAlpha(p.immune > 0 && Math.floor(p.immune * 8) % 2 === 0 ? 0.45 : 1);
    }

    // Long frames are split into small steps (no tunnelling through thin
    // obstacles, true speed even at low frame rates). Within a step players
    // move one after another and each sees the others' latest positions, so
    // the spread limit holds exactly.
    const steps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP - 1e-9));
    const sub = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (const p of this.players) {
        if (p.remote) continue;
        if (p.stunned > 0) {
          p.character.halt();
          continue;
        }
        if (p.effort) {
          p.character.strain(sub);
          continue;
        }
        if (!this.sharedScreen) {
          p.character.update(sub);
          continue;
        }
        const others = this.players.filter((o) => o !== p).map((o) => ({ x: o.character.x, y: o.character.y }));
        p.character.update(sub, leashRect(others, this.spread));
      }
    }

    for (const p of this.players) p.remote?.update(dt);

    return this.players.filter((p) => listening && p.stunned === 0 && p.controls?.isConnected() && p.controls.actionPressed());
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
      p.stunned = p.immune = p.noPickup = p.noDrop = 0;
      p.effort = null;
      p.character.setAlpha(1);
      p.character.setBasket(0);
      p.character.setTired(0);
    }
    this.version++;
  }

  addFruit(player: LocalPlayer, kind: FruitKind): void {
    player.basket.push(kind);
    this.version++;
  }

  /** The fox throws off the fruit it picked up last. Returns it, or null if the basket is empty. */
  dropFruit(player: LocalPlayer): FruitKind | null {
    const dropped = player.basket.pop() ?? null;
    if (dropped) this.version++;
    return dropped;
  }

  /** A guard caught this fox: empties its basket and returns what was in it. */
  catchFox(player: LocalPlayer): FruitKind[] {
    const dropped = player.basket;
    player.basket = [];
    player.effort = null;
    player.stunned = GUARD_TUNING.stunSeconds;
    player.immune = GUARD_TUNING.immuneSeconds;
    player.noPickup = GUARD_TUNING.noPickupSeconds;
    this.version++;
    return dropped;
  }

  /** A button was pressed on `c`: decide which fox, if any, it now controls. */
  private claim(c: PlayerControls): void {
    if (this.players.some((p) => p.claimed && p.controls === c)) return;
    const mine = this.players.filter((p) => !p.remote);
    const fox =
      mine.length === 1
        ? mine[0]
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
