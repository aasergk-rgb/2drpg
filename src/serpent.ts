import Phaser from 'phaser';
import type { Grid } from './areas';
import { SERPENT } from './config';
import { type Blow, Enemy, INK, type Target } from './enemy';
import { sound } from './sound';
import type { Pool } from './water';

/** 水蛇。水の中を泳いで突っこむ。水が引くと、底で動けなくなる */
export class Serpent extends Enemy {
  readonly xp = SERPENT.xp;
  gold = SERPENT.gold;
  private mode: 'swim' | 'aim' | 'dash' | 'rest' | 'stun' = 'swim';
  private angle = 0;
  private trail: { x: number; y: number }[] = [];

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }, private pool: Pool) {
    super(scene, grid, home, SERPENT.width, SERPENT.height, SERPENT.hp);
    this.timer = 600 + Math.random() * 700;
  }
  get flies() { return true; }
  private get stranded() { return this.pool.bottom - this.pool.surface < 40; }
  get harmful() { return this.alive && this.mode !== 'stun' && !this.stranded; }

  protected onHit(b: Blow) {
    this.mode = 'stun';
    this.timer = b.kind === 'chain' ? 800 : 380;
    this.body.setVelocity(b.knockX * b.dir * 0.7, b.knockY * 0.5);
  }

  protected think(dt: number, target: Target) {
    const { pool } = this, v = this.body.velocity;
    const dx = target.x - this.x, dy = target.feet - 22 - this.y;
    const sees = !target.dead && pool.holds(target.x, target.feet - 8) && Math.hypot(dx, dy) < SERPENT.sight;
    const k = Math.min(1, dt / 160);
    const steer = (vx: number, vy: number) => this.body.setVelocity(v.x + (vx - v.x) * k, v.y + (vy - v.y) * k);
    if (this.mode === 'stun' || this.mode === 'rest') {
      steer(0, 0);
      if (this.timer <= 0) { this.mode = 'swim'; this.timer = SERPENT.restMs * 0.5; }
    } else if (this.mode === 'swim') {
      const gx = this.home.x + Math.sin(this.clock / 1500) * 110, gy = Math.max(this.home.y, pool.surface + 34) + Math.sin(this.clock / 480) * 14;
      const c = (n: number) => Phaser.Math.Clamp(n * 1.6, -105, 105);
      steer(c(gx - this.x), c(gy - this.y));
      if (Math.abs(v.x) > 14) this.facing = v.x > 0 ? 1 : -1;
      if (sees && this.timer <= 0) { this.mode = 'aim'; this.timer = SERPENT.telegraphMs; sound.fuse(); }
    } else if (this.mode === 'aim') {
      if (this.timer > 160) { this.angle = Math.atan2(dy, dx); this.facing = dx > 0 ? 1 : -1; }
      steer(-Math.cos(this.angle) * 46, -Math.sin(this.angle) * 46);
      if (this.timer <= 0) { this.mode = 'dash'; this.timer = SERPENT.dashMs; this.body.setVelocity(Math.cos(this.angle) * SERPENT.dash, Math.sin(this.angle) * SERPENT.dash); sound.splash(); }
    } else if (this.timer <= 0) { this.mode = 'rest'; this.timer = SERPENT.restMs * 0.6; }
    // 水と壁の外へは出られない
    const { x, y } = this;
    const top = pool.surface + 15, low = pool.bottom - 13;
    if (y < top || y > low) {
      this.box.y = Phaser.Math.Clamp(y, Math.min(top, low), low);
      if ((y < top && v.y < 0) || (y > low && v.y > 0)) this.body.setVelocityY(0);
    }
    const side = Math.sign(v.x);
    const wall = this.grid.at(x + side * 36, this.y) === 1 || x + side * 36 < pool.x0 || x + side * 36 > pool.x1;
    if (side && wall) this.body.setVelocityX(0);
    this.trail.unshift({ x: this.x, y: this.y });
    if (this.trail.length > 40) this.trail.pop();
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(1);
    const white = this.flash > 0, aim = this.mode === 'aim';
    const body = white ? 0xffffff : aim ? 0xc9705a : 0x4f9a8a, belly = white ? 0xffffff : 0xcfe8c8, f = this.facing;
    // 頭の通ったあとを胴がたどる。止まっているときは波打たせる
    const pts = Array.from({ length: 11 }, (_, i) => {
      const t = this.trail[Math.min(this.trail.length - 1, i * 3)] ?? { x: this.x, y: this.y };
      const lag = Math.hypot(t.x - this.x, t.y - this.y), need = i * 7.5, more = Math.max(0, need - lag);
      return { x: t.x - f * more - this.x, y: t.y - this.feet + Math.sin(this.clock / (this.stranded ? 60 : 150) - i * 0.75) * Math.min(7, i * 1.4) };
    });
    for (let i = 10; i >= 0; i--) g.fillStyle(INK).fillCircle(pts[i].x, pts[i].y, 12.5 - i * 0.85);
    for (let i = 10; i >= 0; i--) g.fillStyle(body).fillCircle(pts[i].x, pts[i].y, 10 - i * 0.8);
    for (let i = 8; i >= 1; i--) g.fillStyle(belly, 0.8).fillCircle(pts[i].x, pts[i].y + 4, 4.4 - i * 0.35);
    const { x, y } = pts[0];
    g.fillStyle(INK).fillTriangle(x - f * 5, y - 8, x - f * 20, y - 21, x - f * 14, y - 4);
    g.fillStyle(0xe8b95a).fillTriangle(x - f * 6, y - 8, x - f * 17, y - 17, x - f * 12, y - 5);
    this.blob(x + f * 7, y, 27, 20, body);
    g.fillStyle(INK).fillCircle(x + f * 11, y - 4, 3.6).fillStyle(aim ? 0xff7a4a : 0xffe08a).fillCircle(x + f * 11.5, y - 4, 2.1);
    if (aim) {
      const a = this.angle;
      g.lineStyle(2.5, 0xff9a7a, 0.55).lineBetween(x + Math.cos(a) * 26, y + Math.sin(a) * 26, x + Math.cos(a) * 190, y + Math.sin(a) * 190);
    }
  }
}
