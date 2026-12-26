import Phaser from 'phaser';
import { AREAS, Grid, THEMES } from './areas';
import { Ambience } from './backdrop';
import { Bell } from './bell';
import { RENDER_SCALE, TILE, VIEW_H, VIEW_W } from './config';
import type { Controls } from './controls';
import { Ground } from './ground';
import { clearBaked, drawBackground } from './level';
import { music } from './music';
import { css, glow, texture, vertical } from './paint';
import { Player } from './player';
import { sound } from './sound';
import { canFull, isFull, toggleFull } from './screen';
import { hasSave, loadGame, newGame, savedFlag, state } from './state';
import { FONT, flourish, label, rowGlow } from './ui';


const CX = VIEW_W / 2;
/** 広い画面では、鐘も主人公も真ん中へ寄せる */
const OX = (VIEW_W - 960) / 2;

export class TitleScene extends Phaser.Scene {
  private bell!: Bell;
  private hero!: Player;
  private air!: Ambience;
  private controls!: Controls;
  private items: { text: string; act: () => void }[] = [];
  private labels: Phaser.GameObjects.Text[] = [];
  private mark!: Phaser.GameObjects.Image;
  private rings!: Phaser.GameObjects.Graphics;
  private clock = 0;
  private cursor = 0;
  private leaving = false;

  constructor() { super('title'); }

  create() {
    this.controls = this.registry.get('controls');
    this.controls.takePressed();
    this.controls.releaseTouches();
    this.leaving = false;
    music.play('title', 4);
    this.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE).fadeIn(900, 10, 14, 30);
    clearBaked(this);
    const theme = THEMES.dusk, grid = new Grid(42, 20);
    drawBackground(this, grid, theme);
    this.hill(grid);
    this.air = new Ambience(this, undefined, theme);
    this.bell = new Bell(this, OX + 742, 474, true);
    this.bell.rung = true;
    this.hero = new Player(this, OX + 212, 470);
    this.hero.idle(0);

    this.rings = this.add.graphics().setBlendMode(Phaser.BlendModes.ADD).setDepth(48);
    this.logo();
    const place = savedFlag('end:echo') ? '★ 結末「残響」に届いた' : savedFlag('end:quiet') ? '☆ 結末「静かな朝」を見届けた' : savedFlag('ch4') ? '終章 大鐘楼' : savedFlag('ch3') ? '第4章 水底の旧都' : savedFlag('ch2') ? '第3章 風哭きの断崖' : savedFlag('ch1') ? '第2章 沈んだ鉱山' : '第1章 ざわめきの森';
    flourish(this, CX, 194, 460).setDepth(50);
    label(this, CX, 219, place, 17, '#f3dfb4').setDepth(50);
    this.mark = rowGlow(this, 300, 42).setDepth(49);
    const start = () => { newGame(); this.leave(); };
    this.items = hasSave()
      ? [{ text: 'つづきから', act: () => { loadGame(); this.leave(); } }, { text: 'はじめから', act: () => this.confirmNew(start) }]
      : [{ text: 'はじめる', act: start }];
    if (canFull()) this.items.push({ text: isFull() ? '全画面をやめる' : '全画面にする', act: () => toggleFull() });
    this.build();
    // 切り替わったら文字も直す
    this.scale.on('resize', this.nameFull, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.nameFull, this));
  }

  private nameFull() {
    const i = this.items.findIndex((it) => it.text.startsWith('全画面'));
    if (i >= 0) this.labels[i].setText(isFull() ? '全画面をやめる' : '全画面にする');
  }

  /** 手前の丘。ゲーム中の地形と同じ描き方をする */
  private hill(grid: Grid) {
    // 左右に6マスずつ余分に作り、画面の広さに合わせて切り取る
    [[-6, 3, 16], [4, 9, 15], [10, 20, 16], [21, 26, 15], [27, 35, 16]].forEach(([a, b, y]) => grid.fill(a + 6, b + 6, y, 19, 1));
    const from = 6 * TILE - OX;
    const key = 'baked-hill', t = this.textures.createCanvas(key, VIEW_W * 2, VIEW_H * 2)!;
    t.context.setTransform(2, 0, 0, 2, -from * 2, -12);
    new Ground({ ...AREAS.village, decor: [], rails: [] }, grid, THEMES.dusk).paint(t.context, from, from + VIEW_W);
    t.refresh();
    this.add.image(0, 0, key).setOrigin(0).setScale(0.5).setDepth(10);
  }

  /** 金属のように光る題字 */
  private logo() {
    const W = 640, H = 190, key = texture(this, 'logo', W, H, RENDER_SCALE, (c) => {
      glow(c, W / 2, H / 2, 310, 0x0c0a20, 0.8, 88);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      const put = (f: (s: string, x: number, y: number) => void) => {
        // 「の」だけ小さくして、字の並びに抑揚をつける
        for (const [s, size, x, y] of [['残', 118, -186, 0], ['響', 118, -66, 0], ['の', 74, 37, 13], ['剣', 128, 142, -2]] as const) { c.font = `${size}px ${FONT}`; f(s, W / 2 + x + 12, H / 2 + y); }
      };
      c.save(); c.shadowColor = 'rgba(255,176,70,.65)'; c.shadowBlur = 44; c.fillStyle = '#ffcf80'; put((s, x, y) => c.fillText(s, x, y)); c.restore();
      c.save(); c.shadowColor = 'rgba(6,5,18,.9)'; c.shadowBlur = 12; c.shadowOffsetY = 8; c.strokeStyle = '#1a1026'; c.lineWidth = 13; put((s, x, y) => c.strokeText(s, x, y)); c.restore();
      c.strokeStyle = '#9c6a2c'; c.lineWidth = 5; put((s, x, y) => c.strokeText(s, x, y));
      c.fillStyle = vertical(c, 34, 156, [0, '#fffbe4'], [0.38, '#ffe39c'], [0.5, '#e9a93e'], [0.56, '#fff0bd'], [0.78, '#f2c05a'], [1, '#a8651f']);
      put((s, x, y) => c.fillText(s, x, y));
      c.globalCompositeOperation = 'source-atop';
      c.strokeStyle = css(0xffffff, 0.55); c.lineWidth = 1; put((s, x, y) => c.strokeText(s, x, y - 0.8));
    });
    const img = this.add.image(CX, 112, key).setScale(1 / RENDER_SCALE).setDepth(50).setAlpha(0);
    this.tweens.add({ targets: img, alpha: 1, y: { from: 104, to: 112 }, duration: 1100, ease: 'Cubic.out' });
  }

  private build() {
    this.labels.forEach((l) => l.destroy());
    this.cursor = 0;
    this.labels = this.items.map((it, i) => {
      const t = label(this, CX, 312 + i * 50, it.text, 23).setDepth(51).setPadding(60, 9, 60, 9);
      t.setInteractive({ useHandCursor: true }).on('pointerover', () => { this.cursor = i; }).on('pointerdown', () => { this.cursor = i; this.pick(); });
      return t;
    });
  }

  /** 進行を消してしまう前に、一度確かめる */
  private confirmNew(start: () => void) {
    this.items = [{ text: 'やめておく', act: () => this.scene.restart() }, { text: '今の記録を消して始める', act: start }];
    this.build();
  }

  private pick() {
    if (this.leaving) return;
    sound.select();
    this.items[this.cursor].act();
  }

  private leave() {
    this.leaving = true;
    this.bell.ring();
    sound.bell(196, 4, 0.6);
    this.cameras.main.fadeOut(900, 10, 14, 30);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.launch('hud');
      this.scene.start('stage', { ...state.respawn });
      this.scene.bringToTop('hud');
    });
  }

  update(_: number, delta: number) {
    this.clock += delta;
    this.bell.draw(delta);
    this.hero.idle(delta, 1.55);
    this.air.update(delta, 0, 0);
    // 鐘から広がる、残響の輪
    const g = this.rings.clear();
    for (let i = 0; i < 4; i++) {
      const t = ((this.clock / 5200 + i / 4) % 1), a = Math.sin(t * Math.PI) * 0.2;
      g.lineStyle(2.4 - t * 1.6, 0xffcf80, a).strokeEllipse(OX + 742, 372, 90 + t * 760, 80 + t * 620);
    }
    const pressed = this.controls.takePressed();
    const n = this.items.length;
    const step = Number(pressed.has('down')) - Number(pressed.has('up'));
    if (step) { this.cursor = (this.cursor + step + n) % n; sound.select(); }
    this.labels.forEach((l, i) => l.setColor(i === this.cursor ? '#fff3cf' : '#c9c3d6'));
    this.mark.setPosition(CX, this.labels[this.cursor].y).setAlpha(0.85 + Math.sin(this.clock / 300) * 0.15);
    if (pressed.has('ok')) this.pick();
  }
}
