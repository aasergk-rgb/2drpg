import Phaser from 'phaser';
import type { Grid } from './areas';
import { GREAT_BELL as B, TILE } from './config';
import { type Blow, Boss, INK, type Target } from './enemy';
import { sound } from './sound';

type Mode = 'sleep' | 'hover' | 'chase' | 'shake' | 'drop' | 'down' | 'voices' | 'sea' | 'side' | 'swing' | 'charge';

/**
 * 砕けた大鐘。宙に浮いている間は何も通さない。
 * 落ちてきて床に刺さった間だけ、割れ目から中へ剣が届く。鳴らす前に静寂を使えば、こちらから落とせる。
 */
export class GreatBell extends Boss {
  readonly xp = B.xp;
  private mode: Mode = 'sleep';
  private turn = 0;
  private again = 0;
  private from = 1;
  private raged = false;
  private floor: number;
  /** 予告と霧。本体の位置や傾きに左右されないよう、別に描く */
  private fx: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, { x: home.x, y: home.y - B.altitude }, B.width, B.height, B.hp);
    this.floor = home.y;
    this.g.setDepth(22);
    this.fx = scene.add.graphics().setDepth(21);
  }

  get flies() { return true; }
  get awake() { return this.mode !== 'sleep'; }
  get harmful() { return this.alive && (this.mode === 'drop' || this.mode === 'swing'); }
  get guardText() { return 'ひびかない'; }
  get hushText() { return '大鐘が落ちた! 割れ目をねらえ!'; }

  wake() { this.set('hover', 1200); }
  hush() {
    if (!this.alive || this.mode !== 'charge') return false;
    this.again = 0;
    this.set('drop', 3000);
    this.long = true;
    return true;
  }
  private long = false;

  hazards() {
    if (this.mode !== 'sea' || this.timer > B.seaOnMs) return [];
    return [new Phaser.Geom.Rectangle(0, this.floor - 44, this.grid.cols * TILE, 44)];
  }
  kill() {
    super.kill();
    this.fx.clear();
  }
  protected blocks() { return this.mode !== 'down'; }
  protected damageRate(b: Blow) { return b.kind === 'quake' ? 1.6 : 1; }
  protected onHit() {
    if (!this.raged && this.hp > 0 && this.ratio <= 0.5) { this.raged = true; this.onPhase?.('bell'); }
  }
  private set(mode: Mode, ms: number) { this.mode = mode; this.timer = ms; }
  private fly(x: number, y: number, max: number, dt: number) {
    const v = this.body.velocity, k = Math.min(1, dt / 150), c = (n: number) => Phaser.Math.Clamp(n * 2.8, -max, max);
    this.body.setVelocity(v.x + (c(x - this.x) - v.x) * k, v.y + (c(y - this.y) - v.y) * k);
  }
  /** 振り子の通り道。端は高く、中央で床をかすめる */
  private arc(t: number) {
    const W = this.grid.cols * TILE, a = Math.cos(t * Math.PI) * this.from;
    return { x: W / 2 + a * W * 0.36, y: this.floor - B.height / 2 - 10 - a * a * 250 };
  }

  protected think(dt: number, target: Target) {
    const W = this.grid.cols * TILE, high = this.floor - B.altitude, haste = this.raged ? 0.8 : 1;
    const bob = Math.sin(this.clock / 420) * 9;
    switch (this.mode) {
      case 'sleep': this.body.setVelocity(0, Math.cos(this.clock / 500) * 8); break;
      case 'hover': {
        this.fly(W / 2 + Math.sin(this.clock / 900) * 90, high + bob, 260, dt);
        if (this.timer > 0 || target.dead) break;
        const order: Mode[] = ['chase', 'voices', 'charge', 'sea', 'chase', 'side', 'charge'];
        const next = order[this.turn++ % order.length];
        this.again = next === 'chase' ? (this.raged ? 1 : 0) : this.raged ? 4 : 3;
        if (next === 'chase') this.set('chase', 1000 * haste);
        else if (next === 'voices') this.set('voices', 700);
        else if (next === 'sea') { this.set('sea', B.seaMs + B.seaOnMs); sound.gust(); this.onPhase?.('sea'); }
        else if (next === 'side') { this.from = target.x > W / 2 ? -1 : 1; this.set('side', 1100); }
        else { this.set('charge', B.chargeMs * (this.raged ? 0.9 : 1)); sound.choir(); this.onPhase?.('charge'); }
        break;
      }
      case 'chase':
        this.fly(Phaser.Math.Clamp(target.x, 3 * TILE, W - 3 * TILE), high - 20, 460, dt);
        if (this.timer <= 0) this.set('shake', 430 * haste);
        break;
      case 'shake':
        this.body.setVelocity(Math.sin(this.clock / 14) * 90, 0);
        if (this.timer <= 0) { this.set('drop', 3000); this.long = false; }
        break;
      case 'drop': {
        this.body.setVelocity(0, Math.min(980, this.body.velocity.y + dt * 3.2));
        const bottom = this.floor - B.height / 2;
        if (this.y < bottom - 8 && this.timer > 0) break;
        this.body.reset(this.x, bottom);
        this.onSlam?.(true);
        if (!this.long) { this.onWave?.(this.x, 1); this.onWave?.(this.x, -1); }
        sound.bell(98, 3, 0.7);
        if (this.again-- > 0) this.set('chase', 1100);
        else this.set('down', this.long ? B.downMs + 1200 : B.downMs);
        break;
      }
      case 'down':
        this.body.setVelocity(0, 0);
        if (this.timer <= 0) this.set('hover', 1100 * haste);
        break;
      case 'voices':
        this.fly(W / 2, high + bob, 260, dt);
        if (this.timer > 0) break;
        if (this.again-- > 0) {
          const n = this.raged ? 14 : 11, off = this.again * 0.19;
          for (let i = 0; i < n; i++) {
            const a = off + (i / n) * Math.PI * 2;
            this.onShot?.({ x: this.x, y: this.y + 40, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, left: 3600, kind: 'note' });
          }
          sound.bell(392, 1, 0.3);
          this.timer = 850 * haste;
        } else this.set('hover', 700);
        break;
      case 'sea':
        this.fly(W / 2, high - 26 + bob, 260, dt);
        if (this.timer <= 0) this.set('hover', 600);
        break;
      case 'side': {
        const p = this.arc(0);
        this.fly(p.x, p.y, 620, dt);
        if (this.timer <= 0) { this.set('swing', B.swingMs); sound.roar(); }
        break;
      }
      case 'swing': {
        const p = this.arc(1 - Math.max(0, this.timer) / B.swingMs);
        this.body.reset(p.x, p.y);
        if (this.timer > 0) break;
        if (this.raged && this.again > 0) { this.again = 0; this.from *= -1; this.set('swing', B.swingMs); }
        else this.set('hover', 700);
        break;
      }
      case 'charge':
        this.fly(W / 2, high + 20 + Math.sin(this.clock / 40) * 3, 260, dt);
        if (this.timer > 0) break;
        this.onSlam?.(true);
        this.onWave?.(W / 2, 1);
        this.onWave?.(W / 2, -1);
        for (let i = 0; i < 9; i++) this.onShot?.({ x: W * (i + 0.5) / 9, y: 90, vx: 0, vy: 235, left: 2600, kind: 'note' });
        sound.bell(65, 4, 0.8);
        this.set('hover', 1300);
        break;
    }
  }

  protected paint() {
    const f = this.fx.clear(), g = this.g;
    const { mode, clock, x, y } = this, W = this.grid.cols * TILE;
    if (mode === 'sea') {
      const on = this.timer <= B.seaOnMs, floor = this.floor;
      for (let i = 0; i < 24; i++) {
        const px = ((i + 0.5) / 24) * W + Math.sin(clock / 300 + i * 2) * 12, up = on ? 30 + Math.sin(clock / 170 + i * 1.7) * 9 : 7;
        f.fillStyle(on ? 0xb7a4d6 : 0xff9ac0, on ? 0.6 : 0.4 + Math.sin(clock / 70) * 0.2).fillEllipse(px, floor - up / 2, 78, up + 14);
      }
      if (on) for (let i = 0; i < 9; i++) {
        const px = ((clock * 0.05 + i * 137) % W), a = Math.sin(clock / 260 + i * 1.3);
        if (a > 0) f.fillStyle(0xf3efe6, a * 0.8).fillEllipse(px, floor - 26, 17, 21).fillStyle(INK, a).fillEllipse(px, floor - 21, 5, 6);
      }
    }
    if (mode === 'side' || mode === 'swing') for (let i = 0; i <= 22; i++) {
      const p = this.arc(i / 22);
      f.fillStyle(0xff9a5a, 0.5).fillCircle(p.x, p.y + 40, 4.5);
    }
    if (mode === 'chase' || mode === 'shake') f.fillStyle(0xff7a4a, mode === 'shake' ? 0.3 : 0.13).fillRect(x - B.width / 2, y, B.width, this.floor - y);
    if (mode === 'charge') {
      const t = 1 - this.timer / B.chargeMs;
      for (let i = 0; i < 3; i++) f.lineStyle(4, 0xffb0a0, 0.25 + t * 0.55).strokeCircle(x, y, 90 + (1 - ((clock / 700 + i / 3) % 1)) * 150);
    }
    const vx = this.body.velocity.x, tilt = mode === 'swing' ? (x - W / 2) * 0.0016 : mode === 'down' ? 0.1 : Phaser.Math.Clamp(vx * 0.0006, -0.2, 0.2) + Math.sin(clock / 420) * 0.03;
    g.setPosition(x, y).setRotation(tilt);
    const white = this.flash > 0, c = (n: number) => (white ? 0xffffff : n), open = mode === 'down';
    const metal = c(this.raged ? 0xa8705a : 0xb98a45), light = c(this.raged ? 0xd99a78 : 0xe5bd66), dark = c(0x7a5636);
    const shape = (k: number) => [
      { x: -20 - k, y: -66 - k }, { x: 20 + k, y: -66 - k }, { x: 39 + k, y: -44 }, { x: 47 + k, y: 0 }, { x: 55 + k, y: 32 }, { x: 72 + k, y: 56 + k }, { x: -72 - k, y: 56 + k }, { x: -55 - k, y: 32 }, { x: -47 - k, y: 0 }, { x: -39 - k, y: -44 },
    ];
    // 吊り手と、4つの欠片をつなぐ霧
    g.lineStyle(13, INK).strokeCircle(0, -76, 15).lineStyle(7, dark).strokeCircle(0, -76, 15);
    // 舌
    const lick = Math.sin(clock / (mode === 'charge' ? 70 : 330)) * 13;
    g.lineStyle(11, INK).lineBetween(0, 20, lick, 68).lineStyle(6, dark).lineBetween(0, 20, lick, 68);
    g.fillStyle(INK).fillCircle(lick, 72, 15).fillStyle(dark).fillCircle(lick, 72, 11.5);
    g.fillStyle(INK).fillPoints(shape(4), true).fillStyle(metal).fillPoints(shape(0), true);
    g.fillStyle(light, 0.8).fillPoints([{ x: -17, y: -61 }, { x: -6, y: -61 }, { x: -21, y: 30 }, { x: -41, y: 48 }, { x: -38, y: 0 }, { x: -31, y: -42 }], true);
    g.fillStyle(dark).fillRect(-46, -8, 92, 5).fillRect(-54, 30, 108, 6).fillRect(-38, -44, 76, 4);
    // 割れ目。開いている間は中の光がこぼれる
    const glow = open ? 0xffe9a0 : 0x9d86c8, wide = open ? 1.9 + Math.sin(clock / 70) * 0.3 : 1;
    for (const line of [[[-2, -64], [9, -38], [-7, -14], [11, 12], [0, 54]], [[-7, -14], [-29, -2], [-34, 22], [-58, 40]], [[11, 12], [31, 4], [40, -20]]]) {
      for (const [w, col, a] of [[8 * wide, INK, 1], [4.6 * wide, glow, 0.95]] as const) {
        g.lineStyle(w, col, a);
        for (let i = 1; i < line.length; i++) g.lineBetween(line[i - 1][0], line[i - 1][1], line[i][0], line[i][1]);
      }
    }
    // 金属に浮かぶ、声を奪われた人々の顔
    for (const [i, [fx, fy]] of [[-25, -24], [27, -30], [-16, 12], [29, 26], [-42, 46], [8, 44]].entries()) {
      const a = 0.32 + Math.sin(clock / 500 + i * 1.9) * 0.22, cry = mode === 'charge' || mode === 'voices';
      g.fillStyle(c(0xf3e6c8), a).fillEllipse(fx, fy, 15, 18).fillStyle(INK, a + 0.2).fillEllipse(fx - 3, fy - 2, 2.6, 3.4).fillEllipse(fx + 3, fy - 2, 2.6, 3.4).fillEllipse(fx, fy + 5, 4, cry ? 6.5 : 2.4);
    }
    g.setRotation(0);
    if (open) {
      g.fillStyle(0xffe9a0, 0.13 + Math.sin(clock / 90) * 0.05).fillCircle(0, 0, 96);
      const t = this.timer / B.downMs;
      if (t < 0.3) g.lineStyle(3, 0xff7a4a, 0.7).strokeCircle(0, 0, 84);
    }
  }
}
