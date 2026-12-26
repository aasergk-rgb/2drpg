import type Phaser from 'phaser';
import type { Grid } from './areas';
import { BAT } from './config';
import { BAT_ART } from './beasts';
import { type Blow, Enemy, type Target } from './enemy';
import { Rig } from './paint';
import { sound } from './sound';

/** 空中に留まり、合図のあとに弧を描いて急降下する */
export class Bat extends Enemy {
  readonly xp = BAT.xp;
  private mode: 'hover' | 'telegraph' | 'dive' | 'stun' = 'hover';
  private dive = { vx: 0, vy: 0 };

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, BAT.width, BAT.height, BAT.hp);
    this.rig = new Rig(scene, 'bat', BAT_ART, [['far', 'wing'], ['near', 'wing'], 'body'], 3.4);
    this.rig.root.setDepth(20);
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
    const angry = this.mode === 'telegraph' || this.mode === 'dive', dive = this.mode === 'dive';
    this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const beat = this.clock / (angry ? 42 : 78), flap = dive ? -0.35 + Math.sin(beat) * 0.25 : Math.sin(beat), y = -13 + (dive ? 0 : -Math.sin(beat - 0.6) * 2.4);
    const r = this.rig!, wing = angry ? 'wingRage' : 'wing', fold = 0.86 + Math.cos(beat) * 0.12;
    r.frame('near', wing).frame('far', wing);
    r.put('near', 4, y - 2, flap * 34 - 6, fold, 1).put('far', -4, y - 2, -flap * 34 + 6, -fold, 1);
    r.frame('body', angry ? 'rage' : 'body').put('body', 0, y, dive ? 16 : Math.sin(this.clock / 500) * 4);
  }
}
