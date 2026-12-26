import Phaser from 'phaser';
import type { Grid } from './areas';
import { SKELETON } from './config';
import { SKELETON_ART } from './foes';
import { type Blow, Enemy, type Target } from './enemy';
import { hasFloor } from './level';
import { Rig, knee } from './paint';
import { sound } from './sound';

/** 盾で正面の攻撃を防ぐ。突く瞬間と背中が弱点で、震波を受けると盾が割れる */
export class Skeleton extends Enemy {
  readonly xp = SKELETON.xp;
  gold = SKELETON.gold;
  private shield = true;
  private mode: 'walk' | 'raise' | 'thrust' | 'rest' | 'flinch' = 'walk';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, SKELETON.width, SKELETON.height, SKELETON.hp);
    this.rig = new Rig(scene, 'skeleton', SKELETON_ART, [['a2', 'boneB'], ['l2', 'boneB'], ['s2', 'boneB'], ['f2', 'foot'], 'side', ['l1', 'bone'], ['s1', 'bone'], ['f1', 'foot'], 'torso', 'skull', ['u1', 'bone'], 'spear', ['r1', 'bone'], 'shield'], 3.2);
    this.rig.root.setDepth(20);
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
    this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const r = this.rig!, { mode } = this, walk = mode === 'walk', beat = this.clock / 130;
    const hurt = mode === 'flinch', lean = mode === 'thrust' ? 12 : mode === 'raise' ? -9 : hurt ? -14 : 3, low = mode === 'thrust' ? 2.4 : mode === 'raise' ? 1 : 0;
    const hy = -17 + low - (walk ? Math.abs(Math.cos(beat)) * 1 : 0), rad = (lean * Math.PI) / 180;
    const on = (x: number, y: number) => ({ x: x * Math.cos(rad) - y * Math.sin(rad), y: hy + x * Math.sin(rad) + y * Math.cos(rad) });
    ([[1, 1], [2, -1]] as const).forEach(([i, k]) => {
      const p = beat + (k < 0 ? Math.PI : 0), fx = walk ? Math.sin(p) * 8 : k * (mode === 'thrust' ? 11 : 5), fy = -2.4 - (walk ? Math.max(0, Math.cos(p)) * 4 : 0);
      const n = knee(k * 2, hy, fx, fy, 8.6, 8.6, 1);
      r.bone(`l${i}`, k * 2, hy, n.x, n.y, 8.6).bone(`s${i}`, n.x, n.y, fx, fy, 8.6).put(`f${i}`, fx, fy + 0.6, walk ? Math.max(0, Math.cos(p)) * -16 : 0);
    });
    r.put('torso', 0, hy, lean);
    const neck = on(0, -19), shake = hurt ? Math.sin(this.clock / 26) * 9 : Math.sin(this.clock / 420) * 3;
    r.frame('skull', mode === 'raise' || mode === 'thrust' ? 'rage' : 'skull').put('skull', neck.x + 1, neck.y, lean * 0.4 + shake);
    const out = mode === 'thrust' ? 18 : mode === 'raise' ? -12 : mode === 'rest' ? 9 : 2, sh = on(2, -15), hx = 8 + out, wy = -27 + low;
    const e = knee(sh.x, sh.y, hx, wy, 8.6, 9, -1), tilt = mode === 'rest' ? 16 : hurt ? -20 : mode === 'raise' ? -3 : 0;
    r.bone('u1', sh.x, sh.y, e.x, e.y, 8.6).bone('r1', e.x, e.y, hx, wy, 8.6).put('spear', hx, wy, tilt);
    const open = mode === 'thrust' || mode === 'rest' || hurt, b = on(-3, -15);
    r.bone('a2', b.x, b.y, open ? -11 : 12, -23 + low, 8.6);
    r.show('shield', this.shield && !open).show('side', this.shield && open).put('shield', 17, -23 + low, Math.sin(beat) * (walk ? 2 : 0)).put('side', -14, -23 + low, -14);
  }
}
