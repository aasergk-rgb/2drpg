import Phaser from 'phaser';
import type { Grid } from './areas';
import { CHOIR, TILE } from './config';
import { type Blow, Boss, Enemy, type Target } from './enemy';
import { CHOIR_ART } from './giants';
import { Rig, halo } from './paint';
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
  /** 席ごとの姿 */
  private rigs: Rig[] = [];

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, CHOIR.width, CHOIR.height, CHOIR.hp);
    this.floor = home.y;
    this.body.moves = false;
    this.g.setDepth(21);
    for (let i = 0; i < 7; i++) {
      const r = new Rig(scene, 'choir', CHOIR_ART, [['a1', 'arm'], ['a2', 'arm'], 'robe', 'hands', ['face', 'shut']], 3.2);
      r.root.setDepth(22);
      this.rigs.push(r);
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
    this.rigs.forEach((r) => r.root.setVisible(false));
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
      const on = this.timer <= CHOIR.pillarOnMs, { floor, clock } = this;
      for (const x of this.pillars) {
        if (!on) {
          const a = 0.18 + Math.sin(clock / 45) * 0.08;
          g.fillGradientStyle(0xff8ab8, 0xff8ab8, 0xff8ab8, 0xff8ab8, a * 0.3, a * 0.3, a * 1.6, a * 1.6).fillRect(x - 26, 0, 52, floor);
          halo(g, x, floor - 4, 40, 0xff9ac4, 0.7);
          g.lineStyle(2, 0xffd0e2, 0.9).strokeEllipse(x, floor - 2, 58, 9);
          continue;
        }
        g.fillStyle(0xb79fe0, 0.4).fillRect(x - 26, 0, 52, floor).fillStyle(0xe6d8fa, 0.35).fillRect(x - 15, 0, 30, floor).fillStyle(0xffffff, 0.4).fillRect(x - 5, 0, 10, floor);
        for (let i = 0; i < 12; i++) halo(g, x + Math.sin(i * 2.4 + clock / 120) * 15, floor - ((clock * 0.9 + i * 71) % floor), 24, i % 2 ? 0xd8c4f6 : 0xffffff, 0.6);
        halo(g, x, floor - 6, 52, 0xe0ccff, 0.8);
      }
    }
    this.seats.forEach((s, i) => this.singer(s, i));
  }

  private singer(s: Seat, i: number) {
    const { g, clock } = this, r = this.rigs[i];
    r.root.setVisible(!!s.show);
    if (!s.show) return;
    const real = i === this.me, hushed = this.mode === 'reveal', asleep = this.mode === 'sleep', frozen = hushed && !real;
    const x = s.x, y = s.y + (frozen ? 0 : Math.sin(clock / 420 + i * 1.7) * 5);
    const singing = this.mode === 'charge' || s.glow > 0.3 || this.mode === 'shout' || (hushed && real);
    halo(g, x, y - 8, 50, 0xb8c8f0, 0.28);
    if (this.mode === 'charge') {
      const t = 1 - this.timer / CHOIR.chargeMs;
      g.lineStyle(3, 0xff9ac0, 0.25 + t * 0.6).strokeCircle(x, y - 16, 30 + (1 - ((clock / 620 + i * 0.13) % 1)) * 70);
      halo(g, x, y - 16, 46, 0xff9ac0, 0.3 + t * 0.4);
    } else if (s.glow > 0) halo(g, x, y - 14, 58, 0xff9ac4, Math.min(0.9, s.glow * 0.6));
    const sway = frozen ? 0 : Math.sin(clock / 300 + i) * 4, up = singing && !asleep ? 1 : 0;
    r.root.setPosition(x, y);
    r.put('robe', 0, -15, -sway).put('a1', -9, -10, -26 - up * 12 + sway * 0.5).put('a2', 9, -10, 26 + up * 12 + sway * 0.5, -1).put('hands', 0, 8 - up * 2);
    // 静寂の中でも、本体の口は動いている
    const mouth = asleep || !singing ? 0 : Math.sin(clock / (hushed ? 150 : 90) + i);
    r.frame('face', asleep || !singing ? 'shut' : mouth > 0 ? 'wide' : 'sing').put('face', 0, -26, sway * 0.6 - up * 2);
    r.tint(this.raged ? 0xe2b8e8 : 0xffffff);
    if (real) r.flash(this.flash > 0);
    if (hushed && real) { const t = (clock / 900) % 1; g.fillStyle(0xffd872, 0.95 * (1 - t)).fillEllipse(x + 20, y - 38 - t * 22, 8, 6).fillRect(x + 22.4, y - 52 - t * 22, 1.8, 14).fillTriangle(x + 22.4, y - 52 - t * 22, x + 30, y - 46 - t * 22, x + 22.4, y - 46 - t * 22); }
  }
}
