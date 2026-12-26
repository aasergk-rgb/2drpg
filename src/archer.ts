import Phaser from 'phaser';
import type { Grid } from './areas';
import { ARCHER } from './config';
import { ARCHER_ART } from './foes';
import { type Blow, Enemy, type Shot, type Target } from './enemy';
import { hasFloor } from './level';
import { Rig } from './paint';
import { sound } from './sound';

/** 霧に憑かれた見張り。離れて弓を引き、近づくと下がる。矢は剣で払える */
export class Archer extends Enemy {
  readonly xp = ARCHER.xp;
  gold = ARCHER.gold;
  onShot?: (s: Shot) => void;
  private mode: 'watch' | 'aim' | 'rest' | 'flinch' = 'watch';
  private angle = 0;
  /** 弦と、つがえた矢 */
  private string: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, ARCHER.width, ARCHER.height, ARCHER.hp);
    this.rig = new Rig(scene, 'archer', ARCHER_ART, ['legB', 'leg', 'coat', ['back', 'arm'], 'hood', 'bow', ['front', 'arm']], 3.2);
    this.rig.root.setDepth(20);
    this.string = this.rig.layer('front');
    this.body.setGravityY(ARCHER.gravity).setMaxVelocityY(700);
  }
  get harmful() { return this.alive && this.mode !== 'flinch'; }

  protected onHit(b: Blow) {
    this.mode = 'flinch';
    this.timer = b.kind === 'chain' ? 800 : 360;
    this.body.setVelocity(b.knockX * b.dir * 0.8, b.knockY * 0.7);
  }

  protected think(dt: number, target: Target) {
    const dx = target.x - this.x, dy = target.feet - 26 - (this.feet - 30), ad = Math.abs(dx);
    const ground = this.body.blocked.down;
    const sees = !target.dead && ad < ARCHER.sight && Math.abs(dy) < 190;
    if (this.mode === 'flinch') {
      if (ground) this.body.setVelocityX(this.body.velocity.x * Math.exp(-dt / 90));
      if (this.timer <= 0 && ground) { this.mode = 'watch'; this.timer = 260; }
      return;
    }
    if (this.mode === 'aim') {
      this.body.setVelocityX(0);
      // 放つ直前にねらいが定まるので、そこで動けばよけられる
      if (this.timer > 230) { this.facing = dx > 0 ? 1 : -1; this.angle = Math.atan2(dy, ad); }
      if (this.timer <= 0) {
        this.onShot?.({
          x: this.x + this.facing * 20, y: this.feet - 30, vx: Math.cos(this.angle) * ARCHER.shot * this.facing, vy: Math.sin(this.angle) * ARCHER.shot, left: 1500, kind: 'arrow',
        });
        sound.bow();
        this.mode = 'rest';
        this.timer = ARCHER.restMs;
      }
      return;
    }
    if (sees) this.facing = dx > 0 ? 1 : -1;
    const back = this.x - this.facing * 34;
    const room = ground && hasFloor(this.grid, back, this.feet) && !(this.facing > 0 ? this.body.blocked.left : this.body.blocked.right);
    this.body.setVelocityX(sees && ad < ARCHER.near && room ? -ARCHER.walk * this.facing : 0);
    if (this.timer > 0) return;
    if (this.mode === 'rest') { this.mode = 'watch'; return; }
    if (sees && ground) { this.mode = 'aim'; this.timer = ARCHER.aimMs; }
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1), r = this.rig!, aim = this.mode === 'aim', hurt = this.mode === 'flinch';
    const walk = Math.abs(this.body.velocity.x) > 10 && !hurt, s = walk ? Math.sin(this.clock / 110) * 24 : 11, b = walk ? Math.abs(Math.cos(this.clock / 110)) : Math.sin(this.clock / 520) * 0.6;
    if (aim) {
      const steady = this.timer < 230, c = Math.cos(this.angle), q = Math.sin(this.angle);
      for (let i = 0; i < 12; i++) g.lineStyle(steady ? 2.6 : 1.5, steady ? 0xff6a3a : 0xffd0a0, (steady ? 0.85 : 0.42) * (1 - i / 12)).lineBetween(26 + c * i * 32, -30 + q * i * 32, 26 + c * (i * 32 + (steady ? 32 : 18)), -30 + q * (i * 32 + (steady ? 32 : 18)));
    }
    r.put('leg', 3, -14.6, -s).put('legB', -3, -14.6, s).put('coat', 0, -b + 1, hurt ? -9 : aim ? -3 : walk ? 4 : 0);
    r.frame('hood', aim ? 'aim' : 'hood').put('hood', hurt ? -4 : aim ? -1 : 0, -36 - b, hurt ? -18 : aim ? this.angle * 14 : Math.sin(this.clock / 700) * 3);
    const a = aim ? this.angle : hurt ? 1.1 : 0.5, hx = 15 * Math.cos(a), hy = -30 - b + 15 * Math.sin(a);
    const pull = aim ? Math.min(1, (ARCHER.aimMs - this.timer) / 420) * 13 : 0;
    const p = (al: number, si: number) => ({ x: hx + Math.cos(a) * al - Math.sin(a) * si, y: hy + Math.sin(a) * al + Math.cos(a) * si });
    const n = p(-7 - pull, 0);
    r.put('bow', hx, hy, Phaser.Math.RadToDeg(a), 1 + pull * 0.012, 1 - pull * 0.012).bone('front', 3, -31 - b, hx, hy, 15).bone('back', -4, -31 - b, aim ? n.x : 2, aim ? n.y : -20, 15);
    const l = this.string.clear(), t = p(-7, -19), q = p(-7, 19);
    l.lineStyle(1.2, 0xfff6e0, 0.95).lineBetween(t.x, t.y, n.x, n.y).lineBetween(n.x, n.y, q.x, q.y);
    if (aim) { const e = p(17, 0), f = p(24, 0), u = p(16, -3.4), d = p(16, 3.4); l.lineStyle(3.6, 0x33221c).lineBetween(n.x, n.y, e.x, e.y).lineStyle(1.9, 0xf0dcae).lineBetween(n.x, n.y, e.x, e.y).fillStyle(0xff8a4a).fillTriangle(f.x, f.y, u.x, u.y, d.x, d.y); }
  }
}
