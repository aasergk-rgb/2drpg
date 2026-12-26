import type Phaser from 'phaser';
import type { Grid } from './areas';
import { BAT } from './config';
import { type Blow, Enemy, INK, type Target } from './enemy';
import { sound } from './sound';

/** 空中に留まり、合図のあとに弧を描いて急降下する */
export class Bat extends Enemy {
  readonly xp = BAT.xp;
  private mode: 'hover' | 'telegraph' | 'dive' | 'stun' = 'hover';
  private dive = { vx: 0, vy: 0 };

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, BAT.width, BAT.height, BAT.hp);
    this.timer = 300 + Math.random() * 500;
  }

  get flies() { return true; }
  get harmful() { return this.alive && this.mode !== 'stun'; }

  protected onHit(b: Blow) {
    this.mode = 'stun';
    this.timer = 340;
    this.body.setVelocity(b.knockX * b.dir * 1.2, b.knockY * 0.6);
  }

  protected think(dt: number, target: Target) {
    const dx = target.x - this.x, dy = target.feet - 24 - this.y;
    const v = this.body.velocity;
    if (this.mode === 'hover') {
      const gx = this.home.x + Math.sin(this.clock / 900) * 46, gy = this.home.y + Math.sin(this.clock / 420) * 12;
      const k = Math.min(1, dt / 160);
      this.body.setVelocity(v.x + ((gx - this.x) * 2.2 - v.x) * k, v.y + ((gy - this.y) * 2.2 - v.y) * k);
      if (Math.abs(v.x) > 6) this.facing = v.x > 0 ? 1 : -1;
      if (this.timer <= 0 && !target.dead && Math.hypot(dx, dy) < BAT.sight) {
        this.mode = 'telegraph';
        this.timer = BAT.telegraphMs;
        this.facing = dx > 0 ? 1 : -1;
      }
    } else if (this.mode === 'telegraph') {
      this.body.setVelocity(-this.facing * 26, -34);
      if (this.timer <= 0) {
        const s = BAT.diveMs / 1000;
        const reach = Math.max(-260, Math.min(260, dx * 1.7));
        this.dive = { vx: reach / s, vy: Math.max(-240, Math.min(460, (dy / s) * 1.6)) };
        this.mode = 'dive';
        this.timer = BAT.diveMs;
        sound.leap();
      }
    } else if (this.mode === 'dive') {
      // 前半で下り、後半で上がる
      const t = 1 - this.timer / BAT.diveMs;
      this.body.setVelocity(this.dive.vx, this.dive.vy * Math.cos(t * Math.PI) * 1.55);
      if (this.timer <= 0) this.rest();
    } else if (this.timer <= 0) this.rest();
  }

  private rest() {
    this.mode = 'hover';
    this.timer = BAT.restMs;
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const white = this.flash > 0, angry = this.mode === 'telegraph' || this.mode === 'dive';
    const body = white ? 0xffffff : angry ? 0x9a6d95 : 0x5f6d8c;
    const wing = white ? 0xffffff : angry ? 0x7a4f7c : 0x465273;
    const flap = Math.sin(this.clock / (angry ? 38 : 70)) * 13;
    for (const side of [-1, 1]) {
      const pts = (k: number) => [
        { x: side * 5, y: -17 - k }, { x: side * (21 + k), y: -21 - flap - k }, { x: side * (33 + k * 1.4), y: -10 - flap * 1.2 },
        { x: side * 22, y: -8 - flap * 0.4 + k }, { x: side * 14, y: -4 + k }, { x: side * 5, y: -8 + k },
      ];
      g.fillStyle(INK).fillPoints(pts(2.4), true);
      g.fillStyle(wing).fillPoints(pts(0), true);
    }
    g.fillStyle(INK).fillTriangle(-9, -18, -6, -31, 0, -20).fillTriangle(0, -20, 7, -31, 10, -18);
    this.blob(0, -12, 20, 19, body);
    g.fillStyle(angry ? 0xffd05a : 0xf4f0dc).fillCircle(2, -14, 3).fillCircle(8, -14, 3);
    g.fillStyle(INK).fillCircle(3, -14, 1.4).fillCircle(9, -14, 1.4);
    g.fillStyle(0xffffff).fillTriangle(2, -7, 5, -7, 3.5, -3).fillTriangle(6, -7, 9, -7, 7.5, -3);
  }
}
