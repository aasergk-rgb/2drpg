import Phaser from 'phaser';
import type { Grid } from './areas';
import { SYLPHE, TILE } from './config';
import { type Blow, Boss, INK, type Shot, type Target } from './enemy';
import { sound } from './sound';

type Mode = 'sleep' | 'soar' | 'fan' | 'line' | 'dive' | 'rise' | 'whirl' | 'tired' | 'held' | 'shake';

/**
 * 嵐鳥シルフェ。風をまとって高く飛び、剣も響弾もそらす。
 * 攻撃のあとに風がやむと足環が光るので、共鳴鎖で飛びついて空中で斬る。
 */
export class Sylphe extends Boss {
  readonly xp = SYLPHE.xp;
  onShot?: (s: Shot) => void;
  private mode: Mode = 'sleep';
  private turn = 0;
  private raged = false;
  private dives = 0;
  private volley = 0;
  private floor: number;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, SYLPHE.width, SYLPHE.height, SYLPHE.hp);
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
    const g = this.g.setPosition(this.x, this.y).setScale(this.facing, 1);
    const m = this.mode, white = this.flash > 0 && this.bare;
    const body = white ? 0xffffff : this.raged ? 0x5b5fa0 : 0x4f86a8, pale = white ? 0xffffff : 0xdcebea, dark = white ? 0xffffff : this.raged ? 0x3d3f78 : 0x35627f;
    const asleep = m === 'sleep', diving = m === 'dive';
    const flap = asleep ? 26 : diving ? -6 : m === 'fan' ? -34 : Math.sin(this.clock / (m === 'tired' ? 210 : m === 'shake' ? 40 : 120)) * 30;
    if (m === 'line' && this.timer < 700) {
      // 突っ込む高さと向き
      const f = 0.25 + Math.sin(this.clock / 45) * 0.12;
      g.fillStyle(0xff7a4a, f).fillRect(40, this.floor - 62 - this.y, 1100, 44);
    }
    // 尾
    for (let i = -1; i <= 1; i++) {
      const y = i * 9 + Math.sin(this.clock / 230 + i) * 5;
      g.fillStyle(INK).fillTriangle(-34, -7, -34, 11, -104, y + 4);
      g.fillStyle(i ? dark : body).fillTriangle(-34, -4, -34, 8, -97, y + 4);
    }
    const wing = (side: number, c: number) => {
      const s = side < 0 ? 0.86 : 1, x0 = side < 0 ? 6 : -4;
      const pts = (k: number) => [
        { x: x0 + 16 + k, y: -10 - k }, { x: x0 + 8, y: -46 * s + flap * 0.8 - k }, { x: x0 - 28 * s, y: -78 * s + flap * 1.9 - k * 1.6 },
        { x: x0 - 74 * s - k, y: -70 * s + flap * 2.5 }, { x: x0 - 52 * s, y: -46 * s + flap * 1.8 + k }, { x: x0 - 60 * s - k, y: -34 * s + flap * 1.6 },
        { x: x0 - 38 * s, y: -20 * s + flap + k }, { x: x0 - 40 * s, y: -7 + flap * 0.5 + k }, { x: x0 - 20, y: 6 + k },
      ];
      g.fillStyle(INK).fillPoints(pts(3), true);
      g.fillStyle(c).fillPoints(pts(0), true);
    };
    wing(-1, dark);
    this.blob(0, 0, 92, 48, body);
    g.fillStyle(pale).fillEllipse(10, 9, 62, 26);
    // 脚と、光る足環。鎖がかかるときだけ強く光る
    this.limb(-4, 20, -8, 36, 5, 0xd9a24a);
    this.limb(12, 20, 13, 37, 5, 0xd9a24a);
    if (m === 'tired') g.fillStyle(0xffd872, 0.32 + Math.sin(this.clock / 80) * 0.14).fillCircle(4, 34, 34);
    for (const x of [-7, 13]) g.lineStyle(6, INK).strokeCircle(x, 32, 7).lineStyle(3.5, m === 'tired' || this.held ? 0xffd872 : 0x9c8a62).strokeCircle(x, 32, 7);
    // 首と頭。冠羽に大鐘の欠片
    this.limb(36, -8, 54, asleep ? 6 : -22, 19, body);
    const hx = 60, hy = asleep ? 8 : -28;
    this.blob(hx, hy, 32, 28, body);
    g.fillStyle(INK).fillTriangle(hx + 12, hy - 8, hx + 40, hy + 3, hx + 12, hy + 10);
    g.fillStyle(0xe5ab3d).fillTriangle(hx + 13, hy - 5, hx + 35, hy + 3, hx + 13, hy + 7);
    if (asleep) g.lineStyle(3, INK).lineBetween(hx, hy, hx + 9, hy + 1);
    else {
      g.fillStyle(INK).fillEllipse(hx + 5, hy - 2, 9, 10).fillStyle(this.raged ? 0xff7a4a : 0xffe08a).fillEllipse(hx + 6, hy - 2, 6, m === 'tired' ? 3 : 7);
    }
    g.fillStyle(0xffd872, 0.25).fillCircle(hx - 8, hy - 22, 19);
    g.fillStyle(INK).fillTriangle(hx - 18, hy - 9, hx + 3, hy - 12, hx - 16, hy - 40);
    g.fillStyle(0xf3bd4c).fillTriangle(hx - 14, hy - 12, hx, hy - 14, hx - 13, hy - 34);
    wing(1, body);
    if (!this.bare && !asleep) {
      for (let i = 0; i < 5; i++) {
        const a = this.clock / 150 + i * 1.26;
        g.lineStyle(4, 0xeefaf6, 0.6).beginPath().arc(0, 0, 66 + (i % 3) * 9, a, a + 0.8).strokePath();
      }
    }
    if (m === 'tired') for (let i = 0; i < 3; i++) g.fillStyle(0xeefaf6, 0.8).fillCircle(hx + 16 + Math.sin(this.clock / 200 + i * 2) * 14, hy - 26 - i * 4, 3);
  }
}
