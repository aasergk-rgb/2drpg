import type Phaser from 'phaser';
import type { Grid } from './areas';
import { BUG } from './config';
import { BUG_ART } from './foes';
import { type Blow, Enemy, type Target } from './enemy';
import { hasFloor } from './level';
import { Rig, halo, star } from './paint';
import { sound } from './sound';

/** 近づくと火がつき、しばらくして爆発する。斬って押し返せば、ほかの敵を巻きこめる */
export class Bug extends Enemy {
  readonly xp = BUG.xp;
  gold = BUG.gold;
  onBlast?: (x: number, y: number) => void;
  private lit = false;
  private pushed = 0;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, BUG.width, BUG.height, BUG.hp);
    this.rig = new Rig(scene, 'bug', BUG_ART, [['b0', 'leg'], ['b1', 'leg'], ['b2', 'leg'], 'fuse', 'head', 'shell', ['l0', 'leg'], ['l1', 'leg'], ['l2', 'leg']], 3.2);
    this.rig.root.setDepth(20);
    this.body.setGravityY(BUG.gravity).setMaxVelocityY(700);
  }

  get harmful() { return false; }

  protected onHit(b: Blow) {
    this.pushed = 420;
    this.body.setVelocity((b.knockX + 130) * b.dir, b.knockY - 60);
    if (!this.lit) this.light();
  }

  private light() {
    this.lit = true;
    this.timer = BUG.fuseMs;
    sound.fuse();
  }

  protected think(dt: number, target: Target) {
    const dx = target.x - this.x;
    const ground = this.body.blocked.down;
    this.pushed -= dt;
    const sees = !target.dead && Math.abs(dx) < BUG.sight && Math.abs(target.feet - this.feet) < 100;
    if (this.lit && this.timer <= 0) {
      const { x, y } = this;
      this.kill();
      this.onBlast?.(x, y);
      return;
    }
    if (this.pushed > 0) return;
    if (!this.lit && sees && Math.abs(dx) < 62) this.light();
    if (sees) this.facing = dx > 0 ? 1 : -1;
    const ahead = this.x + this.facing * 26;
    const stop = (this.facing > 0 ? this.body.blocked.right : this.body.blocked.left) || (ground && !hasFloor(this.grid, ahead, this.feet));
    if (stop && !sees) this.facing = this.facing > 0 ? -1 : 1;
    this.body.setVelocityX(stop ? 0 : this.facing * (this.lit ? 40 : sees ? BUG.walk : 34));
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1), r = this.rig!;
    const blink = this.lit && Math.sin(this.clock / (this.timer < 350 ? 22 : 55)) > 0;
    const swell = this.lit ? 1 + (1 - Math.max(0, this.timer) / BUG.fuseMs) * 0.25 : 1, beat = this.clock / 50;
    const y = -12 + Math.sin(beat * 2) * 0.6, shake = this.lit ? Math.sin(this.clock / 13) * 1.1 : 0;
    for (let i = 0; i < 3; i++) {
      const x = -10 + i * 9, s = Math.sin(beat + i * 2.1) * 22;
      r.put(`b${i}`, x + 3, -9, -s + 4).put(`l${i}`, x, -8, s - 6);
    }
    r.frame('shell', blink ? 'hot' : 'shell').put('shell', -2 + shake, y - (swell - 1) * 9, Math.sin(beat) * 1.6, swell, swell);
    r.put('head', 15 + (swell - 1) * 12, -10 + Math.sin(beat) * 0.8, this.lit ? -8 : 0).put('fuse', -5, y - 11 * swell, Math.sin(this.clock / 160) * 9);
    if (this.lit) {
      const fx = -11, fy = y - 21 * swell;
      halo(g, fx, fy, 15 + Math.sin(this.clock / 24) * 4, 0xffb040, 0.9);
      star(g, fx, fy, 4 + Math.sin(this.clock / 19) * 1.4);
      for (let i = 0; i < 4; i++) { const t = (this.clock / 260 + i / 4) % 1; g.fillStyle(0xffd872, 1 - t).fillCircle(fx - 4 * i * t + 5 * t, fy - 12 * t - i * 2 * t, 1.5 * (1 - t) + 0.3); }
    }
  }
}
