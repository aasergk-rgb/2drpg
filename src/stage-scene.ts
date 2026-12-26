import Phaser from 'phaser';
import { Bell } from './bell';
import { PLAYER, RENDER_SCALE, TILE, VIEW_H, VIEW_W } from './config';
import type { Controls } from './controls';
import {
  BELLS, SIGNS, SLIMES, SOLID, START, WORLD_H, WORLD_W, buildCollision, drawBackground, drawTerrain, tileAt,
} from './level';
import { Player } from './player';
import { settings } from './settings';
import { Slime } from './slime';
import { sound } from './sound';

const FONT = '"Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", Meiryo, sans-serif';

export class StageScene extends Phaser.Scene {
  player!: Player;
  slimes: Slime[] = [];
  bells: Bell[] = [];
  cleared = false;
  /** プレイ時間(ms)。クリアで止まる */
  time_ = 0;
  defeated = 0;

  private controls!: Controls;
  private hitStop = 0;
  private respawnAt = START;
  private safe = START;
  private restarting = false;
  private cam = { x: 0, y: 0, look: 0 };
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private mist!: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor() { super('stage'); }

  create() {
    this.controls = this.registry.get('controls');
    this.cleared = false;
    this.restarting = false;
    this.time_ = 0;
    this.defeated = 0;
    this.hitStop = 0;
    this.respawnAt = this.safe = START;
    this.physics.world.resume();

    drawBackground(this, VIEW_W, VIEW_H);
    drawTerrain(this);
    const tiles = buildCollision(this);
    this.physics.world.setBounds(0, -400, WORLD_W, WORLD_H + 1000);

    this.makeSigns();
    this.bells = BELLS.map((b) => new Bell(this, b.x, b.y, b.goal));
    this.slimes = SLIMES.map((s) => new Slime(this, s));
    this.player = new Player(this, START.x, START.y);
    this.physics.add.collider(this.player.box, tiles);
    this.physics.add.collider(this.slimes.map((s) => s.box), tiles);
    this.makeParticles();
    this.player.onLand = (v) => {
      sound.land();
      this.dust.explode(v > 500 ? 9 : 5, this.player.x, this.player.feet - 2);
    };
    this.player.onJump = () => this.dust.explode(4, this.player.x, this.player.feet - 2);

    this.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE).fadeIn(400, 16, 32, 43);
    this.cam = { x: 0, y: this.cameraY(), look: 60 };
    this.moveCamera(0);
    if (!this.scene.isActive('hud')) this.scene.launch('hud');
  }

  update(_: number, delta: number) {
    const dt = Math.min(delta, 34);
    if (this.hitStop > 0) {
      // 命中の瞬間だけ世界を止める。入力は止まっている間も溜めておく
      this.hitStop -= dt;
      if (this.hitStop <= 0) this.physics.world.resume();
      return;
    }
    const p = this.player;
    if (!this.cleared && !this.restarting) this.time_ += dt;
    if (!this.restarting) p.update(dt, this.controls, this.controls.takePressed());
    this.slimes.forEach((s) => s.update(dt, p));

    this.strike();
    this.touchEnemies();
    this.checkFall();
    this.rememberSafeSpot();

    p.draw();
    this.slimes.forEach((s) => s.draw());
    this.bells.forEach((b) => b.draw(dt));
    this.moveCamera(dt);
  }

  private strike() {
    const area = this.player.hitArea;
    const attack = this.player.currentAttack;
    if (!area || !attack) return;
    const { swing, step, hit } = attack;
    for (const s of this.slimes) {
      if (!s.alive || hit.has(s) || !this.overlaps(area, s.body)) continue;
      hit.add(s);
      const killed = s.hit(swing, this.player.facing);
      sound.hit(step);
      this.sparks.explode(step === 2 ? 18 : 9, s.x, s.y - 4);
      this.popNumber(s.x, s.y - 34, swing.damage, step === 2);
      if (killed) {
        this.defeated++;
        sound.burst();
        this.mist.explode(16, s.x, s.y);
      }
      this.freeze(swing.hitStop);
      this.shake(90, swing.shake);
    }
    for (const b of this.bells) {
      if (hit.has(b) || !Phaser.Geom.Intersects.RectangleToRectangle(area, b.area)) continue;
      hit.add(b);
      this.ring(b);
    }
  }

  private ring(b: Bell) {
    b.ring();
    sound.bell(b.goal ? 196 : 392, b.goal ? 5 : 2.6, 0.7);
    this.freeze(70);
    const cy = b.y - (b.goal ? 110 : 56);
    this.sparks.explode(b.goal ? 40 : 16, b.x, cy);
    for (let i = 0; i < 3; i++) {
      const ring = this.add.circle(b.x, cy, 20).setStrokeStyle(4, 0xffd872).setDepth(40).setFillStyle();
      this.tweens.add({
        targets: ring, radius: b.goal ? 520 : 180, alpha: 0, delay: i * 170, duration: b.goal ? 1700 : 950,
        ease: 'Cubic.out', onComplete: () => ring.destroy(),
      });
    }
    if (b.goal) {
      // 大鐘の響きで霧の魔物は消える
      this.slimes.filter((s) => s.alive).forEach((s) => { this.mist.explode(12, s.x, s.y); s.kill(); });
      this.shake(500, 0.004);
      this.cleared = true;
      this.player.hp = PLAYER.maxHp;
      return;
    }
    this.respawnAt = { x: b.x, y: b.y };
    this.player.hp = PLAYER.maxHp;
    // 画面内に突然現れないよう、離れた敵だけ復活させる
    this.slimes.filter((s) => !s.alive && !this.cleared).forEach((s) => {
      if (Math.abs(s.x - this.player.x) > VIEW_W) s.respawn();
    });
  }

  private touchEnemies() {
    const p = this.player;
    if (p.invulnerable > 0 || p.dead || this.restarting) return;
    const foe = this.slimes.find((s) => s.harmful && Phaser.Geom.Intersects.RectangleToRectangle(
      new Phaser.Geom.Rectangle(p.body.x + 3, p.body.y + 4, p.body.width - 6, p.body.height - 6),
      new Phaser.Geom.Rectangle(s.body.x + 4, s.body.y + 4, s.body.width - 8, s.body.height - 4)));
    if (foe && p.damage(foe.x)) this.afterDamage();
  }

  private afterDamage() {
    sound.hurt();
    this.shake(180, 0.006);
    this.freeze(90);
    if (this.player.dead) this.restart(this.respawnAt, true);
  }

  private checkFall() {
    if (this.restarting || this.player.feet < WORLD_H + 80) return;
    this.player.hp--;
    sound.hurt();
    if (this.player.dead) this.restart(this.respawnAt, true);
    else this.restart(this.safe, false);
  }

  /** 暗転して戻す。full なら鐘からの再開で、体力と敵も元に戻る */
  private restart(at: { x: number; y: number }, full: boolean) {
    this.restarting = true;
    const cam = this.cameras.main;
    cam.fadeOut(full ? 500 : 220, 16, 32, 43);
    cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (full) {
        this.player.hp = PLAYER.maxHp;
        this.slimes.forEach((s) => s.respawn());
      }
      this.player.warp(at.x, at.y);
      this.player.invulnerable = PLAYER.invulnerableMs;
      this.controls.takePressed();
      this.cam.x = this.cameraX();
      this.cam.y = this.cameraY();
      this.restarting = false;
      cam.fadeIn(300, 16, 32, 43);
    });
  }

  private rememberSafeSpot() {
    const p = this.player;
    if (!p.onGround || this.restarting) return;
    const y = p.feet + 6;
    if ([-TILE, 0, TILE].every((d) => tileAt(p.x + d, y) === SOLID)) this.safe = { x: p.x, y: p.feet };
  }

  private overlaps(r: Phaser.Geom.Rectangle, b: Phaser.Physics.Arcade.Body) {
    return r.x < b.right && r.right > b.x && r.y < b.bottom && r.bottom > b.y;
  }

  private freeze(ms: number) {
    this.hitStop = Math.max(this.hitStop, ms);
    this.physics.world.pause();
  }

  private shake(ms: number, power: number) {
    if (settings.shake) this.cameras.main.shake(ms, power, true);
  }

  // --- カメラ ---

  private cameraX() {
    return Phaser.Math.Clamp(this.player.x - VIEW_W / 2 + this.cam.look, 0, WORLD_W - VIEW_W);
  }
  private cameraY() {
    return Phaser.Math.Clamp(this.player.feet - VIEW_H * 0.68, 0, WORLD_H - VIEW_H);
  }
  private moveCamera(dt: number) {
    const ease = (ms: number) => 1 - Math.exp(-dt / ms);
    this.cam.look += (this.player.facing * 70 - this.cam.look) * ease(420);
    this.cam.x += (this.cameraX() - this.cam.x) * ease(90);
    this.cam.y += (this.cameraY() - this.cam.y) * ease(this.player.onGround ? 160 : 320);
    this.cameras.main.setScroll(this.cam.x, this.cam.y);
  }

  // --- 見た目 ---

  private popNumber(x: number, y: number, value: number, big: boolean) {
    const t = this.add.text(x, y, String(value), {
      fontFamily: FONT, fontSize: big ? 26 : 18, fontStyle: 'bold', color: big ? '#ffd872' : '#ffffff',
      stroke: '#16242c', strokeThickness: 5, resolution: RENDER_SCALE,
    }).setOrigin(0.5).setDepth(50);
    this.tweens.add({ targets: t, y: y - 32, duration: 620, ease: 'Cubic.out' });
    this.tweens.add({ targets: t, alpha: 0, delay: 380, duration: 240, onComplete: () => t.destroy() });
  }

  private makeSigns() {
    const touch = this.registry.get('touch') as boolean;
    for (const s of SIGNS) {
      const label = this.add.text(s.x, s.y - 78, touch ? s.touch : s.key, {
        fontFamily: FONT, fontSize: 15, fontStyle: 'bold', color: '#3b2b22', align: 'center', lineSpacing: 4,
        resolution: RENDER_SCALE,
      }).setOrigin(0.5).setDepth(13);
      const w = label.width + 26, h = label.height + 16, y = s.y - 78;
      const g = this.add.graphics().setDepth(12);
      g.fillStyle(0x16242c).fillRect(s.x - 5, y, 10, 78);
      g.fillStyle(0x7d5b41).fillRect(s.x - 3, y, 6, 78);
      g.fillStyle(0x16242c).fillRoundedRect(s.x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, 7);
      g.fillStyle(0xdcbd88).fillRoundedRect(s.x - w / 2, y - h / 2, w, h, 5);
    }
  }

  private makeParticles() {
    if (!this.textures.exists('dot')) {
      const g = this.make.graphics({}, false);
      g.fillStyle(0xffffff).fillCircle(16, 16, 16).generateTexture('dot', 32, 32);
      g.clear().fillStyle(0xffffff).fillTriangle(0, 5, 32, 0, 32, 10).generateTexture('shard', 32, 10);
      g.destroy();
    }
    this.sparks = this.add.particles(0, 0, 'shard', {
      speed: { min: 140, max: 460 }, angle: { min: 0, max: 360 }, rotate: { onEmit: (p) => Phaser.Math.RadToDeg(Math.atan2(p!.velocityY, p!.velocityX)) + 180 },
      scale: { start: 0.75, end: 0 }, lifespan: { min: 160, max: 380 }, tint: [0xffd872, 0xfff3cf, 0xffb03a], emitting: false,
    }).setDepth(45);
    this.dust = this.add.particles(0, 0, 'dot', {
      speedX: { min: -90, max: 90 }, speedY: { min: -50, max: -5 }, scale: { start: 0.24, end: 0 },
      alpha: { start: 0.7, end: 0 }, lifespan: 340, tint: 0xd8d2b4, emitting: false,
    }).setDepth(28);
    this.mist = this.add.particles(0, 0, 'dot', {
      speed: { min: 30, max: 170 }, gravityY: -130, scale: { start: 0.55, end: 0 }, alpha: { start: 0.7, end: 0 },
      lifespan: { min: 380, max: 820 }, tint: [0x9fb8c4, 0xc4d5da], emitting: false,
    }).setDepth(44);
  }
}
