import Phaser from 'phaser';
import type { Rect } from './areas';
import { TILE } from './config';

const INK = 0x16242c;

/** 風の通り道。x・y は風の速さ。gust は吹いたりやんだりする風 */
export interface WindDef extends Rect { x?: number; y?: number; gust?: boolean; sway?: boolean }

const CYCLE = 4600, BLOW = 2700;

export class Wind {
  readonly area: Phaser.Geom.Rectangle;
  private clock = 0;
  private power = 0;
  constructor(private def: WindDef) {
    this.area = new Phaser.Geom.Rectangle(def.x0 * TILE, def.y0 * TILE, (def.x1 - def.x0 + 1) * TILE, (def.y1 - def.y0 + 1) * TILE);
  }
  /** 横風の向き。sway の風は、吹くたびに向きが変わる */
  private get dir() {
    const flip = this.def.sway && Math.floor((this.clock + 700) / CYCLE) % 2 ? -1 : 1;
    return Math.sign(this.def.x ?? 0) * flip;
  }
  update(dt: number) {
    this.clock += dt;
    const on = !this.def.gust || this.clock % CYCLE < BLOW;
    this.power += ((on ? 1 : 0) - this.power) * Math.min(1, dt / 260);
  }
  at(x: number, y: number) {
    if (!this.area.contains(x, y)) return undefined;
    return { x: this.dir * Math.abs(this.def.x ?? 0) * this.power, y: (this.def.y ?? 0) * this.power };
  }
  /** 吹きはじめる前から細い筋を流して、向きを知らせる */
  draw(g: Phaser.GameObjects.Graphics, view: Phaser.Geom.Rectangle) {
    const { area, def } = this;
    if (!Phaser.Geom.Intersects.RectangleToRectangle(area, view)) return;
    const up = !!def.y, sign = def.y ? Math.sign(def.y) : this.dir;
    const long = up ? area.height : area.width, wide = up ? area.width : area.height;
    const n = Math.min(70, Math.ceil((long * wide) / 15000) + 3);
    for (let i = 0; i < n; i++) {
      const r = Math.abs(Math.sin(i * 91.7) * 4375.5) % 1, speed = 0.26 + r * 0.24;
      const run = (this.clock * speed + r * 9000) % long;
      const a = sign > 0 ? run : long - run, b = ((i + 0.5) / n) * wide;
      const len = (26 + r * 60) * (0.35 + this.power * 0.65);
      const wave = Math.sin(this.clock / 260 + i) * 5;
      const x = area.x + (up ? b + wave : a), y = area.y + (up ? a : b + wave);
      if (!view.contains(x, y)) continue;
      const edge = Math.min(1, Math.min(run, long - run) / 70);
      g.lineStyle(2.5, 0xe8f6f4, (0.1 + this.power * 0.42) * edge);
      if (up) g.lineBetween(x, y, x, y - sign * len);
      else g.lineBetween(x, y, x - sign * len, y);
    }
  }
}

/** 乗ると崩れて、しばらくすると戻る足場 */
export class Crumble {
  gone = false;
  private wait = -1;
  private back = 0;
  private drop = 0;
  private g: Phaser.GameObjects.Graphics;
  constructor(scene: Phaser.Scene, readonly x0: number, readonly x1: number, readonly row: number) {
    this.g = scene.add.graphics().setDepth(11);
  }
  holds(x: number, feet: number) {
    return !this.gone && Math.abs(feet - this.row * TILE) < 3 && x > this.x0 * TILE - 10 && x < (this.x1 + 1) * TILE + 10;
  }
  /** 状態が変わったら 'break' か 'return' を返す */
  update(dt: number, stood: boolean): 'crack' | 'break' | 'return' | undefined {
    if (this.gone) {
      this.drop += dt;
      if ((this.back -= dt) > 0) return undefined;
      this.gone = false;
      return 'return';
    }
    if (this.wait < 0) {
      if (!stood) return undefined;
      this.wait = 520;
      return 'crack';
    }
    if ((this.wait -= dt) > 0) return undefined;
    this.wait = -1;
    this.gone = true;
    this.back = 2600;
    this.drop = 0;
    return 'break';
  }
  draw(clock: number) {
    const g = this.g.clear();
    const fall = this.gone ? this.drop * this.drop * 0.0006 : 0;
    const alpha = this.gone ? Math.max(0, 1 - this.drop / 500) + Math.max(0, 0.3 - this.back / 1500) : 1;
    if (alpha <= 0) return;
    const jitter = this.wait >= 0 ? Math.sin(clock / 13) * 2.2 : 0;
    const y = this.row * TILE + (alpha > 0.31 ? fall : 0);
    for (let x = this.x0; x <= this.x1; x++) {
      const px = x * TILE + jitter * (x % 2 ? 1 : -1);
      g.fillStyle(INK, alpha).fillRoundedRect(px - 1, y - 2, TILE + 2, 19, 5);
      g.fillStyle(0xb9ab93, alpha).fillRoundedRect(px + 1, y, TILE - 2, 14, 4);
      g.fillStyle(0xe0d4ba, alpha).fillRect(px + 3, y, TILE - 6, 4);
      g.lineStyle(2, INK, alpha).lineBetween(px + 10, y + 1, px + 16, y + 8).lineBetween(px + 16, y + 8, px + 12, y + 14);
    }
  }
}

/** 共鳴鎖で飛びつける、宙に吊られた金色の輪 */
export function drawRing(g: Phaser.GameObjects.Graphics, x: number, y: number, clock: number, known: boolean, aimed: boolean) {
  const r = 15 + (aimed ? Math.sin(clock / 90) * 2 + 2 : 0);
  if (known) g.fillStyle(0xffd872, aimed ? 0.34 : 0.13 + Math.sin(clock / 300 + x) * 0.05).fillCircle(x, y, aimed ? 36 : 29);
  g.lineStyle(9, INK).strokeCircle(x, y, r);
  g.lineStyle(5, known ? 0xf3bd4c : 0x9c8a62).strokeCircle(x, y, r);
  g.lineStyle(2, 0xfff0c0, known ? 0.9 : 0.4).beginPath().arc(x, y, r + 1, -2.6, -1.2).strokePath();
  if (aimed) {
    const s = 24 + Math.sin(clock / 120) * 3;
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      g.lineStyle(3, 0xfff3cf).lineBetween(x + dx * s, y + dy * s, x + dx * (s - 8), y + dy * s).lineBetween(x + dx * s, y + dy * s, x + dx * s, y + dy * (s - 8));
    }
  }
}

export function drawChain(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(d / 13));
  g.lineStyle(7, INK).lineBetween(x0, y0, x1, y1);
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
    g.fillStyle(i % 2 ? 0xffd872 : 0xfff0c0).fillCircle(x, y, i % 2 ? 4 : 3);
  }
}
