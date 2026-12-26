import Phaser from 'phaser';
import { Grid, THEMES } from './areas';
import { Bell } from './bell';
import { RENDER_SCALE, VIEW_H, VIEW_W } from './config';
import type { Controls } from './controls';
import { clearBaked, drawBackground } from './level';
import { music } from './music';
import { sound } from './sound';
import { hasSave, loadGame, newGame, savedFlag, state } from './state';
import { INK, label } from './ui';

export class TitleScene extends Phaser.Scene {
  private bell!: Bell;
  private controls!: Controls;
  private items: { text: string; act: () => void }[] = [];
  private labels: Phaser.GameObjects.Text[] = [];
  private cursor = 0;
  private leaving = false;

  constructor() { super('title'); }

  create() {
    this.controls = this.registry.get('controls');
    this.controls.takePressed();
    this.controls.releaseTouches();
    this.leaving = false;
    music.play('title', 4);
    this.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE).fadeIn(600, 16, 32, 43);
    clearBaked(this);
    drawBackground(this, new Grid(40, 20), THEMES.forest);
    this.cameras.main.setScroll(0, 100);
    const front = this.add.graphics().setScrollFactor(0);
    front.fillStyle(INK).fillEllipse(VIEW_W / 2, VIEW_H + 60, 1300, 260);
    front.fillStyle(0x3b5a4a).fillEllipse(VIEW_W / 2, VIEW_H + 66, 1300, 260);
    this.bell = new Bell(this, VIEW_W / 2, VIEW_H - 62 + 100, true);

    label(this, VIEW_W / 2, 116, '残響の剣', 74, '#ffe3a0').setScrollFactor(0).setStroke('#16242c', 12);
    label(this, VIEW_W / 2, 176, savedFlag('end:echo') ? '★ 結末「残響」に届いた' : savedFlag('end:quiet') ? '☆ 結末「静かな朝」を見届けた' : savedFlag('ch4') ? '終章 大鐘楼' : savedFlag('ch3') ? '第4章 水底の旧都' : savedFlag('ch2') ? '第3章 風哭きの断崖' : savedFlag('ch1') ? '第2章 沈んだ鉱山' : '第1章 ざわめきの森', 20).setScrollFactor(0);
    const start = () => { newGame(); this.leave(); };
    this.items = hasSave()
      ? [{ text: 'つづきから', act: () => { loadGame(); this.leave(); } }, { text: 'はじめから', act: () => this.confirmNew(start) }]
      : [{ text: 'はじめる', act: start }];
    this.build();
  }

  private build() {
    this.labels.forEach((l) => l.destroy());
    this.cursor = 0;
    this.labels = this.items.map((it, i) => {
      const t = label(this, 200, 330 + i * 56, it.text, 25).setScrollFactor(0).setDepth(20).setPadding(26, 9, 26, 9);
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
    this.cameras.main.fadeOut(900, 16, 32, 43);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.launch('hud');
      this.scene.start('stage', { ...state.respawn });
      this.scene.bringToTop('hud');
    });
  }

  update(_: number, delta: number) {
    this.bell.draw(delta);
    const pressed = this.controls.takePressed();
    const n = this.items.length;
    const step = Number(pressed.has('down')) - Number(pressed.has('up'));
    if (step) { this.cursor = (this.cursor + step + n) % n; sound.select(); }
    this.labels.forEach((l, i) => l.setBackgroundColor(i === this.cursor ? '#9a6a35' : '#2b3f49'));
    if (pressed.has('ok')) this.pick();
  }
}
