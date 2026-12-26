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
      tex.refresh();
      images.push(scene.add.image((from + x) / scale, offsetY, key).setOrigin(0).setScale(1 / scale)
        .setDepth(depth).setScrollFactor(scrollFactorX, scrollFactorY));
    }
    part.width = part.height = 0;
  }
  g.destroy();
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
    } else if (d.kind === 'stairs') {
      // 崖へ登る石段と、風よけの門
      for (let i = 0; i < 5; i++) box(-44 + i * 9, -12 * (i + 1), 88 - i * 18, 12, i % 2 ? 0x8b8f94 : 0x9ba0a4);
      box(-50, -128, 13, 128, 0x7f868c);
      box(37, -128, 13, 128, 0x7f868c);
      box(-62, -142, 124, 16, 0x99a1a6);
      g.fillStyle(0x3fa09a).fillTriangle(x - 34, y - 126, x - 6, y - 126, x - 24, y - 88).fillTriangle(x + 2, y - 126, x + 30, y - 126, x + 14, y - 92);
    } else if (d.kind === 'flag') {
      box(-2.5, -104, 5, 104, 0x7d6a56);
      g.fillStyle(INK).fillPoints([{ x: x + 1, y: y - 106 }, { x: x - 58, y: y - 100 }, { x: x - 44, y: y - 90 }, { x: x - 60, y: y - 76 }, { x: x + 1, y: y - 74 }], true);
      g.fillStyle(d.tint ?? 0xd9704a).fillPoints([{ x: x - 1, y: y - 103 }, { x: x - 52, y: y - 97 }, { x: x - 40, y: y - 90 }, { x: x - 53, y: y - 79 }, { x: x - 1, y: y - 77 }], true);
    } else if (d.kind === 'pillar') {
      // 折れた石柱
      const h = 90 + rand(d.x) * 80;
      box(-22, -12, 44, 12, 0x8494a0);
      box(-15, -h, 30, h - 12, 0x71818f);
      g.fillStyle(0x91a2ae).fillRect(x - 10, y - h + 4, 5, h - 18).fillRect(x + 3, y - h + 4, 4, h - 18);
      g.fillStyle(INK).fillTriangle(x - 17, y - h + 3, x + 17, y - h + 3, x - 5, y - h - 17).fillStyle(0x71818f).fillTriangle(x - 12, y - h + 3, x + 11, y - h + 3, x - 5, y - h - 12);
    } else if (d.kind === 'arch') {
      box(-66, -150, 24, 150, 0x71818f);
      box(42, -150, 24, 150, 0x71818f);
      box(-78, -174, 156, 26, 0x8494a0);
      g.fillStyle(0x9fb0bb).fillRect(x - 70, y - 170, 140, 5);
      g.fillStyle(INK).fillCircle(x, y - 160, 17).fillStyle(0x5f9a9a).fillCircle(x, y - 160, 13).fillStyle(0x71818f).fillTriangle(x - 6, y - 154, x + 6, y - 154, x, y - 169);
    } else if (d.kind === 'boat') {
      // 岸につけた小舟と、灯り
      box(-52, -120, 7, 120, 0x7d6a56);
      g.fillStyle(0xffd872, 0.2).fillCircle(x - 32, y - 104, 34);
      g.lineStyle(4, INK).lineBetween(x - 48, y - 118, x - 32, y - 118);
      box(-40, -116, 16, 22, 0xffd872);
      g.fillStyle(INK).fillPoints([{ x: x - 46, y: y - 30 }, { x: x + 62, y: y - 30 }, { x: x + 44, y: y + 1 }, { x: x - 30, y: y + 1 }], true);
      g.fillStyle(0x9a6a44).fillPoints([{ x: x - 40, y: y - 26 }, { x: x + 56, y: y - 26 }, { x: x + 42, y: y - 3 }, { x: x - 28, y: y - 3 }], true);
      g.fillStyle(0xc08a5a).fillRect(x - 39, y - 25, 94, 5);
      g.lineStyle(7, INK).lineBetween(x + 6, y - 34, x + 40, y - 78).lineStyle(3.5, 0xc99746).lineBetween(x + 6, y - 34, x + 40, y - 78);
    } else if (d.kind === 'wagon') {
      // 幌馬車
      box(-52, -34, 100, 18, 0x9a6a44);
      g.fillStyle(INK).fillPoints([{ x: x - 52, y: y - 33 }, { x: x - 46, y: y - 82 }, { x: x - 22, y: y - 98 }, { x: x + 20, y: y - 98 }, { x: x + 42, y: y - 82 }, { x: x + 48, y: y - 33 }], true);
      g.fillStyle(0xe6d8bc).fillPoints([{ x: x - 47, y: y - 37 }, { x: x - 42, y: y - 79 }, { x: x - 20, y: y - 93 }, { x: x + 18, y: y - 93 }, { x: x + 38, y: y - 79 }, { x: x + 43, y: y - 37 }], true);
      for (const rx of [-22, 18]) g.fillStyle(0xc9b48e).fillRect(x + rx, y - 92, 4, 55);
      for (const wx of [-32, 30]) {
        g.fillStyle(INK).fillCircle(x + wx, y - 17, 18).fillStyle(0xc08a5a).fillCircle(x + wx, y - 17, 14).fillStyle(INK).fillCircle(x + wx, y - 17, 10).lineStyle(4, 0xc08a5a).lineBetween(x + wx - 11, y - 17, x + wx + 11, y - 17).lineBetween(x + wx, y - 28, x + wx, y - 6);
      }
    } else if (d.kind === 'nest') {
      for (let i = 0; i < 26; i++) {
        const dx = -130 + rand(i) * 260, w = 70 + rand(i + 7) * 60, up = 6 + rand(i + 3) * 34, tilt = (rand(i + 11) - 0.5) * 26;
        g.lineStyle(9, INK).lineBetween(x + dx - w / 2, y - up, x + dx + w / 2, y - up + tilt);
        g.lineStyle(5, i % 2 ? 0x8a6a4c : 0xa9845c).lineBetween(x + dx - w / 2, y - up, x + dx + w / 2, y - up + tilt);
      }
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
    g.fillStyle(Phaser.Display.Color.IntegerToColor(theme.deep).darken(theme.dark ? 10 : theme.peaks || theme.ruins || theme.tower ? 16 : 32).color).fillRect(px, py, TILE, TILE);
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
  sky.fillGradientStyle(theme.sky[0], theme.sky[0], theme.sky[1], theme.sky[1]).fillRect(-60, -60, VIEW_W + 120, VIEW_H + 120);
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
      bake(g, width, height, 1);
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
      bake(g, width, 720, 1.5, offset);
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
      bake(g, width, 720, 1.5, offset);
      const cloud = scene.add.graphics().setScrollFactor(f, f * 0.6).setDepth(-29 + n * 10);
      cloud.fillStyle(0xf2f7f5, theme.fog * 2.4);
      for (let i = 0; i * 130 < width; i++) cloud.fillEllipse(i * 130, 640 - n * 26 + rand(i + seed) * 60, 300, 90 + rand(i) * 60);
      for (let i = 0; i * 420 < width; i++) cloud.fillEllipse(i * 420 + rand(i + seed) * 200, 90 + rand(i * 5 + seed) * 230, 170, 26).fillEllipse(i * 420 + 50 + rand(i + seed) * 200, 78 + rand(i * 5 + seed) * 230, 90, 30);
      scene.tweens.add({ targets: bake(cloud, width, 720, 0.5, offset), x: '-=90', duration: 7000 + n * 2500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    });
    return;
  }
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
