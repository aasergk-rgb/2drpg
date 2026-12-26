import Phaser from 'phaser';
import { RENDER_SCALE, VIEW_H, VIEW_W } from './config';
import { Controls } from './controls';
import { HudScene } from './hud-scene';
import { sound } from './sound';
import { StageScene } from './stage-scene';
import { TitleScene } from './title-scene';
import { loadFont } from './ui';

const start = () => new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#10202b',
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

for (const type of ['keydown', 'pointerdown', 'touchend']) window.addEventListener(type, () => sound.unlock(), true);


// 別ページに埋め込まれていても、クリックすればキー操作を受け取れるようにする
window.addEventListener('pointerdown', () => window.focus(), true);

// 書体を読んでから始める。文字の大きさが途中で変わらないようにするため
void loadFont().then(() => {
  const game = start();
  // 開発中だけ、ブラウザのコンソールや自動テストから状態を見られるようにする
  if (import.meta.env.DEV) Object.assign(window, { game });
});
