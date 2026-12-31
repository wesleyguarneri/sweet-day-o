// Minimal heads-up display, drawn in its own scene on top of the world: the
// team's progress toward the shared fruit goal at the top, and
// one small panel per local player in the top-right corner — their tag and
// how many fruit they've collected. Scaled by the same whole-number factor
// as the world so it stays pixel-crisp.

import Phaser from 'phaser';
import { ASSET_KEYS } from '../assets/assetManifest.ts';
import { pickZoom } from '../camera/CameraController.ts';
import { teamGoal } from '../game/Round.ts';
import type { PlayerManager } from '../players/PlayerManager.ts';
import { PLAYER_COLORS } from '../players/playerColors.ts';

export const HUD_REGISTRY_KEY = 'playerManager';

const PANEL_H = 13;
const GAP = 2;
const MARGIN = 4;
const BAR_W = 60;

export class HudScene extends Phaser.Scene {
  private shownVersion = -1;
  private shownSize = '';
  private root!: Phaser.GameObjects.Container;

  constructor() {
    super('Hud');
  }

  create(): void {
    this.root = this.add.container(0, 0);
    this.cameras.main.setRoundPixels(true);
  }

  update(): void {
    const players = this.registry.get(HUD_REGISTRY_KEY) as PlayerManager | undefined;
    const size = `${this.scale.width}x${this.scale.height}`;
    if (!players || (players.version === this.shownVersion && size === this.shownSize)) return;
    this.shownVersion = players.version;
    this.shownSize = size;
    this.redraw(players);
  }

  private redraw(manager: PlayerManager): void {
    const zoom = Math.max(1, Math.min(4, pickZoom(this.scale.width, this.scale.height)));
    const cam = this.cameras.main;
    cam.setZoom(zoom);
    // With zoom, the camera's view is width/zoom wide; anchor it at (0, 0).
    cam.setScroll(-(cam.width - cam.width / zoom) / 2, -(cam.height - cam.height / zoom) / 2);
    const viewW = Math.floor(this.scale.width / zoom);

    this.root.removeAll(true);
    this.drawGoal(manager, viewW, zoom);
    manager.players.forEach((p, row) => {
      const digits = String(p.fruit);
      const w = 4 + 13 + 2 + 8 + 1 + digits.length * 4 + 3;
      const x = viewW - MARGIN - w;
      const y = MARGIN + row * (PANEL_H + GAP);
      const color = PLAYER_COLORS[p.index];
      const g = this.add.graphics();
      g.fillStyle(0x2b1d2e, 0.82).fillRect(x, y, w, PANEL_H);
      g.fillStyle(color.main, 1).fillRect(x, y, 2, PANEL_H);
      g.lineStyle(1, 0x2b1d2e, 1).strokeRect(x + 0.5, y + 0.5, w - 1, PANEL_H - 1);
      this.root.add(g);
      // Tag (13x11, drawn without its pointer area clipped).
      this.root.add(this.add.image(x + 4, y + 1, ASSET_KEYS.objects, `tag_${p.index + 1}`).setOrigin(0, 0));
      this.root.add(this.add.image(x + 4 + 13 + 2, y + 3, ASSET_KEYS.objects, 'fruit_apple').setOrigin(0, 0));
      [...digits].forEach((d, i) => {
        this.root.add(this.add.image(x + 4 + 13 + 2 + 8 + 1 + i * 4, y + 3, ASSET_KEYS.objects, `digit_${d}`).setOrigin(0, 0));
      });
    });
  }

  /** Team panel: fruit icon, "gathered/goal" and a progress bar. */
  private drawGoal(manager: PlayerManager, viewW: number, zoom: number): void {
    const total = manager.teamFruit;
    const goal = teamGoal(manager.players.length);
    const text = `${total}/${goal}`;
    const w = 4 + 8 + 2 + text.length * 4 + 4 + BAR_W + 4;
    // Centred, but never under the page's logo in narrow windows.
    const logoRight = document.querySelector('.logo img')?.getBoundingClientRect().right ?? 0;
    const x = Math.max(Math.round((viewW - w) / 2), Math.ceil(logoRight / zoom) + MARGIN);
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
    this.root.add(this.add.image(x + 4, y + 3, ASSET_KEYS.objects, 'fruit_apple').setOrigin(0, 0));
    [...text].forEach((ch, i) => {
      const frame = ch === '/' ? 'digit_slash' : `digit_${ch}`;
      this.root.add(this.add.image(x + 14 + i * 4, y + 3, ASSET_KEYS.objects, frame).setOrigin(0, 0));
    });
  }
}
