import type { Vec2 } from '../collision/geometry.ts';
import { byId } from '../ui/dom.ts';
import type { PlayerControls } from './PlayerControls.ts';
import { readStick } from './stick.ts';
import { isTouchDevice, onTouchDeviceChange } from './touchDevice.ts';

export type TouchAction = 'shake' | 'pickup';

/** On-screen stick (left) and action button (right) for phones and tablets. */
export class TouchControls implements PlayerControls {
  readonly id = 'touch';
  readonly label = 'Touch';
  readonly actionKey = null;
  private readonly root = byId('touch');
  private readonly stick = byId('stick');
  private readonly knob = byId('stick-knob');
  private readonly button = byId('action');
  /** The finger on the stick, if any. */
  private finger: number | null = null;
  private move: Vec2 = { x: 0, y: 0 };
  private wanted = false;
  private action: TouchAction | null = null;
  /** Presses since the last poll, so a tap shorter than a frame still counts. */
  private actionPending = false;
  private anyPending = false;
  private actionEdge = false;
  private anyEdge = false;

  constructor() {
    this.stick.addEventListener('pointerdown', (e) => {
      if (this.finger !== null) return;
      this.finger = e.pointerId;
      this.stick.setPointerCapture(e.pointerId);
      this.stick.classList.add('held');
      this.anyPending = true;
      this.steer(e);
    });
    this.stick.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.finger) this.steer(e);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      this.stick.addEventListener(type, (e) => {
        if (e.pointerId === this.finger) this.releaseStick();
      });
      this.button.addEventListener(type, () => this.button.classList.remove('held'));
    }
    this.button.addEventListener('pointerdown', () => {
      this.button.classList.add('held');
      this.actionPending = this.anyPending = true;
    });
    // A long press must not open the phone's own menu.
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('blur', () => this.releaseStick());
    window.addEventListener('resize', () => this.releaseStick());
    onTouchDeviceChange(() => this.refresh());
    this.refresh();
  }

  /** Shown during a round only, and only on touch devices. */
  setVisible(visible: boolean): void {
    this.wanted = visible;
    this.refresh();
  }

  /** Show what the action button would do right now; empty if nothing. */
  setAction(action: TouchAction | null): void {
    if (action === this.action) return;
    this.action = action;
    byId('action-shake').hidden = action !== 'shake';
    byId('action-pickup').hidden = action !== 'pickup';
    this.button.setAttribute('aria-label', action === 'shake' ? 'Shake' : action === 'pickup' ? 'Pick up' : 'No action');
  }

  poll(): void {
    this.actionEdge = this.actionPending;
    this.anyEdge = this.anyPending;
    this.actionPending = this.anyPending = false;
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

  /** Menus are tapped directly. */
  menuStep(): number {
    return 0;
  }

  isConnected(): boolean {
    return isTouchDevice();
  }

  private refresh(): void {
    document.body.classList.toggle('touch', isTouchDevice());
    this.root.hidden = !this.wanted || !isTouchDevice();
    if (!this.root.hidden) return;
    this.releaseStick();
    this.button.classList.remove('held');
    this.actionPending = this.anyPending = false;
  }

  private steer(e: PointerEvent): void {
    const box = this.stick.getBoundingClientRect();
    const { move, knob } = readStick(e.clientX - box.x - box.width / 2, e.clientY - box.y - box.height / 2, box.width * 0.35);
    this.move = move;
    this.knob.style.transform = `translate(${knob.x}px, ${knob.y}px)`;
  }

  private releaseStick(): void {
    this.finger = null;
    this.move = { x: 0, y: 0 };
    this.knob.style.transform = '';
    this.stick.classList.remove('held');
  }
}
