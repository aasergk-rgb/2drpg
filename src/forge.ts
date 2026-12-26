import Phaser from 'phaser';
import type { Grid } from './areas';
import { FORGE, TILE } from './config';
import { type Blow, Boss, INK, type Target } from './enemy';
import { sound } from './sound';

type Mode = 'sleep' | 'idle' | 'raise' | 'fist' | 'roar' | 'inhale' | 'flame' | 'open';

/**
 * 炉の巨人バルガ。胸の扉が閉じている間は剣が効かない。
 * 響弾を胸に当てるか、地面にめりこんだ拳を震波で揺らすと扉が開く。
 */
export class Forge extends Boss {
  readonly xp = FORGE.xp;
  private mode: Mode = 'sleep';
  private turn = 0;
  private echoes = 0;
  private raged = false;
  private aim = 0;
  private seal = 0;
  private waved = false;
  private openedAt = 0;
  /** めりこんだ瞬間だけ拳が危険になる */
  private impact = 0;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, FORGE.width, FORGE.height, FORGE.hp);
    this.body.setGravityY(FORGE.gravity);
  }

  get awake() { return this.mode !== 'sleep'; }
  get opened() { return this.mode === 'open'; }
  get harmful() { return this.alive && (this.mode === 'fist' || this.mode === 'flame'); }
  wake() { this.setMode('idle', 1000); }

  private fistArea() { return new Phaser.Geom.Rectangle(this.aim - 30, this.feet - 46, 60, 46); }
  areas() { return this.mode === 'fist' ? [...super.areas(), this.fistArea()] : super.areas(); }
  hazards() {
    if (this.mode === 'fist' && this.impact > 0) return [this.fistArea()];
    if (this.mode === 'flame' && this.timer < 950) {
      const x = this.x + this.facing * 60;
      return [new Phaser.Geom.Rectangle(this.facing > 0 ? x : x - 270, this.feet - 50, 270, 50)];
    }
    return [];
  }

  protected damageRate(b: Blow) { return this.opened ? 1 : b.kind === 'quake' ? 0.3 : FORGE.closed; }

  protected onHit(b: Blow) {
    if (this.opened) {
      if (this.openedAt - this.hp >= this.maxHp * FORGE.openLoss) this.timer = Math.min(this.timer, 260);
    } else if (this.awake) {
      if (b.kind === 'echo' && this.seal <= 0 && ++this.echoes >= FORGE.echoes) this.open(FORGE.openMs);
      else if (b.kind === 'quake' && this.mode === 'fist') this.open(FORGE.openMs + 900);
    }
    if (!this.raged && this.ratio <= 0.5 && this.hp > 0) { this.raged = true; this.onPhase?.('rage'); }
  }

  private open(ms: number) {
    this.echoes = 0;
    this.openedAt = this.hp;
    this.setMode('open', ms);
    this.onPhase?.('open');
  }

  private setMode(mode: Mode, ms: number) { this.mode = mode; this.timer = ms; }

  protected think(dt: number, target: Target) {
    const dx = target.x - this.x;
    const haste = this.raged ? 0.8 : 1;
    this.impact -= dt;
    this.seal -= dt;
    this.body.setVelocityX(0);
    switch (this.mode) {
      case 'sleep': break;
      case 'idle':
        this.facing = dx > 0 ? 1 : -1;
        if (Math.abs(dx) > 130) this.body.setVelocityX(FORGE.walk * this.facing);
        if (this.timer <= 0 && !target.dead) {
          const order: Mode[] = this.raged ? ['inhale', 'raise', 'roar', 'raise'] : ['raise', 'roar', 'raise'];
          const next = order[this.turn++ % order.length];
          this.setMode(next, (next === 'raise' ? 1000 : next === 'inhale' ? 950 : 750) * haste);
          if (next === 'roar') sound.roar();
        }
        break;
      case 'raise':
        if (this.timer > 500) this.aim = this.reachTo(target.x);
        if (this.timer <= 0) {
          this.setMode('fist', 1150);
          this.impact = 90;
          this.waved = false;
          this.onSlam?.(true);
        }
        break;
      case 'fist':
        // 拳が落ちてから、ひと呼吸おいて波が広がる
        if (this.timer <= 720 && !this.waved) {
          this.waved = true;
          this.onWave?.(this.aim, 1);
          this.onWave?.(this.aim, -1);
        }
        if (this.timer <= 0) this.setMode('idle', 900 * haste); break;
      case 'roar':
        if (this.timer <= 0) {
          const n = this.raged ? 6 : 4;
          // 1つは必ず主人公の頭上に落とし、残りは散らす
          this.onRain?.(Array.from({ length: n }, (_, i) => (i === 0 ? target.x : (2 + Math.random() * (this.grid.cols - 4)) * TILE)));
          this.setMode('idle', 1500 * haste);
        }
        break;
      case 'inhale': if (this.timer <= 0) { this.setMode('flame', 1000); sound.boom(); } break;
      case 'flame': if (this.timer <= 0) this.setMode('idle', 1000 * haste); break;
      case 'open': if (this.timer <= 0) { this.setMode('idle', 700); this.seal = FORGE.sealMs; sound.gate(); this.onPhase?.('close'); } break;
    }
  }

  private reachTo(x: number) {
    const side = Math.max(75, Math.min(FORGE.reach, Math.abs(x - this.x)));
    return Phaser.Math.Clamp(this.x + this.facing * side, 1.8 * TILE, (this.grid.cols - 1.8) * TILE);
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const m = this.mode, white = this.flash > 0 && this.opened;
    const iron = white ? 0xffffff : 0x5d6470, dark = white ? 0xffffff : 0x414853, trim = 0xc99746;
    const heat = this.raged ? 0xff6a3a : 0xffa03c;
    const kneel = m === 'open' || m === 'sleep' ? 34 : 0;
    const bob = Math.sin(this.clock / 420) * 2;
    const plate = (x: number, y: number, w: number, h: number, c: number, r = 10) => {
      g.fillStyle(INK).fillRoundedRect(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6, r + 2);
      g.fillStyle(c).fillRoundedRect(x - w / 2, y - h / 2, w, h, r);
    };
    const by = -86 + kneel + bob;

    // 奥の腕と脚
    plate(-54, by + 14, 28, 66, dark);
    plate(-26, -20 + kneel * 0.2, 32, 42 - kneel * 0.6, dark);
    plate(26, -20 + kneel * 0.2, 32, 42 - kneel * 0.6, dark);
    // 煙突と胴
    plate(-26, by - 58, 18, 34, dark, 4);
    for (let i = 0; i < 3; i++) {
      const t = ((this.clock / 1400 + i / 3) % 1);
      g.fillStyle(0xb8b0a8, 0.35 * (1 - t)).fillCircle(-26 - t * 18, by - 80 - t * 50, 7 + t * 12);
    }
    plate(0, by, 108, 92, iron, 18);
    g.fillStyle(trim).fillRect(-50, by - 32, 100, 5).fillRect(-50, by + 32, 100, 5);
    for (let i = -2; i <= 2; i++) g.fillStyle(INK).fillCircle(i * 21, by - 29.5, 2.4).fillCircle(i * 21, by + 34.5, 2.4);

    // 胸の炉
    const glow = this.seal > 0 ? 0.18 : 0.6 + Math.sin(this.clock / 140) * 0.2 + this.echoes * 0.3;
    g.fillStyle(INK).fillRoundedRect(-24, by - 23, 62, 50, 8);
    if (this.opened) {
      g.fillStyle(heat).fillRoundedRect(-20, by - 19, 54, 42, 6);
      g.fillStyle(0xffe08a).fillEllipse(7, by + 3, 36, 30).fillStyle(0xffffff).fillEllipse(7, by + 5, 17, 15);
      plate(-34, by + 2, 11, 50, 0x7d848f, 4);
      plate(48, by + 2, 11, 50, 0x7d848f, 4);
    } else {
      g.fillStyle(0x7d848f).fillRoundedRect(-20, by - 19, 26, 42, 4).fillRoundedRect(8, by - 19, 26, 42, 4);
      g.fillStyle(heat, Math.min(1, glow)).fillRect(5, by - 17, 4, 38);
      g.fillStyle(heat, Math.min(1, glow)).fillRect(-15, by - 10, 15, 4).fillRect(14, by - 10, 15, 4).fillRect(-15, by + 1, 15, 4).fillRect(14, by + 1, 15, 4);
    }

    // 頭
    const hy = by - 62 + (m === 'inhale' ? -7 : 0);
    plate(16, hy, 46, 32, iron, 10);
    g.fillStyle(INK).fillRect(8, hy - 7, 32, 12);
    g.fillStyle(m === 'sleep' ? 0x5a4640 : heat).fillRect(13, hy - 4, 8, 6).fillRect(27, hy - 4, 8, 6);
    // 兜に埋まった大鐘の欠片
    g.fillStyle(0xffd872, 0.25).fillCircle(8, hy - 22, 20);
    g.fillStyle(INK).fillTriangle(-6, hy - 13, 22, hy - 13, 9, hy - 42);
    g.fillStyle(0xf3bd4c).fillTriangle(-1, hy - 15, 17, hy - 15, 9, hy - 36);

    // 手前の腕と拳
    const sx = 48, sy = by - 18;
    let fx = 58, fy = by + 50;
    if (m === 'raise') { fx = 66; fy = by - 92; }
    else if (m === 'fist') { fx = Math.abs(this.aim - this.x); fy = -20; }
    else if (m === 'roar') { fx = 82; fy = by - 60; }
    else if (kneel) { fx = 74; fy = -18; }
    this.limb(sx, sy, fx, fy, 20, dark);
    plate(sx, sy, 34, 34, iron, 14);
    plate(fx, fy, 46, 40, iron, 10);
    g.fillStyle(trim).fillRect(fx - 21, fy - 6, 42, 5);
    if (m === 'raise') {
      // 落ちる場所の目印
      const tx = Math.abs(this.aim - this.x);
      g.fillStyle(0xff6a3a, 0.35 + Math.sin(this.clock / 45) * 0.2).fillEllipse(tx, -3, 76, 13);
    }
    if (m === 'fist' && !this.waved) {
      // 波の予兆。床が光りながら広がったら跳ぶ合図
      const tx = Math.abs(this.aim - this.x), t = Math.min(1, (1150 - this.timer) / 320);
      g.fillStyle(0xff6a3a, 0.45).fillEllipse(tx, -4, 60 + t * 110, 14);
      g.fillStyle(0xffe08a, 0.8).fillEllipse(tx, -4, 40 + t * 80, 7);
    }
    if (m === 'inhale') for (let i = 0; i < 5; i++) {
      const t = (this.clock / 420 + i / 5) % 1;
      g.fillStyle(0xffc060, t).fillCircle(60 + (1 - t) * 190, -30 + Math.sin(i * 2) * 20, 5);
    }
    if (m === 'flame' && this.timer < 960) for (let i = 0; i < 15; i++) {
      const t = i / 15, r = 14 + t * 18 + Math.sin(this.clock / 35 + i * 2) * 5;
      g.fillStyle(i % 3 === 0 ? 0xffe08a : heat, 0.75).fillCircle(66 + t * 250, -26 + Math.sin(this.clock / 60 + i) * 10 - t * 4, r);
    }
  }
}
