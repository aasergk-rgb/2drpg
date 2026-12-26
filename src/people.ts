import type Phaser from 'phaser';
import { type Ctx, type Parts, Rig, css, dim, line, lit, oval, rrect, shape } from './paint';
import type { Look } from './story';

export const SKIN = 0xf2c49c;

type Hair = 'hero' | 'long' | 'bun' | 'old' | 'hood' | 'child' | 'short';
export interface Face { hair: number; style: Hair; eye: number; brow?: number; beard?: boolean; calm?: boolean; old?: boolean; cloth?: number }

/** 後ろ髪。顔より奥に置く。原点は頭の中心、右向き */
export function hairBack(c: Ctx, f: Face) {
  const d = dim(f.hair, 0.22);
  if (f.style === 'long') shape(c, 'M4,-10 C-8,-14 -15,-6 -13,4 C-12,12 -15,18 -13,25 C-8,22 -5,23 -2,18 C1,12 0,4 4,0Z', d, { grad: [-12, 24] });
  else if (f.style === 'bun') {
    shape(c, oval(-11, -7, 5.4, 5), f.hair);
    shape(c, 'M3,-10 C-9,-13 -14,-4 -11,4 C-10,9 -6,10 -3,9 L2,0Z', d);
  } else if (f.style === 'hero') shape(c, 'M4,-10 C-6,-15 -14,-9 -13,-1 L-17,1 L-12.5,4 L-15,9 L-9.5,7.5 L-8,12 L-3,7 L3,0Z', d, { grad: [-13, 11] });
  else if (f.style === 'child') shape(c, 'M4,-10 C-7,-14 -13,-7 -11.5,0 L-14,4 L-9.5,5 L-8,9 L-2,6Z', d);
  else if (f.style !== 'hood') shape(c, 'M3,-10 C-8,-12 -12.5,-5 -11,3 L-8,8 L-2,6Z', d);
}

/** 顔と前髪。目は開いた絵と閉じた絵を別に作る */
export function head(c: Ctx, f: Face, shut = false, hurt = false) {
  // 首の影と耳
  shape(c, 'M-7.6,-4 C-8.6,3 -5.4,8.4 0.4,9.6 C5.6,9.4 9.2,5.4 9.3,0.4 C9.4,-6 6,-9.4 0,-9.4 C-4.6,-9.4 -7.4,-8 -7.6,-4Z', SKIN, { rim: 1.7, dark: 0.32 });
  shape(c, 'M-4.6,-0.6 C-7.4,-2.4 -8.4,1.4 -6.4,3.2 C-5.2,4.2 -4,3.4 -3.8,2Z', SKIN, { rim: 0.7, dark: 0.3 });
  c.fillStyle = css(0xe8785e, 0.3);
  c.fill(oval(1.6, 4.4, 2.3, 1.4));
  c.fill(oval(8, 4.2, 1.3, 1.2));
  if (f.old) { line(c, 'M1.4,4.4 Q0.4,5.6 0.8,7', dim(SKIN, 0.4), 0.45, 0.7); line(c, 'M0.2,3.4 Q2,4.3 4,3.7', dim(SKIN, 0.4), 0.4, 0.6); }
  // 目
  const lash = dim(f.hair, 0.72);
  if (hurt) { line(c, 'M1.2,-0.8 L4,0.9 L1.2,2.6', lash, 1); line(c, 'M9,-0.8 L6.8,0.9 L9,2.6', lash, 1); }
  else if (shut) { line(c, 'M0.9,1.4 Q2.6,2.8 4.4,1.3', lash, 0.95); line(c, 'M6.6,1.3 Q7.8,2.6 8.9,1.2', lash, 0.95); }
  else {
    for (const [x, rx, k] of [[2.7, 1.95, 1], [7.5, 1.35, 0.72]] as const) {
      const h = f.calm ? 2.1 : 2.7;
      c.fillStyle = css(0xfffaf0);
      c.fill(oval(x, 1.1, rx, h));
      c.fillStyle = css(dim(f.eye, 0.35));
      c.fill(oval(x + 0.35, 1.3, rx * 0.82, h * 0.9));
      c.fillStyle = css(lit(f.eye, 0.25));
      c.fill(oval(x + 0.4, 2.3, rx * 0.55, h * 0.42));
      c.fillStyle = css(0x10131c);
      c.fill(oval(x + 0.4, 1, rx * 0.42, h * 0.5));
      c.fillStyle = '#fff';
      c.fill(oval(x - 0.35 * k, 0, 0.72 * k, 0.85));
      line(c, `M${x - rx - 0.2},${1 - h * 0.62} Q${x},${0.4 - h * 1.05} ${x + rx + 0.1},${1 - h * 0.5}`, lash, 0.9);
    }
  }
  const brow = f.brow ?? dim(f.hair, 0.35);
  line(c, f.calm ? 'M0.6,-3.6 Q2.6,-4.5 4.6,-3.7' : 'M0.5,-4 Q2.4,-5 4.6,-3.6', brow, f.old ? 1.5 : 0.95);
  line(c, 'M6.6,-3.6 Q7.8,-4.4 9,-3.9', brow, f.old ? 1.3 : 0.85);
  line(c, 'M6,3.6 L6.5,4.1', dim(SKIN, 0.42), 0.55, 0.8);
  if (!f.beard) line(c, hurt ? 'M3.6,6.8 Q5,5.6 6.4,6.8' : 'M3.7,6.2 Q5.2,7.2 6.6,6', 0x9a4a40, 0.7);
  else {
    shape(c, 'M-6,1 C-5,4 -2,4.6 1,4.8 C3,3.8 6,3.8 8.6,4.6 C9.6,9 7,14 5.4,19 C2,17.6 -5,14 -6.6,6Z', f.hair, { grad: [2, 19] });
    line(c, 'M0,7 Q2,11 2.6,15 M5.6,7 Q5.6,11 5,15', dim(f.hair, 0.3), 0.6, 0.7);
    shape(c, 'M0.6,5.4 C2.6,3.6 4.6,4 5,5 C5.8,3.9 7.6,3.8 9,5.2 C7.4,6.6 5.8,6.4 5,6 C4,6.6 2,6.8 0.6,5.4Z', lit(f.hair, 0.2), { rim: 0.6, ink: 0.4 });
  }
  // 前髪
  const h = f.hair, o = { grad: [-15, 5] as [number, number], rim: 1.5 };
  if (f.style === 'hero') {
    shape(c, 'M10.4,-3.6 C8.6,-5.4 7.6,-5.8 6.2,-6 L6.8,-1.6 C5,-3 3.6,-4.4 2.8,-5.8 L1.8,-0.6 C0.2,-2.2 -0.6,-3.6 -1.2,-5 C-2.2,-2 -3.4,0.2 -5.4,1.6 L-6.8,6.2 C-9,4 -10.6,1 -10.2,-3 L-13.6,-4.4 L-10.2,-6.8 L-12.4,-11 L-7.4,-10.2 L-7,-15 L-2,-12 L1.6,-16 L3.6,-12.2 L8.4,-13 L7.8,-9.8 C9.8,-8.4 10.6,-6 10.4,-3.6Z', h, o);
    line(c, 'M-8.4,-6 Q-5,-10.4 -0.4,-10.6 M1.6,-10.4 Q4.6,-9.8 6.4,-7.6', lit(h, 0.5), 1, 0.6);
    line(c, 'M-4.6,-8 Q-6.4,-5 -6.6,-1.4 M0,-9 Q-1,-7.4 -1.2,-5', dim(h, 0.45), 0.7, 0.6);
  } else if (f.style === 'hood') {
    const k = f.cloth ?? h;
    shape(c, 'M9.6,-3 C7,-6 3,-7 0,-5 C-3,-3 -4.6,1 -4.6,8 L-9,12 C-14,6 -14.6,-4 -10,-10 C-6,-15.4 4,-15.4 8.6,-10 C10.6,-7.6 10.6,-5 9.6,-3Z', k, { grad: [-15, 12] });
    shape(c, 'M8.4,-3.4 C6,-5.6 3,-6 0.8,-4.4 C-1.6,-2.6 -3,0.6 -3,4.6 C-5,1 -4.4,-4 -1.4,-6.4 C2,-8.6 7,-7 8.4,-3.4Z', h, { rim: 0.8, ink: 0.5 });
    line(c, 'M-10,-2 Q-9.6,-8 -4,-11.4', lit(k, 0.5), 0.9, 0.55);
  } else {
    const fringe = f.style === 'long' ? 'M9.8,-2.6 C8.4,-6 6,-7 4,-7.2 C3,-4.4 0,-2 -3,-0.8 C-4.6,2 -4.4,6 -6,10 C-10,8 -12.6,2 -11.6,-3.4 C-10.6,-10 -5,-13.4 0.6,-13 C7,-12.6 11,-8 9.8,-2.6Z'
      : f.style === 'child' ? 'M10,-3 L6.8,-5 L6.4,-1.8 L3.2,-5 L1.6,-1.6 L-1.2,-4.2 C-2.6,-1 -4,1 -6,1.8 C-10,2 -12,-3 -10.6,-7 L-13,-9.6 L-8.4,-10.4 L-7,-14 L-2.4,-12 L1.6,-15 L4,-11.6 C8.6,-11.4 10.8,-7 10,-3Z'
        : f.style === 'old' ? 'M9.2,-4.6 C6,-7.4 2,-7.6 -1,-6 C-3,-4 -4.4,-1 -5.6,1.6 C-9,1.6 -11.4,-2 -10.6,-6 C-9.4,-11.4 -4,-13 0.6,-12.6 C6,-12 9.4,-8.6 9.2,-4.6Z'
          : 'M9.8,-2.8 C8,-5 6.6,-5.8 5,-6 C3,-3.4 0.6,-2 -2.4,-1.4 C-3.6,0.8 -4.6,2.4 -6.4,3.4 C-10,2 -11.8,-3 -10.6,-7.4 C-9,-12.6 -3.6,-13.8 1,-13.2 C7,-12.4 10.8,-7.6 9.8,-2.8Z';
    shape(c, fringe, h, o);
    line(c, 'M-8.6,-5 Q-5.6,-10 0.4,-10.4 M2.4,-10.2 Q5.6,-9.4 7.4,-6.8', lit(h, 0.5), 1, 0.55);
    line(c, 'M3,-10 Q1,-6 -2.6,-3.6 M-1.6,-10.4 Q-5.6,-7 -7,-1', dim(h, 0.4), 0.6, 0.5);
  }
}

const faceOf = (l: Look): Face => ({
  hair: l.hair, cloth: l.cloth, beard: l.beard, old: l.beard || l.keeper, calm: l.robe || l.beard,
  eye: l.keeper ? 0x5f86b8 : l.hood ? 0x4f9a68 : l.small ? 0x4c86b4 : 0x8a5a34,
  style: l.hood ? 'hood' : l.keeper ? 'long' : l.small ? 'child' : l.beard ? 'old' : l.robe ? 'bun' : 'short',
});

/** 腰から下と胴。原点は足もと */
function bodyArt(c: Ctx, l: Look) {
  const k = l.cloth, a = l.accent;
  if (l.robe || l.hood) {
    if (l.hood) {
      // 大きな荷と、丸めた毛布
      shape(c, rrect(-28, -43, 21, 33, 8), 0xa8794a, { grad: [-43, -10], rim: 2 });
      shape(c, rrect(-29, -50, 23, 10, 5), 0x7f8f6a, { rim: 1.6 });
      line(c, 'M-24,-49.5 L-24,-41 M-12,-49.5 L-12,-41', 0x5a3c28, 1.4);
      shape(c, rrect(-25, -28, 13, 13, 3), 0x8c5f3a);
      line(c, 'M-28,-34 L-8,-34', 0x5a3c28, 1.4);
      shape(c, 'M-26,-10 C-28,-6 -24,-3 -21,-4 C-18,-5 -19,-10 -21,-11Z', 0xd8a64a, { rim: 0.8 });
    }
    c.fillStyle = css(0x3a2a2a);
    c.fill(rrect(-6, -4, 7, 4, 2)); c.fill(rrect(3, -4, 8, 4, 2));
    shape(c, 'M-6,-34 C-9,-24 -12,-10 -13.6,-1.6 C-8,0.6 -3,-0.8 1,0 C6,0.8 10,-0.6 13,-2 C11.4,-12 9.6,-24 7,-34Z', k, { grad: [-34, 0], rim: 1.9 });
    line(c, 'M-4,-16 Q-6,-8 -7,-2 M2,-17 Q2.4,-8 1.6,-1.4 M6,-17 Q8,-9 8.8,-3', dim(k, 0.45), 0.9, 0.6);
    line(c, 'M-12.6,-4.4 C-7,-2 -3,-3.6 1,-2.8 C6,-2 10,-3.4 12.4,-4.8', a, l.keeper ? 1.9 : 1.2, 0.95);
    if (l.keeper) {
      // 鐘守の長。金の縁の帯と、胸の小さな鐘
      shape(c, 'M-1.6,-34 L6,-34 L7.4,-3.6 L1.4,-2.8Z', lit(k, 0.14), { rim: 0.7, ink: 0.4 });
      line(c, 'M-1.6,-33 L1.4,-3 M6,-33 L7.4,-4', a, 1.2);
      shape(c, 'M-9,-35 C-4,-39 6,-39 9,-34 C10,-30 8,-27 6,-26 C0,-28.6 -6,-28 -10,-25 C-11,-29 -11,-32 -9,-35Z', lit(k, 0.08), { rim: 1.3 });
      line(c, 'M-9.6,-26 C-6,-28.6 0,-29 6,-26.6', a, 1.1);
      shape(c, 'M2.2,-28 L4.4,-28 C5,-26 5.2,-25 6.4,-23.4 L0.6,-23.4 C1.8,-25 1.8,-26 2.2,-28Z', 0xf0bd52, { rim: 0.6, ink: 0.4 });
    } else if (l.hood) {
      shape(c, rrect(-8, -20, 17, 4, 2), 0x6b4630, { rim: 0.6 });
      shape(c, rrect(3, -19, 7, 8, 2), 0x9a6a40, { rim: 0.9 });
      shape(c, 'M-9,-35 C-3,-37 5,-37 8.6,-34 C9.6,-31 8,-28 5,-27 C0,-26 -6,-27 -9,-29Z', a, { rim: 1.1 });
    } else {
      // 前掛けと肩掛け
      shape(c, 'M-1,-21 L7.4,-21 C8.6,-14 9,-10 9.4,-6 C6,-4.4 2,-4.6 -1.4,-5.6Z', a, { rim: 1, ink: 0.5 });
      line(c, 'M-8,-21.4 L8,-21.4', dim(a, 0.3), 1.6);
      shape(c, 'M-8,-35 C-3,-37.4 5,-37.4 8,-34 C9.6,-30 8.4,-26 5,-22.6 C1,-25 -4,-26 -9.6,-24 C-10.6,-28 -10,-32 -8,-35Z', 0xd9b98a, { rim: 1.3 });
      line(c, 'M-9,-25.4 C-4,-27 1,-26 4.8,-24', 0xb5614c, 0.9, 0.8);
    }
    return;
  }
  // ズボンと靴
  for (const x of [-7, 1]) {
    shape(c, `M${x},-16 L${x + 6.6},-16 L${x + 6},-3 L${x + 0.6},-3Z`, x < 0 ? 0x43362f : 0x56453a, { rim: 1 });
    shape(c, `M${x},-6 L${x + 6},-6 C${x + 9.6},-3.4 ${x + 9.6},-1.6 ${x + 9.4},0 L${x},0Z`, 0x74492f, { rim: 1 });
  }
  const w = l.beard ? 11 : 8;
  shape(c, `M${-w},-33 C${-w - 2},-26 ${-w},-18 ${-w + 1},-12 C-3,-10.6 4,-10.6 ${w - 0.4},-12 C${w + 1},-20 ${w + 1},-28 ${w - 1},-33 C3,-36 -4,-36 ${-w},-33Z`, l.beard ? 0xb9a78e : k, { grad: [-35, -10], rim: 1.9 });
  if (l.beard) {
    // 鋳物師の革の前掛け。金槌を差している
    shape(c, 'M-4,-31 L7.4,-31 L10,-20 C10.4,-14 10,-10 9,-7 C4,-5 -2,-5.4 -6,-7 C-7,-14 -6.4,-20 -6,-22Z', k, { grad: [-31, -5], rim: 1.5 });
    line(c, 'M-6.4,-18.6 L10,-18.6', dim(k, 0.45), 2.2);
    shape(c, rrect(3.4, -20.6, 4, 4, 1), a, { rim: 0.6 });
    line(c, 'M-7.6,-24 L-9.6,-10', 0x8a5f3c, 1.8);
    shape(c, rrect(-11.4, -27, 8, 5, 1.4), 0x9aa2a8, { rim: 0.9 });
  } else {
    line(c, 'M-7.4,-17 L7.6,-17', 0x5a3b28, 2.4);
    shape(c, rrect(1.6, -18.8, 3.8, 3.6, 1), 0xd8a64a, { rim: 0.5 });
    shape(c, 'M-7,-34.6 C-2,-37 4,-37 7.4,-34 C7.6,-31 5.6,-29.4 2.6,-28.8 C-2,-28.4 -6,-29.6 -7,-34.6Z', a, { rim: 1 });
    shape(c, 'M3,-30 L6.4,-30.4 L5.6,-23 L2.8,-23.6Z', a, { rim: 0.7 });
  }
}

const partsOf = (l: Look): Parts => {
  const f = faceOf(l), sleeve = l.beard ? 0xb9a78e : l.keeper ? lit(l.cloth, 0.08) : l.robe ? 0xd9b98a : l.cloth;
  return {
    body: { box: [-32, -54, 17, 3], draw: (c) => bodyArt(c, l) },
    back: { box: [-20, -18, 12, 30], draw: (c) => hairBack(c, f) },
    head: { box: [-18, -20, 14, 24], draw: (c) => head(c, f) },
    shut: { box: [-18, -20, 14, 24], draw: (c) => head(c, f, true) },
    arm: { box: [-6, -5, 9, 21], draw: (c) => {
      shape(c, 'M1,12.6 C3.6,12 6,13.6 5.6,16 C5,18.4 1.6,18.4 0.6,16.4Z', SKIN, { rim: 0.8 });
      shape(c, l.robe ? 'M-3.4,-2 C-4.4,4 -4.4,9 -4,14.6 C-1,16 4,15.4 6.4,13.6 C5.6,8 4.4,2 3.4,-2 C1.4,-4 -1.6,-4 -3.4,-2Z' : 'M-3.2,-2 C-4,4 -2.6,9 -1.4,14 C1,15 3.6,14.4 5,13.4 C4.8,8 4.4,2 3.2,-2 C1.4,-4 -1.4,-4 -3.2,-2Z', sleeve, { rim: 1.2 });
      if (l.keeper) line(c, 'M-3.8,13 C-1,14.2 3.6,13.8 5.8,12.2', l.accent, 1.1);
    } },
    staff: { box: [-12, -46, 12, 26], draw: (c) => {
      // 鐘のついた長い杖
      shape(c, rrect(-1.3, -34, 2.6, 58, 1.2), 0x7a5638, { rim: 0.7 });
      line(c, 'M0,-34 C-1,-42 8,-44 8,-37', 0x7a5638, 2.4);
      shape(c, 'M6.6,-37 L9.4,-37 C10,-33 10.4,-31.6 12,-29.6 L4,-29.6 C5.6,-31.6 6,-33 6.6,-37Z', 0xf0bd52, { rim: 0.8, ink: 0.5 });
      shape(c, oval(8, -28.8, 1.2), 0xb98432, { rim: 0, ink: 0.4 });
    } },
  };
};

/** 村や旅先で出会う人。息づかい・まばたき・髪の揺れをつける */
export class Figure {
  readonly rig: Rig;
  constructor(scene: Phaser.Scene, private look: Look, readonly x: number, readonly y: number, depth: number) {
    const key = 'person' + Object.values(look).join('-');
    this.rig = new Rig(scene, key, partsOf(look), ['back', 'body', 'staff', 'arm', 'head'], 3.2);
    this.rig.show('staff', !!look.keeper).root.setPosition(x, y).setDepth(depth);
  }
  draw(x: number, clock: number, facing: number) {
    const { look: l, rig } = this, s = l.small ? 0.76 : l.beard ? 1.12 : 1.05;
    const b = Math.sin(clock / 620), sway = Math.sin(clock / 900);
    rig.root.setPosition(x, this.y).setScale(s * facing, s);
    rig.put('body', 0, 0, 0, 1 - b * 0.006, 1 + b * 0.012);
    rig.put('arm', l.beard ? 3 : 2, -30.6 - b * 0.4, l.keeper ? -38 + b : -8 + b * 3);
    rig.put('staff', 13, -22 - b * 0.4);
    const hy = -43.4 - b * 0.7, tilt = sway * 1.6;
    rig.put('back', 0.6, hy, tilt + sway * 1.4).put('head', 0.6, hy, tilt);
    rig.frame('head', clock % 3700 < 120 ? 'shut' : 'head');
  }
  destroy() { this.rig.destroy(); }
}

/** 会話の窓に出す顔。中心が頭、およそ 1 = 頭の画素 */
export function portrait(c: Ctx, l: Look) {
  c.save();
  c.translate(0, 43.4);
  bodyArt(c, l);
  c.restore();
  const f = faceOf(l);
  hairBack(c, f);
  if (l.keeper || l.robe) { c.save(); c.translate(0, 43.4); c.beginPath(); c.rect(-30, -38, 60, 40); c.clip(); bodyArt(c, l); c.restore(); }
  head(c, f);
}
