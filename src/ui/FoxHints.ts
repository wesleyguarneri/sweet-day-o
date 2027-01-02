// Small labels above the foxes: which key does what right now (keyboard and
// gamepad players; phones have the action button), and a call for help while
// a fox struggles with a great tree, which waits at the edge of the screen with an arrow if that fox is out of view.

import type Phaser from 'phaser';
import { ASSET_KEYS } from '../assets/assetManifest.ts';
import { DEPTH } from '../config/gameConfig.ts';

export type HintWord = 'shake' | 'pickup' | 'drop' | 'help' | 'help1' | 'help2' | 'needs2' | 'otherside';

export interface FoxHint {
  /** Fox number (0-3). */
  readonly index: number;
  /** Where the bottom middle of the label goes. */
  readonly x: number;
  readonly y: number;
  readonly word: HintWord;
  /** The key to press, if any (see `actionKey` in PlayerControls). */
  readonly key: string | null;
  /** For a fox out of view: which way it is (-1, 0 or 1 each). */
  readonly toward?: { readonly dx: number; readonly dy: number };
}

interface Label {
  readonly key: Phaser.GameObjects.Image;
  readonly word: Phaser.GameObjects.Image;
  readonly arrow: Phaser.GameObjects.Image;
}

export class FoxHints {
  private readonly scene: Phaser.Scene;
  private readonly labels = new Map<number, Label>();

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** Show exactly these. */
  show(hints: readonly FoxHint[]): void {
    for (const [index, l] of this.labels) {
      if (hints.some((h) => h.index === index)) continue;
      l.key.setVisible(false);
      l.word.setVisible(false);
      l.arrow.setVisible(false);
    }
    const placed: { left: number; right: number; top: number }[] = [];
    for (const h of hints) {
      const l = this.label(h.index);
      l.word.setFrame(`word_${h.word}`).setVisible(true);
      l.key.setVisible(h.key !== null);
      if (h.key !== null) l.key.setFrame(`key_${h.key}`);
      const keyW = h.key === null ? 0 : l.key.width + 1;
      const left = Math.round(h.x - (keyW + l.word.width) / 2);
      const right = left + keyW + l.word.width;
      let top = Math.round(h.y) - 10;
      // Foxes close together: stack their labels.
      for (const o of [...placed].sort((a, b) => b.top - a.top)) {
        if (left < o.right && o.left < right && Math.abs(top - o.top) < 11) top = o.top - 11;
      }
      placed.push({ left, right, top });
      l.key.setPosition(left, top);
      l.word.setPosition(left + keyW, top);
      this.point(l.arrow, h, left, right, top);
    }
  }

  /** Put the arrow on the side of the label it points to, nudging back and forth. */
  private point(arrow: Phaser.GameObjects.Image, { toward }: FoxHint, left: number, right: number, top: number): void {
    arrow.setVisible(toward !== undefined);
    if (!toward) return;
    const { dx, dy } = toward;
    arrow.setFrame(dy === 0 ? 'arrow_e' : dx === 0 ? 'arrow_n' : 'arrow_ne').setFlip(dx < 0, dy > 0);
    const nudge = Math.floor(this.scene.time.now / 250) % 2;
    const x = dx > 0 ? right + 1 : dx < 0 ? left - 10 : Math.round((left + right) / 2) - 4;
    const y = dx !== 0 ? top : dy > 0 ? top + 10 : top - 10;
    arrow.setPosition(x + dx * nudge, y + dy * nudge);
  }

  private label(index: number): Label {
    let l = this.labels.get(index);
    if (!l) {
      const make = (frame: string) => this.scene.add.image(0, 0, ASSET_KEYS.objects, frame).setOrigin(0, 0).setDepth(DEPTH.tags + 1);
      l = { key: make('key_space'), word: make('word_shake'), arrow: make('arrow_e').setVisible(false) };
      this.labels.set(index, l);
    }
    return l;
  }
}
