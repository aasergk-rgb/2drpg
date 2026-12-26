import type Phaser from 'phaser';
import type { Grid } from './areas';
import { GOLEM } from './config';
import { GOLEM_ART } from './foes';
import { type Blow, Enemy, type Target } from './enemy';
import { hasFloor } from './level';
import { Rig, halo, star } from './paint';
import { sound } from './sound';

/** 岩の殻で剣をはじく人形。地面を叩いて波を起こす。震波で殻が割れる */
export class Golem extends Enemy {
  readonly xp = GOLEM.xp;
  gold = GOLEM.gold;
  onWave?: (x: number, dir: number) => void;
  private shell = true;
  private mode: 'walk' | 'raise' | 'rest' | 'stun' = 'walk';

  constructor(scene: Phaser.Scene, grid: Grid, home: { x: number; y: number }) {
    super(scene, grid, home, GOLEM.width, GOLEM.height, GOLEM.hp);
    this.rig = new Rig(scene, 'golem', GOLEM_ART, ['footB', 'armB', 'foot', 'torso', 'head', 'arm'], 3.2);
    this.rig.root.setDepth(20);
    this.body.setGravityY(GOLEM.gravity).setMaxVelocityY(700);
  }

  get harmful() { return this.alive && this.mode !== 'stun'; }
  protected damageRate(b: Blow) { return this.shell && b.kind !== 'quake' && b.kind !== 'blast' ? GOLEM.shell : 1; }

  protected onHit(b: Blow) {
    if ((b.kind === 'quake' || b.kind === 'blast') && this.shell) {
      this.shell = false;
      this.mode = 'stun';
      this.timer = 1500;
      sound.crumble();
    }
  }

  protected think(_dt: number, target: Target) {
    const dx = target.x - this.x, ground = this.body.blocked.down;
    const sees = !target.dead && Math.abs(dx) < GOLEM.sight && Math.abs(target.feet - this.feet) < 120;
    if (this.mode === 'walk') {
      if (sees) this.facing = dx > 0 ? 1 : -1;
      const ahead = this.x + this.facing * (GOLEM.width / 2 + 10);
      const stop = (this.facing > 0 ? this.body.blocked.right : this.body.blocked.left) || (ground && !hasFloor(this.grid, ahead, this.feet));
      if (stop && !sees) this.facing = this.facing > 0 ? -1 : 1;
      this.body.setVelocityX(stop ? 0 : GOLEM.walk * this.facing);
      if (sees && ground && Math.abs(dx) < 190 && this.timer <= 0) { this.mode = 'raise'; this.timer = GOLEM.telegraphMs; }
      return;
    }
    this.body.setVelocityX(0);
    if (this.timer > 0) return;
    if (this.mode === 'raise') {
      sound.slam();
      this.onWave?.(this.x, 1);
      this.onWave?.(this.x, -1);
      this.mode = 'rest';
      this.timer = GOLEM.restMs;
    } else {
      this.mode = 'walk';
      this.timer = 500;
    }
  }

  protected paint() {
    const g = this.g.setPosition(this.x, this.feet).setScale(this.facing, 1), r = this.rig!, { mode, shell } = this;
    const up = mode === 'raise' ? Math.min(1, (GOLEM.telegraphMs - this.timer) / 300) : 0, walk = mode === 'walk' && Math.abs(this.body.velocity.x) > 4;
    const beat = this.clock / 190, s = walk ? Math.sin(beat) : 0, slam = mode === 'rest' && this.timer > GOLEM.restMs - 420, down = mode === 'stun' ? 5 : slam ? 4 : 0;
    r.put('foot', 14 + s * 4, -9 - Math.max(0, Math.cos(beat) * (walk ? 4 : 0))).put('footB', -14 - s * 4, -9 - Math.max(0, -Math.cos(beat) * (walk ? 4 : 0)));
    const ty = -36 + down - up * 2 + Math.sin(this.clock / 520) * 0.8;
    r.frame('torso', shell ? 'torso' : 'bare').put('torso', 0, ty, s * 2 - up * 5 + (slam ? 7 : 0));
    r.frame('head', mode === 'stun' ? 'dizzy' : mode === 'raise' ? (shell ? 'rage' : 'bareRage') : shell ? 'head' : 'bareHead').put('head', 5 - up * 3 + (slam ? 4 : 0), ty - 17, mode === 'stun' ? Math.sin(this.clock / 130) * 9 : s * -2);
    const swing = slam ? 26 : mode === 'stun' ? 6 : 0;
    r.frame('arm', shell ? 'arm' : 'armC').put('arm', 27, ty - 10 - up * 9, -s * 9 - up * 158 - swing).put('armB', -27, ty - 10 - up * 9, s * 9 - up * 200 + swing);
    if (mode === 'stun') for (let i = 0; i < 3; i++) { const a = this.clock / 180 + i * 2.1; star(g, 6 + Math.cos(a) * 24, -80 + Math.sin(a) * 6, 4.6); }
    if (up > 0) halo(g, 5, ty, 26 * up, 0xff8a34, 0.6);
  }
}
