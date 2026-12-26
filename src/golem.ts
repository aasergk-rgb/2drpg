import type Phaser from 'phaser';
import type { Grid } from './areas';
import { GOLEM } from './config';
import { type Blow, Enemy, INK, type Target } from './enemy';
import { hasFloor } from './level';
import { sound } from './sound';

/** 岩の殻で剣をはじく人形。地面を叩いて波を起こす。震波で殻が割れる */
export class Golem extends Enemy {
  readonly xp = GOLEM.xp;
  gold = GOLEM.gold;
  onWave?: (x: number, dir: number) => void;
  private shell = true;
  private mode: 'walk' | 'raise' | 'rest' | 'stun' = 'walk';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, GOLEM.width, GOLEM.height, GOLEM.hp);
    this.body.setGravityY(GOLEM.gravity).setMaxVelocityY(700);
  }

  get harmful() { return this.alive && this.mode !== 'stun'; }
  protected damageRate(b: Blow) { return this.shell && b.kind !== 'quake' && b.kind !== 'blast' ? GOLEM.shell : 1; }

  protected onHit(b: Blow) {
    if ((b.kind === 'quake' || b.kind === 'blast') && this.shell) {
      this.shell = false;
      this.mode = 'stun';
      this.timer = 1500;
      sound.crumble();
    }
  }

  protected think(_dt: number, target: Target) {
    const dx = target.x - this.x, ground = this.body.blocked.down;
    const sees = !target.dead && Math.abs(dx) < GOLEM.sight && Math.abs(target.feet - this.feet) < 120;
    if (this.mode === 'walk') {
      if (sees) this.facing = dx > 0 ? 1 : -1;
      const ahead = this.x + this.facing * (GOLEM.width / 2 + 10);
      const stop = (this.facing > 0 ? this.body.blocked.right : this.body.blocked.left) || (ground && !hasFloor(this.grid, ahead, this.feet));
      if (stop && !sees) this.facing = this.facing > 0 ? -1 : 1;
      this.body.setVelocityX(stop ? 0 : GOLEM.walk * this.facing);
      if (sees && ground && Math.abs(dx) < 190 && this.timer <= 0) { this.mode = 'raise'; this.timer = GOLEM.telegraphMs; }
      return;
    }
    this.body.setVelocityX(0);
    if (this.timer > 0) return;
    if (this.mode === 'raise') {
      sound.slam();
      this.onWave?.(this.x, 1);
      this.onWave?.(this.x, -1);
      this.mode = 'rest';
      this.timer = GOLEM.restMs;
    } else {
      this.mode = 'walk';
      this.timer = 500;
    }
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const white = this.flash > 0;
    const rock = white ? 0xffffff : this.shell ? 0x7c8088 : 0xb0764e, dark = white ? 0xffffff : this.shell ? 0x5c6068 : 0x84523a;
    const up = this.mode === 'raise' ? Math.min(1, (GOLEM.telegraphMs - this.timer) / 300) : 0;
    const sway = this.mode === 'walk' ? Math.sin(this.clock / 190) * 3 : 0;
    const stone = (x: number, y: number, w: number, h: number, c: number) => {
      g.fillStyle(INK).fillRoundedRect(x - w / 2 - 2.5, y - h / 2 - 2.5, w + 5, h + 5, 8);
      g.fillStyle(c).fillRoundedRect(x - w / 2, y - h / 2, w, h, 6);
    };
    stone(-15, -9, 18, 18, dark);
    stone(15, -9, 18, 18, dark);
    stone(-30, -34 - up * 34 + sway, 17, 32, dark);
    stone(0, -36, 48, 40, rock);
    g.fillStyle(0xffb04a, 0.9).fillCircle(5, -34, 6 + up * 3).fillStyle(0xfff0c0).fillCircle(5, -34, 3);
    if (this.shell) g.lineStyle(2, INK, 0.5).lineBetween(-18, -48, -8, -36).lineBetween(-8, -36, -15, -24);
    stone(6, -62, 28, 20, rock);
    g.fillStyle(this.mode === 'raise' ? 0xff7a4a : 0xffd872).fillRect(8, -65, 5, 5).fillRect(15, -65, 4, 5);
    stone(29, -32 - up * 38 - sway, 19, 34, rock);
    if (this.mode === 'stun') for (let i = 0; i < 3; i++) g.fillStyle(0xffd872).fillCircle(6 + Math.cos(this.clock / 180 + i * 2.1) * 20, -82 + Math.sin(this.clock / 180 + i * 2.1) * 5, 3);
  }
}
