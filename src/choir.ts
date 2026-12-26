import Phaser from 'phaser';
import type { Grid } from './areas';
import { CHOIR, TILE } from './config';
import { type Blow, Boss, Enemy, INK, type Target } from './enemy';
import { sound } from './sound';

type Mode = 'sleep' | 'gather' | 'notes' | 'pillars' | 'charge' | 'shout' | 'reveal';
interface Seat { x: number; y: number; gx: number; gy: number; show: number; glow: number }

/** 本体に似せた幻の歌い手。斬ると音符をばらまいて消える */
export class Singer extends Enemy {
  readonly xp = 0;
  open = false;
  onPop?: () => void;
  constructor(scene: Phaser.Scene, grid: Grid, readonly seat: Seat) {
    super(scene, grid, { x: seat.x, y: seat.y }, CHOIR.width, CHOIR.height, 1);
    this.body.moves = false;
  }
  get flies() { return true; }
  get harmful() { return false; }
  /** 体力の表示や経験値の対象にしない */
  get isBoss() { return true; }
  get guardText() { return this.open ? '' : 'とどかない'; }
  hit() {
    if (this.open) { this.open = false; this.onPop?.(); }
    return 0;
  }
  protected think() { this.box.setPosition(this.seat.x, this.seat.y); }
  protected paint() {}
}

/**
 * 声なき聖歌隊。力をためる合唱を「静寂」で止めると、歌い手たちが降りてくる。
 * 静けさの中でも、ひとりだけ口を動かしている者が本体。
 */
export class Choir extends Boss {
  readonly xp = CHOIR.xp;
  readonly singers: Singer[] = [];
  private mode: Mode = 'sleep';
  private turn = 0;
  private raged = false;
  private found = false;
  private seats: Seat[] = [];
  /** 本体の席 */
  private me = 0;
  private count = 5;
  private volley = 0;
  private aims: number[] = [];
  private pillars: number[] = [];
  private floor: number;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, CHOIR.width, CHOIR.height, CHOIR.hp);
    this.floor = home.y;
    this.body.moves = false;
    this.g.setDepth(22);
    for (let i = 0; i < 7; i++) {
      const p = this.high(i, 7);
      this.seats.push({ ...p, gx: p.x, gy: p.y, show: i < 5 ? 1 : 0, glow: 0 });
      if (i > 0) {
        const s = new Singer(scene, grid, this.seats[i]);
        s.onPop = () => this.pop(s);
        this.singers.push(s);
      }
    }
    this.line();
    this.seats.forEach((s) => { s.x = s.gx; s.y = s.gy; });
    this.box.setPosition(this.seats[0].x, this.seats[0].y);
  }

  get flies() { return true; }
  get awake() { return this.mode !== 'sleep'; }
  get harmful() { return false; }
  get guardText() { return 'とどかない'; }
  get hushText() { return '合唱が止まった! 口の動いている者を探せ!'; }
  /** 合唱の力をためている途中か */
  get charging() { return this.alive && this.mode === 'charge'; }

  wake() { this.set('gather', 1300); }

  kill() {
    super.kill();
    this.singers.forEach((s) => s.alive && s.kill());
  }

  /** 静寂を受けたとき。合唱を止められたら true */
  hush() {
    if (!this.charging) return false;
    this.found = false;
    // 床の席を混ぜて、本体の場所を毎回変える
    const n = this.raged ? 5 : 3, W = this.grid.cols * TILE;
    const others = Phaser.Utils.Array.Shuffle(this.singers.map((_, i) => i + 1).filter((i) => i < this.count)).slice(0, n - 1);
    const down = Phaser.Utils.Array.Shuffle([0, ...others]);
    this.seats.forEach((s, i) => {
      const k = down.indexOf(i);
      s.show = k >= 0 ? 1 : 0;
      if (k < 0) return;
      s.gx = W * (n === 3 ? [0.24, 0.5, 0.76][k] : [0.14, 0.32, 0.5, 0.68, 0.86][k]);
      s.gy = this.floor - CHOIR.height / 2 - 4;
    });
    this.singers.forEach((s) => { s.open = down.includes(this.seats.indexOf(s.seat)); });
    this.set('reveal', CHOIR.revealMs - (this.raged ? 500 : 0));
    return true;
  }

  private pop(s: Singer) {
    s.seat.show = 0;
    sound.burst();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI + (i + 0.5) * (Math.PI / 6);
      this.note(s.seat.x, s.seat.y - 10, Math.cos(a) * 190, Math.sin(a) * 190);
    }
    this.onPhase?.('fake');
  }
  private note(x: number, y: number, vx: number, vy: number) { this.onShot?.({ x, y, vx, vy, left: 3000, kind: 'note' }); }

  protected blocks(_: Blow) { return this.mode !== 'reveal'; }
  protected damageRate(b: Blow) { return b.kind === 'chain' ? 0.5 : 1; }
  protected onHit() {
    if (!this.found) {
      // 本体を見つけたら、幻は消える
      this.found = true;
      this.singers.forEach((s) => { s.open = false; s.seat.show = 0; });
      this.onPhase?.('found');
    }
    if (!this.raged && this.hp > 0 && this.ratio <= 0.5) {
      this.raged = true;
      this.count = 7;
      this.onPhase?.('grief');
    }
  }

  hazards() {
    if (this.mode !== 'pillars' || this.timer > CHOIR.pillarOnMs) return [];
    return this.pillars.map((x) => new Phaser.Geom.Rectangle(x - 26, 0, 52, this.floor));
  }

  private set(mode: Mode, ms: number) { this.mode = mode; this.timer = ms; }
  private high(i: number, n: number) {
    const W = this.grid.cols * TILE, k = i - (n - 1) / 2;
    return { x: W / 2 + k * (n > 5 ? 118 : 138), y: this.floor - CHOIR.altitude + Math.abs(k) * 15 };
  }
  /** 高いところに弧を描いて並ぶ。本体の位置も入れ替わる */
  private line() {
    const order = Phaser.Utils.Array.Shuffle(Array.from({ length: this.count }, (_, i) => i));
    this.seats.forEach((s, i) => {
      s.show = i < this.count ? 1 : 0;
      if (i >= this.count) return;
      const p = this.high(order[i], this.count);
      s.gx = p.x;
      s.gy = p.y;
    });
    this.singers.forEach((s) => { s.open = false; });
  }

  protected think(dt: number, target: Target) {
    const W = this.grid.cols * TILE, haste = this.raged ? 0.82 : 1;
    const k = 1 - Math.exp(-dt / (this.mode === 'reveal' ? 210 : 300));
    this.seats.forEach((s) => { s.x += (s.gx - s.x) * k; s.y += (s.gy - s.y) * k; s.glow = Math.max(0, s.glow - dt / 260); });
    this.box.setPosition(this.seats[this.me].x, this.seats[this.me].y);
    if (this.mode === 'sleep' || target.dead) return;
    if (this.mode === 'notes' && this.volley > 0 && this.aims.length && this.timer < 260 * haste) {
      for (const i of this.aims) {
        const s = this.seats[i], a = Math.atan2(target.feet - 24 - s.y, target.x - s.x);
        this.note(s.x, s.y - 14, Math.cos(a) * 205, Math.sin(a) * 205);
      }
      sound.bell(660, 0.7, 0.2);
      this.aims = [];
    }
    if (this.mode === 'charge') this.seats.forEach((s) => { s.glow = 1; });
    if (this.timer > 0) return;
    if (this.mode === 'gather' || this.mode === 'shout') {
      const order: Mode[] = ['notes', 'charge', 'pillars', 'charge'];
      const next = order[this.turn++ % order.length];
      if (next === 'notes') { this.volley = this.raged ? 4 : 3; this.aim(); this.set('notes', 880 * haste); }
      if (next === 'charge') { this.set('charge', CHOIR.chargeMs * (this.raged ? 0.88 : 1)); sound.choir(); this.onPhase?.('charge'); }
      if (next === 'pillars') { this.volley = this.raged ? 3 : 2; this.raise(target.x); }
    } else if (this.mode === 'notes') {
      if (--this.volley > 0) { this.aim(); this.timer = 880 * haste; } else this.set('gather', 700);
    } else if (this.mode === 'pillars') {
      if (--this.volley > 0) this.raise(target.x); else this.set('gather', 700);
    } else if (this.mode === 'charge') {
      // 止められなかった合唱。両側から波が走り、音符が降る
      this.onWave?.(W / 2, 1);
      this.onWave?.(W / 2, -1);
      this.onSlam?.(true);
      for (const s of this.seats) if (s.show) this.note(s.x, s.y + 20, (s.x - W / 2) * 0.3, 215);
      this.set('shout', 1400);
    } else if (this.mode === 'reveal') {
      this.line();
      this.set('gather', 1000);
    }
  }
  private aim() {
    this.aims = Phaser.Utils.Array.Shuffle(Array.from({ length: this.count }, (_, i) => i)).slice(0, this.raged ? 3 : 2);
    this.aims.forEach((i) => { this.seats[i].glow = 1.6; });
  }
  private raise(x: number) {
    const W = this.grid.cols * TILE;
    const spots = [x, x + 170, x - 170, x + 340, x - 340].filter((p) => p > 50 && p < W - 50);
    this.pillars = spots.slice(0, this.raged ? 4 : 3);
    this.set('pillars', CHOIR.pillarMs + CHOIR.pillarOnMs);
    sound.gust();
  }

  protected paint() {
    const g = this.g.setPosition(0, 0).setScale(1);
    if (this.mode === 'pillars') {
      const on = this.timer <= CHOIR.pillarOnMs;
      for (const x of this.pillars) {
        if (!on) {
          g.fillStyle(0xff9ac0, 0.16 + Math.sin(this.clock / 45) * 0.08).fillRect(x - 26, 0, 52, this.floor);
          g.fillStyle(0xffc4da, 0.8).fillEllipse(x, this.floor - 2, 60, 9);
          continue;
        }
        g.fillStyle(0xbfa8e0, 0.42).fillRect(x - 26, 0, 52, this.floor);
        for (let i = 0; i < 14; i++) {
          const y = this.floor - ((this.clock * 0.9 + i * 61) % this.floor);
          g.fillStyle(i % 2 ? 0xe9dcfa : 0xffffff, 0.6).fillEllipse(x + Math.sin(i * 2.4) * 15, y, 17, 46);
        }
      }
    }
    this.seats.forEach((s, i) => { if (s.show || s.y < this.floor - 120) this.singer(s, i); });
  }

  private singer(s: Seat, i: number) {
    if (!s.show) return;
    const { g } = this;
    const real = i === this.me, hushed = this.mode === 'reveal', asleep = this.mode === 'sleep';
    const white = real && this.flash > 0, c = (n: number) => (white ? 0xffffff : n);
    const bob = hushed && !real ? 0 : Math.sin(this.clock / 420 + i * 1.7) * 5;
    const x = s.x, y = s.y + bob;
    const singing = this.mode === 'charge' || s.glow > 0.3 || this.mode === 'shout' || (hushed && real);
    if (this.mode === 'charge') {
      const t = 1 - this.timer / CHOIR.chargeMs, r = 30 + ((1 - ((this.clock / 620 + i * 0.13) % 1)) * 70);
      g.lineStyle(3, 0xff9ac0, 0.25 + t * 0.6).strokeCircle(x, y - 16, r);
    } else if (s.glow > 0) g.fillStyle(0xffc4da, Math.min(0.4, s.glow * 0.3)).fillCircle(x, y - 14, 42);
    const robe = this.raged ? 0x7a5f96 : 0x64779c, pale = 0xdfe6f2;
    const sway = Math.sin(this.clock / 300 + i) * (hushed && !real ? 0 : 5);
    g.fillStyle(INK).fillPoints([{ x: x - 11, y: y - 16 }, { x: x + 11, y: y - 16 }, { x: x + 27 + sway, y: y + 36 }, { x: x + 9 + sway, y: y + 29 }, { x: x + sway, y: y + 41 }, { x: x - 10 + sway, y: y + 29 }, { x: x - 26 + sway, y: y + 36 }], true);
    g.fillStyle(c(robe)).fillPoints([{ x: x - 9, y: y - 14 }, { x: x + 9, y: y - 14 }, { x: x + 21 + sway, y: y + 31 }, { x: x + 9 + sway, y: y + 25 }, { x: x + sway, y: y + 35 }, { x: x - 10 + sway, y: y + 25 }, { x: x - 20 + sway, y: y + 31 }], true);
    g.fillStyle(c(pale), 0.85).fillTriangle(x - 8, y - 14, x + 8, y - 14, x, y + 8);
    this.limb(x - 8, y - 8, x - 5, y + 5, 6, c(robe));
    this.limb(x + 8, y - 8, x + 5, y + 5, 6, c(robe));
    this.blob(x, y + 6, 13, 9, c(pale));
    g.fillStyle(INK).fillEllipse(x, y - 27, 34, 37).fillStyle(c(robe)).fillEllipse(x, y - 28, 29, 32);
    g.fillStyle(c(0xf3efe6)).fillEllipse(x, y - 25, 21, 25);
    // 閉じた目と、口。静寂の中でも本体の口は動いている
    g.lineStyle(2, INK).lineBetween(x - 7, y - 27, x - 3, y - 26).lineBetween(x + 3, y - 26, x + 7, y - 27);
    const mouth = asleep || !singing ? 1.8 : 5 + Math.sin(this.clock / (hushed ? 150 : 90) + i) * 2.6;
    g.fillStyle(INK).fillEllipse(x, y - 18, 6, Math.max(1.8, mouth));
    if (hushed && real) {
      const t = (this.clock / 900) % 1;
      g.fillStyle(0xffd872, 0.85 * (1 - t)).fillCircle(x + 17, y - 38 - t * 22, 3.6).fillRect(x + 19.4, y - 50 - t * 22, 1.8, 12);
    }
    // 額の欠片は、本体にもまぼろしにも見える
    g.fillStyle(INK).fillTriangle(x - 6, y - 43, x + 6, y - 43, x, y - 57).fillStyle(0xf3bd4c).fillTriangle(x - 3.6, y - 44, x + 3.6, y - 44, x, y - 53);
  }
}
