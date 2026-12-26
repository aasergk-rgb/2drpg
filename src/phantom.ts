import Phaser from 'phaser';
import type { Rect } from './areas';
import { TILE } from './config';

const INK = 0x16242c;

/** 現れては消える、幻の足場。静寂の間は、そのままの姿で止まる */
export interface PhantomDef { x0: number; x1: number; row: number; on: number; off: number; phase?: number }

export class Phantom {
  solid = true;
  private time: number;
  constructor(readonly def: PhantomDef) { this.time = def.phase ?? 0; this.solid = this.time < def.on; }
  /** 状態が変わったら true を返す */
  update(dt: number) {
    this.time = (this.time + dt) % (this.def.on + this.def.off);
    const solid = this.time < this.def.on;
    if (solid === this.solid) return false;
    this.solid = solid;
    return true;
  }
  draw(g: Phaser.GameObjects.Graphics, clock: number, frozen: boolean) {
    const { x0, x1, row, on, off } = this.def;
    const left = on - this.time;
    // 消える前は点滅し、現れる前はうっすら見える
    const a = this.solid ? (left < 520 && !frozen ? 0.5 + Math.sin(clock / 38) * 0.35 : 1) : 0.1 + Math.max(0, 1 - (on + off - this.time) / 600) * 0.3;
    const x = x0 * TILE, y = row * TILE, w = (x1 - x0 + 1) * TILE;
    g.fillStyle(0xb9d6e6, a * 0.22).fillEllipse(x + w / 2, y + 12, w + 26, 44);
    if (this.solid) g.fillStyle(INK, a).fillRoundedRect(x - 2, y - 2, w + 4, 20, 6);
    g.fillStyle(frozen && this.solid ? 0xffe3a0 : 0xaecbe0, a).fillRoundedRect(x, y, w, 15, 5);
    g.fillStyle(0xeef8fb, a).fillRect(x + 4, y, w - 8, 4);
  }
}

/** 床から噴き上がる霧。触れると押し戻される。静寂の間だけ止まる */
export interface VentDef extends Rect { on?: number; off?: number; phase?: number }

export class Vent {
  readonly area: Phaser.Geom.Rectangle;
  private time: number;
  constructor(private def: VentDef) {
    this.time = def.phase ?? 0;
    this.area = new Phaser.Geom.Rectangle(def.x0 * TILE, def.y0 * TILE, (def.x1 - def.x0 + 1) * TILE, (def.y1 - def.y0 + 1) * TILE);
  }
  get active() { return !this.def.off || this.time < this.def.on!; }
  private get warning() { return !this.active && this.def.on! + this.def.off! - this.time < 550; }
  update(dt: number) { if (this.def.off) this.time = (this.time + dt) % (this.def.on! + this.def.off); }
  draw(g: Phaser.GameObjects.Graphics, clock: number, frozen: boolean) {
    const { x, y, width: w, height: h, bottom } = this.area;
    const n = Math.round(w / TILE);
    for (let i = 0; i < n; i++) {
      const cx = x + (i + 0.5) * TILE;
      g.fillStyle(INK).fillRoundedRect(cx - 13, bottom - 6, 26, 8, 3);
      g.fillStyle(0xb7a6d8, frozen ? 0.4 : 0.9).fillRect(cx - 9, bottom - 4, 18, 3);
    }
    if (this.warning) {
      for (let i = 0; i < n * 2; i++) g.fillStyle(0xd9ccf2, 0.6).fillCircle(x + (i + 0.5) * (w / n / 2), bottom - 8 - ((clock * 0.09 + i * 17) % 34), 3);
      return;
    }
    if (!this.active) return;
    if (frozen) { g.fillStyle(0xcfc3ea, 0.07).fillRect(x, y, w, h); return; }
    g.fillStyle(0xa898d2, 0.3).fillRect(x, y, w, h);
    for (let i = 0; i < n * 4; i++) {
      const rnd = Math.abs(Math.sin(i * 77.7) * 431.3) % 1;
      const cy = bottom - ((clock * (0.32 + rnd * 0.2) + rnd * h * 3) % h);
      const cx = x + ((i + 0.5) / (n * 4)) * w + Math.sin(clock / 120 + i) * 5;
      g.fillStyle(i % 3 ? 0xd9ccf2 : 0xf4effc, 0.55).fillEllipse(cx, cy, 15, Math.min(38, bottom - cy + 6));
    }
  }
}
