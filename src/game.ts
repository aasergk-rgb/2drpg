import Phaser from 'phaser';
import { RENDER_SCALE, VIEW_H, VIEW_W } from './config';
import { Controls } from './controls';
import { HudScene } from './hud-scene';
import { StageScene } from './stage-scene';
import { TitleScene } from './title-scene';

export const start = () => new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#0b0d18',
  width: VIEW_W * RENDER_SCALE,
  height: VIEW_H * RENDER_SCALE,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, tileBias: 24 } },
  input: { activePointers: 4 },
  audio: { noAudio: true },
  callbacks: {
    preBoot: (g) => {
      g.registry.set('controls', new Controls());
      g.registry.set('touch', window.matchMedia('(pointer: coarse)').matches);
    },
  },
  scene: [TitleScene, StageScene, HudScene],
});
