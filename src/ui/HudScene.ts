// Minimal heads-up display, drawn in its own scene on top of the world: the
// clock and the team's progress toward the shared fruit goal at the top, a
// countdown until the guards move, and
// one small panel per local player in the top-right corner — their tag and
// how many fruit they've collected, and bars for how fast that lets them run. Scaled by the same whole-number factor
// as the world so it stays pixel-crisp.

import Phaser from 'phaser';
import { ASSET_KEYS } from '../assets/assetManifest.ts';
import { deviceZoom } from '../camera/CameraController.ts';
import { SPEED_STAGES, speedStage } from '../game/carrySpeed.ts';
import { type Round, teamGoal } from '../game/Round.ts';
import type { PlayerManager } from '../players/PlayerManager.ts';
import { PLAYER_COLORS } from '../players/playerColors.ts';

export const HUD_REGISTRY_KEY = 'hud';

/** What the HUD shows; nothing is drawn while the registry holds null. */
export interface HudState {
  readonly players: PlayerManager;
  readonly round: Round;
  /** Guards in this round (0 when they are switched off). */
  readonly guards: number;
}

/** The clock turns red for the last stretch (seconds). */
const HURRY_SECONDS = 30;

const PANEL_H = 13;
const GAP = 2;
const MARGIN = 4;
const BAR_W = 60;
/** Speed bars: four, 2px wide and 1px apart, plus a gap. */
const SPEED_W = SPEED_STAGES.length * 3 + 2;

export class HudScene extends Phaser.Scene {
  /** Everything the last drawing depended on (cheap dirty check). */
  private shown = '';
  private root!: Phaser.GameObjects.Container;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.root = this.add.container(0, 0);
    this.cameras.main.setRoundPixels(true);
  }

  update(): void {
    const state = this.registry.get(HUD_REGISTRY_KEY) as HudState | null | undefined;
    const key = state
      ? [state.players.version, state.round.secondsLeft, state.round.guardHoldLeft, state.guards, this.scale.width, this.scale.height].join()
      : '';
    if (key === this.shown) return;
    this.shown = key;
    this.root.removeAll(true);
    if (state) this.redraw(state);
  }

  private redraw(state: HudState): void {
    const manager = state.players;
    const zoom = Math.max(1, Math.min(4, deviceZoom(this.scale.width, this.scale.height)));
    const cam = this.cameras.main;
    cam.setZoom(zoom);
    // With zoom, the camera's view is width/zoom wide; anchor it at (0, 0).
    cam.setScroll(-(cam.width - cam.width / zoom) / 2, -(cam.height - cam.height / zoom) / 2);
    const viewW = Math.floor(this.scale.width / zoom);

    const panelW = (digits: string) => 4 + 13 + 2 + 8 + 1 + digits.length * 4 + 3 + SPEED_W;
    const counts = manager.players.map((p) => String(p.basket.length));
    const panelsLeft = viewW - MARGIN - Math.max(0, ...counts.map(panelW));
    const goalRight = this.drawGoal(state, viewW, panelsLeft, zoom);
    // On the narrowest screens the players go below the team panel.
    const top = goalRight + GAP > panelsLeft ? MARGIN + PANEL_H + GAP : MARGIN;
    manager.players.forEach((p, row) => {
      const digits = counts[row];
      const w = panelW(digits);
      const x = viewW - MARGIN - w;
      const y = top + row * (PANEL_H + GAP);
      const color = PLAYER_COLORS[p.index];
      const g = this.add.graphics();
      g.fillStyle(0x2b1d2e, 0.82).fillRect(x, y, w, PANEL_H);
      g.fillStyle(color.main, 1).fillRect(x, y, 2, PANEL_H);
      g.lineStyle(1, 0x2b1d2e, 1).strokeRect(x + 0.5, y + 0.5, w - 1, PANEL_H - 1);
      // One bar fewer for every stage the load slows this fox down.
      const bars = SPEED_STAGES.length - speedStage(p.basket.length);
      for (let i = 0; i < SPEED_STAGES.length; i++) {
        const h = 2 + i;
        g.fillStyle(i < bars ? 0xfff3dc : 0x6e4a5e, 1).fillRect(x + w - SPEED_W + i * 3, y + 9 - h, 2, h);
      }
      this.root.add(g);
      // Tag (13x11, drawn without its pointer area clipped).
      this.root.add(this.add.image(x + 4, y + 1, ASSET_KEYS.objects, `tag_${p.index + 1}`).setOrigin(0, 0));
      this.root.add(this.add.image(x + 4 + 13 + 2, y + 3, ASSET_KEYS.objects, 'fruit_icon').setOrigin(0, 0));
      this.drawText(digits, x + 4 + 13 + 2 + 8 + 1, y + 3);
    });
  }

  /** Team panel: clock, fruit icon, "gathered/goal" and a progress bar. Returns its right edge. */
  private drawGoal({ players: manager, round, guards }: HudState, viewW: number, panelsLeft: number, zoom: number): number {
    const total = manager.teamFruit;
    const goal = teamGoal(manager.players.length);
    const text = `${total}/${goal}`;
    const clock = `${Math.floor(round.secondsLeft / 60)}:${String(round.secondsLeft % 60).padStart(2, '0')}`;
    const clockW = clock.length * 4 + 5;
    const w = 4 + clockW + 8 + 2 + text.length * 4 + 4 + BAR_W + 4;
    // Centred if there's room beside the players, but never under the page's logo.
    const logoRight = document.querySelector('.logo img')?.getBoundingClientRect().right ?? 0;
    const x = Math.max(Math.min(Math.round((viewW - w) / 2), panelsLeft - GAP - w), Math.ceil(logoRight / zoom) + MARGIN);
    const y = MARGIN;
    const g = this.add.graphics();
    g.fillStyle(0x2b1d2e, 0.82).fillRect(x, y, w, PANEL_H);
    g.lineStyle(1, 0x2b1d2e, 1).strokeRect(x + 0.5, y + 0.5, w - 1, PANEL_H - 1);
    const barX = x + w - 4 - BAR_W;
    g.fillStyle(0x6e4a5e, 1).fillRect(barX, y + 4, BAR_W, 5);
    const filled = Math.floor(BAR_W * Math.min(1, total / goal));
    if (filled > 0) {
      g.fillStyle(0xf4c838, 1).fillRect(barX, y + 4, filled, 5);
      g.fillStyle(0xc08a18, 1).fillRect(barX, y + 8, filled, 1);
    }
    this.root.add(g);
    this.drawText(clock, x + 4, y + 3, round.secondsLeft <= HURRY_SECONDS ? 0xff6a5e : 0xffffff);
    this.root.add(this.add.image(x + 4 + clockW, y + 3, ASSET_KEYS.objects, 'fruit_icon').setOrigin(0, 0));
    this.drawText(text, x + 14 + clockW, y + 3);

    // Guards still at their post: count down to when they set off.
    if (guards > 0 && round.guardHoldLeft > 0) {
      const gx = x + Math.round(w / 2) - 12;
      const gy = y + PANEL_H + GAP;
      const panel = this.add.graphics();
      panel.fillStyle(0x2b1d2e, 0.82).fillRect(gx, gy, 24, PANEL_H);
      this.root.add(panel);
      this.root.add(this.add.image(gx + 4, gy + 2, ASSET_KEYS.objects, 'guard_icon').setOrigin(0, 0));
      this.drawText(String(round.guardHoldLeft), gx + 15, gy + 3, 0xff6a5e);
    }
    return x + w;
  }

  private drawText(text: string, x: number, y: number, tint = 0xffffff): void {
    const names: Record<string, string> = { '/': 'slash', ':': 'colon' };
    [...text].forEach((ch, i) => {
      this.root.add(this.add.image(x + i * 4, y, ASSET_KEYS.objects, `digit_${names[ch] ?? ch}`).setOrigin(0, 0).setTint(tint));
    });
  }
}
