import Phaser from 'phaser';
import type { Grid } from './areas';
import { SOLDIER } from './config';
import { type Blow, Enemy, INK, type Target } from './enemy';
import { hasFloor } from './level';
import { sound } from './sound';

/** 霧の兵士。霧の間は剣がすり抜ける。響弾を当てるか、斬りかかってくるときに姿を現す */
export class Soldier extends Enemy {
  readonly xp = SOLDIER.xp;
  gold = SOLDIER.gold;
  private mode: 'fog' | 'form' | 'slash' | 'rest' | 'flinch' = 'fog';
  private solid = 0;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, SOLDIER.width, SOLDIER.height, SOLDIER.hp);
    this.body.setGravityY(SOLDIER.gravity).setMaxVelocityY(700);
  }
  get harmful() { return this.alive && (this.mode === 'form' || this.mode === 'slash'); }
  get guardText() { return 'すりぬけた'; }

  hazards() {
    if (this.mode !== 'slash') return [];
    const r = SOLDIER.reach;
    return [new Phaser.Geom.Rectangle(this.facing > 0 ? this.x : this.x - r, this.feet - 46, r, 42)];
  }
  protected blocks(b: Blow) { return this.mode === 'fog' && b.kind !== 'echo' && b.kind !== 'chain' && b.kind !== 'quake'; }
  protected onHit(b: Blow) {
    this.mode = 'flinch';
    this.timer = b.kind === 'sword' ? 340 : 1000;
    this.body.setVelocity(b.knockX * b.dir * 0.7, b.knockY * 0.6);
  }

  protected think(dt: number, target: Target) {
    const dx = target.x - this.x, ad = Math.abs(dx), ground = this.body.blocked.down;
    const sees = !target.dead && ad < SOLDIER.sight && Math.abs(target.feet - this.feet) < 110;
    this.solid += ((this.mode === 'fog' ? 0 : 1) - this.solid) * Math.min(1, dt / 130);
    if (this.mode === 'fog') {
      const goal = sees ? dx : this.home.x - this.x;
      if (Math.abs(goal) > 8) this.facing = goal > 0 ? 1 : -1;
      const ahead = this.x + this.facing * 26;
      const go = Math.abs(goal) > (sees ? 44 : 10) && (!ground || hasFloor(this.grid, ahead, this.feet));
      this.body.setVelocityX(go ? SOLDIER.drift * this.facing : 0);
      if (sees && ad < SOLDIER.reach + 6 && this.timer <= 0) { this.mode = 'form'; this.timer = SOLDIER.formMs; this.body.setVelocityX(0); sound.fuse(); }
    } else if (this.mode === 'form') {
      this.body.setVelocityX(0);
      if (this.timer <= 0) { this.mode = 'slash'; this.timer = SOLDIER.slashMs; sound.swing(2); }
    } else if (this.mode === 'slash') {
      if (this.timer <= 0) { this.mode = 'rest'; this.timer = SOLDIER.restMs; }
    } else {
      if (ground) this.body.setVelocityX(this.body.velocity.x * Math.exp(-dt / 90));
      if (this.timer <= 0 && ground) { this.mode = 'fog'; this.timer = 700; }
    }
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1).setAlpha(0.3 + this.solid * 0.7);
    const white = this.flash > 0, steel = white ? 0xffffff : 0x8fa3b8, cloth = white ? 0xffffff : 0x55688a, pale = white ? 0xffffff : 0xcfdeea;
    const s = Math.sin(this.clock / 170);
    // 足もとは霧にとけている
    for (let i = 0; i < 4; i++) g.fillStyle(0xc5d6e2, 0.5).fillEllipse((i - 1.5) * 9 + s * 3, -3 - (i % 2) * 4, 20, 13);
    g.fillStyle(INK).fillPoints([{ x: -13, y: -34 }, { x: 13, y: -34 }, { x: 16, y: -6 }, { x: -16, y: -6 }], true);
    g.fillStyle(cloth).fillPoints([{ x: -10, y: -32 }, { x: 10, y: -32 }, { x: 13, y: -8 }, { x: -13, y: -8 }], true);
    g.fillStyle(steel).fillRoundedRect(-10, -34, 20, 13, 4);
    this.blob(1, -43, 21, 20, steel);
    g.fillStyle(INK).fillRect(1, -46, 11, 7);
    g.fillStyle(this.mode === 'form' ? 0xff7a4a : 0xbdf0ec).fillRect(4, -44, 7, 3);
    g.fillStyle(INK).fillTriangle(-6, -51, 0, -62, 4, -52).fillStyle(pale).fillTriangle(-4, -52, 0, -59, 2, -52);
    const angle = this.mode === 'form' ? -2.3 : this.mode === 'slash' ? 0.35 : this.mode === 'rest' ? 0.9 : -0.9;
    const hx = 9 + Math.cos(angle) * 8, hy = -27 + Math.sin(angle) * 8;
    this.limb(5, -29, hx, hy, 5, steel);
    this.limb(hx, hy, hx + Math.cos(angle) * 42, hy + Math.sin(angle) * 42, 4, pale);
    if (this.mode === 'slash') g.lineStyle(7, 0xe6f4f8, 0.6).beginPath().arc(8, -27, 52, -1.6, 0.5).strokePath();
  }
}
