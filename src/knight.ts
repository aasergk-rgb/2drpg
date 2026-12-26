import Phaser from 'phaser';
import type { Grid } from './areas';
import { KNIGHT } from './config';
import { type Blow, Enemy, INK, type Target } from './enemy';
import { hasFloor } from './level';
import { sound } from './sound';

/** 鐘守の騎士。大盾で正面を守り、槍で突進する。震波か鎖で構えを崩せる */
export class Knight extends Enemy {
  readonly xp = KNIGHT.xp;
  gold = KNIGHT.gold;
  private mode: 'guard' | 'aim' | 'dash' | 'raise' | 'thrust' | 'rest' | 'stagger' = 'guard';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, KNIGHT.width, KNIGHT.height, KNIGHT.hp);
    this.body.setGravityY(KNIGHT.gravity).setMaxVelocityY(700);
  }
  get harmful() { return this.alive && this.mode !== 'stagger' && this.mode !== 'rest'; }
  private get open() { return this.mode === 'rest' || this.mode === 'stagger' || this.mode === 'thrust'; }

  hazards() {
    if (this.mode !== 'thrust' && this.mode !== 'dash') return [];
    const r = KNIGHT.reach;
    return [new Phaser.Geom.Rectangle(this.facing > 0 ? this.x : this.x - r, this.feet - 38, r, 16)];
  }

  protected blocks(b: Blow) {
    if (b.kind === 'quake' || b.kind === 'chain') {
      if (!this.open) { this.set('stagger', b.kind === 'quake' ? KNIGHT.staggerMs : KNIGHT.staggerMs * 0.6); sound.clank(); }
      return false;
    }
    return !this.open && b.kind !== 'blast' && b.dir !== this.facing;
  }
  protected onHit(b: Blow) {
    // 重い鎧なので、斬られてもほとんど下がらない
    if (b.kind === 'chain') this.body.setVelocity(b.knockX * b.dir * 0.5, -90);
    else if (this.open) this.body.setVelocityX(b.dir * 50);
  }
  private set(mode: typeof this.mode, ms: number) { this.mode = mode; this.timer = ms; }

  protected think(dt: number, target: Target) {
    const dx = target.x - this.x, ad = Math.abs(dx), ground = this.body.blocked.down;
    const sees = !target.dead && ad < KNIGHT.sight && Math.abs(target.feet - this.feet) < 80;
    const edge = (d: number) => (this.facing > 0 ? this.body.blocked.right : this.body.blocked.left) || (ground && !hasFloor(this.grid, this.x + this.facing * d, this.feet));
    switch (this.mode) {
      case 'guard': {
        // 振り向くのに少しかかる
        if (sees && dx * this.facing < 0 && this.timer <= 0) { this.facing = dx > 0 ? 1 : -1; this.timer = 380; }
        const stop = edge(30);
        if (stop && !sees) this.facing = this.facing > 0 ? -1 : 1;
        this.body.setVelocityX(stop || (sees && ad < 60) ? 0 : KNIGHT.walk * this.facing);
        if (!sees || this.timer > 0 || dx * this.facing < 0) break;
        if (ad < KNIGHT.reach + 14) this.set('raise', KNIGHT.raiseMs);
        else if (ad > 130) this.set('aim', KNIGHT.aimMs);
        break;
      }
      case 'aim':
        this.body.setVelocityX(-14 * this.facing);
        if (this.timer <= 0) { this.set('dash', KNIGHT.dashMs); sound.leap(); }
        break;
      case 'dash':
        this.body.setVelocityX(KNIGHT.dash * this.facing);
        if (this.timer <= 0 || edge(34)) { this.body.setVelocityX(0); this.set('rest', KNIGHT.restMs); }
        break;
      case 'raise':
        this.body.setVelocityX(0);
        if (this.timer <= 0) { this.set('thrust', 210); this.body.setVelocityX(120 * this.facing); sound.swing(1); }
        break;
      case 'thrust':
        if (this.timer <= 0) this.set('rest', KNIGHT.restMs);
        break;
      default:
        if (ground) this.body.setVelocityX(this.body.velocity.x * Math.exp(-dt / 90));
        if (this.timer <= 0 && ground) this.set('guard', 300);
    }
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const white = this.flash > 0, c = (n: number) => (white ? 0xffffff : n);
    const plate = c(0x8f98b4), dark = c(0x4a5488), gold = c(0xe5c468);
    const { mode } = this, down = mode === 'stagger' ? 5 : mode === 'rest' ? 2 : 0;
    const step = mode === 'guard' ? Math.sin(this.clock / 170) * 5 : mode === 'dash' ? Math.sin(this.clock / 45) * 11 : 4;
    this.limb(-4, -18, -5 - step, -4, 7, plate);
    this.limb(4, -18, 5 + step, -4, 7, plate);
    // 鐘の紋の外套
    g.fillStyle(INK).fillPoints([{ x: -4, y: -47 + down }, { x: -25, y: -10 }, { x: -6, y: -9 }], true);
    g.fillStyle(dark).fillPoints([{ x: -5, y: -44 + down }, { x: -21, y: -12 }, { x: -7, y: -12 }], true);
    this.blob(0, -31 + down, 27, 30, plate);
    g.fillStyle(dark).fillRect(-5, -43 + down, 11, 25).fillStyle(gold).fillTriangle(-3, -27 + down, 5, -27 + down, 1, -38 + down);
    this.blob(2, -51 + down, 23, 23, plate);
    g.fillStyle(INK).fillRect(3, -54 + down, 11, 4);
    g.fillStyle(mode === 'aim' || mode === 'raise' ? 0xff7a4a : 0xffe3a0).fillRect(5, -53 + down, 7, 2);
    g.fillStyle(INK).fillTriangle(-8, -61 + down, 6, -62 + down, -8, -75 + down).fillStyle(gold).fillTriangle(-6, -62 + down, 3, -63 + down, -6, -71 + down);
    const out = mode === 'thrust' || mode === 'dash' ? 24 : mode === 'raise' || mode === 'aim' ? -16 : 2, ly = -30 + down;
    g.fillStyle(INK).fillRect(-14 + out, ly - 4, 62, 8).fillTriangle(48 + out, ly - 8, 48 + out, ly + 8, 68 + out, ly);
    g.fillStyle(c(0xb98a56)).fillRect(-12 + out, ly - 2, 60, 4).fillStyle(c(0xdde4ea)).fillTriangle(49 + out, ly - 5, 49 + out, ly + 5, 63 + out, ly);
    const open = this.open, sx = open ? -15 : 17;
    g.fillStyle(INK).fillRoundedRect(sx - (open ? 6 : 9), -49 + down, open ? 12 : 18, 44, 6);
    g.fillStyle(dark).fillRoundedRect(sx - (open ? 4 : 7), -47 + down, open ? 8 : 14, 40, 5);
    g.fillStyle(gold).fillRect(sx - 1.5, -45 + down, 3, 36).fillCircle(sx, -28 + down, open ? 3 : 4.5);
    if (mode === 'stagger') for (let i = 0; i < 3; i++) {
      const a = this.clock / 210 + i * 2.1;
      g.fillStyle(0xffd872).fillCircle(Math.cos(a) * 17, -72 + Math.sin(a) * 4, 3);
    }
  }
}
