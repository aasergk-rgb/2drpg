import Phaser from 'phaser';
import type { Grid } from './areas';
import { SERPENT } from './config';
import { SERPENT_ART } from './foes';
import { type Blow, Enemy, type Target } from './enemy';
import { Rig } from './paint';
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
    this.rig = new Rig(scene, 'serpent', SERPENT_ART, [['tail', 'tail'], ...Array.from({ length: 11 }, (_, i) => [`s${10 - i}`, 'seg'] as [string, string]), ['f1', 'fin'], ['f2', 'fin'], ['f3', 'fin'], 'head'], 3.2);
    this.rig.root.setDepth(20);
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
    const g = this.g.setPosition(this.x, this.feet).setScale(1), r = this.rig!;
    const aim = this.mode === 'aim', hot = aim || this.mode === 'dash', f = this.facing;
    // 頭の通ったあとを胴がたどる。止まっているときは波打たせる
    const pts = Array.from({ length: 11 }, (_, i) => {
      const t = this.trail[Math.min(this.trail.length - 1, i * 3)] ?? { x: this.x, y: this.y };
      const lag = Math.hypot(t.x - this.x, t.y - this.y), need = i * 7.5, more = Math.max(0, need - lag);
      return { x: t.x - f * more - this.x, y: t.y - this.feet + Math.sin(this.clock / (this.stranded ? 60 : 150) - i * 0.75) * Math.min(7, i * 1.4) };
    });
    const size = (i: number) => 1.04 - i * 0.068;
    // 胴の輪郭。節のすき間も埋める
    for (let i = 10; i >= 0; i--) g.fillStyle(hot ? 0x4a2030 : 0x17353c).fillCircle(pts[i].x, pts[i].y, 10 * size(i) + 1.6);
    const deg = (i: number) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(10, i + 1)]; return Phaser.Math.RadToDeg(Math.atan2((a.y - b.y) * f, (a.x - b.x) * f)); };
    for (let i = 10; i >= 0; i--) r.frame(`s${i}`, hot ? 'hot' : 'seg').put(`s${i}`, pts[i].x, pts[i].y, Phaser.Math.Clamp(deg(i), -80, 80), f * size(i), size(i));
    r.put('tail', pts[10].x, pts[10].y, deg(10) + Math.sin(this.clock / 130) * 12, f * 0.9, 0.9);
    ([['f1', 2], ['f2', 4], ['f3', 6]] as const).forEach(([slot, i]) => r.put(slot, pts[i].x, pts[i].y - 7.6 * size(i), deg(i) + Math.sin(this.clock / 170 - i) * 7, f * size(i), size(i)));
    const { x, y } = pts[0], look = hot ? Phaser.Math.RadToDeg(Math.atan2(Math.sin(this.angle) * f, Math.cos(this.angle) * f)) : Math.sin(this.clock / 300) * 5;
    r.frame('head', hot ? 'rage' : 'head').put('head', x + f * 4, y, Phaser.Math.Clamp(look, -70, 70), f, 1);
    if (aim) {
      const a = this.angle;
      for (let i = 0; i < 7; i++) g.lineStyle(2.6, 0xff8a5a, 0.75 * (1 - i / 7)).lineBetween(x + Math.cos(a) * (28 + i * 24), y + Math.sin(a) * (28 + i * 24), x + Math.cos(a) * (44 + i * 24), y + Math.sin(a) * (44 + i * 24));
    }
  }
}
