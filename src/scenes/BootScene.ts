import Phaser from 'phaser';
import { preloadAssets } from '../assets/assetManifest.ts';
import { registerCharacterAnimations } from '../characters/CharacterAnimations.ts';
import { PIP } from '../characters/characterDefs.ts';

/** Loads all assets and registers shared animations, then starts the world. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    const { width, height } = this.scale;
    const bar = this.add.rectangle(width / 2 - 100, height / 2, 0, 6, 0xffc67e).setOrigin(0, 0.5);
    this.add.rectangle(width / 2, height / 2, 204, 10).setStrokeStyle(2, 0xfff3dc);
    this.load.on(Phaser.Loader.Events.PROGRESS, (p: number) => (bar.width = 200 * p));
    preloadAssets(this.load);
  }

  create(): void {
    registerCharacterAnimations(this.anims, PIP);
    this.scene.start('World');
  }
}
