import type { AreaDef, Grid, Theme } from './areas';
import { CRACKED, LEDGE, SOLID, THORN } from './areas';
import { TILE } from './config';
import { type Ctx,  css, dim, glow, line, lit, mix, outline, oval, poly, rand, rrect, shape, vertical } from './paint';

const PAT = 256;
type Kind = 'earth' | 'rock' | 'brick';
export const kindOf = (t: Theme): Kind => (t.ruins || t.tower ? 'brick' : t.peaks || t.dark || t.lava ? 'rock' : 'earth');

/** 角のとれた、いびつな石 */
function stone(c: Ctx, x: number, y: number, w: number, h: number, color: number, seed: number) {
  const p = new Path2D(), n = 7;
  const at = (i: number) => {
    const a = ((i % n) / n) * Math.PI * 2, r = 0.82 + rand(seed + (i % n) * 3.1) * 0.3;
    return [x + Math.cos(a) * w * 0.5 * r, y + Math.sin(a) * h * 0.5 * r] as const;
  };
  for (let i = 0; i <= n; i++) {
    const [ax, ay] = at(i), [bx, by] = at(i + 1), mx = (ax + bx) / 2, my = (ay + by) / 2;
    if (i === 0) p.moveTo(mx, my); else p.quadraticCurveTo(ax, ay, mx, my);
  }
  shape(c, p, color, { rim: Math.min(2.2, h * 0.13), ink: 0.7, light: 0.32, dark: 0.45, grad: [y - h / 2, y + h / 2] });
}

/** 地面の中身。つなぎ目なく並べられる一枚の模様 */
function soilTile(theme: Theme) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = PAT * 2;
  const c = cv.getContext('2d')!;
  c.scale(2, 2);
  const kind = kindOf(theme), base = mix(theme.soil, theme.deep, 0.35);
  c.fillStyle = css(base);
  c.fillRect(0, 0, PAT, PAT);
  // 端をまたぐ絵は、反対側にも描く
  const tile = (x: number, y: number, r: number, f: (x: number, y: number) => void) => {
    for (const dx of [-PAT, 0, PAT]) for (const dy of [-PAT, 0, PAT]) if (x + dx > -r && x + dx < PAT + r && y + dy > -r && y + dy < PAT + r) f(x + dx, y + dy);
  };
  for (let i = 0; i < 46; i++) {
    const r = 22 + rand(i + 5) * 46;
    tile(rand(i * 3) * PAT, rand(i * 7 + 1) * PAT, r, (x, y) => glow(c, x, y, r, i % 2 ? lit(theme.stone, 0.05) : dim(theme.deep, 0.4), 0.34, r * 0.55));
  }
  if (kind === 'brick') {
    for (let row = 0; row < 8; row++) {
      let x = row % 2 ? -30 : 0;
      for (let k = 0; x < PAT + 30; k++) {
        const w = k > 5 ? PAT : 38 + Math.floor(rand(row * 11 + k) * 3) * 11, end = Math.min(x + w, PAT + (row % 2 ? -30 : 0));
        if (end - x > 6) {
          const tone = rand(row * 5 + k * 3 + 2);
          for (const dx of [0, PAT, -PAT]) {
            if (x + dx > PAT || end + dx < 0) continue;
            const col = mix(mix(base, theme.stone, tone * 0.7), theme.deep, 0.2);
            shape(c, rrect(x + dx + 1, row * 32 + 1, end - x - 2, 30, 3.5), col, { rim: 1.5, ink: 1, light: 0.26, dark: 0.4, grad: [row * 32, row * 32 + 34] });
            if (tone > 0.72) line(c, `M${x + dx + 9},${row * 32 + 2} l4,8 l-3,6 l6,9`, dim(col, 0.6), 0.9, 0.8);
          }
        }
        if (end >= PAT + (row % 2 ? -30 : 0)) break;
        x = end;
      }
    }
  } else {
    if (kind === 'rock') {
      // 岩の層と割れ目
      for (let i = 0; i < 9; i++) {
        const y = i * 29 + rand(i) * 12, col = i % 2 ? lit(theme.stone, 0.1) : dim(theme.deep, 0.5);
        for (const dy of [-PAT, 0, PAT]) {
          c.beginPath();
          for (let x = 0; x <= PAT; x += 8) c.lineTo(x, y + dy + Math.sin((x / PAT) * Math.PI * 2 + i) * 6 + Math.sin((x / PAT) * Math.PI * 6 + i * 2) * 2.4);
          c.strokeStyle = css(col, 0.3);
          c.lineWidth = 1.5 + rand(i + 8) * 5;
          c.stroke();
        }
      }
    }
    const n = kind === 'rock' ? 26 : 24;
    for (let i = 0; i < n; i++) {
      const big = i < 8, w = (big ? 28 : 10) + rand(i + 60) * (big ? 24 : 11), h = w * (0.5 + rand(i + 90) * 0.26);
      tile(((i * 0.618) % 1) * PAT, rand(i * 13 + 4) * PAT, w, (x, y) => stone(c, x, y, w, h, mix(theme.stone, theme.soil, 0.25 + rand(i) * 0.45), i));
    }
    for (let i = 0; i < 90; i++) {
      tile(rand(i + 200) * PAT, rand(i + 300) * PAT, 3, (x, y) => { c.fillStyle = css(i % 3 ? dim(theme.deep, 0.45) : lit(theme.stone, 0.2), 0.45); c.fill(oval(x, y, 0.8 + rand(i) * 1.1, 0.7 + rand(i) * 0.6)); });
    }
    if (kind === 'earth') for (let i = 0; i < 7; i++) {
      const s = i * 37 % PAT;
      tile(s, rand(i + 40) * PAT, 40, (x, y) => line(c, `M${x},${y} q8,${6 + i} 4,18 t6,20`, mix(theme.stone, theme.soil, 0.2), 1.5 - i * 0.1, 0.55));
    }
  }
  return cv;
}

export class Ground {
  private soil: HTMLCanvasElement;
  private shade: HTMLCanvasElement;
  private cave: HTMLCanvasElement;
  private mask: HTMLCanvasElement;
  private kind: Kind;

  constructor(private area: AreaDef, private grid: Grid, private theme: Theme) {
    this.kind = kindOf(theme);
    this.soil = soilTile(theme);
    const { rows, cols } = grid;
    // 地表からの深さを、マス1つを1画素とした小さな画像にして、なめらかに引き伸ばす
    const small = (f: (x: number, y: number) => number, color: number) => {
      const cv = document.createElement('canvas');
      cv.width = cols + 2; cv.height = rows + 2;
      const c = cv.getContext('2d')!, img = c.createImageData(cols + 2, rows + 2);
      for (let y = 0; y < rows + 2; y++) for (let x = 0; x < cols + 2; x++) {
        const i = (y * (cols + 2) + x) * 4;
        img.data[i] = color >> 16; img.data[i + 1] = (color >> 8) & 255; img.data[i + 2] = color & 255;
        img.data[i + 3] = Math.round(255 * f(x - 1, y - 1));
      }
      c.putImageData(img, 0, 0);
      return cv;
    };
    const depth = (x: number, y: number) => {
      for (let r = 0; r < 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (!this.solid(x + dx, y + dy)) return r;
      return 6;
    };
    const night = dim(theme.deep, 0.75);
    this.shade = small((x, y) => Math.max(0, Math.min(0.6, (depth(x, y) - 1) * 0.14)), night);
    this.mask = small((x, y) => (this.solid(x, y) ? 0.62 : 0), 0x0b1020);
    this.cave = small((x, y) => {
      const c = grid.cave[y]?.[x];
      if (!c) return 0;
      let n = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (this.solid(x + dx, y + dy)) n++;
      return 0.36 + Math.min(0.3, n * 0.02);
    }, night);
  }

  // エリアの外は、端と同じ地形が続いているものとして扱う
  private at(x: number, y: number) {
    const { cells, rows, cols } = this.grid;
    return cells[Math.max(0, Math.min(rows - 1, y))][Math.max(0, Math.min(cols - 1, x))];
  }
  private solid(x: number, y: number) { const t = this.at(x, y); return t === SOLID || t === CRACKED; }
  private stretch(c: Ctx, img: HTMLCanvasElement, dx = 0, dy = 0) {
    c.imageSmoothingEnabled = true;
    c.drawImage(img, -TILE + dx, -TILE + dy, img.width * TILE, img.height * TILE);
  }
  private pattern(c: Ctx) {
    const p = c.createPattern(this.soil, 'repeat')!;
    p.setTransform(new DOMMatrix().scale(0.5));
    return p;
  }

  /** x0 から x1 まで(画面の単位)の地形を描く */
  paint(c: Ctx, x0: number, x1: number) {
    const { grid, theme } = this, { rows, cols, cave, cells } = grid;
    const from = Math.max(0, Math.floor(x0 / TILE) - 3), to = Math.min(cols - 1, Math.ceil(x1 / TILE) + 3);
    const each = (f: (x: number, y: number, px: number, py: number) => void) => { for (let y = 0; y < rows; y++) for (let x = from; x <= to; x++) f(x, y, x * TILE, y * TILE); };

    // 洞窟の奥の壁
    const back = new Path2D();
    let any = false;
    each((x, y, px, py) => { if (cave[y][x]) { back.rect(px - 0.5, py - 0.5, TILE + 1, TILE + 1); any = true; } });
    if (any) {
      c.save();
      c.clip(back);
      c.fillStyle = this.pattern(c);
      c.fillRect(from * TILE - 1, 0, (to - from + 1) * TILE + 2, rows * TILE);
      c.fillStyle = css(dim(theme.deep, theme.dark ? 0.5 : 0.62), theme.dark ? 0.5 : 0.5);
      c.fillRect(from * TILE - 1, 0, (to - from + 1) * TILE + 2, rows * TILE);
      this.stretch(c, this.cave);
      c.restore();
    }
    decorate(c, this.area, grid, theme, x0, x1);

    // 地面が背景に落とす影
    c.save();
    c.globalAlpha = 0.5;
    this.stretch(c, this.mask, 3, 5);
    c.restore();

    // 本体。むき出しの側面はでこぼこにする
    const body = new Path2D();
    const lump = (x: number, y: number, r: number) => { body.moveTo(x + r, y); body.arc(x, y, r, 0, Math.PI * 2); };
    const brick = this.kind === 'brick';
    each((x, y, px, py) => {
      if (!this.solid(x, y)) return;
      body.rect(px - 0.4, py, TILE + 0.8, TILE + 0.8);
      if (brick) return;
      for (let i = 0; i < 2; i++) {
        const r = 6 + rand(x * 3 + y * 17 + i) * 4, k = r - 2.6 * rand(x + y * 5 + i * 7) - 0.6;
        if (!this.solid(x - 1, y) && x > 0) lump(px + k, py + 9 + i * 15, r);
        if (!this.solid(x + 1, y) && x < cols - 1) lump(px + TILE - k, py + 9 + i * 15, r);
        if (!this.solid(x, y + 1) && y < rows - 1) lump(px + 8 + i * 16, py + TILE - k, r);
      }
    });
    c.save();
    c.lineJoin = 'round';
    c.strokeStyle = css(dim(theme.deep, 0.8));
    c.lineWidth = 3;
    c.stroke(body);
    c.fillStyle = this.pattern(c);
    c.fill(body);
    c.clip(body);
    each((x, y, px, py) => {
      if (!this.solid(x, y)) return;
      // 側面の光と影、天井の影
      const side = (sx: number, w: number, col: string, clear: string) => { const g = c.createLinearGradient(sx, 0, sx + w, 0); g.addColorStop(0, col); g.addColorStop(1, clear); c.fillStyle = g; c.fillRect(Math.min(sx, sx + w), py, Math.abs(w), TILE + 0.5); };
      if (!this.solid(x - 1, y)) { side(px - 3, 13, css(lit(theme.stone, 0.4), 0.42), css(theme.stone, 0)); }
      if (!this.solid(x + 1, y)) { side(px + TILE + 3, -17, css(dim(theme.deep, 0.7), 0.75), css(theme.deep, 0)); }
      if (!this.solid(x, y + 1)) { c.fillStyle = vertical(c, py + 12, py + TILE, [0, css(theme.deep, 0)], [1, css(dim(theme.deep, 0.8), 0.75)]); c.fillRect(px, py + 12, TILE + 0.5, TILE); }
    });
    this.stretch(c, this.shade);
    c.restore();

    each((x, y, px, py) => {
      if (this.at(x, y) === LEDGE && this.at(x - 1, y) !== LEDGE) {
        let end = x;
        while (cells[y][end + 1] === LEDGE) end++;
        this.plank(c, px, py, (end - x + 1) * TILE);
      }
      if (this.at(x, y) === THORN) (theme.lava ? this.melt : this.bramble).call(this, c, x, y, px, py);
    });
    // 地表。続いた床をひとまとまりで描く
    for (let y = 1; y < rows; y++) for (let x = from; x <= to; x++) {
      const top = (k: number) => this.solid(k, y) && !this.solid(k, y - 1);
      if (!top(x) || (x > from && top(x - 1))) continue;
      let a = x, b = x;
      while (a > 0 && top(a - 1)) a--;
      while (b < cols - 1 && top(b + 1)) b++;
      const right = Math.min(b, to), left = Math.max(a, from);
      (this.kind === 'earth' || (theme.peaks && this.kind === 'rock') ? this.turf : this.slab).call(this, c, left, right, y, a, b);
    }
  }

  /** 草の生えた地表 */
  private turf(c: Ctx, from: number, to: number, y: number, a: number, b: number) {
    const { theme } = this, py = y * TILE, x0 = from * TILE - (from === a && a > 0 ? 3 : 0), x1 = (to + 1) * TILE + (to === b && b < this.grid.cols - 1 ? 3 : 0);
    const wave = (x: number, s: number) => rand(Math.round(x / 7) + y * 31 + s);
    // 丸い房になって垂れる草
    const strip = (drop: number, amp: number, s: number, step: number) => {
      const p = new Path2D(), k1 = Math.floor((x1 - 2) / step), k0 = Math.ceil((x0 + 2) / step);
      p.moveTo(x0, py + 3);
      p.quadraticCurveTo(x0, py - 2, x0 + 5, py - 2);
      p.lineTo(x1 - 5, py - 2);
      p.quadraticCurveTo(x1, py - 2, x1, py + 3);
      p.lineTo(x1, py + drop * 0.5);
      let from = x1;
      for (let k = k1; k >= k0 - 1; k--) {
        const gx = Math.max(x0, k * step), h = drop + wave(k * step, s) * amp;
        if (from - gx < 1) continue;
        p.bezierCurveTo(from + 0.6, py + h * 1.12, gx - 0.6, py + h * 1.12, gx, py + drop * 0.5);
        from = gx;
      }
      p.closePath();
      return p;
    };
    c.fillStyle = css(dim(theme.deep, 0.6), 0.5);
    c.fill(strip(21, 13, 3, 13));
    const back = strip(17, 13, 3, 13), front = strip(11, 8, 9, 10);
    c.lineJoin = 'round';
    c.strokeStyle = css(outline(theme.grass)); c.lineWidth = 2; c.stroke(back);
    c.fillStyle = vertical(c, py, py + 26, [0, css(dim(theme.grass, 0.12))], [1, css(dim(theme.grass, 0.42))]);
    c.fill(back);
    c.fillStyle = css(dim(theme.grass, 0.5), 0.5); c.save(); c.translate(0, 2.4); c.fill(front); c.restore();
    c.fillStyle = vertical(c, py - 2, py + 17, [0, css(lit(theme.tip, 0.2))], [0.4, css(theme.tip)], [1, css(theme.grass)]);
    c.fill(front);
    c.fillStyle = css(lit(theme.tip, 0.6), 0.75);
    c.fill(rrect(x0 + 3, py - 2, x1 - x0 - 6, 2.2, 1.1));
    // 葉。根元が太く、先が細い
    const blade = (x: number, h: number, bend: number, w: number, col: number) => {
      c.fillStyle = vertical(c, py - h, py + 3, [0, css(lit(col, 0.3))], [1, css(col)]);
      c.beginPath();
      c.moveTo(x - w, py + 1.6);
      c.quadraticCurveTo(x - w * 0.2 + bend * 0.2, py - h * 0.55, x + bend, py - h);
      c.quadraticCurveTo(x + w * 0.9 + bend * 0.35, py - h * 0.45, x + w, py + 1.6);
      c.fill();
    };
    const lush = this.kind === 'earth' ? 1 : 0.6;
    for (let k = Math.ceil((x0 + 6) / 15); k * 15 < x1 - 6; k++) {
      const x = k * 15 + rand(k + y) * 8, r = rand(k * 1.7 + y * 13);
      if (r < 0.34) continue;
      for (const [d, q] of [[-1, 0.7], [1, 0.75], [0, 1]]) blade(x + d * 2.4, (5 + r * 7) * q * lush, d * 4 + (r - 0.6) * 4, 1.9, d ? mix(theme.tip, theme.grass, 0.5) : theme.tip);
    }
    if (this.kind !== 'earth') return;
    for (let x = from; x <= to; x++) {
      const r = rand(x * 9.7 + y * 3.3), px = x * TILE + 6 + rand(x) * 18;
      if (this.at(x, y - 1) !== 0) continue;
      if (r > 0.86) {
        // 小さな花
        for (let i = 0; i < 3; i++) {
          const fx = px + i * 5 - 5, h = 8 + rand(x + i) * 7, col = [0xfff0d0, 0xf5c86a, 0xa9c4f0][Math.floor(rand(x * 2) * 3)];
          line(c, `M${fx},${py + 1} q${1 - i},${-h / 2} ${i - 1},${-h}`, dim(theme.grass, 0.1), 0.8);
          for (let k = 0; k < 5; k++) { c.fillStyle = css(col, 0.95); c.fill(oval(fx + i - 1 + Math.cos(k * 1.257) * 2, py - h + Math.sin(k * 1.257) * 2, 1.6)); }
          c.fillStyle = css(0xe8963c); c.fill(oval(fx + i - 1, py - h, 0.8));
        }
      } else if (r > 0.74) {
        // シダ
        for (const d of [-1, -0.45, 0.35, 1]) {
          const L = 15 + rand(x + d) * 7;
          line(c, `M${px},${py + 1} q${d * L * 0.4},${-L * 0.9} ${d * L},${-L * 0.62}`, dim(theme.grass, 0.2), 1);
          for (let t = 0.25; t < 1; t += 0.13) {
            const qx = px + 2 * (1 - t) * t * d * L * 0.4 + t * t * d * L, qy = py + 1 - 2 * (1 - t) * t * L * 0.9 - t * t * L * 0.62, l = 5 * (1 - t) + 1.2;
            c.fillStyle = css(mix(theme.grass, theme.tip, t * 0.8));
            c.fill(oval(qx, qy - l * 0.4, 0.95, l, d * 0.5)); c.fill(oval(qx, qy + l * 0.35, 0.85, l * 0.8, d * 0.9));
          }
        }
      } else if (r < 0.1) stone(c, px, py - 2.5, 15, 9, mix(theme.stone, 0xb0b0a8, 0.22), x);
    }
  }

  /** 敷石の地表 */
  private slab(c: Ctx, from: number, to: number, y: number, a: number, b: number) {
    const { theme } = this, py = y * TILE, col = mix(theme.grass, theme.stone, 0.35);
    c.fillStyle = vertical(c, py + 8, py + 20, [0, css(dim(theme.deep, 0.85), 0.6)], [1, css(theme.deep, 0)]);
    c.fillRect(from * TILE, py + 8, (to - from + 1) * TILE, 12);
    for (let x = from; x <= to; x++) {
      const px = x * TILE, l = x === a && a > 0 ? -3 : 0, r = x === b && b < this.grid.cols - 1 ? 3 : 0, t = rand(x * 3 + y);
      shape(c, rrect(px + l + 0.4, py - 1.4, TILE + r - l - 0.8, 10 + t * 2.4, 2.6), mix(col, t > 0.5 ? theme.tip : theme.stone, 0.22 * t), { rim: 1.5, ink: 0.8, light: 0.6, grad: [py - 4, py + 15] });
      if (t > 0.7) line(c, `M${px + 8 + t * 8},${py - 1} l3,4 l-2,3 l3,4`, dim(col, 0.6), 0.8, 0.8);
      if (t < 0.14) stone(c, px + 16, py - 3, 10, 6, theme.stone, x);
    }
    if (!theme.dark && !theme.tower) for (let k = Math.ceil((from * TILE) / 9); k * 9 < (to + 1) * TILE; k++) {
      // 目地からのぞく苔
      if (rand(k + y) < 0.62) continue;
      c.fillStyle = css(mix(0x5f9a78, theme.tip, 0.35), 0.85);
      c.fill(oval(k * 9, py - 0.6, 4 + rand(k) * 4, 1.8)); c.fill(oval(k * 9 + 2, py + 3, 2, 3 + rand(k + 3) * 4));
    }
  }

  /** 木の足場 */
  private plank(c: Ctx, px: number, py: number, w: number) {
    const { theme } = this, wood = this.kind === 'brick' ? 0x8b7f86 : theme.dark ? 0x7a5a42 : 0x94683f;
    c.fillStyle = vertical(c, py + 8, py + 26, [0, css(0x0b1020, 0.4)], [1, css(0x0b1020, 0)]);
    c.fill(rrect(px + 5, py + 8, w - 10, 18, 8));
    for (const x of [px + 13, px + w - 13]) shape(c, poly([x - 5, py + 10], [x + 5, py + 10], [x + 2.6, py + 20], [x - 2.6, py + 20]), dim(wood, 0.35), { rim: 0.9 });
    shape(c, rrect(px + 1, py - 0.6, w - 2, 13, 4.5), wood, { rim: 2, ink: 1, light: 0.65, grad: [py - 4, py + 15] });
    for (let i = 0; i * 30 < w - 24; i++) {
      const x = px + 8 + i * 30, r = rand(px + i);
      line(c, `M${x},${py + 5 + r * 2} q9,-1.6 ${16 + r * 7},0.4`, dim(wood, 0.5), 0.8, 0.7);
      line(c, `M${x + 6},${py + 8.6} q6,1 ${10 + r * 6},0`, dim(wood, 0.5), 0.7, 0.5);
      if (r > 0.6) { c.fillStyle = css(dim(wood, 0.5), 0.8); c.fill(oval(x + 13, py + 6.5, 2.4, 1.5)); }
    }
    shape(c, oval(px + 3.6, py + 6, 2.6, 5.4), lit(wood, 0.22), { rim: 0.8, ink: 0.7 });
    if (theme.dark || theme.tower) return;
    for (const [x, r] of [[px + 14, 15], [px + w - 13, 11], [px + w * 0.55, 8]] as const) {
      if (r === 8 && w < 100) continue;
      c.fillStyle = vertical(c, py - 4, py + 7, [0, css(lit(theme.tip, 0.1))], [1, css(dim(theme.grass, 0.3))]);
      c.beginPath();
      c.ellipse(x, py, r, 3.4, 0, Math.PI, 0);
      for (let i = 4; i >= -4; i--) c.quadraticCurveTo(x + (i + 0.5) * (r / 4), py + 4 + rand(x + i) * 5, x + (i * r) / 4, py + 1.4);
      c.fill();
    }
    // 垂れ下がるつる
    for (let i = 0; i < Math.floor(w / 70) + 1; i++) {
      const x = px + 20 + rand(px + i * 3) * (w - 40), L = 14 + rand(px + i) * 16;
      line(c, `M${x},${py + 10} q${3 - i * 2},${L * 0.6} 0,${L}`, dim(theme.grass, 0.35), 1);
      for (let k = 1; k <= 3; k++) { c.fillStyle = css(mix(theme.grass, theme.tip, k * 0.25)); c.fill(oval(x + (k % 2 ? 2 : -1), py + 9 + (L * k) / 3, 2.1, 1.3, k % 2 ? 0.6 : -0.6)); }
    }
  }

  /** 触れると傷つく、赤黒いいばら */
  private bramble(c: Ctx, x: number, _y: number, px: number, py: number) {
    const b = py + TILE;
    glow(c, px + 16, b - 6, 26, 0xff5f86, 0.13, 18);
    for (let i = 0; i < 4; i++) {
      const tx = px + i * 9 + rand(px + i) * 4, h = 19 + rand(px + i * 5) * 11, d = (rand(x * 3 + i) - 0.5) * 11, col = i % 2 ? 0xa03f63 : 0x7c2f55;
      shape(c, `M${tx - 3.4},${b + 1} Q${tx - 1.6},${b - h * 0.55} ${tx + d},${b - h} Q${tx + 3 + d * 0.3},${b - h * 0.5} ${tx + 4.4},${b + 1}Z`, col, { rim: 1, ink: 0.8, grad: [b - h * 1.2, b + 2] });
      const s = i % 2 ? 1 : -1;
      shape(c, `M${tx + d * 0.3 + s},${b - h * 0.42} l${s * 6},${-3.4} l${-s * 4.4},${6.4}Z`, col, { rim: 0.5, ink: 0.5 });
      line(c, `M${tx + d},${b - h} L${tx + d * 0.72},${b - h * 0.8}`, 0xffc0cc, 1, 0.9);
    }
  }

  /** 溶けた鉄 */
  private melt(c: Ctx, x: number, y: number, px: number, py: number) {
    if (this.at(x, y - 1) !== THORN) glow(c, px + 16, py + 8, 46, 0xff7a2c, 0.3, 34);
    c.fillStyle = vertical(c, py + 8, py + TILE * 2, [0, css(0xffd070)], [0.14, css(0xff9a34)], [0.5, css(0xd84f22)], [1, css(0x7c2318)]);
    c.fillRect(px - 0.4, py + (this.at(x, y - 1) === THORN ? 0 : 9), TILE + 0.8, TILE);
    if (this.at(x, y - 1) === THORN) return;
    line(c, `M${px},${py + 10} q8,${-3 - rand(px) * 2} 16,0 t16,0`, 0xfff0b4, 2.2);
    for (let i = 0; i < 2; i++) { c.fillStyle = css(0xffe9a8, 0.85); c.fill(oval(px + 6 + i * 15 + rand(px + i) * 5, py + 16 + rand(px + i * 3) * 6, 3.6, 1.2)); c.fillStyle = css(0x6e2016, 0.5); c.fill(oval(px + 12 + i * 12, py + 22 + rand(px + i) * 5, 6, 1.8)); }
  }
}

/** ひびの入った岩。壊れるので、地形とは別の画像にする */
export function paintCrack(c: Ctx, w: number, h: number, theme: Theme, seed: number) {
  c.fillStyle = css(dim(theme.deep, 0.8));
  c.fill(rrect(-1, -1, w + 2, h + 2, 5));
  for (let y = 0; y < h; y += TILE) for (let x = 0; x < w; x += TILE) {
    const col = mix(mix(theme.stone, 0xcbb894, 0.34), theme.soil, rand(seed + x + y * 3) * 0.3);
    shape(c, rrect(x + 0.8, y + 0.8, 30.4, 30.4, 6), col, { rim: 2.2, ink: 0.8, grad: [y - 4, y + 36] });
    line(c, `M${x + 5},${y + 6} l9,8 l-4,12 M${x + 14},${y + 14} l12,5 l2,7`, dim(theme.deep, 0.75), 1.9);
    line(c, `M${x + 6},${y + 7} l9,8`, lit(theme.stone, 0.6), 0.6, 0.7);
  }
}

/** 建物や飾り */
function decorate(c: Ctx, area: AreaDef, grid: Grid, theme: Theme, x0: number, x1: number) {
  for (const r of area.rails) for (let x = Math.max(r.from, Math.floor(x0 / TILE) - 1); x <= Math.min(r.to, x1 / TILE + 1); x++) {
    // 線路は床の上を這うので、段差に合わせて描く
    const row = grid.cells.findIndex((_, y) => y > 9 && grid.cells[y][x] === SOLID && grid.cells[y - 1][x] !== SOLID);
    if (row < 0) continue;
    const px = x * TILE, py = row * TILE;
    for (const dx of [4, 20]) shape(c, rrect(px + dx, py - 5.4, 8, 6, 1), 0x7d5b41, { rim: 0.8, ink: 0.7 });
    c.fillStyle = vertical(c, py - 10, py - 5, [0, css(0xe4ecf0)], [0.4, css(0x9aa6ae)], [1, css(0x3a4450)]);
    c.fillRect(px, py - 9.6, TILE + 0.4, 4.6);
  }
  for (const d of area.decor) {
    const x = (d.x + 0.5) * TILE, y = d.row * TILE;
    if (x < x0 - 520 || x > x1 + 520) continue;
    const paint = NEW[d.kind];
    c.save();
    c.translate(x, y);
    // 天井までの高さ。坑道の支えに使う
    let top = d.row - 1;
    while (d.kind === 'beam' && top > 0 && grid.cells[top - 1][d.x] !== SOLID) top--;
    paint(c, d.tint, theme, d.x, (d.row - top) * TILE);
    c.restore();
  }
}

/** 窓の灯り */
function pane(c: Ctx, x: number, y: number, w = 22, h = 25) {
  glow(c, x + w / 2, y + h / 2, 44, 0xffb858, 0.42);
  shape(c, rrect(x - 3, y - 3, w + 6, h + 6, 2.4), 0x6e4630, { rim: 1 });
  c.fillStyle = vertical(c, y, y + h, [0, '#ffeeb4'], [0.5, '#ffc968'], [1, '#e8923e']);
  c.fill(rrect(x, y, w, h, 1));
  line(c, `M${x + w / 2},${y} v${h} M${x},${y + h * 0.45} h${w}`, 0x6e4630, 2);
  c.fillStyle = 'rgba(255,255,255,.35)';
  c.fill(poly([x + 2, y + 2], [x + 8, y + 2], [x + 3, y + 10], [x + 2, y + 10]));
  shape(c, rrect(x - 5, y + h + 2, w + 10, 4, 1.4), 0x7c5538, { rim: 0.8 });
}
/** 漆喰の壁。むらと、石の土台をつける */
function wall(c: Ctx, x: number, y: number, w: number, h: number, seed: number) {
  shape(c, rrect(x, y, w, h, 1), 0xf2e0bc, { rim: 0, grad: [y - h * 0.2, y + h * 1.25] });
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  for (let i = 0; i < w / 9; i++) glow(c, x + rand(seed + i) * w, y + rand(seed + i * 3) * h, 13 + rand(i) * 15, i % 2 ? 0xfff2d8 : 0x9c7a5c, 0.2);
  c.fillStyle = vertical(c, y, y + 30, [0, css(0x2a1c2c, 0.6)], [1, css(0x2a1c2c, 0)]);
  c.fillRect(x, y, w, 30);
  for (let i = 0; i * 17 < w; i++) stone(c, x + i * 17 + 8, y + h - 5 - (i % 2) * 2, 19, 14, 0x84807c, seed + i);
  c.restore();
}
const beam = (c: Ctx, x: number, y: number, w: number, h: number, col = 0x8f5f38) => {
  shape(c, rrect(x, y, w, h, 1.4), col, { rim: 1.3 });
  if (h > w) line(c, `M${x + w * 0.35},${y + 5} v${h - 12} M${x + w * 0.68},${y + 12} v${h - 22}`, dim(col, 0.4), 0.6, 0.6);
  else line(c, `M${x + 4},${y + h * 0.45} h${w - 10}`, dim(col, 0.4), 0.6, 0.6);
};
/** 瓦を一枚ずつ重ねた屋根。lean は軒に向かう広がり */
function roof(c: Ctx, w: number, top: number, h: number, color: number, ridge = 0.16) {
  const r = w * ridge, out = new Path2D(`M${-r},${-top - h} L${r},${-top - h} Q${w * 0.55},${-top - h * 0.42} ${w},${-top + 5} L${-w},${-top + 5} Q${-w * 0.55},${-top - h * 0.42} ${-r},${-top - h}Z`);
  c.fillStyle = css(0x1a1424, 0.35);
  c.fill(rrect(-w + 14, -top + 4, w * 2 - 28, 9, 4));
  shape(c, out, dim(color, 0.3), { rim: 0, ink: 1.6 });
  c.save();
  c.clip(out);
  const rows = Math.round(h / 9.5);
  for (let i = rows; i >= 0; i--) {
    const y = -top - h + (i / rows) * h;
    for (let k = -Math.ceil(w / 13) - 1; k <= w / 13 + 1; k++) {
      const x = k * 13 + (i % 2) * 6.5, t = rand(i * 17 + k * 3 + color), col = mix(mix(color, dim(color, 0.4), t * 0.55), 0xfff0d0, t > 0.86 ? 0.14 : 0);
      shape(c, `M${x - 6.8},${y - 6} L${x + 6.8},${y - 6} L${x + 6.6},${y + 4} Q${x},${y + 10} ${x - 6.6},${y + 4}Z`, col, { rim: 1.1, ink: 0.5, light: 0.42 });
    }
  }
  c.fillStyle = vertical(c, -top - h, -top + 5, [0, css(0xfff0d0, 0.22)], [0.5, css(0xfff0d0, 0)], [1, css(0x1c1838, 0.42)]);
  c.fillRect(-w, -top - h, w * 2, h + 6);
  c.restore();
  shape(c, rrect(-r - 5, -top - h - 4, r * 2 + 10, 8, 3), dim(color, 0.2), { rim: 1.2 });
  shape(c, rrect(-w - 3, -top + 2, w * 2 + 6, 6, 2.4), 0x60412c, { rim: 1.2 });
}
function chimney(c: Ctx, x: number, y: number, w: number, h: number) {
  shape(c, rrect(x, y, w, h, 1), 0x7b6c66, { rim: 1.6, grad: [y, y + h] });
  for (let i = 0; i * 9 < h; i++) line(c, `M${x + 1},${y + 9 + i * 9} h${w - 2} M${x + (i % 2 ? 6 : 12)},${y + i * 9} v9`, 0x4a4048, 0.8, 0.7);
  shape(c, rrect(x - 3, y - 5, w + 6, 7, 2), 0x8d7d74, { rim: 1.2 });
}
function door(c: Ctx, x: number, w: number, h: number) {
  shape(c, `M${x - 4},0 L${x - 4},${-h + 8} Q${x + w / 2},${-h - 12} ${x + w + 4},${-h + 8} L${x + w + 4},0Z`, 0x86807a, { rim: 1.4 });
  shape(c, `M${x},0 L${x},${-h + 9} Q${x + w / 2},${-h - 5} ${x + w},${-h + 9} L${x + w},0Z`, 0x7a4c2e, { rim: 1.4, grad: [-h, 4] });
  for (let i = 1; i < 4; i++) line(c, `M${x + (w * i) / 4},${-h + 5} V-1`, 0x452818, 0.9, 0.8);
  for (const k of [0.28, 0.74]) line(c, `M${x + 1},${-h * k} h${w * 0.62}`, 0x3c3438, 2.1);
  shape(c, oval(x + w - 6, -h * 0.46, 2), 0xf0bd52, { rim: 0.5, ink: 0.5 });
}
function lampBox(c: Ctx, x: number, y: number, r: number, h = 22, w = 18) {
  glow(c, x, y, r, 0xffc060, 0.5);
  shape(c, poly([x - w / 2 - 2, y - h / 2], [x, y - h / 2 - 9], [x + w / 2 + 2, y - h / 2]), 0x4a3b3c, { rim: 1 });
  c.fillStyle = vertical(c, y - h / 2, y + h / 2, [0, '#fff3c4'], [0.6, '#ffc65e'], [1, '#e88a34']);
  c.fill(rrect(x - w / 2 + 1, y - h / 2, w - 2, h, 2));
  line(c, `M${x - w / 2 + 1},${y - h / 2} v${h} M${x + w / 2 - 1},${y - h / 2} v${h} M${x},${y - h / 2} v${h}`, 0x4a3b3c, 1.6);
  shape(c, rrect(x - w / 2 - 1, y + h / 2 - 1, w + 2, 4, 1.4), 0x4a3b3c, { rim: 0.8 });
}
function pillar(c: Ctx, x: number, top: number, w: number, col: number) {
  shape(c, rrect(x, top, w, -top, 2), col, { rim: 2, grad: [top, 0] });
  for (let y = top + 24; y < -6; y += 26) line(c, `M${x + 1},${y} q${w / 2},2 ${w - 2},0`, dim(col, 0.5), 1, 0.75);
}

const NEW: Record<string, (c: Ctx, tint: number | undefined, theme: Theme, seed: number, room: number) => void> = {
  beam(c, _t, _theme, _seed, h) {
    // 坑道を支える木組み
    for (const [x, d] of [[-60, 1], [48, -1]]) { beam(c, x, -h, 13, h, 0x9a6a44); shape(c, `M${x + 6.5 + d * 6},${-h + 46} L${x + 6.5 + d * 34},${-h + 14} L${x + 6.5 + d * 46},${-h + 14} L${x + 6.5 + d * 6},${-h + 62}Z`, 0x86583a, { rim: 1.4 }); shape(c, rrect(x - 3, -10, 19, 10, 3), 0x8d90a4, { rim: 1.6 }); }
    beam(c, -72, -h, 144, 16, 0xb07c50);
    for (const x of [-54, 54]) { shape(c, rrect(x - 9, -h + 2, 18, 12, 2), 0x6c7488, { rim: 1.3 }); for (const k of [-4, 4]) { c.fillStyle = css(0xdfe6f0); c.fill(oval(x + k, -h + 8, 1.6)); } }
  },
  furnace(c) {
    // 鋳造所の炉
    const wall = 0x8a6258;
    shape(c, rrect(-24, -304, 48, 116, 3), dim(wall, 0.1), { rim: 3, grad: [-304, -180] });
    for (let i = 0; i < 6; i++) line(c, `M-23,${-296 + i * 18} H23 M${i % 2 ? -8 : 8},${-296 + i * 18} v18`, dim(wall, 0.45), 1.6, 0.6);
    shape(c, 'M-72,0 L-72,-178 Q-70,-190 -56,-192 L56,-192 Q70,-190 72,-178 L72,0Z', wall, { rim: 4, ink: 1.4, grad: [-200, 20] });
    for (let r = 0; r < 8; r++) for (let k = 0; k < 5; k++) { const x = -70 + k * 30 - (r % 2) * 14, y = -178 + r * 22; if (Math.hypot(x + 13, y + 72) > 56 && x > -72 && x + 26 < 72) { c.fillStyle = css(rand(r * 5 + k) > 0.5 ? lit(wall, 0.18) : dim(wall, 0.18), 0.55); c.fill(rrect(x, y, 26, 17, 4)); } }
    shape(c, rrect(-84, -204, 168, 19, 5), 0xa87a68, { rim: 2.6, ink: 1.2 });
    for (let i = 0; i < 9; i++) { const a = Math.PI * (1 + i / 8); stone(c, Math.cos(a) * 53, -58 + Math.sin(a) * 52, 24, 20, 0xb09a90, i); }
    glow(c, 0, -60, 96, 0xff8a30, 0.6);
    shape(c, 'M-46,-12 V-60 A46,46 0 0 1 46,-60 V-12Z', 0x4a1c18, { rim: 0, ink: 1.4 });
    c.save(); c.clip(new Path2D('M-46,-12 V-60 A46,46 0 0 1 46,-60 V-12Z'));
    for (const [k, col] of [[1, 0xf0602a], [0.74, 0xffa03c], [0.46, 0xfff0a8]] as const) for (const dx of [-24, 0, 24]) { const h = (dx ? 58 : 84) * k; c.fillStyle = css(col); c.fill(new Path2D(`M${dx - 25 * k},-8 Q${dx - 27 * k},${-10 - h * 0.5} ${dx - 3},${-10 - h} Q${dx + 6 * k},${-10 - h * 0.6} ${dx + 13 * k},${-10 - h * 0.74} Q${dx + 28 * k},${-10 - h * 0.3} ${dx + 24 * k},-8Z`)); }
    c.restore();
    for (let i = -2; i <= 2; i++) { line(c, `M${i * 17},-12 V${-104 + Math.abs(i) * 11}`, 0x2c1614, 5.4); line(c, `M${i * 17},-12 V${-104 + Math.abs(i) * 11}`, 0x6c7488, 3); }
    shape(c, rrect(-54, -14, 108, 14, 4), 0x7a8294, { rim: 2 });
  },
  stairs(c, _t, theme) {
    // 崖へ登る石段と、風よけの門
    const st = mix(theme.stone, 0xb8bcc8, 0.6);
    for (const x of [-52, 36]) { pillar(c, x, -128, 16, st); shape(c, rrect(x - 4, -12, 24, 12, 3), dim(st, 0.1), { rim: 1.8 }); shape(c, rrect(x - 3, -134, 22, 10, 3), lit(st, 0.1), { rim: 1.6 }); }
    shape(c, 'M-70,-134 L-62,-150 Q0,-166 62,-150 L70,-134Z', 0x4f9a9c, { rim: 3, ink: 1.2, grad: [-160, -130] });
    for (let i = -3; i <= 3; i++) line(c, `M${i * 17},${-157 + Math.abs(i) * 2.4} L${i * 19},-136`, dim(0x4f9a9c, 0.45), 1.5, 0.6);
    for (let i = 0; i < 5; i++) shape(c, rrect(-46 + i * 9, -12 * (i + 1), 92 - i * 18, 13, 3), i % 2 ? st : lit(st, 0.12), { rim: 1.8, ink: 1 });
    for (const [x, h] of [[-24, 40], [4, 34]]) shape(c, `M${x},-132 h24 v${h * 0.7} l-6,${h * 0.3} l-6,${-h * 0.2} l-7,${h * 0.24}Z`, 0xc93a34, { rim: 1.6 });
  },
  flag(c, tint) {
    const col = tint ?? 0xe0604c;
    shape(c, rrect(-7, -8, 14, 8, 2.4), 0x9aa0ac, { rim: 1.4 }); shape(c, rrect(-2.6, -108, 5.2, 104, 2), 0xa8784c, { rim: 1.2 });
    shape(c, 'M-1,-105 C-18,-110 -34,-96 -58,-101 L-46,-88 L-60,-76 C-36,-72 -18,-84 -1,-78Z', col, { rim: 2.4, ink: 1.1 });
    line(c, 'M-10,-103 Q-14,-92 -9,-82 M-30,-99 Q-34,-88 -29,-78', dim(col, 0.5), 1.4, 0.55); line(c, 'M-4,-102 C-18,-106 -34,-93 -50,-97', lit(col, 0.5), 1.6, 0.8);
    shape(c, oval(0, -110, 4.4), 0xf0bd52, { rim: 1.1 });
  },
  pillar(c, _t, theme, seed) {
    // 折れた石柱
    const h = 90 + rand(seed) * 80, st = mix(theme.stone, 0xc2cbdc, 0.62);
    shape(c, `M-16,-10 L-16,${-h} L-9,${-h - 9} L-4,${-h - 2} L4,${-h - 17} L11,${-h - 5} L16,${-h - 9} L16,-10Z`, st, { rim: 3, ink: 1.2, grad: [-h, 0] });
    for (const x of [-9, -1, 7]) { c.fillStyle = css(dim(st, 0.34), 0.5); c.fill(rrect(x, -h + 10, 4, h - 28, 2)); c.fillStyle = css(lit(st, 0.5), 0.6); c.fill(rrect(x - 1.6, -h + 10, 1.4, h - 28, 0.7)); }
    line(c, `M12,${-h * 0.62} l-7,8 l5,7 l-8,10`, dim(st, 0.55), 1.4, 0.8);
    shape(c, rrect(-21, -20, 42, 11, 4), lit(st, 0.1), { rim: 2, ink: 1.1 }); shape(c, rrect(-25, -10, 50, 10, 3), st, { rim: 2, ink: 1.1 });
    for (let i = 0; i < 5; i++) { c.fillStyle = css(i % 2 ? theme.tip : theme.grass); c.fill(oval(-20 + i * 6 + rand(seed + i) * 5, -20, 5, 2.4)); }
    stone(c, 34, -5, 16, 11, st, seed);
  },
  arch(c, _t, theme) {
    const st = mix(theme.stone, 0xc2cbdc, 0.62);
    for (const x of [-67, 43]) {
      pillar(c, x, -148, 24, st); c.fillStyle = css(lit(st, 0.5), 0.6); c.fill(rrect(x + 4, -140, 3, 124, 1.5));
      shape(c, rrect(x - 5, -12, 34, 12, 3), dim(st, 0.06), { rim: 2, ink: 1.1 }); shape(c, rrect(x - 5, -156, 34, 12, 4), lit(st, 0.12), { rim: 2, ink: 1.1 });
    }
    shape(c, 'M-82,-154 L-76,-180 Q0,-196 76,-180 L82,-154 Q0,-164 -82,-154Z', st, { rim: 3.4, ink: 1.3, grad: [-196, -150] });
    line(c, 'M-70,-176 Q0,-190 70,-176', lit(st, 0.55), 2, 0.8); for (const x of [-46, 46]) line(c, `M${x},${-184} v24`, dim(st, 0.5), 1.5, 0.6);
    shape(c, oval(0, -170, 18), 0xe3b252, { rim: 2.2, ink: 1.2 }); shape(c, oval(0, -170, 13), 0x2f8f9a, { rim: 1.8, ink: 0.7 }); glow(c, 0, -170, 26, 0x8ff0e4, 0.4);
    shape(c, 'M-2,-179 h4 q1,8 6,13 h-16 q5,-5 6,-13Z', 0xf6d98a, { rim: 0.8, ink: 0.6 });
    for (let i = 0; i < 7; i++) { c.fillStyle = css(i % 2 ? theme.tip : theme.grass); c.fill(oval(-76 + i * 7 + rand(i) * 4, -180 - i * 1.4, 6, 3)); }
    for (const [x, L] of [[-70, 34], [-60, 20], [66, 26]]) { line(c, `M${x},-160 q4,${L / 2} 0,${L}`, theme.grass, 2); for (let k = 1; k < 4; k++) { c.fillStyle = css(theme.tip); c.fill(oval(x + (k % 2 ? 3 : -2), -160 + (L * k) / 3, 3, 1.8, k % 2 ? 0.6 : -0.6)); } }
  },
  boat(c) {
    // 岸につけた小舟と、灯り
    beam(c, -52, -120, 7, 120, 0x9a6a44); beam(c, -54, -121, 32, 5, 0x9a6a44);
    line(c, 'M-30,-116 v6', 0x3a2420, 1.6); lampBox(c, -30, -96, 60, 17, 14);
    line(c, 'M4,-28 L40,-80', 0x2c1614, 7); line(c, 'M4,-28 L40,-80', 0xc08a54, 4.4); shape(c, 'M34,-74 L46,-96 L54,-92 L44,-68Z', 0xd8a468, { rim: 1.4 });
    shape(c, 'M-48,-31 Q8,-20 66,-34 C62,-14 52,-1 42,1 L-28,1 C-38,-4 -46,-16 -48,-31Z', 0xb0703f, { rim: 3, ink: 1.3, grad: [-34, 4] });
    line(c, 'M-43,-18 Q8,-8 60,-20 M-36,-8 Q8,0 52,-9', dim(0xb0703f, 0.5), 1.6, 0.7); line(c, 'M-47,-30 Q8,-19 65,-33', 0x2c1614, 6.4); line(c, 'M-47,-30 Q8,-19 65,-33', 0xe3b252, 4);
  },
  wagon(c) {
    // 幌馬車
    shape(c, 'M-56,-36 C-58,-80 -44,-102 -2,-102 C40,-102 54,-80 52,-36Z', 0xf6ead0, { rim: 4, ink: 1.4, grad: [-104, -30] });
    for (const x of [-34, -2, 30]) line(c, `M${x},-38 C${x * 1.1 - 2},-70 ${x * 0.9 - 1},-90 ${x * 0.8},-100`, 0xcdb48c, 2.6, 0.8);
    shape(c, 'M-16,-36 C-18,-66 -8,-76 -2,-76 C4,-76 14,-66 12,-36Z', 0x5a3a34, { rim: 1.6 });
    shape(c, 'M-60,-40 C-40,-32 36,-32 56,-40 L55,-32 C34,-25 -38,-25 -59,-32Z', 0xc93a34, { rim: 1.5 });
    shape(c, rrect(-60, -34, 116, 19, 4), 0xa8703f, { rim: 2.4, ink: 1.2 }); line(c, 'M-56,-25 H52', dim(0xa8703f, 0.5), 1.4, 0.7); for (const x of [-52, -2, 48]) { c.fillStyle = css(0xe3b252); c.fill(oval(x, -29, 2)); }
    for (const x of [-34, 32]) {
      const ring = oval(x, -17, 18); ring.addPath(oval(x, -17, 11.4));
      for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 4 + 0.3; line(c, `M${x - Math.cos(a) * 14},${-17 - Math.sin(a) * 14} L${x + Math.cos(a) * 14},${-17 + Math.sin(a) * 14}`, 0x2c1614, 5); line(c, `M${x - Math.cos(a) * 14},${-17 - Math.sin(a) * 14} L${x + Math.cos(a) * 14},${-17 + Math.sin(a) * 14}`, 0xc08a54, 3); }
      c.strokeStyle = css(0x2c1614); c.lineWidth = 8.4; c.stroke(oval(x, -17, 14.4)); c.strokeStyle = css(0xb87a48); c.lineWidth = 6; c.stroke(oval(x, -17, 14.4)); c.strokeStyle = css(0xf0cf9a, 0.8); c.lineWidth = 1.4; c.stroke(new Path2D(`M${x - 15.6},-20 A16,16 0 0 1 ${x + 3},-32.6`));
      shape(c, oval(x, -17, 4.6), 0xe3b252, { rim: 1.2 });
    }
  },
  nest(c) {
    for (let i = 0; i < 34; i++) {
      const x = -130 + rand(i) * 260, w = 70 + rand(i + 7) * 60, up = 5 + rand(i + 3) * 32 * (1 - Math.abs(x) / 260), tilt = (rand(i + 11) - 0.5) * 24, col = [0xb0824e, 0xd0a468, 0x966a40][i % 3];
      line(c, `M${x - w / 2},${-up} Q${x},${-up + tilt * 0.8 - 5} ${x + w / 2},${-up + tilt * 0.5}`, 0x3a2018, 9); line(c, `M${x - w / 2},${-up} Q${x},${-up + tilt * 0.8 - 5} ${x + w / 2},${-up + tilt * 0.5}`, col, 6.4); line(c, `M${x - w / 2 + 3},${-up - 1.4} Q${x},${-up + tilt * 0.8 - 6.6} ${x + w / 2 - 3},${-up + tilt * 0.5 - 1.4}`, lit(col, 0.4), 1.4, 0.7);
    }
    for (const [x, a] of [[-84, -0.5], [20, 0.3], [92, 0.7]]) { c.save(); c.translate(x, -30); c.rotate(a); shape(c, 'M-20,0 C-10,-9 8,-9 20,0 C8,8 -10,8 -20,0Z', 0x5fb4e0, { rim: 1.8 }); line(c, 'M-22,0 H15', 0xf4f8f0, 1.4); c.restore(); }
  },
  house(c, tint) {
    chimney(c, 38, -194, 19, 62);
    wall(c, -74, -97, 148, 97, tint ?? 3);
    beam(c, -76, -97, 9, 97); beam(c, 67, -97, 9, 97); beam(c, -74, -55, 148, 7); beam(c, -74, -98, 148, 7);
    line(c, 'M-22,-90 L-22,-56 M22,-90 L22,-56', 0x8f5f38, 5);
    pane(c, -56, -86, 21, 23); pane(c, 34, -86, 21, 23);
    roof(c, 94, 94, 76, tint ?? 0xb5614c);
    // 屋根裏の丸窓
    shape(c, oval(0, -124, 11), 0x6e4630, { rim: 1.2 });
    glow(c, 0, -124, 26, 0xffb858, 0.4);
    c.fillStyle = '#ffcf74'; c.fill(oval(0, -124, 7.6));
    line(c, 'M0,-131 v14 M-7,-124 h14', 0x6e4630, 1.5);
    door(c, -15, 30, 42);
    // 軒先の花と樽
    shape(c, rrect(-60, -56, 29, 6, 2), 0x7c5538, { rim: 0.9 });
    for (let i = 0; i < 9; i++) { c.fillStyle = css(i % 3 ? 0x5f9a5c : 0x86bb58); c.fill(oval(-58 + i * 3.2, -59 - rand(i) * 3, 2.7, 2.2)); if (i % 2) { c.fillStyle = css(0xf08a6a); c.fill(oval(-58 + i * 3.2, -61 - rand(i) * 3, 1.7)); } }
    barrel(c, 48, 0);
  },
  workshop(c) {
    chimney(c, -118, -214, 30, 92);
    wall(c, -140, -126, 280, 126, 9);
    // 開け放した作業場
    c.fillStyle = vertical(c, -96, 0, [0, '#1e1620'], [1, '#4a322c']);
    c.fill(rrect(-90, -96, 204, 96, 3));
    glow(c, -52, -26, 130, 0xff7a2c, 0.62, 90);
    beam(c, -142, -126, 11, 126); beam(c, 131, -126, 11, 126); beam(c, -142, -128, 284, 9);
    beam(c, -95, -100, 214, 8); beam(c, -97, -96, 8, 96); beam(c, 112, -96, 8, 96);
    // 炉
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) stone(c, -70 + k * 18 + (i % 2) * 5, -52 + i * 15, 20, 15, 0x7a716e, i * 5 + k);
    c.fillStyle = '#2a1414'; c.fill(new Path2D('M-70,0 L-70,-22 Q-52,-42 -34,-22 L-34,0Z'));
    glow(c, -52, -12, 34, 0xffa040, 1);
    for (const [k, col] of [[1, 0xff7a24], [0.7, 0xffb440], [0.4, 0xfff0b0]] as const) { c.fillStyle = css(col); c.fill(new Path2D(`M${-52 - 14 * k},-2 Q${-52 - 15 * k},${-16 * k} ${-54},${-32 * k} Q${-50 + 4 * k},${-20 * k} ${-52 + 9 * k},${-26 * k} Q${-52 + 17 * k},${-12 * k} ${-52 + 13 * k},-2Z`)); }
    // 金床と工具
    shape(c, 'M4,-18 L36,-18 C36,-14 30,-12 26,-11 L27,-4 L32,0 L8,0 L13,-4 L14,-11 C8,-11 0,-14 -4,-18Z', 0x59616e, { rim: 1.6 });
    for (const [x, L] of [[46, 26], [56, 32], [66, 22]] as const) { line(c, `M${x},-88 v${L}`, 0x8a5f3c, 2.2); shape(c, rrect(x - 5, -88 + L, 10, 6, 1.4), 0x8c959e, { rim: 0.9 }); }
    // つるした鐘
    line(c, 'M90,-94 v14', 0x5a4638, 2.4);
    shape(c, 'M84,-80 Q90,-86 96,-80 C98,-68 100,-62 107,-54 L73,-54 C80,-62 82,-68 84,-80Z', 0xd9a040, { rim: 2, grad: [-84, -50] });
    line(c, 'M77,-58 h26', dim(0xd9a040, 0.45), 1.6); shape(c, oval(90, -52, 3), 0xa87a34, { rim: 0.7 });
    roof(c, 166, 120, 80, 0x4f6a7c, 0.2);
    barrel(c, 128, 0);
  },
  lamp(c) {
    shape(c, rrect(-3, -86, 6, 86, 1.6), 0x5a5468, { rim: 1.2 });
    shape(c, rrect(-7, -8, 14, 8, 2), 0x5d5054, { rim: 1.2 });
    line(c, 'M-9,-78 Q0,-88 9,-78', 0x4f4244, 2.2);
    lampBox(c, 0, -97, 74);
  },
  lantern(c) {
    beam(c, -2.5, -72, 5, 72, 0x6b4c38); beam(c, -4, -74, 24, 5, 0x6b4c38);
    line(c, 'M14.5,-70 v6', 0x3a3034, 1.4);
    lampBox(c, 14.5, -53, 52, 16, 13);
  },
  fence(c) {
    for (const y of [-25, -13]) beam(c, -54, y, 108, 5, 0x7d5a3c);
    for (let i = -2; i <= 2; i++) { const t = rand(i + 5) * 5; shape(c, `M${i * 22 - 4.4},0 L${i * 22 - 4},${-29 - t} L${i * 22},${-35 - t} L${i * 22 + 4},${-29 - t} L${i * 22 + 4.4},0Z`, 0x8d6644, { rim: 1.3 }); }
  },
  shrine(c) {
    glow(c, 0, -52, 92, 0xffd070, 0.42);
    shape(c, rrect(-52, -9, 104, 9, 2), 0x76867f, { rim: 1.8 }); shape(c, rrect(-44, -17, 88, 9, 2), 0x87978f, { rim: 1.8 });
    pillar(c, -40, -104, 13, 0x82938b); pillar(c, 27, -104, 13, 0x82938b);
    shape(c, 'M-60,-104 L-52,-120 Q0,-132 52,-120 L60,-104Z', 0x94a59c, { rim: 2.4, grad: [-130, -100] });
    shape(c, oval(0, -114, 6.4), 0x5fd0c4, { rim: 1, ink: 0.9 }); glow(c, 0, -114, 18, 0x8ff0e4, 0.6);
    for (let i = 0; i < 8; i++) { c.fillStyle = css(i % 2 ? 0x5f9a5c : 0x7fb560, 0.95); c.fill(oval(-56 + i * 15 + rand(i) * 6, -120 + Math.abs(i - 3.5) * 2.4, 7, 2.6)); }
    line(c, 'M-50,-116 q-5,16 -1,30 M49,-116 q5,12 1,22', 0x5f8a50, 1.6);
  },
  minedoor(c) {
    for (let i = 0; i < 9; i++) { const a = Math.PI * (1 + i / 8); stone(c, Math.cos(a) * 54, -52 + Math.sin(a) * 52, 34, 28, 0x757784, i); }
    c.fillStyle = vertical(c, -92, 0, [0, '#07090e'], [1, '#1b1c26']); c.fill(rrect(-38, -90, 76, 90, 4));
    beam(c, -46, -94, 13, 94, 0x86603f); beam(c, 33, -94, 13, 94, 0x86603f); beam(c, -56, -107, 112, 15, 0x9d7048);
    line(c, 'M0,-92 v7', 0x3a3034, 1.4); lampBox(c, 0, -76, 60, 14, 12);
  },
  crystal(c) {
    glow(c, 0, -20, 62, 0x6fe0f0, 0.45);
    for (const [dx, h, w, col] of [[-14, 27, 8, 0x4fa9c9], [14, 32, 8, 0x5abed6], [0, 46, 10, 0x86dcec]]) {
      shape(c, `M${dx - w},1 L${dx - w * 0.8 + 1},${-h * 0.72} L${dx + 2},${-h} L${dx + w * 0.9 + 1},${-h * 0.66} L${dx + w},1Z`, col, { rim: 1.4, grad: [-h, 4] });
      c.fillStyle = 'rgba(255,255,255,.45)'; c.fill(poly([dx - w * 0.6, -2], [dx - w * 0.5 + 1, -h * 0.7], [dx + 1.6, -h + 3], [dx, -3]));
    }
  },
  trunk(c, _t, theme) {
    // 画面いっぱいの大樹の幹
    const bark = 0x9a744c, h = 56 * TILE;
    const p = new Path2D(`M-470,2 C-380,-40 -345,-130 -330,-260 L-330,${-h} L330,${-h} L330,-260 C345,-130 380,-40 470,2Z`);
    const g = c.createLinearGradient(-340, 0, 340, 0);
    g.addColorStop(0, css(dim(bark, 0.5))); g.addColorStop(0.28, css(lit(bark, 0.08))); g.addColorStop(0.55, css(bark)); g.addColorStop(1, css(dim(bark, 0.62)));
    c.fillStyle = g; c.fill(p); c.save(); c.clip(p);
    for (let i = 0; i < 150; i++) {
      const x = -420 + rand(i) * 840, y = -rand(i + 50) * h, L = 90 + rand(i + 9) * 230, w = 3 + rand(i + 4) * 8, q = (rand(i + 2) - 0.5) * 30;
      line(c, `M${x},${y} q${q},${L * 0.5} ${q * 0.2},${L}`, dim(bark, 0.62), w, 0.42);
      line(c, `M${x + w * 0.7},${y + 6} q${q},${L * 0.5} ${q * 0.2},${L - 10}`, lit(bark, 0.3), 1.4, 0.35);
    }
    c.restore();
    for (let i = 0; i < 9; i++) {
      const lx = -300 + rand(i * 5) * 600, ly = -h + 120 + i * 180;
      for (let k = 0; k < 22; k++) foliage(c, lx + (rand(i + k * 3) - 0.5) * 250, ly + (rand(i * 7 + k) - 0.5) * 80, 24 + rand(k) * 22, mix(theme.near, theme.grass, 0.25 + rand(k + i) * 0.25), k);
    }
  },
};
function barrel(c: Ctx, x: number, y: number) {
  shape(c, `M${x},${y} C${x - 4},${y - 10} ${x - 4},${y - 20} ${x},${y - 29} L${x + 20},${y - 29} C${x + 24},${y - 20} ${x + 24},${y - 10} ${x + 20},${y}Z`, 0x8d5f38, { rim: 1.8, grad: [y - 30, y + 4] });
  line(c, `M${x + 5},${y - 28} q-3,14 0,27 M${x + 14.6},${y - 28} q3,14 0,27`, 0x4c301e, 0.8, 0.7);
  for (const k of [7, 22]) line(c, `M${x - 2},${y - k} q12,2.6 24,0`, 0x474650, 2.4);
  shape(c, oval(x + 10, y - 29, 10, 2.6), 0x6d4629, { rim: 0.6 });
}
/** 葉のかたまり。上が明るく、下が影になる */
export function foliage(c: Ctx, x: number, y: number, r: number, color: number, seed: number) {
  const n = 8, lobe = (k: number, dx: number, dy: number, size: number) => {
    const p = new Path2D();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + seed, q = r * (0.78 + rand(seed + i) * 0.3) * k, lx = x + dx + Math.cos(a) * q * 0.62, ly = y + dy + Math.sin(a) * q * 0.44;
      p.moveTo(lx + size, ly); p.arc(lx, ly, size, 0, Math.PI * 2);
    }
    p.addPath(oval(x + dx, y + dy, r * 0.78 * k, r * 0.58 * k));
    return p;
  };
  c.fillStyle = vertical(c, y - r, y + r * 0.9, [0, css(dim(color, 0.08))], [1, css(dim(color, 0.36))]); c.fill(lobe(1, 0, 0, r * 0.4));
  c.fillStyle = css(color); c.fill(lobe(0.8, -r * 0.07, -r * 0.14, r * 0.34));
  c.fillStyle = css(lit(color, 0.26), 0.85); c.fill(lobe(0.46, -r * 0.2, -r * 0.34, r * 0.22));
  c.strokeStyle = css(lit(color, 0.5), 0.6); c.lineWidth = Math.max(0.8, r * 0.05); c.lineCap = 'round';
  for (let i = 0; i < 4; i++) { const a = x - r * 0.6 + rand(seed + i * 3) * r * 0.9, b = y - r * 0.6 + rand(seed + i * 5) * r * 0.5; c.beginPath(); c.arc(a, b, r * 0.12, Math.PI * 1.05, Math.PI * 1.8); c.stroke(); }
}
