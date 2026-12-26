import Phaser from 'phaser';
import type { Grid } from './areas';
import { MIRROR } from './config';
import { type Blow, Enemy, type Target } from './enemy';
import { LEN, SHADE_SCARF, shadeRig } from './hero';
import { hasFloor } from './level';
import { dim, halo, knee, lit, slash, star } from './paint';
import { sound } from './sound';

/** 鏡の影。左右あべこべに動き、剣を受け止めて斬り返す。振り終わりが隙 */
export class Mirror extends Enemy {
  readonly xp = MIRROR.xp;
  gold = MIRROR.gold;
  private mode: 'copy' | 'ready' | 'slash' | 'rest' | 'flinch' = 'copy';
  private lastX?: number;
  private cape: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, MIRROR.width, MIRROR.height, MIRROR.hp);
    this.rig = shadeRig(scene);
    this.rig.root.setDepth(20);
    this.cape = this.rig.layer('upperB');
    this.body.setGravityY(MIRROR.gravity).setMaxVelocityY(700);
  }
  get harmful() { return this.alive && this.mode !== 'flinch' && this.mode !== 'rest'; }
  get guardText() { return '受けられた'; }

  hazards() {
    if (this.mode !== 'slash') return [];
    const r = MIRROR.reach;
    return [new Phaser.Geom.Rectangle(this.facing > 0 ? this.x : this.x - r, this.feet - 44, r, 38)];
  }
  protected blocks(b: Blow) {
    if (b.kind !== 'sword' || (this.mode !== 'copy' && this.mode !== 'ready') || b.dir === this.facing) return false;
    if (this.mode === 'copy') this.counter();
    return true;
  }
  private counter() { this.mode = 'ready'; this.timer = MIRROR.readyMs; this.body.setVelocityX(0); }
  protected onHit(b: Blow) {
    this.mode = this.mode === 'rest' && b.kind === 'sword' ? 'rest' : 'flinch';
    this.timer = Math.max(this.mode === 'rest' ? this.timer : 0, 460);
    this.body.setVelocity(b.knockX * b.dir * 0.4, b.knockY * 0.4);
  }

  protected think(dt: number, target: Target) {
    const dx = target.x - this.x, ad = Math.abs(dx), ground = this.body.blocked.down;
    const moved = this.lastX === undefined ? 0 : ((target.x - this.lastX) / dt) * 1000;
    this.lastX = target.x;
    const sees = !target.dead && ad < MIRROR.sight && Math.abs(target.feet - this.feet) < 150;
    if (this.mode === 'copy') {
      if (sees) this.facing = dx > 0 ? 1 : -1;
      const v = sees && Math.abs(moved) < 700 ? Phaser.Math.Clamp(-moved, -235, 235) * 0.85 : 0;
      const safe = !ground || hasFloor(this.grid, this.x + Math.sign(v) * 24, this.feet);
      this.body.setVelocityX(safe ? v : 0);
      if (sees && ad < 62 && this.timer <= 0 && Math.abs(target.feet - this.feet) < 60) this.counter();
    } else if (this.mode === 'ready') {
      this.body.setVelocityX(0);
      if (this.timer <= 0) { this.mode = 'slash'; this.timer = MIRROR.slashMs; this.body.setVelocityX(170 * this.facing); sound.swing(1); }
    } else if (this.mode === 'slash') {
      if (this.timer <= 0) { this.mode = 'rest'; this.timer = MIRROR.restMs; }
    } else {
      if (ground) this.body.setVelocityX(this.body.velocity.x * Math.exp(-dt / 80));
      if (this.timer <= 0 && ground) { this.mode = 'copy'; this.timer = 600; }
    }
  }

  /** 主人公の色を裏返した姿 */
  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1).setAlpha(0.92), r = this.rig!, { mode, clock } = this;
    const run = Math.abs(this.body.velocity.x) > 20 && mode === 'copy', tired = mode === 'rest' || mode === 'flinch', low = tired ? 3 : mode === 'ready' ? 1.6 : 0;
    // 進む向きと顔の向きが逆のときは、後ずさりの足どりになる
    const beat = (clock / 75) * (this.body.velocity.x * this.facing < 0 ? -1 : 1), bob = run ? Math.abs(Math.sin(beat)) * 1.6 : Math.sin(clock / 480) * 0.5;
    const hy = -17.8 + low - bob, lean = run ? 7 : mode === 'slash' ? 13 : mode === 'ready' ? -7 : tired ? 15 : 2;
    ([['', 1, 0], ['B', -1, Math.PI]] as const).forEach(([b, k, ph]) => {
      const fx = run ? Math.sin(beat + ph) * 9.4 : k * (mode === 'slash' ? 8 : tired ? 5.4 : 3.6), fy = -2.6 - (run ? Math.max(0, Math.cos(beat + ph)) * 6 : 0);
      const n = knee(k * 1.6, hy, fx, fy, LEN.thigh, LEN.shin, 1);
      r.bone(`thigh${b}`, k * 1.6, hy, n.x, n.y, LEN.thigh);
      r.put(`shin${b}`, n.x, n.y, Phaser.Math.RadToDeg(Math.atan2(fy - n.y, fx - n.x)) - 90);
    });
    const rad = (lean * Math.PI) / 180, on = (x: number, y: number) => ({ x: x * Math.cos(rad) - y * Math.sin(rad), y: hy + x * Math.sin(rad) + y * Math.cos(rad) });
    const neck = on(0.4, -15.4), hd = on(1.4, -22.6), nod = tired ? 14 : lean * 0.35;
    r.put('torso', 0, hy, lean).put('wrap', neck.x, neck.y, lean * 0.6).put('back', hd.x, hd.y, nod).frame('head', tired ? 'hurt' : clock % 3100 < 110 ? 'shut' : 'head').put('head', hd.x, hd.y, nod);
    const angle = mode === 'ready' ? -2.2 : mode === 'slash' ? 0.2 : tired ? 1.1 : -0.35 + Math.sin(clock / 480) * 0.04;
    const s1 = on(2.2, -12.6), s2 = on(-3, -12.6), hx = 7.6 + Math.cos(angle) * 6 + (mode === 'slash' ? 5 : 0), wy = -23 + low - bob + Math.sin(angle) * 6;
    const e = knee(s1.x, s1.y, hx, wy, LEN.upper, LEN.fore, -1);
    r.bone('upper', s1.x, s1.y, e.x, e.y, LEN.upper).bone('fore', e.x, e.y, hx, wy, LEN.fore).put('sword', hx, wy, Phaser.Math.RadToDeg(angle));
    const ox = run ? 4 - Math.sin(beat) * 5 : -8, oy = -20 + low, o = knee(s2.x, s2.y, ox, oy, LEN.upper, LEN.fore, -1);
    r.bone('upperB', s2.x, s2.y, o.x, o.y, LEN.upper).bone('foreB', o.x, o.y, ox, oy, LEN.fore);
    // 青いマフラー
    const c = this.cape.clear(), at = Array.from({ length: 9 }, (_, i) => ({ x: neck.x - 4 - i * 2.9, y: neck.y + 1 + i * (run ? 0.6 : 1.7) + Math.sin(clock / 130 - i * 0.7) * i * 0.42 }));
    for (const [w, col, dy] of [[1.4, dim(SHADE_SCARF, 0.65), 0], [0, SHADE_SCARF, 0], [-1.5, lit(SHADE_SCARF, 0.4), -0.9]] as const) at.forEach((p, i) => c.fillStyle(col).fillCircle(p.x, p.y + dy, Math.max(0.4, 3.3 + Math.sin(i / 3) * 0.8 - i * 0.22 + w)));
    if (mode === 'ready') halo(g, hx + Math.cos(angle) * 38, wy + Math.sin(angle) * 38, 14 + Math.sin(clock / 26) * 4, 0xff7a4a, 0.85);
    if (mode === 'slash') slash(g, 6, -24, 52, -1.8, 0.4, 0xa9e0ff);
    // 鏡のふちのような光と、流れるつや
    const k = 0.32 + Math.sin(clock / 200) * 0.14;
    g.lineStyle(4, 0x8fc8ff, k * 0.35).strokeEllipse(0, -26, 50, 66).lineStyle(1.3, 0xf0faff, k + 0.15).strokeEllipse(0, -26, 48, 64);
    for (let i = 0; i < 3; i++) { const t = (clock / 1700 + i / 3) % 1; star(g, -20 + ((i * 17 + 9) % 40), -4 - t * 50, 2.6 * Math.sin(t * Math.PI)); }
  }
}
