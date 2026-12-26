import Phaser from 'phaser';
import type { Grid } from './areas';
import { SPRITE } from './config';
import { type Blow, Enemy, INK, type Target } from './enemy';
import { sound } from './sound';

/** 風をまとって剣をそらす精。吹いている間は無防備。鎖か震波で風をはがせる */
export class Sprite extends Enemy {
  readonly xp = SPRITE.xp;
  gold = SPRITE.gold;
  private mode: 'drift' | 'inhale' | 'blow' | 'bare' = 'drift';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, SPRITE.width, SPRITE.height, SPRITE.hp);
  }
  get flies() { return true; }
  get harmful() { return this.alive && this.mode !== 'bare'; }

  /** 吹いている風。範囲に入った主人公を押す */
  breeze(x: number, y: number) {
    if (!this.alive || this.mode !== 'blow') return 0;
    const ahead = (x - this.x) * this.facing;
    return ahead > 0 && ahead < SPRITE.reach && Math.abs(y - this.y) < 62 ? this.facing * SPRITE.push * (1 - ahead / SPRITE.reach / 1.6) : 0;
  }

  protected blocks(b: Blow) {
    return (this.mode === 'drift' || this.mode === 'inhale') && b.kind !== 'chain' && b.kind !== 'quake';
  }
  protected onHit(b: Blow) {
    if (b.kind === 'chain' || b.kind === 'quake') { this.mode = 'bare'; this.timer = 1700; sound.burst(); }
    this.body.setVelocity(b.knockX * b.dir * 0.8, b.knockY * 0.7);
  }

  protected think(dt: number, target: Target) {
    const dx = target.x - this.x, v = this.body.velocity;
    const sees = !target.dead && Math.abs(dx) < SPRITE.sight && Math.abs(target.feet - 24 - this.y) < 130;
    const k = Math.min(1, dt / 220);
    const gx = this.mode === 'bare' ? 0 : (this.home.x + Math.sin(this.clock / 1100) * 40 - this.x) * 1.4;
    const gy = this.mode === 'bare' ? 30 : (this.home.y - 6 + Math.sin(this.clock / 420) * 9 - this.y) * 2;
    this.body.setVelocity(v.x + (gx - v.x) * k, v.y + (gy - v.y) * k);
    if (this.timer > 0) return;
    if (this.mode === 'drift') {
      if (!sees) return;
      this.facing = dx > 0 ? 1 : -1;
      this.mode = 'inhale';
      this.timer = SPRITE.inhaleMs;
    } else if (this.mode === 'inhale') {
      this.mode = 'blow';
      this.timer = SPRITE.blowMs;
      sound.gust();
    } else {
      this.mode = 'drift';
      this.timer = SPRITE.restMs;
    }
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const white = this.flash > 0, body = white ? 0xffffff : 0x9fdcd0, pale = white ? 0xffffff : 0xdff6ee;
    const puff = this.mode === 'inhale' ? 1 + (1 - this.timer / SPRITE.inhaleMs) * 0.3 : this.mode === 'blow' ? 0.9 : 1;
    const sway = Math.sin(this.clock / 190) * 5;
    g.fillStyle(INK).fillTriangle(-13, -13, 13, -13, sway, 9);
    g.fillStyle(body).fillTriangle(-10, -14, 10, -14, sway, 5);
    this.blob(0, -22, 31 * puff, 29 * puff, body);
    this.blob(-7, -37 * puff, 12, 13, body);
    g.fillStyle(pale, 0.7).fillEllipse(-5, -28, 11, 7);
    g.fillStyle(INK).fillEllipse(3, -24, 4, this.mode === 'bare' ? 1.5 : 6).fillEllipse(11, -24, 4, this.mode === 'bare' ? 1.5 : 6);
    if (this.mode === 'blow') g.fillEllipse(11, -14, 8, 8);
    else g.fillEllipse(8, -15, 5, 2.5);
    if (this.mode === 'drift' || this.mode === 'inhale') {
      for (let i = 0; i < 3; i++) {
        const a = this.clock / 130 + i * 2.1;
        g.lineStyle(3, 0xeefaf6, 0.75).beginPath().arc(0, -21, 25 + i * 3, a, a + 1.35).strokePath();
      }
    }
    if (this.mode === 'blow') {
      for (let i = 0; i < 9; i++) {
        const t = (this.clock / 520 + i / 9) % 1;
        g.lineStyle(3, 0xeefaf6, 0.7 * (1 - t)).lineBetween(18 + t * SPRITE.reach, -18 + (i % 5 - 2) * (6 + t * 18), 18 + t * SPRITE.reach + 34, -18 + (i % 5 - 2) * (7 + t * 19));
      }
    }
  }
}
