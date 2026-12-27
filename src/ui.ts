import type Phaser from 'phaser';
import fontUrl from './assets/kaisei.woff2';
import { RENDER_SCALE } from './config';
import { chibiBack, chibiHead, chibiTorso, chibiWrap } from './chibi';
import { HERO, HERO_TUNIC, SCARF } from './hero';
import { type Ctx, INK, css, dim, glow, line, lit, oval, rrect, shape, texture, vertical } from './paint';
import { portrait } from './people';
import { LOOKS } from './story';

export { INK };
export const FONT = 'Kaisei, "Hiragino Mincho ProN", "Yu Mincho", "Noto Serif JP", serif';
/** 埋め込んだ書体を読む。読めなくても、端末の書体で遊べる */
export async function loadFont() {
  try { document.fonts.add(await new FontFace('Kaisei', `url(${fontUrl})`).load()); } catch { /* 端末の書体を使う */ }
}

export const GOLD = 0xe0b45c;

export function label(scene: Phaser.Scene, x: number, y: number, s: string, size: number, color = '#f7f1e3', width = 0) {
  return scene.add.text(x, y, s, {
    fontFamily: FONT, fontSize: size, color, stroke: '#0f1522', strokeThickness: 3.5,
    shadow: { offsetX: 0, offsetY: 1.5, color: 'rgba(8,10,22,.75)', blur: 4, stroke: true, fill: true },
    resolution: RENDER_SCALE, align: 'center', lineSpacing: 5, padding: { x: 4, y: 3 },
    ...(width ? { wordWrap: { width, useAdvancedWrap: true } } : {}),
  }).setOrigin(0.5);
}

const goldLine = (c: Ctx, y0: number, y1: number) => vertical(c, y0, y1, [0, '#fbe7b0'], [0.25, '#d9a94e'], [0.6, '#9a6a2e'], [1, '#e2b862']);
const diamond = (c: Ctx, x: number, y: number, r: number, col = 0xf3cf7e) => shape(c, `M${x},${y - r} L${x + r * 0.8},${y} L${x},${y + r} L${x - r * 0.8},${y}Z`, col, { rim: r * 0.22, ink: 0.7 });

/** 金の二重線と隅飾りのついた窓 */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number) {
  const M = 22;
  h = Math.ceil(h);
  const key = texture(scene, `ui-panel${w}x${h}`, w + M * 2, h + M * 2, RENDER_SCALE, (c) => {
    c.translate(M, M);
    c.save();
    c.shadowColor = 'rgba(4,6,16,.7)'; c.shadowBlur = 26; c.shadowOffsetY = 10;
    c.fillStyle = vertical(c, 0, h, [0, 'rgba(33,44,72,.97)'], [0.5, 'rgba(20,28,50,.97)'], [1, 'rgba(13,18,36,.98)']);
    const body = rrect(0, 0, w, h, 7);
    c.fill(body);
    c.restore();
    c.save();
    c.clip(body);
    glow(c, w / 2, 0, w * 0.55, 0x7c98d8, 0.2, Math.min(120, h * 0.6));
    // うっすらと、響きの輪の地紋
    c.strokeStyle = 'rgba(190,205,255,.032)'; c.lineWidth = 1.6;
    for (let r = 26; r < w; r += 26) { c.beginPath(); c.arc(w / 2, h + 30, r, Math.PI, 0); c.stroke(); }
    c.restore();
    c.strokeStyle = '#0a0e1c'; c.lineWidth = 5; c.stroke(body);
    c.strokeStyle = goldLine(c, 0, h); c.lineWidth = 2.2; c.stroke(body);
    c.globalAlpha = 0.5; c.lineWidth = 0.8; c.stroke(rrect(6.5, 6.5, w - 13, h - 13, 3)); c.globalAlpha = 1;
    for (const [sx, sy, ox, oy] of [[1, 1, 0, 0], [-1, 1, w, 0], [1, -1, 0, h], [-1, -1, w, h]]) {
      c.save();
      c.translate(ox, oy); c.scale(sx, sy);
      line(c, 'M4,32 C4,16 16,4 32,4 M4,32 C10,30 13,25 12,20 M32,4 C30,10 25,13 20,12', 0x0a0e1c, 4.4);
      line(c, 'M4,32 C4,16 16,4 32,4 M4,32 C10,30 13,25 12,20 M32,4 C30,10 25,13 20,12', 0xe8bf6c, 1.9);
      diamond(c, 8.5, 8.5, 5.4);
      c.restore();
    }
    line(c, `M${w / 2 - 34},0 q17,-6 34,-6 q17,0 34,6`, 0xe8bf6c, 1.8);
    diamond(c, w / 2, -2, 7);
  });
  return scene.add.image(x - M, y - M, key).setOrigin(0).setScale(1 / RENDER_SCALE);
}

/** 選んでいる行の光 */
export function rowGlow(scene: Phaser.Scene, w: number, h: number) {
  const key = texture(scene, `ui-row${w}x${h}`, w, h, RENDER_SCALE, (c) => {
    const g = c.createLinearGradient(0, 0, w, 0), e = c.createLinearGradient(0, 0, w, 0);
    for (const [t, a] of [[0, 0], [0.2, 0.75], [0.5, 1], [0.8, 0.75], [1, 0]]) { g.addColorStop(t, css(0xb77a2c, a * 0.62)); e.addColorStop(t, css(0xffe0a0, a)); }
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = e; c.fillRect(0, 0, w, 1.2); c.fillRect(0, h - 1.2, w, 1.2);
    for (const x of [26, w - 26]) diamond(c, x, h / 2, 5.4);
  });
  return scene.add.image(0, 0, key).setScale(1 / RENDER_SCALE);
}
/** 両端が消えていく帯。文字の後ろに敷く */
export function band(scene: Phaser.Scene, x: number, y: number, w: number, h: number, trim = true) {
  const key = texture(scene, `ui-band${w}x${h}${trim}`, w, h, RENDER_SCALE, (c) => {
    const g = c.createLinearGradient(0, 0, w, 0), e = c.createLinearGradient(0, 0, w, 0);
    for (const [t, a] of [[0, 0], [0.25, 0.8], [0.5, 1], [0.75, 0.8], [1, 0]]) { g.addColorStop(t, css(0x0b1022, a * 0.62)); e.addColorStop(t, css(0xe6bd6a, a * 0.8)); }
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (!trim) { c.globalCompositeOperation = 'destination-in'; c.fillStyle = vertical(c, 0, h, [0, 'rgba(0,0,0,0)'], [0.4, '#000'], [0.6, '#000'], [1, 'rgba(0,0,0,0)']); c.fillRect(0, 0, w, h); }
    if (trim) { c.fillStyle = e; c.fillRect(0, h - 1, w, 1); c.fillRect(0, 0, w, 0.7); }
  });
  return scene.add.image(x, y, key).setScale(1 / RENDER_SCALE);
}
/** 見出しの下の飾り線 */
export function flourish(scene: Phaser.Scene, x: number, y: number, w: number) {
  const key = texture(scene, `ui-line${w}`, w, 18, RENDER_SCALE, (c) => {
    const e = c.createLinearGradient(0, 0, w, 0);
    for (const [t, a] of [[0, 0], [0.5, 1], [1, 0]]) e.addColorStop(t, css(0xf0c878, a));
    c.fillStyle = e; c.fillRect(0, 8.4, w / 2 - 16, 1.2); c.fillRect(w / 2 + 16, 8.4, w / 2 - 16, 1.2);
    diamond(c, w / 2, 9, 7); diamond(c, w / 2 - 13, 9, 3.4); diamond(c, w / 2 + 13, 9, 3.4);
  });
  return scene.add.image(x, y, key).setScale(1 / RENDER_SCALE);
}

export function heartArt(c: Ctx, full: boolean) {
  const p = 'M0,10.4 C-4,6.8 -11,2.6 -10.8,-3.6 C-10.6,-8.6 -4,-10.8 0,-5.6 C4,-10.8 10.6,-8.6 10.8,-3.6 C11,2.6 4,6.8 0,10.4Z';
  c.save(); c.shadowColor = 'rgba(6,8,20,.75)'; c.shadowBlur = 5; c.shadowOffsetY = 2; line(c, `${p}`, 0x120d1c, 4); c.restore();
  if (!full) { shape(c, p, 0x2b3148, { rim: 1.2, light: 0.1, ink: 1.2 }); line(c, p, 0x6a6f8a, 0.8, 0.8); return; }
  line(c, p, 0xe6b45a, 3);
  shape(c, p, 0xd9303c, { rim: 2, ink: 1, light: 0.25, dark: 0.6, grad: [-12, 11] });
  c.fillStyle = 'rgba(255,238,220,.9)'; c.fill(oval(-5.2, -4.6, 2.7, 1.6, -0.6));
  c.fillStyle = 'rgba(255,170,150,.6)'; c.fill(oval(5, -4.8, 2.6, 1.3, 0.5));
}
export function coinArt(c: Ctx) {
  shape(c, oval(0, 0, 8.4), 0xe2a63a, { rim: 1.6, ink: 1.2 });
  line(c, 'M-5.8,0 a5.8,5.8 0 1 0 11.6,0 a5.8,5.8 0 1 0 -11.6,0', dim(0xe2a63a, 0.35), 0.9);
  shape(c, 'M-1.4,-3.8 L1.4,-3.8 C2,-0.8 2.4,0.6 4,2.6 L-4,2.6 C-2.4,0.6 -2,-0.8 -1.4,-3.8Z', 0xffe39a, { rim: 0.5, ink: 0.4 });
}
export function icons(scene: Phaser.Scene) {
  const at = (key: string, r: number, f: (c: Ctx) => void) => texture(scene, key, r * 2, r * 2, 3, (c) => { c.translate(r, r); f(c); });
  at('ui-heart', 17, (c) => heartArt(c, true));
  at('ui-heart-off', 17, (c) => heartArt(c, false));
  at('ui-coin', 12, coinArt);
  at('ui-medal', 34, (c) => {
    c.save(); c.shadowColor = 'rgba(6,8,20,.8)'; c.shadowBlur = 9; c.shadowOffsetY = 3; c.fillStyle = '#0d1224'; c.fill(oval(0, 0, 28)); c.restore();
    for (let i = 0; i < 4; i++) { c.save(); c.rotate((i * Math.PI) / 2); diamond(c, 0, -28, 5); c.restore(); }
    c.fillStyle = goldLine(c, -28, 28); c.fill(oval(0, 0, 27));
    c.fillStyle = '#0a0f1e'; c.fill(oval(0, 0, 24.6));
    c.fillStyle = goldLine(c, 19, -19); c.fill(oval(0, 0, 18.6));
    c.fillStyle = vertical(c, -18, 18, [0, '#33456f'], [1, '#121a33']); c.fill(oval(0, 0, 17.2));
    glow(c, 0, -10, 15, 0x9db8ff, 0.3, 8);
  });
  at('ui-menu', 28, (c) => {
    c.save(); c.shadowColor = 'rgba(6,8,20,.7)'; c.shadowBlur = 8; c.shadowOffsetY = 2; c.fillStyle = goldLine(c, -20, 20); c.fill(oval(0, 0, 20)); c.restore();
    c.fillStyle = vertical(c, -18, 18, [0, '#2c3c62'], [1, '#111830']); c.fill(oval(0, 0, 18.2));
    for (const y of [-6, 0, 6]) line(c, `M-8,${y} H8`, 0xf6dc9c, 2.2);
  });
  at('ui-pack', 28, (c) => {
    c.save(); c.shadowColor = 'rgba(6,8,20,.7)'; c.shadowBlur = 8; c.shadowOffsetY = 2; c.fillStyle = goldLine(c, -20, 20); c.fill(oval(0, 0, 20)); c.restore();
    c.fillStyle = vertical(c, -18, 18, [0, '#2c3c62'], [1, '#111830']); c.fill(oval(0, 0, 18.2));
    line(c, 'M-4,-6 C-4,-12 4,-12 4,-6', 0xf6dc9c, 2);
    shape(c, 'M-8,-6 H8 C10.4,0 10.4,6 8.6,10 H-8.6 C-10.4,6 -10.4,0 -8,-6Z', 0xb47a46, { rim: 1.3 });
    shape(c, 'M-8.4,-6.4 H8.4 C9,-1 5,2 0,2 C-5,2 -9,-1 -8.4,-6.4Z', 0xcf9458, { rim: 1 });
    shape(c, rrect(-2, 0, 4, 4.6, 1), 0xf6dc9c, { rim: 0.4 });
  });
  for (const on of [false, true]) at(`ui-pad${on ? '-on' : ''}`, 60, (c) => {
    const g = c.createRadialGradient(0, -14, 8, 0, 0, 52);
    if (on) { g.addColorStop(0, 'rgba(255,226,150,.75)'); g.addColorStop(1, 'rgba(214,140,50,.55)'); } else { g.addColorStop(0, 'rgba(70,92,140,.34)'); g.addColorStop(1, 'rgba(10,15,34,.52)'); }
    c.fillStyle = g; c.fill(oval(0, 0, 50));
    c.strokeStyle = 'rgba(8,10,24,.55)'; c.lineWidth = 5; c.stroke(oval(0, 0, 51));
    c.globalAlpha = 0.85; c.strokeStyle = goldLine(c, -50, 50); c.lineWidth = 2; c.stroke(oval(0, 0, 51));
    c.globalAlpha = 0.35; c.lineWidth = 0.9; c.stroke(oval(0, 0, 45));
  });
}

const FACE_BG: Record<string, number> = { トワ: 0x2f6f72, ノノ: 0x3f4a86, オルガ: 0x3b4a86, ガルド: 0x6e4a34, ミレ: 0x6a4470, ハンナ: 0x7a4638, ピノ: 0x3d6a8c, ノーナ: 0x8a7438 };
/** 話している人の顔。知らない人なら undefined */
export function faceKey(scene: Phaser.Scene, name: string) {
  const look = LOOKS[name], S = 104;
  if (!look && name !== 'トワ' && name !== 'ノノ') return undefined;
  return texture(scene, `face-${name}`, S + 12, S + 12, 3, (c) => {
    c.translate(6, 6);
    const frame = rrect(0, 0, S, S, 6), bg = FACE_BG[name] ?? 0x4a5a54;
    c.save();
    c.clip(frame);
    c.fillStyle = vertical(c, 0, S, [0, css(lit(bg, 0.14))], [1, css(dim(bg, 0.7))]); c.fillRect(0, 0, S, S);
    glow(c, S * 0.62, S * 0.3, 66, lit(bg, 0.6), 0.5);
    c.translate(S * 0.46, S * 0.5);
    if (name === 'ノノ') { c.translate(4, 4); c.scale(4.2, 4.2); spirit(c); }
    else if (name === 'トワ') {
      c.translate(0, 8); c.scale(3, 3);
      chibiBack(c, HERO);
      c.save(); c.translate(-0.6, 23.4); c.scale(1.12, 1); chibiTorso(c, HERO_TUNIC.cloth); c.restore();
      c.save(); c.translate(-0.4, 9.2); chibiWrap(c, SCARF); c.restore();
      chibiHead(c, HERO);
    } else { const k = look.small ? 3.9 : look.beard ? 3.1 : 3.4; c.scale(k, k); if (look.hood) c.translate(2, 0); if (look.beard) c.translate(0, -3); portrait(c, look); }
    c.restore();
    c.strokeStyle = '#0a0e1c'; c.lineWidth = 5; c.stroke(frame);
    c.strokeStyle = goldLine(c, 0, S); c.lineWidth = 2.2; c.stroke(frame);
    c.strokeStyle = 'rgba(255,236,190,.28)'; c.lineWidth = 0.8; c.stroke(rrect(3.4, 3.4, S - 6.8, S - 6.8, 4));
    for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S]]) diamond(c, x, y, 5);
  });
}

/** 音の精ノノ。羽のある、小さな光の子 */
export function spirit(c: Ctx) {
  glow(c, 0, 0, 13, 0xffd060, 0.75);
  shape(c, 'M-1.4,-5.6 C-3.4,-10.6 1,-14 4.4,-12.6 C2,-11.6 1.4,-9 3,-5.6Z', 0xfff0b8, { rim: 0.6, ink: 0.3 });
  shape(c, 'M0,-7 C5.6,-7 7.4,-2.6 7,1.4 C6.4,5.6 3,7 0,7 C-3,7 -6.4,5.6 -7,1.4 C-7.4,-2.6 -5.6,-7 0,-7Z', 0xffedb0, { rim: 1.5, ink: 0.35, light: 0.95, dark: 0.24 });
  for (const x of [-1.4, 4]) { c.fillStyle = '#4a2c1c'; c.fill(oval(x, 0, 1.1, 1.75)); c.fillStyle = '#fff'; c.fill(oval(x - 0.35, -0.7, 0.42, 0.55)); }
  c.fillStyle = 'rgba(240,120,90,.45)'; c.fill(oval(-3.2, 2.2, 1.3, 0.8)); c.fill(oval(5.4, 2.2, 1.1, 0.8));
  line(c, 'M0.6,2.4 Q1.4,3.4 2.3,2.4', 0x7a3c24, 0.6);
}
export function wing(c: Ctx) {
  shape(c, 'M0,0 C-4,-9 -12,-11 -14,-7 C-15,-3 -9,0.6 0,1.4Z', 0xf4fbff, { rim: 0.8, ink: 0.3, light: 0.6, dark: 0.12 });
  line(c, 'M-1,0 Q-6,-5 -11.6,-7', 0xa9cfe0, 0.5, 0.8);
}
