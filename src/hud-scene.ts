import Phaser from 'phaser';
import { PLAYER, RENDER_SCALE, VIEW_H, VIEW_W } from './config';
import { TOUCH_BUTTONS, type Controls } from './controls';
import { settings, toggle } from './settings';
import type { StageScene } from './stage-scene';

const FONT = '"Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", Meiryo, sans-serif';
const INK = 0x16242c;

/** 体力、設定、タッチボタン、クリア表示 */
export class HudScene extends Phaser.Scene {
  private hearts!: Phaser.GameObjects.Graphics;
  private pads!: Phaser.GameObjects.Graphics;
  private padLabels: Phaser.GameObjects.Text[] = [];
  private result?: Phaser.GameObjects.Container;
  private shownHp = -1;

  constructor() { super('hud'); }

  create() {
    this.cameras.main.setOrigin(0, 0).setZoom(RENDER_SCALE);
    this.hearts = this.add.graphics();
    this.pads = this.add.graphics();
    this.padLabels = TOUCH_BUTTONS.map((b) => this.text(b.x, b.y, b.label, 28).setAlpha(0.85));
    this.setTouch(this.registry.get('touch') as boolean);
    this.option(VIEW_W - 158, () => `音 ${settings.sound ? 'オン' : 'オフ'}`, () => toggle('sound'));
    this.option(VIEW_W - 58, () => `揺れ ${settings.shake ? 'オン' : 'オフ'}`, () => toggle('shake'));

    const controls = this.registry.get('controls') as Controls;
    const move = (p: Phaser.Input.Pointer) => {
      if (!p.wasTouch) return;
      if (!this.registry.get('touch')) this.setTouch(true);
      controls.touch(p.id, p.isDown ? { x: p.x / RENDER_SCALE, y: p.y / RENDER_SCALE } : null);
    };
    const up = (p: Phaser.Input.Pointer) => controls.touch(p.id, null);
    this.input.on('pointerdown', move).on('pointermove', move);
    this.input.on('pointerup', up).on('pointerupoutside', up);
  }

  update() {
    const stage = this.scene.get('stage') as StageScene;
    if (!stage.player) return;
    if (this.shownHp !== stage.player.hp) this.drawHearts(this.shownHp = stage.player.hp);
    if (this.registry.get('touch')) this.drawPads();
    if (stage.cleared && !this.result) this.showResult(stage);
  }

  private text(x: number, y: number, s: string, size: number, color = '#ffffff') {
    return this.add.text(x, y, s, {
      fontFamily: FONT, fontSize: size, fontStyle: 'bold', color, stroke: '#16242c', strokeThickness: 4,
      resolution: RENDER_SCALE, align: 'center',
    }).setOrigin(0.5);
  }

  private setTouch(on: boolean) {
    this.registry.set('touch', on);
    this.pads.setVisible(on);
    this.padLabels.forEach((l) => l.setVisible(on));
  }

  private option(x: number, label: () => string, act: () => void) {
    const t = this.text(x, 30, label(), 15);
    const hit = this.add.zone(x, 30, 92, 46).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => { act(); t.setText(label()); });
  }

  private drawHearts(hp: number) {
    const g = this.hearts.clear();
    for (let i = 0; i < PLAYER.maxHp; i++) {
      const x = 34 + i * 33, y = 30;
      const heart = (r: number, color: number) => {
        g.fillStyle(color).fillCircle(x - r * 0.5, y - r * 0.25, r * 0.56).fillCircle(x + r * 0.5, y - r * 0.25, r * 0.56);
        g.fillTriangle(x - r * 1.0, y, x + r * 1.0, y, x, y + r);
      };
      heart(15, INK);
      heart(11.5, i < hp ? 0xe2574c : 0x43565f);
      if (i < hp) g.fillStyle(0xffffff, 0.6).fillCircle(x - 5.5, y - 4.5, 2.2);
    }
  }

  private drawPads() {
    const controls = this.registry.get('controls') as Controls;
    const g = this.pads.clear();
    for (const b of TOUCH_BUTTONS) {
      const down = controls.isDown(b.action);
      g.fillStyle(down ? 0xffd872 : INK, down ? 0.5 : 0.35).fillCircle(b.x, b.y, b.r);
      g.lineStyle(3, 0xffffff, 0.45).strokeCircle(b.x, b.y, b.r);
    }
  }

  private showResult(stage: StageScene) {
    const sec = stage.time_ / 1000;
    const time = `${Math.floor(sec / 60)}分${String(Math.floor(sec % 60)).padStart(2, '0')}秒`;
    const again = this.text(0, 74, 'もう一度遊ぶ', 20, '#ffe3a0');
    const panel = this.add.graphics();
    panel.fillStyle(INK, 0.88).fillRoundedRect(-210, -110, 420, 225, 14);
    panel.lineStyle(3, 0xffd872).strokeRoundedRect(-210, -110, 420, 225, 14);
    panel.fillStyle(0x7d5b41).fillRoundedRect(-95, 50, 190, 48, 10);
    const button = this.add.zone(0, 74, 190, 48).setInteractive({ useHandCursor: true });
    const restart = () => {
      this.result?.destroy();
      this.result = undefined;
      this.input.keyboard?.off('keydown-ENTER', restart);
      stage.scene.restart();
    };
    button.on('pointerdown', restart);
    this.input.keyboard?.on('keydown-ENTER', restart);
    this.result = this.add.container(VIEW_W / 2, VIEW_H / 2 - 70, [
      panel, this.text(0, -68, '鐘が鳴り、霧が晴れた', 28, '#ffd872'),
      this.text(0, -8, `時間 ${time}  倒した敵 ${stage.defeated}`, 18), again, button,
    ]).setAlpha(0);
    this.tweens.add({ targets: this.result, alpha: 1, delay: 1100, duration: 400 });
  }
}
