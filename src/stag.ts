import type Phaser from 'phaser';
import type { Grid } from './areas';
import { STAG, TILE } from './config';
import { STAG_ART } from './beasts';
import { type Blow, Boss, type Target } from './enemy';
import { Rig, halo, knee, star } from './paint';
import { sound } from './sound';

type Mode = 'sleep' | 'idle' | 'aim' | 'charge' | 'stun' | 'rear' | 'crouch' | 'leap';

/** 大鹿ヴォルン。突進・踏み鳴らし・跳躍を順に使い、体力が半分を切ると霧をまとう */
export class Stag extends Boss {
  readonly xp = STAG.xp;
  fogged = false;
  private mode: Mode = 'sleep';
  private turn = 0;
  private fogTimer = 0;
  private raged = false;

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, STAG.width, STAG.height, STAG.hp);
    this.rig = new Rig(scene, 'stag', STAG_ART, [['s1', 'shinB'], ['t1', 'thighB'], ['s3', 'shinB'], ['t3', 'thighB'], 'antlerB', 'torso', ['s0', 'shin'], ['t0', 'thigh'], ['s2', 'shin'], ['t2', 'thigh'], 'neck', 'antler', 'head', 'shard'], 2.8);
    this.rig.root.setDepth(20);
    this.g.setDepth(21);
    this.body.setGravityY(STAG.gravity);
  }

  readonly headroom = 20;
  get harmful() { return this.alive && (this.mode === 'charge' || this.mode === 'leap'); }
  get awake() { return this.mode !== 'sleep'; }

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
      this.onPhase?.('fog-first');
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
      if (this.fogTimer <= 0) { this.fogged = true; this.onPhase?.('fog'); }
    }

    switch (this.mode) {
      case 'sleep': break;
      case 'idle':
        this.body.setVelocityX(0);
        face();
        if (this.timer > 0 || !ground || target.dead) break;
        {
          const move = (['aim', 'rear', 'aim', 'crouch'] as const)[this.turn++ % 4];
          this.setMode(move, { aim: 1000, rear: 820, crouch: 650 }[move] * haste);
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
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1), r = this.rig!;
    const m = this.mode, stun = m === 'stun', charge = m === 'charge', rear = m === 'rear', sleep = m === 'sleep';
    const down = sleep ? 22 : stun ? 14 : m === 'crouch' ? 14 : m === 'aim' ? 5 : 0;
    const breath = Math.sin(this.clock / (sleep ? 900 : 480)) * 1.3, beat = this.clock / 50;
    const lift = rear ? Math.min(1, (820 - this.timer) / 300) * 30 : 0;
    const bob = charge ? Math.sin(beat * 2) * 4 : 0, by = -54 + down + breath + bob, tilt = -lift * 0.75 + (charge ? Math.cos(beat * 2) * 4 : m === 'leap' ? -10 : m === 'aim' ? 5 : 0);
    const rad = (tilt * Math.PI) / 180, on = (x: number, y: number) => ({ x: -30 + (x + 30) * Math.cos(rad) - y * Math.sin(rad), y: by + (x + 30) * Math.sin(rad) + y * Math.cos(rad) });

    // 脚。前足は 2・3、後ろ足は 0・1
    ([[0, -31], [1, -23], [2, 30], [3, 23]] as const).forEach(([i, x], n) => {
      const front = i > 1, hip = on(x, 10), side = i % 2 ? 1 : 0;
      let fx = x + (front ? 3 : -3), fy = -1;
      if (charge) { const p = beat + (front ? 2.4 : 0) + side * 0.7; fx += Math.sin(p) * 25; fy -= Math.max(0, Math.cos(p)) * 17; }
      else if (m === 'leap') { fx += front ? 20 : -18; fy -= front ? 20 : 4; }
      else if (front && rear) { fx += 12 + side * 7; fy -= lift * 1.35 + side * 6; }
      else if (m === 'aim' && i === 2) { const k = Math.max(0, Math.sin(this.clock / 80)); fx += k * 12 - 4; fy -= k * 9; }
      const k = knee(hip.x, hip.y, fx, fy - 1, 22, 24, front ? 1 : -1);
      r.bone(`t${n}`, hip.x, hip.y, k.x, k.y, 21).bone(`s${n}`, k.x, k.y, fx, fy, 23);
    });
    r.put('torso', on(0, 0).x, on(0, 0).y, tilt);
    const low = m === 'aim' || charge ? 58 : stun ? 74 : sleep ? 82 : 27, chest = on(33, -8);
    const bend = low + tilt + Math.sin(this.clock / 700) * 1.6, nr = (bend * Math.PI) / 180;
    r.put('neck', chest.x, chest.y, bend, 1, 0.98);
    const hx = chest.x + Math.sin(nr) * 41, hy = chest.y - Math.cos(nr) * 41, face = m === 'aim' || charge ? 32 : sleep ? 22 : stun ? 26 + Math.sin(this.clock / 150) * 8 : 6 - lift * 0.5;
    const cr = Math.cos((face * Math.PI) / 180), sr = Math.sin((face * Math.PI) / 180), at = (x: number, y: number) => ({ x: hx + x * cr - y * sr, y: hy + x * sr + y * cr });
    r.frame('head', stun ? 'dizzy' : sleep ? 'shut' : this.raged || charge || m === 'aim' ? 'rage' : 'head').put('head', hx, hy, face);
    const a0 = at(6, -8), a1 = at(1, -8), s = at(-3, -46);
    r.put('antlerB', a0.x, a0.y, face + 17).put('antler', a1.x, a1.y, face);
    r.put('shard', s.x, s.y, face + Math.sin(this.clock / 260) * 5, 1 + Math.sin(this.clock / 160) * 0.05, 1);

    if (stun) for (let i = 0; i < 4; i++) { const a = this.clock / 200 + i * 1.57; star(g, hx + 8 + Math.cos(a) * 30, hy - 26 + Math.sin(a) * 8, 6); }
    if (m === 'aim') { const t = (this.clock % 320) / 320, n = at(40, 8); halo(g, n.x + t * 18, n.y + t * 6, 6 + t * 11, 0xf4ece2, (1 - t) * 0.9); }
    if (this.fogged) for (let i = 0; i < 9; i++) {
      const a = this.clock / 700 + i * 0.7;
      halo(g, Math.cos(a) * 54 + 6, by - 8 + Math.sin(a * 1.3 + i) * 34, 40, 0xb8ccd6, 0.4);
    }
  }
}
