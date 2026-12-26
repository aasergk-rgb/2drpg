import Phaser from 'phaser';
import { RENDER_SCALE, TILE } from './config';

export const EMPTY = 0;
export const SOLID = 1;
/** 下から通り抜けられる足場 */
export const LEDGE = 2;

const COLS = 128;
const ROWS = 20;

export const WORLD_W = COLS * TILE;
export const WORLD_H = ROWS * TILE;

const grid: number[][] = Array.from({ length: ROWS }, () => Array<number>(COLS).fill(EMPTY));

function ground(from: number, to: number, top: number) {
  for (let y = top; y < ROWS; y++) for (let x = from; x <= to; x++) grid[y][x] = SOLID;
}
function ledge(from: number, to: number, row: number) {
  for (let x = from; x <= to; x++) grid[row][x] = LEDGE;
}

// 1. 歩く・跳ぶ
ground(0, 1, 0);
ground(2, 24, 15);
ground(14, 24, 13);
// 2. 剣と最初の敵
ground(28, 48, 15);
ledge(43, 46, 13);
ground(49, 60, 11);
// 3. 中間の鐘
ground(61, 80, 15);
// 4. 足場を渡る
ledge(83, 85, 14);
ledge(88, 90, 12);
ledge(93, 95, 11);
// 5. まとめの戦闘と大鐘
ground(98, 125, 13);
ground(126, 127, 0);

export const tileAt = (x: number, y: number) =>
  grid[Math.floor(y / TILE)]?.[Math.floor(x / TILE)] ?? EMPTY;

/** 足元に床があるか。敵が崖から落ちないための判定 */
export const hasFloor = (x: number, y: number) => tileAt(x, y + 6) !== EMPTY;

const at = (col: number, row: number) => ({ x: (col + 0.5) * TILE, y: row * TILE });

export const START = at(5, 15);
export const SLIMES = [at(39, 15), at(55, 11), at(75, 15), at(102, 13), at(108, 13), at(113, 13)];
export const BELLS = [
  { ...at(67, 15), goal: false },
  { ...at(121, 13), goal: true },
];
export const SIGNS = [
  { ...at(8, 15), key: '← → で移動', touch: '◀ ▶ で移動' },
  { ...at(20, 13), key: 'Space でジャンプ\n長く押すと高く跳ぶ', touch: '「跳」でジャンプ\n長く押すと高く跳ぶ' },
  { ...at(32, 15), key: 'J で剣を振る\n続けて押すと3連撃', touch: '「剣」で攻撃\n続けて押すと3連撃' },
  { ...at(64, 15), key: '金色のものは\n剣で鳴らせる', touch: '金色のものは\n剣で鳴らせる' },
];

/** 当たり判定だけの見えないタイルマップを作る */
export function buildCollision(scene: Phaser.Scene) {
  if (!scene.textures.exists('blank')) scene.textures.createCanvas('blank', TILE, TILE);
  const map = scene.make.tilemap({
    data: grid.map((row) => row.map((t) => t - 1)),
    tileWidth: TILE,
    tileHeight: TILE,
  });
  // タイル番号は 0 = 地面、1 = 足場
  const tiles = map.addTilesetImage('blank', 'blank', TILE, TILE, 0, 0)!;
  const layer = map.createLayer(0, tiles, 0, 0)!;
  layer.setCollision([SOLID - 1]);
  layer.forEachTile((t) => { if (t.index === LEDGE - 1) t.setCollision(false, false, true, false); });
  layer.setVisible(false);
  return layer;
}

/** 位置から決まる疑似乱数。見た目が毎回同じになる */
const rand = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * 動かない絵を画像に焼き付けて、毎フレームの描き直しをなくす。
 * 横に長い絵は、端末の画像サイズ上限を超えないように分割する。
 */
function bake(g: Phaser.GameObjects.Graphics, width: number, height: number, scale: number) {
  const { scene, depth, scrollFactorX, scrollFactorY } = g;
  const full = document.createElement('canvas');
  full.width = Math.ceil(width * scale);
  full.height = Math.ceil(height * scale);
  g.setScale(scale).generateTexture(full as unknown as string, full.width, full.height);
  g.destroy();

  const CHUNK = 1024;
  const images: Phaser.GameObjects.Image[] = [];
  for (let x = 0; x < full.width; x += CHUNK) {
    const key = `baked${depth}-${x}`;
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const w = Math.min(CHUNK, full.width - x);
    const tex = scene.textures.createCanvas(key, w, full.height)!;
    tex.context.drawImage(full, -x, 0);
    tex.refresh();
    images.push(scene.add.image(x / scale, 0, key).setOrigin(0).setScale(1 / scale)
      .setDepth(depth).setScrollFactor(scrollFactorX, scrollFactorY));
  }
  return images;
}

export function drawTerrain(scene: Phaser.Scene) {
  const g = scene.add.graphics().setDepth(10);
  const surface = Array.from({ length: COLS }, (_, x) => grid.findIndex((row) => row[x] === SOLID));

  for (let x = 0; x < COLS;) {
    const top = surface[x];
    let end = x;
    while (end + 1 < COLS && surface[end + 1] === top) end++;
    if (top >= 0) {
      const px = x * TILE, py = top * TILE, w = (end - x + 1) * TILE, h = WORLD_H - py;
      g.fillStyle(0x16242c).fillRect(px - 2, py - 2, w + 4, h + 2);
      g.fillStyle(0x3a4a45).fillRect(px, py, w, h);
      g.fillStyle(0x2c3b3a).fillRect(px, py + 74, w, h);
      for (let i = 0; i < w / 30; i++) {
        const sx = px + 12 + rand(px + i) * (w - 44);
        const sy = py + 34 + rand(px + i * 3.7) * (h - 50);
        g.fillStyle(0x4b5d55, 0.75).fillRoundedRect(sx, sy, 14 + rand(i) * 18, 9 + rand(i + 9) * 7, 4);
      }
      if (top > 0) {
        g.fillStyle(0x16242c).fillRect(px - 2, py - 3, w + 4, 18);
        g.fillStyle(0x5f9a5c).fillRect(px, py, w, 11);
        g.fillStyle(0x8cc56d).fillRect(px, py, w, 4);
        for (let i = 0; i < w / 16; i++) {
          const gx = px + i * 16, d = 5 + rand(gx) * 9;
          g.fillStyle(0x5f9a5c).fillTriangle(gx, py + 10, gx + 16, py + 10, gx + 8, py + 10 + d);
          if (rand(gx + 5) > 0.55 && gx > px + 4 && gx < px + w - 12) {
            const b = 6 + rand(gx + 2) * 9;
            g.fillStyle(0x79b064).fillTriangle(gx, py + 1, gx + 5, py + 1, gx - 2, py - b);
            g.fillTriangle(gx + 3, py + 1, gx + 8, py + 1, gx + 9, py - b * 0.8);
          }
        }
      }
    }
    x = end + 1;
  }

  grid.forEach((row, y) => {
    for (let x = 0; x < COLS; x++) {
      if (row[x] !== LEDGE) continue;
      let end = x;
      while (row[end + 1] === LEDGE) end++;
      const px = x * TILE, py = y * TILE, w = (end - x + 1) * TILE;
      g.fillStyle(0x16242c).fillRoundedRect(px - 2, py - 2, w + 4, 18, 8);
      g.fillStyle(0x8a6645).fillRoundedRect(px, py, w, 14, 6);
      g.fillStyle(0xb58b5c).fillRoundedRect(px + 3, py, w - 6, 5, 2);
      g.fillStyle(0x5f9a5c).fillEllipse(px + 14, py + 1, 28, 8).fillEllipse(px + w - 12, py + 1, 20, 7);
      x = end;
    }
  });
  bake(g, WORLD_W, WORLD_H, RENDER_SCALE);
}

export function drawBackground(scene: Phaser.Scene, viewW: number, viewH: number) {
  const sky = scene.add.graphics().setScrollFactor(0).setDepth(-50);
  sky.fillGradientStyle(0x365a70, 0x365a70, 0xe0bd8c, 0xe0bd8c).fillRect(0, 0, viewW, viewH);
  sky.fillStyle(0xffecc0, 0.18).fillCircle(690, 185, 105);
  sky.fillStyle(0xffecc0, 0.9).fillCircle(690, 185, 48);

  // 遠景:山と、主人公が目指す大鐘楼
  const far = scene.add.graphics().setScrollFactor(0.08, 0.05).setDepth(-40);
  far.fillStyle(0x6f8b93);
  for (let i = 0; i < 9; i++) {
    const x = i * 170 - 40, h = 120 + rand(i + 3) * 110;
    far.fillTriangle(x - 170, 480, x, 480 - h, x + 170, 480);
  }
  far.fillRect(0, 470, 1500, 200);
  far.fillStyle(0x587783).fillRect(806, 150, 44, 330).fillTriangle(796, 152, 828, 84, 860, 152);
  far.fillStyle(0xe0bd8c).fillRoundedRect(817, 168, 22, 34, 10);
  far.fillStyle(0x587783).fillRect(780, 330, 96, 150);

  bake(far, viewW * 1.4, 620, RENDER_SCALE);

  const layers = [
    { f: 0.25, color: 0x4d707a, base: 400, step: 86, size: 1.15, seed: 11 },
    { f: 0.5, color: 0x33535d, base: 450, step: 118, size: 1.12, seed: 47 },
  ];
  layers.forEach(({ f, color, base, step, size, seed }, n) => {
    const g = scene.add.graphics().setScrollFactor(f, f * 0.6).setDepth(-30 + n * 10);
    const width = WORLD_W * f + viewW;
    g.fillStyle(color).fillRect(0, base + 40, width, 400);
    for (let i = 0; i * step < width; i++) {
      const x = i * step + rand(i + seed) * 50, h = (170 + rand(i * 2 + seed) * 110) * size;
      const y = base + 60;
      g.fillRect(x - 7 * size, y - h, 14 * size, h);
      for (let k = 0; k < 5; k++) {
        const ky = y - h + k * 34 * size, kw = (32 + k * 13) * size;
        g.fillTriangle(x - kw, ky + 48 * size, x, ky - 14 * size, x + kw, ky + 48 * size);
      }
      g.fillEllipse(x + 30, base + 46, 130, 44);
    }
    bake(g, width, base + 200, 1.5);
    // 層の間にただよう霧
    const fog = scene.add.graphics().setScrollFactor(f, f * 0.6).setDepth(-29 + n * 10);
    fog.fillStyle(0xa9c0c4, 0.13);
    for (let i = 0; i * 150 < width; i++) {
      fog.fillEllipse(i * 150, base + 10 + rand(i + seed) * 40, 330, 60 + rand(i) * 40);
    }
    scene.tweens.add({ targets: bake(fog, width, base + 200, 0.5), x: '-=60', duration: 9000 + n * 3000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  });
}
