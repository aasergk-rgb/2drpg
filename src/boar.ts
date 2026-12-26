import type Phaser from 'phaser';
import type { Grid } from './areas';
import { BOAR } from './config';
import { type Blow, Enemy, INK, type Target } from './enemy';
import { hasFloor } from './level';
import { sound } from './sound';

/** 地面をかいてから突進する。壁にぶつかると目を回す */
export class Boar extends Enemy {
  readonly xp = BOAR.xp;
  onSlam?: () => void;
  private mode: 'walk' | 'telegraph' | 'charge' | 'dizzy' | 'flinch' = 'walk';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, BOAR.width, BOAR.height, BOAR.hp);
    this.body.setGravityY(BOAR.gravity).setMaxVelocityY(700);
  }

  get harmful() { return this.alive && this.mode !== 'dizzy' && this.mode !== 'flinch'; }

  protected onHit(b: Blow) {
    // 突進中は止まらない。重い一撃だけがひるませる
    if (this.mode === 'charge' && b.knockX < 300) return;
    if (this.mode !== 'dizzy') { this.mode = 'flinch'; this.timer = 260; }
    this.body.setVelocity(b.knockX * b.dir * 0.6, b.knockY * 0.5);
  }

  protected think(dt: number, target: Target) {
    const dx = target.x - this.x;
    const ground = this.body.blocked.down;
    const ahead = this.x + this.facing * (BOAR.width / 2 + 14);
    const wall = this.facing > 0 ? this.body.blocked.right : this.body.blocked.left;
    const edge = ground && !hasFloor(this.grid, ahead, this.feet);
    const sees = !target.dead && Math.abs(dx) < BOAR.sight && Math.abs(target.feet - this.feet) < 90;

    if (this.mode === 'walk') {
      if (wall || edge) this.facing = this.facing > 0 ? -1 : 1;
      this.body.setVelocityX(BOAR.walk * this.facing);
      if (sees && ground && this.timer <= 0) {
        this.facing = dx > 0 ? 1 : -1;
        this.mode = 'telegraph';
        this.timer = BOAR.telegraphMs;
      }
    } else if (this.mode === 'telegraph') {
      this.body.setVelocityX(0);
      if (this.timer <= 0) { this.mode = 'charge'; this.timer = BOAR.chargeMs; sound.leap(); }
    } else if (this.mode === 'charge') {
      this.body.setVelocityX(BOAR.charge * this.facing);
      if (wall) {
        this.mode = 'dizzy';
        this.timer = BOAR.stunMs;
        this.body.setVelocity(-this.facing * 130, -190);
        sound.slam();
        this.onSlam?.();
      } else if (edge || this.timer <= 0) {
        this.body.setVelocityX(0);
        this.mode = 'walk';
        this.timer = 900;
      }
    } else {
      if (ground) this.body.setVelocityX(this.body.velocity.x * Math.exp(-dt / 110));
      if (this.timer <= 0 && ground) { this.mode = 'walk'; this.timer = 350; }
    }
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const white = this.flash > 0, dizzy = this.mode === 'dizzy', angry = this.mode === 'telegraph' || this.mode === 'charge';
    const fur = white ? 0xffffff : angry ? 0xa65b45 : 0x8a6248, dark = white ? 0xffffff : 0x62432f;
    const speed = this.mode === 'charge' ? 42 : this.mode === 'telegraph' ? 60 : 120;
    const step = dizzy ? 0 : Math.sin(this.clock / speed) * (this.mode === 'charge' ? 9 : 4);
    const low = angry ? 3 : 0;
    for (const [x, d] of [[-15, 1], [-7, -1], [9, -1], [16, 1]]) this.limb(x, -11, x + step * d, -3, 5, dark);
    this.blob(-2, -20 + low / 2, 50, 29, fur);
    // たてがみ
    g.fillStyle(dark);
    for (let i = 0; i < 5; i++) g.fillTriangle(-20 + i * 8, -31, -10 + i * 8, -31, -18 + i * 8, -40 + (i === 0 ? 3 : 0));
    this.blob(20, -19 + low, 25, 22, fur);
    this.blob(31, -15 + low, 11, 11, white ? 0xffffff : 0xc98f75);
    g.fillStyle(INK).fillTriangle(25, -10 + low, 34, -10 + low, 36, -27 + low);
    g.fillStyle(0xf5ead0).fillTriangle(27, -11 + low, 32, -11 + low, 35, -24 + low);
    if (dizzy) {
      g.lineStyle(2, INK).lineBetween(18, -25, 24, -20).lineBetween(18, -20, 24, -25);
      for (let i = 0; i < 3; i++) {
        const a = this.clock / 180 + i * 2.1;
        g.fillStyle(0xffd872).fillCircle(18 + Math.cos(a) * 17, -43 + Math.sin(a) * 5, 3);
      }
    } else g.fillStyle(angry ? 0xffe08a : INK).fillCircle(21, -23 + low, 2.6);
    if (this.mode === 'telegraph') g.fillStyle(0xe6ddc8, 0.6).fillCircle(-24 - (this.clock % 200) / 14, -5, 5).fillCircle(39, -14, 3 + (this.clock % 200) / 70);
  }
}
