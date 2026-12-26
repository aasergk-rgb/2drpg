import Phaser from 'phaser';
import type { Grid } from './areas';
import { OLGA, TILE } from './config';
import { type Blow, Boss, INK, type Shot, type Target } from './enemy';
import { sound } from './sound';

type Mode = 'sleep' | 'stand' | 'aim' | 'dash' | 'rest' | 'rise' | 'toll' | 'drop' | 'leap' | 'slam' | 'charge' | 'stun';

/**
 * 鐘守の長オルガ。杖の鐘で戦う。
 * 浮かんで鐘を鳴らす間は鎖で引き下ろせる。守りの大技は静寂で止められる。
 */
export class Olga extends Boss {
  readonly xp = OLGA.xp;
  private mode: Mode = 'sleep';
  private turn = 0;
  private again = 0;
  private raged = false;
  private floor: number;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, OLGA.width, OLGA.height, OLGA.hp);
    this.floor = home.y;
    this.body.setGravityY(OLGA.gravity).setMaxVelocityY(1100);
    this.g.setDepth(22);
  }

  get awake() { return this.mode !== 'sleep'; }
  get harmful() { return this.alive && (this.mode === 'dash' || this.mode === 'slam'); }
  get guardText() { return '鐘の守り'; }
  get catchable() { return this.alive && (this.mode === 'toll' || this.mode === 'rise'); }
  get hushText() { return '鐘の守りが消えた! 今だ!'; }

  wake() { this.set('stand', 900); }
  yank() {
    this.body.setGravityY(OLGA.gravity).setVelocity(0, 420);
    this.set('stun', OLGA.stunMs);
    this.onPhase?.('yank');
  }
  hush() {
    if (!this.alive || this.mode !== 'charge') return false;
    this.set('stun', OLGA.stunMs + 500);
    return true;
  }

  hazards() {
    if (this.mode !== 'dash') return [];
    const r = OLGA.reach;
    return [new Phaser.Geom.Rectangle(this.facing > 0 ? this.x : this.x - r, this.feet - 46, r, 34)];
  }
  protected blocks() { return this.mode === 'charge' || this.mode === 'sleep'; }
  protected damageRate(b: Blow) {
    if (this.mode === 'stun') return b.kind === 'sword' ? 1.2 : 1;
    return this.mode === 'rest' ? 1 : OLGA.guard;
  }
  protected onHit() {
    if (!this.raged && this.hp > 0 && this.ratio <= 0.5) { this.raged = true; this.onPhase?.('olga'); }
  }

  private set(mode: Mode, ms: number) { this.mode = mode; this.timer = ms; }
  private look(t: Target) { this.facing = t.x > this.x ? 1 : -1; }

  protected think(dt: number, target: Target) {
    const W = this.grid.cols * TILE, haste = this.raged ? 0.8 : 1, ground = this.body.blocked.down;
    const dx = target.x - this.x;
    switch (this.mode) {
      case 'sleep': this.body.setVelocityX(0); break;
      case 'stand': {
        this.look(target);
        const gap = Math.abs(dx);
        this.body.setVelocityX(gap > 230 ? 80 * this.facing : gap < 110 ? -70 * this.facing : 0);
        if (this.timer > 0 || target.dead || !ground) break;
        const order: Mode[] = ['aim', 'rise', 'leap', 'charge', 'aim', 'leap', 'rise'];
        const next = order[this.turn++ % order.length];
        this.again = next === 'aim' || next === 'leap' ? (this.raged ? 1 : 0) : this.raged ? 4 : 3;
        this.body.setVelocityX(0);
        if (next === 'aim') this.set('aim', OLGA.aimMs * haste);
        else if (next === 'rise') { this.body.setGravityY(0); this.set('rise', 620); sound.gust(); }
        else if (next === 'leap') this.jump(target);
        else { this.set('charge', OLGA.chargeMs * (this.raged ? 0.9 : 1)); sound.choir(); this.onPhase?.('charge'); }
        break;
      }
      case 'aim':
        this.body.setVelocityX(0);
        if (this.timer > 160) this.look(target);
        if (this.timer <= 0) { this.set('dash', OLGA.dashMs); sound.swing(2); }
        break;
      case 'dash':
        this.body.setVelocityX(OLGA.dash * this.facing);
        if (this.timer > 0 && !this.body.blocked.left && !this.body.blocked.right) break;
        this.body.setVelocityX(0);
        if (this.again-- > 0) this.set('aim', OLGA.aimMs * 0.75);
        else this.set('rest', OLGA.restMs);
        break;
      case 'rise': {
        this.look(target);
        const tx = Phaser.Math.Clamp(target.x - this.facing * 210, 4 * TILE, W - 4 * TILE);
        this.body.setVelocity((tx - this.x) * 2.4, (this.floor - OLGA.altitude - this.feet) * 4.5);
        if (this.timer <= 0) this.set('toll', 420);
        break;
      }
      case 'toll':
        this.look(target);
        this.body.setVelocity(Math.sin(this.clock / 500) * 40, (this.floor - OLGA.altitude - this.feet) * 4 + Math.sin(this.clock / 260) * 16);
        if (this.timer > 0) break;
        if (this.again-- > 0) {
          const n = this.raged ? 3 : 2, a = Math.atan2(target.feet - 24 - this.y, dx);
          for (let i = -n; i <= n; i++) this.fire(a + i * 0.3, 250);
          sound.bell(523, 0.9, 0.3);
          this.timer = 720 * haste;
        } else { this.body.setGravityY(OLGA.gravity); this.set('drop', 1500); }
        break;
      case 'drop':
        this.body.setVelocityX(0);
        if (ground || this.timer <= 0) this.set('rest', OLGA.restMs * 0.7);
        break;
      case 'leap':
        // 真上まで跳んで、少し止まってから落ちる
        if (this.timer < 260) { this.body.setVelocity(0, 0).setGravityY(0); }
        if (this.timer <= 0) { this.body.setGravityY(OLGA.gravity).setVelocity(0, 900); this.set('slam', 1500); }
        break;
      case 'slam':
        this.body.setVelocityX(0);
        if (!ground && this.timer > 0) break;
        this.onSlam?.(true);
        this.onWave?.(this.x, 1);
        this.onWave?.(this.x, -1);
        if (this.again-- > 0) this.jump(target); else this.set('rest', OLGA.restMs);
        break;
      case 'charge':
        this.body.setVelocityX(0);
        this.look(target);
        if (this.timer > 0) break;
        // 止められなかった大鐘の一打。波と、崩れる天井
        this.onSlam?.(true);
        this.onWave?.(this.x, 1);
        this.onWave?.(this.x, -1);
        this.onRain?.([-2, -1, 0, 1, 2].map((i) => Phaser.Math.Clamp(target.x + i * 110 + (Math.random() - 0.5) * 40, 2 * TILE, W - 2 * TILE)));
        for (let i = 0; i < 9; i++) this.fire(-Math.PI + (i + 0.5) * (Math.PI / 9), 230);
        sound.bell(131, 3, 0.6);
        this.set('rest', 700);
        break;
      default:
        if (ground) this.body.setVelocityX(this.body.velocity.x * Math.exp(-dt / 80));
        if (this.timer <= 0) this.set('stand', 520 * haste);
    }
  }
  private jump(t: Target) {
    this.look(t);
    this.set('leap', 780);
    this.body.setVelocity(Phaser.Math.Clamp((t.x - this.x) / 0.52, -620, 620), -880);
    sound.leap();
  }
  private fire(a: number, v: number) {
    this.onShot?.({ x: this.x + this.facing * 16, y: this.feet - 50, vx: Math.cos(a) * v, vy: Math.sin(a) * v, left: 3000, kind: 'toll' } as Shot);
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const { mode, clock } = this, white = this.flash > 0, c = (n: number) => (white ? 0xffffff : n);
    const low = mode === 'stun' ? 11 : mode === 'rest' ? 4 : 0, air = !this.body.blocked.down;
    const flow = Math.sin(clock / 170) * 4 + Math.min(26, Math.abs(this.body.velocity.x) * 0.05);
    const robe = c(this.raged ? 0x5b3f78 : 0x4a5488), gold = c(0xe5c468);
    if (mode === 'charge') {
      const t = 1 - this.timer / OLGA.chargeMs;
      g.fillStyle(0xffd872, 0.1 + t * 0.16).fillCircle(0, -34, 66);
      g.lineStyle(4, 0xffe3a0, 0.8).strokeCircle(0, -34, 66 + Math.sin(clock / 60) * 2);
      g.lineStyle(3, 0xff9a5a, 0.3 + t * 0.6).strokeCircle(0, -34, 66 + (1 - ((clock / 560) % 1)) * 90);
    }
    if (mode === 'aim') g.fillStyle(0xff7a4a, 0.22).fillRect(0, -46, 330, 34);
    if (mode === 'leap') g.fillStyle(0xff7a4a, 0.2).fillRect(-22, 0, 44, Math.max(0, this.floor - this.feet));
    if (air && mode !== 'stun') g.lineStyle(2.5, 0xffe3a0, 0.5).strokeEllipse(0, 5, 52 + Math.sin(clock / 120) * 6, 12);
    // 外套と長い裾
    g.fillStyle(INK).fillPoints([{ x: -9, y: -46 + low }, { x: -26 - flow, y: -3 }, { x: 0, y: -2 }], true);
    g.fillStyle(c(0x363c62)).fillPoints([{ x: -8, y: -43 + low }, { x: -21 - flow, y: -6 }, { x: -2, y: -5 }], true);
    g.fillStyle(INK).fillPoints([{ x: -10, y: -47 + low }, { x: 10, y: -47 + low }, { x: 18, y: 1 }, { x: -17, y: 1 }], true);
    g.fillStyle(robe).fillPoints([{ x: -7.5, y: -44 + low }, { x: 7.5, y: -44 + low }, { x: 14.5, y: -2 }, { x: -14, y: -2 }], true);
    g.fillStyle(gold).fillRect(-14, -7, 28, 3.5).fillRect(-1.5, -43 + low, 3.5, 38).fillTriangle(-7, -44 + low, 8, -44 + low, 1, -33 + low);
    // 顔と、束ねた銀の髪
    const y = -56 + low;
    this.blob(-7, y + 5, 14, 24, c(0xc3c9d2));
    g.fillStyle(INK).fillCircle(0, y, 12.4).fillStyle(c(0xf0cdaa)).fillCircle(0, y, 10);
    g.fillStyle(c(0xd9dde0)).fillPoints([{ x: 10, y: y - 4 }, { x: 2, y: y - 4 }, { x: -2, y: y + 2 }, { x: -4, y: y + 10 }, { x: -12, y: y + 9 }, { x: -13, y: y - 3 }, { x: -8, y: y - 11 }, { x: 2, y: y - 13 }, { x: 9, y: y - 9 }], true);
    g.fillStyle(gold).fillRect(-6, y - 9, 15, 3);
    g.fillStyle(INK).fillEllipse(5.5, y + 1, 3.2, mode === 'stun' ? 1.2 : 4.6);
    // 杖と鐘
    const ang = mode === 'dash' ? 0.05 : mode === 'aim' ? -2.5 : mode === 'toll' || mode === 'charge' || mode === 'leap' ? -1.35 : mode === 'slam' ? 1.2 : mode === 'stun' ? 0.7 : -1.1;
    const hx = 9 + Math.cos(ang) * 6, hy = -33 + low + Math.sin(ang) * 6, ex = hx + Math.cos(ang) * 38, ey = hy + Math.sin(ang) * 38;
    this.limb(3, -37 + low, hx, hy, 6, robe);
    this.limb(hx - Math.cos(ang) * 16, hy - Math.sin(ang) * 16, ex, ey, 4, c(0x8a6645));
    if (mode === 'dash') g.lineStyle(9, 0xffe3a0, 0.55).beginPath().arc(8, -30, 56, -1.5, 0.7).strokePath();
    const sw = Math.sin(clock / (mode === 'toll' || mode === 'charge' ? 55 : 260)) * 3;
    g.fillStyle(0xffd872, 0.25).fillCircle(ex + sw, ey + 7, 17);
    g.fillStyle(INK).fillTriangle(ex - 11 + sw, ey + 15, ex + 11 + sw, ey + 15, ex, ey - 6).fillCircle(ex, ey, 6.5).fillStyle(gold).fillTriangle(ex - 7.5 + sw, ey + 12.5, ex + 7.5 + sw, ey + 12.5, ex, ey - 2).fillCircle(ex, ey + 1, 4.5);
    if (mode === 'stun') for (let i = 0; i < 3; i++) {
      const a = clock / 210 + i * 2.1;
      g.fillStyle(0xffd872).fillCircle(Math.cos(a) * 19, y - 20 + Math.sin(a) * 5, 3.4);
    }
  }
}
