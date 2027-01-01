import type { MovementSource } from './MovementSource.ts';

/**
 * One physical control set (a group of keyboard keys or a gamepad) that can
 * drive a local player. `poll()` is called exactly once per frame before any
 * of the other queries, so edge detection is consistent within a frame.
 */
export interface PlayerControls extends MovementSource {
  readonly id: string;
  /** Short human-readable description, e.g. "Arrows + Enter". */
  readonly label: string;
  /** Which key label to show over the fox for the action button; null = it's on screen already. */
  readonly actionKey: string | null;
  poll(): void;
  /** True on the frame the action (shake / pick up) button went down. */
  actionPressed(): boolean;
  /** True on the frame any of this control set's buttons went down. */
  anyPressed(): boolean;
  /** Menu step this frame: 1 = down/right was just pressed, -1 = up/left, 0 = neither. */
  menuStep(): number;
  /** False once the device is gone (unplugged gamepad). */
  isConnected(): boolean;
}
