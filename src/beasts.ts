import { type Ctx, type Parts, css, dim, glow, line, lit, mix, oval, poly, rand, shape, vertical } from './paint';

/** 付け根をぼかして、体になじませる */
export function melt(c: Ctx, from: number, to: number) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = vertical(c, Math.min(from, to), Math.max(from, to), [0, css(0, from < to ? 1 : 0)], [1, css(0, from < to ? 0 : 1)]);
  c.fillRect(-40, Math.min(from, to), 80, Math.abs(to - from));
  c.restore();
}

/** 毛並み。形の中だけに、流れに沿った短い線を重ねる */
export function fur(c: Ctx, d: string, col: number, n: number, [x0, y0, x1, y1]: [number, number, number, number], dx: number, dy: number, seed = 1) {
  c.save();
  c.clip(new Path2D(d));
  for (let i = 0; i < n; i++) {
    const x = x0 + rand(i + seed) * (x1 - x0), y = y0 + rand(i * 3 + seed) * (y1 - y0), k = 0.3 + rand(i + 9) * 0.45;
    line(c, `M${x},${y} q${dx * k * 0.5},${dy * k * 0.2} ${dx * k},${dy * k}`, i % 2 ? lit(col, 0.32) : dim(col, 0.42), 0.75, 0.36);
  }
  c.restore();
}

// --- 霧玉 ---
const mistBody = (col: number) => (c: Ctx) => {
  const d = 'M0,-31 C8,-30 19,-22 20.5,-8 C21,-2 17,0.6 12,0 C8,-0.6 6,1.2 1,0.8 C-5,1.2 -8,-0.8 -12,0.2 C-17,1 -21,-2 -20.5,-8 C-19,-22 -8,-30 0,-31Z';
  shape(c, d, col, { grad: [-32, 6], rim: 2.6, ink: 1, light: 0.7, dark: 0.5 });
  c.save(); c.clip(new Path2D(d));
  glow(c, 4, -8, 19, lit(col, 0.75), 0.55, 11);
  // 中に漂う、霧の渦と泡
  line(c, 'M-15,-11 C-10,-19 0,-20 3,-14 C5,-9 -4,-7 -4,-11', lit(col, 0.6), 1.5, 0.35);
  for (const [x, y, r] of [[-12, -5, 1.8], [-8, -23, 1.4], [14, -5, 1.5], [-3, -4, 1.1]]) { c.strokeStyle = css(0xffffff, 0.5); c.lineWidth = 0.6; c.stroke(oval(x, y, r)); }
  c.restore();
  c.fillStyle = 'rgba(255,255,255,.82)'; c.fill(oval(-9, -21.5, 5, 2.7, -0.7)); c.fill(oval(-14, -14.5, 1.5, 2.2, 0.3));
};
const eyes = (angry: boolean) => (c: Ctx) => {
  for (const [x, k] of [[0, 1], [9.4, 0.88]]) {
    c.fillStyle = '#16202e'; c.fill(angry ? new Path2D(`M${x - 3.3 * k},-3.4 L${x + 3.4 * k},${x ? -4.4 : -0.6} Q${x + 3.2 * k},4 ${x},4 Q${x - 3.4 * k},4 ${x - 3.3 * k},-3.4Z`) : oval(x, 0, 3.1 * k, 4.6 * k));
    if (angry) { glow(c, x, 1, 5, 0xffb04a, 0.9); c.fillStyle = '#ffd884'; c.fill(oval(x, 1.2, 1.5 * k, 1.8 * k)); } else { c.fillStyle = '#fff'; c.fill(oval(x - 0.9, -1.6, 1.15 * k, 1.5 * k)); c.fillStyle = 'rgba(150,220,240,.8)'; c.fill(oval(x + 0.5, 2.1, 1.3 * k, 0.9)); }
  }
  line(c, angry ? 'M2.6,6 l1.6,-1.4 l1.6,1.4 l1.6,-1.4' : 'M3.2,5.2 Q4.8,6.6 6.4,5.2', 0x16202e, 0.95);
};
export const SLIME_ART: Parts = {
  body: { box: [-25, -35, 25, 4], draw: mistBody(0x6d9fbc) },
  rage: { box: [-25, -35, 25, 4], draw: mistBody(0xa87fb4) },
  eyes: { box: [-7, -9, 16, 9], draw: eyes(false) },
  glare: { box: [-7, -9, 16, 9], draw: eyes(true) },
  wisp: { box: [-12, -12, 12, 12], draw: (c) => { glow(c, 0, 0, 12, 0xcfe6ee, 0.85); line(c, 'M-4,3 C-6,-3 2,-6 4,-1 C4,2 0,2 0,0', 0xffffff, 1, 0.5); } },
};

// --- 夜鳴きこうもり ---
const batWing = (col: number) => (c: Ctx) => {
  // 付け根が原点。外へ広がる
  shape(c, 'M-2,-2 C6,-13 16,-17 27,-16 C31,-11 35,-3 36,7 C32,2 28,2 25.6,6 C23,1 18,1.6 15.6,6.6 C12.6,2.4 7,3 3,7 C0,5 -2,2 -2,-2Z', col, { rim: 1.5, grad: [-18, 9] });
  line(c, 'M0,0 C8,-10 16,-14.6 26.6,-15.4 M26.6,-15.4 C29,-8 27,0 25.6,5 M26.6,-15.4 C22,-8 17,-2 15.6,5.4 M26.6,-15.4 C31,-9 34,-2 35.6,6', dim(col, 0.5), 1.4);
  line(c, 'M1,-1.6 C8,-10.6 16,-15.4 26,-16', lit(col, 0.5), 0.7, 0.8);
  shape(c, 'M26,-16 L30,-20 L28.4,-14.6Z', 0xe8dcc8, { rim: 0.4, ink: 0.5 });
};
const batBody = (angry: boolean) => (c: Ctx) => {
  const col = angry ? 0x8a5a8e : 0x5a688e;
  for (const s of [-1, 1]) {
    shape(c, `M${s * 2 + 1},-9 L${s * 8 + 1},-22 L${s * 10 + 1.4},-6Z`, col, { rim: 1.2 });
    shape(c, `M${s * 4 + 1},-9 L${s * 7.6 + 1},-18 L${s * 8.8 + 1},-7Z`, 0xc98a98, { rim: 0.5, ink: 0 });
  }
  const d = 'M0,-11 C7,-11.4 11,-6 11,0 C11,4 9,7 6.4,9 L5,12.4 L2.4,10 L0,13 L-2.6,10 L-5.4,12 L-6.4,9 C-9.6,7 -11,4 -10.6,0 C-10.4,-6 -7,-11 0,-11Z';
  shape(c, d, col, { rim: 1.8, grad: [-13, 13] });
  fur(c, d, col, 34, [-10, -9, 10, 11], -1, 4.4);
  shape(c, 'M1,3 C6,2 9,4 8,7 C5,10 0,10 -3,8 C-4,5 -2,3 1,3Z', lit(col, 0.32), { rim: 0.8, ink: 0 });
  for (const [x, r] of [[0.6, 3.5], [7.2, 2.9]]) {
    if (angry) glow(c, x, -2, 8, 0xffb640, 0.7);
    c.fillStyle = '#17131f'; c.fill(oval(x, -2, r + 0.9)); c.fillStyle = angry ? '#ffcf4e' : '#f6e8b0'; c.fill(oval(x, -2, r));
    c.fillStyle = '#17131f'; c.fill(oval(x + 0.8, -1.8, angry ? 0.75 : 1.5, 2.2)); c.fillStyle = '#fff'; c.fill(oval(x - 0.6, -3.2, 0.9));
  }
  if (angry) line(c, 'M-3.4,-7 L3,-4.6 M10.6,-6.8 L6,-4.6', dim(col, 0.7), 1.6);
  c.fillStyle = '#2a1420'; c.fill(new Path2D(angry ? 'M0,4 Q4.4,2.6 8.4,4 Q8,9.4 4.4,9.4 Q0.6,9.4 0,4Z' : 'M1,4.6 Q4.4,6 7.8,4.6 Q6.6,7 4.4,7 Q2,7 1,4.6Z'));
  c.fillStyle = '#fffaf0'; c.fill(poly([1.4, 4.4], [3.6, 4.6], [2.5, 7.8])); c.fill(poly([5.4, 4.6], [7.4, 4.4], [6.5, 7.6]));
};
export const BAT_ART: Parts = {
  body: { box: [-14, -25, 15, 15], draw: batBody(false) },
  rage: { box: [-14, -25, 15, 15], draw: batBody(true) },
  wing: { box: [-5, -23, 39, 10], draw: batWing(0x47547a) },
  wingRage: { box: [-5, -23, 39, 10], draw: batWing(0x74487a) },
};

// --- 岩牙猪 ---
const boarTorso = (col: number) => (c: Ctx) => {
  // 背のたてがみは、体の奥から逆立つ
  for (let i = 0; i < 11; i++) { const x = -23 + i * 4.2, h = 9 + Math.sin(i * 0.5 + 0.6) * 6 + rand(i) * 4, y = -12.6 - Math.sin((i / 10) * Math.PI) * 3; shape(c, `M${x - 2.6},${y + 6} L${x - 5.6},${y - h} L${x + 4},${y + 5}Z`, dim(col, 0.45), { rim: 0.9, ink: 0.8 }); }
  const d = 'M-25,-4 C-26,-13 -14,-17 -2,-16.6 C10,-17 22,-14 25,-4 C26,5 20,12 8,13 C-4,14 -18,14 -23,8 C-25,5 -25.4,0 -25,-4Z';
  shape(c, d, col, { rim: 2.6, grad: [-18, 15] });
  fur(c, d, col, 90, [-25, -14, 24, 12], -5, 2.6);
  // 体に食いこんだ岩の鎧
  for (const [x, y, w, h] of [[-13, -9, 13, 8], [-1, -11, 13, 7.6], [10, -8.6, 12, 8.4]]) {
    shape(c, `M${x - w / 2},${y + h / 2} L${x - w / 2 + 1},${y - h / 3} L${x - 1},${y - h / 2 - 1.6} L${x + w / 2 - 1},${y - h / 4} L${x + w / 2},${y + h / 2 - 1} L${x},${y + h / 2 + 1.6}Z`, 0x8d8f98, { rim: 1.4, ink: 0.9 });
    line(c, `M${x - 1},${y - h / 2} l1.6,4 l-2,3`, 0x4a4c5a, 0.7, 0.8);
  }
};
const boarHead = (col: number, mood: 'calm' | 'angry' | 'dizzy') => (c: Ctx) => {
  shape(c, 'M-8,-9 L-9,-21 L0,-12Z', dim(col, 0.2), { rim: 1 }); shape(c, 'M-6.6,-11 L-7.4,-17.6 L-2.4,-12Z', 0xc08478, { rim: 0.4, ink: 0 });
  const d = 'M-13,-4 C-13,-12 -4,-15 4,-12 C10,-10 14,-5 19,-3.4 C22,-2 22,5 18.6,6.6 C13,9 8,11.6 0,11 C-8,10.6 -13,5 -13,-4Z';
  shape(c, d, col, { rim: 2, grad: [-15, 13] });
  fur(c, d, col, 40, [-13, -11, 10, 9], -4.6, 2);
  shape(c, 'M16.6,-4.4 C21.6,-5 23,-1 22.8,2 C22.6,5.6 20.6,7.4 17.6,6.8 C15.6,4 15.2,-1.6 16.6,-4.4Z', 0xc98a78, { rim: 1.1 });
  c.fillStyle = '#4a2430'; c.fill(oval(19.4, -0.6, 1, 1.5)); c.fill(oval(20.4, 3.2, 0.9, 1.3));
  line(c, 'M17,7 Q11,8.8 6,6.4', 0x3a1e22, 1.1);
  shape(c, 'M10,8.4 C9,2 12,-6 19,-10.6 C17.4,-4 17.8,2 15.6,8Z', 0xf4e6c4, { rim: 1.3, grad: [-11, 10] });
  shape(c, 'M4.6,8 C4.4,4 6,0 9.6,-3 C9,1 9.6,5 8.4,8.6Z', 0xdccaa2, { rim: 0.8 });
  if (mood === 'dizzy') line(c, 'M1,-6.6 l5,5 m0,-5 l-5,5', 0x2a1820, 1.5);
  else {
    if (mood === 'angry') glow(c, 4, -4, 9, 0xff6a2c, 0.9);
    c.fillStyle = mood === 'angry' ? '#ffc040' : '#2a1820'; c.fill(new Path2D('M1,-5 L7.4,-3 Q6,-0.4 3.4,-1 Q1.4,-1.8 1,-5Z'));
    c.fillStyle = mood === 'angry' ? '#5a1010' : '#fff'; c.fill(oval(mood === 'angry' ? 4.4 : 3, mood === 'angry' ? -2.8 : -3.4, 0.8));
    line(c, 'M-0.6,-7 L8.4,-3.8', dim(col, 0.7), 1.9);
  }
};
const leg = (col: number, L: number, w: number, hoof = 0x2f2630) => (c: Ctx) => {
  shape(c, `M${-w},0 C${-w * 1.1},${L * 0.35} ${-w * 0.5},${L * 0.6} ${-w * 0.55},${L - 2} L${w * 0.6},${L - 2} C${w * 0.7},${L * 0.5} ${w * 1.2},${L * 0.3} ${w},0 C${w * 0.8},-5 ${-w * 0.8},-5 ${-w},0Z`, col, { rim: 1.1 });
  shape(c, `M${-w * 0.7},${L - 3} L${w * 0.75},${L - 3} L${w * 1.05},${L + 1} L${-w * 0.8},${L + 1}Z`, hoof, { rim: 0.7 });
};
const RAGE = 0xa5563c, FUR = 0x7f5a44;
export const BOAR_ART: Parts = {
  torso: { box: [-34, -36, 28, 16], draw: boarTorso(FUR) }, torsoRage: { box: [-34, -36, 28, 16], draw: boarTorso(RAGE) },
  head: { box: [-16, -24, 26, 14], draw: boarHead(lit(FUR, 0.06), 'calm') }, headRage: { box: [-16, -24, 26, 14], draw: boarHead(lit(RAGE, 0.06), 'angry') }, dizzy: { box: [-16, -24, 26, 14], draw: boarHead(lit(FUR, 0.06), 'dizzy') },
  leg: { box: [-8, -6, 9, 14], draw: leg(0x6b4836, 11, 4.4) }, legB: { box: [-8, -6, 9, 14], draw: leg(0x452f2c, 11, 4.2) },
  tail: { box: [-10, -8, 3, 10], draw: (c) => { line(c, 'M0,0 C-5,-1 -8,2 -6,6', 0x4a3026, 1.8); shape(c, 'M-6.6,4 L-3.8,5 L-6,9.6Z', 0x3a2622, { rim: 0.3, ink: 0.4 }); } },
};

// --- 大鹿ヴォルン ---
const HIDE = 0x8b5a3e, PALE = 0xd8b48c;
const antler = (col: number) => (c: Ctx) => {
  // 原点は頭の付け根。枝分かれした大きな角に、苔が垂れる
  const beam = 'M0,2 C-7,-8 -13,-18 -11,-31 C-9,-43 -2,-50 -4,-64';
  const tines: [string, number][] = [['M-6,-9 C2,-14 9,-18 13,-28', 3.6], ['M-11,-24 C-20,-27 -29,-32 -33,-45', 4], ['M-21,-29.6 C-24,-34 -23,-39 -24,-43', 2.6], ['M-9.6,-38 C-1,-42 9,-46 14,-59', 3.6], ['M-4.6,-52 C-10,-56 -15,-60 -17,-68', 3]];
  c.lineCap = 'round';
  for (const pass of [0, 1, 2]) for (const [d, w] of [[beam, 6], ...tines] as [string, number][]) {
    c.save();
    if (pass === 2) c.translate(-w * 0.18, -w * 0.12);
    line(c, d, pass === 0 ? dim(col, 0.8) : pass === 1 ? col : lit(col, 0.5), pass === 0 ? w + 2 : pass === 1 ? w : w * 0.28, pass === 2 ? 0.8 : 1);
    c.restore();
  }
  for (const [x, y, l] of [[-9, -20, 8], [-22, -31, 11], [-3, -44, 7], [7, -47, 9], [4, -17, 6]]) {
    line(c, `M${x},${y} q-1.6,${l * 0.5} 0.4,${l}`, 0x5c7a48, 1.4);
    for (let k = 1; k <= 3; k++) { c.fillStyle = css(k % 2 ? 0x7fa35a : 0x5c7a48); c.fill(oval(x + (k % 2 ? 1.4 : -1.4), y + (l * k) / 3.2, 1.7, 1.1, k)); }
  }
};
const stagHead = (mood: 'calm' | 'angry' | 'shut' | 'dizzy') => (c: Ctx) => {
  // 原点は後頭部
  shape(c, 'M-2,-1 C-9,-8 -19,-9 -24,-5 C-19,0 -10,5 -2,4Z', HIDE, { rim: 1.4 });
  shape(c, 'M-5,0 C-10,-4.6 -16,-5.6 -20,-4.4 C-15,-0.6 -10,2 -5,2.6Z', PALE, { rim: 0.6, ink: 0 });
  const d = 'M-6,-6 C0,-12 10,-11 16,-6 C23,-1 31,2 35,5 C38.4,8 37,14 32,15 C24,17 14,16 5,14 C-4,12 -10,3 -6,-6Z';
  shape(c, d, HIDE, { rim: 2.4, grad: [-12, 18] });
  fur(c, d, HIDE, 40, [-6, -9, 26, 12], -5, -1.4);
  shape(c, 'M24,7 C29,3 35,4 36.6,8 C38,13 33,15.4 28,15 C23,14.6 21,10 24,7Z', PALE, { rim: 1.1, ink: 0.4 });
  shape(c, 'M31.6,3.4 C36,3.6 38,7 36.4,9 C34,10 31,7.4 31.6,3.4Z', 0x2f2028, { rim: 0.8, ink: 0.5 });
  line(c, 'M35,12 Q28,13.6 23.6,11.4', 0x4a2a24, 1.1);
  shape(c, 'M7,-9 C14,-7 22,-1.4 27,2.4 C20,2 10,-1 5,-5Z', lit(HIDE, 0.18), { rim: 0.6, ink: 0 });
  if (mood === 'dizzy') line(c, 'M8,-4 l6,6 m0,-6 l-6,6', 0x26161c, 1.9);
  else if (mood === 'shut') line(c, 'M7,0 Q11,3 15,0.6', 0x26161c, 1.8);
  else {
    if (mood === 'angry') glow(c, 11.4, -0.4, 14, 0xff5a34, 1);
    c.fillStyle = mood === 'angry' ? '#ffcf70' : '#26161c'; c.fill(new Path2D('M6.6,-2.6 Q11,-4 16,0.6 Q12,3.4 8.6,1.8Z'));
    c.fillStyle = mood === 'angry' ? '#7a1010' : '#ffffff'; c.fill(oval(mood === 'angry' ? 11.4 : 10, mood === 'angry' ? -0.4 : -1.2, 1.2));
    line(c, 'M5,-5.6 Q11,-6 18,-0.6', dim(HIDE, 0.7), 2.2);
  }
};
export const STAG_ART: Parts = {
  torso: { box: [-56, -34, 56, 38], draw: (c) => {
    shape(c, 'M-44,-12 C-52,-17 -56,-10 -53,-2 C-50,1 -46,0 -43,-3Z', PALE, { rim: 1.4 });
    const d = 'M-46,-4 C-48,-18 -34,-25 -18,-23 C-2,-21 10,-24 24,-27 C40,-29 50,-16 48,0 C46,15 36,24 22,23 C8,21 -4,17 -18,20 C-34,23 -45,12 -46,-4Z';
    shape(c, d, HIDE, { rim: 3.4, grad: [-30, 28] });
    fur(c, d, HIDE, 150, [-46, -22, 46, 20], -8, 2.4);
    c.save(); c.clip(new Path2D(d)); glow(c, 0, 26, 52, PALE, 0.8, 14);
    for (const [x, y, r] of [[-26, -12, 2.6], [-16, -15, 2.2], [-20, -6, 2], [-6, -13, 2.4], [-10, -4, 1.9], [4, -8, 2.2], [-32, -4, 2.2], [14, -14, 2]]) { c.fillStyle = css(lit(PALE, 0.4), 0.75); c.fill(oval(x, y, r, r * 0.8)); }
    c.restore();
    // 肩のたてがみ
    shape(c, 'M22,-27 C34,-31 48,-22 50,-8 C52,4 46,16 40,24 L37,15 L32,22 L30,12 L24,17 C24,8 20,2 20,-8 C19,-16 18,-22 22,-27Z', mix(PALE, HIDE, 0.32), { rim: 2.2, grad: [-30, 26] });
    line(c, 'M28,-20 Q32,-6 31,8 M36,-20 Q42,-6 39,12 M44,-14 Q47,-2 44,8', dim(PALE, 0.42), 0.9, 0.6);
  } },
  neck: { box: [-22, -54, 22, 10], draw: (c) => {
    // 原点は胸。上へ伸びる長さ 44
    const d = 'M-16,4 C-15,-16 -11,-34 -7,-48 L8,-46 C12,-36 15,-18 16,4 C8,9 -8,9 -16,4Z';
    shape(c, d, HIDE, { rim: 2.4 });
    fur(c, d, HIDE, 60, [-15, -46, 15, 4], -2, 7);
    shape(c, 'M4,-42 C10,-34 16,-18 17,2 L12,9 L10,1 L5,8 L4,-2 L0,4 C1,-12 1,-28 4,-42Z', mix(PALE, HIDE, 0.18), { rim: 1.6, ink: 0.5 });
    melt(c, 10, -7);
  } },
  head: { box: [-27, -15, 41, 19], draw: stagHead('calm') }, rage: { box: [-27, -15, 41, 19], draw: stagHead('angry') }, shut: { box: [-27, -15, 41, 19], draw: stagHead('shut') }, dizzy: { box: [-27, -15, 41, 19], draw: stagHead('dizzy') },
  antler: { box: [-40, -73, 20, 6], draw: antler(0xe6d0a4) }, antlerB: { box: [-40, -73, 20, 6], draw: antler(0xa58c6c) },
  thigh: { box: [-13, -12, 13, 26], draw: (c) => { shape(c, 'M-9,-7 C-11,4 -6.6,13 -5,20 C-5,25.4 5,25.4 5,20 C6.6,13 11,4 9,-7 C5,-11 -5,-11 -9,-7Z', HIDE, { rim: 1.8 }); melt(c, -12, 2); } },
  thighB: { box: [-13, -12, 13, 26], draw: (c) => { shape(c, 'M-9,-7 C-11,4 -6.6,13 -5,20 C-5,25.4 5,25.4 5,20 C6.6,13 11,4 9,-7 C5,-11 -5,-11 -9,-7Z', dim(HIDE, 0.36), { rim: 1.4 }); melt(c, -12, 2); } },
  shin: { box: [-9, -7, 11, 28], draw: leg(lit(HIDE, 0.05), 22, 4.6) }, shinB: { box: [-9, -7, 11, 28], draw: leg(dim(HIDE, 0.4), 22, 4.4, 0x1c1620) },
  shard: { box: [-24, -24, 24, 24], draw: (c) => {
    glow(c, 0, 0, 24, 0xffc040, 0.75);
    shape(c, 'M-10,9 L-7,-10 C-3,-15 5,-14 9,-9 L6,-2 L9,4 L6,12 L0,8 L-5,13Z', 0xf0b23e, { rim: 2, ink: 1.1, light: 0.8 });
    line(c, 'M-6,-3 Q1,-7 6,-4 M-8,5 Q-1,1 6,3', 0x9a6420, 1); line(c, 'M-5,-9 L-7,5', 0xfff6d0, 1.6, 0.8);
  } },
};
