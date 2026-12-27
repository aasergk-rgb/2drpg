import Phaser from 'phaser';
import type { Grid, Theme } from './areas';
import { TILE, VIEW_H, VIEW_W } from './config';
import { foliage, kindOf } from './ground';
import { type Ctx, css, dim, glow, line, lit, mix, oval, poly, rand, rrect, vertical } from './paint';

export const luma = (c: number) => (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255;
/** 太陽や月の、画面の中の位置 */
export const SUN = { x: 690, y: 176 };

/** 入道雲。下が平らで、上に丸い房が重なる */
export function cloud(c: Ctx, x: number, y: number, s: number, light: number, shade: number, seed: number, alpha = 1) {
  const n = 7, lobes = Array.from({ length: n }, (_, i) => {
    // いちばん高い房は、雲ごとに左右へずれる
    const u = i / (n - 1) - 0.5, peak = (rand(seed * 3) - 0.5) * 0.6, r = s * Math.max(0.27, 0.74 - Math.abs(u - peak) * 0.95 + (rand(seed + i) - 0.5) * 0.24);
    return [x + u * s * (2 + rand(seed + 8) * 0.7), y - r * (0.4 + rand(seed + i * 5) * 0.4), r] as const;
  }), p = new Path2D();
  for (const [lx, ly, r] of lobes) { p.moveTo(lx + r, ly); p.arc(lx, ly, r, 0, Math.PI * 2); }
  c.save();
  c.globalAlpha = alpha;
  c.beginPath(); c.rect(x - s * 3, y - s * 3, s * 6, s * 3); c.clip();
  c.fillStyle = css(shade); c.fill(p);
  c.clip(p);
  for (const [lx, ly, r] of lobes) {
    c.fillStyle = css(mix(shade, light, 0.55)); c.fill(oval(lx - r * 0.06, ly - r * 0.16, r * 0.92));
    c.fillStyle = css(light); c.fill(oval(lx - r * 0.14, ly - r * 0.34, r * 0.78, r * 0.7));
  }
  c.fillStyle = vertical(c, y - s * 0.5, y, [0, css(shade, 0)], [1, css(shade, 0.75)]); c.fillRect(x - s * 3, y - s * 0.5, s * 6, s);
  c.restore();
}

/** 空。光のにじみ、雲、星 */
export function paintSky(c: Ctx, theme: Theme) {
  const W = VIEW_W + 120, H = VIEW_H + 120, [top, low] = theme.sky, sx = SUN.x + 60, sy = SUN.y + 60, dark = luma(top) < 0.24;
  c.fillStyle = vertical(c, 0, H, [0, css(dim(top, 0.12))], [0.3, css(top)], [0.68, css(low)], [1, css(mix(low, theme.sun, 0.25))]);
  c.fillRect(0, 0, W, H);
  if (theme.dark && theme.dark > 0.3) return;
  if (dark) for (let i = 0; i < 130; i++) {
    const x = rand(i) * W, y = rand(i + 400) ** 1.5 * H * 0.6, r = 0.4 + rand(i + 9) ** 4 * 1.4;
    c.fillStyle = css(0xfff8e8, 0.25 + rand(i + 77) * 0.6);
    c.fill(oval(x, y, r));
    if (r > 1.2) glow(c, x, y, 7, 0xdfe8ff, 0.4);
  }
  glow(c, sx, sy, 620, theme.sun, 0.3, 430);
  glow(c, sx, sy, 290, theme.sun, 0.52);
  // 雲。ふっくらした形に、上から光が当たる
  for (let i = 0; i < 12; i++) {
    const low1 = i < 6, x = ((i * 0.618) % 1) * (W + 160) - 80, y = low1 ? 330 + rand(i * 5) * 90 : (x < 420 ? 190 : 110) + rand(i * 7) * 170, near = Math.max(0, 1 - Math.hypot(x - sx, y - sy) / 560);
    cloud(c, x, y, low1 ? 80 + rand(i) * 54 : 24 + rand(i * 3) * 46, mix(mix(low, 0xffffff, dark ? 0.3 : 0.72), theme.sun, near * 0.6), mix(mix(top, low, 0.62), 0xffffff, dark ? 0.04 : 0.2), i + 3, dark ? 0.62 : 0.94);
  }
  const moon = dark || theme.sun === 0xe8eef0;
  glow(c, sx, sy, 92, theme.sun, 0.9);
  c.save();
  c.shadowColor = css(theme.sun);
  c.shadowBlur = 26;
  c.fillStyle = css(mix(theme.sun, 0xffffff, 0.55));
  c.fill(oval(sx, sy, moon ? 38 : 34));
  c.restore();
  if (moon) for (const [x, y, r] of [[-12, -8, 9], [9, 6, 12], [-6, 16, 6], [16, -14, 5]]) glow(c, sx + x, sy + y, r, dim(theme.sun, 0.35), 0.3);
}

/** 遠い山なみと、旅の目当ての大鐘楼 */
export function paintFar(c: Ctx, theme: Theme, W: number) {
  const range = (base: number, amp: number, seed: number, col: number, snow: boolean) => {
    const at = (x: number) => base - amp * (0.5 * Math.abs(Math.sin(x / 190 + seed)) + 0.3 * Math.abs(Math.sin(x / 83 + seed * 2.3)) + 0.12 * Math.abs(Math.sin(x / 31 + seed * 5)) + 0.05 * rand(Math.round(x / 9) + seed));
    const p = new Path2D();
    p.moveTo(-10, 720);
    for (let x = -10; x <= W + 10; x += 9) p.lineTo(x, at(x));
    p.lineTo(W + 10, 720);
    p.closePath();
    c.fillStyle = vertical(c, base - amp, base + 90, [0, css(lit(col, 0.16))], [0.5, css(col)], [1, css(mix(col, theme.sky[1], 0.75))]);
    c.fill(p);
    c.save();
    c.clip(p);
    // 日の当たる斜面
    for (let x = 0; x < W; x += 27) {
      const y = at(x), r = rand(x + seed);
      c.fillStyle = css(mix(theme.sky[1], theme.sun, 0.6), 0.16 + r * 0.16);
      c.fill(poly([x, y], [x + 30 + r * 40, y + 40 + r * 90], [x + 8, y + 70 + r * 70]));
      if (snow && y < base - amp * 0.62) { c.fillStyle = css(mix(0xffffff, theme.sky[1], 0.35), 0.5); c.fill(poly([x - 12, y + 10], [x, y - 4], [x + 14, y + 12], [x + 6, y + 17], [x, y + 10], [x - 6, y + 18])); }
    }
    c.restore();
  };
  range(430, 270, 1.4, mix(theme.far, theme.sky[1], 0.42), true);
  // 大鐘楼
  const t = dim(theme.far, 0.16), x = 828, hi = lit(t, 0.2);
  glow(c, x, 180, 130, theme.sun, 0.35, 170);
  const body = (px: number, y: number, w: number, h: number) => {
    const g = c.createLinearGradient(px, 0, px + w, 0);
    g.addColorStop(0, css(hi)); g.addColorStop(0.35, css(t)); g.addColorStop(1, css(dim(t, 0.22)));
    c.fillStyle = g; c.fillRect(px, y, w, h);
  };
  body(x - 48, 330, 96, 260); body(x - 34, 268, 68, 80); body(x - 22, 150, 44, 200); body(x - 27, 206, 54, 6); body(x - 27, 262, 54, 6);
  body(x - 56, 300, 13, 160); body(x + 43, 300, 13, 160);
  c.fillStyle = css(t);
  for (const [sx, sy, w, h] of [[x, 154, 30, 82], [x - 49.5, 302, 10, 44], [x + 49.5, 302, 10, 44]]) c.fill(new Path2D(`M${sx - w},${sy} Q${sx - w * 0.28},${sy - h * 0.35} ${sx},${sy - h} Q${sx + w * 0.28},${sy - h * 0.35} ${sx + w},${sy}Z`));
  line(c, `M${x},72 v-20 M${x - 5},60 h10`, t, 2);
  glow(c, x, 183, 40, mix(theme.sun, 0xffc060, 0.5), 0.9);
  c.fillStyle = css(mix(theme.sun, 0xffd890, 0.6));
  c.fill(new Path2D(`M${x - 11},202 v-24 q11,-17 22,0 v24Z`));
  c.fillStyle = css(dim(t, 0.2)); c.fill(new Path2D(`M${x - 2.6},177 h5.2 q0.6,9 5,15 h-15.4 q4.4,-6 5.2,-15Z`));
  for (const wy of [232, 290, 316]) { c.fillStyle = css(0xffd890, 0.75); c.fill(rrect(x - 2, wy, 4, 9, 2)); }
  range(478, 150, 4.1, theme.far, false);
  for (let i = 0; i < 11; i++) glow(c, i * 150, 474 + rand(i) * 20, 170, mix(theme.sky[1], 0xffffff, 0.2), 0.4, 46);
}

/** 針葉樹。ふっくらした枝が段に重なり、左上から光を受ける */
function conifer(c: Ctx, x: number, base: number, h: number, col: number, seed: number, haze: number) {
  const w = h * (0.25 + rand(seed) * 0.06), n = Math.round(4 + h / 90), top = base - h, trunk = mix(0x7a5238, col, 0.45);
  c.fillStyle = css(dim(trunk, 0.15)); c.fill(rrect(x - h * 0.026, base - h * 0.3, h * 0.052, h * 0.34, 2));
  for (let i = n - 1; i >= 0; i--) {
    const t = (i + 1) / n, y0 = top + h * 0.86 * (i / n) * 0.92, y1 = top + h * 0.86 * t + h * 0.03, r = w * (0.2 + t * 0.8), k = mix(col, haze, (i / n) * 0.22);
    const lobes = 5 + (i > 1 ? 2 : 0), lean = (rand(seed + i) - 0.5) * r * 0.12;
    const skirt = (dy: number, g: number) => {
      const p = new Path2D(), R = r * g;
      p.moveTo(x, y0 + dy);
      p.quadraticCurveTo(x + R * 0.36, y0 + (y1 - y0) * 0.55 + dy, x + R + lean, y1 - h * 0.012 + dy);
      for (let q = 0; q < lobes; q++) {
        const a = 1 - (q / lobes) * 2, b = 1 - ((q + 1) / lobes) * 2, sag = (1 - ((a + b) / 2) ** 2) * h * 0.022;
        p.quadraticCurveTo(x + R * (a + b) * 0.5 + lean, y1 + h * 0.05 + sag + rand(seed + i * 7 + q) * h * 0.012 + dy, x + R * b + lean, y1 - h * 0.012 + sag + dy);
      }
      p.quadraticCurveTo(x - R * 0.36, y0 + (y1 - y0) * 0.55 + dy, x, y0 + dy);
      return p;
    };
    c.fillStyle = css(dim(k, 0.36), 0.55); c.fill(skirt(h * 0.022, 0.96));
    const p = skirt(0, 1);
    c.fillStyle = vertical(c, y0, y1 + h * 0.05, [0, css(lit(k, 0.12))], [0.55, css(k)], [1, css(dim(k, 0.2))]);
    c.fill(p);
    c.save();
    c.clip(p);
    c.fillStyle = css(lit(k, 0.34), 0.62);
    c.fill(new Path2D(`M${x - r * 1.2},${y1 + h * 0.03} Q${x - r * 0.42},${y1 - h * 0.02} ${x - r * 0.06},${y0 - 4} L${x - r * 1.4},${y0 - 4}Z`));
    c.fillStyle = css(dim(k, 0.3), 0.4);
    c.fill(new Path2D(`M${x + r * 1.2},${y1 + h * 0.08} L${x + r * 0.24},${y1 + h * 0.08} Q${x + r * 0.42},${y1 - h * 0.04} ${x + r * 0.12},${y0} L${x + r * 1.2},${y0}Z`));
    c.restore();
  }
}
/** 丸い葉の茂った木 */
function broad(c: Ctx, x: number, base: number, h: number, col: number, seed: number) {
  const trunk = mix(0x8a5c3c, col, 0.35), w = h * 0.05;
  c.fillStyle = css(trunk); c.fill(new Path2D(`M${x - w * 1.7},${base + 6} Q${x - w * 0.7},${base - h * 0.2} ${x - w * 0.7},${base - h * 0.6} H${x + w * 0.7} Q${x + w * 0.7},${base - h * 0.2} ${x + w * 1.7},${base + 6}Z`));
  c.fillStyle = css(lit(trunk, 0.25), 0.7); c.fill(rrect(x - w * 0.5, base - h * 0.55, w * 0.4, h * 0.5, 2));
  for (const [dx, dy, r] of [[-0.2, 0.5, 0.17], [0.2, 0.5, 0.17], [-0.12, 0.66, 0.2], [0.14, 0.68, 0.19], [0, 0.82, 0.19]]) foliage(c, x + dx * h, base - dy * h, r * h, col, seed + dx * 9);
}
/** 天まで伸びる大木 */
function giant(c: Ctx, x: number, base: number, w: number, col: number, leaf: number, seed: number) {
  const p = new Path2D(`M${x - w * 1.9},${base + 30} C${x - w},${base - 20} ${x - w * 0.62},${base - 100} ${x - w * 0.5},${base - 260} L${x - w * 0.42},-10 L${x + w * 0.4},-10 L${x + w * 0.5},${base - 260} C${x + w * 0.6},${base - 100} ${x + w},${base - 16} ${x + w * 1.8},${base + 30}Z`);
  for (const [d, y, L] of [[-1, 0.42, 150], [1, 0.3, 170], [1, 0.62, 90]] as const) {
    const by = base * y + rand(seed + y) * 60;
    line(c, `M${x + d * w * 0.3},${by + 34} q${d * L * 0.4},${-14} ${d * L},${-60}`, dim(col, 0.08), w * 0.3);
    for (let k = 0; k < 10; k++) foliage(c, x + d * (L * 0.5 + rand(seed + k) * L * 0.8), by - 44 + (rand(seed + k * 3) - 0.5) * 62, 20 + rand(k + seed) * 24, leaf, seed + k);
  }
  const g = c.createLinearGradient(x - w * 0.7, 0, x + w * 0.7, 0);
  g.addColorStop(0, css(dim(col, 0.25))); g.addColorStop(0.3, css(lit(col, 0.12))); g.addColorStop(1, css(dim(col, 0.4)));
  c.fillStyle = g;
  c.fill(p);
  c.save();
  c.clip(p);
  c.fillStyle = css(lit(col, 0.3), 0.55); c.fillRect(x - w * 0.4, -10, w * 0.16, base * 0.93);
  for (let i = 0; i < 16; i++) { const lx = x + (rand(seed + i) - 0.5) * w * 1.1, y = rand(seed + i * 3) * base; line(c, `M${lx},${y} q${(rand(i) - 0.5) * 12},50 0,${70 + rand(i) * 90}`, dim(col, 0.4), 2 + rand(i + 2) * 3, 0.45); }
  c.restore();
}
function bush(c: Ctx, x: number, y: number, r: number, col: number, seed: number) {
  for (let k = 0; k < 7; k++) foliage(c, x + (rand(seed + k) - 0.5) * r * 2.4, y - rand(seed + k * 3) * r * 0.5, r * (0.45 + rand(k + seed) * 0.35), col, seed + k);
}

export type Woods = 'pine' | 'deep' | 'canopy';
export const woodsOf = (t: Theme): Woods => (t.sun === 0xffecc0 || t.sun === 0xe9f5cf ? 'deep' : t.sun === 0xfff0c0 ? 'canopy' : 'pine');

/** 森の1層。n は 0 が奥、1 が手前。y0 は、上へ継ぎ足した高さ */
export function paintWoods(c: Ctx, theme: Theme, n: number, x0: number, x1: number, y0: number) {
  const woods = woodsOf(theme), col = n ? theme.near : theme.mid, base = (n ? 505 : 462) + y0, fog = mix(theme.sky[1], theme.far, 0.45);
  const across = (step: number, pad: number, f: (x: number, i: number) => void) => { for (let i = Math.floor((x0 - pad) / step); i * step < x1 + pad; i++) f(i * step, i); };
  const leaf = mix(col, theme.grass, 0.2);
  if (n === 0) across(46, 90, (x, i) => conifer(c, x + rand(i) * 30, base - 14, 130 + rand(i * 3) * 90, mix(col, fog, 0.48), i + 500, fog));
  if (woods === 'canopy') across(n ? 150 : 105, 200, (x, i) => {
    const h = (n ? 150 : 200) + rand(i * 7) * 130, tx = x + rand(i) * 60;
    line(c, `M${tx},${base + 40} q${rand(i) * 20 - 10},${-h / 2} 0,${-h}`, dim(col, 0.35), n ? 17 : 11);
    for (let k = 0; k < 15; k++) foliage(c, tx + (rand(i * 9 + k) - 0.5) * 150, base - h + (rand(i + k * 5) - 0.5) * 96, 25 + rand(k + i) * 25, leaf, i + k * 2);
  });
  else across(n ? 138 : 92, 160, (x, i) => {
    const tx = x + rand(i + n * 40) * 56, h = (n ? 230 : 205) + rand(i * 2 + n * 9) * 140, k = mix(col, fog, rand(i + 7) * 0.14);
    if (rand(i * 5 + n * 3) > 0.7) broad(c, tx, base + 34, h * 0.82, ((col >> 16) & 255) > ((col >> 8) & 255) ? mix(col, 0xf08a5c, n ? 0.3 : 0.42) : mix(leaf, theme.grass, 0.2), i * 3 + n);
    else conifer(c, tx, base + 34, h, k, i * 3 + n * 71, fog);
  });
  if (woods === 'deep' && n) across(390, 320, (x, i) => giant(c, x + 120 + rand(i + 3) * 150, base + 20, 52 + rand(i) * 28, dim(col, 0.14), leaf, i * 11));
  across(n ? 74 : 62, 120, (x, i) => bush(c, x + rand(i + 1) * 40, base + 36, 30 + rand(i + 2) * 22, mix(leaf, dim(col, 0.2), 0.3), i * 5 + n));
  c.fillStyle = css(dim(leaf, 0.22));
  c.fillRect(x0, base + 34, x1 - x0, 400);
}

/** 沈んだ都や王都の家並み。丸みのある屋根と、灯りの残る窓 */
export function paintCity(c: Ctx, theme: Theme, n: number, x0: number, x1: number) {
  const col = n ? theme.near : theme.mid, step = n ? 172 : 122, seed = n ? 47 : 11, dusk = luma(theme.sky[1]) < 0.62;
  c.fillStyle = css(dim(col, 0.1)); c.fillRect(x0, 610, x1 - x0, 110);
  for (let i = Math.floor((x0 - 260) / step); i * step < x1 + 260; i++) {
    const x = i * step + rand(i + seed) * 50, w = 74 + rand(i * 3 + seed) * 52, h = 150 + rand(i * 2 + seed) * 220, top = 660 - h, kind = Math.floor(rand(i * 7 + seed) * 4);
    const k = mix(col, theme.stone, 0.12 + rand(i * 9) * 0.16), roofC = mix([0x4f86b8, 0xb8604c, 0x5a9a8c, 0x8a6ab0][Math.floor(rand(i * 5 + seed) * 4)], col, n ? 0.5 : 0.62);
    c.save();
    c.translate(x, top);
    c.rotate((rand(i * 5 + seed) - 0.5) * (theme.lean ?? 0));
    // 壁。左から光が当たる
    const g = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, css(lit(k, 0.26))); g.addColorStop(0.22, css(k)); g.addColorStop(1, css(dim(k, 0.2)));
    c.fillStyle = g; c.fillRect(-w / 2, 0, w, h + 90);
    c.fillStyle = css(dim(k, 0.24), 0.8); c.fillRect(-w / 2, 0, w, 9);
    c.fillStyle = css(lit(k, 0.3), 0.7); c.fillRect(-w / 2 - 4, 26, w + 8, 5); c.fillStyle = css(dim(k, 0.3), 0.5); c.fillRect(-w / 2, 31, w, 4);
    for (let b = 0; b < 9; b++) { c.fillStyle = css(b % 2 ? lit(k, 0.2) : dim(k, 0.2), 0.4); c.fill(rrect(-w / 2 + 6 + rand(i + b * 3) * (w - 30), 46 + rand(i * 3 + b) * h, 13 + rand(b) * 8, 6, 2)); }
    // 屋根
    const R = w * 0.62, up = kind === 0 ? 84 : kind === 1 ? 56 : kind === 2 ? 62 : 0;
    const cap = kind === 1 ? new Path2D(`M${-w * 0.52},3 C${-w * 0.62},${-up * 0.7} ${-w * 0.2},${-up} 0,${-up - 10} C${w * 0.2},${-up} ${w * 0.62},${-up * 0.7} ${w * 0.52},3Z`) : new Path2D(`M${-R},5 Q${-R * 0.34},${-up * 0.32} 0,${-up} Q${R * 0.34},${-up * 0.32} ${R},5 Q0,12 ${-R},5Z`);
    if (kind < 3) {
      c.fillStyle = vertical(c, -up, 6, [0, css(lit(roofC, 0.2))], [1, css(dim(roofC, 0.12))]); c.fill(cap);
      c.save(); c.clip(cap);
      c.fillStyle = css(lit(roofC, 0.45), 0.5); c.fill(new Path2D(`M${-R},8 Q${-R * 0.3},${-up * 0.3} 0,${-up - 10} Q${-R * 0.1},${-up * 0.2} ${-R * 0.3},8Z`));
      for (let q = 1; q < 6; q++) line(c, `M${-R},${-up + q * (up / 5.4)} Q0,${-up + q * (up / 5.4) + 8} ${R},${-up + q * (up / 5.4)}`, dim(roofC, 0.34), 1.4, 0.45);
      c.restore();
      line(c, `M0,${-up - (kind === 1 ? 8 : 0)} v-16`, dim(roofC, 0.2), 2.4); c.fillStyle = css(mix(0xf0c464, col, 0.25)); c.fill(oval(0, -up - (kind === 1 ? 26 : 18), 3.4));
    } else { c.fillStyle = css(lit(k, 0.08)); for (let q = 0; q < 4; q++) c.fill(rrect(-w / 2 + q * (w / 3.6), -14, w / 6, 18, 2)); }
    // 窓
    for (let r = 0; r * 48 < h - 50; r++) for (const side of [-0.24, 0.24]) {
      const wx = side * w, wy = 52 + r * 48, on = dusk && rand(i * 13 + r * 3 + side * 7) > 0.45, p = new Path2D(`M${wx - 7},${wy + 20} v-16 a7,7 0 0 1 14,0 v16Z`);
      if (on) glow(c, wx, wy + 9, 24, 0xffc060, 0.35);
      c.fillStyle = on ? css(mix(0xffd27a, col, 0.12)) : css(dim(k, 0.42)); c.fill(p);
      c.fillStyle = css(lit(k, 0.3), 0.8); c.fill(rrect(wx - 9, wy + 20, 18, 3, 1));
    }
    c.restore();
  }
}

/** 断崖の岩の柱。上に草が生え、面ごとに明るさが変わる */
export function paintCrags(c: Ctx, theme: Theme, n: number, x0: number, x1: number) {
  const col = n ? theme.near : theme.mid, step = n ? 224 : 163, seed = n ? 47 : 11, green = mix(theme.grass, col, 0.42);
  for (let i = Math.floor((x0 - 240) / step); i * step < x1 + 240; i++) {
    const x = i * step + rand(i + seed) * 70, h = 190 + rand(i * 2 + seed) * 210, w = 62 + rand(i * 3 + seed) * 46, top = 660 - h;
    const p = new Path2D(`M${x - w},730 C${x - w * 0.86},${top + h * 0.6} ${x - w * 0.98},${top + 90} ${x - w * 0.74},${top + 30} Q${x - w * 0.6},${top - 2} ${x - w * 0.2},${top - 4} Q${x + w * 0.3},${top - 2} ${x + w * 0.56},${top + 24} C${x + w * 0.9},${top + 80} ${x + w * 0.7},${top + h * 0.5} ${x + w},730Z`);
    const g = c.createLinearGradient(x - w, 0, x + w, 0);
    g.addColorStop(0, css(lit(col, 0.3))); g.addColorStop(0.4, css(lit(col, 0.06))); g.addColorStop(1, css(dim(col, 0.22)));
    c.fillStyle = g; c.fill(p);
    c.save(); c.clip(p);
    for (let q = 0; q < 7; q++) {
      const y = top + 50 + q * h * 0.15, sx = x - w * 0.9 + rand(i + q * 3) * w * 1.3, l = 24 + rand(i * 3 + q) * 34;
      c.fillStyle = css(lit(col, 0.42), 0.42); c.fill(new Path2D(`M${sx},${y} l${l},-9 l9,15 l${-l * 0.7},${28 + l * 0.6} l${-l * 0.4},-14Z`));
      c.fillStyle = css(dim(col, 0.3), 0.34); c.fill(new Path2D(`M${sx + l + 9},${y + 6} l14,24 l${-l * 0.6},44 l${-l * 0.36},-24Z`));
    }
    line(c, `M${x + w * 0.1},${top + 24} q12,60 -6,110 t10,150`, dim(col, 0.36), 3, 0.4);
    c.restore();
    // 頂の草
    const L = x - w * 0.8, W = w * 1.42, m = 7;
    let d = `M${L},${top + 26} Q${x - w * 0.6},${top - 14} ${x - w * 0.16},${top - 13} Q${x + w * 0.4},${top - 11} ${L + W},${top + 26}`;
    for (let q = m; q > 0; q--) { const a = L + (W * q) / m, b = L + (W * (q - 1)) / m, y = top + 26 - Math.sin(((q - 1) / m) * Math.PI) * 14; d += ` Q${(a + b) / 2},${top + 36 + rand(i + q) * 16} ${b},${y}`; }
    c.fillStyle = vertical(c, top - 12, top + 40, [0, css(lit(green, 0.3))], [0.5, css(green)], [1, css(dim(green, 0.24))]);
    c.fill(new Path2D(d + 'Z'));
    if (rand(i * 11 + seed) > 0.45) conifer(c, x - w * 0.2, top - 4, 70 + rand(i) * 46, mix(theme.near, green, 0.4), i, theme.sky[1]);
  }
}

/** 塔の中。大きな真鍮の歯車と、高い窓のある壁 */
export function paintTower(c: Ctx, theme: Theme, n: number, x0: number, x1: number, height: number, width: number) {
  const col = n ? theme.near : theme.mid;
  if (!n) {
    const brass = mix(0xd09a4c, col, 0.45);
    for (let i = 0; i * 190 < height + 150; i++) {
      const r = 72 + rand(i * 5 + 11) * 80, x = 90 + rand(i + 11) * (width - 180), y = i * 190 + rand(i * 3) * 60, teeth = Math.round(r / 8);
      if (x + r + 20 < x0 || x - r - 20 > x1) continue;
      const p = new Path2D();
      for (let k = 0; k < teeth; k++) { const a = (k / teeth) * Math.PI * 2, d = Math.PI / teeth; for (const [u, v] of [[-0.62, 1], [-0.4, 1.13], [0.4, 1.13], [0.62, 1]]) p.lineTo(x + Math.cos(a + u * d) * r * v, y + Math.sin(a + u * d) * r * v); }
      p.closePath(); p.addPath(oval(x, y, r * 0.74));
      c.fillStyle = vertical(c, y - r, y + r, [0, css(lit(brass, 0.24))], [0.5, css(brass)], [1, css(dim(brass, 0.26))]);
      c.fill(p, 'evenodd');
      c.strokeStyle = css(lit(brass, 0.5), 0.5); c.lineWidth = 2.4; c.stroke(oval(x, y, r * 0.95)); c.strokeStyle = css(dim(brass, 0.4), 0.6); c.stroke(oval(x, y, r * 0.76));
      for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI + i, q = Math.cos(a) * r * 0.8, t = Math.sin(a) * r * 0.8; line(c, `M${x - q},${y - t} L${x + q},${y + t}`, dim(brass, 0.24), 17); line(c, `M${x - q},${y - t} L${x + q},${y + t}`, lit(brass, 0.04), 12); }
      c.fillStyle = css(dim(brass, 0.24)); c.fill(oval(x, y, r * 0.26)); c.fillStyle = css(lit(brass, 0.22)); c.fill(oval(x - 1, y - 2, r * 0.2)); c.fillStyle = css(dim(brass, 0.4)); c.fill(oval(x, y, r * 0.08));
    }
    return;
  }
  for (let i = Math.floor((x0 - 260) / 230); i * 230 < x1 + 60; i++) {
    const x = i * 230 + 30;
    for (let k = 0; k * 330 < height; k++) {
      // 窓をくりぬいた石の壁
      const y = k * 330 + 6, wall = new Path2D();
      wall.rect(x, y, 230, 330);
      wall.addPath(new Path2D(`M${x + 58},${y + 238} V${y + 110} Q${x + 60},${y + 56} ${x + 115},${y + 34} Q${x + 170},${y + 56} ${x + 172},${y + 110} V${y + 238}Z`));
      c.fillStyle = vertical(c, y, y + 330, [0, css(lit(col, 0.05))], [1, css(dim(col, 0.12))]); c.fill(wall, 'evenodd');
      for (let b = 0; b < 12; b++) { const by = y + 8 + Math.floor(b / 2) * 54 + 4, bx = b % 2 ? x + 180 + rand(b + i) * 12 : x + 22 + rand(b * 3 + k) * 12; c.fillStyle = css(rand(b + i * 3 + k) > 0.5 ? lit(col, 0.16) : dim(col, 0.18), 0.5); c.fill(rrect(bx, by, 24, 15, 3)); }
      line(c, `M${x + 58},${y + 238} V${y + 110} Q${x + 60},${y + 56} ${x + 115},${y + 34} Q${x + 170},${y + 56} ${x + 172},${y + 110} V${y + 238}`, dim(col, 0.24), 13); line(c, `M${x + 58},${y + 238} V${y + 110} Q${x + 60},${y + 56} ${x + 115},${y + 34} Q${x + 170},${y + 56} ${x + 172},${y + 110} V${y + 238}`, lit(col, 0.22), 7);
      line(c, `M${x + 115},${y + 40} V${y + 238} M${x + 62},${y + 116} H${x + 168} M${x + 62},${y + 178} H${x + 168}`, dim(col, 0.2), 5);
      c.fillStyle = css(lit(col, 0.24)); c.fill(rrect(x + 42, y + 236, 146, 13, 4)); c.fillStyle = css(dim(col, 0.3)); c.fillRect(x + 48, y + 249, 134, 6);
      c.fillStyle = css(dim(col, 0.16)); c.fillRect(x, y + 292, 230, 24); c.fillStyle = css(lit(col, 0.26)); c.fillRect(x, y + 290, 230, 5);
    }
    const g = c.createLinearGradient(x - 24, 0, x + 24, 0);
    g.addColorStop(0, css(lit(col, 0.32))); g.addColorStop(0.4, css(lit(col, 0.08))); g.addColorStop(1, css(dim(col, 0.28)));
    c.fillStyle = g; c.fillRect(x - 24, 0, 48, height);
    for (let y = 60; y < height; y += 165) { c.fillStyle = css(lit(col, 0.3)); c.fill(rrect(x - 30, y, 60, 12, 4)); c.fillStyle = css(dim(col, 0.3), 0.7); c.fillRect(x - 24, y + 12, 48, 5); }
  }
}

/** 描き終えた層に、上は光・下は霧の色を重ねて奥行きを出す */
export function air(c: Ctx, theme: Theme, n: number, x0: number, w: number, top: number, bottom: number) {
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const fog = mix(theme.sky[1], theme.sun, 0.3), k = theme.dark && theme.dark > 0.3 ? 0.12 : 1;
  c.fillStyle = vertical(c, top, bottom, [0, css(mix(theme.sky[0], theme.sun, 0.5), (n ? 0.05 : 0.13) * k)], [0.4, css(fog, 0)], [0.82, css(fog, (n ? 0.1 : 0.26) * k)], [1, css(fog, (n ? 0.16 : 0.4) * k)]);
  c.fillRect(x0, 0, w, bottom + 600);
  c.restore();
}

/** 画面の手前。光の筋、漂う粒、ふちの草、四隅の暗がり */
export class Ambience {
  private motes: { img: Phaser.GameObjects.Image; x: number; y: number; z: number; s: number }[] = [];
  private clock = Math.random() * 9000;
  private kind: 'pollen' | 'firefly' | 'ember' | 'spray';

  constructor(scene: Phaser.Scene, grid: Grid | undefined, private theme: Theme) {
    const key = 'baked-veil';
    const veil = scene.textures.createCanvas(key, 320, 180)!, c = veil.context;
    const g = c.createRadialGradient(160, 84, 74, 160, 90, 200), night = dim(theme.sky[0], 0.72);
    g.addColorStop(0, css(night, 0)); g.addColorStop(0.6, css(night, 0.03)); g.addColorStop(1, css(night, 0.34));
    c.fillStyle = g; c.fillRect(0, 0, 320, 180);
    c.fillStyle = vertical(c, 0, 40, [0, css(night, 0.26)], [1, css(night, 0)]); c.fillRect(0, 0, 320, 40);
    veil.refresh();
    scene.add.image(-20, -20, key).setOrigin(0).setDisplaySize(VIEW_W + 40, VIEW_H + 40).setScrollFactor(0).setDepth(47);

    const cave = !!theme.dark, outdoors = !cave && !theme.tower;
    this.kind = theme.lava ? 'ember' : theme.ruins || theme.peaks ? 'spray' : luma(theme.sky[0]) < 0.27 ? 'firefly' : 'pollen';
    if (outdoors) {
      scene.add.image(SUN.x, SUN.y, glowKey(scene)).setScale(6.4).setTint(theme.sun).setAlpha(0.13).setScrollFactor(0).setDepth(34).setBlendMode(Phaser.BlendModes.ADD);
      if (!theme.peaks) this.shafts(scene);
    }
    if (grid && kindOf(theme) === 'earth') this.fringe(scene, grid);
    const tint = { pollen: 0xfff0b8, firefly: 0xd8f59a, ember: 0xff9a4a, spray: 0xe6f6ff }[this.kind];
    for (let i = 0; i < (cave && !theme.lava ? 14 : 30); i++) {
      const z = 0.6 + Math.random() * 0.9, s = 2 + Math.random() * (this.kind === 'firefly' ? 6 : 4);
      const img = scene.add.image(0, 0, glowKey(scene)).setScale((s * z) / 64).setTint(tint).setDepth(z > 1.1 ? 33 : -5).setScrollFactor(0).setBlendMode(Phaser.BlendModes.ADD);
      this.motes.push({ img, x: Math.random() * (VIEW_W + 140), y: Math.random() * 640, z, s: Math.random() * 6.28 });
    }
  }

  /** 木もれ日 */
  private shafts(scene: Phaser.Scene) {
    if (!scene.textures.exists('shaft')) {
      const t = scene.textures.createCanvas('shaft', 128, 256)!, c = t.context;
      const g = c.createLinearGradient(0, 0, 128, 0);
      for (const [k, a] of [[0, 0], [0.3, 0.7], [0.5, 1], [0.72, 0.6], [1, 0]]) g.addColorStop(k, css(0xffffff, a));
      c.fillStyle = g; c.fillRect(0, 0, 128, 256);
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = vertical(c, 0, 256, [0, 'rgba(0,0,0,.2)'], [0.18, 'rgba(0,0,0,1)'], [1, 'rgba(0,0,0,0)']); c.fillRect(0, 0, 128, 256);
      t.refresh();
    }
    const power = luma(this.theme.sky[0]) < 0.24 ? 0.06 : 0.13;
    for (let i = 0; i < 5; i++) {
      const img = scene.add.image(SUN.x - 40 + i * 34, SUN.y - 130, 'shaft').setOrigin(0.5, 0).setDisplaySize(60 + rand(i) * 90, 660).setAngle(38 - i * 17)
        .setTint(this.theme.sun).setAlpha(power).setScrollFactor(0).setDepth(i % 2 ? -15 : 33).setBlendMode(Phaser.BlendModes.ADD);
      scene.tweens.add({ targets: img, alpha: power * 0.3, duration: 3800 + i * 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
  }

  /** 画面のいちばん手前を流れる、影になった草 */
  private fringe(scene: Phaser.Scene, grid: Grid) {
    const f = 1.3, scale = 0.7, W = Math.ceil((grid.cols * TILE * f) * scale), col = dim(this.theme.near, 0.62), H = 84;
    for (let from = 0, n = 0; from < W; from += 1024, n++) {
      const key = `baked-fringe${n}`, t = scene.textures.createCanvas(key, Math.min(1024, W - from), Math.ceil(H * scale))!, c = t.context;
      c.translate(-from, 0);
      c.scale(scale, scale);
      for (let k = Math.floor(from / scale / 7) - 20; k * 7 < (from + 1024) / scale + 140; k++) {
        const clump = Math.max(0, Math.sin(k * 0.052) * 0.65 + Math.sin(k * 0.021 + 2) * 0.55), h = clump * (26 + rand(k) * 44);
        if (h < 6) continue;
        const x = k * 7 + rand(k + 5) * 8, b = (rand(k + 9) - 0.5) * 44;
        c.fillStyle = vertical(c, H - h, H, [0, css(lit(col, 0.06), 0.8)], [1, css(col, 0.96)]);
        c.beginPath(); c.moveTo(x - 6, H + 2); c.quadraticCurveTo(x - 1 + b * 0.2, H - h * 0.6, x + b, H - h); c.quadraticCurveTo(x + 5 + b * 0.35, H - h * 0.5, x + 6, H + 2); c.fill();
      }
      t.refresh();
      scene.add.image(from / scale, VIEW_H - H + 16, key).setOrigin(0).setScale(1 / scale).setScrollFactor(f, 0).setDepth(46);
    }
  }

  update(dt: number, camX: number, camY: number) {
    this.clock += dt;
    const t = this.clock / 1000, wrap = (v: number, n: number) => ((v % n) + n) % n;
    for (const m of this.motes) {
      const up = this.kind === 'ember' ? -34 : this.kind === 'spray' ? -7 : 6, side = this.kind === 'spray' ? -14 : -5;
      m.x += (side + Math.sin(t * 0.7 + m.s) * 14) * (dt / 1000) * m.z;
      m.y += (up + Math.cos(t * 0.9 + m.s * 2) * 12) * (dt / 1000) * m.z;
      const blink = this.kind === 'firefly' ? Math.max(0, Math.sin(t * 1.4 + m.s * 3)) : 0.55 + Math.sin(t * 1.1 + m.s) * 0.35;
      m.img.setPosition(wrap(m.x - camX * m.z, VIEW_W + 140) - 70, wrap(m.y - camY * m.z, 640) - 50).setAlpha(blink * (m.z > 1.1 ? 0.75 : 0.5));
    }
  }
}
function glowKey(scene: Phaser.Scene) {
  if (!scene.textures.exists('glow')) { const t = scene.textures.createCanvas('glow', 128, 128)!; glow(t.context, 64, 64, 64, 0xffffff, 1); t.refresh(); }
  return 'glow';
}
