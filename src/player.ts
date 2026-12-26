import Phaser from 'phaser';
import { AIR_SWING, BOOTS, CART, CHAIN, COMBO, ECHO, PLAYER, QUAKE, SILENCE, SWIM, type Swing } from './config';
import type { Action, Controls } from './controls';
import { armorOf } from './gear';
import { sound } from './sound';
import { has, maxMp, state } from './state';

const INK = 0x16242c;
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
  private g: Phaser.GameObjects.Graphics;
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

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.box = scene.add.zone(x, y - PLAYER.height / 2, PLAYER.width, PLAYER.height);
    scene.physics.add.existing(this.box);
    this.body = this.box.body as Phaser.Physics.Arcade.Body;
    this.g = scene.add.graphics().setDepth(30);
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

  draw() {
    const g = this.g.clear();
    g.setPosition(this.x, this.feet);
    g.setScale(this.facing * (2 - this.squash), this.squash);
    g.setAlpha(this.invulnerable > 0 && Math.floor(this.clock / 70) % 2 ? 0.35 : 1);

    const vx = Math.abs(this.body.velocity.x);
    const running = this.grounded && vx > 30 && !this.attack && !this.ride;
    const swing = Math.sin(this.runPhase * Math.PI);
    const bob = running ? Math.abs(Math.cos(this.runPhase * Math.PI)) * 3 : Math.sin(this.clock / 420) * 0.8;
    const lean = this.hurt > 0 ? -7 : this.attack ? 6 : running ? 5 : 0;
    const hip = -17 - bob;
    const neck = hip - 15;

    this.drawScarf(g, lean, neck);

    // 脚
    let back = { x: -4, y: 0 }, front = { x: 5, y: 0 };
    if (!this.grounded) {
      const up = this.body.velocity.y < 0;
      back = { x: -9, y: up ? -1 : -6 };
      front = { x: 7, y: up ? -8 : -3 };
    } else if (running) {
      back = { x: -swing * 13, y: -Math.max(0, Math.cos(this.runPhase * Math.PI)) * 7 };
      front = { x: swing * 13, y: -Math.max(0, -Math.cos(this.runPhase * Math.PI)) * 7 };
    } else if (this.attack) {
      back = { x: -11, y: 0 };
      front = { x: 13, y: 0 };
    }
    this.limb(g, -2, hip, back.x, back.y - 3, 6, 0x4a3b3a);
    this.limb(g, 2, hip, front.x, front.y - 3, 6, 0x5d4a45);
    for (const f of [back, front]) {
      g.fillStyle(INK).fillEllipse(f.x + 2, f.y - 3, 14, 9);
      g.fillStyle(has('boots') ? 0x5fb8b0 : 0x8a5a3a).fillEllipse(f.x + 2, f.y - 3, 10.5, 6);
      if (has('boots')) g.fillStyle(0xffd872).fillTriangle(f.x - 3, f.y - 5, f.x - 10, f.y - 10, f.x - 4, f.y - 1);
    }

    const pose = this.swordPose(running, swing);
    const shoulder = { x: lean, y: neck + 4 };
    const rad = Phaser.Math.DegToRad(pose.angle);
    const hand = { x: shoulder.x + Math.cos(rad) * pose.arm, y: shoulder.y + Math.sin(rad) * pose.arm };

    // 奥の腕、胴、鋳物師の前掛け
    this.limb(g, lean - 3, neck + 5, lean - 7 + (running ? swing * 8 : 0), neck + 15, 5, 0x2f7f80);
    const torso = (grow: number) => [
      { x: lean - 7 - grow, y: neck - grow }, { x: lean + 7 + grow, y: neck - grow },
      { x: 8 + grow, y: hip + 5 + grow }, { x: -8 - grow, y: hip + 5 + grow },
    ];
    g.fillStyle(INK).fillPoints(torso(2), true);
    g.fillStyle(0x3fa09a).fillPoints(torso(0), true);
    g.fillStyle(0xc99a5b).fillPoints([
      { x: lean, y: neck + 4 }, { x: lean + 6, y: neck + 4 }, { x: 8, y: hip + 5 }, { x: 0, y: hip + 5 },
    ], true);
    g.fillStyle(0x4a3b3a).fillRect(-8, hip - 1, 16, 3);

    // 頭
    const hx = lean * 1.25 + 1, hy = neck - 9;
    g.fillStyle(INK).fillCircle(hx, hy, 11.5);
    g.fillStyle(0xf3c9a0).fillCircle(hx, hy, 9.5);
    g.fillStyle(0x7a4630).fillPoints([
      { x: hx + 9, y: hy - 4 }, { x: hx + 3, y: hy - 3 }, { x: hx - 1, y: hy - 1 }, { x: hx - 3, y: hy + 6 },
      { x: hx - 9, y: hy + 6 }, { x: hx - 13, y: hy }, { x: hx - 10, y: hy - 7 }, { x: hx - 8, y: hy - 13 },
      { x: hx - 1, y: hy - 12 }, { x: hx + 5, y: hy - 13 }, { x: hx + 9, y: hy - 9 },
    ], true);
    if (this.hurt > 0) g.lineStyle(2, INK).lineBetween(hx + 3, hy - 1, hx + 7, hy + 2).lineBetween(hx + 3, hy + 2, hx + 7, hy - 1);
    else g.fillStyle(INK).fillEllipse(hx + 5, hy + 1, 3, this.clock % 3200 < 110 ? 1 : 5);
    // 首に巻いた部分
    g.fillStyle(INK).fillEllipse(lean, neck, 18, 9);
    g.fillStyle(0xd9503f).fillEllipse(lean, neck, 14.5, 6);

    this.drawTrail(g, shoulder);
    if (has('sword')) this.drawSword(g, hand, pose.blade);
    this.limb(g, shoulder.x, shoulder.y, hand.x, hand.y, 5, 0x4fb5ac);
    g.fillStyle(INK).fillCircle(hand.x, hand.y, 4.6);
    g.fillStyle(0xf3c9a0).fillCircle(hand.x, hand.y, 3);
  }

  private limb(g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number, w: number, color: number) {
    for (const [width, c] of [[w + 3.5, INK], [w, color]] as const) {
      g.lineStyle(width, c).lineBetween(x1, y1, x2, y2);
      g.fillStyle(c).fillCircle(x1, y1, width / 2).fillCircle(x2, y2, width / 2);
    }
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

  private drawSword(g: Phaser.GameObjects.Graphics, hand: { x: number; y: number }, deg: number) {
    const r = Phaser.Math.DegToRad(deg);
    const c = Math.cos(r), s = Math.sin(r);
    const p = (along: number, side: number) => ({ x: hand.x + c * along - s * side, y: hand.y + s * along + c * side });
    const blade = (w: number, tip: number) => [p(5, -w), p(tip - 7, -w), p(tip, 0), p(tip - 7, w), p(5, w)];
    g.fillStyle(INK).fillPoints(blade(5, 46), true);
    g.fillStyle(0xf2dd9e).fillPoints(blade(3, 43), true);
    g.fillStyle(0xd3a544).fillPoints([p(5, 0), p(43, 0), p(36, 3), p(5, 3)], true);
    // 鍔は小さな鐘の形
    g.fillStyle(INK).fillPoints([p(1, -9), p(8, -6), p(8, 6), p(1, 9)], true);
    g.fillStyle(0xe5ab3d).fillPoints([p(2.5, -7), p(6.5, -4.5), p(6.5, 4.5), p(2.5, 7)], true);
  }

  private drawTrail(g: Phaser.GameObjects.Graphics, c: { x: number; y: number }) {
    const a = this.attack;
    if (!a || a.time < a.swing.windup) return;
    const w = a.swing;
    const end = w.windup + w.active;
    const fade = a.time <= end ? 1 : 1 - (a.time - end) / 110;
    if (fade <= 0) return;
    const now = this.swingAngle(a);
    const tail = a.time <= end ? w.from : w.from + (now - w.from) * (1 - fade) ** 0.7;
    const outer = w.reach - 2;
    const N = 14;
    const crescent = (thick: number) => {
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i <= N; i++) {
        const r = Phaser.Math.DegToRad(tail + (now - tail) * (i / N));
        pts.push({ x: c.x + Math.cos(r) * outer, y: c.y + Math.sin(r) * outer });
      }
      for (let i = N; i >= 0; i--) {
        const r = Phaser.Math.DegToRad(tail + (now - tail) * (i / N));
        const inner = outer - thick * (i / N);
        pts.push({ x: c.x + Math.cos(r) * inner, y: c.y + Math.sin(r) * inner });
      }
      return pts;
    };
    g.fillStyle(0xffc24a, 0.45 * fade).fillPoints(crescent(34), true);
    g.fillStyle(0xfff3cf, 0.9 * fade).fillPoints(crescent(14), true);
  }

  /** 首元に遅れてついてくる布。ワールド座標で揺らし、描くときに戻す */
  private drawScarf(g: Phaser.GameObjects.Graphics, lean: number, neck: number) {
    const ax = this.x + (lean - 4) * this.facing, ay = this.feet + neck;
    if (!this.scarf.length) this.scarf = Array.from({ length: 6 }, (_, i) => ({ x: ax - this.facing * i * 5, y: ay + i * 2 }));
    this.scarf[0] = { x: ax, y: ay };
    for (let i = 1; i < this.scarf.length; i++) {
      const p = this.scarf[i], q = this.scarf[i - 1];
      p.x -= this.facing * 0.9;
      p.y += 0.7 + Math.sin(this.clock / 130 - i) * 0.6;
      const d = Math.hypot(p.x - q.x, p.y - q.y) || 1;
      const k = Math.min(1, 5.5 / d);
      p.x = q.x + (p.x - q.x) * k;
      p.y = q.y + (p.y - q.y) * k;
    }
    const pts = this.scarf.map((p) => ({ x: (p.x - this.x) * this.facing, y: p.y - this.feet }));
    for (const [extra, color] of [[3.5, INK], [0, 0xd9503f]] as const) {
      for (let i = 1; i < pts.length; i++) {
        const w = 5 + i * 0.7 + extra;
        g.lineStyle(w, color).lineBetween(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
        g.fillStyle(color).fillCircle(pts[i].x, pts[i].y, w / 2);
      }
    }
  }
}
