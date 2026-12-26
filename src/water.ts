import Phaser from 'phaser';
import { TILE } from './config';

/** 水の溜まった場所。水門の鐘を鳴らすたびに、high と low の間で水面が動く */
export interface PoolDef { id: string; x0: number; x1: number; bottom: number; high: number; low: number; full: boolean }

export class Pool {
  readonly x0: number;
  readonly x1: number;
  readonly bottom: number;
  surface: number;
  private full: boolean;
  private clock = 0;
  constructor(readonly def: PoolDef, flipped: boolean) {
    this.x0 = def.x0 * TILE;
    this.x1 = (def.x1 + 1) * TILE;
    this.bottom = def.bottom * TILE;
    this.full = def.full !== flipped;
    this.surface = this.goal;
  }
  private get goal() { return (this.full ? this.def.high : this.def.low) * TILE; }
  get moving() { return Math.abs(this.surface - this.goal) > 1; }
  flip() { this.full = !this.full; return this.full; }
  spans(x: number) { return x > this.x0 && x < this.x1; }
  holds(x: number, y: number) { return this.spans(x) && y > this.surface && y < this.bottom + 4; }
  update(dt: number) {
    this.clock += dt;
    const d = this.goal - this.surface, step = dt * 0.2;
    this.surface = Math.abs(d) <= step ? this.goal : this.surface + Math.sign(d) * step;
  }
  draw(g: Phaser.GameObjects.Graphics, view: Phaser.Geom.Rectangle) {
    const l = Math.max(this.x0, view.x), r = Math.min(this.x1, view.right);
    const t = Math.max(this.surface, view.y), b = Math.min(this.bottom, view.bottom);
    if (l >= r || t >= b) return;
    g.fillStyle(0x2f7f93, 0.34).fillRect(l, t, r - l, b - t);
    if (this.surface >= view.y) {
      const w = (x: number) => Math.sin(x / 46 + this.clock / 520) * 2.4 + Math.sin(x / 19 - this.clock / 410) * 1.2;
      for (let x = l; x < r; x += 16) {
        const x2 = Math.min(r, x + 16);
        g.lineStyle(3, 0xd9f4f1, 0.75).lineBetween(x, this.surface + w(x), x2, this.surface + w(x2));
      }
      g.fillStyle(0xbfeceb, 0.14).fillRect(l, this.surface, r - l, 12);
    }
    // ゆっくり昇る泡
    const deep = this.bottom - this.surface;
    for (let i = 0; i < 16; i++) {
      const rnd = Math.abs(Math.sin(i * 57.3 + this.x0) * 951.7) % 1;
      const x = this.x0 + rnd * (this.x1 - this.x0) + Math.sin(this.clock / 700 + i) * 6;
      const y = this.bottom - ((this.clock * (0.02 + rnd * 0.03) + i * 137) % deep);
      if (view.contains(x, y)) g.lineStyle(1.5, 0xd9f4f1, 0.5).strokeCircle(x, y, 2 + (i % 3));
    }
  }
}
