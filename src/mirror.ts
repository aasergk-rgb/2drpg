import Phaser from 'phaser';
import type { Grid } from './areas';
import { MIRROR } from './config';
import { type Blow, Enemy, INK, type Target } from './enemy';
import { hasFloor } from './level';
import { sound } from './sound';

/** 鏡の影。左右あべこべに動き、剣を受け止めて斬り返す。振り終わりが隙 */
export class Mirror extends Enemy {
  readonly xp = MIRROR.xp;
  gold = MIRROR.gold;
  private mode: 'copy' | 'ready' | 'slash' | 'rest' | 'flinch' = 'copy';
  private lastX?: number;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, MIRROR.width, MIRROR.height, MIRROR.hp);
    this.body.setGravityY(MIRROR.gravity).setMaxVelocityY(700);
  }
  get harmful() { return this.alive && this.mode !== 'flinch' && this.mode !== 'rest'; }
  get guardText() { return '受けられた'; }

  hazards() {
    if (this.mode !== 'slash') return [];
    const r = MIRROR.reach;
    return [new Phaser.Geom.Rectangle(this.facing > 0 ? this.x : this.x - r, this.feet - 44, r, 38)];
  }
  protected blocks(b: Blow) {
    if (b.kind !== 'sword' || (this.mode !== 'copy' && this.mode !== 'ready') || b.dir === this.facing) return false;
    if (this.mode === 'copy') this.counter();
    return true;
  }
  private counter() { this.mode = 'ready'; this.timer = MIRROR.readyMs; this.body.setVelocityX(0); }
  protected onHit(b: Blow) {
    this.mode = this.mode === 'rest' && b.kind === 'sword' ? 'rest' : 'flinch';
    this.timer = Math.max(this.mode === 'rest' ? this.timer : 0, 460);
    this.body.setVelocity(b.knockX * b.dir * 0.4, b.knockY * 0.4);
  }

  protected think(dt: number, target: Target) {
    const dx = target.x - this.x, ad = Math.abs(dx), ground = this.body.blocked.down;
    const moved = this.lastX === undefined ? 0 : ((target.x - this.lastX) / dt) * 1000;
    this.lastX = target.x;
    const sees = !target.dead && ad < MIRROR.sight && Math.abs(target.feet - this.feet) < 150;
    if (this.mode === 'copy') {
      if (sees) this.facing = dx > 0 ? 1 : -1;
      const v = sees && Math.abs(moved) < 700 ? Phaser.Math.Clamp(-moved, -235, 235) * 0.85 : 0;
      const safe = !ground || hasFloor(this.grid, this.x + Math.sign(v) * 24, this.feet);
      this.body.setVelocityX(safe ? v : 0);
      if (sees && ad < 62 && this.timer <= 0 && Math.abs(target.feet - this.feet) < 60) this.counter();
    } else if (this.mode === 'ready') {
      this.body.setVelocityX(0);
      if (this.timer <= 0) { this.mode = 'slash'; this.timer = MIRROR.slashMs; this.body.setVelocityX(170 * this.facing); sound.swing(1); }
    } else if (this.mode === 'slash') {
      if (this.timer <= 0) { this.mode = 'rest'; this.timer = MIRROR.restMs; }
    } else {
      if (ground) this.body.setVelocityX(this.body.velocity.x * Math.exp(-dt / 80));
      if (this.timer <= 0 && ground) { this.mode = 'copy'; this.timer = 600; }
    }
  }

  /** 主人公の色を裏返した姿 */
  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1).setAlpha(0.88);
    const white = this.flash > 0, c = (n: number) => (white ? 0xffffff : n);
    const step = Math.abs(this.body.velocity.x) > 20 ? Math.sin(this.clock / 75) * 9 : 3;
    const tired = this.mode === 'rest' || this.mode === 'flinch', low = tired ? 4 : 0;
    this.limb(-2, -16, -3 - step, -3, 5, c(0x3a4568));
    this.limb(2, -16, 3 + step, -3, 5, c(0x3a4568));
    g.fillStyle(INK).fillPoints([{ x: -3, y: -33 + low }, { x: -27, y: -25 + low + Math.sin(this.clock / 130) * 4 }, { x: -24, y: -13 + low }, { x: -1, y: -25 + low }], true);
    g.fillStyle(c(0x6fc3d8)).fillPoints([{ x: -3, y: -31 + low }, { x: -23, y: -24 + low + Math.sin(this.clock / 130) * 4 }, { x: -21, y: -16 + low }, { x: -2, y: -26 + low }], true);
    this.blob(0, -24 + low, 18, 21, c(0x8a5068));
    this.blob(1, -39 + low, 21, 20, c(0x9fb0c8));
    g.fillStyle(INK).fillEllipse(-1, -45 + low, 25, 14).fillStyle(c(0x5b78a8)).fillEllipse(-1, -45 + low, 21, 10);
    g.fillStyle(this.mode === 'ready' ? 0xff7a4a : 0xf4fbff).fillEllipse(7, -38 + low, 3.4, tired ? 1.6 : 5);
    const angle = this.mode === 'ready' ? -2.2 : this.mode === 'slash' ? 0.2 : tired ? 1.1 : -0.35;
    const hx = 7 + Math.cos(angle) * 7, hy = -24 + low + Math.sin(angle) * 7;
    this.limb(3, -27 + low, hx, hy, 4.5, c(0x8a5068));
    this.limb(hx, hy, hx + Math.cos(angle) * 38, hy + Math.sin(angle) * 38, 4, c(0xa9c4e8));
    if (this.mode === 'slash') g.lineStyle(7, 0xa9d8f0, 0.6).beginPath().arc(6, -24, 52, -1.7, 0.4).strokePath();
    // 鏡のふちのような光
    g.lineStyle(1.5, 0xe6f6ff, 0.35 + Math.sin(this.clock / 200) * 0.2).strokeEllipse(0, -25, 46, 62);
  }
}
