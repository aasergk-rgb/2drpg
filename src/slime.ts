import Phaser from 'phaser';
import { SLIME, type Swing } from './config';
import { hasFloor } from './level';
import { sound } from './sound';

const INK = 0x16242c;
type State = 'rest' | 'telegraph' | 'air' | 'stun' | 'dead';

export class Slime {
  readonly box: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.Body;
  hp = SLIME.hp;
  private g: Phaser.GameObjects.Graphics;
  private state: State = 'rest';
  private timer = 400;
  private facing: 1 | -1 = -1;
  private flash = 0;
  private clock = Math.random() * 1000;
  private squash = 1;
  private showHp = 0;

  constructor(scene: Phaser.Scene, private home: { x: number; y: number }) {
    this.box = scene.add.zone(home.x, home.y - SLIME.height / 2, SLIME.width, SLIME.height);
    scene.physics.add.existing(this.box);
    this.body = this.box.body as Phaser.Physics.Arcade.Body;
    this.body.setGravityY(SLIME.gravity).setMaxVelocityY(700);
    this.g = scene.add.graphics().setDepth(20);
  }

  get x() { return this.box.x; }
  get y() { return this.box.y; }
  get feet() { return this.box.y + SLIME.height / 2; }
  get alive() { return this.state !== 'dead'; }
  /** のけぞっている間は、触れても傷つかない */
  get harmful() { return this.alive && this.state !== 'stun'; }

  respawn() {
    this.hp = SLIME.hp;
    this.state = 'rest';
    this.timer = 600;
    this.showHp = 0;
    this.body.enable = true;
    this.body.reset(this.home.x, this.home.y - SLIME.height / 2);
  }

  hit(swing: Swing, dir: number) {
    this.hp -= swing.damage;
    this.flash = 90;
    this.showHp = 2500;
    this.squash = 0.7;
    this.state = 'stun';
    this.timer = SLIME.stunMs;
    this.body.setVelocity(swing.knockX * dir, swing.knockY);
    if (this.hp <= 0) this.kill();
    return this.hp <= 0;
  }

  kill() {
    this.state = 'dead';
    this.body.setVelocity(0, 0);
    this.body.enable = false;
    this.g.clear();
  }

  update(dt: number, target: { x: number; feet: number; dead: boolean }) {
    if (!this.alive) return;
    this.clock += dt;
    this.timer -= dt;
    this.flash -= dt;
    this.showHp -= dt;
    const ground = this.body.blocked.down;
    const dx = target.x - this.x;
    const sees = !target.dead && Math.abs(dx) < SLIME.sight && Math.abs(target.feet - this.feet) < 110;

    if (ground && this.state !== 'air') this.body.setVelocityX(this.body.velocity.x * Math.exp(-dt / 90));

    if (this.state === 'rest' && ground && this.timer <= 0) {
      if (sees) {
        this.facing = dx > 0 ? 1 : -1;
        this.state = 'telegraph';
        this.timer = SLIME.telegraphMs;
      } else {
        if (Math.random() < 0.3) this.facing = this.facing > 0 ? -1 : 1;
        this.jump(SLIME.hopX, SLIME.hopY);
      }
    } else if (this.state === 'telegraph' && this.timer <= 0) {
      this.jump(SLIME.leapX, SLIME.leapY);
      sound.leap();
    } else if (this.state === 'air' && ground && this.timer <= 0) {
      this.squash = 0.65;
      this.body.setVelocityX(0);
      this.state = 'rest';
      this.timer = SLIME.restMs * (0.8 + Math.random() * 0.5);
    } else if (this.state === 'stun' && ground && this.timer <= 0) {
      this.state = 'rest';
      this.timer = 180;
    }

    const goal = this.state === 'telegraph' ? 0.68 : this.state === 'air' ? 1.18 : 1 + Math.sin(this.clock / 260) * 0.05;
    this.squash += (goal - this.squash) * Math.min(1, dt / 70);
  }

  /** 着地点に床がなければ、反対を向くかその場で跳ねる */
  private jump(vx: number, vy: number) {
    const range = vx * ((2 * vy) / SLIME.gravity) + SLIME.width / 2;
    const safe = (d: number) => hasFloor(this.x + range * d, this.feet) && hasFloor(this.x + range * d * 0.5, this.feet);
    let speed = vx;
    if (!safe(this.facing)) {
      if (this.state !== 'telegraph' && safe(-this.facing)) this.facing = this.facing > 0 ? -1 : 1;
      else speed = 0;
    }
    this.body.setVelocity(speed * this.facing, -vy);
    this.state = 'air';
    this.timer = 80;
  }

  draw() {
    if (!this.alive) return;
    const g = this.g.clear();
    const shiver = this.state === 'telegraph' ? Math.sin(this.clock / 14) * 1.6 : 0;
    g.setPosition(this.x + shiver, this.feet).setScale(this.facing * (2 - this.squash), this.squash);
    const angry = this.state === 'telegraph';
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

    if (this.showHp > 0) {
      const y = -54;
      g.fillStyle(INK).fillRect(-19, y, 38, 6);
      g.fillStyle(0xe06a54).fillRect(this.facing > 0 ? -18 : 18 - 36 * (this.hp / SLIME.hp), y + 1, 36 * (this.hp / SLIME.hp), 4);
    }
  }
}
