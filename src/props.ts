import Phaser from 'phaser';
import { TILE } from './config';
import type { Look } from './story';

const INK = 0x16242c;

/** 開くまで道をふさぐ扉。fog は、物語が進むと晴れる霧の壁 */
export class Gate {
  readonly box: Phaser.GameObjects.Zone;
  open: boolean;
  private g: Phaser.GameObjects.Graphics;
  private lift: number;
  private clock = 0;
  private h: number;

  constructor(scene: Phaser.Scene, readonly id: string, x: number, top: number, bottom: number, readonly fog: boolean, open: boolean) {
    this.h = (bottom - top + 1) * TILE;
    const cx = (x + 0.5) * TILE, y = top * TILE;
    this.box = scene.add.zone(cx, y + this.h / 2, TILE, this.h);
    scene.physics.add.existing(this.box, true);
    this.g = scene.add.graphics({ x: cx, y }).setDepth(fog ? 35 : 9);
    this.open = open;
    this.lift = open ? 1 : 0;
    this.sync();
  }

  set(open: boolean) { this.open = open; this.sync(); }
  private sync() { (this.box.body as Phaser.Physics.Arcade.StaticBody).enable = !this.open; }
  blocks(x: number, y: number) { return !this.open && this.box.getBounds().contains(x, y); }

  draw(dt: number) {
    this.clock += dt;
    this.lift += ((this.open ? 1 : 0) - this.lift) * Math.min(1, dt / 220);
    const g = this.g.clear();
    if (this.lift > 0.98) return;
    if (this.fog) {
      for (let i = 0; i < 16; i++) {
        const a = this.clock / 900 + i * 1.3;
        g.fillStyle(0xb9cdd3, 0.2 * (1 - this.lift)).fillEllipse(Math.cos(a) * 20, this.h - i * 34, 150, 74);
      }
      return;
    }
    const h = this.h * (1 - this.lift);
    g.fillStyle(INK).fillRect(-15, 0, 30, h);
    g.fillStyle(0x7d5b41).fillRect(-12, 0, 7, h - 3).fillRect(-3, 0, 7, h - 3).fillRect(6, 0, 7, h - 3);
    g.fillStyle(0xc99746);
    for (let y = 12; y < h - 6; y += 34) g.fillRect(-14, y, 28, 6);
  }
}

/** 響弾で鳴らす、手の届かない高さの小さな鐘 */
export class Chime {
  rung: boolean;
  private g: Phaser.GameObjects.Graphics;
  private swing = 0;
  private clock = 0;

  constructor(scene: Phaser.Scene, readonly x: number, readonly y: number, readonly gate: string, rung: boolean) {
    this.rung = rung;
    this.g = scene.add.graphics({ x, y }).setDepth(16);
  }
  get area() { return new Phaser.Geom.Rectangle(this.x - 18, this.y - 20, 36, 40); }
  ring() { this.rung = true; this.swing = 1; }
  reset() { this.rung = false; }

  draw(dt: number) {
    this.clock += dt;
    this.swing *= Math.exp(-dt / 800);
    const g = this.g.clear().setRotation(Math.sin(this.clock / 80) * this.swing * 0.6 + Math.sin(this.clock / 900) * 0.04);
    g.fillStyle(0xffd872, this.rung ? 0.1 : 0.16 + Math.sin(this.clock / 260) * 0.08).fillCircle(0, 0, 30);
    g.lineStyle(3, INK).strokeCircle(0, -19, 5);
    const bell = (k: number) => [
      { x: -5 - k, y: -14 - k }, { x: 5 + k, y: -14 - k }, { x: 9 + k, y: 2 }, { x: 15 + k, y: 11 }, { x: 15 + k, y: 13 + k },
      { x: -15 - k, y: 13 + k }, { x: -15 - k, y: 11 }, { x: -9 - k, y: 2 },
    ];
    if (this.gate.startsWith('tide:')) {
      // 水門の鐘。下に水のしるしがついている
      g.lineStyle(7, INK).lineBetween(-22, 26, 22, 26).lineStyle(3.5, 0x6fd0dc).beginPath();
      for (let x = -20; x <= 20; x += 4) g[x === -20 ? 'moveTo' : 'lineTo'](x, 26 + Math.sin(x / 4 + this.clock / 200) * 2);
      g.strokePath();
    }
    g.fillStyle(INK).fillCircle(0, 16, 5).fillPoints(bell(2.4), true);
    g.fillStyle(this.rung ? 0xa98a55 : 0xf3bd4c).fillPoints(bell(0), true);
    g.fillStyle(0xfff0c0, 0.6).fillRect(-5, -9, 3, 15);
  }
}

export class Mushroom {
  private g: Phaser.GameObjects.Graphics;
  private press = 0;
  private clock = 0;
  constructor(scene: Phaser.Scene, readonly x: number, readonly y: number) {
    this.g = scene.add.graphics({ x, y }).setDepth(14);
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
    const g = this.g.clear().setScale(2 - s, s);
    g.fillStyle(INK).fillRect(-10, -20, 20, 20);
    g.fillStyle(0xeadfc6).fillRect(-7.5, -20, 15, 18);
    const cap = (k: number) => {
      const pts = [];
      for (let i = 0; i <= 18; i++) {
        const t = Math.PI * (1 + i / 18);
        pts.push({ x: Math.cos(t) * (31 + k), y: -15 + k * 0.6 + Math.sin(t) * (19 + k * 1.5) });
      }
      return pts;
    };
    g.fillStyle(INK).fillPoints(cap(2.5), true);
    g.fillStyle(0xd8705a).fillPoints(cap(0), true);
    g.fillStyle(0xf8e8d0).fillEllipse(-14, -22, 10, 6).fillEllipse(3, -28, 13, 7).fillEllipse(18, -21, 8, 5);
  }
}

/** 宝箱・遺声・祠の光 */
export class Item {
  taken: boolean;
  private g: Phaser.GameObjects.Graphics;
  private clock = Math.random() * 1000;
  constructor(scene: Phaser.Scene, readonly id: string, readonly x: number, readonly y: number, taken: boolean) {
    this.taken = taken;
    this.g = scene.add.graphics({ x, y }).setDepth(18);
  }
  get chest() { return /^(heart|xp|gold|own):/.test(this.id); }
  touches(x: number, feet: number) { return !this.taken && Math.abs(x - this.x) < 26 && Math.abs(feet - this.y) < 46; }
  draw(dt: number) {
    this.clock += dt;
    const g = this.g.clear();
    if (this.chest) {
      const lid = this.taken ? -12 : 0;
      if (!this.taken) g.fillStyle(0xffd872, 0.12 + Math.sin(this.clock / 300) * 0.05).fillCircle(0, -14, 32);
      g.fillStyle(INK).fillRect(-19, -19, 38, 19).fillRoundedRect(-19, -30 + lid, 38, 14, 5);
      g.fillStyle(0x8a5a3a).fillRect(-16.5, -17, 33, 15);
      g.fillStyle(0xa87146).fillRoundedRect(-16.5, -27.5 + lid, 33, 10, 4);
      g.fillStyle(0xe5ab3d).fillRect(-4, -21, 8, 10);
      if (this.taken) g.fillStyle(INK).fillRect(-16, -21, 32, 5);
      return;
    }
    if (this.taken) return;
    const y = -30 + Math.sin(this.clock / 420) * 5;
    const color = ['resonance', 'quake', 'boots', 'chain', 'silence'].includes(this.id) ? 0xffd872 : 0xc4e4ee;
    g.fillStyle(color, 0.16).fillCircle(0, y, 27 + Math.sin(this.clock / 230) * 3);
    g.fillStyle(color, 0.4).fillCircle(0, y, 14);
    g.fillStyle(0xffffff).fillCircle(0, y, 6.5);
    for (let i = 0; i < 4; i++) {
      const a = this.clock / 600 + i * 1.57;
      g.fillStyle(color, 0.9).fillCircle(Math.cos(a) * 20, y + Math.sin(a) * 9, 2.4);
    }
  }
}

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
    g.lineStyle(2, INK).lineBetween(-6, -13, 0, -2).lineBetween(0, -2, -5, 10).lineBetween(0, -2, 11, 3);
  }
}

export function drawCart(g: Phaser.GameObjects.Graphics, x: number, y: number, clock: number, moving: boolean) {
  const j = moving ? Math.sin(clock / 28) * 1.2 : 0;
  const p = (dx: number, dy: number) => ({ x: x + dx, y: y + dy + j });
  g.fillStyle(INK).fillPoints([p(-31, -31), p(31, -31), p(24, -7), p(-24, -7)], true);
  g.fillStyle(0x8a6248).fillPoints([p(-27, -28), p(27, -28), p(21.5, -10), p(-21.5, -10)], true);
  g.fillStyle(0xc99746).fillRect(x - 29, y - 31 + j, 58, 5);
  for (const w of [-14, 14]) {
    g.fillStyle(INK).fillCircle(x + w, y - 8, 9).fillStyle(0xaab4b8).fillCircle(x + w, y - 8, 6).fillStyle(INK);
    const a = moving ? clock / 40 : 0;
    g.lineStyle(2, INK).lineBetween(x + w - Math.cos(a) * 6, y - 8 - Math.sin(a) * 6, x + w + Math.cos(a) * 6, y - 8 + Math.sin(a) * 6);
  }
}

export function drawPerson(g: Phaser.GameObjects.Graphics, look: Look, clock: number, facing: number) {
  const s = look.small ? 0.76 : 1.06;
  g.clear().setScale(s * facing, s);
  const b = Math.sin(clock / 500) * 0.8;
  const body = (k: number) => (look.robe || look.hood
    ? [{ x: -7 - k, y: -34 - k + b }, { x: 7 + k, y: -34 - k + b }, { x: 13 + k, y: k * 0.3 }, { x: -13 - k, y: k * 0.3 }]
    : [{ x: -7 - k, y: -33 - k + b }, { x: 7 + k, y: -33 - k + b }, { x: 8 + k, y: -13 }, { x: -8 - k, y: -13 }]);
  if (!look.robe && !look.hood) {
    g.fillStyle(INK).fillRect(-8, -15, 7, 15).fillRect(1, -15, 7, 15);
    g.fillStyle(0x5d4a45).fillRect(-6, -14, 4, 12).fillRect(3, -14, 4, 12);
  }
  if (look.hood) {
    g.fillStyle(INK).fillEllipse(-14, -23 + b, 23, 29);
    g.fillStyle(0xb98a56).fillEllipse(-14, -23 + b, 19, 25);
  }
  g.fillStyle(INK).fillPoints(body(2.2), true);
  g.fillStyle(look.cloth).fillPoints(body(0), true);
  g.fillStyle(look.accent).fillRect(-7, -20 + b, 15, 4).fillTriangle(-1, -33 + b, 7, -33 + b, 4, -25 + b);
  g.fillStyle(INK).fillEllipse(8, -20 + b, 9, 9);
  g.fillStyle(0xf3c9a0).fillEllipse(8, -20 + b, 6, 6);
  const y = -43 + b;
  g.fillStyle(INK).fillCircle(0, y, 11.8);
  g.fillStyle(0xf3c9a0).fillCircle(0, y, 9.6);
  g.fillStyle(look.hood ? look.cloth : look.hair).fillPoints([
    { x: 9, y: y - 4 }, { x: 2, y: y - 3 }, { x: -2, y: y + 1 }, { x: -3, y: y + 9 }, { x: -11, y: y + 11 }, { x: -13, y: y - 2 },
    { x: -9, y: y - 10 }, { x: 0, y: y - 13 }, { x: 8, y: y - 10 },
  ], true);
  if (look.beard) g.fillStyle(INK).fillTriangle(-6, y + 4, 11, y + 4, 4, y + 21).fillStyle(look.hair).fillTriangle(-4, y + 5, 9, y + 5, 3.5, y + 18);
  g.fillStyle(INK).fillEllipse(5, y + 1, 3, clock % 3700 < 110 ? 1 : 4.6);
}
