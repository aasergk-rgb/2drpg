import Phaser from 'phaser';
import { bellArt } from './bell';
import { TILE } from './config';
import { INK, type Parts, Rig, css, dim, glow, halo, lightImage, line, lit, oval, rrect, shape, texture } from './paint';

/** 開くまで道をふさぐ扉。fog は、物語が進むと晴れる霧の壁 */
export class Gate {
  readonly box: Phaser.GameObjects.Zone;
  open: boolean;
  private g: Phaser.GameObjects.Graphics;
  private lift: number;
  private clock = 0;
  private h: number;
  private puffs: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene, readonly id: string, x: number, top: number, bottom: number, readonly fog: boolean, open: boolean) {
    this.h = (bottom - top + 1) * TILE;
    const cx = (x + 0.5) * TILE, y = top * TILE;
    this.box = scene.add.zone(cx, y + this.h / 2, TILE, this.h);
    scene.physics.add.existing(this.box, true);
    // 地形や洞窟の壁、大樹の絵(10〜11)より手前に置く。奥だと、閉じていても見えない
    this.g = scene.add.graphics({ x: cx, y }).setDepth(fog ? 35 : 11.5);
    this.open = open;
    this.lift = open ? 1 : 0;
    if (fog && !open) {
      const key = texture(scene, 'puff', 96, 96, 1, (c) => glow(c, 48, 48, 48, 0xc6d6de, 1));
      for (let i = 0; i * 40 < this.h + 40; i++) this.puffs.push(scene.add.image(cx, y, key).setScale(2 + (i % 3) * 0.35, 1.3).setDepth(35).setFlipX(i % 2 === 0));
    }
    this.sync();
  }

  set(open: boolean) { this.open = open; this.sync(); }
  private sync() { (this.box.body as Phaser.Physics.Arcade.StaticBody).enable = !this.open; }
  blocks(x: number, y: number) { return !this.open && this.box.getBounds().contains(x, y); }

  draw(dt: number) {
    this.clock += dt;
    this.lift += ((this.open ? 1 : 0) - this.lift) * Math.min(1, dt / 220);
    const g = this.g.clear();
    if (this.lift > 0.98) { this.puffs.forEach((p) => p.setVisible(false)); return; }
    this.puffs.forEach((p) => p.setVisible(true));
    if (this.fog) {
      this.puffs.forEach((p, i) => {
        const a = this.clock / 900 + i * 1.3;
        p.setPosition(this.box.x + Math.cos(a) * 26, this.box.y + this.h / 2 - i * 40 + Math.sin(a * 0.7) * 10).setAlpha((0.62 + Math.sin(a) * 0.12) * (1 - this.lift));
      });
      return;
    }
    // 鉄の帯を打った木の扉
    const h = this.h * (1 - this.lift), wood = 0x80593a;
    g.fillStyle(0x140f18).fillRoundedRect(-15.5, -2, 31, h + 2, 2);
    for (const x of [-13, -4, 5]) {
      g.fillStyle(wood).fillRect(x, 0, 8, h - 2).fillStyle(lit(wood, 0.3)).fillRect(x, 0, 1.6, h - 2).fillStyle(dim(wood, 0.4)).fillRect(x + 6, 0, 2, h - 2);
    }
    for (let y = 12; y < h - 6; y += 34) {
      g.fillStyle(0x18141c).fillRect(-16, y - 1, 32, 9).fillStyle(0xb98a44).fillRect(-15, y, 30, 7).fillStyle(0xf3d08a).fillRect(-15, y, 30, 1.6).fillStyle(0x6d4a22).fillRect(-15, y + 5.4, 30, 1.6);
      for (const x of [-10, 0, 10]) g.fillStyle(0x5a3c1c).fillCircle(x, y + 3.8, 1.9).fillStyle(0xffe6ac).fillCircle(x - 0.5, y + 3.2, 0.9);
    }
  }
}

/** 響弾で鳴らす、手の届かない高さの小さな鐘 */
export class Chime {
  rung: boolean;
  private g: Phaser.GameObjects.Graphics;
  private rig: Rig;
  private light: Phaser.GameObjects.Image;
  private swing = 0;
  private clock = 0;

  constructor(scene: Phaser.Scene, readonly x: number, readonly y: number, readonly gate: string, rung: boolean) {
    this.rung = rung;
    this.light = lightImage(scene, x, y, 54, 0xffc858, 0.3, 15);
    this.rig = new Rig(scene, 'chime', CHIME, ['off'], 4);
    this.rig.root.setPosition(x, y - 18).setDepth(16);
    this.g = scene.add.graphics({ x, y }).setDepth(16);
  }
  get area() { return new Phaser.Geom.Rectangle(this.x - 18, this.y - 20, 36, 40); }
  ring() { this.rung = true; this.swing = 1; }
  reset() { this.rung = false; }

  draw(dt: number) {
    this.clock += dt;
    this.swing *= Math.exp(-dt / 800);
    const angle = Math.sin(this.clock / 80) * this.swing * 0.6 + Math.sin(this.clock / 900) * 0.05;
    this.rig.frame('off', this.rung ? 'off' : 'on').put('off', 0, 0, Phaser.Math.RadToDeg(angle));
    this.light.setAlpha((this.rung ? 0.08 : 0.4 + Math.sin(this.clock / 260) * 0.14) + this.swing * 0.5);
    const g = this.g.clear().setRotation(angle);
    if (this.gate.startsWith('tide:')) {
      // 水門の鐘。下に水のしるしがついている
      g.lineStyle(7, INK).lineBetween(-22, 26, 22, 26).lineStyle(3.5, 0x6fd0dc).beginPath();
      for (let x = -20; x <= 20; x += 4) g[x === -20 ? 'moveTo' : 'lineTo'](x, 26 + Math.sin(x / 4 + this.clock / 200) * 2);
      g.strokePath();
    }
  }
}
const chimeArt = (col: number, on: boolean): Parts[string] => ({ box: [-20, -12, 20, 40], draw: (c) => {
  line(c, 'M0,-10 V0', 0x5a4a50, 1.6);
  c.scale(0.82, 0.82);
  shape(c, oval(0, 39, 4), 0xa8762c, { rim: 0.9 });
  bellArt(c, col, on);
} });
const CHIME: Parts = { on: chimeArt(0xf2b844, true), off: chimeArt(0x9a7c4e, false) };

const SHROOM: Parts = {
  stem: { box: [-15, -24, 15, 4], draw: (c) => {
    shape(c, 'M-7,-22 C-6,-12 -9,-5 -11,1 C-5,3 5,3 11,1 C9,-5 6,-12 7,-22Z', 0xeadbc0, { rim: 1.8, grad: [-24, 6] });
    shape(c, 'M-10,-17 C-5,-13 5,-13 10,-17 L8,-21 L-8,-21Z', 0xf6ead2, { rim: 0.8, ink: 0.6 });
  } },
  cap: { box: [-38, -26, 38, 12], draw: (c) => {
    shape(c, 'M-33,3 C-20,9 20,9 33,3 C30,0 -30,0 -33,3Z', 0xc9a98c, { rim: 0.8 });
    for (let i = -7; i <= 7; i++) line(c, `M${i * 1.4},2 L${i * 4.1},6`, 0x7d5a48, 0.6, 0.7);
    shape(c, 'M-34,3 C-35,-10 -20,-22 0,-22 C20,-22 35,-10 34,3 C20,-1.6 -20,-1.6 -34,3Z', 0xd8503e, { rim: 2.6, ink: 1, grad: [-24, 8], light: 0.6 });
    for (const [x, y, rx, ry, r] of [[-17, -9, 6.4, 4.4, -0.5], [1, -14, 7.4, 4.6, 0], [18, -8, 5, 3.6, 0.5], [-28, -1.6, 3, 2.2, -0.8], [8, -5, 3, 2, 0], [-6, -4.6, 2.4, 1.6, 0], [28, -2, 2.6, 2, 0.8]]) shape(c, oval(x, y, rx, ry, r), 0xffeed6, { rim: 0.8, ink: 0, light: 0.6, dark: 0.3 });
    c.fillStyle = css(0xffffff, 0.4); c.fill(oval(-13, -17, 8, 2, -0.4));
  } },
};
export class Mushroom {
  private rig: Rig;
  private press = 0;
  private clock = 0;
  constructor(scene: Phaser.Scene, readonly x: number, readonly y: number) {
    this.rig = new Rig(scene, 'shroom', SHROOM, ['stem', 'cap']);
    this.rig.root.setPosition(x, y).setDepth(14);
  }
  /** 上から踏んだか */
  touches(x: number, feet: number) {
    return Math.abs(x - this.x) < 34 && feet > this.y - 32 && feet < this.y + 4;
  }
  spring() { this.press = 1; this.clock = 0; }
  draw(dt: number) {
    this.clock += dt;
    this.press *= Math.exp(-dt / 260);
    const s = 1 - Math.cos(this.clock / 45) * this.press * 0.4;
    this.rig.root.setScale(2 - s, s);
    this.rig.put('stem', 0, 0).put('cap', 0, -16, Math.sin(this.clock / 700 + this.x) * 1.4);
  }
}

/** 宝箱・遺声・祠の光 */
export class Item {
  taken: boolean;
  private g: Phaser.GameObjects.Graphics;
  private box?: Rig;
  private light: Phaser.GameObjects.Image;
  private clock = Math.random() * 1000;
  constructor(scene: Phaser.Scene, readonly id: string, readonly x: number, readonly y: number, taken: boolean) {
    this.taken = taken;
    this.g = scene.add.graphics({ x, y }).setDepth(18);
    if (this.chest) {
      this.box = new Rig(scene, 'chest', CHEST, ['back', 'lid', 'base'], 3);
      this.box.root.setPosition(x, y).setDepth(17);
    }
    this.light = lightImage(scene, x, y - (this.chest ? 16 : 30), this.chest ? 58 : 62, this.chest ? 0xffc458 : this.color, 0.3, 16);
  }
  get chest() { return /^(heart|xp|gold|own):/.test(this.id); }
  touches(x: number, feet: number) { return !this.taken && Math.abs(x - this.x) < 26 && Math.abs(feet - this.y) < 46; }
  draw(dt: number) {
    this.clock += dt;
    const g = this.g.clear();
    if (this.box) {
      this.box.show('back', this.taken).put('lid', -17, -17.5, this.taken ? -62 : 0).put('base', 0, 0).put('back', 0, 0);
      this.light.setAlpha(this.taken ? 0 : 0.34 + Math.sin(this.clock / 300) * 0.1);
      return;
    }
    this.light.setVisible(!this.taken);
    if (this.taken) return;
    const y = -30 + Math.sin(this.clock / 420) * 5, { color } = this, r = 9 + Math.sin(this.clock / 230) * 0.6;
    this.light.setPosition(this.x, this.y + y).setAlpha(0.62 + Math.sin(this.clock / 230) * 0.12);
    // 結晶に閉じこめられた音の光
    const gem = (k: number) => [{ x: 0, y: y - r * 1.5 * k }, { x: r * 0.95 * k, y: y - r * 0.3 * k }, { x: r * 0.6 * k, y: y + r * k }, { x: 0, y: y + r * 1.5 * k }, { x: -r * 0.6 * k, y: y + r * k }, { x: -r * 0.95 * k, y: y - r * 0.3 * k }];
    g.fillStyle(dim(color, 0.6)).fillPoints(gem(1.12), true).fillStyle(color).fillPoints(gem(1), true);
    g.fillStyle(0xffffff, 0.85).fillTriangle(0, y - r * 1.5, -r * 0.95, y - r * 0.3, 0, y - r * 0.1);
    g.fillStyle(0xffffff, 0.45).fillTriangle(0, y - r * 1.5, r * 0.95, y - r * 0.3, 0, y - r * 0.1).fillStyle(dim(color, 0.35), 0.6).fillTriangle(0, y + r * 1.5, r * 0.95, y - r * 0.3, 0, y - r * 0.1);
    halo(g, 0, y, 7, 0xffffff, 0.6);
    for (let i = 0; i < 5; i++) {
      const a = this.clock / 600 + i * 1.257, k = 1 + Math.sin(a) * 0.35;
      g.fillStyle(lit(color, 0.5), 0.9).fillCircle(Math.cos(a) * 21, y + Math.sin(a) * 8, 1.7 * k);
    }
  }
  private get color() { return ['resonance', 'quake', 'boots', 'chain', 'silence'].includes(this.id) ? 0xffcf66 : 0x9fe2f2; }
}
const CHEST: Parts = {
  back: { box: [-20, -24, 20, 4], draw: (c) => { shape(c, rrect(-17, -22, 34, 10, 2), 0x2a1a18, { rim: 0 }); glow(c, 0, -18, 15, 0xffc458, 0.5, 5); } },
  base: { box: [-22, -21, 22, 3], draw: (c) => {
    const wood = 0x8f5c36, gold = 0xe2a840;
    shape(c, 'M-18,-18 L18,-18 L17,0 L-17,0Z', wood, { rim: 1.8, ink: 1, grad: [-19, 3] });
    line(c, 'M-17,-12 H17 M-17,-6 H17', dim(wood, 0.5), 0.8, 0.8);
    for (const x of [-17.6, 12]) shape(c, rrect(x, -18, 5.6, 18, 1), gold, { rim: 0.9, ink: 0.6 });
    shape(c, rrect(-19, -19, 38, 3.4, 1), gold, { rim: 0.8, ink: 0.6 });
    shape(c, 'M-4.6,-20 L4.6,-20 L4.6,-12 Q0,-8 -4.6,-12Z', gold, { rim: 1, ink: 0.7 });
    c.fillStyle = '#2a1712'; c.fill(oval(0, -15.4, 1.5)); c.fill(rrect(-0.7, -15, 1.4, 4, 0.5));
  } },
  // ふたは、左の奥のちょうつがいで開く
  lid: { box: [-4, -18, 39, 4], draw: (c) => {
    const wood = 0xa56c40, gold = 0xe2a840;
    shape(c, 'M-1,0 C-2,-9 4,-13.6 10,-14 L24,-14 C31,-13.6 36,-9 35,0Z', wood, { rim: 2, ink: 1, grad: [-15, 2] });
    line(c, 'M1,-6 H33 M5,-10.6 H29', dim(wood, 0.45), 0.8, 0.7);
    for (const x of [1, 27.6]) shape(c, `M${x},0 C${x},-7 ${x + 1},-12 ${x + 2.6},-13.4 L${x + 7},-13.6 C${x + 5.6},-10 ${x + 5.6},-6 ${x + 5.6},0Z`, gold, { rim: 0.9, ink: 0.6 });
    shape(c, rrect(-2, -2.4, 38, 3.4, 1), gold, { rim: 0.7, ink: 0.6 });
  } },
};

/** 頭上から落ちてくる岩。近づくと揺れて知らせる */
export class Rock {
  y: number;
  done = false;
  private vy = 0;
  private wait = -1;
  private rest = 0;
  private g: Phaser.GameObjects.Graphics;
  constructor(scene: Phaser.Scene, readonly x: number, readonly top: number, private once: boolean) {
    this.y = top + 14;
    this.g = scene.add.graphics().setDepth(19);
    if (once) this.wait = 620;
  }
  get falling() { return this.vy > 0; }
  remove() { this.done = true; this.g.clear(); }

  /** 床に当たって砕けたら true */
  update(dt: number, px: number, py: number, solid: (x: number, y: number) => boolean) {
    if (this.done) return false;
    if (this.rest > 0) { this.rest -= dt; return false; }
    if (this.vy > 0) {
      this.vy = Math.min(720, this.vy + dt * 1.5);
      this.y += (this.vy * dt) / 1000;
      if (!solid(this.x, this.y + 14)) return false;
      this.vy = 0;
      this.wait = -1;
      if (this.once) { this.done = true; this.g.destroy(); return true; }
      this.rest = 3200;
      this.g.clear();
      return true;
    }
    if (this.wait < 0 && Math.abs(px - this.x) < 74 && py > this.y && py - this.y < 420) this.wait = 430;
    if (this.wait >= 0 && (this.wait -= dt) <= 0) this.vy = 40;
    return false;
  }

  draw(clock: number, floor: number) {
    if (this.done || this.rest > 0) return;
    if (this.vy === 0 && this.wait < 0) this.y = this.top + 8;
    const shiver = this.vy === 0 && this.wait >= 0 ? Math.sin(clock / 14) * 2.5 : 0;
    const g = this.g.clear().setPosition(this.x + shiver, this.y);
    if (this.once && !this.falling) g.fillStyle(0xff6a3a, 0.3 + Math.sin(clock / 50) * 0.2).fillEllipse(0, floor - this.y - 3, 56, 11);
    g.fillStyle(INK).fillPoints([{ x: -18, y: -10 }, { x: -6, y: -17 }, { x: 13, y: -14 }, { x: 19, y: 0 }, { x: 8, y: 18 }, { x: -9, y: 16 }, { x: -20, y: 3 }], true);
    g.fillStyle(this.once ? 0xb0603c : 0x7c8088).fillPoints([{ x: -15, y: -8 }, { x: -5, y: -14 }, { x: 11, y: -11 }, { x: 16, y: 0 }, { x: 7, y: 15 }, { x: -7, y: 13 }, { x: -17, y: 2 }], true);
    const base = this.once ? 0xb0603c : 0x7c8088;
    g.fillStyle(lit(base, 0.35)).fillPoints([{ x: -15, y: -8 }, { x: -5, y: -14 }, { x: 11, y: -11 }, { x: 2, y: -5 }, { x: -9, y: -1 }], true).fillStyle(dim(base, 0.4)).fillPoints([{ x: 16, y: 0 }, { x: 7, y: 15 }, { x: -7, y: 13 }, { x: 4, y: 5 }], true);
    g.lineStyle(1.4, dim(base, 0.7)).lineBetween(-6, -13, 0, -2).lineBetween(0, -2, -5, 10).lineBetween(0, -2, 11, 3);
  }
}

export function drawCart(g: Phaser.GameObjects.Graphics, x: number, y: number, clock: number, moving: boolean) {
  const j = moving ? Math.sin(clock / 28) * 1.2 : 0;
  const p = (dx: number, dy: number) => ({ x: x + dx, y: y + dy + j });
  g.fillStyle(INK).fillPoints([p(-31, -31), p(31, -31), p(24, -7), p(-24, -7)], true);
  g.fillStyle(0x8a6248).fillPoints([p(-27, -28), p(27, -28), p(21.5, -10), p(-21.5, -10)], true);
  g.fillStyle(0xb08055).fillPoints([p(-27, -28), p(27, -28), p(26, -23), p(-26, -23)], true).fillStyle(0x5b3e30).fillPoints([p(-23, -14), p(23, -14), p(21.5, -10), p(-21.5, -10)], true);
  for (const k of [-13, 0, 13]) g.lineStyle(1.2, 0x4a3026).lineBetween(x + k, y - 26 + j, x + k * 0.85, y - 11 + j);
  g.fillStyle(0xc99746).fillRect(x - 29, y - 31 + j, 58, 5).fillStyle(0xf6dc9c).fillRect(x - 29, y - 31 + j, 58, 1.5);
  for (const w of [-14, 14]) {
    g.fillStyle(INK).fillCircle(x + w, y - 8, 9).fillStyle(0xaab4b8).fillCircle(x + w, y - 8, 6).fillStyle(INK);
    const a = moving ? clock / 40 : 0;
    g.lineStyle(2, INK).lineBetween(x + w - Math.cos(a) * 6, y - 8 - Math.sin(a) * 6, x + w + Math.cos(a) * 6, y - 8 + Math.sin(a) * 6);
  }
}

