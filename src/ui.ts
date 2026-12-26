import type Phaser from 'phaser';
import { RENDER_SCALE } from './config';

export const FONT = '"Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", Meiryo, sans-serif';
export const INK = 0x16242c;

export function label(scene: Phaser.Scene, x: number, y: number, s: string, size: number, color = '#ffffff', width = 0) {
  return scene.add.text(x, y, s, {
    fontFamily: FONT, fontSize: size, fontStyle: 'bold', color, stroke: '#16242c', strokeThickness: 4,
    resolution: RENDER_SCALE, align: 'center', lineSpacing: 5,
    ...(width ? { wordWrap: { width, useAdvancedWrap: true } } : {}),
  }).setOrigin(0.5);
}
