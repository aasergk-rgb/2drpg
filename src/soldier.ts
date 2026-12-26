import Phaser from 'phaser';
import type { Grid } from './areas';
import { SOLDIER } from './config';
import { SOLDIER_ART } from './foes';
import { type Blow, Enemy, type Target } from './enemy';
import { hasFloor } from './level';
import { Rig, halo, slash } from './paint';
import { sound } from './sound';

/** 霧の兵士。霧の間は剣がすり抜ける。響弾を当てるか、斬りかかってくるときに姿を現す */
export class Soldier extends Enemy {
  readonly xp = SOLDIER.xp;
  gold = SOLDIER.gold;
  private mode: 'fog' | 'form' | 'slash' | 'rest' | 'flinch' = 'fog';
  private solid = 0;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, SOLDIER.width, SOLDIER.height, SOLDIER.hp);
    this.rig = new Rig(scene, 'soldier', SOLDIER_ART, ['body', 'helm', 'blade', 'arm'], 3.2);
    this.rig.root.setDepth(20);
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
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1).setAlpha(0.34 + this.solid * 0.66), r = this.rig!, { mode } = this;
    const s = Math.sin(this.clock / 170), b = Math.sin(this.clock / 380) * 1.4, hurt = mode === 'flinch', lean = mode === 'slash' ? 9 : mode === 'form' ? -7 : hurt ? -12 : 4;
    // 足もとは霧にとけている
    for (let i = 0; i < 5; i++) halo(g, (i - 2) * 9 + s * 3, -5 - (i % 2) * 3, 13 + (i % 2) * 3, 0xcfe0ec, 0.5);
    r.put('body', 0, b * 0.5, lean * 0.5, 1 + s * 0.02, 1);
    r.frame('helm', mode === 'form' || mode === 'slash' ? 'rage' : 'helm').put('helm', 1 + lean * 0.3, -35 + b * 0.6, lean * 0.6 + (hurt ? Math.sin(this.clock / 30) * 7 : 0));
    const angle = mode === 'form' ? -2.3 : mode === 'slash' ? 0.35 : mode === 'rest' ? 0.9 : hurt ? 1.3 : -0.9 + s * 0.05;
    const hx = 9 + Math.cos(angle) * 8, hy = -27 + b * 0.5 + Math.sin(angle) * 8;
    r.bone('arm', 4, -30 + b * 0.5, hx, hy, 11).put('blade', hx, hy, Phaser.Math.RadToDeg(angle));
    if (mode === 'form') halo(g, hx + Math.cos(angle) * 40, hy + Math.sin(angle) * 40, 15 + Math.sin(this.clock / 28) * 4, 0xff7a4a, 0.8);
    if (mode === 'slash') slash(g, 8, -27, 52, -1.7, 0.5, 0xdff6ff);
  }
}
