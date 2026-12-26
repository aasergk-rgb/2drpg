import type Phaser from 'phaser';
import type { Grid } from './areas';
import { SLIME } from './config';
import { SLIME_ART } from './beasts';
import { type Blow, Enemy, type Target } from './enemy';
import { hasFloor } from './level';
import { Rig } from './paint';
import { sound } from './sound';

export class Slime extends Enemy {
  readonly xp = SLIME.xp;
  private mode: 'rest' | 'telegraph' | 'air' | 'stun' = 'rest';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, SLIME.width, SLIME.height, SLIME.hp);
    this.rig = new Rig(scene, 'slime', SLIME_ART, [['w1', 'wisp'], ['w2', 'wisp'], 'body', 'eyes'], 3.4);
    this.rig.root.setDepth(20);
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
    const angry = this.mode === 'telegraph', shiver = angry ? Math.sin(this.clock / 14) * 1.6 : 0;
    this.g.setPosition(this.x + shiver, this.feet).setScale(this.facing * (2 - this.squash), this.squash);
    const sway = Math.sin(this.clock / 300), v = this.body.velocity, r = this.rig!;
    r.frame('body', angry ? 'rage' : 'body').put('body', 0, 0, v.x * this.facing * 0.03);
    r.frame('eyes', angry ? 'glare' : 'eyes').put('eyes', 4 + Math.min(2, Math.abs(v.x) / 80), -12.5 - v.y * 0.006, 0, 1, !angry && this.clock % 2900 < 100 ? 0.15 : 1);
    // 頭からたなびく霧
    for (const [slot, k] of [['w1', 0], ['w2', 0.5]] as const) {
      const t = (this.clock / 1500 + k) % 1;
      r.put(slot, -2 - t * 9 + sway * 3 * t, -28 - t * 20, t * 90, 0.9 - t * 0.5, 0.9 - t * 0.5).fade(slot, Math.sin(t * Math.PI) * 0.85);
    }
  }
}
