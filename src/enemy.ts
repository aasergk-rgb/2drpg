import Phaser from 'phaser';
import type { Grid } from './areas';
import { ELITE } from './config';

export const INK = 0x16242c;

export interface Target { x: number; feet: number; dead: boolean }
export interface Blow { kind: 'sword' | 'echo' | 'quake' | 'blast' | 'chain'; damage: number; knockX: number; knockY: number; dir: number }

/** 敵が放つ羽や矢。剣で払える */
export interface Shot { x: number; y: number; vx: number; vy: number; left: number; kind: 'feather' | 'arrow' | 'note' | 'toll' }

/** 敵に共通する、体力・のけぞり・体力バーの扱い */
export abstract class Enemy {
  readonly box: Phaser.GameObjects.Zone;
  readonly body: Phaser.Physics.Arcade.Body;
  abstract readonly xp: number;
  gold = 3;
  /** 強い個体なら、経験値がこの倍になる */
  bonus = 1;
  hp: number;
  alive = true;
  protected g: Phaser.GameObjects.Graphics;
  protected facing: 1 | -1 = -1;
  protected flash = 0;
  protected clock = Math.random() * 1000;
  protected timer = 400;
  protected squash = 1;
  private showHp = 0;

  constructor(
    protected scene: Phaser.Scene, protected grid: Grid, protected home: { x: number; y: number },
    protected w: number, protected h: number, protected maxHp: number,
  ) {
    this.hp = maxHp;
    this.box = scene.add.zone(home.x, home.y - h / 2, w, h);
    scene.physics.add.existing(this.box);
    this.body = this.box.body as Phaser.Physics.Arcade.Body;
    this.g = scene.add.graphics().setDepth(20);
  }

  get x() { return this.box.x; }
  get y() { return this.box.y; }
  get feet() { return this.box.y + this.h / 2; }
  strengthen() {
    this.maxHp = this.hp = Math.round(this.maxHp * ELITE.hp);
    this.gold = Math.round(this.gold * ELITE.gold);
    this.bonus = ELITE.xp;
  }
  /** 触れたとみなす範囲を、上から削る幅。大きいほど跳び越えやすい */
  readonly headroom: number = 4;
  /** 触れると傷つく状態か */
  get harmful() { return this.alive; }
  get isBoss() { return false; }
  /** 攻撃を防いだときに出す文字 */
  get guardText() { return 'ガード'; }
  /** 地形や扉をすり抜けて飛ぶか */
  get flies() { return false; }
  /** 攻撃が当たる範囲 */
  areas(): Phaser.Geom.Rectangle[] { const b = this.body; return [new Phaser.Geom.Rectangle(b.x, b.y, b.width, b.height)]; }
  /** 体のほかに、今触れると傷つく範囲(突きや炎) */
  hazards(): Phaser.Geom.Rectangle[] { return []; }

  /** 実際に与えたダメージを返す。防がれたら 0 */
  hit(blow: Blow): number {
    if (this.blocks(blow)) return 0;
    const damage = Math.max(1, Math.round(blow.damage * this.damageRate(blow)));
    this.hp -= damage;
    this.flash = 90;
    this.showHp = 2500;
    this.onHit(blow);
    if (this.hp <= 0) this.kill();
    return damage;
  }

  kill() {
    this.alive = false;
    this.body.setVelocity(0, 0);
    this.body.enable = false;
    this.g.clear();
  }

  update(dt: number, target: Target) {
    if (!this.alive) return;
    this.clock += dt;
    this.timer -= dt;
    this.flash -= dt;
    this.showHp -= dt;
    this.think(dt, target);
  }

  /** 静寂で止まっている間の時間の進み。のけぞりの光だけを消していく */
  still(dt: number) { this.flash -= dt; this.showHp -= dt; }

  draw() {
    if (!this.alive) return;
    this.g.clear();
    this.paint();
    if (this.bonus > 1) {
      const p = Math.sin(this.clock / 190);
      this.g.lineStyle(2.5, 0xffd872, 0.5 + p * 0.25).strokeEllipse(0, -this.h / 2, this.w + 26 + p * 3, this.h + 22 + p * 3);
    }
    if (this.showHp > 0 && !this.isBoss) {
      const y = -this.h - 26;
      this.g.fillStyle(INK).fillRect(-19, y, 38, 6);
      const w = 36 * Math.max(0, this.hp / this.maxHp);
      this.g.fillStyle(0xe06a54).fillRect(this.g.scaleX > 0 ? -18 : 18 - w, y + 1, w, 4);
    }
  }

  protected blocks(_blow: Blow) { return false; }
  protected damageRate(_blow: Blow) { return 1; }
  protected onHit(_blow: Blow) {}
  protected abstract think(dt: number, target: Target): void;
  protected abstract paint(): void;

  protected limb(x1: number, y1: number, x2: number, y2: number, w: number, color: number) {
    for (const [width, c] of [[w + 3.5, INK], [w, color]] as const) {
      this.g.lineStyle(width, c).lineBetween(x1, y1, x2, y2);
      this.g.fillStyle(c).fillCircle(x1, y1, width / 2).fillCircle(x2, y2, width / 2);
    }
  }
  /** 輪郭つきの楕円 */
  protected blob(x: number, y: number, w: number, h: number, color: number) {
    this.g.fillStyle(INK).fillEllipse(x, y, w + 4.5, h + 4.5);
    this.g.fillStyle(color).fillEllipse(x, y, w, h);
  }
}

/** 名前つきの大きな敵。眠って待ち、会話のあとに目を覚ます */
export abstract class Boss extends Enemy {
  onSlam?: (strong: boolean) => void;
  onWave?: (x: number, dir: number) => void;
  onRain?: (xs: number[]) => void;
  /** 戦いの局面が変わったときに、ステージへ知らせる */
  onPhase?: (name: string) => void;
  onShot?: (s: Shot) => void;
  get isBoss() { return true; }
  /** 共鳴鎖で引き下ろせるか */
  get catchable() { return false; }
  yank() {}
  /** 静寂を受けたとき。大技を止められたら true */
  hush() { return false; }
  get hushText() { return ''; }
  abstract get awake(): boolean;
  abstract wake(): void;
  get ratio() { return Math.max(0, this.hp / this.maxHp); }
}
