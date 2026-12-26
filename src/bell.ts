import Phaser from 'phaser';

const INK = 0x16242c;

/** 剣で鳴らす鐘。回復・記録・移動の拠点になる。goal は大きな飾り用 */
export class Bell {
  readonly area: Phaser.Geom.Rectangle;
  rung = false;
  private g: Phaser.GameObjects.Graphics;
  private swing = 0;
  private clock = 0;
  private size: number;

  constructor(scene: Phaser.Scene, readonly x: number, readonly y: number, readonly goal: boolean, readonly id = '') {
    this.size = goal ? 1.9 : 1;
    const s = this.size;
    this.area = new Phaser.Geom.Rectangle(x - 24 * s, y - 82 * s, 48 * s, 82 * s);
    this.g = scene.add.graphics({ x, y }).setDepth(15);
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
    const s = this.size;
    const g = this.g.clear();
    const post = (x: number, y: number, w: number, h: number) => {
      g.fillStyle(INK).fillRect((x - 2) * s, (y - 2) * s, (w + 4) * s, (h + 2) * s);
      g.fillStyle(0x7d5b41).fillRect(x * s, y * s, w * s, h * s);
    };
    post(-27, -80, 6, 80);
    post(21, -80, 6, 80);
    post(-34, -86, 68, 8);

    if (this.rung) g.fillStyle(0xffd872, 0.16 + Math.sin(this.clock / 500) * 0.05).fillCircle(0, -52 * s, 44 * s);
    const a = Math.sin(this.clock / 95) * this.swing * 0.55;
    const c = Math.cos(a), n = Math.sin(a);
    const p = (x: number, y: number) => ({ x: (x * c - y * n) * s, y: (x * n + y * c - 78) * s });
    const outline = (k: number) => [
      p(-5 - k, 2 - k), p(5 + k, 2 - k), p(10 + k, 9), p(11 + k, 26), p(17 + k, 36), p(17 + k, 39 + k),
      p(-17 - k, 39 + k), p(-17 - k, 36), p(-11 - k, 26), p(-10 - k, 9),
    ];
    const tongue = p(-Math.sin(a) * 8, 42);
    g.fillStyle(INK).fillCircle(tongue.x, tongue.y, 6 * s);
    g.fillStyle(0xb98432).fillCircle(tongue.x, tongue.y, 4 * s);
    g.fillStyle(INK).fillPoints(outline(2), true);
    g.fillStyle(this.rung ? 0xf3bd4c : 0xc99746).fillPoints(outline(0), true);
    g.fillStyle(0xfff0c0, this.rung ? 0.75 : 0.4).fillPoints([p(-6, 6), p(-2, 6), p(-3, 30), p(-9, 30)], true);
    g.fillStyle(0x8f6324, 0.7).fillPoints([p(-12.5, 29), p(12.5, 29), p(13.5, 31.5), p(-13.5, 31.5)], true);
  }
}
