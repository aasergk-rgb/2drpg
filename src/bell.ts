import Phaser from 'phaser';
import { type Ctx, type Parts, Rig, css, dim, lightImage, line, oval, rrect, shape } from './paint';

const TOP = -76;
/** 青銅の鐘。原点はつり下げる所 */
export function bellArt(c: Ctx, col: number, lit: boolean) {
  line(c, 'M-4,1 C-4,-6 4,-6 4,1', dim(col, 0.35), 2.8);
  shape(c, 'M-6,1 C-3,-1.4 3,-1.4 6,1 C10,6 9.4,16 11.4,24 C12.6,29 15.4,32 18,36.4 C12,39.6 -12,39.6 -18,36.4 C-15.4,32 -12.6,29 -11.4,24 C-9.4,16 -10,6 -6,1Z', col, { rim: 2.3, ink: 1.1, grad: [-4, 40], light: 0.7 });
  // 帯の彫りと、響きの紋
  for (const [y, w] of [[8.6, 9], [25, 11.4], [28, 12.4]]) line(c, `M${-w},${y} q${w},2.6 ${w * 2},0`, dim(col, 0.5), 1, 0.85);
  line(c, 'M-16.4,34.4 q16.4,4.6 32.8,0', dim(col, 0.45), 1.5, 0.8);
  line(c, 'M-3,17 a3.4,3.4 0 1 1 6,0 M-6,18.6 a6.8,6.8 0 0 1 0,-4 M6,18.6 a6.8,6.8 0 0 0 0,-4', dim(col, 0.5), 0.9, 0.9);
  c.fillStyle = css(0xfffbe6, lit ? 0.75 : 0.45);
  c.fill(new Path2D('M-6.4,4 C-7.6,10 -7.4,17 -9.4,24 L-6.6,24.6 C-5,17 -5,10 -3.8,3.6Z'));
  c.fillStyle = css(0xfffbe6, lit ? 0.3 : 0.16);
  c.fill(new Path2D('M6.4,6 C7,12 7,18 8.4,24 L7.2,24.4 C5.6,18 5.6,12 5,6Z'));
}
const PARTS: Parts = {
  frame: { box: [-44, -98, 44, 6], draw: (c) => {
    const wood = 0x855c3a;
    shape(c, rrect(-36, -5, 72, 7, 2), 0x868279, { rim: 1.4 });
    for (const x of [-27, 21]) {
      shape(c, rrect(x, -82, 7, 80, 1.4), wood, { rim: 1.6 });
      line(c, `M${x + 2.4},-76 v68 M${x + 4.8},-60 v48`, dim(wood, 0.45), 0.6, 0.6);
      shape(c, rrect(x - 2, -9, 11, 8, 2), 0x9a958a, { rim: 1.2 });
      line(c, `M${x},-66 h7 M${x},-63.6 h7`, 0xd8b47a, 1, 0.9);
    }
    line(c, 'M-20,-60 Q-19,-74 -10,-77 M21,-60 Q20,-74 11,-77', dim(wood, 0.15), 3);
    shape(c, rrect(-38, -86, 76, 7, 1.6), wood, { rim: 1.5 });
    // 小さな屋根
    shape(c, 'M-43,-86 C-30,-88 -10,-92 0,-97 C10,-92 30,-88 43,-86 L40,-83.4 L-40,-83.4Z', 0x4f6a7c, { rim: 1.4, ink: 1 });
    line(c, 'M-28,-88 l-3,4 M-14,-91 l-2,7 M0,-95 v11 M14,-91 l2,7 M28,-88 l3,4', dim(0x4f6a7c, 0.5), 0.8, 0.8);
  } },
  bell: { box: [-22, -9, 22, 42], draw: (c) => bellArt(c, 0xb98a44, false) },
  lit: { box: [-22, -9, 22, 42], draw: (c) => bellArt(c, 0xf0b545, true) },
  tongue: { box: [-6, -4, 6, 46], draw: (c) => { line(c, 'M0,20 V38', 0x5a4020, 1.6); shape(c, oval(0, 40, 4.2), 0xb9812f, { rim: 1 }); } },
};

/** 剣で鳴らす鐘。回復・記録・移動の拠点になる。goal は大きな飾り用 */
export class Bell {
  readonly area: Phaser.Geom.Rectangle;
  rung = false;
  private rig: Rig;
  private light: Phaser.GameObjects.Image;
  private swing = 0;
  private clock = 0;
  private size: number;

  constructor(scene: Phaser.Scene, readonly x: number, readonly y: number, readonly goal: boolean, readonly id = '') {
    this.size = goal ? 1.9 : 1;
    const s = this.size;
    this.area = new Phaser.Geom.Rectangle(x - 24 * s, y - 82 * s, 48 * s, 82 * s);
    this.light = lightImage(scene, x, y - 54 * s, 92 * s, 0xffc458, 0, 14);
    this.rig = new Rig(scene, `bell${goal ? 'L' : ''}`, PARTS, ['frame', 'tongue', 'bell'], goal ? 4 : 3);
    this.rig.root.setPosition(x, y).setScale(s).setDepth(15);
  }

  ring() {
    this.rung = true;
    this.swing = 1;
  }

  /** ひびの入った鐘が、鳴らずに揺れる */
  nudge() { this.swing = 0.4; }

  draw(dt: number) {
    this.clock += dt;
    this.swing *= Math.exp(-dt / 900);
    const a = Math.sin(this.clock / 95) * this.swing * 32 + Math.sin(this.clock / 1300) * 0.8;
    const b = Math.sin(this.clock / 95 - 0.9) * this.swing * 46;
    this.rig.frame('bell', this.rung ? 'lit' : 'bell').put('bell', 0, TOP, a).put('tongue', 0, TOP, b);
    this.light.setAlpha((this.rung ? 0.42 + Math.sin(this.clock / 500) * 0.08 : 0) + this.swing * 0.4);
  }
}
