import Phaser from 'phaser';
import type { Vec2 } from '../collision/geometry.ts';
import type { PlayerControls } from './PlayerControls.ts';

const K = Phaser.Input.Keyboard.KeyCodes;

export interface KeyboardScheme {
  id: string;
  label: string;
  /** Key label shown over the fox (see KEYS in tools/pixel/ui.mjs). */
  actionKey: string;
  up: number[];
  down: number[];
  left: number[];
  right: number[];
  action: number[];
}

/**
 * The four keyboard control sets. Keys never overlap between sets, so up to
 * four people can share one keyboard. Scheme 0 is player 1's default.
 */
export const KEYBOARD_SCHEMES: readonly KeyboardScheme[] = [
  { id: 'wasd', label: 'WASD + Space', actionKey: 'space', up: [K.W], down: [K.S], left: [K.A], right: [K.D], action: [K.SPACE] },
  { id: 'arrows', label: 'Arrows + Enter', actionKey: 'enter', up: [K.UP], down: [K.DOWN], left: [K.LEFT], right: [K.RIGHT], action: [K.ENTER] },
  { id: 'ijkl', label: 'IJKL + O', actionKey: 'o', up: [K.I], down: [K.K], left: [K.J], right: [K.L], action: [K.O] },
  {
    id: 'numpad',
    label: 'Numpad 8456 + 0',
    actionKey: '0',
    up: [K.NUMPAD_EIGHT],
    down: [K.NUMPAD_FIVE, K.NUMPAD_TWO],
    left: [K.NUMPAD_FOUR],
    right: [K.NUMPAD_SIX],
    action: [K.NUMPAD_ZERO],
  },
];

type KeyList = Phaser.Input.Keyboard.Key[];

export class KeyboardControls implements PlayerControls {
  readonly id: string;
  readonly label: string;
  readonly actionKey: string;
  private readonly up: KeyList;
  private readonly down: KeyList;
  private readonly left: KeyList;
  private readonly right: KeyList;
  private readonly action: KeyList;
  private readonly all: KeyList;
  /** Last press timestamp seen for each key: catches taps shorter than a frame. */
  private readonly seenDown = new Map<Phaser.Input.Keyboard.Key, number>();
  private actionEdge = false;
  private anyEdge = false;
  private step = 0;

  constructor(keyboard: Phaser.Input.Keyboard.KeyboardPlugin, scheme: KeyboardScheme) {
    this.id = scheme.id;
    this.label = scheme.label;
    this.actionKey = scheme.actionKey;
    // enableCapture=true stops arrows/space/enter from scrolling the page.
    const add = (codes: number[]) => codes.map((c) => keyboard.addKey(c, true, false));
    this.up = add(scheme.up);
    this.down = add(scheme.down);
    this.left = add(scheme.left);
    this.right = add(scheme.right);
    this.action = add(scheme.action);
    this.all = [...this.up, ...this.down, ...this.left, ...this.right, ...this.action];
    for (const k of this.all) this.seenDown.set(k, k.timeDown);
  }

  /**
   * A key counts as "pressed" if it went down since the last poll — judged by
   * Phaser's per-key press timestamp, so even a tap that starts and ends
   * between two frames (likely at low frame rates) is never lost.
   */
  poll(): void {
    const fresh = (k: Phaser.Input.Keyboard.Key) => {
      // Strictly newer: resetKeys() (on window blur) sets timeDown back to 0,
      // which must not count as a press.
      const isNew = k.timeDown > (this.seenDown.get(k) ?? 0);
      this.seenDown.set(k, k.timeDown);
      return isNew;
    };
    const pressed = new Set(this.all.filter(fresh));
    this.actionEdge = this.action.some((k) => pressed.has(k));
    this.anyEdge = pressed.size > 0;
    if ([...this.down, ...this.right].some((k) => pressed.has(k))) this.step = 1;
    else if ([...this.up, ...this.left].some((k) => pressed.has(k))) this.step = -1;
    else this.step = 0;
  }

  menuStep(): number {
    return this.step;
  }

  getMovement(): Vec2 {
    const held = (list: KeyList) => list.some((k) => k.isDown);
    return {
      x: (held(this.right) ? 1 : 0) - (held(this.left) ? 1 : 0),
      y: (held(this.down) ? 1 : 0) - (held(this.up) ? 1 : 0),
    };
  }

  actionPressed(): boolean {
    return this.actionEdge;
  }

  anyPressed(): boolean {
    return this.anyEdge;
  }

  isConnected(): boolean {
    return true;
  }
}
