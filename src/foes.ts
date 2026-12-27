import { type Ctx, type Parts, css, dim, glow, line, lit, mix, oval, poly, rand, rrect, shape, vertical } from './paint';
import { melt } from './beasts';
import { PALE, gemEye } from './chibi';

type Draw = (c: Ctx) => void;
/** 頭だけを大きく描いて、体つきを主人公にそろえる */
const big = (k: number, d: Draw): Draw => (c) => { c.scale(k, k); d(c); };
const wide = (k: number, b: [number, number, number, number]) => b.map((v) => v * k) as [number, number, number, number];
const GOLD = 0xe9b850;

/** 光る目 */
export function ember(c: Ctx, x: number, y: number, r: number, col: number) {
  glow(c, x, y, r * 4, col, 0.85);
  c.fillStyle = css(lit(col, 0.5)); c.fill(oval(x, y, r));
  c.fillStyle = '#fffdf0'; c.fill(oval(x - r * 0.2, y - r * 0.2, r * 0.45));
}
/** 重なった羽根。付け根が原点で、右へ広がる。a0 の羽根がいちばん長い */
export function feathers(c: Ctx, col: number, L: number, n: number, a0: number, a1: number, w: number, tip = dim(col, 0.45)) {
  for (let i = n - 1; i >= 0; i--) {
    const t = i / (n - 1), len = L * (0.62 - t * 0.3), k = mix(col, dim(col, 0.4), t * 0.5);
    c.save();
    c.translate((1 - t) * L * 0.42, -Math.sin((1 - t) * 1.5) * L * 0.14);
    c.rotate(((a0 + (a1 - a0) * t) * Math.PI) / 180);
    shape(c, `M0,${-w} C${len * 0.5},${-w * 1.3} ${len * 0.94},${-w * 0.8} ${len},${w * 0.2} C${len * 0.8},${w * 1.1} ${len * 0.3},${w * 1.1} 0,${w}Z`, k, { rim: w * 0.32, ink: 0.8 });
    c.save();
    c.clip(new Path2D(`M0,${-w} C${len * 0.5},${-w * 1.3} ${len * 0.94},${-w * 0.8} ${len},${w * 0.2} C${len * 0.8},${w * 1.1} ${len * 0.3},${w * 1.1} 0,${w}Z`));
    glow(c, len, 0, len * 0.42, tip, 0.95, w * 2.4);
    c.restore();
    line(c, `M2,0 L${len * 0.9},${w * 0.08}`, lit(k, 0.5), 0.7, 0.7);
    c.restore();
  }
}

// --- 骸の鉱夫 ---
const BONE = 0xf6ecd2, RUST = 0xb86a40;
const bone = (L: number, w: number, col = BONE): Draw => (c) => shape(c,
  `M${-w},-0.8 C${-w * 1.5},-3.6 -0.4,-3.6 0,-1.8 C0.4,-3.6 ${w * 1.5},-3.6 ${w},-0.8 L${w * 0.55},1.6 L${w * 0.55},${L - 1.8} C${w * 1.7},${L - 1.2} ${w * 1.4},${L + 2.6} 0,${L + 1} C${-w * 1.4},${L + 2.6} ${-w * 1.7},${L - 1.2} ${-w * 0.55},${L - 1.8} L${-w * 0.55},1.6Z`, col, { rim: 0.8, ink: 0.8 });
const skull = (angry: boolean): Draw => (c) => {
  shape(c, 'M-5,2 L8,2 L9,-4 L-4,-5Z', dim(BONE, 0.14), { rim: 1 });
  shape(c, 'M-13,-13 C-14,-25 -6,-29 2,-29 C12,-29 17,-22 16.4,-13 C16,-9 14.4,-8 14,-5 L12,-1.6 L0,-1.6 L-3,-6 C-9,-6 -12.6,-8.6 -13,-13Z', BONE, { rim: 2.4 });
  for (const [x, r] of [[2.6, 4.6], [11.8, 3.6]]) { shape(c, oval(x, -11.4, r, r * 1.2), 0x33222c, { rim: 0, ink: 0.7 }); ember(c, x + 0.4, -11, angry ? 2.2 : 1.7, angry ? 0xff5a2c : 0x58d0f0); }
  if (angry) line(c, 'M-2.6,-18.4 L6,-15.4 M15.8,-17.4 L10,-15', dim(BONE, 0.65), 1.7);
  c.fillStyle = '#33222c'; c.fill(poly([7.4, -7.4], [9.2, -7.4], [8.3, -4.8]));
  line(c, 'M2,-4.2 V-1.8 M5,-4 V-1.6 M8,-4 V-1.6 M11,-4.2 V-1.8', 0x7a5a48, 0.9, 0.85);
  c.fillStyle = 'rgba(240,120,90,.3)'; c.fill(oval(-3.6, -7.4, 2.4, 1.3));
  // へこんだ兜と、消えかけの灯り
  shape(c, 'M-15,-16.6 C-15.6,-29 -7,-36 2,-35.6 C11,-35 17.4,-28 17,-17.4Z', RUST, { rim: 2.6, grad: [-37, -14] });
  shape(c, 'M-18,-17.4 C-8,-20.6 8,-21 21.6,-17.6 C21,-14.6 18,-13.8 15.6,-14.2 C5,-16 -7,-15.8 -15.6,-13.6Z', lit(RUST, 0.16), { rim: 1.3 });
  line(c, 'M-3,-35 C-5,-29 -5,-24 -4,-20 M-11,-26 l4,2 l-1.4,3', dim(RUST, 0.5), 1, 0.8);
  shape(c, rrect(7.6, -29, 9, 8, 2.4), 0xe3b252, { rim: 1.1 }); c.fillStyle = '#fff0b8'; c.fill(oval(14.4, -25, 2.4, 3)); glow(c, 15, -25, 12, 0xffd060, 0.7);
};
const buckler = (col: number, side: boolean): Draw => (c) => {
  if (side) {
    shape(c, 'M-2,-19 C3.6,-13 3.6,13 -2,19 L-4.4,17 C-1.6,9 -1.6,-9 -4.4,-17Z', col, { rim: 1.2 });
    shape(c, oval(2, 0, 2.6, 4), GOLD, { rim: 0.8 });
    return;
  }
  shape(c, oval(0, 0, 9, 19.6), 0x6c5a4e, { rim: 1.4, ink: 1.1 });
  shape(c, oval(0, 0, 7, 17), col, { rim: 1.6, ink: 0.5 });
  line(c, 'M-3,-15 V15 M1.4,-16.6 V16.6 M4.8,-11 V11', dim(col, 0.5), 0.9, 0.8);
  line(c, 'M-6,-8 Q0,-6 6.4,-8.4 M-6,9 Q0,11 6.4,8.6', 0x54484a, 2.2);
  for (const [x, y] of [[-3.6, -7.2], [3.6, -7.2], [-3.6, 9.8], [3.6, 9.6]]) { c.fillStyle = css(0xd8cdb8); c.fill(oval(x, y, 0.8)); }
  shape(c, oval(0, 0.6, 4, 4.8), GOLD, { rim: 1.3 });
};
export const SKELETON_ART: Parts = {
  torso: { box: [-13, -23, 13, 7], draw: (c) => {
    line(c, 'M0,0 C-1.6,-6 -1,-12 0,-19', dim(BONE, 0.2), 3.4); line(c, 'M0,0 C-1.6,-6 -1,-12 0,-19', BONE, 2);
    for (let i = 0; i < 4; i++) { const y = -16 + i * 3.5, w = 7.4 - i * 0.7; line(c, `M${-w},${y + 1} Q0,${y - 2.4} ${w},${y + 1.6}`, dim(BONE, 0.6), 2.9); line(c, `M${-w},${y + 0.8} Q0,${y - 2.6} ${w},${y + 1.4}`, BONE, 1.8); }
    shape(c, 'M-6,-2 C-2,-4 3,-4 6.4,-2 C7,1 3,3 0,2.6 C-3,3 -7,1 -6,-2Z', BONE, { rim: 1 });
    // 破れた作業着
    shape(c, 'M-8,-18 C-10,-10 -9.4,-4 -10.4,4 L-7,1.6 L-5.4,5 L-3,1 C-4,-6 -4,-12 -2.6,-18.6Z', RUST, { rim: 1.4, grad: [-18, 5] });
    shape(c, 'M4,-18.4 L8.4,-17 C9.6,-10 9,-5 9.8,1 L7,-0.6 L5.4,2.6 C5.6,-5 5.4,-12 4,-18.4Z', dim(RUST, 0.12), { rim: 1.1 });
    line(c, 'M-8.6,-3 L9,-3.6', 0x4a3024, 2); shape(c, rrect(1, -5, 3.6, 3.6, 0.8), 0xb9a06a, { rim: 0.6 });
  } },
  skull: { box: [-20, -39, 28, 4], draw: skull(false) }, rage: { box: [-20, -39, 28, 4], draw: skull(true) },
  bone: { box: [-5, -5, 5, 12], draw: bone(8.6, 1.9) }, boneB: { box: [-5, -5, 5, 12], draw: bone(8.6, 1.8, dim(BONE, 0.38)) },
  foot: { box: [-5, -4, 9, 4], draw: (c) => shape(c, 'M-3,-2.6 L1.6,-2.8 C4,-1.8 6.4,-1.4 7,1.4 L-3.4,1.6Z', 0x5e4234, { rim: 0.8 }) },
  // 錆びた採掘の槍
  spear: { box: [-19, -8, 52, 8], draw: (c) => {
    shape(c, rrect(-17, -1.5, 50, 3, 1.4), 0x7a5a40, { rim: 0.7 });
    shape(c, 'M31,-3.4 L36,-5.6 L49,0 L36,5.6 L31,3.4Z', 0xaab2b8, { rim: 1.1, ink: 0.9 }); line(c, 'M33,0 H46', 0x6a7078, 0.8); line(c, 'M36,-4.6 L47,-0.4', 0xffffff, 0.8, 0.8);
    c.fillStyle = css(0x9a4e2c, 0.55); c.fill(oval(37, 3, 3, 1)); shape(c, rrect(27, -2.8, 5, 5.6, 1), 0x8d6a42, { rim: 0.7 });
    shape(c, 'M28,2 C24,6 22,5 19,7.6 C20,4 21,2 23,1.4Z', 0xb5503c, { rim: 0.6, ink: 0.5 });
  } },
  shield: { box: [-11, -22, 11, 22], draw: buckler(0x8b6b48, false) }, side: { box: [-7, -21, 7, 21], draw: buckler(0x8b6b48, true) },
};

// --- 火薬虫 ---
const shellArt = (hot: boolean): Draw => (c) => {
  const col = hot ? 0xffa23c : 0xd8452f, d = 'M-17,2 C-18,-9 -10,-13.6 -1,-13.6 C9,-13.6 16,-8 15.6,2 C12,7 -13,7 -17,2Z';
  if (hot) glow(c, 0, -3, 27, 0xffb03c, 0.9);
  shape(c, d, col, { rim: 2.4, grad: [-15, 8], light: 0.75 });
  c.save(); c.clip(new Path2D(d));
  line(c, 'M1,-15 C-1,-8 -1,0 0,8', dim(col, 0.65), 1.7); line(c, 'M2.4,-14 C0.6,-7 0.6,0 1.6,8', lit(col, 0.4), 0.7, 0.8);
  for (const [x, y, r] of [[-9, -5, 3.6], [8, -6, 3.4], [-6, 3, 2.4], [9, 2.4, 2.2], [-14, 1, 1.8]]) { shape(c, oval(x, y, r, r * 0.86), hot ? 0xfff0b0 : 0x4a2230, { rim: 0.8, ink: 0.4 }); if (!hot) { glow(c, x, y, r, 0xff7a3a, 0.7); } }
  c.restore();
  c.fillStyle = 'rgba(255,255,255,.65)'; c.fill(oval(-7, -10.6, 4.4, 1.5, -0.35));
};
export const BUG_ART: Parts = {
  shell: { box: [-28, -30, 28, 24], draw: shellArt(false) }, hot: { box: [-28, -30, 28, 24], draw: shellArt(true) },
  head: { box: [-8, -13, 14, 8], draw: (c) => {
    line(c, 'M2,-4 C4,-9 8,-10 11,-9', 0x3a2830, 1.3); shape(c, oval(11, -9, 1.5), 0xe0a040, { rim: 0.4, ink: 0.5 });
    shape(c, oval(0, 0, 6.8, 6), 0x5a4048, { rim: 1.5 });
    shape(c, 'M4.6,2 C8,2 9,4 7.4,6 C6.6,5 5,4.6 4,4.4Z', 0xd8c6a0, { rim: 0.5, ink: 0.5 });
    gemEye(c, 2.6, -1.4, 3.6, 0x3a8f5a);
  } },
  leg: { box: [-5, -3, 5, 12], draw: (c) => { line(c, 'M0,0 L2.6,4 L0,9', 0x1f1720, 3); line(c, 'M0,0 L2.6,4 L0,9', 0x6b4a50, 1.5); } },
  fuse: { box: [-10, -13, 4, 3], draw: (c) => { line(c, 'M0,1 C1,-5 -7,-4 -6.4,-10', 0x3a2a24, 3); line(c, 'M0,1 C1,-5 -7,-4 -6.4,-10', 0xcbb48a, 1.6); line(c, 'M-0.6,-1 l1.4,-0.6 M-2.4,-3.4 l0.4,-1.6 M-5.2,-5 l-1.2,-1', 0x7a603c, 0.6); } },
};

// --- 岩の人形 ---
/** 角ばった岩。面ごとに明るさを変える */
export function rock(c: Ctx, x: number, y: number, w: number, h: number, col: number, seed: number, moss = false) {
  const p = [[-0.5, -0.2], [-0.32, -0.5], [0.2, -0.52], [0.48, -0.26], [0.5, 0.24], [0.3, 0.5], [-0.28, 0.5], [-0.5, 0.26]].map(([a, b], i) => [x + a * w * (0.94 + rand(seed + i) * 0.12), y + b * h * (0.94 + rand(seed + i + 9) * 0.12)] as [number, number]);
  const body = poly(...p), m: [number, number] = [x - w * 0.08, y - h * 0.12], m2: [number, number] = [x + w * 0.16, y + h * 0.18];
  shape(c, body, col, { rim: Math.min(w, h) * 0.055, ink: 1.1, grad: [y - h * 0.6, y + h * 0.7] });
  c.save(); c.clip(body);
  c.fillStyle = css(lit(col, 0.4), 0.42); c.fill(poly(p[0], p[1], p[2], m)); c.fillStyle = css(lit(col, 0.2), 0.3); c.fill(poly(p[0], m, m2, p[6], p[7]));
  c.fillStyle = css(dim(col, 0.55), 0.42); c.fill(poly(p[3], p[4], p[5], m2)); c.fillStyle = css(dim(col, 0.4), 0.3); c.fill(poly(p[5], p[6], m2));
  for (let i = 0; i < w * h * 0.012; i++) { c.fillStyle = css(i % 2 ? lit(col, 0.4) : dim(col, 0.5), 0.45); c.fill(oval(x + (rand(seed + i * 3) - 0.5) * w, y + (rand(seed + i * 7) - 0.5) * h, 0.5 + rand(i) * 0.7)); }
  line(c, `M${p[2][0] - w * 0.2},${p[2][1]} l${w * 0.07},${h * 0.16} l${-w * 0.06},${h * 0.1}`, dim(col, 0.65), 0.9, 0.7);
  c.restore();
  if (moss) for (let i = 0; i < 9; i++) { const k = rand(seed + i * 5); c.fillStyle = css(i % 3 ? 0x5d8248 : 0x86ab5a); c.fill(oval(p[1][0] + (p[2][0] - p[1][0]) * (i / 8), p[1][1] + k * 1.6, 2 + k * 2.4, 1.3 + k)); }
}
const STONE = 0x9aa4ba, CLAY = 0xd8834e;
const golemTorso = (bare: boolean): Draw => (c) => {
  const col = bare ? CLAY : STONE;
  rock(c, 0, 0, 50, 42, col, bare ? 4 : 1, !bare);
  // 胸の核と、そこから走る紋
  line(c, 'M5,2 L-6,8 L-9,17 M5,2 L16,8 M5,2 L2,-12 L-7,-17', bare ? 0xffb050 : dim(col, 0.6), bare ? 1.6 : 1.3, 0.9);
  shape(c, oval(5, 2, 9.4), dim(col, 0.45), { rim: 1.4 }); glow(c, 5, 2, 19, 0xff9a34, 0.9);
  c.fillStyle = '#ffc462'; c.fill(oval(5, 2, 5.6)); c.fillStyle = '#fff4d0'; c.fill(oval(4.4, 1.4, 3));
};
const golemHead = (bare: boolean, mood: number): Draw => (c) => {
  const col = bare ? CLAY : STONE;
  rock(c, 0, -9, 30, 22, col, 12, !bare);
  shape(c, 'M-4,-13 L15,-11.6 L14.6,-8 L-4,-9.4Z', dim(col, 0.2), { rim: 0.8 });
  c.fillStyle = '#1d1826'; c.fill(rrect(-1, -9.4, 15, 6, 2));
  if (mood < 2) { ember(c, 3.4, -6.6, 1.9, mood ? 0xff5a2c : 0xffb84a); ember(c, 10.4, -6.6, 1.7, mood ? 0xff5a2c : 0xffb84a); } else line(c, 'M1.4,-8 l3.4,3 m0,-3 l-3.4,3 M8.6,-8 l3.4,3 m0,-3 l-3.4,3', 0xffc05a, 1.2);
  line(c, 'M2,0 l3,-1.4 l3,1.4 l3,-1.4', dim(col, 0.65), 1.2);
};
const G = (d: Draw, b: Parts[string]['box']): Parts[string] => ({ box: b, draw: d });
export const GOLEM_ART: Parts = {
  torso: G(golemTorso(false), [-29, -28, 29, 25]), bare: G(golemTorso(true), [-29, -28, 29, 25]),
  head: G(golemHead(false, 0), [-19, -24, 21, 5]), rage: G(golemHead(false, 1), [-19, -24, 21, 5]), dizzy: G(golemHead(true, 2), [-19, -24, 21, 5]), bareHead: G(golemHead(true, 0), [-19, -24, 21, 5]), bareRage: G(golemHead(true, 1), [-19, -24, 21, 5]),
  arm: G((c) => { rock(c, 0, 0, 14, 17, STONE, 21, true); rock(c, 0.6, 16, 20, 21, STONE, 24); line(c, 'M4,11 V21 M-1,12 V23', dim(STONE, 0.6), 0.9, 0.7); }, [-12, -11, 13, 29]),
  armB: G((c) => { rock(c, 0, 0, 13, 17, dim(STONE, 0.3), 31); rock(c, 0, 16, 18, 20, dim(STONE, 0.3), 34); }, [-12, -11, 13, 29]),
  armC: G((c) => { rock(c, 0, 0, 14, 17, CLAY, 41); rock(c, 0.6, 16, 20, 21, CLAY, 44); line(c, 'M4,11 V21 M-1,12 V23', dim(CLAY, 0.6), 0.9, 0.7); }, [-12, -11, 13, 29]),
  foot: G((c) => rock(c, 0, 0, 20, 18, STONE, 51), [-13, -12, 13, 12]), footB: G((c) => rock(c, 0, 0, 20, 18, dim(STONE, 0.32), 54), [-13, -12, 13, 12]),
  chunk: G((c) => rock(c, 0, 0, 9, 8, STONE, 61), [-7, -6, 7, 6]),
};

// --- 羽の乙女ハーピー ---
const DOWN = 0xf0e6d2;
const harpyWing = (col: number, tip: number): Draw => (c) => {
  feathers(c, col, 48, 8, -4, 82, 4.2, tip);
  feathers(c, lit(col, 0.22), 27, 6, 0, 86, 3.3, col);
  shape(c, 'M-4,2 C2,-5 11,-10 22,-8.6 C24,-7.6 23,-4.6 21,-4 C12,-4 5,0 0,5Z', lit(col, 0.34), { rim: 1.2, ink: 0.7 });
};
const harpyHead = (mood: number): Draw => (c) => {
  // 原点は首。羽の冠をいただく
  for (const [a, l] of [[-2.7, 19], [-2.3, 23], [-1.9, 19]]) { c.save(); c.translate(-3, -19); c.rotate(a); shape(c, `M0,-3 C${l * 0.5},-6 ${l * 0.9},-3.4 ${l},0 C${l * 0.8},3.8 ${l * 0.3},3.4 0,3Z`, 0xf0a04a, { rim: 1.1 }); line(c, `M3,0 H${l - 3}`, 0xb05a2c, 0.7, 0.7); c.restore(); }
  shape(c, 'M2,-24 C-10,-26 -17,-17 -16,-7 C-15,0 -18,4 -21,6 C-15,8 -11,6 -9,3 L-4,6 L2,2Z', dim(0x3a9ab8, 0.3), { rim: 1.4 });
  shape(c, 'M-11,-9 C-11,0 -4,4.4 2,4.4 C9,4.4 13.4,-1 13,-9 C12,-17 7,-20 1,-20 C-6,-20 -11,-15 -11,-9Z', PALE, { rim: 1.4, dark: 0.18 });
  c.fillStyle = 'rgba(250,120,100,.42)'; c.fill(oval(-3.4, -1.6, 2.4, 1.3)); c.fill(oval(11.4, -1.8, 1.6, 1.2));
  if (mood === 2) line(c, 'M-2.4,-8.4 l4.4,3.8 m0,-3.8 l-4.4,3.8 M7.6,-8.4 l4,3.8 m0,-3.8 l-4,3.8', 0x3a1e1c, 1.1);
  else { const col = mood ? 0xf0702c : 0x2a9a8c, brow = mood ? 0xff8a3c : 0; gemEye(c, 0, -6.4, 3.5, col, { side: -1, brow }); gemEye(c, 9.6, -6.4, 3.1, col, { brow }); }
  if (mood === 1) shape(c, 'M3.4,-0.4 L8,-0.4 Q7.6,2.6 5.6,2.6 Q3.8,2.6 3.4,-0.4Z', 0x8a2f34, { rim: 0, ink: 0.4 }); else line(c, mood ? 'M4,1.4 q1,-1 2,0 q1,1 2,0' : 'M4,0.2 Q5.8,2 7.6,0.2', 0x8a4436, 0.8);
  shape(c, 'M14,-9 C12.6,-12 11,-13.4 9.4,-14 L9.6,-10.4 C7.6,-11.6 6.4,-13 5.6,-14.6 C4,-11.6 0,-10 -4,-9.6 C-6,-7.6 -7,-4 -8,2 C-12,0 -14.4,-6 -13.6,-13 C-12.4,-20 -6,-24.6 1.6,-24.4 C10,-24 15,-17 14,-9Z', 0x3a9ab8, { rim: 1.6, grad: [-26, 3] });
  line(c, 'M-9.6,-13 C-7,-18 -3,-20.4 2,-20.6 M5,-20.2 Q9,-18.6 10.8,-15', lit(0x3a9ab8, 0.65), 1.5, 0.7); line(c, 'M3,-24 C2,-19 -2,-14 -7,-11 M4,-24 Q5,-18 9,-14', dim(0x3a9ab8, 0.5), 0.7, 0.6);
};
export const HARPY_ART: Parts = {
  body: G((c) => {
    c.save(); c.translate(-4, 8); c.rotate(1.75); feathers(c, 0x5f97a4, 24, 4, -26, 26, 2.6); c.restore();
    const d = 'M-6,-11 C-11,-4 -11,6 -6,11 C-2,14 4,13 7,9 C11,3 10,-6 6,-11 C2,-14 -3,-14 -6,-11Z';
    shape(c, d, DOWN, { rim: 1.9 });
    c.save(); c.clip(new Path2D(d)); for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) line(c, `M${-12 + i * 4.4 + (r % 2) * 2.2},${-7 + r * 4.4} q2.2,3 4.4,0`, 0xb59a78, 0.7, 0.75); c.restore();
    shape(c, 'M-7,-12 C-2,-9.6 3,-9.6 7,-12 C8,-9 6,-6 0,-5.4 C-6,-6 -9,-9 -7,-12Z', 0xd98a4e, { rim: 0.9 }); shape(c, oval(1, -7.4, 2), 0x67d3c4, { rim: 0.6, ink: 0.6 });
  }, [-14, -17, 14, 34]),
  head: G(harpyHead(0), [-26, -46, 18, 9]), rage: G(harpyHead(1), [-26, -46, 18, 9]), dizzy: G(harpyHead(2), [-26, -46, 18, 9]),
  wing: G(harpyWing(0x4fb0cc, 0x2a5a94), [-7, -20, 53, 36]), wingRage: G(harpyWing(0xf07a50, 0xa8303c), [-7, -20, 53, 36]),
  leg: G((c) => { line(c, 'M0,0 L0.4,6.4', 0x5a3818, 3.2); line(c, 'M0,0 L0.4,6.4', 0xe0a040, 2); line(c, 'M0.4,6 L-3,10 M0.4,6 L1.4,10.6 M0.4,6 L5,9', 0x5a3818, 2.6); line(c, 'M0.4,6 L-3,10 M0.4,6 L1.4,10.6 M0.4,6 L5,9', 0xe0a040, 1.4); }, [-6, -3, 8, 13]),
};

// --- 風の精 ---
const WIND = 0x7fe0d0;
const puffArt = (mood: 'calm' | 'in' | 'blow' | 'bare'): Draw => (c) => {
  const bare = mood === 'bare', col = bare ? 0xb9cfd0 : WIND;
  // 頭の巻き毛
  shape(c, 'M-10,-8 C-13,-19 -4,-25 2,-20 C6,-16 1,-11 -2.4,-14 C-3,-15.6 -1,-16.6 0,-16 C-3,-19 -7,-14 -3,-8Z', lit(col, 0.12), { rim: 1.2 });
  const d = 'M0,-14.6 C10,-14.6 16,-8 15.6,0 C15,8 9,13.6 0,13.6 C-9,13.6 -15.6,8 -15.6,0 C-15.6,-8 -9,-14.6 0,-14.6Z';
  shape(c, d, col, { rim: 2.4, light: 0.8, dark: 0.34, grad: [-16, 15] });
  c.save(); c.clip(new Path2D(d)); glow(c, 3, 8, 18, 0xeafff4, 0.7, 11); line(c, 'M-14,3 C-9,10 -1,11 3,8 M-12,-3 C-10,2 -8,3 -6,3', 0x4f9f9c, 1.1, 0.5); c.restore();
  c.fillStyle = 'rgba(255,255,255,.8)'; c.fill(oval(-6.4, -8.6, 4.4, 2.3, -0.6));
  for (const [x, k] of [[2.2, 1], [11.4, 0.85]]) {
    if (bare) line(c, `M${x - 2},${-3} l4,3 m0,-3 l-4,3`, 0x1d3c44, 1.2);
    else if (mood === 'blow') line(c, `M${x - 2.4},-1 Q${x},-4 ${x + 2.4},-1`, 0x1d3c44, 1.4);
    else gemEye(c, x, -2, 3.7 * k, 0x1f8f9c, { side: x < 6 ? -1 : 1 });
  }
  c.fillStyle = css(0xff9a8a, 0.45); c.fill(oval(-0.6, 3.4, 2.4, 1.4)); c.fill(oval(13.4, 3, 1.4, 1.3));
  if (mood === 'blow') { shape(c, oval(9.4, 5.4, 3.6, 3.8), 0x2a4c56, { rim: 0.6 }); } else line(c, mood === 'in' ? 'M5.6,5 Q8,3.4 10,5' : bare ? 'M5,6 q1.4,-1.6 2.8,0 q1.4,1.6 2.6,0' : 'M5.6,3.8 Q7.8,6 10,3.8', 0x1d3c44, 1.1);
};
export const SPRITE_ART: Parts = {
  calm: G(puffArt('calm'), [-19, -27, 19, 17]), in: G(puffArt('in'), [-19, -27, 19, 17]), blow: G(puffArt('blow'), [-19, -27, 19, 17]), bare: G(puffArt('bare'), [-19, -27, 19, 17]),
  tail: G((c) => { shape(c, 'M-11,-4 C-8,6 -1,8 1,15 C2,19 -2,21 -4.4,18.4 C-2,25 7,22 7,14 C9,8 11,4 11,-4 C5,0 -5,0 -11,-4Z', dim(WIND, 0.08), { rim: 1.7, light: 0.8 }); line(c, 'M-4,2 C0,6 3,9 4,14', 0xffffff, 1, 0.55); }, [-14, -7, 14, 25]),
  hand: G((c) => shape(c, 'M-3,-3 C1,-5 5,-2 4,1.4 C3,4.4 -2,4.4 -4,2Z', lit(WIND, 0.2), { rim: 1 }), [-7, -7, 7, 7]),
  leaf: G((c) => { shape(c, 'M-5,0 C-2,-3.6 3,-3 5.6,0 C3,3 -2,3.4 -5,0Z', 0x9cbf5a, { rim: 0.8, ink: 0.6 }); line(c, 'M-5,0 H4', 0x5a7c34, 0.6); }, [-8, -6, 8, 6]),
};

// --- 霧に憑かれた見張り ---
const COAT = 0x4a78b8;
const hood = (aim: boolean): Draw => (c) => {
  shape(c, 'M-9,2 C-14,-6 -11,-17 -2,-20 L-13,-27 C-3,-28 8,-22 11.6,-12 C12.6,-6 11,0 8,3 C3,5 -5,5 -9,2Z', dim(COAT, 0.12), { rim: 2, grad: [-28, 5] });
  c.fillStyle = vertical(c, -15, 3, [0, '#0f1522'], [1, '#26344a']); c.fill(new Path2D('M10.6,-11 C6,-16 0,-13 -1,-7 C-1.6,-2 2,2 8,1.4 C10.6,-2 11.6,-7 10.6,-11Z'));
  line(c, 'M10.4,-11.4 C6,-16 0,-13.4 -1.2,-7 C-1.6,-2 2,2 7.6,1.8', 0xd0b070, 1);
  for (const [x, r] of [[2.6, 2.3], [8, 1.9]]) { glow(c, x, -6.4, 9, aim ? 0xff6a34 : 0x6ff0e0, 0.8); c.fillStyle = aim ? '#ff8a4a' : '#8ff6e6'; c.fill(oval(x, -6.4, r, r * 1.35)); c.fillStyle = '#fffdf0'; c.fill(oval(x - 0.5, -7.4, r * 0.5, r * 0.6)); }
  line(c, 'M-8,-6 Q-8,-14 -2,-18 M-5,1 Q-9,-6 -6,-13', dim(COAT, 0.5), 0.9, 0.6);
};
export const ARCHER_ART: Parts = {
  coat: G((c) => {
    // 矢筒
    c.save(); c.translate(-7, -30); c.rotate(-0.42); for (const x of [-2, 0.6, 3]) { line(c, `M${x},-4 V-13`, 0xc9b48a, 1.1); shape(c, `M${x},-9 L${x - 1.8},-14 L${x},-13 L${x + 1.8},-14Z`, 0xd8694a, { rim: 0.4, ink: 0.4 }); } shape(c, rrect(-3.6, -7, 8.6, 21, 2.4), 0x7a5036, { rim: 1.2 }); line(c, 'M-3,-3 H4.6', GOLD, 1); c.restore();
    shape(c, 'M-6,-37 C-11,-26 -14,-16 -16,-7 L-12,-9.4 L-9.6,-5 L-6,-8.6 L-2,-5.4 L1.6,-8.6 L6,-5.6 L8.6,-9 L13,-7.4 C11,-18 9.6,-28 5.6,-37Z', COAT, { rim: 2, grad: [-38, -4] });
    line(c, 'M-6,-24 Q-9,-16 -10,-10 M0,-22 Q-1,-14 -2,-9 M6,-24 Q8,-16 8.6,-11', dim(COAT, 0.5), 1, 0.6);
    line(c, 'M-10.6,-20.6 Q-1,-17.6 9.4,-21', 0x4a3024, 2.6); shape(c, rrect(1, -21.6, 4, 4, 1), GOLD, { rim: 0.6 });
    shape(c, 'M-9,-35 C-4,-39 5,-39 9,-35 C10,-31 7,-28 1,-27.4 C-6,-28 -10,-31 -9,-35Z', dim(COAT, 0.2), { rim: 1.2 }); shape(c, oval(3, -30, 1.8), GOLD, { rim: 0.5, ink: 0.5 });
  }, [-19, -48, 16, -2]),
  hood: G(big(1.34, hood(false)), wide(1.34, [-16, -30, 15, 7])), aim: G(big(1.34, hood(true)), wide(1.34, [-16, -30, 15, 7])),
  leg: G(legArt(0x3a4a70, 0x5c4638, 14), [-6, -4, 10, 17]), legB: G(legArt(dim(0x3a4a70, 0.3), 0x3e3030, 14), [-6, -4, 10, 17]),
  arm: G((c) => { shape(c, 'M-3,-1 C-3.6,4 -3,9 -2.4,12 L2.6,12 C3.4,8 3.6,3 3,-1 C1.4,-3.4 -1.4,-3.4 -3,-1Z', lit(COAT, 0.1), { rim: 1.1 }); shape(c, rrect(-3, 8.6, 6, 4, 1), 0x7a5036, { rim: 0.7 }); shape(c, oval(0, 15, 2.9), 0x4c3c38, { rim: 0.8 }); }, [-6, -5, 6, 20]),
  bow: G((c) => {
    const d = 'M-7,-20 C-6,-14 3.6,-9 3.6,0 C3.6,9 -6,14 -7,20'; line(c, d, 0x35211a, 5); line(c, d, 0xb98650, 3); line(c, d, 0xf0cd8c, 0.9, 0.9);
    line(c, 'M3.4,-4 V4', 0x5a3226, 4.4); for (const y of [-13, 13]) line(c, `M${-3.6},${y} l2.6,${y > 0 ? -1.4 : 1.4}`, GOLD, 2);
  }, [-11, -24, 8, 24]),
};
export function legArt(cloth: number, boot: number, L: number): Draw {
  return (c) => {
    shape(c, `M-3,-1 L-2.6,${L - 4} L2.6,${L - 4} L3,-1 C1.4,-3 -1.4,-3 -3,-1Z`, cloth, { rim: 1 });
    shape(c, `M-3,${L - 6.6} L3,${L - 6.6} L3.2,${L - 2.6} C6,${L - 2} 7.4,${L - 0.6} 7.4,${L + 1} L-3.4,${L + 1}Z`, boot, { rim: 1 });
  };
}

// --- 霧の兵士 ---
const STEEL = 0xa9c2de;
const helm = (hot: boolean): Draw => (c) => {
  shape(c, 'M-6,-19 C-10,-25 -18,-26 -22,-18 C-17,-20 -14,-17 -10,-13Z', 0xb9cfe4, { rim: 1.1 });
  shape(c, 'M-10.6,0 C-13,-12 -7,-21 2,-21 C10,-21 14,-14 13.4,-7 C13,-2 10,2 6,2.6 C0,3 -7,3 -10.6,0Z', STEEL, { rim: 2.2, light: 0.7 });
  c.fillStyle = '#121a2a'; c.fill(new Path2D('M13.4,-11 L0,-12 L0.6,-6.6 L6,-6 L6.6,0 L10,-1 L13,-6Z'));
  for (const [x, r] of [[4.6, 2], [10.6, 1.7]]) { glow(c, x, -9, 9, hot ? 0xff6230 : 0x7ff0f0, 0.8); c.fillStyle = hot ? '#ff8a4a' : '#9ff8f4'; c.fill(oval(x, -9, r, r * 1.2)); c.fillStyle = '#fffdf0'; c.fill(oval(x - 0.4, -9.8, r * 0.5, r * 0.5)); }
  line(c, 'M1,-20.6 C-1,-14 -1,-6 0,2', 0xe6f0f8, 1.4, 0.8); line(c, 'M-9,-3 Q0,0 5.6,-0.4', dim(STEEL, 0.5), 0.9); for (const [x, y] of [[-8, -5], [-7, -12], [-3, -17]]) { c.fillStyle = css(0xe6eef6); c.fill(oval(x, y, 0.8)); }
};
export const SOLDIER_ART: Parts = {
  body: G((c) => {
    shape(c, 'M-10,-33 C-13,-22 -15,-12 -18,-1 C-8,2 8,2 18,-1 C15,-12 13,-22 10,-33Z', 0x4f74b4, { rim: 2, grad: [-34, 0] });
    line(c, 'M-6,-20 Q-9,-10 -10,-2 M0,-20 V-2 M6,-20 Q8,-10 10,-2', dim(0x4f74b4, 0.5), 1.1, 0.7);
    shape(c, 'M-2,-20 L7,-20 L8.4,-6 L3,-9 L-3,-5Z', 0x86a8dc, { rim: 1 }); line(c, 'M2.6,-17 a3,3 0 1 1 -0.1,0 M2.6,-11 v2', 0xdbe8f4, 0.9, 0.8);
    melt(c, -1, -13);
    shape(c, 'M-10.6,-35 C-5,-38 6,-38 11,-35 C13,-28 11,-21 7,-18.6 C1,-17 -5,-17.4 -9,-19.6 C-12.6,-24 -12.6,-30 -10.6,-35Z', STEEL, { rim: 2, light: 0.7 });
    line(c, 'M1,-36 C2.4,-30 2.4,-24 1,-18', dim(STEEL, 0.5), 1); line(c, 'M-10,-24.6 Q1,-21 10.6,-24.6', dim(STEEL, 0.5), 1);
    shape(c, 'M-15,-32 C-14,-38 -6,-39 -4,-34 C-5,-29 -9,-27 -14.6,-27.6Z', lit(STEEL, 0.1), { rim: 1.3 });
  }, [-22, -42, 22, 3]),
  helm: G(big(1.32, helm(false)), wide(1.32, [-25, -29, 17, 6])), rage: G(big(1.32, helm(true)), wide(1.32, [-25, -29, 17, 6])),
  arm: G((c) => { shape(c, 'M-4,-2 C-5,3 -3,7 -2.6,10 L2.8,10 C3.4,6 5,3 4,-2 C2,-5 -2,-5 -4,-2Z', STEEL, { rim: 1.3 }); shape(c, oval(0, 11, 3.6), dim(STEEL, 0.2), { rim: 0.9 }); }, [-7, -7, 7, 17]),
  blade: G((c) => { glow(c, 24, 0, 30, 0xa8e8f0, 0.45, 9); shape(c, rrect(-6, -1.6, 9, 3.2, 1.4), 0x3f4a66, { rim: 0.6 }); shape(c, 'M4,-3 L36,-2.6 L43,0 L36,2.6 L4,3Z', 0xd9e8f2, { rim: 0.8 }); line(c, 'M6,0 H36', 0x8aa6c0, 0.9); shape(c, 'M2,-7 C5,-4 5,4 2,7 L4.6,7.6 C7.6,4 7.6,-4 4.6,-7.6Z', 0x8ba0ba, { rim: 0.7 }); }, [-9, -10, 54, 10]),
};

// --- 水蛇 ---
const SCALE = 0x2fb09c;
const seg = (col: number, belly: number): Draw => (c) => {
  const p = oval(0, 0, 10);
  c.fillStyle = vertical(c, -10, 10, [0, css(lit(col, 0.3))], [0.42, css(col)], [0.62, css(dim(col, 0.2))], [0.66, css(belly)], [1, css(dim(belly, 0.35))]); c.fill(p);
  c.save(); c.clip(p);
  line(c, 'M6,-10 C9.6,-4 9.6,4 6,10', dim(col, 0.6), 1.4, 0.55); line(c, 'M3.4,-9.4 C6.6,-4 6.4,0 5,3', lit(col, 0.5), 1, 0.5);
  c.fillStyle = css(dim(col, 0.5), 0.55); c.fill(poly([-6, -10], [3, -10], [-1, -3])); c.fillStyle = css(0xffe08a, 0.75); c.fill(oval(-1, -0.6, 1.2)); c.restore();
};
const snakeHead = (hot: boolean): Draw => (c) => {
  const col = hot ? 0xe06a48 : SCALE;
  shape(c, 'M-4,-6 C-10,-10 -16,-17 -22,-18 C-19,-12 -20,-8 -23,-5 C-17,-4 -12,0 -7,2Z', GOLD, { rim: 1.2 }); line(c, 'M-6,-4 L-20,-16 M-7,-2 L-20,-6', 0x9a6a24, 0.8, 0.8);
  if (hot) shape(c, 'M2,4 C8,6 14,7 19,5.4 C17,10 8,12 0,9Z', dim(0xe8d8b0, 0.1), { rim: 0.8 });
  shape(c, 'M-10,-4 C-8,-11 2,-12.6 9,-9.6 C15,-7.4 22,-4 22,0.6 C21,5 12,6.6 4,7 C-4,9 -10,6 -10,-4Z', col, { rim: 2, grad: [-13, 10] });
  shape(c, 'M22,1.6 C20,5 12,6.6 4,7 C-2,8.6 -7,7.6 -9,4 C0,5.6 12,4.6 22,1.6Z', 0xd8ecca, { rim: 0.6, ink: 0 });
  line(c, 'M21,1.8 C14,4.4 8,4.6 4,3', dim(col, 0.6), 1); c.fillStyle = css(dim(col, 0.7)); c.fill(oval(18.6, -2.6, 0.9, 0.7));
  if (hot) { c.fillStyle = '#fffaf0'; c.fill(poly([15, 4], [17.4, 3.4], [16.6, 8])); c.fill(poly([9, 5], [11, 4.8], [10.2, 8.4])); glow(c, 8, -3.6, 10, 0xff6a30, 0.9); }
  gemEye(c, 8, -3.4, 4.2, hot ? 0xff7a20 : 0xd8902c, { brow: hot ? 0xff6a30 : 0 });
  shape(c, 'M-2,-10.6 C0,-17 -5,-20 -9,-20.6 C-7,-16 -9,-13 -8,-8Z', GOLD, { rim: 0.9 });
};
const fin = (col: number): Draw => (c) => { shape(c, 'M4,1 C2,-7 -5,-10 -12,-11 C-9,-7 -10,-3 -7,1Z', col, { rim: 1 }); line(c, 'M1,0 L-9,-9 M-2,0 L-8.4,-5', dim(col, 0.5), 0.8, 0.7); };
export const SERPENT_ART: Parts = {
  seg: G(seg(SCALE, 0xd8ecca), [-11, -11, 11, 11]), hot: G(seg(0xe06a48, 0xf6dcb8), [-11, -11, 11, 11]),
  head: G(snakeHead(false), [-25, -23, 25, 13]), rage: G(snakeHead(true), [-25, -23, 25, 13]),
  fin: G(fin(GOLD), [-14, -13, 6, 3]),
  tail: G((c) => { shape(c, 'M4,0 C-2,-3 -8,-11 -17,-12 C-14,-6 -14,-2 -11,0 C-14,3 -14,7 -17,12 C-8,10 -2,3 4,0Z', GOLD, { rim: 1.3 }); line(c, 'M0,0 L-14,-10 M0,0 L-14,10 M0,0 L-10,0', 0x9a6a24, 0.8, 0.7); }, [-20, -15, 6, 15]),
};

// --- 鐘守の騎士 ---
const PLATE = 0xb9c4da, NAVY = 0x3a5cb4;
/** 鐘の紋章 */
export function crest(c: Ctx, x: number, y: number, k: number, col = GOLD) {
  c.save(); c.translate(x, y); c.scale(k, k); shape(c, 'M-1.2,-6 C-1.2,-7.6 1.2,-7.6 1.2,-6 C4,-5 3.6,-1 4.4,2 L6.4,4.6 L-6.4,4.6 L-4.4,2 C-3.6,-1 -4,-5 -1.2,-6Z', col, { rim: 0.9, ink: 0.6 }); shape(c, oval(0, 5.8, 1.5), col, { rim: 0.4, ink: 0.5 }); c.restore();
}
const greatHelm = (hot: boolean): Draw => (c) => {
  shape(c, 'M-4,-21 C-10,-30 -20,-31 -26,-21 C-27,-15 -24,-11 -22,-9 C-22,-16 -15,-19 -8,-15Z', 0xc8463c, { rim: 1.6, grad: [-32, -8] }); line(c, 'M-8,-20 C-14,-25 -20,-23 -23,-15', lit(0xc8463c, 0.5), 0.9, 0.7);
  shape(c, 'M-10.6,1 C-12,-10 -10,-21 0,-23.6 C9,-23 13.6,-15 14.6,-7 C14,-1 11,3 7,4 C0,4.6 -6,4 -10.6,1Z', PLATE, { rim: 2.3, light: 0.75, grad: [-25, 6] });
  c.fillStyle = '#131624'; c.fill(new Path2D('M2,-13 L13.6,-11.4 L14.4,-8 L2,-9.4Z')); ember(c, 5.6, -10.9, 1.7, hot ? 0xff5a2c : 0x7fd8ff); ember(c, 11, -10.2, 1.5, hot ? 0xff5a2c : 0x7fd8ff);
  line(c, 'M0,-23 C-2,-14 -2,-5 0,4', GOLD, 1.8); line(c, 'M2,-14 L14,-12.4', GOLD, 1); for (const [x, y] of [[5, -4], [8, -3.6], [11, -3.4], [5, -1], [8, -0.6]]) { c.fillStyle = '#1b2036'; c.fill(oval(x, y, 0.8)); }
};
export const KNIGHT_ART: Parts = {
  cape: G((c) => { shape(c, 'M4,-2 C-4,0 -8,8 -11,18 C-13,26 -16,32 -20,36 L-14,35 L-11,38 L-7,34.6 L-3,37 L1,34 C4,22 6,10 4,-2Z', NAVY, { rim: 1.8, grad: [-3, 38] }); line(c, 'M-2,4 C-7,14 -8,24 -12,33 M1,6 C-1,16 -1,24 -4,34', dim(NAVY, 0.5), 1.1, 0.7); line(c, 'M-19,35.6 L-14,34 L-11,37 L-7,33.6 L-3,36 L1,33', GOLD, 0.9, 0.9); }, [-24, -5, 8, 41]),
  body: G((c) => {
    shape(c, 'M-11,-2 C-12,4 -12,8 -11,12 L-4,10 L0,13 L5,10 L11,12 C12,7 12,3 11,-2Z', dim(PLATE, 0.18), { rim: 1.4 });
    shape(c, 'M-11,-24 C-15,-16 -14,-6 -11,0 C-4,2.6 5,2.6 11,0 C14.6,-6 15,-16 11,-24 C4,-27.6 -5,-27.6 -11,-24Z', PLATE, { rim: 2.5, light: 0.7, grad: [-27, 2] });
    shape(c, 'M-5,-24.6 L8,-24.6 L8.6,12 L2,9 L-4.6,12Z', NAVY, { rim: 1.2, ink: 0.6 }); line(c, 'M-4.4,-24 L-4,10.6 M7.6,-24 L8,10.6', GOLD, 0.9); crest(c, 2, -12, 1);
    line(c, 'M-12,-1.6 Q0,1.4 12,-1.6', 0x5a3a28, 3); shape(c, rrect(-0.6, -2.6, 5, 4.6, 1), GOLD, { rim: 0.7 });
  }, [-17, -30, 17, 16]),
  helm: G(big(1.26, greatHelm(false)), wide(1.26, [-30, -34, 18, 8])), rage: G(big(1.26, greatHelm(true)), wide(1.26, [-30, -34, 18, 8])),
  pauldron: G((c) => { shape(c, 'M-7,2 C-9,-6 -2,-9.6 4,-7 C9,-4 9,2 6,5 C1,7 -4,6 -7,2Z', lit(PLATE, 0.1), { rim: 1.6, light: 0.7 }); line(c, 'M-6,1.6 C-2,4 3,4.4 6.4,2', GOLD, 1); }, [-11, -12, 12, 9]),
  leg: G(plateLeg(PLATE), [-7, -5, 11, 17]), legB: G(plateLeg(dim(PLATE, 0.36)), [-7, -5, 11, 17]),
  lance: G((c) => {
    shape(c, rrect(-28, -2, 58, 4, 1.6), 0x8a5f3e, { rim: 0.8 }); line(c, 'M-22,-1.8 l3,3.6 M-12,-1.8 l3,3.6 M12,-1.8 l3,3.6 M20,-1.8 l3,3.6', GOLD, 1);
    shape(c, 'M2,-6 C7,-4.6 10,-3 13,-2.4 L13,2.4 C10,3 7,4.6 2,6Z', GOLD, { rim: 1.2 });
    shape(c, 'M30,-3 L35,-6.6 L53,0 L35,6.6 L30,3Z', 0xe0e8f0, { rim: 1.2, light: 0.8 }); line(c, 'M32,0 H49', 0x8a96ae, 1);
    shape(c, 'M29,2 C24,5 22,10 15,11 C18,7 17,4 20,1.8Z', 0xc8463c, { rim: 0.8 });
  }, [-31, -10, 56, 14]),
  shield: G((c) => { const d = 'M-10,-22 C-4,-24.6 6,-24.6 11,-22 C12,-6 11,10 1,23 C-9,10 -11,-6 -10,-22Z'; shape(c, d, GOLD, { rim: 1.4, ink: 1.2 }); shape(c, 'M-8,-20 C-3,-22 5,-22 9,-20 C9.8,-6 9,8 1,19.6 C-7,8 -8.8,-6 -8,-20Z', NAVY, { rim: 1.9, ink: 0.6 }); line(c, 'M0.6,-21 V18 M-8,-9 H9.4', lit(NAVY, 0.25), 2.4, 0.8); crest(c, 0.8, -5, 1.35); }, [-13, -26, 14, 26]),
  side: G((c) => { shape(c, 'M-3,-22 C5,-14 5,12 -3,22 L-6,20 C-1.6,8 -1.6,-8 -6,-20Z', NAVY, { rim: 1.2, ink: 1 }); line(c, 'M-3,-21 C4,-13 4,11 -3,21', GOLD, 1.4); shape(c, oval(3, -3, 2.4, 4), GOLD, { rim: 0.6 }); }, [-9, -25, 8, 25]),
};
function plateLeg(col: number): Draw {
  return (c) => {
    shape(c, 'M-4,-1 C-5,3 -3.6,6 -3.4,8 L3.4,8 C4,6 5,3 4,-1 C2,-3.4 -2,-3.4 -4,-1Z', col, { rim: 1.3 });
    shape(c, 'M-3.6,7 L3.6,7 L3.6,10 C7,10.6 9,12.6 9,14.4 L-4,14.4Z', dim(col, 0.1), { rim: 1.1 }); shape(c, oval(0.4, 6.6, 3.4, 2.6), lit(col, 0.2), { rim: 0.8 });
  };
}
