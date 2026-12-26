import type Phaser from 'phaser';
import type { Grid } from './areas';
import { SLIME } from './config';
import { type Blow, Enemy, INK, type Target } from './enemy';
import { hasFloor } from './level';
import { sound } from './sound';

export class Slime extends Enemy {
  readonly xp = SLIME.xp;
  private mode: 'rest' | 'telegraph' | 'air' | 'stun' = 'rest';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, SLIME.width, SLIME.height, SLIME.hp);
    this.body.setGravityY(SLIME.gravity).setMaxVelocityY(700);
  }

  /** のけぞっている間は、触れても傷つかない */
  get harmful() { return this.alive && this.mode !== 'stun'; }

  protected onHit(b: Blow) {
    this.squash = 0.7;
    this.mode = 'stun';
    this.timer = SLIME.stunMs;
    this.body.setVelocity(b.knockX * b.dir, b.knockY);
  }

  protected think(dt: number, target: Target) {
    const ground = this.body.blocked.down;
    const dx = target.x - this.x;
    const sees = !target.dead && Math.abs(dx) < SLIME.sight && Math.abs(target.feet - this.feet) < 110;

    if (ground && this.mode !== 'air') this.body.setVelocityX(this.body.velocity.x * Math.exp(-dt / 90));

    if (this.mode === 'rest' && ground && this.timer <= 0) {
      if (sees) {
        this.facing = dx > 0 ? 1 : -1;
        this.mode = 'telegraph';
        this.timer = SLIME.telegraphMs;
      } else {
        if (Math.random() < 0.3) this.facing = this.facing > 0 ? -1 : 1;
        this.jump(SLIME.hopX, SLIME.hopY);
      }
    } else if (this.mode === 'telegraph' && this.timer <= 0) {
      this.jump(SLIME.leapX, SLIME.leapY);
      sound.leap();
    } else if (this.mode === 'air' && ground && this.timer <= 0) {
      this.squash = 0.65;
      this.body.setVelocityX(0);
      this.mode = 'rest';
      this.timer = SLIME.restMs * (0.8 + Math.random() * 0.5);
    } else if (this.mode === 'stun' && ground && this.timer <= 0) {
      this.mode = 'rest';
      this.timer = 180;
    }

    const goal = this.mode === 'telegraph' ? 0.68 : this.mode === 'air' ? 1.18 : 1 + Math.sin(this.clock / 260) * 0.05;
    this.squash += (goal - this.squash) * Math.min(1, dt / 70);
  }

  /** 着地点に床がなければ、反対を向くかその場で跳ねる */
  private jump(vx: number, vy: number) {
    const range = vx * ((2 * vy) / SLIME.gravity) + SLIME.width / 2;
    const safe = (d: number) => hasFloor(this.grid, this.x + range * d, this.feet) && hasFloor(this.grid, this.x + range * d * 0.5, this.feet);
    let speed = vx;
    if (!safe(this.facing)) {
      if (this.mode !== 'telegraph' && safe(-this.facing)) this.facing = this.facing > 0 ? -1 : 1;
      else speed = 0;
    }
    this.body.setVelocity(speed * this.facing, -vy);
    this.mode = 'air';
    this.timer = 80;
  }

  protected paint() {
    const g = this.g;
    const angry = this.mode === 'telegraph';
    const shiver = angry ? Math.sin(this.clock / 14) * 1.6 : 0;
    g.setPosition(this.x + shiver, this.feet).setScale(this.facing * (2 - this.squash), this.squash);
    const white = this.flash > 0;
    const main = white ? 0xffffff : angry ? 0xa88fb0 : 0x7f9fb3;
    const shape = (grow: number) => {
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i <= 20; i++) {
        const t = Math.PI + (i / 20) * Math.PI;
        pts.push({ x: Math.cos(t) * (20 + grow), y: Math.sin(t) * (29 + grow) - 3 });
      }
      pts.push({ x: 16 + grow, y: grow / 2 }, { x: -16 - grow, y: grow / 2 });
      return pts;
    };
    g.fillStyle(INK).fillPoints(shape(2.2), true);
    g.fillStyle(main).fillPoints(shape(0), true);
    if (!white) {
      g.fillStyle(0xffffff, 0.35).fillEllipse(-8, -21, 11, 7);
      g.fillStyle(0x45606f, 0.45).fillEllipse(0, -3, 30, 6);
      // 頭からたなびく霧
      const w = Math.sin(this.clock / 200) * 4;
      g.fillStyle(0xb9cdd3, 0.55).fillCircle(-3 + w, -36, 5).fillCircle(-8 + w * 1.6, -43, 3);
    }
    g.fillStyle(INK).fillEllipse(4, -14, 5, angry ? 4 : 8).fillEllipse(13, -14, 5, angry ? 4 : 8);
    if (angry) g.lineStyle(2.5, INK).lineBetween(-1, -21, 6, -18).lineBetween(17, -21, 11, -18);
  }
}
