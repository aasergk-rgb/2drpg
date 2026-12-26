import type Phaser from 'phaser';
import type { Grid } from './areas';
import { BUG } from './config';
import { type Blow, Enemy, INK, type Target } from './enemy';
import { hasFloor } from './level';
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
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const blink = this.lit && Math.sin(this.clock / (this.timer < 350 ? 22 : 55)) > 0;
    const shell = this.flash > 0 || blink ? 0xffe08a : 0xb5503c;
    const step = Math.sin(this.clock / 50) * 4;
    for (const [x, d] of [[-10, 1], [0, -1], [10, 1]]) {
      g.lineStyle(4, INK).lineBetween(x, -8, x + step * d, 0);
    }
    const swell = this.lit ? 1 + (1 - Math.max(0, this.timer) / BUG.fuseMs) * 0.25 : 1;
    this.blob(-2, -14, 32 * swell, 25 * swell, shell);
    g.lineStyle(2.5, INK).lineBetween(-2, -26 * swell, -2, -4);
    g.fillStyle(0x4a2a2a).fillCircle(-9, -17, 3).fillCircle(6, -18, 3).fillCircle(-8, -9, 2.4);
    this.blob(16, -11, 12, 12, 0x4a3b3a);
    g.fillStyle(0xffe08a).fillCircle(18, -12, 2.4);
    g.lineStyle(3, INK).lineBetween(-6, -26 * swell, -12, -36);
    if (this.lit) g.fillStyle(0xffd872).fillCircle(-12, -37, 4 + step * 0.5).fillStyle(0xffffff).fillCircle(-12, -37, 2);
  }
}
