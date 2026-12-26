import type Phaser from 'phaser';
import type { Grid } from './areas';
import { HARPY } from './config';
import { type Blow, Enemy, INK, type Shot, type Target } from './enemy';
import { sound } from './sound';

/** 頭上から羽を3枚ばらまく。羽は剣で払える。鎖で引き寄せれば地面近くで斬れる */
export class Harpy extends Enemy {
  readonly xp = HARPY.xp;
  gold = HARPY.gold;
  onShot?: (s: Shot) => void;
  private mode: 'hover' | 'ready' | 'stun' = 'hover';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, HARPY.width, HARPY.height, HARPY.hp);
    this.timer = 500 + Math.random() * 600;
  }
  get flies() { return true; }
  get harmful() { return this.alive && this.mode !== 'stun'; }

  protected onHit(b: Blow) {
    this.mode = 'stun';
    this.timer = b.kind === 'chain' ? 900 : 380;
    this.body.setVelocity(b.knockX * b.dir, b.knockY);
  }

  protected think(dt: number, target: Target) {
    const dx = target.x - this.x, dy = target.feet - 24 - this.y;
    const v = this.body.velocity;
    const glide = (gx: number, gy: number, max: number) => {
      const k = Math.min(1, dt / 200), c = (n: number) => Math.max(-max, Math.min(max, n * 1.9));
      this.body.setVelocity(v.x + (c(gx - this.x) - v.x) * k, v.y + (c(gy - this.y) - v.y) * k);
    };
    const sees = !target.dead && Math.hypot(dx, dy) < HARPY.sight;
    if (this.mode === 'stun') {
      const k = Math.exp(-dt / 180);
      this.body.setVelocity(v.x * k, v.y * k);
      if (this.timer <= 0) { this.mode = 'hover'; this.timer = HARPY.restMs * 0.6; }
      return;
    }
    if (this.mode === 'hover') {
      // 縄張りの中で、主人公の斜め上に回りこむ
      const side = this.x > target.x ? 1 : -1;
      const gx = sees ? Math.max(this.home.x - 170, Math.min(this.home.x + 170, target.x + side * 120)) : this.home.x;
      glide(gx, this.home.y + Math.sin(this.clock / 380) * 14, 150);
      if (sees) this.facing = dx > 0 ? 1 : -1;
      if (sees && this.timer <= 0) { this.mode = 'ready'; this.timer = HARPY.telegraphMs; sound.screech(); }
      return;
    }
    glide(this.x, this.home.y - 16, 90);
    if (this.timer > 0) return;
    const a = Math.atan2(dy, dx);
    for (const off of [-0.24, 0, 0.24]) {
      this.onShot?.({ x: this.x, y: this.y, vx: Math.cos(a + off) * HARPY.shot, vy: Math.sin(a + off) * HARPY.shot, left: 2600, kind: 'feather' });
    }
    sound.swing(2);
    this.mode = 'hover';
    this.timer = HARPY.restMs;
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const white = this.flash > 0, ready = this.mode === 'ready';
    const down = white ? 0xffffff : 0xe9e2cf, wing = white ? 0xffffff : ready ? 0xc9705a : 0x5f8f9c, dark = white ? 0xffffff : ready ? 0x9c4a42 : 0x44707e;
    const flap = ready ? -20 : Math.sin(this.clock / 95) * 17;
    for (const side of [-1, 1]) {
      const pts = (k: number) => [
        { x: side * 5, y: -27 - k }, { x: side * (24 + k), y: -34 + flap - k }, { x: side * (46 + k * 1.5), y: -24 + flap * 1.5 },
        { x: side * 34, y: -16 + flap + k }, { x: side * 23, y: -13 + flap * 0.6 + k }, { x: side * 8, y: -13 + k },
      ];
      g.fillStyle(INK).fillPoints(pts(2.6), true);
      g.fillStyle(side < 0 ? dark : wing).fillPoints(pts(0), true);
    }
    this.limb(-3, -10, -6, -1, 3, 0xd9a24a);
    this.limb(4, -10, 5, 0, 3, 0xd9a24a);
    this.blob(0, -18, 20, 24, down);
    this.blob(4, -34, 17, 17, white ? 0xffffff : 0xf0cda6);
    g.fillStyle(INK).fillTriangle(-9, -34, 2, -50, 13, -40).fillTriangle(-9, -34, -8, -44, 6, -45);
    g.fillStyle(wing).fillTriangle(-6, -36, 2, -47, 11, -40);
    g.fillStyle(INK).fillEllipse(8, -33, 3, ready ? 6 : 4.5);
    g.fillStyle(0xd9a24a).fillTriangle(11, -32, 17, -30, 11, -28);
  }
}
