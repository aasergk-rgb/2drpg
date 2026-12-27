import { type Ctx, type Parts, css, dim, glow, line, lit, mix, oval, poly, rand, rrect, shape, vertical } from './paint';
import { crest, ember, feathers } from './foes';
import { melt } from './beasts';
import { chibiBack, chibiHead, gemEye } from './chibi';
import type { Face } from './people';

type Draw = (c: Ctx) => void;
type Box = [number, number, number, number];
const part = (box: Box, draw: Draw): Parts[string] => ({ box, draw });
const GOLD = 0xe9b850;
/** 大鐘の欠片。ボスの体のどこかで光っている */
const shard = (c: Ctx, x: number, y: number, k: number, a = 0) => {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k);
  glow(c, 0, -10, 22, 0xffc850, 0.75);
  shape(c, 'M-9,1 L-5,-14 L2,-25 L8,-10 L9,1 L1,4Z', 0xf3bd4c, { rim: 1.6, light: 0.8, grad: [-26, 5] });
  c.fillStyle = 'rgba(255,248,214,.7)'; c.fill(poly([-5, -13], [2, -24], [1, -9], [-6, -2]));
  line(c, 'M1,-9 L1,3 M1,-9 L7,-10', 0xa8702a, 0.9, 0.8);
  c.restore();
};

// --- 炉の巨人バルガ ---
const IRON = 0x74829c, SOOT = 0x52607c, TRIM = 0xe3b252;
const rivets = (c: Ctx, pts: [number, number][]) => { for (const [x, y] of pts) { c.fillStyle = css(0x20242e); c.fill(oval(x, y + 0.5, 2.5)); c.fillStyle = css(0x9aa4b2); c.fill(oval(x, y, 1.8)); c.fillStyle = css(0xe6ecf2); c.fill(oval(x - 0.6, y - 0.6, 0.6)); } };
/** 叩いて延ばした鉄の板。錆とへこみを入れる */
function plate(c: Ctx, p: Path2D | string, col: number, y0: number, y1: number, x0: number, x1: number, seed: number) {
  const path = typeof p === 'string' ? new Path2D(p) : p;
  shape(c, path, col, { rim: 3, ink: 1.6, light: 0.5, grad: [y0, y1] });
  c.save(); c.clip(path);
  for (let i = 0; i < 9; i++) { const x = x0 + rand(seed + i) * (x1 - x0), y = y0 + rand(seed + i * 3 + 1) * (y1 - y0), r = 3 + rand(seed + i * 7) * 9; glow(c, x, y, r * 1.6, i % 3 ? 0x8a4a2c : 0x1c202a, 0.3, r); }
  for (let i = 0; i < 7; i++) { const x = x0 + rand(seed + i * 11) * (x1 - x0), y = y0 + rand(seed + i * 13) * (y1 - y0); line(c, `M${x},${y} l${4 + rand(i) * 6},${-2 + rand(i + 4) * 4}`, i % 2 ? lit(col, 0.5) : dim(col, 0.5), 0.8, 0.6); }
  c.restore();
}
const forgeHead = (eye: number): Draw => (c) => {
  plate(c, 'M-24,14 C-27,-4 -20,-17 -4,-19 L14,-18 C24,-15 27,-4 25,14 L12,19 H-12Z', IRON, -20, 18, -24, 24, 70);
  shape(c, 'M-24,-3 L26,-6 L27,-11 L-22,-9Z', TRIM, { rim: 1.1 });
  c.fillStyle = '#14141e'; c.fill(new Path2D('M-9,-3 L25,-5 L24,6 L-7,8Z'));
  if (eye) for (const x of [1, 17]) { glow(c, x, 1, 15, eye, 0.9, 9); c.fillStyle = css(eye); c.fill(rrect(x - 4.6, -2, 9, 6, 2)); c.fillStyle = '#fff3c4'; c.fill(rrect(x - 2.6, -0.6, 5, 3, 1.4)); }
  else for (const x of [1, 17]) line(c, `M${x - 4},2 h8`, 0x6b4a3e, 2);
  // 面頬の通気口
  for (let i = 0; i < 4; i++) line(c, `M${-2 + i * 6.4},11 v5`, 0x20242e, 2.4);
  rivets(c, [[-18, 2], [-17, 10], [21, 11]]);
  shard(c, -8, -16, 0.95, -0.12);
};
const forgeTorso: Draw = (c) => {
  plate(c, 'M-53,-28 C-52,-42 -40,-48 -24,-48 H26 C42,-48 53,-40 54,-26 L56,18 C54,38 42,47 24,47 H-26 C-42,47 -54,38 -55,18Z', IRON, -48, 48, -54, 54, 80);
  for (const y of [-32, 30]) { shape(c, `M-54,${y} Q0,${y + 5} 55,${y} V${y + 7} Q0,${y + 12} -54,${y + 7}Z`, TRIM, { rim: 1.3 }); rivets(c, [-42, -21, 0, 21, 42].map((x) => [x, y + 6 - Math.abs(x) * 0.05])); }
  line(c, 'M-46,-20 V24 M50,-20 V22', dim(IRON, 0.5), 1.6, 0.7);
  crest(c, -39, 0, 1.6, 0xa67c3e);
  // 炉口のふち
  shape(c, rrect(-28, -25, 70, 54, 11), 0x383e4a, { rim: 2.4, ink: 1.4 });
};
const furnace: Draw = (c) => {
  const r = rrect(-22, -19, 58, 43, 7);
  c.save(); c.clip(r);
  c.fillStyle = vertical(c, -19, 24, [0, '#5a1a12'], [0.45, '#e0561c'], [1, '#ffd060']); c.fillRect(-24, -21, 64, 48);
  for (let i = 0; i < 9; i++) { const x = -20 + i * 7, h = 16 + rand(i + 3) * 20; c.fillStyle = css(i % 2 ? 0xffb03a : 0xff7a24, 0.8); c.fill(new Path2D(`M${x - 6},26 C${x - 6},${24 - h * 0.6} ${x},${20 - h * 0.6} ${x + 1},${22 - h} C${x + 3},${20 - h * 0.5} ${x + 7},${24 - h * 0.5} ${x + 6},26Z`)); }
  glow(c, 7, 8, 26, 0xfff2b0, 1, 20); c.fillStyle = '#fffbe8'; c.fill(oval(7, 9, 9.6, 8));
  c.restore();
};
const doorArt: Draw = (c) => {
  for (const s of [-1, 1]) {
    c.save(); c.translate(7, 2.5); c.scale(s, 1);
    plate(c, new Path2D('M1.6,-21 H24 C28,-21 29,-18 29,-15 V15 C29,19 28,21.4 24,21.4 H1.6Z'), 0x7d8694, -21, 21, 2, 28, 90 + s);
    for (const y of [-12, -2, 8]) { c.fillStyle = '#1a1a24'; c.fill(rrect(8, y, 15, 5, 2.4)); }
    shape(c, rrect(24, -15, 4.6, 7, 1), TRIM, { rim: 0.6 }); shape(c, rrect(24, 8, 4.6, 7, 1), TRIM, { rim: 0.6 });
    c.restore();
  }
};
const fistArt = (col: number): Draw => (c) => {
  plate(c, 'M-21,-18 C-10,-23 12,-23 22,-17 C26,-8 26,8 22,17 C12,22 -12,22 -22,17 C-26,7 -26,-8 -21,-18Z', col, -21, 21, -23, 23, 100);
  for (let i = 0; i < 4; i++) shape(c, rrect(-21 + i * 10.8, 2, 10, 19, 4.4), lit(col, 0.08), { rim: 1.6 });
  shape(c, 'M14,-10 C22,-12 27,-4 24,4 C20,8 14,6 12,1Z', lit(col, 0.14), { rim: 1.5 });
  shape(c, 'M-23,-9 Q0,-4 23,-9 V-2 Q0,3 -23,-2Z', TRIM, { rim: 1.2 }); rivets(c, [[-14, -4.4], [0, -2.8], [10, -3.8]]);
};
const pillarLeg = (col: number): Draw => (c) => {
  plate(c, 'M-13,-18 H13 L15,8 H-15Z', col, -18, 10, -14, 14, 110);
  plate(c, 'M-19,20 C-20,8 -14,4 -2,4 C12,4 21,8 21,20Z', lit(col, 0.05), 3, 21, -18, 20, 114);
  line(c, 'M-15,-4 H15', TRIM, 3); rivets(c, [[-9, 14], [2, 13], [13, 14]]);
};
export const FORGE_ART: Parts = {
  torso: part([-62, -54, 62, 54], forgeTorso), furnace: part([-28, -24, 42, 30], furnace), doors: part([-28, -24, 42, 30], doorArt),
  flap: part([-9, -29, 9, 29], (c) => { plate(c, 'M-5,-24 L4,-22 V22 L-5,25Z', 0x8b94a2, -24, 24, -5, 4, 120); line(c, 'M-3,-14 V-4 M-3,4 V14', 0x2a2e3a, 2); }),
  head: part([-34, -46, 34, 26], forgeHead(0xffa63c)), rage: part([-34, -46, 34, 26], forgeHead(0xff5426)), dark: part([-34, -46, 34, 26], forgeHead(0)),
  stack: part([-15, -36, 15, 8], (c) => { plate(c, 'M-9,6 V-24 H9 V6Z', SOOT, -24, 6, -9, 9, 130); shape(c, rrect(-12, -32, 24, 9, 2), IRON, { rim: 1.6 }); line(c, 'M-9,-8 H9', TRIM, 2.4); c.fillStyle = '#ff9a40'; c.globalAlpha = 0.6; c.fill(oval(0, -31, 8, 1.6)); }),
  leg: part([-24, -22, 25, 25], pillarLeg(SOOT)),
  arm: part([-14, -9, 14, 60], (c) => { plate(c, 'M-9,-4 H9 L11,26 L9,54 H-9 L-11,26Z', SOOT, -4, 54, -10, 10, 140); shape(c, 'M-12,18 H12 V34 H-12Z', IRON, { rim: 1.8 }); line(c, 'M-12,26 H12', TRIM, 2.4); }),
  shoulder: part([-24, -24, 24, 24], (c) => { plate(c, 'M-18,8 C-22,-10 -12,-20 2,-20 C16,-19 22,-6 19,9 C10,17 -10,17 -18,8Z', IRON, -20, 16, -18, 19, 150); line(c, 'M-17,7 C-8,14 10,14 18,8', TRIM, 2.6); shape(c, 'M-4,-18 L2,-24 L7,-17Z', 0xaab2be, { rim: 0.8 }); rivets(c, [[-9, -6], [7, -8]]); }),
  fist: part([-29, -26, 30, 26], fistArt(IRON)), fistB: part([-29, -26, 30, 26], fistArt(SOOT)),
};

// --- 嵐鳥シルフェ ---
const STORM = 0x3f9ed2, PALE = 0xf4f8f0;
const sylpheHead = (mood: 'calm' | 'rage' | 'tired' | 'sleep'): Draw => (c) => {
  // 冠羽
  for (const [a, l] of [[-2.8, 34], [-2.55, 40], [-2.3, 34]]) { c.save(); c.translate(-6, -8); c.rotate(a); shape(c, `M0,-3 C${l * 0.4},-6 ${l * 0.9},-3 ${l},0 C${l * 0.8},4 ${l * 0.3},4 0,3Z`, 0xe8a850, { rim: 1.2 }); line(c, `M3,0 H${l - 4}`, 0x9a5a28, 0.8, 0.6); c.restore(); }
  shard(c, -8, -14, 0.85, -0.42);
  shape(c, 'M-16,4 C-19,-9 -8,-17 4,-15 C14,-13 19,-6 18,2 C16,11 6,15 -4,14 C-11,13 -15,10 -16,4Z', STORM, { rim: 2.4, light: 0.6, grad: [-17, 15] });
  shape(c, 'M18,0 C15,9 5,14 -4,13 C-8,12 -10,10 -10,7 C-2,8 6,5 9,-1 C12,-3 16,-3 18,0Z', PALE, { rim: 1.3, ink: 0 });
  if (mood === 'rage') shape(c, 'M13,3 C20,5 27,6 32,10 C24,13 16,12 11,8Z', 0xb97a24, { rim: 0.8 });
  shape(c, 'M12,-8 C22,-10 34,-4 39,6 C40,10 38,13 36,12 C32,6 24,4 13,5 C10,1 10,-4 12,-8Z', 0xeab043, { rim: 1.6, light: 0.7 }); line(c, 'M12,4.6 C22,3 30,5 35,10', 0x8a5a1c, 1); c.fillStyle = '#6a4418'; c.fill(oval(19, -3.6, 1.8, 1));
  if (mood === 'sleep') line(c, 'M0,-2 Q5,2 10,-2', 0x16242c, 2);
  else {
    if (mood === 'tired') { gemEye(c, 5, -2, 6.6, 0xd89a2c, { tall: 0.7 }); line(c, 'M-3,-6 Q5,-8 12,-4', dim(STORM, 0.6), 2.4); }
    else gemEye(c, 5, -2.6, 6.8, mood === 'rage' ? 0xff6a24 : 0xe0a02c, { brow: mood === 'rage' ? 0xff6a3a : 0 });
  }
};
export const SYLPHE_ART: Parts = {
  wing: part([-16, -50, 104, 78], (c) => {
    feathers(c, STORM, 98, 10, -2, 84, 8.4, 0x21405e);
    feathers(c, lit(STORM, 0.2), 60, 8, 0, 88, 6.6, dim(STORM, 0.1));
    feathers(c, mix(STORM, PALE, 0.62), 34, 6, 4, 90, 5.4, lit(STORM, 0.3));
    shape(c, 'M-8,4 C2,-11 22,-22 45,-18 C50,-16 48,-9 43,-8 C24,-9 10,-1 0,9Z', lit(STORM, 0.32), { rim: 2.2, ink: 1.1 });
  }),
  tail: part([-6, -14, 82, 14], (c) => { shape(c, 'M0,-7 C26,-13 58,-11 76,0 C58,11 26,13 0,7Z', STORM, { rim: 1.9 }); glow(c, 62, 0, 9, 0xffd872, 0.8); shape(c, oval(62, 0, 7, 6), 0xe8a850, { rim: 1 }); shape(c, oval(62.6, 0, 3.6, 3.2), 0x23426a, { rim: 0.6, ink: 0.4 }); line(c, 'M2,0 H54', lit(STORM, 0.5), 1.2, 0.7); }),
  body: part([-58, -34, 56, 34], (c) => {
    const d = 'M-52,2 C-44,-18 -18,-27 10,-26 C34,-25 50,-14 50,0 C49,16 30,27 4,27 C-20,27 -42,16 -52,2Z';
    shape(c, d, STORM, { rim: 3, light: 0.6, grad: [-28, 28] });
    c.save(); c.clip(new Path2D(d));
    c.fillStyle = vertical(c, -6, 27, [0, css(lit(PALE, 0.3))], [1, css(dim(PALE, 0.24))]); c.fill(new Path2D('M52,-14 C40,2 18,4 -8,6 C-26,8 -38,14 -44,24 L60,40Z'));
    for (let r = 0; r < 4; r++) for (let i = 0; i < 13; i++) line(c, `M${-34 + i * 7 + (r % 2) * 3.5},${9 + r * 5 - i * 0.7} q3.5,4 7,0`, 0x94a9ac, 1, 0.75);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) line(c, `M${-34 + i * 8 + (r % 2) * 4},${-17 + r * 7} q4,4.4 8,0`, dim(STORM, 0.35), 1.1, 0.6);
    c.restore();
  }),
  neck: part([-17, -9, 17, 42], (c) => { shape(c, 'M-13,-3 C-14,10 -11,22 -10,34 H10 C11,22 14,10 13,-3 C7,-8 -7,-8 -13,-3Z', STORM, { rim: 2.4 }); shape(c, 'M-13,-3 C-14,10 -11,22 -10,34 H-1 C-2,20 -3,8 -4,-5Z', PALE, { rim: 0, ink: 0 }); for (let i = 0; i < 4; i++) line(c, `M-10,${3 + i * 7} q4,4 8,0 M0,${2 + i * 7} q5,5 10,0`, dim(STORM, 0.3), 1, 0.55); }),
  head: part([-50, -48, 44, 20], sylpheHead('calm')), rage: part([-50, -48, 44, 20], sylpheHead('rage')), tired: part([-50, -48, 44, 20], sylpheHead('tired')), sleep: part([-50, -48, 44, 20], sylpheHead('sleep')),
  leg: part([-14, -7, 15, 30], (c) => { shape(c, 'M-7,-4 C-8,3 -4,7 -2.6,9 L3,9 C6,5 8,1 6,-4Z', PALE, { rim: 1.4 }); line(c, 'M0,8 V18', 0x5a3818, 6); line(c, 'M0,8 V18', 0xe0a040, 3.8); for (const x of [-9, 0, 10]) { line(c, `M0,17 Q${x * 0.6},19 ${x},24`, 0x5a3818, 5); line(c, `M0,17 Q${x * 0.6},19 ${x},24`, 0xe0a040, 2.8); shape(c, `M${x - 2},23 L${x + 2},23 L${x + 1.4},28Z`, 0x33303c, { rim: 0.4, ink: 0.4 }); } }),
  ring: part([-12, -12, 12, 12], (c) => { c.strokeStyle = '#1c1420'; c.lineWidth = 6.6; c.stroke(oval(0, 0, 7, 6)); c.strokeStyle = css(0xb89a5c); c.lineWidth = 4; c.stroke(oval(0, 0, 7, 6)); c.strokeStyle = 'rgba(255,250,220,.8)'; c.lineWidth = 1; c.stroke(new Path2D('M-7.6,-1 A7.6,6.6 0 0 1 2,-6.6')); }),
};

// --- 声なき聖歌隊 ---
const VEIL = 0x7088cc;
const singerFace = (mouth: number): Draw => (c) => {
  // 頭巾
  shape(c, 'M-17,12 C-22,-6 -14,-22 0,-23 C14,-22 22,-6 17,12 C10,18 -10,18 -17,12Z', VEIL, { rim: 2.4, light: 0.55 });
  c.fillStyle = '#28324e'; c.fill(oval(0, -0.6, 12.6, 14.8));
  shape(c, 'M-10.6,-3 C-11,-11 -5,-14 0,-14 C5,-14 11,-11 10.6,-3 C10,6 5,12 0,13 C-5,12 -10,6 -10.6,-3Z', 0xf5efe4, { rim: 1.7, dark: 0.26 });
  line(c, 'M-8.6,-2.6 Q-5,1.8 -1.6,-1.8 M1.6,-1.8 Q5,1.8 8.6,-2.6', 0x3a2430, 1.8); c.fillStyle = 'rgba(250,120,110,.4)'; c.fill(oval(-6.6, 4, 2.4, 1.3)); c.fill(oval(6.6, 4, 2.4, 1.3)); line(c, 'M-7.6,-5.6 Q-5,-7 -2.4,-6 M2.4,-6 Q5,-7 7.6,-5.6', 0x8d84a0, 0.8);
  for (const x of [-5.4, 5.4]) { line(c, `M${x},1.4 q-0.6,3 0,5.6`, 0x86a8d8, 1.3, 0.75); }
  c.fillStyle = '#2c1a30';
  if (mouth) { c.fill(oval(0, 7, 2.6 + mouth * 0.5, 1.4 + mouth * 1.6)); c.fillStyle = '#a24a60'; c.fill(oval(0, 8 + mouth, 1.7, 0.7 + mouth * 0.4)); } else line(c, 'M-2.6,7 Q0,6.2 2.6,7', 0x3a2438, 1.1);
  shape(c, 'M-15,-9 C-9,-17 9,-17 15,-9 L13,-6 C7,-12.6 -7,-12.6 -13,-6Z', 0xd9b765, { rim: 0.9, ink: 0.7 });
  shard(c, 0, -13, 0.62);
};
export const CHOIR_ART: Parts = {
  robe: part([-34, -8, 34, 64], (c) => {
    shape(c, 'M-10,-4 C-14,12 -20,32 -25,49 L-17,46 L-11,55 L-5,48 L0,59 L6,48 L12,55 L17,46 L25,49 C20,32 14,12 10,-4 C4,-8 -4,-8 -10,-4Z', VEIL, { rim: 2.4, grad: [-6, 58] });
    line(c, 'M-6,12 Q-11,30 -14,46 M-2,16 Q-4,34 -5,47 M3,16 Q5,34 6,47 M7,12 Q12,30 15,46', dim(VEIL, 0.5), 1.4, 0.6);
    melt(c, 34, 60);
    shape(c, 'M-11,-3 C-5,-8 5,-8 11,-3 C16,6 17,13 14,19 C6,13 -6,13 -14,19 C-17,13 -16,6 -11,-3Z', 0xe7ebf2, { rim: 1.7, dark: 0.24 }); line(c, 'M-13,17 C-6,11.6 6,11.6 13,17', GOLD, 1.3);
    line(c, 'M0,10 L0,33', GOLD, 1.2); shape(c, 'M-3,33 H3 L1.6,43 H-1.6Z', GOLD, { rim: 0.6 });
  }),
  arm: part([-9, -6, 9, 24], (c) => { shape(c, 'M-4,-3 C-7,5 -8,12 -7,18 C-2,21 4,20 6,16 C6,9 5,3 4,-3Z', lit(VEIL, 0.12), { rim: 1.5 }); }),
  hands: part([-10, -9, 10, 9], (c) => { shape(c, 'M-6,3 C-6,-3 -2,-7 0,-7 C2,-7 6,-3 6,3 C3,6 -3,6 -6,3Z', 0xf5efe4, { rim: 1.2, dark: 0.28 }); line(c, 'M0,-6 V4 M-3,-2 V3 M3,-2 V3', 0xa99aa0, 0.7); }),
  shut: part([-26, -36, 26, 20], singerFace(0)), sing: part([-26, -36, 26, 20], singerFace(1)), wide: part([-26, -36, 26, 20], singerFace(2)),
};

// --- 鐘守の長オルガ ---
const OLGA_FACE: Face = { hair: 0xd9dde0, style: 'long', eye: 0x5f86b8, old: true, calm: true };
const crown = (c: Ctx) => {
  shape(c, 'M-12.4,-9 L-13.4,-17 L-8,-13 L-4,-20 L1,-14.4 L6,-19 L8,-12 L11.6,-14 L10.4,-6.6 C4,-10.6 -5,-12 -12.4,-9Z', GOLD, { rim: 1, ink: 0.7, light: 0.8 });
  line(c, 'M-11.8,-10.6 C-5,-13.4 4,-12 10.4,-8.4', 0xfff0b8, 0.7, 0.8);
  shape(c, oval(1.4, -13, 1.9, 2.2), 0x49b8ec, { rim: 0.5, ink: 0.5 }); c.fillStyle = '#fff'; c.fill(oval(0.8, -13.8, 0.6));
};
const olgaHead = (shut: boolean, hurt: boolean): Draw => (c) => { c.scale(1.12, 1.12); chibiHead(c, OLGA_FACE, shut, hurt); crown(c); };
const olgaRobe = (col: number): Draw => (c) => {
  c.scale(0.98, 0.8);
  shape(c, 'M-8,-46 C-11,-34 -15,-14 -19,0 C-10,3.6 10,3.6 19,0 C15,-14 11,-34 8,-46Z', col, { rim: 2.2, grad: [-48, 2] });
  line(c, 'M-6,-24 Q-10,-10 -12,-1 M7,-24 Q10,-12 12.6,-1 M-1,-22 Q-3,-10 -4,0', dim(col, 0.5), 1.1, 0.65);
  line(c, 'M-17.6,-5 C-8,-1.6 8,-1.6 17.6,-5', GOLD, 2.6);
  for (let i = -3; i <= 3; i++) crest(c, i * 5, -8 + Math.abs(i) * -0.5, 0.36);
  shape(c, 'M-1.4,-45 L6,-45 L8,-2 L1,-1Z', lit(col, 0.18), { rim: 0.9, ink: 0.5 }); line(c, 'M-1,-44 L1.4,-2 M6,-44 L7.8,-3', GOLD, 1); crest(c, 3.4, -20, 0.9);
  shape(c, 'M-9,-27 Q0,-23.6 9.4,-27 L9.8,-22.6 Q0,-19.4 -10,-22.6Z', 0x6a4430, { rim: 0.9 }); shape(c, oval(3, -23.4, 2.6), GOLD, { rim: 0.7 });
  shape(c, 'M-11,-46 C-5,-51 6,-51 11,-46 C14,-40 12,-34 9,-31.6 C2,-35 -5,-34.6 -11.6,-31 C-14,-36 -14,-41 -11,-46Z', lit(col, 0.1), { rim: 1.7 }); line(c, 'M-11.4,-32.4 C-4.6,-36 2,-36.4 9,-33', GOLD, 1.6);
};
export const OLGA_ART: Parts = {
  cape: part([-32, -6, 10, 48], (c) => { shape(c, 'M5,-2 C-6,0 -10,12 -14,24 C-17,33 -21,39 -27,43 L-20,42 L-16,45 L-10,41.6 L-4,44 L1,41 C5,28 8,10 5,-2Z', 0x7a2f4c, { rim: 2, grad: [-3, 45] }); line(c, 'M-2,5 C-8,18 -10,28 -18,40 M1,8 C-1,20 -2,30 -7,41', dim(0x7a2f4c, 0.5), 1.2, 0.7); line(c, 'M-26,42.4 L-20,41 L-16,44 L-10,40.6 L-4,43 L1,40', GOLD, 1.1); }),
  hair: part([-23, -25, 22, 26], (c) => { c.scale(1.12, 1.12); chibiBack(c, OLGA_FACE); }),
  robe: part([-23, -54, 23, 7], olgaRobe(0x3f5cb0)), rage: part([-23, -54, 23, 7], olgaRobe(0x7a44b0)),
  head: part([-23, -28, 21, 14], olgaHead(false, false)), shut: part([-23, -28, 21, 14], olgaHead(true, false)), hurt: part([-23, -28, 21, 14], olgaHead(false, true)),
  arm: part([-9, -6, 9, 23], (c) => { shape(c, 'M-4.6,-2 C-6,5 -8,12 -7,16 C-3,18.6 4,18.4 7,15 C6.6,9 6,4 4.6,-2 C2,-5 -2,-5 -4.6,-2Z', 0x6a78b4, { rim: 1.6 }); line(c, 'M-6.6,14.4 C-3,17 4,16.6 6.6,13.8', GOLD, 1.5); shape(c, oval(0.4, 17.4, 3.4, 3), 0xf0cdaa, { rim: 0.9 }); }),
  staff: part([-24, -11, 48, 11], (c) => {
    shape(c, rrect(-22, -2.1, 62, 4.2, 2), 0x8d6643, { rim: 1, ink: 0.8 }); line(c, 'M-16,-2 l3,4 M-4,-2 l3,4 M8,-2 l3,4 M20,-2 l3,4', 0x5a3a28, 0.9, 0.7);
    shape(c, rrect(-24, -2.8, 5, 5.6, 1.6), GOLD, { rim: 0.8 }); shape(c, rrect(26, -2.8, 5, 5.6, 1.4), GOLD, { rim: 0.8 });
    line(c, 'M36,0 C38,-9 46,-9 46,-1', 0x2a1c18, 5); line(c, 'M36,0 C38,-9 46,-9 46,-1', GOLD, 3);
  }),
  bell: part([-16, -6, 16, 22], (c) => { glow(c, 0, 8, 16, 0xffd060, 0.5); shape(c, oval(0, 17, 2.8), 0xa8742c, { rim: 0.6 }); shape(c, 'M-2,-3 C-2,-5 2,-5 2,-3 C7.4,-1 7,6 8,11 L12,16 C5,18.6 -5,18.6 -12,16 L-8,11 C-7,6 -7.4,-1 -2,-3Z', 0xf0bd52, { rim: 1.7, light: 0.8 }); line(c, 'M-8,11 Q0,14 8,11 M-6.6,3 Q0,5.4 6.6,3', 0xa06a26, 1); }),
};

// --- 砕けた大鐘 ---
const BELL_D = 'M-20,-66 C-10,-71 10,-71 20,-66 C34,-60 40,-46 42,-28 C44,-4 48,20 58,36 C62,44 70,49 74,56 C40,66 -40,66 -74,56 C-70,49 -62,44 -58,36 C-48,20 -44,-4 -42,-28 C-40,-46 -34,-60 -20,-66Z';
const CRACKS = ['M-2,-68 L9,-40 L-7,-14 L11,12 L-3,36 L2,61', 'M-7,-14 L-29,-2 L-34,22 L-59,42', 'M11,12 L31,4 L43,-20'];
const bellBody = (col: number): Draw => (c) => {
  shape(c, BELL_D, col, { rim: 5, ink: 2, light: 0.55, dark: 0.55, grad: [-70, 64] });
  const p = new Path2D(BELL_D);
  c.save(); c.clip(p);
  const g = c.createLinearGradient(-70, 0, 74, 0);
  for (const [t, col2, a] of [[0, 0x2a1830, 0.35], [0.22, 0xfff0c0, 0.5], [0.36, 0xfff0c0, 0.06], [0.72, 0x2a1830, 0.2], [0.92, 0x2a1830, 0.62], [1, 0xffc890, 0.3]] as const) g.addColorStop(t, css(col2, a));
  c.fillStyle = g; c.fillRect(-80, -76, 160, 150);
  // 帯と、鐘のまわりに彫られた紋
  for (const [y, w] of [[-44, 46], [-10, 52], [36, 72]]) { line(c, `M${-w},${y} Q0,${y + 9} ${w},${y}`, dim(col, 0.6), 7); line(c, `M${-w},${y - 1} Q0,${y + 8} ${w},${y - 1}`, lit(col, 0.35), 3.6); line(c, `M${-w},${y - 2} Q0,${y + 7} ${w},${y - 2}`, 0xfff4cc, 0.9, 0.7); }
  for (let i = -3; i <= 3; i++) { crest(c, i * 15, 50 - Math.abs(i) * 1.2, 0.85, dim(col, 0.12)); line(c, `M${i * 11 - 4},${-25 + Math.abs(i) * -0.4} q4,-6 8,0 q-4,6 -8,0`, dim(col, 0.5), 1.1, 0.75); }
  for (let i = 0; i < 16; i++) glow(c, -60 + rand(i + 2) * 120, -60 + rand(i * 3 + 7) * 120, 5 + rand(i * 5) * 9, i % 2 ? 0x5a9a86 : 0x3a2030, 0.35);
  c.restore();
};
const crackArt = (open: boolean): Draw => (c) => {
  c.lineJoin = 'miter';
  for (const d of CRACKS) {
    if (open) { c.save(); c.globalAlpha = 0.5; line(c, d, 0xffb84a, 21); c.restore(); }
    line(c, d, 0x241428, open ? 17 : 8.4); line(c, d, open ? 0xffc258 : 0x7d62ac, open ? 11 : 4.4); line(c, d, open ? 0xfffbe0 : 0xc9b4ee, open ? 5.4 : 1.4);
  }
};
export const BELL_ART: Parts = {
  body: part([-82, -78, 82, 70], bellBody(0xd8a04a)), rage: part([-82, -78, 82, 70], bellBody(0xd07454)),
  crack: part([-82, -78, 82, 74], crackArt(false)), open: part([-82, -78, 82, 74], crackArt(true)),
  loop: part([-28, -30, 28, 14], (c) => { for (const x of [-13, 13]) { line(c, `M${x},10 C${x * 1.9},-8 ${x * 0.9},-20 0,-20`, 0x1e1424, 13); line(c, `M${x},10 C${x * 1.9},-8 ${x * 0.9},-20 0,-20`, 0x9a6c36, 8.4); line(c, `M${x - 1.6},8 C${x * 1.9 - 1.6},-8 ${x * 0.9},-21.6 -1,-21.6`, 0xe8bd74, 1.8, 0.8); } shape(c, rrect(-8, -26, 16, 12, 4), 0xb98a45, { rim: 1.8 }); }),
  tongue: part([-18, -6, 18, 72], (c) => { line(c, 'M0,0 V48', 0x1e1424, 12); line(c, 'M0,0 V48', 0x80593a, 7.4); shape(c, oval(0, 54, 14, 13), 0x8a5f3c, { rim: 2.8 }); }),
  face: part([-13, -15, 13, 15], (c) => { glow(c, 0, 0, 13, 0xf6ead0, 0.55, 15); shape(c, 'M-8,-3 C-8,-11 8,-11 8,-3 C8,5 4,11 0,11.6 C-4,11 -8,5 -8,-3Z', 0xf3e6c8, { rim: 1, ink: 0.4, dark: 0.3 }); c.fillStyle = '#3a2436'; c.fill(oval(-3.4, -2, 1.9, 2.5)); c.fill(oval(3.4, -2, 1.9, 2.5)); line(c, 'M-1.8,6 h3.6', 0x3a2436, 1.6); }),
  cry: part([-13, -15, 13, 15], (c) => { glow(c, 0, 0, 13, 0xffe6d8, 0.8, 15); shape(c, 'M-8,-3 C-8,-11 8,-11 8,-3 C8,6 4,13 0,13.6 C-4,13 -8,6 -8,-3Z', 0xf6e8d4, { rim: 1, ink: 0.4, dark: 0.3 }); c.fillStyle = '#3a2436'; c.fill(oval(-3.4, -3, 2, 3)); c.fill(oval(3.4, -3, 2, 3)); c.fill(oval(0, 6, 2.8, 4.4)); }),
};

// --- 敵の弾と波。中心が原点で、右向き ---
export const SHOTS: Record<string, { r: number; draw: Draw }> = {
  toll: { r: 24, draw: (c) => { glow(c, 0, 0, 23, 0xffb840, 0.8); c.strokeStyle = '#3a2214'; c.lineWidth = 8; c.stroke(oval(0, 0, 10)); c.strokeStyle = css(0xf6b440); c.lineWidth = 5; c.stroke(oval(0, 0, 10)); c.strokeStyle = '#fff2c4'; c.lineWidth = 1.6; c.stroke(oval(-0.6, -0.8, 10)); ember(c, 0, 0, 3, 0xffd060); } },
  note: { r: 24, draw: (c) => { glow(c, 0, 0, 22, 0xff8ab8, 0.75); shape(c, 'M4,-15 C10,-12 15,-9 13,-1 C11,-6 8,-7 6,-7 L6,5 C6,12 -10,14 -10,6 C-10,0 -2,-1 3,1 L3,-16Z', 0xff8fbc, { rim: 1.6, ink: 1.5, light: 0.8 }); c.fillStyle = 'rgba(255,255,255,.8)'; c.fill(oval(-4.6, 3.8, 2.6, 1.4, -0.4)); } },
  arrow: { r: 28, draw: (c) => { glow(c, 12, 0, 13, 0xff9a50, 0.7); line(c, 'M-22,0 H10', 0x2a1c18, 4.6); line(c, 'M-22,0 H10', 0xe6d2a8, 2.4); for (const s of [-1, 1]) shape(c, `M-24,${s * 6} L-19,${s} L-10,${s} L-14,${s * 6}Z`, 0xd8694a, { rim: 0.6, ink: 0.7 }); shape(c, 'M6,-5.6 L21,0 L6,5.6 L9,0Z', 0xffb070, { rim: 1, ink: 1.1 }); } },
  feather: { r: 26, draw: (c) => { glow(c, 4, 0, 20, 0xff8a60, 0.5, 11); shape(c, 'M-20,0 C-10,-9 8,-9 20,0 C8,8 -10,8 -20,0Z', 0xf07a5c, { rim: 1.6, ink: 1.2, light: 0.7 }); line(c, 'M-23,0 H16', 0xfff0dc, 1.5); line(c, 'M-10,-1 l-3,-4 M-4,-1 l-3,-5 M2,-1 l-3,-5 M-10,1 l-3,4 M-4,1 l-3,5 M2,1 l-3,5', 0xa83c34, 0.9, 0.7); } },
  wave: { r: 44, draw: (c) => {
    glow(c, 0, 14, 42, 0xe8b070, 0.35, 26);
    for (const [x, y, r] of [[-30, 14, 6], [-24, 4, 9], [-14, 10, 12], [-2, 12, 12]]) shape(c, oval(x, y, r, r * 0.86), 0xd9bc98, { rim: 1.4, ink: 0.6 });
    shape(c, 'M-20,20 C-14,4 -2,-14 18,-20 C14,-13 17,-9 23,-8 C16,-2 20,8 28,20Z', 0xe6cba4, { rim: 2.4, ink: 1.3, light: 0.8 }); line(c, 'M-8,16 C-4,2 4,-8 13,-13 M5,17 C6,8 9,2 14,-2', 0xa27a54, 1.4, 0.7);
    for (const [x, y] of [[22, -17], [30, -4], [5, -20]]) shape(c, poly([x - 3, y], [x, y - 3], [x + 3, y + 1], [x, y + 3]), 0x9a7a5c, { rim: 0.6, ink: 0.6 });
  } },
};
export const twist: Draw = (c) => { c.strokeStyle = 'rgba(40,70,84,.55)'; c.lineWidth = 7; c.stroke(oval(0, 0, 30, 6)); c.strokeStyle = 'rgba(214,240,238,.95)'; c.lineWidth = 4.4; c.stroke(oval(0, 0, 30, 6)); c.strokeStyle = '#fff'; c.lineWidth = 1.4; c.stroke(new Path2D('M-28,1.6 A30,6 0 0 0 24,3.6')); };
