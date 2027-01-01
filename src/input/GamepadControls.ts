import type Phaser from 'phaser';
import type { Vec2 } from '../collision/geometry.ts';
import { applyDeadzone } from './deadzone.ts';
import type { PlayerControls } from './PlayerControls.ts';

/** The stick counts as a menu step beyond this tilt. */
const MENU_TILT = 0.5;

/** Left stick or d-pad to move, A (bottom face button) to shake. */
export class GamepadControls implements PlayerControls {
  readonly id: string;
  readonly label: string;
  readonly actionKey = 'a';
  private readonly plugin: Phaser.Input.Gamepad.GamepadPlugin;
  private readonly index: number;
  private wasAction = false;
  private wasAny = false;
  private actionEdge = false;
  private anyEdge = false;
  private move: Vec2 = { x: 0, y: 0 };
  private tilt = 0;
  private step = 0;

  constructor(plugin: Phaser.Input.Gamepad.GamepadPlugin, index: number) {
    this.plugin = plugin;
    this.index = index;
    this.id = `pad${index}`;
    this.label = `Gamepad ${index + 1}`;
  }

  private pad(): Phaser.Input.Gamepad.Gamepad | null {
    const pad = this.plugin.getPad(this.index);
    return pad && pad.connected ? pad : null;
  }

  poll(): void {
    const pad = this.pad();
    if (!pad) {
      this.move = { x: 0, y: 0 };
      this.actionEdge = this.anyEdge = this.wasAction = this.wasAny = false;
      this.tilt = this.step = 0;
      return;
    }
    const dx = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
    const dy = (pad.down ? 1 : 0) - (pad.up ? 1 : 0);
    this.move = dx !== 0 || dy !== 0 ? { x: dx, y: dy } : applyDeadzone(pad.leftStick.x, pad.leftStick.y);
    const action = pad.A;
    const any = action || this.move.x !== 0 || this.move.y !== 0;
    this.actionEdge = action && !this.wasAction;
    this.anyEdge = any && !this.wasAny;
    this.wasAction = action;
    this.wasAny = any;
    const main = Math.abs(this.move.y) > Math.abs(this.move.x) ? this.move.y : this.move.x;
    const tilt = Math.abs(main) > MENU_TILT ? Math.sign(main) : 0;
    this.step = tilt !== this.tilt ? tilt : 0;
    this.tilt = tilt;
  }

  menuStep(): number {
    return this.step;
  }

  getMovement(): Vec2 {
    return this.move;
  }

  actionPressed(): boolean {
    return this.actionEdge;
  }

  anyPressed(): boolean {
    return this.anyEdge;
  }

  isConnected(): boolean {
    return this.pad() !== null;
  }
}
