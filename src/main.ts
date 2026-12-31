// Sweet Day-O — entry point. Creates the Phaser game; everything else lives in
// scenes and the modules they compose.

import Phaser from 'phaser';
import { BACKGROUND_COLOR } from './config/gameConfig.ts';
import { BootScene } from './scenes/BootScene.ts';
import { HudScene } from './ui/HudScene.ts';
import { WorldScene } from './scenes/WorldScene.ts';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: BACKGROUND_COLOR,
  pixelArt: true, // nearest-neighbour sampling + rounded pixels everywhere
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.RESIZE, // canvas tracks the window; the camera picks an integer zoom
    width: window.innerWidth,
    height: window.innerHeight,
  },
  fps: { target: 60, smoothStep: true },
  input: { keyboard: true, mouse: false, touch: false, gamepad: true },
  scene: [BootScene, WorldScene, HudScene],
});

// Handy during development.
if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;
