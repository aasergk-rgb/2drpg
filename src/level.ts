import Phaser from 'phaser';
import { CRACKED, EMPTY, type AreaDef, type Grid, LEDGE, SOLID, type Theme, THORN } from './areas';
import { air, paintFar, paintSky, paintWoods, woodsOf } from './backdrop';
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

/**
 * 動かない絵を画像に焼き付けて、毎フレームの描き直しをなくす。
 * 横に長い絵は、端末の画像サイズ上限を超えないように分割する。
 */
function bake(g: Phaser.GameObjects.Graphics, width: number, height: number, scale: number, offsetY = 0, tone?: (c: Ctx, x0: number, w: number) => void) {
  const { scene, depth, scrollFactorX, scrollFactorY } = g;
  const W = Math.ceil(width * scale), H = Math.ceil(height * scale);
  // 下書き用の画像も、iPhone で扱える大きさ(約1600万画素)までに区切る
  const CHUNK = 1024, PART = CHUNK * Math.max(1, Math.min(4, Math.floor(16_000_000 / H / CHUNK)));
  const images: Phaser.GameObjects.Image[] = [];
  // 視差の設定が残っていると、書き出すときの横ずらしが打ち消される
  g.setScrollFactor(0);
  for (let from = 0; from < W; from += PART) {
    const part = document.createElement('canvas');
    part.width = Math.min(PART, W - from);
    part.height = H;
    g.setScale(scale).setPosition(-from, 0).generateTexture(part as unknown as string, part.width, H);
    for (let x = 0; x < part.width; x += CHUNK) {
      const key = `baked${depth}-${from + x}`;
      const tex = scene.textures.createCanvas(key, Math.min(CHUNK, part.width - x), H)!;
      tex.context.drawImage(part, -x, 0);
      tex.context.save();
      tex.context.setTransform(scale, 0, 0, scale, -(from + x), 0);
      tone?.(tex.context, (from + x) / scale, CHUNK / scale);
      tex.context.restore();
      tex.refresh();
      images.push(scene.add.image((from + x) / scale, offsetY, key).setOrigin(0).setScale(1 / scale)
        .setDepth(depth).setScrollFactor(scrollFactorX, scrollFactorY));
    }
    part.width = part.height = 0;
  }
  g.destroy();
  return images;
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

  const layers = [
    { f: 0.25, color: theme.mid, step: 86, seed: 11 },
    { f: 0.5, color: theme.near, step: 118, seed: 47 },
  ];
  if (theme.tower) {
    // 塔の中。大きな歯車と、柱のあいだの高い窓
    layers.forEach(({ f, color, seed }, n) => {
      const g = scene.add.graphics().setScrollFactor(f, f).setDepth(-30 + n * 10);
      const width = worldW * f + VIEW_W, height = Math.max(0, grid.rows * TILE - VIEW_H) * f + VIEW_H;
      const tint = Phaser.Display.Color.IntegerToColor(color), pale = tint.clone().lighten(6).color, dim = tint.clone().darken(7).color;
      if (n === 0) {
        for (let i = 0; i * 190 < height + 150; i++) {
          const x = 90 + rand(i + seed) * (width - 180), y = i * 190 + rand(i * 3) * 60, r = 70 + rand(i * 5 + seed) * 80, teeth = Math.round(r / 7);
          g.fillStyle(color).fillCircle(x, y, r);
          for (let k = 0; k < teeth; k++) { const a = (k / teeth) * Math.PI * 2; g.fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r, 11); }
          g.fillStyle(dim).fillCircle(x, y, r * 0.72).fillStyle(color).fillCircle(x, y, r * 0.25);
          for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI + i, c = Math.cos(a) * r * 0.75, s = Math.sin(a) * r * 0.75; g.lineStyle(13, color).lineBetween(x - c, y - s, x + c, y + s); }
        }
      } else {
        for (let i = 0; i * 230 < width + 100; i++) {
          const x = i * 230 + 30;
          g.fillStyle(color).fillRect(x - 24, 0, 48, height).fillStyle(pale).fillRect(x - 17, 0, 7, height);
          for (let k = 0; k * 330 < height; k++) {
            const y = k * 330 + 40;
            g.fillStyle(color).fillRect(x, y - 34, 230, 30).fillRect(x, y + 205, 230, 24).fillStyle(pale).fillRect(x, y - 34, 230, 6);
            g.fillStyle(color).fillRect(x + 24, y - 4, 38, 210).fillRect(x + 168, y - 4, 40, 210).fillTriangle(x + 60, y - 6, x + 118, y - 6, x + 60, y + 50).fillTriangle(x + 170, y - 6, x + 112, y - 6, x + 170, y + 50);
            g.fillStyle(dim).fillRect(x + 112, y, 6, 206).fillRect(x + 60, y + 96, 110, 5);
          }
        }
      }
      bake(g, width, height, 1, 0, (c, x0, w) => air(c, theme, n, x0, w, 0, height));
    });
    return;
  }
  if (theme.ruins) {
    layers.forEach(({ f, color, step, seed }, n) => {
      const g = scene.add.graphics().setScrollFactor(f, f * 0.6).setDepth(-30 + n * 10);
      const width = worldW * f + VIEW_W, offset = tall * f * 0.6;
      const tint = Phaser.Display.Color.IntegerToColor(color), pale = tint.clone().lighten(7).color, dim = tint.clone().darken(9).color;
      g.fillStyle(color).fillRect(0, 610, width, 110);
      for (let i = 0; i * step * 1.5 < width + 100; i++) {
        // 傾いた塔、丸屋根、連なる窓。沈んだ都の家並み
        const x = i * step * 1.5 + rand(i + seed) * 60, w = 62 + rand(i * 3 + seed) * 50, h = 150 + rand(i * 2 + seed) * 230, top = 640 - h;
        const kind = Math.floor(rand(i * 7 + seed) * 3), lean = (rand(i * 5 + seed) - 0.5) * 26;
        g.fillStyle(color).fillPoints([{ x: x - w / 2, y: 720 }, { x: x - w / 2 + lean, y: top }, { x: x + w / 2 + lean, y: top }, { x: x + w / 2, y: 720 }], true);
        if (kind === 0) g.fillTriangle(x - w * 0.62 + lean, top + 2, x + w * 0.62 + lean, top + 2, x + lean, top - 74);
        else if (kind === 1) g.fillEllipse(x + lean, top, w * 1.05, 78).fillRect(x + lean - 2, top - 62, 4, 30);
        else g.fillRect(x - w / 2 + lean, top - 22, w * 0.24, 24).fillRect(x + lean + w * 0.12, top - 12, w * 0.3, 14);
        g.fillStyle(pale).fillRect(x - w / 2 + lean * 0.7, top + 16, w, 5);
        for (let k = 0; k * 46 < h - 60; k++) for (const side of [-1, 1]) {
          const wx = x + side * w * 0.2 + lean * (1 - (k * 46 + 40) / h), wy = top + 40 + k * 46;
          g.fillStyle(dim).fillRect(wx - 6, wy, 12, 18).fillCircle(wx, wy, 6);
        }
      }
      bake(g, width, 720, 1.5, offset, (c, x0, w) => air(c, theme, n, x0, w, 200, 660));
      const haze = scene.add.graphics().setScrollFactor(f, f * 0.6).setDepth(-29 + n * 10);
      haze.fillStyle(0xbfe0e2, theme.fog);
      for (let i = 0; i * 140 < width; i++) haze.fillEllipse(i * 140, 620 - n * 20 + rand(i + seed) * 60, 320, 90 + rand(i) * 50);
      scene.tweens.add({ targets: bake(haze, width, 720, 0.5, offset), x: '-=70', duration: 8000 + n * 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    });
    return;
  }
  if (theme.peaks) {
    layers.forEach(({ f, color, step, seed }, n) => {
      const g = scene.add.graphics().setScrollFactor(f, f * 0.6).setDepth(-30 + n * 10);
      const width = worldW * f + VIEW_W, offset = tall * f * 0.6;
      const pale = Phaser.Display.Color.IntegerToColor(color).lighten(9).color;
      for (let i = 0; i * step * 1.9 < width + 100; i++) {
        const x = i * step * 1.9 + rand(i + seed) * 70, h = 190 + rand(i * 2 + seed) * 210, w = 58 + rand(i * 3 + seed) * 46;
        const top = 660 - h;
        g.fillStyle(color).fillPoints([{ x: x - w, y: 720 }, { x: x - w * 0.8, y: top + 44 }, { x: x - w * 0.35, y: top }, { x: x + w * 0.4, y: top + 9 }, { x: x + w * 0.75, y: top + 70 }, { x: x + w, y: 720 }], true);
        g.fillStyle(pale).fillPoints([{ x: x - w * 0.35, y: top }, { x: x + w * 0.4, y: top + 9 }, { x: x + w * 0.1, y: top + 26 }, { x: x - w * 0.1, y: 720 }, { x: x - w * 0.45, y: 720 }], true);
      }
      bake(g, width, 720, 1.5, offset, (c, x0, w) => air(c, theme, n, x0, w, 200, 660));
      const cloud = scene.add.graphics().setScrollFactor(f, f * 0.6).setDepth(-29 + n * 10);
      cloud.fillStyle(0xf2f7f5, theme.fog * 2.4);
      for (let i = 0; i * 130 < width; i++) cloud.fillEllipse(i * 130, 640 - n * 26 + rand(i + seed) * 60, 300, 90 + rand(i) * 60);
      for (let i = 0; i * 420 < width; i++) cloud.fillEllipse(i * 420 + rand(i + seed) * 200, 90 + rand(i * 5 + seed) * 230, 170, 26).fillEllipse(i * 420 + 50 + rand(i + seed) * 200, 78 + rand(i * 5 + seed) * 230, 90, 30);
      scene.tweens.add({ targets: bake(cloud, width, 720, 0.5, offset), x: '-=90', duration: 7000 + n * 2500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    });
    return;
  }
  layers.forEach(({ f }, n) => {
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
