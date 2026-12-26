import type Phaser from 'phaser';
import type { Grid } from './areas';
import { BOAR } from './config';
import { BOAR_ART } from './beasts';
import { type Blow, Enemy, type Target } from './enemy';
import { hasFloor } from './level';
import { Rig, halo, star } from './paint';
import { sound } from './sound';

/** 地面をかいてから突進する。壁にぶつかると目を回す */
export class Boar extends Enemy {
  readonly xp = BOAR.xp;
  onSlam?: () => void;
  private mode: 'walk' | 'telegraph' | 'charge' | 'dizzy' | 'flinch' = 'walk';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, BOAR.width, BOAR.height, BOAR.hp);
    this.rig = new Rig(scene, 'boar', BOAR_ART, [['l1', 'legB'], ['l3', 'legB'], 'tail', 'torso', ['l0', 'leg'], ['l2', 'leg'], 'head'], 3.2);
    this.rig.root.setDepth(20);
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
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1), r = this.rig!;
    const dizzy = this.mode === 'dizzy', charge = this.mode === 'charge', angry = this.mode === 'telegraph' || charge;
    const beat = this.clock / (charge ? 42 : this.mode === 'telegraph' ? 60 : 120), step = dizzy ? 0 : Math.sin(beat);
    const low = angry ? 3 : 0, bob = charge ? Math.abs(Math.cos(beat)) * 3 : dizzy ? 0 : Math.abs(step) * 0.8;
    // 突進では前後の脚をそろえて駆け、合図では前脚で地面をかく
    const swing = charge ? [1, 0.7, -1, -0.7].map((k) => k * step * 42) : this.mode === 'telegraph' ? [0, 0, Math.max(0, step) * -46, 0] : [1, -1, -1, 1].map((k) => k * step * 20);
    ([['l0', -14], ['l1', -8], ['l2', 12], ['l3', 17]] as const).forEach(([slot, x], i) => r.put(slot, x, -11 - bob * 0.5, swing[i]));
    r.frame('torso', angry ? 'torsoRage' : 'torso').put('torso', -2, -19 - bob + low * 0.4, charge ? step * 4 : low);
    r.put('tail', -25, -22 - bob, Math.sin(this.clock / 160) * 16);
    r.frame('head', dizzy ? 'dizzy' : angry ? 'headRage' : 'head').put('head', 20, -19 - bob + low, (angry ? 12 : 0) + (charge ? step * 5 : Math.sin(this.clock / 480) * 2) + (dizzy ? Math.sin(this.clock / 130) * 9 : 0));
    if (dizzy) for (let i = 0; i < 3; i++) {
      const a = this.clock / 180 + i * 2.1;
      star(g, 18 + Math.cos(a) * 18, -46 + Math.sin(a) * 5, 4.4);
    }
    if (this.mode === 'telegraph') {
      const t = (this.clock % 260) / 260;
      halo(g, 44 + t * 16, -14 + t * 3, 5 + t * 8, 0xf2e8da, (1 - t) * 0.8);
      halo(g, -20 - t * 18, -5 - t * 5, 6 + t * 6, 0xd8c8a8, (1 - t) * 0.8);
    }
  }
}
