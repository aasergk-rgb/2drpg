import Phaser from 'phaser';
import { CRACKED, EMPTY, type AreaDef, type Grid, LEDGE, SOLID, type Theme, THORN } from './areas';
import { RENDER_SCALE, TILE, VIEW_H, VIEW_W } from './config';

const INK = 0x16242c;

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

/** 位置から決まる疑似乱数。見た目が毎回同じになる */
const rand = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** 前のエリアで焼き付けた画像を捨てる */
export function clearBaked(scene: Phaser.Scene) {
  scene.textures.getTextureKeys().filter((k) => k.startsWith('baked')).forEach((k) => scene.textures.remove(k));
}

/**
 * 動かない絵を画像に焼き付けて、毎フレームの描き直しをなくす。
 * 横に長い絵は、端末の画像サイズ上限を超えないように分割する。
 */
function bake(g: Phaser.GameObjects.Graphics, width: number, height: number, scale: number, offsetY = 0) {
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
    const w = Math.min(CHUNK, full.width - x);
    const tex = scene.textures.createCanvas(key, w, full.height)!;
    tex.context.drawImage(full, -x, 0);
    tex.refresh();
    images.push(scene.add.image(x / scale, offsetY, key).setOrigin(0).setScale(1 / scale)
      .setDepth(depth).setScrollFactor(scrollFactorX, scrollFactorY));
  }
  return images;
}

function drawDecor(g: Phaser.GameObjects.Graphics, area: AreaDef, grid: Grid, theme: Theme) {
  // 線路は床の上を這うので、段差に合わせて描く
  for (const r of area.rails) {
    for (let x = r.from; x <= r.to; x++) {
      const row = grid.cells.findIndex((_, y) => y > 9 && grid.cells[y][x] === SOLID && grid.cells[y - 1][x] !== SOLID);
      if (row < 0) continue;
      const px = x * TILE, py = row * TILE;
      g.fillStyle(INK).fillRect(px + 3, py - 6, 9, 6).fillRect(px + 19, py - 6, 9, 6);
      g.fillStyle(0x7d5b41).fillRect(px + 4, py - 5, 7, 5).fillRect(px + 20, py - 5, 7, 5);
      g.fillStyle(INK).fillRect(px, py - 10, TILE, 5).fillStyle(0xaab4b8).fillRect(px, py - 9, TILE, 2.5);
    }
  }
  for (const d of area.decor) {
    const x = (d.x + 0.5) * TILE, y = d.row * TILE;
    const box = (dx: number, dy: number, w: number, h: number, color: number) => {
      g.fillStyle(INK).fillRect(x + dx - 2, y + dy - 2, w + 4, h + 4);
      g.fillStyle(color).fillRect(x + dx, y + dy, w, h);
    };
    const roof = (w: number, top: number, h: number, color: number) => {
      g.fillStyle(INK).fillTriangle(x - w - 5, y - top + 3, x, y - top - h - 4, x + w + 5, y - top + 3);
      g.fillStyle(color).fillTriangle(x - w, y - top, x, y - top - h, x + w, y - top);
    };
    const pane = (dx: number, dy: number) => {
      box(dx, dy, 24, 26, 0xffd98a);
      g.fillStyle(0x6b4a35).fillRect(x + dx + 11, y + dy, 2, 26).fillRect(x + dx, y + dy + 12, 24, 2);
    };
    if (d.kind === 'house') {
      box(38, -190, 18, 60, 0x7a6a60);
      box(-74, -96, 148, 96, 0xd6c3a0);
      g.fillStyle(0x8a6645).fillRect(x - 74, y - 96, 8, 96).fillRect(x + 66, y - 96, 8, 96).fillRect(x - 74, y - 52, 148, 6);
      roof(92, 94, 74, d.tint ?? 0xb5614c);
      box(-16, -44, 32, 44, 0x7a4f34);
      pane(-54, -86);
      pane(30, -86);
    } else if (d.kind === 'workshop') {
      box(-120, -210, 30, 90, 0x6d6460);
      box(-140, -124, 280, 124, 0xb9a88c);
      g.fillStyle(0x7d5b41).fillRect(x - 140, y - 124, 10, 124).fillRect(x + 130, y - 124, 10, 124).fillRect(x - 140, y - 124, 280, 8);
      roof(164, 120, 78, 0x4f6672);
      // 開け放した作業場と炉
      box(-88, -92, 200, 92, 0x4a3a34);
      box(-78, -54, 52, 54, 0x77706c);
      g.fillStyle(0xff9a3c).fillEllipse(x - 52, y - 20, 30, 26).fillStyle(0xffe08a).fillEllipse(x - 52, y - 16, 16, 16);
      g.fillStyle(0xc99746).fillEllipse(x + 78, y - 62, 26, 30).fillRect(x + 62, y - 54, 32, 6);
      g.fillStyle(0x7d5b41).fillRect(x + 76, y - 92, 3, 18);
    } else if (d.kind === 'lamp') {
      box(-3, -84, 6, 84, 0x5a4638);
      box(-10, -106, 20, 22, 0xffd98a);
      g.fillStyle(0xffd98a, 0.16).fillCircle(x, y - 95, 42);
    } else if (d.kind === 'fence') {
      for (let i = -2; i <= 2; i++) box(i * 22 - 4, -32, 8, 32, 0x8a6645);
      box(-52, -24, 104, 6, 0x8a6645);
    } else if (d.kind === 'shrine') {
      box(-46, -12, 92, 12, 0x6f7d78);
      box(-40, -104, 12, 92, 0x7f8f88);
      box(28, -104, 12, 92, 0x7f8f88);
      box(-54, -120, 108, 16, 0x8fa098);
      g.fillStyle(0xffd872, 0.14).fillCircle(x, y - 56, 60);
    } else if (d.kind === 'minedoor') {
      g.fillStyle(INK).fillRoundedRect(x - 50, y - 104, 100, 104, 26).fillStyle(0x14181f).fillRect(x - 36, y - 84, 72, 84);
      box(-46, -94, 13, 94, 0x8a6645);
      box(33, -94, 13, 94, 0x8a6645);
      box(-54, -106, 108, 15, 0xa87e55);
      g.fillStyle(0xffd98a, 0.16).fillCircle(x, y - 62, 30).fillStyle(0xffd98a).fillCircle(x, y - 80, 6);
    } else if (d.kind === 'beam') {
      let top = d.row - 1;
      while (top > 0 && grid.cells[top - 1][d.x] !== SOLID) top--;
      const h = (d.row - top) * TILE;
      g.fillStyle(INK).fillRect(x - 60, y - h, 12, h).fillRect(x + 48, y - h, 12, h).fillRect(x - 70, y - h, 140, 15);
      g.fillStyle(0x6b5140).fillRect(x - 58, y - h, 8, h).fillRect(x + 50, y - h, 8, h).fillRect(x - 68, y - h, 136, 12);
    } else if (d.kind === 'lantern') {
      box(-2.5, -70, 5, 70, 0x5a4638);
      box(-2.5, -72, 20, 5, 0x5a4638);
      box(8, -64, 13, 17, 0xffd98a);
    } else if (d.kind === 'crystal') {
      for (const [dx, h, w, c] of [[-13, 26, 8, 0x5fb3c9], [0, 44, 11, 0x8fdcea], [14, 31, 9, 0x6cc4d8]]) {
        g.fillStyle(INK).fillTriangle(x + dx - w - 3, y, x + dx + w + 3, y, x + dx + 2, y - h - 6);
        g.fillStyle(c).fillTriangle(x + dx - w, y, x + dx + w, y, x + dx + 2, y - h);
      }
    } else if (d.kind === 'furnace') {
      box(-70, -190, 140, 190, 0x4b3c3a);
      box(-80, -200, 160, 16, 0x5d4a46);
      g.fillStyle(INK).fillEllipse(x, y - 62, 96, 92).fillStyle(0xd9572c).fillEllipse(x, y - 60, 84, 78).fillStyle(0xffb04a).fillEllipse(x, y - 50, 58, 50).fillStyle(0xffe9a8).fillEllipse(x, y - 42, 30, 26);
      for (let i = -3; i <= 3; i++) g.fillStyle(INK).fillRect(x + i * 14 - 2, y - 110, 4, 96);
      box(-22, -300, 44, 100, 0x4b3c3a);
    } else if (d.kind === 'trunk') {
      const w = 330, top = 0;
      const bark = 0x7f7259;
      g.fillStyle(bark).fillRect(x - w, top, w * 2, y);
      for (let i = 0; i < 34; i++) {
        g.fillStyle(0x6d614b).fillRoundedRect(x - w + 14 + rand(i) * (w * 2 - 40), rand(i + 50) * (y - 220), 7, 80 + rand(i + 9) * 150, 3);
      }
      g.fillStyle(bark).fillTriangle(x - w - 130, y, x - w, y - 210, x - w, y).fillTriangle(x + w + 130, y, x + w, y - 210, x + w, y);
      for (let i = 0; i < 7; i++) {
        const lx = x - w + rand(i * 5) * w * 2, ly = 180 + i * 230;
        g.fillStyle(theme.near, 0.7).fillEllipse(lx, ly, 260, 90).fillEllipse(lx + 90, ly + 26, 200, 70);
      }
    }
  }
}

/** ひびの入った岩。壊れるので、地形とは別に描く */
export function drawCrack(g: Phaser.GameObjects.Graphics, c: { x0: number; x1: number; y0: number; y1: number }, theme: Theme) {
  const x = c.x0 * TILE, y = c.y0 * TILE, w = (c.x1 - c.x0 + 1) * TILE, h = (c.y1 - c.y0 + 1) * TILE;
  g.fillStyle(INK).fillRect(x - 1, y - 2, w + 2, h + 4);
  g.fillStyle(theme.stone).fillRect(x + 1, y, w - 2, h);
  for (let cy = c.y0; cy <= c.y1; cy++) {
    for (let cx = c.x0; cx <= c.x1; cx++) {
      const px = cx * TILE, py = cy * TILE;
      g.fillStyle(theme.soil, 0.55).fillRoundedRect(px + 3, py + 3, 13 + rand(cx + cy) * 9, 11, 4);
      g.lineStyle(2.5, INK).lineBetween(px + 3, py + 4, px + 15, py + 14).lineBetween(px + 15, py + 14, px + 10, py + 28).lineBetween(px + 15, py + 14, px + 29, py + 20);
    }
  }
}

export function drawTerrain(scene: Phaser.Scene, area: AreaDef, grid: Grid, theme: Theme) {
  const g = scene.add.graphics().setDepth(10);
  const { cells, cave, rows, cols } = grid;
  const W = cols * TILE, H = rows * TILE;
  // エリアの外は、端と同じ地形が続いているものとして扱う
  const at = (x: number, y: number) => cells[Phaser.Math.Clamp(y, 0, rows - 1)][Phaser.Math.Clamp(x, 0, cols - 1)];
  const solid = (x: number, y: number) => at(x, y) === SOLID || at(x, y) === CRACKED;
  const each = (fn: (x: number, y: number, px: number, py: number) => void) => {
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) fn(x, y, x * TILE, y * TILE);
  };

  each((x, y, px, py) => {
    if (!cave[y][x]) return;
    g.fillStyle(Phaser.Display.Color.IntegerToColor(theme.deep).darken(theme.dark ? 10 : 32).color).fillRect(px, py, TILE, TILE);
    if (rand(x * 7 + y * 31) > 0.72) g.fillStyle(theme.dark ? theme.soil : theme.deep, theme.dark ? 0.45 : 0.8).fillRoundedRect(px + 4, py + 9, 20, 11, 4);
  });
  drawDecor(g, area, grid, theme);

  each((x, y, px, py) => {
    if (!solid(x, y)) return;
    g.fillStyle(INK);
    if (!solid(x, y - 1)) g.fillRect(px - 2, py - 3, TILE + 4, 6);
    if (!solid(x, y + 1)) g.fillRect(px - 2, py + TILE - 3, TILE + 4, 5);
    if (!solid(x - 1, y)) g.fillRect(px - 2, py, 5, TILE);
    if (!solid(x + 1, y)) g.fillRect(px + TILE - 3, py, 5, TILE);
  });
  each((x, y, px, py) => {
    if (!solid(x, y)) return;
    const shallow = !solid(x, y - 1) || !solid(x, y - 2);
    g.fillStyle(shallow ? theme.soil : theme.deep).fillRect(px, py, TILE, TILE);
    if (rand(x * 13 + y * 57) > 0.7) {
      g.fillStyle(theme.stone, 0.7).fillRoundedRect(px + 3 + rand(x + y) * 6, py + 12, 14 + rand(x * 3 + y) * 9, 9 + rand(y) * 6, 4);
    }
  });
  each((x, y, px, py) => {
    const tile = at(x, y);
    if (solid(x, y) && !solid(x, y - 1) && y > 0) {
      g.fillStyle(INK).fillRect(px - (solid(x - 1, y) ? 0 : 2), py - 2, TILE + (solid(x - 1, y) ? 0 : 2) + (solid(x + 1, y) ? 0 : 2), 4);
      g.fillStyle(theme.grass).fillRect(px, py, TILE, 11);
      for (let i = 0; i < 2; i++) {
        const gx = px + i * 16, r = rand(gx + y * 77);
        g.fillTriangle(gx, py + 10, gx + 16, py + 10, gx + 8, py + 15 + r * 9);
      }
      g.fillStyle(theme.tip).fillRect(px, py, TILE, 4);
      const r = rand(px + y * 9);
      if (r > 0.45) {
        const b = 6 + r * 9, gx = px + 6 + r * 14;
        g.fillStyle(theme.tip, 0.9).fillTriangle(gx, py + 1, gx + 5, py + 1, gx - 2, py - b).fillTriangle(gx + 3, py + 1, gx + 8, py + 1, gx + 9, py - b * 0.8);
      }
    }
    if (tile === LEDGE && at(x - 1, y) !== LEDGE) {
      let end = x;
      while (cells[y][end + 1] === LEDGE) end++;
      const w = (end - x + 1) * TILE;
      g.fillStyle(INK).fillRoundedRect(px - 2, py - 2, w + 4, 18, 8);
      g.fillStyle(0x8a6645).fillRoundedRect(px, py, w, 14, 6);
      g.fillStyle(0xb58b5c).fillRoundedRect(px + 3, py, w - 6, 5, 2);
      g.fillStyle(theme.grass).fillEllipse(px + 14, py + 1, 28, 8).fillEllipse(px + w - 12, py + 1, 20, 7);
    }
    if (tile === THORN && theme.lava) {
      const edge = (dx: number) => (at(x + dx, y) === THORN ? 0 : 3);
      g.fillStyle(INK).fillRect(px, py + 8, TILE, TILE - 8);
      g.fillStyle(0xd9572c).fillRect(px + edge(-1), py + 11, TILE - edge(-1) - edge(1), TILE - 11);
      g.fillStyle(0xffb04a).fillRect(px + edge(-1), py + 11, TILE - edge(-1) - edge(1), 7);
      g.fillStyle(0xffe9a8).fillEllipse(px + 8 + rand(px) * 14, py + 14, 11, 4);
    } else if (tile === THORN) {
      for (let i = 0; i < 3; i++) {
        const tx = px + i * 11 - 1, h = 20 + rand(px + i * 5) * 9;
        g.fillStyle(INK).fillTriangle(tx - 2, py + TILE, tx + 14, py + TILE, tx + 6, py + TILE - h - 5);
        g.fillStyle(i % 2 ? 0x9a4a63 : 0x7c3c58).fillTriangle(tx + 1, py + TILE, tx + 11, py + TILE, tx + 6, py + TILE - h);
      }
    }
  });
  bake(g, W, H, RENDER_SCALE);
}

export function drawBackground(scene: Phaser.Scene, grid: Grid, theme: Theme) {
  const worldW = grid.cols * TILE, tall = grid.rows * TILE - 640;
  const sky = scene.add.graphics().setScrollFactor(0).setDepth(-50);
  sky.fillGradientStyle(theme.sky[0], theme.sky[0], theme.sky[1], theme.sky[1]).fillRect(0, 0, VIEW_W, VIEW_H);
  sky.fillStyle(theme.sun, 0.16).fillCircle(690, 185, 105);
  sky.fillStyle(theme.sun, 0.9).fillCircle(690, 185, 48);

  // 遠景:山と、主人公が目指す大鐘楼
  const far = scene.add.graphics().setScrollFactor(0.08, 0.05).setDepth(-40);
  far.fillStyle(theme.far);
  for (let i = 0; i < 9; i++) {
    const x = i * 170 - 40, h = 120 + rand(i + 3) * 110;
    far.fillTriangle(x - 170, 480, x, 480 - h, x + 170, 480);
  }
  far.fillRect(0, 470, 1500, 300);
  const tower = Phaser.Display.Color.IntegerToColor(theme.far).darken(12).color;
  far.fillStyle(tower).fillRect(806, 150, 44, 330).fillTriangle(796, 152, 828, 84, 860, 152);
  far.fillStyle(theme.sky[1]).fillRoundedRect(817, 168, 22, 34, 10);
  far.fillStyle(tower).fillRect(780, 330, 96, 150);
  bake(far, VIEW_W * 1.45, 720, 1.5, tall * 0.05);

  const layers = [
    { f: 0.25, color: theme.mid, base: 400, step: 86, size: 1.15, seed: 11 },
    { f: 0.5, color: theme.near, base: 450, step: 118, size: 1.12, seed: 47 },
  ];
  layers.forEach(({ f, color, base, step, size, seed }, n) => {
    const g = scene.add.graphics().setScrollFactor(f, f * 0.6).setDepth(-30 + n * 10);
    const width = worldW * f + VIEW_W, offset = tall * f * 0.6;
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
    bake(g, width, base + 260, 1.5, offset);
    // 層の間にただよう霧
    const fog = scene.add.graphics().setScrollFactor(f, f * 0.6).setDepth(-29 + n * 10);
    fog.fillStyle(0xb4c8cc, theme.fog);
    for (let i = 0; i * 150 < width; i++) {
      fog.fillEllipse(i * 150, base + 10 + rand(i + seed) * 40, 330, 60 + rand(i) * 40);
    }
    scene.tweens.add({ targets: bake(fog, width, base + 200, 0.5, offset), x: '-=60', duration: 9000 + n * 3000, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  });
}

/** 足元に床があるか。敵が崖から落ちないための判定 */
export const hasFloor = (grid: Grid, x: number, y: number) => {
  const t = grid.at(x, y + 6);
  return t !== EMPTY && t !== THORN;
};
