import type Phaser from 'phaser';
import type { Grid } from './areas';
import { ARCHER } from './config';
import { type Blow, Enemy, INK, type Shot, type Target } from './enemy';
import { hasFloor } from './level';
import { sound } from './sound';

/** 霧に憑かれた見張り。離れて弓を引き、近づくと下がる。矢は剣で払える */
export class Archer extends Enemy {
  readonly xp = ARCHER.xp;
  gold = ARCHER.gold;
  onShot?: (s: Shot) => void;
  private mode: 'watch' | 'aim' | 'rest' | 'flinch' = 'watch';
  private angle = 0;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, ARCHER.width, ARCHER.height, ARCHER.hp);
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
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const white = this.flash > 0, cloth = white ? 0xffffff : 0x5d6f8c, dark = white ? 0xffffff : 0x44526b, aim = this.mode === 'aim';
    const step = Math.abs(this.body.velocity.x) > 10 ? Math.sin(this.clock / 110) * 6 : 3;
    if (aim) {
      const steady = this.timer < 230;
      g.lineStyle(steady ? 2.5 : 1.5, steady ? 0xff7a4a : 0xffd0a0, steady ? 0.75 : 0.3).lineBetween(24, -30, 24 + Math.cos(this.angle) * 380, -30 + Math.sin(this.angle) * 380);
    }
    this.limb(-3, -17, -4 - step, -3, 5, dark);
    this.limb(3, -17, 4 + step, -3, 5, dark);
    g.fillStyle(INK).fillTriangle(-16, -8, 14, -8, 0, -46);
    g.fillStyle(cloth).fillTriangle(-12, -10.5, 11, -10.5, 0, -41);
    this.blob(1, -42, 20, 20, dark);
    g.fillStyle(0x1b2731).fillEllipse(5, -41, 12, 13);
    g.fillStyle(aim ? 0xff7a4a : 0xb9e6e0).fillCircle(4, -42, 1.9).fillCircle(9, -42, 1.9);
    g.fillStyle(INK).fillTriangle(-8, -45, -16, -56, 3, -52);
    const a = aim ? this.angle : 0.5, hx = 15 * Math.cos(a), hy = -30 + 15 * Math.sin(a);
    this.limb(0, -30, hx, hy, 4.5, cloth);
    const pull = aim ? Math.min(1, (ARCHER.aimMs - this.timer) / 420) * 13 : 0;
    const p = (al: number, si: number) => ({ x: hx + Math.cos(a) * al - Math.sin(a) * si, y: hy + Math.sin(a) * al + Math.cos(a) * si });
    const t = p(-7, -19), b = p(-7, 19), m = p(3, 0), n = p(-7 - pull, 0);
    for (const [w, c] of [[6.5, INK], [3.5, 0xb58b5c]] as const) g.lineStyle(w, c).lineBetween(t.x, t.y, m.x, m.y).lineBetween(m.x, m.y, b.x, b.y);
    g.lineStyle(1.5, 0xf0ead8).lineBetween(t.x, t.y, n.x, n.y).lineBetween(n.x, n.y, b.x, b.y);
    if (aim) { const e = p(16, 0); g.lineStyle(3, 0xf0ead8).lineBetween(n.x, n.y, e.x, e.y); }
  }
}
