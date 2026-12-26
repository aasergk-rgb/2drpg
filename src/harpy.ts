import Phaser from 'phaser';
import type { Grid } from './areas';
import { HARPY } from './config';
import { HARPY_ART } from './foes';
import { type Blow, Enemy, type Shot, type Target } from './enemy';
import { Rig, halo } from './paint';
import { sound } from './sound';

/** 頭上から羽を3枚ばらまく。羽は剣で払える。鎖で引き寄せれば地面近くで斬れる */
export class Harpy extends Enemy {
  readonly xp = HARPY.xp;
  gold = HARPY.gold;
  onShot?: (s: Shot) => void;
  private mode: 'hover' | 'ready' | 'stun' = 'hover';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, HARPY.width, HARPY.height, HARPY.hp);
    this.rig = new Rig(scene, 'harpy', HARPY_ART, [['far', 'wing'], ['near', 'wing'], ['l1', 'leg'], ['l2', 'leg'], 'body', 'head'], 3.2);
    this.rig.root.setDepth(20);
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
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1), r = this.rig!, { mode } = this, ready = mode === 'ready', stun = mode === 'stun';
    const beat = this.clock / 95, flap = ready ? -46 + Math.sin(this.clock / 30) * 4 : stun ? 34 : Math.sin(beat) * 27 - 6, y = -18 - (ready || stun ? 0 : Math.sin(beat - 0.7) * 2.2);
    const fold = ready ? 1.05 : 0.92 + Math.cos(beat) * 0.08, lean = Phaser.Math.Clamp(this.body.velocity.x * this.facing * 0.06, -10, 14);
    for (const slot of ['near', 'far']) r.frame(slot, ready ? 'wingRage' : 'wing');
    r.put('near', 5, y - 7, flap, fold, 1).put('far', -5, y - 7, -flap, -fold, 1);
    r.put('l1', -3, y + 9, 16 + lean + Math.sin(this.clock / 260) * 6).put('l2', 4, y + 9, 6 + lean + Math.sin(this.clock / 260 + 1) * 6).put('body', 0, y, lean * 0.7);
    r.frame('head', stun ? 'dizzy' : ready ? 'rage' : 'head').put('head', 3 + lean * 0.12, y - 11, ready ? -10 : Math.sin(this.clock / 480) * 4);
    if (ready) halo(g, 12, y - 16, 20, 0xff7a4a, 0.4);
  }
}
