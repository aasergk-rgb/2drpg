import Phaser from 'phaser';
import { CRACKED, EMPTY, type AreaDef, type Grid, LEDGE, SOLID, type Theme, THORN } from './areas';
import { air, cloud, paintCity, paintCrags, paintFar, paintSky, paintTower, paintWoods, woodsOf } from './backdrop';
import { RENDER_SCALE, TILE, VIEW_H, VIEW_W } from './config';
import { Ground, paintCrack } from './ground';
import { type Ctx, glow, mix, rand } from './paint';

/** 当たり判定だけの見えないタイルマップを作る */
export function buildCollision(scene: Phaser.Scene, grid: Grid) {
  if (!scene.textures.exists('blank')) scene.textures.createCanvas('blank', TILE, TILE);
  const map = scene.make.tilemap({
    data: grid.cells.map((row) => row.map((t) => t - 1)),
    tileWidth: TILE,
    tileHeight: TILE,
  });
  const tiles = map.addTilesetImage('blank', 'blank', TILE, TILE, 0, 0)!;
  const layer = map.createLayer(0, tiles, 0, 0)!;
  layer.setCollision([SOLID - 1, CRACKED - 1]);
  layer.forEachTile((t) => { if (t.index === LEDGE - 1) t.setCollision(false, false, true, false); });
  layer.setVisible(false);
  return layer;
}

/** 前のエリアで焼き付けた画像を捨てる */
export function clearBaked(scene: Phaser.Scene) {
  scene.textures.getTextureKeys().filter((k) => k.startsWith('baked')).forEach((k) => scene.textures.remove(k));
}

/** 動かない絵を、横に区切った画像へ直接描く。paint には、描く範囲を画面の単位で渡す */
function bakePaint(
  scene: Phaser.Scene, depth: number, [fx, fy]: [number, number], width: number, height: number, scale: number, offsetY: number,
  paint: (c: Ctx, x0: number, x1: number) => void,
) {
  const W = Math.ceil(width * scale), H = Math.ceil(height * scale), CHUNK = 1024, images: Phaser.GameObjects.Image[] = [];
  for (let from = 0; from < W; from += CHUNK) {
    const key = `baked${depth}-${from}`, w = Math.min(CHUNK, W - from), tex = scene.textures.createCanvas(key, w, H)!;
    tex.context.setTransform(scale, 0, 0, scale, -from, 0);
    paint(tex.context, from / scale, (from + w) / scale);
    tex.refresh();
    images.push(scene.add.image(from / scale, offsetY, key).setOrigin(0).setScale(1 / scale).setDepth(depth).setScrollFactor(fx, fy));
  }
  return images;
}

/** ひびの入った岩。壊れるので、地形とは別に描く */
export function drawCrack(scene: Phaser.Scene, c: { x0: number; x1: number; y0: number; y1: number }, theme: Theme) {
  const x = c.x0 * TILE, y = c.y0 * TILE, w = (c.x1 - c.x0 + 1) * TILE, h = (c.y1 - c.y0 + 1) * TILE;
  const key = `baked-crack${c.x0}-${c.y0}`, t = scene.textures.createCanvas(key, (w + 4) * RENDER_SCALE, (h + 4) * RENDER_SCALE)!;
  t.context.setTransform(RENDER_SCALE, 0, 0, RENDER_SCALE, 2 * RENDER_SCALE, 2 * RENDER_SCALE);
  paintCrack(t.context, w, h, theme, c.x0);
  t.refresh();
  return scene.add.image(x - 2, y - 2, key).setOrigin(0).setScale(1 / RENDER_SCALE).setDepth(11);
}

export function drawTerrain(scene: Phaser.Scene, area: AreaDef, grid: Grid, theme: Theme) {
  const ground = new Ground(area, grid, theme);
  bakePaint(scene, 10, [1, 1], grid.cols * TILE, grid.rows * TILE, RENDER_SCALE, 0, (c, x0, x1) => ground.paint(c, x0, x1));
}

export function drawBackground(scene: Phaser.Scene, grid: Grid, theme: Theme) {
  const worldW = grid.cols * TILE, tall = grid.rows * TILE - 640;
  const sky = scene.textures.createCanvas('baked-sky', VIEW_W + 120, VIEW_H + 120)!;
  paintSky(sky.context, theme);
  sky.refresh();
  scene.add.image(-60, -60, 'baked-sky').setOrigin(0).setScrollFactor(0).setDepth(-50);
  // 洞窟では、遠くの景色は見えない
  if (!(theme.dark && theme.dark > 0.3)) bakePaint(scene, -40, [0.08, 0.05], VIEW_W * 1.45, 720, 1.5, tall * 0.05, (c) => paintFar(c, theme, VIEW_W * 1.45));

  const layers = [0.25, 0.5];
  // 塔の中は、歯車と高い窓。遺跡は家並み、高地は岩の柱
  if (theme.tower || theme.ruins || theme.peaks) {
    layers.forEach((f, n) => {
      const width = worldW * f + VIEW_W, offset = tall * f * 0.6, at: [number, number] = [f, f * 0.6];
      if (theme.tower) {
        const height = Math.max(0, grid.rows * TILE - VIEW_H) * f + VIEW_H;
        bakePaint(scene, -30 + n * 10, [f, f], width, height, 1, 0, (c, x0, x1) => { paintTower(c, theme, n, x0, x1, height, width); air(c, theme, n, x0, x1 - x0, 0, height); });
        return;
      }
      bakePaint(scene, -30 + n * 10, at, width, 720, 1.5, offset, (c, x0, x1) => { (theme.ruins ? paintCity : paintCrags)(c, theme, n, x0, x1); air(c, theme, n, x0, x1 - x0, 200, 660); });
      // 層の間にただよう雲
      const pale = mix(theme.sky[1], 0xffffff, 0.55), shade = mix(theme.sky[1], theme.mid, 0.25), seed = n * 40 + 11;
      const drift = bakePaint(scene, -29 + n * 10, at, width + 100, 720, 0.75, offset, (c, x0, x1) => {
        for (let i = 0; i * 150 < width + 200; i++) {
          const x = i * 150, y = 668 - n * 14 + rand(i + seed) * 34, s = 52 + rand(i * 3 + seed) * 40;
          if (x + s * 3 > x0 && x - s * 3 < x1) cloud(c, x, y, s, pale, shade, i + seed, Math.min(0.85, theme.fog * 4.5));
          if (theme.peaks && i % 3 === 0) cloud(c, x + rand(i) * 200, 120 + rand(i * 5 + seed) * 220, 24 + rand(i) * 20, pale, shade, i, 0.7);
        }
      });
      scene.tweens.add({ targets: drift, x: '-=80', duration: 9000 + n * 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    });
    return;
  }
  layers.forEach((f, n) => {
    const width = worldW * f + VIEW_W, offset = tall * f * 0.6;
    // 天まで伸びる木は、高いエリアでも途中で切れないように上へ継ぎ足す
    const more = n && woodsOf(theme) === 'deep' ? Math.max(0, Math.ceil(offset)) : 0, height = 720 + more;
    const at: [number, number] = [f, f * 0.6];
    bakePaint(scene, -30 + n * 10, at, width, height, 1.5, offset - more, (c, x0, x1) => {
      paintWoods(c, theme, n, x0, x1, more);
      air(c, theme, n, x0, x1 - x0, 60 + more, 560 + more);
    });
    // 層の間にただよう霧
    const mist = bakePaint(scene, -29 + n * 10, at, width + 100, 660, 0.25, offset, (c) => {
      for (let i = 0; i * 95 < width + 200; i++) glow(c, i * 95, 474 + n * 20 + rand(i + n * 40) * 60, 190 + rand(i) * 90, mix(theme.sky[1], 0xffffff, 0.35), theme.fog * 2.6, 46 + rand(i + 4) * 44);
    });
    scene.tweens.add({ targets: mist, x: '-=60', duration: 9000 + n * 3000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  });
}

/** 足元に床があるか。敵が崖から落ちないための判定 */
export const hasFloor = (grid: Grid, x: number, y: number) => {
  const t = grid.at(x, y + 6);
  return t !== EMPTY && t !== THORN;
};
