import Phaser from 'phaser';
import type { Grid } from './areas';
import { SKELETON } from './config';
import { type Blow, Enemy, INK, type Target } from './enemy';
import { hasFloor } from './level';
import { sound } from './sound';

/** 盾で正面の攻撃を防ぐ。突く瞬間と背中が弱点で、震波を受けると盾が割れる */
export class Skeleton extends Enemy {
  readonly xp = SKELETON.xp;
  gold = SKELETON.gold;
  private shield = true;
  private mode: 'walk' | 'raise' | 'thrust' | 'rest' | 'flinch' = 'walk';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, SKELETON.width, SKELETON.height, SKELETON.hp);
    this.body.setGravityY(SKELETON.gravity).setMaxVelocityY(700);
  }

  get harmful() { return this.alive && this.mode !== 'flinch'; }

  hazards() {
    if (this.mode !== 'thrust') return [];
    const r = SKELETON.reach;
    return [new Phaser.Geom.Rectangle(this.facing > 0 ? this.x : this.x - r, this.feet - 34, r, 14)];
  }

  protected blocks(b: Blow) {
    if (b.kind === 'quake' && this.shield) { this.shield = false; sound.crumble(); return false; }
    const guarding = this.shield && b.kind !== 'blast' && (this.mode === 'walk' || this.mode === 'raise') && b.dir !== this.facing;
    if (guarding) this.body.setVelocityX(b.dir * 60);
    return guarding;
  }

  protected onHit(b: Blow) {
    this.mode = 'flinch';
    this.timer = 340;
    this.body.setVelocity(b.knockX * b.dir * 0.8, b.knockY * 0.7);
  }

  protected think(dt: number, target: Target) {
    const dx = target.x - this.x, ad = Math.abs(dx);
    const ground = this.body.blocked.down;
    const sees = !target.dead && ad < SKELETON.sight && Math.abs(target.feet - this.feet) < 90;
    if (this.mode === 'walk') {
      // 振り向くのが遅いので、後ろへ回りこめる
      if (sees && dx * this.facing < 0 && this.timer <= 0) { this.facing = dx > 0 ? 1 : -1; this.timer = 420; }
      const ahead = this.x + this.facing * (SKELETON.width / 2 + 12);
      const stop = (this.facing > 0 ? this.body.blocked.right : this.body.blocked.left) || (ground && !hasFloor(this.grid, ahead, this.feet));
      if (stop && !sees) this.facing = this.facing > 0 ? -1 : 1;
      this.body.setVelocityX(stop || (sees && ad < 46) ? 0 : SKELETON.walk * this.facing);
      if (sees && ad < SKELETON.reach + 14 && dx * this.facing > 0 && this.timer <= 0) { this.mode = 'raise'; this.timer = SKELETON.telegraphMs; }
    } else if (this.mode === 'raise') {
      this.body.setVelocityX(0);
      if (this.timer <= 0) { this.mode = 'thrust'; this.timer = SKELETON.thrustMs; this.body.setVelocityX(110 * this.facing); sound.swing(0); }
    } else if (this.mode === 'thrust') {
      if (this.timer <= 0) { this.mode = 'rest'; this.timer = SKELETON.restMs; }
    } else {
      if (ground) this.body.setVelocityX(this.body.velocity.x * Math.exp(-dt / 90));
      if (this.timer <= 0 && ground) { this.mode = 'walk'; this.timer = 250; }
    }
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const white = this.flash > 0, bone = white ? 0xffffff : 0xe3dcc6, rust = white ? 0xffffff : 0x8b5a44;
    const step = this.mode === 'walk' ? Math.sin(this.clock / 130) * 6 : this.mode === 'thrust' ? 9 : 2;
    this.limb(-3, -17, -4 - step, -3, 4, bone);
    this.limb(3, -17, 4 + step, -3, 4, bone);
    g.fillStyle(INK).fillRect(-9, -36, 18, 22);
    g.fillStyle(rust).fillRect(-7, -34, 14, 18);
    g.fillStyle(bone).fillRect(-6, -31, 12, 3).fillRect(-5, -26, 10, 3).fillRect(-4, -21, 8, 3);
    this.blob(1, -44, 19, 18, bone);
    g.fillStyle(INK).fillEllipse(4, -44, 5, 7).fillEllipse(10, -44, 4, 6).fillRect(2, -38, 8, 2);
    g.fillStyle(this.mode === 'raise' ? 0xff7a4a : 0xffd872).fillCircle(5, -44, 1.6).fillCircle(10, -44, 1.4);
    // 鉱夫の兜
    g.fillStyle(INK).fillEllipse(0, -51, 24, 13).fillRect(-12, -51, 26, 5);
    g.fillStyle(rust).fillEllipse(0, -51, 20, 9).fillRect(-10, -50, 22, 2);
    const out = this.mode === 'thrust' ? 26 : this.mode === 'raise' ? -14 : this.mode === 'rest' ? 14 : 4;
    this.limb(0, -30, 6 + out * 0.6, -28, 4, bone);
    g.fillStyle(INK).fillRect(6 + out, -32, 34, 8).fillTriangle(40 + out, -34, 40 + out, -22, 54 + out, -28);
    g.fillStyle(0xaab4b8).fillRect(8 + out, -30, 32, 4).fillTriangle(41 + out, -31, 41 + out, -25, 50 + out, -28);
    if (this.shield) {
      const open = this.mode === 'thrust' || this.mode === 'rest' || this.mode === 'flinch';
      const sx = open ? -13 : 15;
      g.fillStyle(INK).fillEllipse(sx, -25, open ? 11 : 17, 38);
      g.fillStyle(white ? 0xffffff : 0x7d6a4c).fillEllipse(sx, -25, open ? 7 : 12, 32);
      g.fillStyle(0xc99746).fillCircle(sx, -25, 3.6);
    }
  }
}
