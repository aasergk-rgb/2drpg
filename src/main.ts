import type Phaser from 'phaser';
import { fitView, ready } from './screen';
import { sound } from './sound';
import { loadFont } from './ui';

for (const type of ['keydown', 'pointerdown', 'touchend']) window.addEventListener(type, () => sound.unlock(), true);

// 別ページに埋め込まれていても、クリックすればキー操作を受け取れるようにする
window.addEventListener('pointerdown', () => window.focus(), true);

let game: Phaser.Game | undefined;
// 縦向きの間は止める。止まっている間に画面の大きさが変わるので、戻ったら合わせ直す
const playable = ready((stopped) => {
  if (stopped) { game?.pause(); return; }
  game?.resume();
  game?.scale.refresh();
});

// 書体を読んでから始める。文字の大きさが途中で変わらないようにするため
void Promise.all([loadFont(), playable]).then(async () => {
  // 部品の配置は読み込んだときに決まるので、画面の広さを測ってから読み込む
  fitView();
  const { start } = await import('./game');
  game = start();
  // 開発中だけ、ブラウザのコンソールや自動テストから状態を見られるようにする
  if (import.meta.env.DEV) Object.assign(window, { game });
});
