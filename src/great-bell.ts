import Phaser from 'phaser';
import type { Grid } from './areas';
import { GREAT_BELL as B, TILE } from './config';
import { type Blow, Boss, type Target } from './enemy';
import { BELL_ART } from './giants';
import { Rig, halo } from './paint';
import { sound } from './sound';

type Mode = 'sleep' | 'hover' | 'chase' | 'shake' | 'drop' | 'down' | 'voices' | 'sea' | 'side' | 'swing' | 'charge';

/** 鐘の面に浮かぶ顔の位置 */
const FACES = [[-25, -26], [27, -30], [-17, 14], [31, 22], [-42, 46], [12, 44]];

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
  private shine: Phaser.GameObjects.Graphics;
  /** 予告と霧。本体の位置や傾きに左右されないよう、別に描く */
  private fx: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, { x: home.x, y: home.y - B.altitude }, B.width, B.height, B.hp);
    this.rig = new Rig(scene, 'greatbell', BELL_ART, ['loop', 'tongue', 'body', ...FACES.map((_, i) => [`f${i}`, 'face'] as [string, string]), 'crack'], 2.6);
    this.rig.root.setDepth(22);
    this.shine = this.rig.layer();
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
    const f = this.fx.clear(), g = this.g, r = this.rig!, { mode, clock, x, y } = this, W = this.grid.cols * TILE;
    if (mode === 'sea') {
      const on = this.timer <= B.seaOnMs, floor = this.floor;
      if (on) f.fillGradientStyle(0xb7a4d6, 0xb7a4d6, 0x8a72b8, 0x8a72b8, 0, 0, 0.8, 0.8).fillRect(0, floor - 46, W, 46);
      for (let i = 0; i < 30; i++) {
        const px = ((i + 0.5) / 30) * W + Math.sin(clock / 300 + i * 2) * 12, up = on ? 30 + Math.sin(clock / 170 + i * 1.7) * 9 : 7;
        halo(f, px, floor - up / 2, on ? 44 : 26, on ? 0xd2c2ee : 0xff8ab8, on ? 0.55 : 0.4 + Math.sin(clock / 70) * 0.2);
      }
      if (on) for (let i = 0; i < 9; i++) {
        const px = ((clock * 0.05 + i * 137) % W), a = Math.sin(clock / 260 + i * 1.3);
        if (a > 0) f.fillStyle(0xf3efe6, a * 0.8).fillEllipse(px, floor - 26, 17, 21).fillStyle(0x3a2436, a).fillEllipse(px - 3.6, floor - 29, 3, 4).fillEllipse(px + 3.6, floor - 29, 3, 4).fillEllipse(px, floor - 21, 5, 7);
      }
    }
    if (mode === 'side' || mode === 'swing') for (let i = 0; i <= 22; i++) { const p = this.arc(i / 22); f.fillStyle(0xff9a5a, 0.65).fillCircle(p.x, p.y + 40, 3.4 + Math.sin(clock / 90 - i * 0.6) * 1.3); }
    if (mode === 'chase' || mode === 'shake') { const a = mode === 'shake' ? 0.32 : 0.14; f.fillGradientStyle(0xff7a4a, 0xff7a4a, 0xff7a4a, 0xff7a4a, a * 0.3, a * 0.3, a, a).fillRect(x - B.width / 2, y, B.width, this.floor - y); f.lineStyle(2, 0xffb090, a * 2).strokeEllipse(x, this.floor - 2, B.width, 10); }
    if (mode === 'charge') {
      const t = 1 - this.timer / B.chargeMs;
      halo(f, x, y, 130, 0xff9a80, 0.2 + t * 0.4);
      for (let i = 0; i < 3; i++) f.lineStyle(4, 0xffb0a0, 0.25 + t * 0.55).strokeCircle(x, y, 90 + (1 - ((clock / 700 + i / 3) % 1)) * 150);
    }
    const vx = this.body.velocity.x, tilt = mode === 'swing' ? (x - W / 2) * 0.0016 : mode === 'down' ? 0.1 : Phaser.Math.Clamp(vx * 0.0006, -0.2, 0.2) + Math.sin(clock / 420) * 0.03;
    g.setPosition(x, y).setRotation(tilt);
    const open = mode === 'down', cry = mode === 'charge' || mode === 'voices';
    r.put('loop', 0, -76).put('tongue', 0, 18, -Math.sin(clock / (mode === 'charge' ? 70 : 330)) * 12).frame('body', this.raged ? 'rage' : 'body').put('body', 0, 0).frame('crack', open ? 'open' : 'crack').put('crack', 0, 0);
    // 金属に浮かぶ、声を奪われた人々の顔
    FACES.forEach(([fx, fy], i) => r.frame(`f${i}`, cry ? 'cry' : 'face').put(`f${i}`, fx, fy + Math.sin(clock / 700 + i) * 1.5, Math.sin(i * 5) * 9).fade(`f${i}`, 0.42 + Math.sin(clock / 500 + i * 1.9) * 0.28));
    const s = this.shine.clear();
    if (open) {
      halo(f, x, y, 130 + Math.sin(clock / 90) * 8, 0xffd060, 0.6);
      for (const [a, b] of [[4, -26], [2, 0], [-30, 12]]) halo(s, a, b, 34 + Math.sin(clock / 80 + a) * 6, 0xffe090, 0.6);
      if (this.timer / B.downMs < 0.3) f.lineStyle(3, 0xff7a4a, 0.7).strokeCircle(x, y, 84);
    } else for (const [a, b] of [[4, -30], [-28, 4]]) halo(s, a, b, 22, 0x9a7ae0, 0.35 + Math.sin(clock / 300) * 0.12);
  }
}
