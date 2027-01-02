// The orchard: composes map rendering, collision, foxes, fruit, guards, the
// camera and menus, and steps the game between menu, round and result. Game logic lives in the modules it wires together.

import Phaser from 'phaser';
import { Sounds } from '../audio/Sounds.ts';
import { CameraController } from '../camera/CameraController.ts';
import { ScenicPath } from '../camera/scenicPath.ts';
import { PIP, WOLF_GUARD } from '../characters/characterDefs.ts';
import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Direction } from '../characters/movement.ts';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import { MAX_FRAME_DT } from '../config/gameConfig.ts';
import { FRUIT_TUNING } from '../fruit/fruitCatalog.ts';
import { FruitSystem } from '../fruit/FruitSystem.ts';
import { TreeWork } from '../fruit/TreeWork.ts';
import { speedStage } from '../game/carrySpeed.ts';
import { GUARD_COUNT, Round, teamGoal } from '../game/Round.ts';
import { loadSettings, saveSettings } from '../game/settings.ts';
import { GuardSquad } from '../guards/GuardSquad.ts';
import { NavGrid } from '../guards/NavGrid.ts';
import type { MovementSource } from '../input/MovementSource.ts';
import type { TouchAction } from '../input/TouchControls.ts';
import { OnlineGame, type Press } from '../online/OnlineGame.ts';
import { invitedRoom, withoutRoom } from '../online/inviteLink.ts';
import { OnlineRoom, type RoomEnd } from '../online/OnlineRoom.ts';
import { type LocalPlayer, PlayerManager } from '../players/PlayerManager.ts';
import { MAX_LOCAL_PLAYERS } from '../players/playerColors.ts';
import { HUD_REGISTRY_KEY, type HudState } from '../ui/HudScene.ts';
import { byId } from '../ui/dom.ts';
import { type Insets, edgeMarker } from '../ui/edgeMarker.ts';
import { type FoxHint, FoxHints } from '../ui/FoxHints.ts';
import { Menus } from '../ui/Menus.ts';
import { ConfettiCanvas } from '../ui/ConfettiCanvas.ts';
import { setUpMenuButton } from '../ui/MenuButton.ts';
import { setUpSoundButton } from '../ui/SoundButton.ts';
import { AmbientLife } from '../world/AmbientLife.ts';
import { DebugOverlay } from '../world/DebugOverlay.ts';
import { type MapData, mapPixelBounds } from '../world/MapData.ts';
import { MapRenderer } from '../world/MapRenderer.ts';
import { ACTIVE_MAP, MAPS } from '../world/maps.ts';
import { buildCollisionWorld, buildSightWorld } from '../world/worldCollision.ts';

/** How fast the camera drifts over the map behind the start menu (px/s). */
const MENU_PAN_SPEED = 36;

/** Guests report rounded positions, so they get a little more reach (px). */
const GUEST_REACH = FRUIT_TUNING.pickupRadius + 2;

/** No dropping for this long (s) after picking up, so tapping quickly at a pile can't throw it away again. */
const NO_DROP_AFTER_PICKUP = 0.8;
/** With a guard this near (px), a loaded fox is told it can drop fruit. */
const DANGER_RANGE = 110;
/** Height (px) of the panels along the top of the screen, and a label below them. */
const HUD_ROOM = 56;
const BEHIND: Record<Direction, Vec2> = {
  down: { x: 0, y: -1 }, up: { x: 0, y: 1 }, left: { x: 1, y: 0 }, right: { x: -1, y: 0 },
  'down-left': { x: 0.71, y: -0.71 }, 'down-right': { x: -0.71, y: -0.71 }, 'up-left': { x: 0.71, y: 0.71 }, 'up-right': { x: -0.71, y: 0.71 },
};

const ROOM_END_TEXT: Record<RoomEnd, string> = {
  'not-found': 'No room has that code.',
  full: 'That room is full.',
  playing: 'That room is in the middle of a round. Try again soon.',
  busy: 'The server is full. Try again later.',
  unreachable: "Can't reach the game server.",
  'host-left': 'The host left, so the room has closed.',
  lost: 'The connection was lost.',
};

export class WorldScene extends Phaser.Scene {
  private map!: MapData;
  private collision!: CollisionWorld;
  private players!: PlayerManager;
  private fruit!: FruitSystem;
  private cameraController!: CameraController;
  private ambient!: AmbientLife;
  private debug: DebugOverlay | null = null;
  private readonly round = new Round();
  private readonly settings = loadSettings();
  private menus!: Menus;
  private readonly sounds = new Sounds(this.settings.muted);
  private trees!: TreeWork;
  private hints!: FoxHints;
  /** Were the guards still waiting last frame? */
  private guardsHeld = false;
  private guards!: GuardSquad;
  private nav!: NavGrid;
  private inMenu = true;
  /** Is the menu open during a round? */
  private paused = false;
  /** Set while in an online room. */
  private online: OnlineGame | null = null;
  private tour!: ScenicPath;
  private tourDistance = 0;
  /** People who ask their system for less motion get a still view. */
  private readonly confetti = new ConfettiCanvas();
  /** Seconds since the foxes won, or null. */
  private cheering: number | null = null;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    super('World');
  }

  create(): void {
    // While developing, ?map=orchard (or village) previews another map.
    const asked = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('map') : null;
    const entry = MAPS[asked === 'orchard' || asked === 'village' ? asked : ACTIVE_MAP];
    this.map = entry.build();
    const renderer = new MapRenderer(this, this.map);
    renderer.build();
    this.collision = buildCollisionWorld(this.map);
    this.fruit = new FruitSystem(this, this.map, this.collision, renderer.objectImages, PIP.motor.hitbox, this.sounds);

    this.players = new PlayerManager(this, this.collision, this.map.spawnPoints);
    this.trees = new TreeWork(this.collision, PIP.motor.hitbox, this.fruit, this.players);
    this.hints = new FoxHints(this);

    this.cameraController = new CameraController(this.cameras.main, mapPixelBounds(this.map));
    this.cameraController.fitToViewport(this.scale.width, this.scale.height);
    this.players.setSpread(this.cameraController.maxSpread());
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this));

    this.ambient = new AmbientLife(this, this.map);
    const { fruit } = this;
    this.nav = new NavGrid(this.collision, WOLF_GUARD.motor.hitbox);
    this.guards = new GuardSquad(
      this,
      this.collision,
      {
        nav: this.nav,
        sight: buildSightWorld(this.map),
        get patrolPoints() {
          return fruit.trees.filter((t) => t.present).map((t) => t.trunk);
        },
        random: Math.random,
      },
      this.map.guardPosts,
      this.sounds,
    );

    this.placeTrees(MAX_LOCAL_PLAYERS);
    this.fruit.reset();

    const T = this.map.tileSize;
    this.tour = new ScenicPath(entry.tour.map(([x, y]) => ({ x: x * T, y: y * T })));
    this.menus = new Menus(this.settings, {
      start: (foxes, mine) => this.startGame(foxes, mine),
      playAgain: () => this.playAgain(),
      toTitle: () => this.toTitle(),
      resume: () => this.closePause(),
      settingsChanged: (settings) => {
        saveSettings(settings);
        this.online?.shareDifficulty(settings.difficulty);
      },
      createRoom: () => this.openRoom(null),
      joinRoom: (code) => this.openRoom(code),
      pickFox: (slot) => this.online?.room.pick(slot),
      startOnline: () => this.hostRound(),
      leaveRoom: () => this.leaveRoom(''),
      typing: (active) => this.setTyping(active),
    });
    this.menus.show('title');
    byId('menu').addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) this.sounds.play('click');
    });
    setUpSoundButton(this.settings, this.sounds);
    setUpMenuButton(
      () => this.openPause(),
      () => (this.paused ? this.closePause() : this.openPause()),
    );

    this.followInvite();

    const params = new URLSearchParams(window.location.search);
    if (params.has('debug')) this.debug = new DebugOverlay(this, this.collision);
    if (import.meta.env.DEV || params.has('debug')) this.exposeTestHooks();
  }

  update(_time: number, deltaMs: number): void {
    // Clamp dt so a stalled tab can't produce a huge step through obstacles.
    const dt = Math.min(deltaMs / 1000, MAX_FRAME_DT);

    this.players.poll();
    const wasPaused = this.paused;
    // First, and for this frame only: what closes the menu must not also shake a tree or press the next menu.
    if (wasPaused) this.useMenuInput();
    if (wasPaused && (this.inMenu || !this.online)) this.cameraController.update(0);
    else if (this.inMenu) this.updateMenu(dt);
    else if (this.round.over) this.updateResult(dt);
    else if (this.online && !this.online.room.isHost) this.updateGuestRound(dt);
    else this.updateRound(dt);
    const view = this.cameras.main.worldView;
    this.sounds.listen({ x: view.x, y: view.y, w: view.width, h: view.height });
    this.ambient.update(dt);
    this.debug?.drawHitboxes(
      [...this.players.players, ...this.guards.guards].map((c) => c.character.motor.hitboxAt()),
    );
  }

  /** The menu during a round. Alone or on one screen everything stops; an online round goes on without us. */
  private openPause(): void {
    if (this.inMenu || this.round.over || this.paused) return;
    this.paused = true;
    byId('menu-button').hidden = true;
    this.players.touch.setVisible(false);
    if (this.online) this.players.setListening(false);
    else this.freeze(true);
    this.menus.showPause(this.online ? (this.online.room.isHost ? 'host' : 'guest') : null);
  }

  private closePause(): void {
    if (!this.paused) return;
    this.leavePause();
    this.menus.hide();
    byId('menu-button').hidden = false;
    this.players.touch.setVisible(true);
  }

  private leavePause(): void {
    if (!this.paused) return;
    this.paused = false;
    this.freeze(false);
    this.players.setListening(true);
  }

  /** Stop or continue everything that moves by itself: walking on the spot, falling fruit. */
  private freeze(still: boolean): void {
    this.time.paused = still;
    if (still) {
      this.anims.pauseAll();
      this.tweens.pauseAll();
    } else {
      this.anims.resumeAll();
      this.tweens.resumeAll();
    }
  }

  private updateRound(dt: number): void {
    const foxes = this.players.players;
    for (const p of this.players.update(dt)) {
      const press = this.pressOf(p);
      if (press.do === 'shake') this.trees.press(p, true);
      else if (press.do === 'pickup') this.take(p, press.id, p.character);
      else this.drop(p, p.character);
    }
    for (const { slot, x, y, press } of this.online?.takePresses() ?? []) {
      const p = foxes.find((f) => f.index === slot);
      if (!p || p.stunned > 0) continue;
      if (press.do === 'shake') this.trees.remoteShake({ x, y });
      else if (press.do === 'pickup') this.take(p, press.id, { x, y }, GUEST_REACH);
      else this.drop(p, { x, y });
    }
    this.trees.update(dt, true);

    this.watchGuards();
    if (this.round.guardHoldLeft === 0) {
      const seen = foxes.map((p) => ({ id: p.index, x: p.character.x, y: p.character.y, immune: p.immune > 0 }));
      for (const id of this.guards.update(dt, seen)) {
        const fox = foxes.find((p) => p.index === id);
        if (!fox) continue;
        this.sounds.play('caught', fox.character);
        this.fruit.spill({ x: fox.character.x, y: fox.character.y }, this.players.catchFox(fox));
      }
    }

    this.fruit.update(dt);

    const outcome = this.round.update(dt, this.players.teamFruit, foxes.length);
    this.online?.hostUpdate(dt);
    this.cameraController.update(dt);
    if (outcome) this.endRound();
    else this.showActions();
  }

  /** The fruit this fox would pick up if its button were pressed now. */
  private fruitFor(p: LocalPlayer): number | null {
    return p.noPickup > 0 || p.effort?.kind === 'heave' ? null : this.fruit.fruitUnder(p.character);
  }

  /** One press of a fox's button over a fruit picks up just that one. */
  private take(p: LocalPlayer, fruit: number, at: Vec2, reach?: number): void {
    const kind = p.noPickup > 0 ? null : this.fruit.pickUp(fruit, { x: at.x, y: at.y }, reach);
    if (!kind) return;
    this.players.addFruit(p, kind);
    p.noDrop = NO_DROP_AFTER_PICKUP;
  }

  /** With nothing to shake or pick up here, a fox can throw off some of its fruit to run faster. */
  private canDrop(p: LocalPlayer): boolean {
    return p.basket.length > 0 && p.noDrop === 0 && !p.effort && this.fruitFor(p) === null && this.trees.actionFor(p) === null;
  }

  /** What a press of this fox's button means right now. */
  private pressOf(p: LocalPlayer): Press {
    const id = this.fruitFor(p);
    if (id !== null) return { do: 'pickup', id };
    return this.canDrop(p) ? { do: 'drop' } : { do: 'shake' };
  }

  /** Drop one fruit from (x, y), behind the fox so it can run on. */
  private drop(p: LocalPlayer, { x, y }: Vec2): void {
    const kind = this.players.dropFruit(p);
    if (!kind) return;
    this.sounds.play('drop', { x, y });
    this.fruit.spill({ x, y }, [kind], BEHIND[p.character.motor.facing]);
  }

  /** Is a guard close enough that a loaded fox should think about dropping fruit? */
  private inDanger(p: LocalPlayer): boolean {
    const { x, y } = p.character;
    return speedStage(p.basket.length) > 0 && this.guards.guards.some((g) => Math.hypot(g.character.x - x, g.character.y - y) < DANGER_RANGE);
  }

  /**
   * Show what each fox's button does right now: on the button itself on a
   * phone, otherwise as a label over the fox. Struggling foxes call for help.
   */
  private showActions(): void {
    const { players, touch } = this.players;
    const hints: FoxHint[] = [];
    let onButton: TouchAction | null = null;
    const view = this.viewNow();
    const insets = this.hintInsets();
    for (const p of players) {
      const { motor, labelY } = p.character;
      const hint = (word: FoxHint['word'], key: string | null = null) => hints.push({ index: p.index, x: motor.x, y: labelY, word, key });
      if (motor.effort === 'heave') {
        const progress = this.trees.progress(p);
        const call = progress?.of === 3 && progress.at < 3 ? (progress.at === 2 ? 'help2' : 'help1') : 'help';
        const edge = edgeMarker(view, insets, { x: motor.x, y: motor.y - 10 });
        if (edge) hints.push({ index: p.index, x: edge.x, y: edge.y, word: call, key: null, toward: edge });
        else hint(players.length > 1 ? call : 'needs2');
        continue;
      }
      if (p.remote || p.stunned > 0 || !p.controls) continue;
      const action = this.fruitFor(p) !== null ? 'pickup' : (this.trees.actionFor(p) ?? (this.canDrop(p) ? 'drop' : null));
      if (action === 'otherside') hint('otherside');
      else if (action && p.controls === touch) onButton = action;
      // The fox could drop fruit most of the time, so its label only appears when that helps.
      else if (action && (action !== 'drop' || this.inDanger(p))) hint(action, p.controls.actionKey);
    }
    touch.setAction(onButton);
    this.hints.show(hints);
  }

  /** What the camera shows after moving this frame (its own `worldView` is a frame old). */
  private viewNow(): Rect {
    const { scrollX, scrollY, width, height, zoom } = this.cameras.main;
    const w = width / zoom;
    const h = height / zoom;
    return { x: scrollX + (width - w) / 2, y: scrollY + (height - h) / 2, w, h };
  }

  /** Room for a "HELP!" label and its arrow at the edges, clear of the panels and touch controls. */
  private hintInsets(): Insets {
    const { zoom } = this.cameras.main;
    const { left, right, bottom } = this.players.touch.insets();
    return { left: left / zoom + 32, right: right / zoom + 32, top: HUD_ROOM, bottom: bottom / zoom + 14 };
  }

  /** Blow the whistle when the guards set off. */
  private watchGuards(): void {
    const held = this.guards.guards.length > 0 && this.round.guardHoldLeft > 0;
    if (this.guardsHeld && !held) this.sounds.play('guards');
    this.guardsHeld = held;
  }

  /** Online guest: move our fox; the host decides everything else. */
  private updateGuestRound(dt: number): void {
    const online = this.online as OnlineGame;
    const [me] = this.players.update(dt);
    const press = me ? this.pressOf(me) : null;
    if (me && press?.do === 'shake') this.trees.press(me, false);
    if (me && press?.do === 'pickup') {
      this.fruit.markAsked(press.id);
      me.noDrop = NO_DROP_AFTER_PICKUP;
    }
    if (me && press?.do === 'drop') this.sounds.play('drop', me.character);
    online.guestUpdate(dt, press);
    this.trees.update(dt, false);
    this.watchGuards();
    this.guards.follow(dt);
    this.cameraController.update(dt);
    this.showActions();
    byId('net-status').hidden = !online.stale;
  }

  private endRound(): void {
    const { players, round, guards } = this;
    if (!round.outcome) return;
    this.leavePause();
    byId('menu-button').hidden = true;
    players.halt();
    players.touch.setVisible(false);
    guards.halt();
    this.hints.show([]);
    this.sounds.play(round.outcome === 'foxes' ? 'win' : 'lose');
    byId('net-status').hidden = true;
    if (round.outcome === 'foxes' && !this.reducedMotion.matches) {
      this.cheering = 0;
      this.confetti.start();
    }
    this.menus.showResult({
      outcome: round.outcome,
      fruit: players.teamFruit,
      goal: teamGoal(players.players.length),
      foxes: players.players.length,
      guards: guards.guards.length > 0,
      waitForHost: this.online !== null && !this.online.room.isHost,
    });
  }

  private stopCheering(): void {
    this.cheering = null;
    this.confetti.stop();
  }

  /** The round is over: everyone stands still while the prompt is up, unless the foxes won. */
  private updateResult(dt: number): void {
    if (!this.online || this.online.room.isHost) this.fruit.update(dt);
    this.round.update(dt, 0, 1);
    if (this.cheering !== null) {
      this.cheering += dt;
      this.players.cheer(this.cheering);
      this.confetti.update(dt);
    }
    this.cameraController.update(dt);
    if (this.round.acceptsInput) this.useMenuInput();
  }

  /** Behind the menu: the camera tours the empty orchard. */
  private updateMenu(dt: number): void {
    if (!this.reducedMotion.matches) this.tourDistance += MENU_PAN_SPEED * dt;
    this.cameraController.lookAt(this.tour.pointAt(this.tourDistance));
    this.useMenuInput();
  }

  private useMenuInput(): void {
    const { step, confirm } = this.players.menuInput();
    if (step !== 0) this.menus.moveFocus(step);
    if (confirm) this.menus.confirm();
  }

  private startGame(foxes: number, mine: number): void {
    if (!this.inMenu || this.online) return;
    this.players.startGame(foxes, mine);
    this.beginRound(this.settings.guards ? GUARD_COUNT : 0);
  }

  /** Another round with the same foxes (online: everyone in the room now). */
  private playAgain(): void {
    if (this.inMenu || !this.round.over) return;
    if (this.online) {
      this.hostRound();
      return;
    }
    this.players.resetRound();
    this.beginRound(this.guards.guards.length);
  }

  private beginRound(guards: number): void {
    this.leavePause();
    this.stopCheering();
    this.inMenu = false;
    this.menus.hide();
    byId('menu-button').hidden = false;
    this.players.touch.setVisible(true);
    this.round.restart();
    this.guardsHeld = false;
    this.sounds.play('start');
    this.placeTrees(this.players.players.length);
    this.fruit.reset(this.online !== null && !this.online.room.isHost);
    this.guards.deploy(guards, this.settings.difficulty);
    this.cameraController.setTargets(this.players.players.filter((p) => !p.remote).map((p) => p.character));
    this.cameraController.snap();
    this.registry.set(HUD_REGISTRY_KEY, { players: this.players, round: this.round, guards } satisfies HudState);
  }

  /** The trees on the map depend on how many foxes there are to feed. */
  private placeTrees(foxes: number): void {
    this.fruit.setFoxCount(foxes);
    this.nav.refresh();
  }

  private toTitle(): void {
    if (this.inMenu || !(this.round.over || this.paused)) return;
    if (this.online) {
      this.online.room.leave();
      this.online = null;
    }
    this.clearGame();
    this.menus.show('title');
  }

  /** Empty the orchard and go back to the panning view. */
  private clearGame(): void {
    this.leavePause();
    this.stopCheering();
    this.inMenu = true;
    byId('menu-button').hidden = true;
    this.players.touch.setVisible(false);
    this.hints.show([]);
    byId('net-status').hidden = true;
    this.registry.set(HUD_REGISTRY_KEY, null);
    this.cameraController.setTargets([]);
    this.players.clear();
    this.guards.deploy(0, this.settings.difficulty);
    this.round.restart();
    this.placeTrees(MAX_LOCAL_PLAYERS);
    this.fruit.reset();
  }

  // --- online rooms ---------------------------------------------------------------

  /** Opened through a shared link: go straight into that room. */
  private followInvite(): void {
    const code = invitedRoom(window.location.href);
    if (!code) return;
    window.history.replaceState(null, '', withoutRoom(window.location.href));
    this.menus.showOnline('', code);
    this.openRoom(code);
  }

  /** Create a room (null) or join one by its code. */
  private openRoom(code: string | null): void {
    this.online?.room.leave();
    this.menus.setOnlineStatus(code ? `Joining room ${code}…` : 'Connecting…');
    const room = new OnlineRoom(code, {
      changed: () => this.roomChanged(),
      locked: () => this.beginHosting(),
      message: (from, data) => {
        this.online?.receive(from, data);
        if (!this.inMenu && this.round.over && !room.isHost && !this.menus.showing('result')) this.endRound();
      },
      // If joining failed, leave the code there to try again.
      ended: (reason) => this.leaveRoom(ROOM_END_TEXT[reason], room.joined ? '' : (code ?? '')),
    });
    this.online = new OnlineGame(
      room,
      { players: this.players, fruit: this.fruit, guards: this.guards, round: this.round, sounds: this.sounds, bounds: mapPixelBounds(this.map) },
      (slots, guards) => {
        this.players.startOnline(slots, room.me);
        this.beginRound(guards);
      },
      () => this.showLobby(),
    );
  }

  private showLobby(): void {
    if (!this.online || !this.inMenu) return;
    const { room, hostDifficulty } = this.online;
    this.menus.showLobby({
      code: room.code,
      members: room.members,
      me: room.me,
      host: room.host,
      difficulty: room.isHost ? this.settings.difficulty : hostDifficulty,
    });
  }

  /** Someone joined or left. */
  private roomChanged(): void {
    const { online } = this;
    if (!online) return;
    const { room } = online;
    if (this.inMenu) {
      // Tell everyone, including whoever has just joined.
      online.shareDifficulty(this.settings.difficulty);
      this.showLobby();
      return;
    }
    if (!room.isHost || this.round.over) return;
    // A fox whose player left mid-round disappears and leaves its fruit behind.
    for (const p of [...this.players.players]) {
      if (room.members.includes(p.index)) continue;
      const { x, y } = p.character;
      this.fruit.spill({ x, y }, p.basket);
      this.players.remove(p.index);
    }
  }

  /** Host: close the room first, so everyone in it is in the round with the number they chose. */
  private hostRound(): void {
    if (this.online?.room.isHost) this.online.room.lock();
  }

  private beginHosting(): void {
    const online = this.online;
    if (!online) return;
    const slots = online.room.members;
    const guards = this.settings.guards ? GUARD_COUNT : 0;
    online.hostBegin(slots, guards);
    this.players.startOnline(slots, online.room.me);
    this.beginRound(guards);
  }

  private leaveRoom(status: string, code = ''): void {
    this.online?.room.leave();
    this.online = null;
    if (!this.inMenu) this.clearGame();
    this.menus.showOnline(status, code);
  }

  /** While someone types a room code, the game must not swallow the letters. */
  private setTyping(active: boolean): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    kb.resetKeys();
    kb.enabled = !active;
    if (active) kb.disableGlobalCapture();
    else kb.enableGlobalCapture();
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
          controls: p.controls?.id ?? null,
          fruit: p.basket.length,
          immune: p.immune,
          speedScale: p.character.motor.speedScale,
          remote: p.remote !== null,
          anim: p.character.sprite.anims.currentAnim?.key ?? null,
          texture: p.character.sprite.texture.key,
          basketFrame: p.character.basketFrame,
          tiredFrame: p.character.tiredFrame,
          foxFrame: Number(p.character.sprite.frame.name),
          tag: p.character.tagFrame,
          ...p.character.motor.snapshot(),
        }));
      },
      get online() {
        const room = scene.online?.room;
        return room ? { code: room.code, me: room.me, host: room.host, members: room.members, stale: scene.online?.stale } : null;
      },
      get inMenu() {
        return scene.inMenu;
      },
      get confetti() {
        return scene.confetti.count;
      },
      get round() {
        const n = scene.players.players.length;
        const { outcome, elapsed, over, acceptsInput } = scene.round;
        return { outcome, elapsed, over, acceptsInput, total: scene.players.teamFruit, goal: teamGoal(n) };
      },
      setElapsed(seconds: number) {
        scene.round.elapsed = seconds;
      },
      get guards() {
        return scene.guards.guards.map((g) => ({ state: g.brain.state, target: g.brain.targetId, ...g.character.motor.snapshot() }));
      },
      moveGuard(x: number, y: number, index = 0) {
        scene.guards.guards[index]?.character.teleport(x, y);
      },
      addFruit(amount: number, index = 0) {
        const p = player(index);
        if (p) for (let i = 0; i < amount; i++) scene.players.addFruit(p, 'apple');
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
          trees: scene.fruit.trees.map((t) => ({ kind: t.kind, x: t.x, y: t.y, trunk: t.trunk, great: t.great, hands: t.hands, present: t.present, visible: t.sprite?.visible, hanging: t.state.hangingCount })),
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
        const tree = p && scene.fruit.treeInReach(p.character);
        return tree ? scene.fruit.shake(tree, scene.players.players.map((q) => ({ x: q.character.x, y: q.character.y }))) : -1;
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
