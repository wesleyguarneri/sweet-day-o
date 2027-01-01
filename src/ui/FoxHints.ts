// Small labels above the foxes: which key does what right now (keyboard and
// gamepad players; phones have the action button), and a call for help while
// a fox struggles with a great tree.

import type Phaser from 'phaser';
import { ASSET_KEYS } from '../assets/assetManifest.ts';
import { DEPTH } from '../config/gameConfig.ts';

export type HintWord = 'shake' | 'pickup' | 'help' | 'needs2' | 'otherside';

export interface FoxHint {
  /** Fox number (0-4). */
  readonly index: number;
  /** Where the bottom middle of the label goes. */
  readonly x: number;
  readonly y: number;
  readonly word: HintWord;
  /** The key to press, if any (see `actionKey` in PlayerControls). */
  readonly key: string | null;
}

interface Label {
  readonly key: Phaser.GameObjects.Image;
  readonly word: Phaser.GameObjects.Image;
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
    }
  }

  private label(index: number): Label {
    let l = this.labels.get(index);
    if (!l) {
      const make = (frame: string) => this.scene.add.image(0, 0, ASSET_KEYS.objects, frame).setOrigin(0, 0).setDepth(DEPTH.tags + 1);
      l = { key: make('key_space'), word: make('word_shake') };
      this.labels.set(index, l);
    }
    return l;
  }
}
