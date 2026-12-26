import type Phaser from 'phaser';
import type { Grid } from './areas';
import { STAG, TILE } from './config';
import { type Blow, Enemy, INK, type Target } from './enemy';
import { sound } from './sound';

type Mode = 'sleep' | 'idle' | 'aim' | 'charge' | 'stun' | 'rear' | 'crouch' | 'leap';

/** 大鹿ヴォルン。突進・踏み鳴らし・跳躍を順に使い、体力が半分を切ると霧をまとう */
export class Stag extends Enemy {
  readonly xp = STAG.xp;
  fogged = false;
  onSlam?: (wall: boolean) => void;
  onWave?: (x: number, dir: number) => void;
  onFog?: (first: boolean) => void;
  private mode: Mode = 'sleep';
  private turn = 0;
  private fogTimer = 0;
  private raged = false;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, STAG.width, STAG.height, STAG.hp);
    this.body.setGravityY(STAG.gravity);
  }

  get isBoss() { return true; }
  get harmful() { return this.alive && this.mode !== 'stun' && this.mode !== 'sleep'; }
  get awake() { return this.mode !== 'sleep'; }
  get ratio() { return Math.max(0, this.hp / this.maxHp); }

  wake() { this.setMode('idle', 900); }

  /** 吊り鐘の音で霧がはがれ、しばらく動けなくなる */
  clearFog() {
    if (!this.fogged) return false;
    this.fogged = false;
    this.fogTimer = STAG.fogReturnMs;
    this.body.setVelocityX(0);
    this.setMode('stun', STAG.stunMs + 500);
    return true;
  }

  protected damageRate() {
    if (this.fogged) return STAG.fogGuard;
    return this.mode === 'stun' ? STAG.stunBonus : 1;
  }

  protected onHit(_: Blow) {
    if (!this.raged && this.hp > 0 && this.ratio <= 0.5) {
      this.raged = true;
      this.fogged = true;
      this.setMode('idle', 1000);
      this.onFog?.(true);
    }
  }

  private setMode(mode: Mode, ms: number) {
    this.mode = mode;
    this.timer = ms;
  }

  protected think(dt: number, target: Target) {
    const ground = this.body.blocked.down;
    const face = () => { this.facing = target.x > this.x ? 1 : -1; };
    const haste = this.raged ? 0.78 : 1;
    if (this.raged && !this.fogged && this.mode !== 'stun') {
      this.fogTimer -= dt;
      if (this.fogTimer <= 0) { this.fogged = true; this.onFog?.(false); }
    }

    switch (this.mode) {
      case 'sleep': break;
      case 'idle':
        this.body.setVelocityX(0);
        face();
        if (this.timer > 0 || !ground || target.dead) break;
        {
          const move = (['aim', 'rear', 'aim', 'crouch'] as const)[this.turn++ % 4];
          this.setMode(move, { aim: 850, rear: 700, crouch: 560 }[move] * haste);
          if (move === 'aim') sound.roar();
        }
        break;
      case 'aim':
        if (this.timer > 300) face();
        if (this.timer <= 0) this.setMode('charge', 4000);
        break;
      case 'charge': {
        this.body.setVelocityX(STAG.charge * this.facing);
        const wall = this.facing > 0
          ? this.body.right > (this.grid.cols - 1) * TILE - 3 || this.body.blocked.right
          : this.body.x < TILE + 3 || this.body.blocked.left;
        if (wall) {
          this.body.setVelocity(-this.facing * 90, -150);
          this.setMode('stun', STAG.stunMs);
          this.onSlam?.(true);
        } else if (this.timer <= 0) this.setMode('idle', 600);
        break;
      }
      case 'rear':
        if (this.timer <= 0) {
          this.stomp();
          this.setMode('idle', 950 * haste);
        }
        break;
      case 'crouch':
        if (this.timer <= 0) {
          const air = (2 * STAG.leapY) / STAG.gravity;
          const reach = Math.max(-430, Math.min(430, target.x - this.x));
          this.body.setVelocity(reach / air, -STAG.leapY);
          this.setMode('leap', 140);
          sound.leap();
        }
        break;
      case 'leap':
        if (ground && this.timer <= 0) {
          this.body.setVelocityX(0);
          this.stomp();
          this.setMode('idle', 1000 * haste);
        }
        break;
      case 'stun':
        if (ground) this.body.setVelocityX(this.body.velocity.x * Math.exp(-dt / 120));
        if (this.timer <= 0) this.setMode('idle', 500);
        break;
    }
  }

  private stomp() {
    this.onSlam?.(false);
    this.onWave?.(this.x, 1);
    this.onWave?.(this.x, -1);
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1);
    const m = this.mode, white = this.flash > 0;
    const fur = white ? 0xffffff : 0x9a6a4a, belly = white ? 0xffffff : 0xc99c74, dark = white ? 0xffffff : 0x6d4733;
    const stun = m === 'stun', charge = m === 'charge', rear = m === 'rear';
    const down = stun || m === 'sleep' ? 16 : m === 'crouch' ? 14 : m === 'aim' ? 6 : 0;
    const breath = Math.sin(this.clock / 380) * 1.4;
    const run = charge ? Math.sin(this.clock / 46) * 20 : m === 'aim' ? Math.max(0, Math.sin(this.clock / 80)) * 10 : 0;
    const lift = rear ? Math.min(1, (700 - this.timer) / 300) * 30 : 0;
    const by = -52 + down;

    // 脚
    const leg = (x: number, swing: number, up: number, color: number) => {
      const top = by + 14 - up * 0.6, foot = -4 - up;
      this.limb(x, top, x + swing * 0.5 - 3, (top + foot) / 2, 8, color);
      this.limb(x + swing * 0.5 - 3, (top + foot) / 2, x + swing, foot, 6, color);
      g.fillStyle(INK).fillRect(x + swing - 5, foot - 1, 11, 5);
    };
    leg(-24, -run, 0, dark);
    leg(24, run, lift, dark);
    leg(-33, run, 0, fur);
    leg(33, -run, lift, fur);

    // 胴と首
    this.blob(-41, by - 9, 14, 12, belly);
    this.blob(0, by - lift * 0.3 + breath, 90, 46, fur);
    g.fillStyle(belly, 0.8).fillEllipse(2, by + 12 - lift * 0.3, 62, 16);
    const low = m === 'aim' || charge ? 26 : stun || m === 'sleep' ? 34 : 0;
    const hx = 58 + low * 0.35, hy = by - 40 + low - lift * 0.9;
    const neck = (k: number) => [
      { x: 18 - k, y: by - 14 - lift * 0.4 - k }, { x: hx - 12 - k, y: hy - 8 - k }, { x: hx + 4 + k, y: hy + 8 + k }, { x: 42 + k, y: by + 10 - lift * 0.4 + k },
    ];
    g.fillStyle(INK).fillPoints(neck(2.2), true);
    g.fillStyle(fur).fillPoints(neck(0), true);
    g.fillStyle(belly).fillPoints([{ x: 34, y: by - 4 - lift * 0.4 }, { x: hx - 2, y: hy + 6 }, { x: hx + 3, y: hy + 8 }, { x: 43, y: by + 11 - lift * 0.4 }], true);

    // 角。奥から先に描く
    const antler = (ox: number, color: number) => {
      const p = (x: number, y: number) => ({ x: hx + ox + x, y: hy - 8 + y });
      const segs = [[p(0, 0), p(-8, -22)], [p(-8, -22), p(-2, -46)], [p(-8, -22), p(-28, -36)], [p(-2, -46), p(12, -60)], [p(-2, -46), p(-12, -62)], [p(-5, -14), p(12, -30)]];
      for (const [w, c] of [[9, INK], [5.5, color]] as const) {
        for (const [a, b] of segs) {
          g.lineStyle(w, c).lineBetween(a.x, a.y, b.x, b.y);
          g.fillStyle(c).fillCircle(a.x, a.y, w / 2).fillCircle(b.x, b.y, w / 2);
        }
      }
    };
    antler(-9, white ? 0xffffff : 0xb39a78);
    this.blob(hx + 6, hy + 2, 32, 20, fur);
    this.blob(hx + 20, hy + 6, 14, 11, belly);
    this.blob(hx - 11, hy - 6, 15, 7, fur);
    antler(1, white ? 0xffffff : 0xe2cda4);
    // 角にからんだ大鐘の欠片
    const glow = 0.25 + Math.sin(this.clock / 160) * 0.1;
    const sx = hx - 2, sy = hy - 48;
    g.fillStyle(0xffd872, glow).fillCircle(sx, sy, 24);
    const shard = (k: number) => [{ x: sx - 10 - k, y: sy + 8 + k }, { x: sx - 5, y: sy - 13 - k }, { x: sx + 9 + k, y: sy - 8 }, { x: sx + 7 + k, y: sy + 10 + k }];
    g.fillStyle(INK).fillPoints(shard(2.4), true);
    g.fillStyle(0xf3bd4c).fillPoints(shard(0), true);
    g.fillStyle(0xfff0c0, 0.8).fillTriangle(sx - 5, sy - 8, sx, sy - 9, sx - 4, sy + 5);

    if (stun) {
      g.lineStyle(2.5, INK).lineBetween(hx + 3, hy - 4, hx + 10, hy + 2).lineBetween(hx + 3, hy + 2, hx + 10, hy - 4);
      for (let i = 0; i < 4; i++) {
        const a = this.clock / 200 + i * 1.57;
        g.fillStyle(0xffd872).fillCircle(hx + 4 + Math.cos(a) * 28, hy - 26 + Math.sin(a) * 8, 4);
      }
    } else if (m === 'sleep') g.lineStyle(2.5, INK).lineBetween(hx + 3, hy, hx + 10, hy);
    else {
      g.fillStyle(this.raged || charge || m === 'aim' ? 0xff6a4a : INK).fillCircle(hx + 6, hy - 1, 3.4);
      g.lineStyle(2.5, INK).lineBetween(hx, hy - 7, hx + 9, hy - 4);
    }
    if (m === 'aim') g.fillStyle(0xf0e6d8, 0.6).fillCircle(hx + 32 + (this.clock % 260) / 14, hy + 10, 4 + (this.clock % 260) / 60);

    if (this.fogged) {
      for (let i = 0; i < 9; i++) {
        const a = this.clock / 700 + i * 0.7;
        g.fillStyle(0xaec4cc, 0.32).fillEllipse(Math.cos(a) * 54 + 6, by - 8 + Math.sin(a * 1.3 + i) * 34, 66, 40);
      }
    }
  }
}
