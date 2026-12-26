import Phaser from 'phaser';
import type { Grid } from './areas';
import { KNIGHT } from './config';
import { KNIGHT_ART } from './foes';
import { type Blow, Enemy, type Target } from './enemy';
import { hasFloor } from './level';
import { Rig, halo, star } from './paint';
import { sound } from './sound';

/** 鐘守の騎士。大盾で正面を守り、槍で突進する。震波か鎖で構えを崩せる */
export class Knight extends Enemy {
  readonly xp = KNIGHT.xp;
  gold = KNIGHT.gold;
  private mode: 'guard' | 'aim' | 'dash' | 'raise' | 'thrust' | 'rest' | 'stagger' = 'guard';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, KNIGHT.width, KNIGHT.height, KNIGHT.hp);
    this.rig = new Rig(scene, 'knight', KNIGHT_ART, ['cape', 'side', 'legB', 'leg', 'body', 'helm', 'lance', 'pauldron', 'shield'], 3.2);
    this.rig.root.setDepth(20);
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
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1), r = this.rig!, { mode } = this;
    const down = mode === 'stagger' ? 5 : mode === 'rest' ? 2 : 0, dash = mode === 'dash', walk = mode === 'guard' && Math.abs(this.body.velocity.x) > 4;
    const beat = this.clock / (dash ? 45 : 170), step = dash ? Math.sin(beat) * 38 : walk ? Math.sin(beat) * 20 : 12, b = walk || dash ? Math.abs(Math.cos(beat)) * 1.2 : Math.sin(this.clock / 540) * 0.7;
    const lean = dash ? 16 : mode === 'thrust' ? 9 : mode === 'aim' ? -5 : mode === 'raise' ? -8 : mode === 'stagger' ? -12 : 0, y = -18 + down - b, rad = (lean * Math.PI) / 180;
    const on = (px: number, py: number) => ({ x: px * Math.cos(rad) - py * Math.sin(rad), y: y + px * Math.sin(rad) + py * Math.cos(rad) });
    r.put('leg', 4, -14.6 + down * 0.4, -step).put('legB', -4, -14.6 + down * 0.4, step);
    const cp = on(-6, -23), n = on(1, -25);
    r.put('cape', cp.x, cp.y, 4 + (dash ? 42 : 0) + Math.sin(this.clock / 260) * 4).put('body', 0, y, lean);
    r.frame('helm', mode === 'aim' || mode === 'raise' || dash ? 'rage' : 'helm').put('helm', n.x, n.y, lean * 0.4 + (mode === 'stagger' ? Math.sin(this.clock / 130) * 8 : Math.sin(this.clock / 620) * 2));
    const out = mode === 'thrust' || dash ? 24 : mode === 'raise' || mode === 'aim' ? -16 : 2;
    r.put('lance', 14 + out, -30 + down, mode === 'rest' ? 10 : mode === 'stagger' ? 24 : 0);
    const sh = on(4, -19), { open } = this;
    r.put('pauldron', sh.x, sh.y, lean).show('shield', !open).show('side', open).put('shield', 17 + (dash ? 4 : 0), -26 + down, dash ? 8 : step * 0.1).put('side', -15, -26 + down, -10);
    if (mode === 'aim' || mode === 'raise') halo(g, 62 + out, -30, 13 + Math.sin(this.clock / 28) * 4, 0xff7a4a, 0.8);
    if (mode === 'stagger') for (let i = 0; i < 3; i++) { const a = this.clock / 210 + i * 2.1; star(g, Math.cos(a) * 19, -78 + Math.sin(a) * 5, 4.4); }
  }
}
