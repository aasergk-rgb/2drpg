import Phaser from 'phaser';
import type { Grid } from './areas';
import { SYLPHE, TILE } from './config';
import { type Blow, Boss, type Target } from './enemy';
import { SYLPHE_ART } from './giants';
import { Rig, crescent, halo, star } from './paint';
import { sound } from './sound';

type Mode = 'sleep' | 'soar' | 'fan' | 'line' | 'dive' | 'rise' | 'whirl' | 'tired' | 'held' | 'shake';

/**
 * 嵐鳥シルフェ。風をまとって高く飛び、剣も響弾もそらす。
 * 攻撃のあとに風がやむと足環が光るので、共鳴鎖で飛びついて空中で斬る。
 */
export class Sylphe extends Boss {
  readonly xp = SYLPHE.xp;
  private mode: Mode = 'sleep';
  private turn = 0;
  private raged = false;
  private dives = 0;
  private volley = 0;
  private floor: number;
  private shine: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, SYLPHE.width, SYLPHE.height, SYLPHE.hp);
    this.rig = new Rig(scene, 'sylphe', SYLPHE_ART, [['t0', 'tail'], ['t1', 'tail'], ['t2', 'tail'], ['far', 'wing'], ['l1', 'leg'], ['l2', 'leg'], ['r1', 'ring'], ['r2', 'ring'], 'neck', 'body', 'head', ['near', 'wing']], 2.6);
    this.rig.root.setDepth(22);
    this.shine = this.rig.layer();
    this.floor = home.y;
    this.g.setDepth(22);
  }

  get flies() { return true; }
  get awake() { return this.mode !== 'sleep'; }
  /** 鎖で飛びつけるか */
  get open() { return this.alive && this.mode === 'tired'; }
  get held() { return this.alive && this.mode === 'held'; }
  get harmful() { return this.alive && this.mode === 'dive'; }
  /** しがみつく位置 */
  get perch() { return { x: this.x - this.facing * 14, feet: this.y + 62 }; }
  private get bare() { return this.mode === 'tired' || this.mode === 'held' || this.mode === 'shake'; }

  wake() { this.set('soar', 1100); }
  grab() { this.set('held', SYLPHE.clingMs); this.onPhase?.('held'); }

  areas() {
    // しがみついている間は、真下から振っても当たる
    return this.held ? [new Phaser.Geom.Rectangle(this.x - 80, this.y - 50, 160, 130)] : super.areas();
  }

  protected blocks(b: Blow) { return !this.bare && this.mode !== 'sleep' && b.kind !== 'quake' && this.mode !== 'dive'; }
  protected damageRate(b: Blow) { return this.held ? 1 : this.bare ? (b.kind === 'echo' ? 1 : 0.6) : SYLPHE.shield; }
  protected onHit() {
    if (!this.raged && this.hp > 0 && this.ratio <= 0.5) { this.raged = true; this.onPhase?.('storm'); }
  }

  private set(mode: Mode, ms: number) { this.mode = mode; this.timer = ms; }
  private fly(x: number, y: number, max: number, dt: number) {
    const v = this.body.velocity, k = Math.min(1, dt / 170), c = (n: number) => Math.max(-max, Math.min(max, n * 2.4));
    this.body.setVelocity(v.x + (c(x - this.x) - v.x) * k, v.y + (c(y - this.y) - v.y) * k);
  }

  protected think(dt: number, target: Target) {
    const W = this.grid.cols * TILE, high = this.floor - SYLPHE.altitude;
    const haste = this.raged ? 0.82 : 1;
    const dx = target.x - this.x;
    const bob = Math.sin(this.clock / 380) * 12;
    switch (this.mode) {
      case 'sleep': this.body.setVelocity(0, 0); break;
      case 'soar': {
        this.facing = dx > 0 ? 1 : -1;
        const side = this.x < target.x ? -1 : 1;
        this.fly(Phaser.Math.Clamp(target.x + side * 230, 3.5 * TILE, W - 3.5 * TILE), high - 14 + bob, 300, dt);
        if (this.timer > 0 || target.dead) break;
        const order: Mode[] = this.raged ? ['line', 'fan', 'whirl'] : ['fan', 'line', 'whirl'];
        const next = order[this.turn++ % order.length];
        this.volley = next === 'fan' ? (this.raged ? 3 : 2) : 0;
        this.dives = next === 'line' ? (this.raged ? 2 : 1) : 0;
        this.set(next, (next === 'fan' ? 700 : next === 'line' ? 950 : 800) * haste);
        sound.screech();
        break;
      }
      case 'fan':
        this.facing = dx > 0 ? 1 : -1;
        this.fly(this.x, high + bob, 60, dt);
        if (this.timer > 0) break;
        for (let i = -2; i <= 2; i++) {
          const a = Math.atan2(target.feet - 24 - this.y, dx) + i * 0.25;
          this.onShot?.({ x: this.x, y: this.y + 12, vx: Math.cos(a) * 265, vy: Math.sin(a) * 265, left: 2400, kind: 'feather' });
        }
        sound.swing(2);
        if (--this.volley > 0) this.timer = 620 * haste;
        else this.set('tired', SYLPHE.tiredMs);
        break;
      case 'line': {
        // 端へ寄り、低い姿勢で突っ込む線を見せる
        const left = this.x < W / 2;
        this.facing = left ? 1 : -1;
        this.fly(left ? 3 * TILE : W - 3 * TILE, this.floor - 40, 760, dt);
        if (this.timer <= 0) { this.set('dive', 2000); sound.leap(); this.body.setVelocity(640 * this.facing, 0); }
        break;
      }
      case 'dive':
        this.body.setVelocity(640 * this.facing, (this.floor - 38 - this.y) * 5);
        if (this.facing > 0 ? this.x > W - 3.2 * TILE : this.x < 3.2 * TILE) {
          if (--this.dives > 0) this.set('line', 620);
          else this.set('rise', 600);
        }
        break;
      case 'rise':
        this.fly(this.x, high, 420, dt);
        if (this.timer <= 0) this.set('tired', SYLPHE.tiredMs);
        break;
      case 'whirl':
        this.facing = dx > 0 ? 1 : -1;
        this.fly(W / 2, high - 6 + bob, 420, dt);
        if (this.timer <= 0) {
          this.onWave?.(TILE, 1);
          this.onWave?.(W - TILE, -1);
          sound.gust();
          this.set('tired', SYLPHE.tiredMs);
        }
        break;
      case 'tired':
        this.fly(Phaser.Math.Clamp(this.x, 5 * TILE, W - 5 * TILE), high + 22 + bob, 90, dt);
        if (this.timer <= 0) this.set('soar', 700 * haste);
        break;
      case 'held':
        this.fly(Phaser.Math.Clamp(this.x + this.facing * 40, 5 * TILE, W - 5 * TILE), high - 20 + bob * 2, 70, dt);
        if (this.timer <= 0) { this.set('shake', 420); sound.roar(); this.onPhase?.('shake'); }
        break;
      case 'shake':
        this.body.setVelocity(Math.sin(this.clock / 20) * 90, -60);
        if (this.timer <= 0) this.set('soar', 900 * haste);
        break;
    }
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.y).setScale(this.facing, 1), r = this.rig!, { mode: m, clock } = this;
    const asleep = m === 'sleep', diving = m === 'dive', tired = m === 'tired' || m === 'held';
    const flap = asleep ? 32 : diving ? -4 : m === 'fan' ? -30 : Math.sin(clock / (m === 'tired' ? 210 : m === 'shake' ? 40 : 120)) * 30;
    if (this.raged) r.tint(0xb7a2ff); else r.tint(0xffffff);
    if (m === 'line' && this.timer < 700) {
      // 突っ込む高さと向き
      const f = 0.22 + Math.sin(clock / 45) * 0.1, y = this.floor - 62 - this.y;
      g.fillStyle(0xff7a4a, f).fillRect(40, y, 1100, 44).lineStyle(2, 0xffb090, f + 0.25).lineBetween(40, y, 1140, y).lineBetween(40, y + 44, 1140, y + 44);
    }
    const lean = diving ? 7 : m === 'fan' ? -11 : asleep ? 4 : Math.sin(clock / 620) * 2;
    for (let i = 0; i < 3; i++) r.put(`t${i}`, -34, 2 + (i - 1) * 5, 180 + (i - 1) * -13 + lean + Math.sin(clock / 230 + i) * 5, 1, 1);
    r.put('body', 0, 0, lean);
    const deg = asleep ? -26 : diving ? 21 : 40 - flap * 1.05, fold = asleep ? 0.8 : diving ? 1.05 : 0.94 - Math.abs(flap) * 0.002;
    r.put('near', 8, -11, deg, -fold, 1).put('far', 20, -13, deg + (asleep ? 0 : 9), -fold * 0.9, 0.9);
    // 脚と足環。鎖がかかるときだけ強く光る
    const sway = diving ? 38 : Math.sin(clock / 300) * 6;
    for (const [i, x] of [[1, -7], [2, 13]]) { r.put(`l${i}`, x, 19, sway); const a = ((sway + 90) * Math.PI) / 180; r.put(`r${i}`, x + Math.cos(a) * 13, 19 + Math.sin(a) * 13, sway); }
    const hx = asleep ? 58 : diving ? 70 : tired ? 58 : 60, hy = asleep ? 10 : diving ? -10 : tired ? -18 + Math.sin(clock / 210) * 3 : -29 + Math.sin(clock / 400) * 2;
    r.bone('neck', hx - 5, hy + 1, 30, -4, 32).frame('head', asleep ? 'sleep' : tired ? 'tired' : this.raged || m === 'line' || diving ? 'rage' : 'head').put('head', hx, hy, asleep ? 12 : diving ? 5 : tired ? 12 : -2);
    if (m === 'tired') { halo(g, 4, 34, 46 + Math.sin(clock / 80) * 6, 0xffd060, 0.8); star(this.shine.clear(), 3, 33, 11 + Math.sin(clock / 70) * 3); } else this.shine.clear();
    if (!this.bare && !asleep) for (let i = 0; i < 5; i++) { const a = clock / 150 + i * 1.26; crescent(g, 0, 0, 70 + (i % 3) * 10, a, a + 1, 6, 0xeefaf6, 0.6); }
    if (diving) for (let i = 0; i < 6; i++) { const y = -36 + i * 14, k = 60 + ((clock * 0.6 + i * 53) % 90); this.shine.fillStyle(0xffffff, 0.45).fillTriangle(-20 - k, y, -90 - k, y - 1.6, -90 - k, y + 1.6); }
    if (m === 'tired') for (let i = 0; i < 3; i++) { const a = clock / 210 + i * 2.1; star(this.shine, hx + Math.cos(a) * 20, hy - 34 + Math.sin(a) * 5, 4.4); }
  }
  protected get struck() { return this.flash > 0 && this.bare; }
}
