import Phaser from 'phaser';
import type { Grid } from './areas';
import { OLGA, TILE } from './config';
import { type Blow, Boss, type Shot, type Target } from './enemy';
import { OLGA_ART } from './giants';
import { Rig, halo, slash, star } from './paint';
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
    this.rig = new Rig(scene, 'olga', OLGA_ART, ['cape', 'hair', 'robe', 'head', 'staff', 'bell', 'arm'], 3);
    this.rig.root.setDepth(22);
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
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1), r = this.rig!, { mode, clock } = this;
    const low = mode === 'stun' ? 9 : mode === 'rest' ? 4 : 0, air = !this.body.blocked.down, speed = Math.min(1, Math.abs(this.body.velocity.x) / 420);
    if (mode === 'charge') {
      const t = 1 - this.timer / OLGA.chargeMs;
      halo(g, 0, -34, 92, 0xffc850, 0.35 + t * 0.35);
      g.fillStyle(0xffd872, 0.1).fillCircle(0, -34, 66).lineStyle(5, 0xffb840, 0.5).strokeCircle(0, -34, 66 + Math.sin(clock / 60) * 2).lineStyle(2, 0xfff4d0, 0.95).strokeCircle(0, -34, 66 + Math.sin(clock / 60) * 2);
      g.lineStyle(3, 0xff9a5a, 0.3 + t * 0.6).strokeCircle(0, -34, 66 + (1 - ((clock / 560) % 1)) * 90);
    }
    if (mode === 'aim') g.fillStyle(0xff7a4a, 0.2).fillRect(0, -46, 330, 34).lineStyle(1.5, 0xffb090, 0.5).lineBetween(0, -46, 330, -46).lineBetween(0, -12, 330, -12);
    if (mode === 'leap') g.fillStyle(0xff7a4a, 0.2).fillRect(-22, 0, 44, Math.max(0, this.floor - this.feet));
    if (air && mode !== 'stun') { halo(g, 0, 6, 34, 0xffd060, 0.5); g.lineStyle(2.5, 0xffe3a0, 0.6).strokeEllipse(0, 5, 52 + Math.sin(clock / 120) * 6, 12); }
    const lean = mode === 'dash' ? 13 : mode === 'aim' ? -6 : mode === 'slam' ? 9 : mode === 'stun' ? 14 : mode === 'rest' ? 7 : 0, rad = (lean * Math.PI) / 180, b = Math.sin(clock / 560) * 0.7;
    const on = (x: number, y: number) => ({ x: x * Math.cos(rad) - y * Math.sin(rad), y: x * Math.sin(rad) + y * Math.cos(rad) + low });
    // 膝をつくと裾が広がる
    r.frame('robe', this.raged ? 'rage' : 'robe').put('robe', 0, 0, lean, 1 + low * 0.018, 1 - low * 0.018);
    const sh = on(2, -31 - b), bk = on(-5, -36 - b), hd = on(1.5, -47 - b), nod = mode === 'stun' ? 16 : mode === 'rest' ? 12 : mode === 'toll' || mode === 'charge' ? -7 : lean * -0.2;
    r.put('cape', bk.x, bk.y, 3 + speed * 44 + Math.sin(clock / 240) * 4 + (air ? 9 : 0)).put('hair', hd.x, hd.y, nod + speed * 14);
    r.frame('head', mode === 'stun' ? 'hurt' : mode === 'sleep' || mode === 'charge' || clock % 3300 < 120 ? 'shut' : 'head').put('head', hd.x, hd.y, nod);
    const ang = mode === 'dash' ? 0.05 : mode === 'aim' ? -2.5 : mode === 'toll' || mode === 'charge' || mode === 'leap' ? -1.35 : mode === 'slam' ? 1.2 : mode === 'stun' ? 0.7 : -1.1;
    const hx = sh.x + 10 + Math.cos(ang) * 7, hy = sh.y + 8 + Math.sin(ang) * 7, ex = hx + Math.cos(ang) * 41, ey = hy + Math.sin(ang) * 41;
    r.bone('arm', sh.x, sh.y, hx, hy, 17.4).put('staff', hx, hy, Phaser.Math.RadToDeg(ang));
    const ring = mode === 'toll' || mode === 'charge', sw = Math.sin(clock / (ring ? 55 : 260)) * (ring ? 26 : 8);
    r.put('bell', ex, ey, sw - (mode === 'dash' ? 24 : 0));
    halo(g, ex, ey + 7, ring ? 34 + Math.sin(clock / 70) * 5 : 22, 0xffd060, ring ? 0.8 : 0.4);
    if (mode === 'dash') slash(g, 8, -30, 64, -1.5, 0.7, 0xffe3a0);
    if (mode === 'stun') for (let i = 0; i < 3; i++) { const a = clock / 210 + i * 2.1; star(g, hd.x + Math.cos(a) * 19, hd.y - 22 + Math.sin(a) * 5, 4.4); }
  }
}
