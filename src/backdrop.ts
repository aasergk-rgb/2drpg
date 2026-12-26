import Phaser from 'phaser';
import type { Grid, Theme } from './areas';
import { TILE, VIEW_H, VIEW_W } from './config';
import { foliage, kindOf } from './ground';
import { type Ctx, css, dim, glow, line, lit, mix, oval, poly, rand, rrect, vertical } from './paint';

export const luma = (c: number) => (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255;
/** 太陽や月の、画面の中の位置 */
export const SUN = { x: 690, y: 176 };

/** 空。光のにじみ、雲、星 */
export function paintSky(c: Ctx, theme: Theme) {
  const W = VIEW_W + 120, H = VIEW_H + 120, [top, low] = theme.sky, sx = SUN.x + 60, sy = SUN.y + 60, dark = luma(top) < 0.24;
  c.fillStyle = vertical(c, 0, H, [0, css(dim(top, 0.32))], [0.3, css(top)], [0.68, css(low)], [1, css(mix(low, theme.sun, 0.25))]);
  c.fillRect(0, 0, W, H);
  if (theme.dark && theme.dark > 0.3) return;
  if (dark) for (let i = 0; i < 130; i++) {
    const x = rand(i) * W, y = rand(i + 400) ** 1.5 * H * 0.6, r = 0.4 + rand(i + 9) ** 4 * 1.4;
    c.fillStyle = css(0xfff8e8, 0.25 + rand(i + 77) * 0.6);
    c.fill(oval(x, y, r));
    if (r > 1.2) glow(c, x, y, 7, 0xdfe8ff, 0.4);
  }
  glow(c, sx, sy, 620, theme.sun, 0.3, 430);
  glow(c, sx, sy, 290, theme.sun, 0.52);
  // 雲。光の側が明るい
  for (let i = 0; i < 13; i++) {
    const x = rand(i * 3 + 2) * W * 1.1 - 40, y = 40 + rand(i * 5 + 1) * 270, s = 50 + rand(i) * 100, near = Math.max(0, 1 - Math.hypot(x - sx, y - sy) / 520);
    const pale = mix(mix(low, 0xffffff, 0.22), theme.sun, near * 0.8), under = mix(top, low, 0.4);
    for (let k = 0; k < 9; k++) {
      const kx = x + (k - 4) * s * 0.42 + rand(i + k) * 20, r = s * (0.62 - Math.abs(k - 4) * 0.1);
      glow(c, kx, y + 10 - rand(k + i * 3) * 12, r, under, 0.2, r * 0.26);
      glow(c, kx, y - rand(k + i * 3) * 14, r, pale, 0.15 + near * 0.2, r * 0.2);
    }
  }
  const moon = dark || theme.sun === 0xe8eef0;
  glow(c, sx, sy, 92, theme.sun, 0.9);
  c.save();
  c.shadowColor = css(theme.sun);
  c.shadowBlur = 26;
  c.fillStyle = css(mix(theme.sun, 0xffffff, 0.55));
  c.fill(oval(sx, sy, moon ? 38 : 34));
  c.restore();
  if (moon) for (const [x, y, r] of [[-12, -8, 9], [9, 6, 12], [-6, 16, 6], [16, -14, 5]]) glow(c, sx + x, sy + y, r, dim(theme.sun, 0.35), 0.3);
}

/** 遠い山なみと、旅の目当ての大鐘楼 */
export function paintFar(c: Ctx, theme: Theme, W: number) {
  const range = (base: number, amp: number, seed: number, col: number, snow: boolean) => {
    const at = (x: number) => base - amp * (0.5 * Math.abs(Math.sin(x / 190 + seed)) + 0.3 * Math.abs(Math.sin(x / 83 + seed * 2.3)) + 0.12 * Math.abs(Math.sin(x / 31 + seed * 5)) + 0.05 * rand(Math.round(x / 9) + seed));
    const p = new Path2D();
    p.moveTo(-10, 720);
    for (let x = -10; x <= W + 10; x += 9) p.lineTo(x, at(x));
    p.lineTo(W + 10, 720);
    p.closePath();
    c.fillStyle = vertical(c, base - amp, base + 90, [0, css(lit(col, 0.16))], [0.5, css(col)], [1, css(mix(col, theme.sky[1], 0.75))]);
    c.fill(p);
    c.save();
    c.clip(p);
    // 日の当たる斜面
    for (let x = 0; x < W; x += 27) {
      const y = at(x), r = rand(x + seed);
      c.fillStyle = css(mix(theme.sky[1], theme.sun, 0.6), 0.09 + r * 0.1);
      c.fill(poly([x, y], [x + 30 + r * 40, y + 40 + r * 90], [x + 8, y + 70 + r * 70]));
      if (snow && y < base - amp * 0.62) { c.fillStyle = css(mix(0xffffff, theme.sky[1], 0.35), 0.5); c.fill(poly([x - 12, y + 10], [x, y - 4], [x + 14, y + 12], [x + 6, y + 17], [x, y + 10], [x - 6, y + 18])); }
    }
    c.restore();
  };
  range(430, 270, 1.4, mix(theme.far, theme.sky[1], 0.42), true);
  // 大鐘楼
  const t = dim(theme.far, 0.16), x = 828, hi = lit(t, 0.2);
  glow(c, x, 180, 130, theme.sun, 0.35, 170);
  const body = (px: number, y: number, w: number, h: number) => {
    const g = c.createLinearGradient(px, 0, px + w, 0);
    g.addColorStop(0, css(hi)); g.addColorStop(0.35, css(t)); g.addColorStop(1, css(dim(t, 0.22)));
    c.fillStyle = g; c.fillRect(px, y, w, h);
  };
  body(x - 48, 330, 96, 260); body(x - 34, 268, 68, 80); body(x - 22, 150, 44, 200); body(x - 27, 206, 54, 6); body(x - 27, 262, 54, 6);
  body(x - 56, 300, 13, 160); body(x + 43, 300, 13, 160);
  c.fillStyle = css(t);
  for (const [sx, sy, w, h] of [[x, 154, 30, 82], [x - 49.5, 302, 10, 44], [x + 49.5, 302, 10, 44]]) c.fill(new Path2D(`M${sx - w},${sy} Q${sx - w * 0.28},${sy - h * 0.35} ${sx},${sy - h} Q${sx + w * 0.28},${sy - h * 0.35} ${sx + w},${sy}Z`));
  line(c, `M${x},72 v-20 M${x - 5},60 h10`, t, 2);
  glow(c, x, 183, 40, mix(theme.sun, 0xffc060, 0.5), 0.9);
  c.fillStyle = css(mix(theme.sun, 0xffd890, 0.6));
  c.fill(new Path2D(`M${x - 11},202 v-24 q11,-17 22,0 v24Z`));
  c.fillStyle = css(dim(t, 0.2)); c.fill(new Path2D(`M${x - 2.6},177 h5.2 q0.6,9 5,15 h-15.4 q4.4,-6 5.2,-15Z`));
  for (const wy of [232, 290, 316]) { c.fillStyle = css(0xffd890, 0.75); c.fill(rrect(x - 2, wy, 4, 9, 2)); }
  range(478, 150, 4.1, theme.far, false);
  for (let i = 0; i < 11; i++) glow(c, i * 150, 474 + rand(i) * 20, 170, mix(theme.sky[1], 0xffffff, 0.2), 0.4, 46);
}

/** 針葉樹。枝が垂れ、上ほど光を受ける */
function conifer(c: Ctx, x: number, base: number, h: number, col: number, seed: number, haze: number) {
  const w = h * (0.23 + rand(seed) * 0.07), n = Math.round(9 + h / 40), top = base - h;
  c.fillStyle = css(dim(col, 0.3));
  c.fillRect(x - h * 0.017, base - h * 0.35, h * 0.034, h * 0.36);
  const tier = (i: number, off: number, k: number) => {
    const t = i / n, y = top + h * 0.93 * t ** 0.92, r = (w * (0.09 + t * 0.95) + 3) * k, d = (h / n) * 1.25, p = new Path2D();
    p.moveTo(x + off, y - d * 0.75);
    const lx = r * (0.85 + rand(seed + i * 3) * 0.3), rx = r * (0.85 + rand(seed + i * 5) * 0.3);
    p.quadraticCurveTo(x + rx * 0.4 + off, y + d * 0.1, x + rx + off, y + d * 0.62);
    const m = 6;
    for (let j = m - 1; j >= -m + 1; j--) {
      const u = j / m, ex = x + off + (u > 0 ? rx : lx) * u, dip = d * (0.55 - Math.abs(u) * 0.14);
      p.lineTo(ex + r * 0.07, y + dip * 0.55 + d * 0.1);
      p.lineTo(ex, y + dip + d * (0.14 + rand(seed + i * 7 + j) * 0.3));
    }
    p.lineTo(x - lx + off, y + d * 0.62);
    p.quadraticCurveTo(x - lx * 0.4 + off, y + d * 0.1, x + off, y - d * 0.75);
    return { p, y, d };
  };
  for (let i = n; i >= 0; i--) {
    const { p, y, d } = tier(i, 0, 1), k = mix(col, haze, (i / n) * 0.3);
    c.fillStyle = vertical(c, y - d * 0.7, y + d, [0, css(lit(k, 0.13 - (i / n) * 0.1))], [0.45, css(k)], [1, css(dim(k, 0.24 - (i / n) * 0.12))]);
    c.fill(p);
  }
}
/** 天まで伸びる大木 */
function giant(c: Ctx, x: number, base: number, w: number, col: number, leaf: number, seed: number) {
  const p = new Path2D(`M${x - w * 1.9},${base + 30} C${x - w},${base - 20} ${x - w * 0.62},${base - 100} ${x - w * 0.5},${base - 260} L${x - w * 0.42},-10 L${x + w * 0.4},-10 L${x + w * 0.5},${base - 260} C${x + w * 0.6},${base - 100} ${x + w},${base - 16} ${x + w * 1.8},${base + 30}Z`);
  for (const [d, y, L] of [[-1, 0.42, 150], [1, 0.3, 170], [1, 0.62, 90]] as const) {
    const by = base * y + rand(seed + y) * 60;
    line(c, `M${x + d * w * 0.3},${by + 34} q${d * L * 0.4},${-14} ${d * L},${-60}`, dim(col, 0.08), w * 0.3);
    for (let k = 0; k < 10; k++) foliage(c, x + d * (L * 0.5 + rand(seed + k) * L * 0.8), by - 44 + (rand(seed + k * 3) - 0.5) * 62, 20 + rand(k + seed) * 24, leaf, seed + k);
  }
  const g = c.createLinearGradient(x - w * 0.7, 0, x + w * 0.7, 0);
  g.addColorStop(0, css(dim(col, 0.25))); g.addColorStop(0.3, css(lit(col, 0.12))); g.addColorStop(1, css(dim(col, 0.4)));
  c.fillStyle = g;
  c.fill(p);
  c.save();
  c.clip(p);
  for (let i = 0; i < 26; i++) { const lx = x + (rand(seed + i) - 0.5) * w * 1.2, y = rand(seed + i * 3) * base; line(c, `M${lx},${y} q${(rand(i) - 0.5) * 12},50 0,${70 + rand(i) * 90}`, dim(col, 0.45), 1.5 + rand(i + 2) * 3, 0.4); }
  c.restore();
}
function bush(c: Ctx, x: number, y: number, r: number, col: number, seed: number) {
  for (let k = 0; k < 7; k++) foliage(c, x + (rand(seed + k) - 0.5) * r * 2.4, y - rand(seed + k * 3) * r * 0.5, r * (0.45 + rand(k + seed) * 0.35), col, seed + k);
}

export type Woods = 'pine' | 'deep' | 'canopy';
export const woodsOf = (t: Theme): Woods => (t.sun === 0xffecc0 || t.sun === 0xe9f5cf ? 'deep' : t.sun === 0xfff0c0 ? 'canopy' : 'pine');

/** 森の1層。n は 0 が奥、1 が手前。y0 は、上へ継ぎ足した高さ */
export function paintWoods(c: Ctx, theme: Theme, n: number, x0: number, x1: number, y0: number) {
  const woods = woodsOf(theme), col = n ? theme.near : theme.mid, base = (n ? 505 : 462) + y0, fog = mix(theme.sky[1], theme.far, 0.45);
  const across = (step: number, pad: number, f: (x: number, i: number) => void) => { for (let i = Math.floor((x0 - pad) / step); i * step < x1 + pad; i++) f(i * step, i); };
  const leaf = mix(col, theme.grass, 0.2);
  if (n === 0) across(46, 90, (x, i) => conifer(c, x + rand(i) * 30, base - 14, 130 + rand(i * 3) * 90, mix(col, fog, 0.48), i + 500, fog));
  if (woods === 'canopy') across(n ? 150 : 105, 200, (x, i) => {
    const h = (n ? 150 : 200) + rand(i * 7) * 130, tx = x + rand(i) * 60;
    line(c, `M${tx},${base + 40} q${rand(i) * 20 - 10},${-h / 2} 0,${-h}`, dim(col, 0.35), n ? 17 : 11);
    for (let k = 0; k < 15; k++) foliage(c, tx + (rand(i * 9 + k) - 0.5) * 150, base - h + (rand(i + k * 5) - 0.5) * 96, 25 + rand(k + i) * 25, leaf, i + k * 2);
  });
  else across(n ? 124 : 82, 160, (x, i) => conifer(c, x + rand(i + n * 40) * 56, base + 34, (n ? 250 : 215) + rand(i * 2 + n * 9) * 150, mix(col, fog, rand(i + 7) * 0.14), i * 3 + n * 71, fog));
  if (woods === 'deep' && n) across(390, 320, (x, i) => giant(c, x + 120 + rand(i + 3) * 150, base + 20, 52 + rand(i) * 28, dim(col, 0.14), leaf, i * 11));
  across(n ? 74 : 62, 120, (x, i) => bush(c, x + rand(i + 1) * 40, base + 36, 30 + rand(i + 2) * 22, mix(leaf, dim(col, 0.2), 0.3), i * 5 + n));
  c.fillStyle = css(dim(leaf, 0.22));
  c.fillRect(x0, base + 34, x1 - x0, 400);
}

/** 描き終えた層に、上は光・下は霧の色を重ねて奥行きを出す */
export function air(c: Ctx, theme: Theme, n: number, x0: number, w: number, top: number, bottom: number) {
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const fog = mix(theme.sky[1], theme.sun, 0.3), k = theme.dark && theme.dark > 0.3 ? 0.12 : 1;
  c.fillStyle = vertical(c, top, bottom, [0, css(mix(theme.sky[0], theme.sun, 0.5), (n ? 0.05 : 0.13) * k)], [0.4, css(fog, 0)], [0.82, css(fog, (n ? 0.2 : 0.42) * k)], [1, css(fog, (n ? 0.3 : 0.6) * k)]);
  c.fillRect(x0, 0, w, bottom + 600);
  c.restore();
}

/** 画面の手前。光の筋、漂う粒、ふちの草、四隅の暗がり */
export class Ambience {
  private motes: { img: Phaser.GameObjects.Image; x: number; y: number; z: number; s: number }[] = [];
  private clock = Math.random() * 9000;
  private kind: 'pollen' | 'firefly' | 'ember' | 'spray';

  constructor(scene: Phaser.Scene, grid: Grid | undefined, private theme: Theme) {
    const key = 'baked-veil';
    const veil = scene.textures.createCanvas(key, 320, 180)!, c = veil.context;
    const g = c.createRadialGradient(160, 84, 74, 160, 90, 200), night = dim(theme.sky[0], 0.72);
    g.addColorStop(0, css(night, 0)); g.addColorStop(0.6, css(night, 0.13)); g.addColorStop(1, css(night, 0.62));
    c.fillStyle = g; c.fillRect(0, 0, 320, 180);
    c.fillStyle = vertical(c, 0, 40, [0, css(night, 0.34)], [1, css(night, 0)]); c.fillRect(0, 0, 320, 40);
    veil.refresh();
    scene.add.image(-20, -20, key).setOrigin(0).setDisplaySize(VIEW_W + 40, VIEW_H + 40).setScrollFactor(0).setDepth(47);

    const cave = !!theme.dark, outdoors = !cave && !theme.tower;
    this.kind = theme.lava ? 'ember' : theme.ruins || theme.peaks ? 'spray' : luma(theme.sky[0]) < 0.27 ? 'firefly' : 'pollen';
    if (outdoors) {
      scene.add.image(SUN.x, SUN.y, glowKey(scene)).setScale(6.4).setTint(theme.sun).setAlpha(0.13).setScrollFactor(0).setDepth(34).setBlendMode(Phaser.BlendModes.ADD);
      if (!theme.peaks) this.shafts(scene);
    }
    if (grid && kindOf(theme) === 'earth') this.fringe(scene, grid);
    const tint = { pollen: 0xfff0b8, firefly: 0xd8f59a, ember: 0xff9a4a, spray: 0xe6f6ff }[this.kind];
    for (let i = 0; i < (cave && !theme.lava ? 14 : 30); i++) {
      const z = 0.6 + Math.random() * 0.9, s = 2 + Math.random() * (this.kind === 'firefly' ? 6 : 4);
      const img = scene.add.image(0, 0, glowKey(scene)).setScale((s * z) / 64).setTint(tint).setDepth(z > 1.1 ? 33 : -5).setScrollFactor(0).setBlendMode(Phaser.BlendModes.ADD);
      this.motes.push({ img, x: Math.random() * (VIEW_W + 140), y: Math.random() * 640, z, s: Math.random() * 6.28 });
    }
  }

  /** 木もれ日 */
  private shafts(scene: Phaser.Scene) {
    if (!scene.textures.exists('shaft')) {
      const t = scene.textures.createCanvas('shaft', 128, 256)!, c = t.context;
      const g = c.createLinearGradient(0, 0, 128, 0);
      for (const [k, a] of [[0, 0], [0.3, 0.7], [0.5, 1], [0.72, 0.6], [1, 0]]) g.addColorStop(k, css(0xffffff, a));
      c.fillStyle = g; c.fillRect(0, 0, 128, 256);
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = vertical(c, 0, 256, [0, 'rgba(0,0,0,.2)'], [0.18, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,0)']); c.fillRect(0, 0, 128, 256);
      t.refresh();
    }
    const power = luma(this.theme.sky[0]) < 0.24 ? 0.06 : 0.13;
    for (let i = 0; i < 5; i++) {
      const img = scene.add.image(SUN.x - 40 + i * 34, SUN.y - 130, 'shaft').setOrigin(0.5, 0).setDisplaySize(60 + rand(i) * 90, 660).setAngle(38 - i * 17)
        .setTint(this.theme.sun).setAlpha(power).setScrollFactor(0).setDepth(i % 2 ? -15 : 33).setBlendMode(Phaser.BlendModes.ADD);
      scene.tweens.add({ targets: img, alpha: power * 0.3, duration: 3800 + i * 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
  }

  /** 画面のいちばん手前を流れる、影になった草 */
  private fringe(scene: Phaser.Scene, grid: Grid) {
    const f = 1.3, scale = 0.7, W = Math.ceil((grid.cols * TILE * f) * scale), col = dim(this.theme.near, 0.62), H = 84;
    for (let from = 0, n = 0; from < W; from += 1024, n++) {
      const key = `baked-fringe${n}`, t = scene.textures.createCanvas(key, Math.min(1024, W - from), Math.ceil(H * scale))!, c = t.context;
      c.translate(-from, 0);
      c.scale(scale, scale);
      for (let k = Math.floor(from / scale / 7) - 20; k * 7 < (from + 1024) / scale + 140; k++) {
        const clump = Math.max(0, Math.sin(k * 0.052) * 0.65 + Math.sin(k * 0.021 + 2) * 0.55), h = clump * (26 + rand(k) * 44);
        if (h < 6) continue;
        const x = k * 7 + rand(k + 5) * 8, b = (rand(k + 9) - 0.5) * 44;
        c.fillStyle = vertical(c, H - h, H, [0, css(lit(col, 0.06), 0.8)], [1, css(col, 0.96)]);
        c.beginPath(); c.moveTo(x - 6, H + 2); c.quadraticCurveTo(x - 1 + b * 0.2, H - h * 0.6, x + b, H - h); c.quadraticCurveTo(x + 5 + b * 0.35, H - h * 0.5, x + 6, H + 2); c.fill();
      }
      t.refresh();
      scene.add.image(from / scale, VIEW_H - H + 16, key).setOrigin(0).setScale(1 / scale).setScrollFactor(f, 0).setDepth(46);
    }
  }

  update(dt: number, camX: number, camY: number) {
    this.clock += dt;
    const t = this.clock / 1000, wrap = (v: number, n: number) => ((v % n) + n) % n;
    for (const m of this.motes) {
      const up = this.kind === 'ember' ? -34 : this.kind === 'spray' ? -7 : 6, side = this.kind === 'spray' ? -14 : -5;
      m.x += (side + Math.sin(t * 0.7 + m.s) * 14) * (dt / 1000) * m.z;
      m.y += (up + Math.cos(t * 0.9 + m.s * 2) * 12) * (dt / 1000) * m.z;
      const blink = this.kind === 'firefly' ? Math.max(0, Math.sin(t * 1.4 + m.s * 3)) : 0.55 + Math.sin(t * 1.1 + m.s) * 0.35;
      m.img.setPosition(wrap(m.x - camX * m.z, VIEW_W + 140) - 70, wrap(m.y - camY * m.z, 640) - 50).setAlpha(blink * (m.z > 1.1 ? 0.75 : 0.5));
    }
  }
}
function glowKey(scene: Phaser.Scene) {
  if (!scene.textures.exists('glow')) { const t = scene.textures.createCanvas('glow', 128, 128)!; glow(t.context, 64, 64, 64, 0xffffff, 1); t.refresh(); }
  return 'glow';
}
