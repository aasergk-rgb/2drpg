import Phaser from 'phaser';
import { AIR_SWING, BOOTS, CART, CHAIN, COMBO, ECHO, PLAYER, QUAKE, SILENCE, SWIM, type Swing } from './config';
import type { Action, Controls } from './controls';
import { armorOf } from './gear';
import { LEN, SCARF, heroRig } from './hero';
import { type Rig, dim, knee, lit } from './paint';
import { sound } from './sound';
import { has, maxMp, state } from './state';

const approach = (v: number, to: number, step: number) =>
  v < to ? Math.min(v + step, to) : Math.max(v - step, to);

interface Attack { swing: Swing; step: number; time: number; air: boolean; hit: Set<object> }

export class Player {
  readonly box: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.Body;
  facing: 1 | -1 = 1;
  invulnerable = 0;
  /** 目の前に敵がいる。踏み込みですり抜けないために使う */
  crowded = false;
  onLand?: (speed: number) => void;
  onJump?: () => void;
  onCast?: () => void;
  onQuake?: () => void;
  onSilence?: () => void;
  onStroke?: () => void;
  /** 水の中にいるときの、水面の高さ */
  water?: number;
  /** トロッコに乗っている間の行き先 */
  ride?: { dir: 1 | -1; end: number };

  /** 今いる場所の風の速さ */
  wind = { x: 0, y: 0 };
  /** 鎖で引かれていく先 */
  hook?: { x: number; y: number; boss: boolean; time: number };
  /** 嵐鳥にしがみついている */
  cling = false;
  onChain?: () => void;
  onAirJump?: () => void;
  onGrab?: () => void;

  private airJumps = 0;
  private rig!: Rig;
  private worn = '';
  private cape!: Phaser.GameObjects.Graphics;
  private trail!: Phaser.GameObjects.Graphics;
  private attack?: Attack;
  private quake?: 'wind' | 'dive' | 'recover';
  private quakeTime = 0;
  private casting = 0;
  private cooldown = 0;
  private coyote = 0;
  private jumpBuffer = 0;
  private attackBuffer = 0;
  private hurt = 0;
  private jumping = false;
  private grounded = true;
  private fallSpeed = 0;
  private runPhase = 0;
  private clock = 0;
  /** 着地・跳躍時の伸び縮み。1が通常 */
  private squash = 1;
  private scarf: { x: number; y: number }[] = [];

  constructor(private scene: Phaser.Scene, x: number, y: number) {
    this.box = scene.add.zone(x, y - PLAYER.height / 2, PLAYER.width, PLAYER.height);
    scene.physics.add.existing(this.box);
    this.body = this.box.body as Phaser.Physics.Arcade.Body;
    this.wear();
  }

  get x() { return this.box.x; }
  get feet() { return this.box.y + PLAYER.height / 2; }
  get onGround() { return this.grounded; }
  get dead() { return state.hp <= 0; }
  get falling() { return this.body.velocity.y > 60; }

  /** 攻撃判定が出ている間だけ、その範囲を返す */
  get hitArea(): Phaser.Geom.Rectangle | undefined {
    const a = this.attack;
    if (!a || a.time < a.swing.windup || a.time > a.swing.windup + a.swing.active) return undefined;
    const { reach, top, bottom } = a.swing;
    const back = 10;
    const left = this.facing > 0 ? this.x - back : this.x - reach;
    return new Phaser.Geom.Rectangle(left, this.feet + top, reach + back, bottom - top);
  }
  get currentAttack() { return this.attack; }

  update(dt: number, controls: Controls, pressed: Set<Action>) {
    const s = dt / 1000;
    this.clock += dt;
    const wasGrounded = this.grounded;
    this.grounded = this.body.blocked.down;
    if (this.grounded && !wasGrounded) {
      if (this.fallSpeed > 160) {
        this.squash = 0.78;
        this.onLand?.(this.fallSpeed);
      }
      this.jumping = false;
      if (this.attack?.air) this.attack = undefined;
    }
    this.fallSpeed = this.body.velocity.y;
    const wet = this.water !== undefined;
    if (wet) this.airJumps = 1;

    this.coyote = this.grounded ? PLAYER.coyoteMs : this.coyote - dt;
    this.jumpBuffer = pressed.has('jump') ? PLAYER.jumpBufferMs : this.jumpBuffer - dt;
    this.attackBuffer = pressed.has('attack') ? PLAYER.attackBufferMs : this.attackBuffer - dt;
    this.hurt -= dt;
    this.casting -= dt;
    this.cooldown -= dt;
    state.mp = Math.min(maxMp(), state.mp + PLAYER.mpRegen * (armorOf(state.armor).regen ?? 1) * s);
    this.invulnerable -= dt;
    this.squash += (1 - this.squash) * Math.min(1, s * 14);

    const dir = Number(controls.isDown('right')) - Number(controls.isDown('left'));
    if (this.grounded) this.airJumps = 1;
    if (this.hook) this.updateHook(dt);
    else if (this.cling) this.updateCling(dt, dir, pressed);
    else if (this.quake) this.updateQuake(dt);
    else if (this.hurt <= 0 || this.ride) {
      if (pressed.has('magic')) this.cast(dir);
      if (has('sword')) this.updateAttack(dt, dir);
      this.updateMove(s, dir);
      this.updateJump(controls, pressed.has('jump'));
      if (pressed.has('chain') && has('chain') && !this.ride && this.cooldown <= 0) { this.cooldown = CHAIN.cooldownMs; this.onChain?.(); }
    }
    const falling = this.body.velocity.y > 0;
    const lifted = this.wind.y < 0 && !this.quake;
    if (lifted && !this.hook && !this.cling) this.body.setVelocityY(approach(this.body.velocity.y, this.wind.y, 2300 * s));
    this.body.setGravityY(lifted || this.hook || this.cling ? 0 : wet ? SWIM.gravity : PLAYER.gravity * (falling ? PLAYER.fallGravity : 1));
    if (this.body.velocity.y > PLAYER.maxFall && this.quake !== 'dive') this.body.setVelocityY(PLAYER.maxFall);
    if (wet && !this.quake && !this.hook && this.body.velocity.y > SWIM.sink) this.body.setVelocityY(approach(this.body.velocity.y, SWIM.sink, 3600 * s));
    this.runPhase += Math.abs(this.body.velocity.x) * s * 0.055;
  }

  private cast(dir: number) {
    if (!has('resonance') || this.cooldown > 0) return;
    const quake = state.spell === 'quake' && has('quake');
    if (quake && this.ride) return;
    const hush = state.spell === 'silence' && has('silence');
    const cost = quake ? QUAKE.cost : hush ? SILENCE.cost : ECHO.cost;
    if (state.mp < cost) { sound.empty(); return; }
    // 剣の振り終わりからは、すぐ魔法につなげられる
    const a = this.attack;
    if (a && a.time < a.swing.windup + a.swing.active) return;
    this.attack = undefined;
    if (dir) this.facing = dir > 0 ? 1 : -1;
    state.mp -= cost;
    if (quake) {
      this.quake = this.grounded ? 'wind' : 'dive';
      this.quakeTime = 0;
      this.jumping = false;
      this.squash = 1.15;
      return;
    }
    if (hush) {
      this.casting = SILENCE.castMs;
      this.cooldown = 500;
      this.squash = 0.85;
      this.onSilence?.();
      return;
    }
    this.casting = ECHO.castMs;
    this.cooldown = ECHO.cooldownMs;
    this.onCast?.();
  }

  private updateQuake(dt: number) {
    this.quakeTime += dt;
    this.body.setVelocityX(0);
    if (this.quake === 'recover') {
      if (this.quakeTime >= QUAKE.recoverMs) this.quake = undefined;
      return;
    }
    if (this.quake === 'dive') this.body.setVelocityY(QUAKE.dive);
    if (this.quake === 'dive' ? this.grounded : this.quakeTime >= QUAKE.windMs) {
      this.quake = 'recover';
      this.quakeTime = 0;
      this.cooldown = 250;
      this.squash = 0.6;
      this.onQuake?.();
    }
  }

  // --- 共鳴鎖 ---

  startHook(x: number, y: number, boss: boolean) {
    this.hook = { x, y, boss, time: 0 };
    this.attack = undefined;
    this.jumping = false;
    this.grounded = false;
    this.coyote = 0;
    this.facing = x > this.x ? 1 : -1;
  }

  private updateHook(dt: number) {
    const h = this.hook!;
    h.time += dt;
    const dx = h.x - this.x, dy = h.y - (this.feet - 26), d = Math.hypot(dx, dy);
    if (d > 26 && h.time < 700) {
      this.body.setVelocity((dx / d) * CHAIN.speed, (dy / d) * CHAIN.speed);
      return;
    }
    this.hook = undefined;
    this.airJumps = 1;
    this.squash = 1.2;
    if (h.boss && d < 60) { this.cling = true; this.onGrab?.(); return; }
    this.body.setVelocity(this.facing * 210, -CHAIN.launch);
  }

  private updateCling(dt: number, dir: number, pressed: Set<Action>) {
    this.body.setVelocity(0, 0);
    if (pressed.has('jump')) { this.letGo(dir * 200, -480); sound.jump(); return; }
    this.updateAttack(dt, dir);
  }

  /** しがみついた手を離す */
  letGo(vx: number, vy: number) {
    this.cling = false;
    this.attack = undefined;
    this.airJumps = 1;
    this.body.setVelocity(vx, vy);
  }

  /** 傷つけずに押しのける */
  shove(dir: number) {
    this.attack = undefined;
    this.quake = undefined;
    this.hurt = 260;
    this.body.setVelocity(dir * 430, -190);
  }

  bounce() {
    this.quake = undefined;
    this.attack = undefined;
    this.jumping = false;
    this.grounded = false;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.squash = 1.3;
    this.fallSpeed = 0;
    this.body.setVelocityY(-PLAYER.mushroomSpeed);
  }

  private updateMove(s: number, dir: number) {
    const a = this.attack;
    if (this.ride) {
      this.facing = this.ride.dir;
      this.body.setVelocityX(CART.speed * this.ride.dir);
      return;
    }
    if (a && !a.air) {
      // 踏み込みは振り始めだけ。命中したら止まり、敵をすり抜けない
      const pushing = a.time < a.swing.windup + a.swing.active && !a.hit.size && !this.crowded;
      this.body.setVelocityX(pushing
        ? a.swing.lunge * this.facing
        : approach(this.body.velocity.x, 0, PLAYER.groundDecel * 1.5 * s));
      return;
    }
    if (dir && !a) this.facing = dir > 0 ? 1 : -1;
    const accel = this.grounded ? (dir ? PLAYER.groundAccel : PLAYER.groundDecel) : PLAYER.airAccel;
    const drift = this.wind.x * (this.grounded ? 0.45 : 1);
    this.body.setVelocityX(approach(this.body.velocity.x, dir * PLAYER.runSpeed * (this.water === undefined ? 1 : SWIM.run) + drift, accel * s));
  }

  private updateJump(controls: Controls, fresh: boolean) {
    // 振っている最中は跳べないが、振り終わりの隙はジャンプで消せる
    const a = this.attack;
    const locked = a && !a.air && a.time < a.swing.windup + a.swing.active;
    if (this.water !== undefined && !this.ride) {
      // 水をかいて浮く。水面近くからは、勢いよく跳び出せる
      if (!fresh || locked) return;
      const near = this.feet - this.water < 52;
      this.jumpBuffer = 0;
      this.coyote = 0;
      this.jumping = false;
      this.attack = undefined;
      this.grounded = false;
      this.squash = 1.15;
      this.body.setVelocityY(near ? -SWIM.leap : this.body.blocked.down ? -SWIM.kick : -SWIM.stroke);
      if (near) sound.splash(); else sound.stroke();
      this.onStroke?.();
      return;
    }
    if (this.jumpBuffer > 0 && this.coyote > 0 && !locked) {
      this.attack = undefined;
      this.jumpBuffer = 0;
      this.coyote = 0;
      this.jumping = true;
      this.grounded = false;
      this.squash = 1.18;
      this.body.setVelocityY(-PLAYER.jumpSpeed);
      sound.jump();
      this.onJump?.();
    } else if (fresh && !this.grounded && this.coyote <= 0 && this.airJumps > 0 && has('boots') && !this.ride) {
      this.airJumps--;
      this.jumpBuffer = 0;
      this.jumping = true;
      this.squash = 1.2;
      this.body.setVelocityY(-BOOTS.speed);
      sound.airJump();
      this.onAirJump?.();
    }
    if (this.jumping && this.body.velocity.y < 0 && !controls.isDown('jump')) {
      this.body.setVelocityY(this.body.velocity.y * PLAYER.jumpCut);
      this.jumping = false;
    }
  }

  private updateAttack(dt: number, dir: number) {
    const a = this.attack;
    if (a) {
      a.time += dt;
      const end = a.swing.windup + a.swing.active;
      // 振り終わったら、残りの隙を待たずに次の段へつながる
      const chain = !a.air && a.step < COMBO.length - 1 && a.time >= end + 30;
      if (this.attackBuffer > 0 && chain) return this.startAttack(a.step + 1, dir);
      if (a.time >= end + a.swing.recover) this.attack = undefined;
    }
    if (!this.attack && this.attackBuffer > 0) this.startAttack(0, dir);
  }

  private startAttack(step: number, dir: number) {
    this.attackBuffer = 0;
    if (dir) this.facing = dir > 0 ? 1 : -1;
    const air = !this.grounded;
    this.attack = { swing: air ? AIR_SWING : COMBO[step], step: air ? 0 : step, time: 0, air, hit: new Set() };
    sound.swing(step);
  }

  /** ダメージを受けたら true */
  damage(fromX: number) {
    if (this.invulnerable > 0 || this.dead) return false;
    this.casting = 0;
    state.hp--;
    this.attack = undefined;
    this.jumping = false;
    this.hurt = PLAYER.hurtMs;
    this.invulnerable = PLAYER.invulnerableMs;
    this.quake = undefined;
    this.hook = undefined;
    this.cling = false;
    if (!this.ride) this.body.setVelocity(this.x < fromX ? -230 : 230, -260);
    return true;
  }

  warp(x: number, y: number) {
    this.body.reset(x, y - PLAYER.height / 2 - 1);
    this.attack = undefined;
    this.quake = undefined;
    this.ride = undefined;
    this.hook = undefined;
    this.cling = false;
    this.hurt = 0;
    this.jumping = false;
    this.fallSpeed = 0;
    this.scarf = [];
  }

  // --- 描画。足元を原点、右向きを正として描き、向きは反転で表す ---

  /** 今の剣・服・靴に合わせて、体の部品をそろえる */
  private wear() {
    const key = [state.weapon, state.armor, has('boots')].join();
    if (key === this.worn) return;
    this.worn = key;
    this.rig?.destroy();
    this.rig = heroRig(this.scene, state.weapon, state.armor, has('boots'));
    this.rig.root.setDepth(30);
    this.cape = this.rig.layer('upperB');
    this.trail = this.rig.layer().setBlendMode(Phaser.BlendModes.ADD);
  }

  /** 題名の画面で、立ち姿だけを見せる */
  idle(dt: number, size = 1) {
    this.clock += dt;
    this.draw();
    this.rig.root.setScale(size);
  }

  draw() {
    this.wear();
    const { rig } = this;
    rig.root.setPosition(this.x, this.feet).setScale(this.facing * (2 - this.squash), this.squash);
    rig.root.setAlpha(this.invulnerable > 0 && Math.floor(this.clock / 70) % 2 ? 0.45 : 1);
    rig.flash(this.hurt > 0 && this.invulnerable > 0 && Math.floor(this.clock / 50) % 3 === 0);

    const vx = Math.abs(this.body.velocity.x);
    const running = this.grounded && vx > 30 && !this.attack && !this.ride;
    const cycle = this.runPhase * Math.PI;
    const swing = Math.sin(cycle);
    const breath = Math.sin(this.clock / 420);
    const bob = running ? Math.abs(Math.cos(cycle)) * 2.6 - 0.8 : breath * 0.5;
    const lean = this.hurt > 0 ? -7 : this.attack ? 6 : running ? 5.5 : this.grounded ? 0.6 : 3;
    const crouch = this.attack && this.grounded ? 2.4 : 0;
    const hip = -(running || this.attack || !this.grounded ? 17.6 : 18.9) - bob + crouch, neck = hip - 14.6;

    // 脚。足先の位置を決めて、ひざの曲がりを求める
    let back = { x: -4.2, y: 0, a: 0 }, front = { x: 2.6, y: 0, a: 0 };
    if (!this.grounded) {
      const up = this.body.velocity.y < 0;
      back = { x: -9, y: up ? -2 : -6, a: up ? 42 : 24 };
      front = { x: up ? 6 : 7, y: up ? -9 : -3, a: up ? 16 : -8 };
    } else if (running) {
      const c = Math.cos(cycle);
      back = { x: -swing * 12.5, y: -Math.max(0, c) * 8.5, a: Math.max(0, c) * 48 };
      front = { x: swing * 12.5, y: -Math.max(0, -c) * 8.5, a: Math.max(0, -c) * 48 };
    } else if (this.attack) {
      back = { x: -11, y: 0, a: 12 };
      front = { x: 11, y: 0, a: 0 };
    }
    const leg = (thigh: string, shin: string, hx: number, f: typeof back) => {
      const fx = f.x, fy = f.y - 3.4, k = knee(hx, hip, fx, fy, LEN.thigh, LEN.shin, 1);
      rig.bone(thigh, hx, hip, k.x, k.y, LEN.thigh).bone(shin, k.x, k.y, fx, fy, LEN.shin);
    };
    leg('thighB', 'shinB', -1.6, back);
    leg('thigh', 'shin', 1.8, front);
    rig.put('torso', 0, hip, Phaser.Math.RadToDeg(Math.atan2(lean, 14.6)), 1, 1 + breath * 0.012);

    const nod = this.hurt > 0 ? -12 : running ? 3 : this.attack ? 4 : breath * 0.8;
    const hx = lean * 1.2 + 0.6, hy = neck - 8.6;
    rig.put('back', hx, hy, nod - (running ? 4 + swing * 3 : 0)).put('head', hx, hy, nod).put('wrap', lean * 0.94, neck + 0.6, lean * 1.5);
    rig.frame('head', this.hurt > 0 ? 'hurt' : this.clock % 3200 < 110 ? 'shut' : 'head');
    this.drawScarf(lean, neck);

    // 腕と剣
    const pose = this.swordPose(running, swing);
    const arm = (upper: string, fore: string, sx: number, sy: number, tx: number, ty: number) => {
      const e = knee(sx, sy, tx, ty, LEN.upper, LEN.fore, -1);
      rig.bone(upper, sx, sy, e.x, e.y, LEN.upper).bone(fore, e.x, e.y, tx, ty, LEN.fore);
    };
    const free = running ? { x: lean - 2 + swing * 10, y: neck + 13.5 - Math.abs(swing) * 2 }
      : this.attack ? { x: lean - 11, y: neck + 9 } : !this.grounded ? { x: lean - 11, y: neck + 5 } : { x: lean - 5.5, y: neck + 16.6 };
    arm('upperB', 'foreB', lean - 3.6, neck + 3.6, free.x, free.y);
    const shoulder = { x: lean - 1, y: neck + 4 }, rad = Phaser.Math.DegToRad(pose.angle);
    const hand = { x: shoulder.x + Math.cos(rad) * pose.arm, y: shoulder.y + Math.sin(rad) * pose.arm };
    arm('upper', 'fore', shoulder.x, shoulder.y, hand.x, hand.y);
    rig.show('sword', has('sword')).put('sword', hand.x, hand.y, pose.blade);
    this.drawTrail(shoulder);
  }

  private swordPose(running: boolean, swing: number) {
    const a = this.attack;
    if (this.quake) return this.quake === 'wind' ? { angle: -100, arm: 15, blade: -95 } : { angle: 62, arm: 12, blade: 88 };
    if (this.casting > 0) return { angle: -8, arm: 17, blade: -62 };
    if (!a) {
      if (!this.grounded) return { angle: 40, arm: 12, blade: -35 };
      return running ? { angle: 80 + swing * 25, arm: 12, blade: 155 + swing * 8 } : { angle: 62, arm: 12, blade: -28 };
    }
    const angle = this.swingAngle(a);
    return { angle, arm: 15, blade: angle };
  }

  private swingAngle({ swing: w, time }: Attack) {
    const t = Phaser.Math.Clamp((time - w.windup) / w.active, 0, 1);
    const ease = 1 - (1 - t) ** 3;
    // 予備動作では、振る方向と逆へ少し引く
    const pull = time < w.windup ? (time / w.windup) * 14 * Math.sign(w.from - w.to) : 14 * Math.sign(w.from - w.to) * (1 - t);
    return w.from + (w.to - w.from) * ease + pull;
  }

  /** 剣の軌跡。光を重ねて、刃先ほど明るくする */
  private drawTrail(c: { x: number; y: number }) {
    const g = this.trail.clear(), a = this.attack;
    if (!a || a.time < a.swing.windup) return;
    const w = a.swing;
    const end = w.windup + w.active;
    const fade = a.time <= end ? 1 : 1 - (a.time - end) / 130;
    if (fade <= 0) return;
    const now = this.swingAngle(a);
    const tail = a.time <= end ? w.from : w.from + (now - w.from) * (1 - fade) ** 0.7;
    const outer = w.reach - 1, N = 18;
    const crescent = (thick: number, from: number, r0: number) => {
      const pts: { x: number; y: number }[] = [];
      const at = (i: number) => Phaser.Math.DegToRad(tail + (now - tail) * (from + (1 - from) * (i / N)));
      for (let i = 0; i <= N; i++) pts.push({ x: c.x + Math.cos(at(i)) * r0, y: c.y + Math.sin(at(i)) * r0 });
      for (let i = N; i >= 0; i--) {
        const inner = r0 - thick * Math.sin((i / N) * Math.PI * 0.62) ** 1.3;
        pts.push({ x: c.x + Math.cos(at(i)) * inner, y: c.y + Math.sin(at(i)) * inner });
      }
      return pts;
    };
    for (const [thick, from, r, color, alpha] of [
      [42, 0, outer, 0xb4481a, 0.2], [32, 0.08, outer, 0xe07a24, 0.26], [22, 0.18, outer, 0xffb347, 0.36], [12, 0.3, outer - 1, 0xffe2a0, 0.62], [5, 0.42, outer - 2, 0xffffff, 0.9],
    ]) g.fillStyle(color, alpha * fade).fillPoints(crescent(thick, from, r), true);
  }

  /** 首元に遅れてついてくる布。ワールド座標で揺らし、描くときに戻す */
  private drawScarf(lean: number, neck: number) {
    const N = 11, gap = 4.1;
    const ax = this.x + (lean - 5) * this.facing, ay = this.feet + neck;
    if (!this.scarf.length) this.scarf = Array.from({ length: N }, (_, i) => ({ x: ax - this.facing * i * 3, y: ay + i * 2 }));
    this.scarf[0] = { x: ax, y: ay };
    for (let i = 1; i < N; i++) {
      const p = this.scarf[i], q = this.scarf[i - 1];
      p.x -= this.facing * 0.75;
      p.y += 0.45 + Math.sin(this.clock / 150 - i * 0.75) * 0.75;
      const d = Math.hypot(p.x - q.x, p.y - q.y) || 1, k = Math.min(1, gap / d);
      p.x = q.x + (p.x - q.x) * k;
      p.y = q.y + (p.y - q.y) * k;
    }
    const pts = this.scarf.map((p) => ({ x: (p.x - this.x) * this.facing, y: p.y - this.feet }));
    const g = this.cape.clear();
    // 帯の両側の線を作る。from と to は、幅の中での位置(-1〜1)
    const ribbon = (from: number, to: number, drop: number, last: number, color: number, alpha = 1) => {
      const a: { x: number; y: number }[] = [], b: { x: number; y: number }[] = [];
      for (let i = 0; i <= last; i++) {
        const p = pts[i], q = pts[Math.min(last, i + 1)], o = pts[Math.max(0, i - 1)];
        const dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1;
        const u = i / last, w = (2.4 + Math.sin(u * Math.PI * 0.75) * 2.3) * (u > 0.8 ? 1 - (u - 0.8) * 3.2 : 1), t = (drop * i) / last;
        const y = p.y + t + Math.sin(i * 0.9 + drop) * t * 0.12;
        a.push({ x: p.x - (dy / d) * w * from, y: y + (dx / d) * w * from });
        b.push({ x: p.x - (dy / d) * w * to, y: y + (dx / d) * w * to });
      }
      g.fillStyle(color, alpha).fillPoints([...a, ...b.reverse()], true);
    };
    const edge = dim(SCARF, 0.72);
    ribbon(-1.3, 1.3, 9, N - 3, edge);
    ribbon(-1, 1, 9, N - 3, dim(SCARF, 0.38));
    ribbon(-1.28, 1.28, 0, N - 1, edge);
    ribbon(-1, 1, 0, N - 1, SCARF);
    ribbon(-1, -0.15, 0, N - 1, dim(SCARF, 0.28));
    ribbon(0.45, 0.95, 0, N - 2, lit(SCARF, 0.38), 0.9);
  }
}
