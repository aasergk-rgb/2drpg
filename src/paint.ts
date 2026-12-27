import Phaser from 'phaser';

/**
 * 絵を描く道具。起動時やエリアの読み込み時に、陰影つきの絵を画像として描いておき、
 * 遊んでいる間は並べて動かすだけにする。
 */
export type Ctx = CanvasRenderingContext2D;
export const INK = 0x16242c;
/** 影と光の色。どの絵も同じ光の下にあるように見せる */
const SHADOW = 0x1b1d40, LIGHT = 0xfff2cf;

export const mix = (a: number, b: number, t: number) => {
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};
export const css = (c: number, a = 1) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
export const lit = (c: number, t: number) => mix(c, LIGHT, t);
export const dim = (c: number, t: number) => mix(c, SHADOW, t);

/** 位置から決まる疑似乱数。見た目が毎回同じになる */
export const rand = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

export function vertical(c: Ctx, y0: number, y1: number, ...stops: [number, string][]) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([t, s]) => g.addColorStop(t, s));
  return g;
}
/** ふちがぼけた光や影 */
export function glow(c: Ctx, x: number, y: number, rx: number, color: number, alpha: number, ry = rx) {
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, css(color, alpha));
  g.addColorStop(0.4, css(color, alpha * 0.45));
  g.addColorStop(1, css(color, 0));
  c.fillStyle = g;
  c.fillRect(-rx, -rx, rx * 2, rx * 2);
  c.restore();
}

interface ShapeStyle {
  /** 縁の光と影の幅 */ rim?: number;
  /** 線の太さ。0 で線なし */ ink?: number;
  light?: number; dark?: number;
  /** 線の色 */ edge?: number;
  /** 上から下への色の変化をつける範囲 */ grad?: [number, number];
}
/** 陰影と細い色線のついた形を1つ描く。光は左上から当たる */
export function shape(c: Ctx, d: string | Path2D, color: number, o: ShapeStyle = {}) {
  const { rim = 1.4, ink = 0.9, light = 0.5, dark = 0.42, grad, edge = mix(dim(color, 0.62), INK, 0.45) } = o;
  const p = typeof d === 'string' ? new Path2D(d) : d;
  c.save();
  c.lineJoin = c.lineCap = 'round';
  if (ink) { c.strokeStyle = css(edge); c.lineWidth = ink * 2; c.stroke(p); }
  c.fillStyle = grad ? vertical(c, grad[0], grad[1], [0, css(lit(color, 0.14))], [0.45, css(color)], [1, css(dim(color, 0.34))]) : css(color);
  c.fill(p);
  c.clip(p);
  const band = (k: number, col: string) => {
    c.save();
    c.translate(k * 0.7, k * 0.75);
    c.strokeStyle = col;
    c.lineWidth = Math.abs(k) * 1.9;
    c.stroke(p);
    c.restore();
  };
  if (rim) {
    band(-rim * 2.1, css(dim(color, 0.5), dark * 0.62));
    band(-rim, css(dim(color, 0.62), dark));
    band(rim * 0.62, css(lit(color, 0.62), light));
  }
  c.restore();
}
export const line = (c: Ctx, d: string, color: number, w: number, a = 1) => {
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = css(color, a);
  c.lineWidth = w;
  c.stroke(new Path2D(d));
};
export const oval = (x: number, y: number, rx: number, ry = rx, rot = 0) => {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  return p;
};
export const poly = (...pts: [number, number][]) => {
  const p = new Path2D();
  pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
  p.closePath();
  return p;
};
export const rrect = (x: number, y: number, w: number, h: number, r: number) => {
  const p = new Path2D();
  p.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  return p;
};

/** 名前のついた画像を一度だけ作る。大きさは画面の単位、scale は細かさ */
export function texture(scene: Phaser.Scene, key: string, w: number, h: number, scale: number, draw: (c: Ctx) => void) {
  if (!scene.textures.exists(key)) {
    const t = scene.textures.createCanvas(key, Math.ceil(w * scale), Math.ceil(h * scale))!;
    t.context.scale(scale, scale);
    draw(t.context);
    t.refresh();
  }
  return key;
}

/** 光の粒。灯りや魔法のまわりに重ねる */
export function lightImage(scene: Phaser.Scene, x: number, y: number, r: number, color: number, alpha: number, depth: number) {
  texture(scene, 'glow', 128, 128, 1, (c) => glow(c, 64, 64, 64, 0xffffff, 1));
  return scene.add.image(x, y, 'glow').setScale(r / 64).setTint(color).setAlpha(alpha).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
}

/** 図形の描画で、ふちのぼけた光を表す */
export function halo(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, color: number, alpha: number) {
  for (let i = 1; i <= 7; i++) g.fillStyle(color, (alpha / 7) * 1.7 * (0.35 + i * 0.1)).fillCircle(x, y, r * (1.12 - i * 0.14));
}

/** 目を回したときの星 */
export function star(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number) {
  const at = (k: number) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2, q = i % 2 ? r * 0.36 : r; return { x: x + Math.cos(a) * q * k, y: y + Math.sin(a) * q * k }; });
  g.fillStyle(0x3a2410).fillPoints(at(1.4), true).fillStyle(0xffd872).fillPoints(at(1), true).fillStyle(0xfffbe8).fillCircle(x, y, r * 0.28);
}

/** 先へいくほど太くなる、弓なりの光 */
export function crescent(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, a0: number, a1: number, w: number, color: number, alpha: number) {
  const n = 18, at = (i: number, k: number) => { const a = a0 + ((a1 - a0) * i) / n; return { x: x + Math.cos(a) * k, y: y + Math.sin(a) * k }; };
  const out = Array.from({ length: n + 1 }, (_, i) => at(i, r)), back = Array.from({ length: n + 1 }, (_, i) => at(n - i, r - w * ((n - i) / n)));
  g.fillStyle(color, alpha).fillPoints([...out, ...back], true);
}
/** 斬撃の三日月 */
export function slash(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, a0: number, a1: number, color: number) {
  crescent(g, x, y, r, a0, a1, 18, color, 0.22);
  crescent(g, x, y, r, a0 + (a1 - a0) * 0.12, a1, 11, color, 0.35);
  crescent(g, x, y, r, a0 + (a1 - a0) * 0.25, a1, 4.5, 0xffffff, 0.9);
}

/** 部品の絵。原点は関節の位置 */
export interface Part { box: [number, number, number, number]; draw: (c: Ctx) => void }
export type Parts = Record<string, Part>;

function atlas(scene: Phaser.Scene, key: string, parts: Parts, scale: number) {
  if (scene.textures.exists(key)) return;
  const PAD = 2, W = 1024;
  let x = PAD, y = PAD, row = 0;
  const at = Object.entries(parts).map(([name, p]) => {
    const w = Math.ceil((p.box[2] - p.box[0]) * scale), h = Math.ceil((p.box[3] - p.box[1]) * scale);
    if (x + w + PAD > W) { x = PAD; y += row + PAD; row = 0; }
    const f = { name, p, x, y, w, h };
    x += w + PAD;
    row = Math.max(row, h);
    return f;
  });
  const t = scene.textures.createCanvas(key, W, y + row + PAD)!;
  for (const f of at) {
    t.context.save();
    t.context.translate(f.x, f.y);
    t.context.scale(scale, scale);
    t.context.translate(-f.p.box[0], -f.p.box[1]);
    f.p.draw(t.context);
    t.context.restore();
    t.add(f.name, 0, f.x, f.y, f.w, f.h);
  }
  t.refresh();
}

/** 関節で動く人形。部品を画像として重ね、毎フレーム位置と角度だけを変える */
export class Rig {
  readonly root: Phaser.GameObjects.Container;
  private images: Record<string, Phaser.GameObjects.Image> = {};
  private white = false;

  /** order は奥から順の [置き場所の名前, 部品の名前]。同じ部品を左右で使い回せる */
  constructor(private scene: Phaser.Scene, key: string, private parts: Parts, order: (string | [string, string])[], private scale = 3) {
    atlas(scene, key, parts, scale);
    this.root = scene.add.container(0, 0);
    for (const o of order) {
      const [slot, name] = typeof o === 'string' ? [o, o] : o;
      const { box: b } = parts[name];
      this.images[slot] = scene.add.image(0, 0, key, name).setOrigin(-b[0] / (b[2] - b[0]), -b[1] / (b[3] - b[1])).setScale(1 / scale);
      this.root.add(this.images[slot]);
    }
  }
  /** 重なりの途中に、図形の層を差し込む */
  layer(before?: string) {
    const g = this.scene.add.graphics();
    if (before) this.root.addAt(g, this.root.getIndex(this.images[before]));
    else this.root.add(g);
    return g;
  }
  put(slot: string, x: number, y: number, deg = 0, sx = 1, sy = 1) {
    this.images[slot].setPosition(x, y).setAngle(deg).setScale(sx / this.scale, sy / this.scale);
    return this;
  }
  /** 2つの関節のあいだに、長さを合わせて置く。部品は下向きに len の長さで描いておく */
  bone(slot: string, x1: number, y1: number, x2: number, y2: number, len: number) {
    const d = Math.hypot(x2 - x1, y2 - y1);
    return this.put(slot, x1, y1, Phaser.Math.RadToDeg(Math.atan2(y2 - y1, x2 - x1)) - 90, 1, d / len);
  }
  show(slot: string, on: boolean) { this.images[slot].setVisible(on); return this; }
  frame(slot: string, name: string) {
    const b = this.parts[name].box;
    this.images[slot].setFrame(name).setOrigin(-b[0] / (b[2] - b[0]), -b[1] / (b[3] - b[1]));
    return this;
  }
  fade(slot: string, a: number) { this.images[slot].setAlpha(a); return this; }
  flash(on: boolean) {
    if (on === this.white) return;
    this.white = on;
    for (const i of Object.values(this.images)) if (on) i.setTintFill(0xfff6e4); else i.clearTint();
  }
  tint(color: number) { if (!this.white) for (const i of Object.values(this.images)) i.setTint(color); }
  destroy() { this.root.destroy(true); }
}

/** 二つ折りの手足の、まんなかの関節の位置。bend は曲がる向き */
export function knee(x1: number, y1: number, x2: number, y2: number, a: number, b: number, bend: 1 | -1) {
  const d = Math.min(Math.hypot(x2 - x1, y2 - y1), a + b - 0.01) || 0.01;
  const along = (a * a - b * b + d * d) / (2 * d), off = Math.sqrt(Math.max(0, a * a - along * along)) * bend;
  const ux = (x2 - x1) / d, uy = (y2 - y1) / d;
  return { x: x1 + ux * along + uy * off, y: y1 + uy * along - ux * off };
}

/** 図形の命令を、陰影をつけながら画像に描く。Graphics と同じ書き方で使える */
export class Pen {
  private color = 0;
  private alpha = 1;
  private stroke = { w: 1, c: 0, a: 1 };
  constructor(readonly c: Ctx) {}

  fillStyle(color: number, alpha = 1) { this.color = color; this.alpha = alpha; return this; }
  lineStyle(w: number, c: number, a = 1) { this.stroke = { w, c, a }; return this; }
  private fill(p: Path2D, y0: number, y1: number) {
    const { c, color, alpha } = this;
    if (color === INK) c.fillStyle = css(0x1a1f2c, 0.82 * alpha);
    else if (alpha < 1 || y1 - y0 < 5) c.fillStyle = css(color, alpha);
    else c.fillStyle = vertical(c, y0, y1, [0, css(lit(color, 0.2))], [0.3, css(color)], [1, css(dim(color, 0.36))]);
    c.fill(p);
    return this;
  }
  fillRect(x: number, y: number, w: number, h: number) { return this.fillRoundedRect(x, y, w, h, 1.2); }
  fillRoundedRect(x: number, y: number, w: number, h: number, r: number) { return this.fill(rrect(x, y, w, h, r), y, y + h); }
  fillPoints(pts: { x: number; y: number }[], _close = true) {
    const ys = pts.map((p) => p.y);
    return this.fill(poly(...pts.map((p) => [p.x, p.y] as [number, number])), Math.min(...ys), Math.max(...ys));
  }
  fillTriangle(a: number, b: number, c: number, d: number, e: number, f: number) { return this.fillPoints([{ x: a, y: b }, { x: c, y: d }, { x: e, y: f }]); }
  fillEllipse(x: number, y: number, w: number, h: number) { return this.fill(oval(x, y, w / 2, h / 2), y - h / 2, y + h / 2); }
  fillCircle(x: number, y: number, r: number) {
    // 薄い円は灯り。ふちをぼかす
    if (this.alpha < 0.35) { glow(this.c, x, y, r * 1.8, this.color, this.alpha * 2.6); return this; }
    return this.fillEllipse(x, y, r * 2, r * 2);
  }
  lineBetween(x1: number, y1: number, x2: number, y2: number) {
    const { c, stroke: s } = this;
    c.lineCap = 'round';
    c.strokeStyle = css(s.c, s.a);
    c.lineWidth = s.w;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
    return this;
  }
}
