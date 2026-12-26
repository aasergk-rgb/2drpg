import Phaser from 'phaser';
import type { Grid } from './areas';
import { FORGE, TILE } from './config';
import { type Blow, Boss, type Target } from './enemy';
import { FORGE_ART } from './giants';
import { Rig, halo, star } from './paint';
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
  private shine: Phaser.GameObjects.Graphics;
  private openedAt = 0;
  /** めりこんだ瞬間だけ拳が危険になる */
  private impact = 0;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, FORGE.width, FORGE.height, FORGE.hp);
    this.rig = new Rig(scene, 'forge', FORGE_ART, [['armB', 'arm'], 'fistB', ['l1', 'leg'], ['l2', 'leg'], 'stack', 'torso', 'furnace', 'doors', ['d1', 'flap'], ['d2', 'flap'], 'head', 'arm', 'fist', 'shoulder'], 2.6);
    this.rig.root.setDepth(20);
    this.shine = this.rig.layer('head');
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
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1), r = this.rig!, { mode: m, clock } = this, l = this.shine.clear();
    const heat = this.raged ? 0xff6a3a : 0xffa03c, kneel = m === 'open' || m === 'sleep' ? 34 : 0, by = -86 + kneel + Math.sin(clock / 420) * 2;
    const step = Math.abs(this.body.velocity.x) > 6 ? Math.sin(clock / 210) : 0;
    r.put('l1', -26 - step * 4, -21 - Math.max(0, step) * 4).put('l2', 28 + step * 4, -21 - Math.max(0, -step) * 4);
    r.put('stack', -28, by - 42, -4).put('torso', 0, by, step * 1.2).put('furnace', 0, by).show('doors', !this.opened).put('doors', 0, by).show('d1', this.opened).show('d2', this.opened).put('d1', -33, by + 2, 0, -1).put('d2', 48, by + 2);
    for (let i = 0; i < 5; i++) { const t = (clock / 1700 + i / 5) % 1; g.fillStyle(i % 2 ? 0x8f8a90 : 0xb8b0a8, 0.4 * (1 - t)).fillCircle(-30 - t * 24 + Math.sin(i * 3 + t * 4) * 5, by - 78 - t * 62, 7 + t * 15); }
    // 炉の光。封じられている間は暗い
    const heart = this.seal > 0 ? 0.12 : 0.45 + Math.sin(clock / 140) * 0.15 + this.echoes * 0.25;
    if (this.opened) { halo(l, 7, by + 4, 62 + Math.sin(clock / 70) * 5, 0xffb040, 0.85); star(l, 7, by + 4, 9 + Math.sin(clock / 60) * 2); } else halo(l, 7, by + 3, 34 + heart * 22, heat, Math.min(0.9, heart));
    r.frame('head', m === 'sleep' ? 'dark' : this.raged ? 'rage' : 'head').put('head', 14 + (m === 'inhale' ? -4 : 0), by - 62 + (m === 'inhale' ? -7 : 0) + (this.opened ? 5 : 0), m === 'inhale' ? -14 : m === 'flame' ? 9 : this.opened ? 10 + Math.sin(clock / 130) * 3 : Math.sin(clock / 700) * 2);
    const sx = 48, sy = by - 18;
    let fx = 60, fy = by + 50;
    if (m === 'raise') { fx = 66; fy = by - 92; }
    else if (m === 'fist') { fx = Math.abs(this.aim - this.x); fy = -20; }
    else if (m === 'roar') { fx = 82; fy = by - 60; }
    else if (kneel) { fx = 74; fy = -20; }
    const turn = (Math.atan2(fy - sy, fx - sx) * 180) / Math.PI - 90;
    r.bone('arm', sx, sy, fx, fy, 50).put('shoulder', sx, sy).put('fist', fx, fy, m === 'fist' ? 0 : turn * 0.7);
    const bx = m === 'roar' ? -84 : -62 - step * 6, bh = m === 'roar' ? by - 52 : by + 48;
    r.bone('armB', -46, by - 16, bx, bh, 50).put('fistB', bx, bh, 0, -0.9, 0.9);
    const tx = Math.abs(this.aim - this.x);
    if (m === 'raise') { halo(g, tx, -4, 52, 0xff6a3a, 0.5 + Math.sin(clock / 45) * 0.2); g.lineStyle(2.5, 0xffb080, 0.6 + Math.sin(clock / 45) * 0.3).strokeEllipse(tx, -3, 78, 13); }
    if (m === 'fist' && !this.waved) {
      // 波の予兆。床が光りながら広がったら跳ぶ合図
      const t = Math.min(1, (1150 - this.timer) / 320);
      g.fillStyle(0xff6a3a, 0.45).fillEllipse(tx, -4, 60 + t * 110, 14).fillStyle(0xffe08a, 0.8).fillEllipse(tx, -4, 40 + t * 80, 7);
    }
    if (m === 'inhale') for (let i = 0; i < 7; i++) { const t = (clock / 420 + i / 7) % 1; halo(l, 60 + (1 - t) * 190, -30 + Math.sin(i * 2) * 20 * (1 - t), 9 + t * 5, 0xffb050, t); }
    if (m === 'flame' && this.timer < 960) {
      for (let i = 0; i < 17; i++) { const t = i / 17; halo(l, 62 + t * 254, -26 + Math.sin(clock / 60 + i) * 9 - t * 4, 30 + t * 26 + Math.sin(clock / 35 + i * 2) * 5, heat, 0.75); }
      for (let i = 0; i < 24; i++) {
        const t = (clock / 380 + i / 24) % 1, x = 62 + t * 258, y = -24 + Math.sin(i * 2.7 + clock / 90) * (6 + t * 17), k = 11 + t * 12 - Math.max(0, t - 0.75) * 50;
        l.fillStyle(i % 3 ? 0xff9a3a : 0xffe08a, 0.8 * (1 - t * 0.6)).fillTriangle(x - k * 1.6, y - k * 0.5, x - k * 1.6, y + k * 0.5, x + k * 1.7, y - 3).fillCircle(x - k * 1.4, y, k * 0.52);
      }
    }
  }
  /** 炉がひらいている間だけ、斬られた光が出る */
  protected get struck() { return this.flash > 0 && this.opened; }
}
