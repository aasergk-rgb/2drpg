import Phaser from 'phaser';
import type { Grid } from './areas';
import { SPRITE } from './config';
import { SPRITE_ART } from './foes';
import { type Blow, Enemy, type Target } from './enemy';
import { Rig, crescent } from './paint';
import { sound } from './sound';

/** 風をまとって剣をそらす精。吹いている間は無防備。鎖か震波で風をはがせる */
export class Sprite extends Enemy {
  readonly xp = SPRITE.xp;
  gold = SPRITE.gold;
  private mode: 'drift' | 'inhale' | 'blow' | 'bare' = 'drift';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, SPRITE.width, SPRITE.height, SPRITE.hp);
    this.rig = new Rig(scene, 'sprite', SPRITE_ART, ['tail', ['h1', 'hand'], ['face', 'calm'], ['h2', 'hand'], ['p0', 'leaf'], ['p1', 'leaf']], 3.2);
    this.rig.root.setDepth(20);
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
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1), r = this.rig!, { mode } = this;
    const puff = mode === 'inhale' ? 1 + (1 - this.timer / SPRITE.inhaleMs) * 0.3 : mode === 'blow' ? 0.94 + Math.sin(this.clock / 30) * 0.02 : 1;
    const sway = Math.sin(this.clock / 190), veil = mode === 'drift' || mode === 'inhale';
    r.put('tail', 0, -13, sway * 14 + (mode === 'blow' ? 16 : 0), 1, mode === 'bare' ? 0.8 : 1);
    r.frame('face', mode === 'drift' ? 'calm' : mode === 'inhale' ? 'in' : mode).put('face', mode === 'blow' ? 3 : 0, -22, mode === 'blow' ? 6 : mode === 'bare' ? Math.sin(this.clock / 120) * 10 : sway * 3, puff, puff);
    r.put('h1', -13 * puff, -15 + sway * 2, -30).put('h2', 14 * puff, -14 - sway * 2, mode === 'blow' ? -40 : 10);
    if (veil) for (let i = 0; i < 4; i++) {
      const a = this.clock / 130 + i * 1.57, R = 24 + (i % 2) * 5;
      crescent(g, 0, -21, R, a, a + 1.4, 4, 0xeefff8, 0.75);
    }
    for (let i = 0; i < 2; i++) { const a = this.clock / 210 + i * 3.1; r.show(`p${i}`, veil).put(`p${i}`, Math.cos(a) * 29, -21 + Math.sin(a) * 15, a * 80); }
    if (mode === 'blow') {
      for (let i = 0; i < 12; i++) {
        const t = (this.clock / 520 + i / 12) % 1, k = i % 5 - 2, x = 18 + t * SPRITE.reach, y = -17 + k * (6 + t * 18) + Math.sin(t * 9 + i) * 3;
        g.fillStyle(0xeefff8, (1 - t) * 0.75).fillTriangle(x, y, x + 46, y + k * 2 - 1.7, x + 46, y + k * 2 + 1.7);
      }
    }
  }
}
