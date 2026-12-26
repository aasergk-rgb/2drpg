import type Phaser from 'phaser';
import { AREAS, CRACKED, EMPTY, Grid, LEDGE, SOLID, THORN } from './areas';
import { TILE, VIEW_H, VIEW_W } from './config';
import type { Action, Controls } from './controls';
import { ARMORS, WEAPONS, armorOf, weaponOf } from './gear';
import { BLADE, HERO_TUNIC, LEN, SCARF, heroRig, heroTorso, sword } from './hero';
import { type Ctx, css, dim, glow, halo, knee, line, lit, oval, rrect, shape, star, texture } from './paint';
import { sound } from './sound';
import { SPELL_NAMES, VOICE_TOTAL, freePoints, has, magicPower, maxHp, maxMp, playTime, save, state, swordPower, voices, xpToNext, type Spell } from './state';
import { objective } from './story';
import { GOLD, flourish, label, panel } from './ui';

export type Tab = 'gear' | 'map';
type Part = Phaser.GameObjects.GameObject;
interface Spot { x: number; y: number; w: number; h: number; focus: () => void; act: () => void; round?: boolean }

const W = 880, X = (VIEW_W - W) / 2, Y = 26, H = VIEW_H - Y * 2;

// --- 地図 ---

/** 世界の地図での位置。章ごとの道すじの順に並べる */
const WORLD: { name: string; art: string; label: [number, number]; from?: string; list: [string, number, number][] }[] = [
  { name: 'カンパネ村', art: 'home', label: [470, 234], list: [['village', 470, 197]] },
  { name: 'ざわめきの森', art: 'tree', label: [720, 199], from: 'village', list: [['forest1', 555, 190], ['forest2', 635, 162], ['forest3', 715, 168], ['arena', 795, 149]] },
  { name: '沈んだ鉱山', art: 'pick', label: [760, 266], from: 'village', list: [['mine1', 560, 242], ['mine2', 640, 248], ['mine3', 720, 238], ['arena2', 800, 232]] },
  { name: '風哭きの断崖', art: 'peak', label: [250, 182], from: 'village', list: [['cliff1', 375, 180], ['cliff2', 300, 155], ['cliff3', 220, 159], ['arena3', 145, 141]] },
  { name: '水底の旧都', art: 'wave', label: [225, 269], from: 'cliff1', list: [['city1', 345, 236], ['city2', 270, 246], ['city3', 195, 236], ['arena4', 120, 228]] },
  { name: '大鐘楼', art: 'tower', label: [600, 133], from: 'village', list: [['tower1', 455, 153], ['tower2', 515, 133], ['tower3', 575, 114], ['arena5', 635, 126], ['arena6', 695, 112]] },
];
const PLACES = WORLD.flatMap((r) => r.list.map(([id, x, y]) => ({ id, x, y })));
const placeOf = (id: string) => PLACES.find((p) => p.id === id)!;
const LINKS = WORLD.flatMap((r) => r.list.map(([id], i) => [i ? r.list[i - 1][0] : r.from, id]).filter((l): l is [string, string] => !!l[0]));

const been = (id: string) => !!state.map[id] || AREAS[id].bells.some((b) => has(`bell:${b.id}`)) || (!!AREAS[id].boss && has(AREAS[id].boss!.flag));
/** 行ったことのある場所。道の先に行っていれば、手前も通っている */
export function visited(id: string) {
  const r = WORLD.find((w) => w.list.some(([a]) => a === id));
  return id === 'village' || !!r && r.list.slice(r.list.findIndex(([a]) => a === id)).some(([a]) => been(a));
}

/** 歩いて見た範囲を、CHUNK マス四方ごとに覚える */
const CHUNK = 5;
export function explore(id: string, x: number, y: number) {
  const area = AREAS[id];
  if (!area || !PLACES.some((p) => p.id === id)) return;
  const seen = state.map[id] ??= [], across = Math.ceil(area.cols / CHUNK), cx = x / TILE / CHUNK, cy = y / TILE / CHUNK;
  for (let r = Math.max(0, Math.floor(cy - 1.5)); r <= Math.min(Math.ceil(area.rows / CHUNK) - 1, cy + 1.5); r++)
    for (let c = Math.max(0, Math.floor(cx - 2.4)); c <= Math.min(across - 1, cx + 2.4); c++) if (!seen.includes(r * across + c)) seen.push(r * across + c);
}

const GRIDS: Record<string, Grid> = {};
const gridOf = (id: string) => {
  if (!GRIDS[id]) { const a = AREAS[id]; a.build(GRIDS[id] = new Grid(a.cols, a.rows)); }
  return GRIDS[id];
};

// --- 持ち物の絵。中心が原点で、半径20ほど ---

const TOOL_ART: Record<string, (c: Ctx) => void> = {
  echo: (c) => { glow(c, 0, 0, 22, 0x67e0e8, 0.7); for (const r of [15, 10]) line(c, `M${-r * 0.5},${-r * 0.87} A${r},${r} 0 0 1 ${-r * 0.5},${r * 0.87}`, 0xa8f0f0, 2.2, 0.8); shape(c, 'M-2,-8 C6,-9 14,-4 16,0 C14,4 6,9 -2,8 C-7,5 -7,-5 -2,-8Z', 0x46b9cc, { rim: 1.6 }); },
  quake: (c) => { glow(c, 0, 8, 22, 0xff9a40, 0.6, 10); shape(c, 'M-17,9 L-11,-4 L-7,3 L-1,-14 L5,2 L10,-7 L17,9 C8,13 -8,13 -17,9Z', 0xd9803c, { rim: 1.6 }); line(c, 'M-12,14 H12', 0xffd890, 2); },
  silence: (c) => { glow(c, 0, 0, 22, 0xb49af0, 0.7); shape(c, 'M4,-15 C-8,-15 -15,-7 -14,2 C-13,11 -4,16 6,14 C13,12 16,6 16,5 C6,10 -3,4 -3,-4 C-3,-10 0,-13 4,-15Z', 0xa58ae0, { rim: 1.8 }); star2(c, 9, -5, 5); },
  boots: (c) => { shape(c, 'M-9,-15 L4,-15 L4,1 C10,2 15,5 15,11 L-9,11Z', 0x3f9f9a, { rim: 1.7 }); shape(c, 'M-10,10 H16 V14 H-10Z', 0x6a4430, { rim: 0.8 }); shape(c, 'M-6,-2 C-12,-12 -20,-10 -19,-5 C-18,0 -12,3 -6,3Z', 0xf4fbff, { rim: 1 }); line(c, 'M-8,-9 H4', GOLD, 1.8); },
  chain: (c) => { for (const [x, y] of [[-10, 10], [-2, 2], [6, -6]]) { c.save(); c.translate(x, y); c.rotate(-0.78); c.strokeStyle = '#1c1830'; c.lineWidth = 5.4; c.stroke(oval(0, 0, 6.4, 4)); c.strokeStyle = css(0xb9c8d8); c.lineWidth = 2.6; c.stroke(oval(0, 0, 6.4, 4)); c.restore(); } shape(c, 'M8,-9 L17,-17 L15,-5 C13,-3 10,-4 8,-9Z', GOLD, { rim: 1 }); },
  charm: (c) => { line(c, 'M0,-9 C-6,-18 6,-18 0,-9', 0xd2503c, 2.4); shape(c, oval(0, 2, 11, 11), GOLD, { rim: 2 }); line(c, 'M-10.6,3 H10.6', dim(GOLD, 0.5), 1.6); c.fillStyle = '#3a2614'; c.fill(oval(0, 6, 2.4)); line(c, 'M0,6 V12', 0x3a2614, 1.8); },
  voice: (c) => { glow(c, 0, 0, 20, 0xbfe6ff, 0.8); shape(c, 'M0,-15 L9,-3 L0,15 L-9,-3Z', 0xb9dcf2, { rim: 1.6 }); line(c, 'M-9,-3 H9 M0,-15 L-3,-3 L0,15', 0x6a9ac0, 0.9); },
};
function star2(c: Ctx, x: number, y: number, r: number) { c.fillStyle = '#fff6d8'; c.fill(new Path2D(`M${x},${y - r} Q${x},${y} ${x + r},${y} Q${x},${y} ${x},${y + r} Q${x},${y} ${x - r},${y} Q${x},${y} ${x},${y - r}Z`)); }

const WORLD_ART: Record<string, (c: Ctx) => void> = {
  home: (c) => { shape(c, 'M-9,0 H9 V11 H-9Z', 0xc9a478, { rim: 1 }); shape(c, 'M-13,1 L0,-11 L13,1Z', 0xb5533c, { rim: 1.2 }); c.fillStyle = '#ffdf90'; c.fill(rrect(-3, 4, 6, 7, 1)); },
  tree: (c) => { for (const [x, s] of [[-11, 0.8], [11, 0.85], [0, 1.1]]) { c.save(); c.translate(x, 8); c.scale(s, s); shape(c, 'M-1.6,0 H1.6 V5 H-1.6Z', 0x6b4a30, { rim: 0.5 }); shape(c, 'M0,-19 L8,-6 H5 L10,1 H-10 L-5,-6 H-8Z', 0x4f8a56, { rim: 1.2 }); c.restore(); } },
  pick: (c) => { line(c, 'M-10,12 L7,-6', 0x3a2418, 5); line(c, 'M-10,12 L7,-6', 0xa8784a, 2.8); shape(c, 'M-6,-12 C4,-14 14,-6 14,5 C10,-1 3,-7 -6,-12Z', 0x9aa6b8, { rim: 1 }); },
  peak: (c) => { shape(c, 'M-18,11 L-7,-7 L-1,3 L6,-13 L18,11Z', 0x6e92a4, { rim: 1.4 }); shape(c, 'M6,-13 L11,-3 L7,-5 L4,-2 L2,-5Z', 0xf2f8fc, { rim: 0.4, ink: 0.4 }); },
  wave: (c) => { shape(c, 'M-10,-11 h5 v14 h-5Z M5,-6 h5 v9 h-5Z', 0x8ba4ac, { rim: 0.9 }); for (const [y, col] of [[4, 0x3f9fae], [9, 0x2f7f98]] as const) shape(c, `M-17,${y} q4,-5 8.5,0 q4,4 8.5,0 q4,-5 8.5,0 q4,4 8.5,0 v6 h-34Z`, col, { rim: 0.9, ink: 0.5 }); },
  tower: (c) => { shape(c, 'M-7,-4 H7 L9,13 H-9Z', 0x8b7896, { rim: 1.2 }); shape(c, 'M-9,-4 L0,-17 L9,-4Z', 0x54608f, { rim: 1.1 }); c.fillStyle = '#ffd98a'; c.fill(rrect(-3, 0, 6, 7, 3)); },
};

/** 持ち物と地図の画面。開いている間はステージが止まる */
export class Pack {
  tab?: Tab;
  private box?: Phaser.GameObjects.Container;
  private spots: Spot[] = [];
  private cursor = 0;
  private guard = 0;
  private ring!: Phaser.GameObjects.Graphics;
  private live?: (t: number) => void;
  private title!: Phaser.GameObjects.Text;
  private note!: Phaser.GameObjects.Text;
  private extra!: Phaser.GameObjects.Text;
  private area = 'village';
  /** いまいる場所。ステージが毎フレーム知らせる */
  here = { area: 'village', x: 0, y: 0 };

  constructor(private scene: Phaser.Scene, private controls: Controls) {}

  open(tab: Tab) {
    this.controls.releaseTouches();
    this.guard = 180;
    this.area = placeOf(this.here.area) ? this.here.area : 'village';
    sound.select();
    this.show(tab);
  }
  close() {
    this.box?.destroy();
    this.box = this.live = this.tab = undefined;
    this.spots = [];
  }

  update(delta: number, pressed: Set<Action>) {
    this.guard -= delta;
    this.live?.(this.scene.time.now);
    this.paintRing();
    if (this.guard > 0) return;
    if (pressed.has('menu') || pressed.has(this.tab === 'gear' ? 'pack' : 'map')) { sound.select(); this.close(); return; }
    if (pressed.has('pack') || pressed.has('map') || pressed.has('swap')) { this.turn(this.tab === 'gear' ? 'map' : 'gear'); return; }
    if (pressed.has('ok')) { this.spots[this.cursor]?.act(); return; }
    const dx = Number(pressed.has('right')) - Number(pressed.has('left')), dy = Number(pressed.has('down')) - Number(pressed.has('up'));
    if (dx || dy) this.step(dx, dy);
  }
  private turn(tab: Tab) { sound.select(); this.show(tab); }

  /** 押した向きで、いちばん近いところへ移る */
  private step(dx: number, dy: number) {
    const a = this.spots[this.cursor];
    let best = -1, near = Infinity;
    this.spots.forEach((s, i) => {
      const x = s.x - a.x, y = s.y - a.y, ahead = dx ? x * dx : y * dy, side = Math.abs(dx ? y : x);
      const d = ahead + side * 2.2;
      if (ahead > 6 && d < near) { near = d; best = i; }
    });
    if (best >= 0) { sound.select(); this.look(best); }
  }
  private look(i: number) { this.cursor = i; this.spots[i].focus(); }

  private show(tab: Tab, cursor?: number) {
    const s = this.scene;
    this.close();
    this.tab = tab;
    const box = this.box = s.add.container(0, 0).setDepth(95), add = <T extends Part>(p: T) => { box.add(p); return p; };
    // 後ろの操作を受けないように、画面全体を覆う
    add(s.add.zone(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H).setInteractive());
    add(s.add.graphics()).fillStyle(0x070b18, 0.72).fillRect(0, 0, VIEW_W, VIEW_H);
    add(panel(s, X, Y, W, H));
    // 見出しの札
    for (const [t, name, x] of [['gear', '持ち物', VIEW_W / 2 - 84], ['map', '地図', VIEW_W / 2 + 84]] as const) {
      const on = t === tab, g = add(s.add.graphics());
      g.fillStyle(on ? 0x8a5c26 : 0x18213c, on ? 0.95 : 0.8).fillRoundedRect(x - 76, Y + 12, 152, 38, 8).lineStyle(on ? 2 : 1, on ? 0xffe0a0 : 0x6c6a78, 1).strokeRoundedRect(x - 76, Y + 12, 152, 38, 8);
      add(label(s, x, Y + 31, name, 19, on ? '#fff6d8' : '#a9b2c6'));
      this.tap(x, Y + 31, 160, 48, () => { if (!on) this.turn(t); });
    }
    const cx = X + W - 36;
    add(s.add.graphics()).fillStyle(0x18213c).fillCircle(cx, Y + 33, 18).lineStyle(2, GOLD).strokeCircle(cx, Y + 33, 18).lineStyle(3, 0xf6dc9c).lineBetween(cx - 6, Y + 27, cx + 6, Y + 39).lineBetween(cx + 6, Y + 27, cx - 6, Y + 39);
    this.tap(cx, Y + 33, 62, 56, () => { sound.select(); this.close(); });
    add(flourish(s, VIEW_W / 2, Y + 60, 760));

    this.title = add(label(s, 0, 0, '', 19, '#f8d68a').setOrigin(0, 0));
    this.note = add(label(s, 0, 0, '', 15, '#e8e2d2').setOrigin(0, 0).setAlign('left'));
    this.extra = add(label(s, 0, 0, '', 15, '#9ff0d8').setOrigin(0, 0).setAlign('left'));
    this.ring = s.add.graphics();
    if (tab === 'gear') this.gear(add); else this.map(add);
    add(this.ring);
    if (!s.registry.get('touch')) add(label(s, VIEW_W / 2, Y + H - 15, tab === 'gear' ? '矢印 選ぶ   J 身につける   M 地図   Esc とじる' : '矢印 場所を選ぶ   Tab 持ち物   Esc とじる', 12.5, '#9aa6bd'));
    this.look(cursor ?? this.first);
    this.live?.(s.time.now);
    this.paintRing();
  }
  private first = 0;

  private tap(x: number, y: number, w: number, h: number, act: () => void) {
    const z = this.scene.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }).on('pointerdown', () => { if (this.guard <= 0) act(); });
    this.box!.add(z);
    return z;
  }
  private spot(s: Spot, tapAct = s.act) {
    const i = this.spots.push(s) - 1;
    this.tap(s.x, s.y, s.w, s.h, () => { this.look(i); tapAct(); }).on('pointerover', (p: Phaser.Input.Pointer) => { if (!p.wasTouch && this.tab === 'gear') this.look(i); });
    return i;
  }
  private paintRing() {
    const g = this.ring.clear(), s = this.spots[this.cursor], k = 0.75 + Math.sin(this.scene.time.now / 200) * 0.25;
    if (!s) return;
    if (s.round) { g.lineStyle(5, 0xffd070, k * 0.3).strokeCircle(s.x, s.y, 13).lineStyle(2, 0xfff0c0, k).strokeCircle(s.x, s.y, 12); return; }
    g.lineStyle(7, 0xffc860, k * 0.28).strokeRoundedRect(s.x - s.w / 2 - 1, s.y - s.h / 2 - 1, s.w + 2, s.h + 2, 9).lineStyle(2.4, 0xfff0c0, k).strokeRoundedRect(s.x - s.w / 2 - 1, s.y - s.h / 2 - 1, s.w + 2, s.h + 2, 8);
  }

  // --- 持ち物 ---

  private gear(add: <T extends Part>(p: T) => T) {
    const s = this.scene, left = X + 28, lw = 262, top = Y + 76;
    const text = (x: number, y: number, t: string, size: number, color?: string) => add(label(s, x, y, t, size, color).setOrigin(0, 0.5));
    const frame = add(s.add.graphics());
    // 左:いまの姿と、レベルと能力
    frame.fillStyle(0x0c1326, 0.75).fillRoundedRect(left, top, lw, 372, 8).lineStyle(1, GOLD, 0.45).strokeRoundedRect(left, top, lw, 372, 8);
    const px = left + 74, py = top + 142;
    const light = add(s.add.graphics());
    halo(light, px, py - 48, 74, 0x6f9ee0, 0.5);
    light.fillStyle(0x050812, 0.6).fillEllipse(px, py + 2, 96, 17).lineStyle(1.4, GOLD, 0.7).strokeEllipse(px, py + 2, 104, 21);
    const doll = heroRig(s, state.weapon, state.armor, has('boots'), 7), cape = doll.layer('upperB');
    add(doll.root.setPosition(px, py).setScale(2.2));
    this.live = (t) => pose(doll, cape, t, has('sword'));

    const rx = left + 146;
    text(rx, top + 25, `Lv ${state.level}`, 28, '#fff0c8');
    text(rx, top + 55, weaponOf(state.weapon).name, 14, '#f5cd7a').setVisible(has('sword'));
    text(rx, top + 76, armorOf(state.armor).name, 14, '#f5cd7a');
    const need = xpToNext(), k = Math.min(1, state.xp / need), top20 = state.level >= 20;
    text(rx, top + 106, top20 ? '最高レベル' : `次まで ${Math.max(0, need - state.xp)}`, 13, '#b9c6da');
    frame.fillStyle(0x070a16).fillRoundedRect(rx, top + 120, 100, 9, 4).fillStyle(0x7fe0c8);
    if (k > 0 || top20) frame.fillRoundedRect(rx + 1, top + 121, Math.max(6, 98 * (top20 ? 1 : k)), 7, 3);
    frame.lineStyle(1, GOLD).strokeRoundedRect(rx, top + 120, 100, 9, 4);

    const rows: [string, string, number][] = [
      ['体力', `${state.hp} / ${maxHp()}`, state.stats.life],
      ['剣の力', `${Math.round(swordPower() * 100)}`, state.stats.sword],
      ['魔力', `${Math.floor(state.mp)} / ${maxMp()}`, state.stats.magic],
      ['魔法の力', `${Math.round(magicPower() * 100)}`, state.stats.magic],
    ];
    rows.forEach(([name, value, up], i) => {
      const y = top + 178 + i * 29;
      frame.lineStyle(1, 0x8fa0c8, 0.18).lineBetween(left + 16, y + 14, left + lw - 16, y + 14);
      text(left + 16, y, name, 15, '#b9c6da');
      text(left + 104, y, value, 16, '#fff6e0');
      if (up) add(label(s, left + lw - 14, y, `成長 +${up}`, 12.5, '#8fe0c4').setOrigin(1, 0.5));
    });
    const icon = (key: string, x: number, y: number, k2: number, draw: (c: Ctx) => void) => add(s.add.image(x, y, texture(s, `pack-${key}`, 60, 60, 4, (c) => { c.translate(30, 30); draw(c); })).setScale(k2 / 4));
    add(s.add.image(left + 26, top + 312, 'ui-coin').setScale(0.36));
    text(left + 44, top + 311, `${state.gold}`, 16, '#ffe9b8');
    icon('voice', left + 116, top + 311, 0.62, TOOL_ART.voice);
    text(left + 132, top + 311, `遺声 ${voices()} / ${VOICE_TOTAL}`, 15);
    text(left + 16, top + 345, freePoints() > 0 ? `成長をあと${freePoints()}回選べる` : `遊んだ時間  ${playTime()}`, 13, freePoints() > 0 ? '#ffd98a' : '#9aa6bd');

    // 右:剣、服、道具
    const gx = left + lw + 24, S = 66, G = 10;
    const cell = (x: number, y: number, on: boolean, owned: boolean) => {
      frame.fillStyle(on ? 0x5a4020 : 0x141c34, owned ? 0.95 : 0.55).fillRoundedRect(x - S / 2, y - S / 2, S, S, 8);
      frame.lineStyle(on ? 2 : 1.2, on ? 0xffd98a : 0x7c86a4, on ? 1 : owned ? 0.8 : 0.35).strokeRoundedRect(x - S / 2, y - S / 2, S, S, 8);
    };
    const badge = (x: number, y: number) => {
      add(s.add.graphics()).fillStyle(0x2f8f6c).fillCircle(x + S / 2 - 8, y - S / 2 + 8, 9).lineStyle(1.4, 0xfff0c0).strokeCircle(x + S / 2 - 8, y - S / 2 + 8, 9).lineStyle(2.2, 0xffffff).lineBetween(x + S / 2 - 12, y - S / 2 + 8, x + S / 2 - 9, y - S / 2 + 11).lineBetween(x + S / 2 - 9, y - S / 2 + 11, x + S / 2 - 4, y - S / 2 + 5);
    };
    const unknown = (x: number, y: number, note = 'まだ手に入れていない。') => {
      add(label(s, x, y, '?', 24, '#5f6a86'));
      return { focus: () => this.tell('?', note), act: () => {} };
    };
    const line1 = (y: number, name: string) => { text(gx, y, name, 15, '#f5cd7a'); frame.lineStyle(1, GOLD, 0.35).lineBetween(gx + 64, y + 1, X + W - 28, y + 1); };
    const shelf = (kind: 'weapon' | 'armor', list: { id: string; name: string; note: string }[], x0: number, y: number, art: (id: string) => (c: Ctx) => void) => list.forEach((it, i) => {
      const x = x0 + S / 2 + i * (S + G), own = (i === 0 && (kind === 'armor' || has('sword'))) || has(`own:${it.id}`), on = own && state[kind] === it.id;
      cell(x, y, on, own);
      if (!own) { this.spot({ x, y, w: S, h: S, ...unknown(x, y) }); return; }
      icon(it.id, x, y, 1, art(it.id));
      if (on) badge(x, y);
      const at = this.spots.length;
      if (on && kind === 'weapon') this.first = at;
      this.spot({
        x, y, w: S, h: S,
        focus: () => {
          const now = kind === 'weapon' ? swordPower() * 100 : maxHp(), was = state[kind];
          state[kind] = it.id;
          const then = kind === 'weapon' ? swordPower() * 100 : maxHp();
          state[kind] = was;
          const name = kind === 'weapon' ? '剣の力' : 'ハート';
          this.tell(it.name, it.note, on ? '身につけている' : `${name}  ${Math.round(now)} → ${Math.round(then)}`, on || then >= now ? '#9ff0d8' : '#ffb09a');
        },
        act: () => {
          if (state[kind] === it.id) return;
          state[kind] = it.id;
          state.hp = Math.min(state.hp, maxHp());
          save();
          sound.clank();
          this.show('gear', at);
        },
      });
    });
    this.first = 0;
    line1(top + 8, '剣');
    shelf('weapon', WEAPONS, gx, top + 54, (id) => (c) => { c.rotate(-0.785); c.scale(0.98, 0.98); c.translate(-17, 0); sword(c, BLADE[id]); });
    line1(top + 106, '服');
    shelf('armor', ARMORS, gx, top + 152, (id) => (c) => { c.translate(0, 13); c.scale(1.6, 1.6); for (const k of [-1, 1]) { c.save(); c.scale(k, 1); shape(c, 'M3,-15 C9,-16 12,-11 13,-4 C11,-2 9,-2 7,-3 L5,-8Z', lit(HERO_TUNIC[id], k > 0 ? 0.1 : 0), { rim: 1.1 }); c.restore(); } heroTorso(c, HERO_TUNIC[id]); if (id === 'feather') shape(c, 'M-9,-15 C-14,-6 -14,2 -12,8 L-7,4 C-9,-3 -8,-10 -5,-15Z', 0xe8f4fa, { rim: 1 }); });

    line1(top + 204, '道具');
    const spell = (id: Spell, own: boolean, note: string) => ({ id, own, name: SPELL_NAMES[id][0], note, use: () => { state.spell = id; save(); }, on: state.spell === id });
    const tools: { id: string; own: boolean; name: string; note: string; use?: () => void; on?: boolean }[] = [
      spell('echo', has('resonance'), 'まっすぐ飛ぶ響きの弾。鐘や仕掛けも鳴らせる。'),
      spell('quake', has('quake'), '地を走る波。ひびの入った岩を砕く。'),
      spell('silence', has('silence'), 'まわりの音を消し、霧の壁や幻を払う。'),
      { id: 'boots', own: has('boots'), name: '風の靴', note: '空中でもう一度跳べる。' },
      { id: 'chain', own: has('chain'), name: '共鳴鎖', note: '輪に飛びつき、離れた敵を引き寄せる。' },
      { id: 'charm', own: state.charms > 0, name: `鈴のお守り ×${state.charms}`, note: '倒れたとき、1つ使ってその場で立ち上がる。' },
    ];
    tools.forEach((t, i) => {
      const x = gx + S / 2 + i * (S + G), y = top + 250;
      cell(x, y, !!t.on && t.own, t.own);
      if (!t.own) { this.spot({ x, y, w: S, h: S, ...unknown(x, y) }); return; }
      icon(t.id, x, y, 1.15, TOOL_ART[t.id]);
      if (t.on) badge(x, y);
      if (t.id === 'charm') add(label(s, x + S / 2 - 12, y + S / 2 - 11, `${state.charms}`, 15, '#fff0c8'));
      const at = this.spots.length;
      this.spot({ x, y, w: S, h: S, focus: () => this.tell(t.name, t.note, t.use ? (t.on ? '構えている魔法' : '選ぶと、この魔法を構える') : ''), act: () => { if (t.use && !t.on) { t.use(); sound.select(); this.show('gear', at); } } });
    });

    // 説明
    const dy = top + 296;
    frame.fillStyle(0x0c1326, 0.75).fillRoundedRect(gx, dy, X + W - 28 - gx, 76, 8).lineStyle(1, GOLD, 0.45).strokeRoundedRect(gx, dy, X + W - 28 - gx, 76, 8);
    this.title.setPosition(gx + 12, dy + 7);
    this.note.setPosition(gx + 12, dy + 38);
    this.extra.setOrigin(1, 0).setPosition(X + W - 40, dy + 9);
    for (const t of [this.title, this.note, this.extra]) this.box!.bringToTop(t);
  }
  private tell(title: string, note: string, extra = '', color = '#9ff0d8') {
    this.title.setText(title);
    this.note.setText(note);
    this.extra.setText(extra).setColor(color);
  }

  // --- 地図 ---

  private map(add: <T extends Part>(p: T) => T) {
    const s = this.scene, g = add(s.add.graphics()), known = (id: string) => visited(id);
    // 世界の地図
    g.fillStyle(0x0c1326, 0.7).fillRoundedRect(X + 24, Y + 72, W - 48, 186, 8).lineStyle(1, GOLD, 0.45).strokeRoundedRect(X + 24, Y + 72, W - 48, 186, 8);
    const dots = (a: { x: number; y: number }, b: { x: number; y: number }, col: number, alpha: number, r: number) => {
      const n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 8));
      for (let i = 1; i < n; i++) g.fillStyle(col, alpha).fillCircle(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, r);
    };
    for (const [a, b] of [...LINKS, ['mine1', 'forest2'] as [string, string]]) {
      if (!known(a) && !known(b)) continue;
      const both = known(a) && known(b);
      if (b === 'forest2' && a === 'mine1' && !(both && has('quake'))) continue;
      dots(placeOf(a), placeOf(b), both ? 0xf0d49a : 0x8791ac, both ? 0.9 : 0.4, both ? 1.7 : 1.3);
    }
    for (const r of WORLD) {
      if (!r.list.some(([id]) => known(id))) continue;
      const [x, y] = r.label;
      const im = add(s.add.image(0, y - 3, texture(s, `pack-w-${r.art}`, 48, 44, 4, (c) => { c.translate(24, 24); WORLD_ART[r.art](c); })).setScale(0.2));
      const t = add(label(s, x + 12, y, r.name, 14, '#f6e4b8'));
      im.setX(t.x - t.width / 2 - 12);
    }
    this.first = 0;
    for (const p of PLACES) {
      const near = LINKS.some(([a, b]) => (a === p.id && known(b)) || (b === p.id && known(a)));
      if (!known(p.id)) { if (near) { g.fillStyle(0x222b46).fillCircle(p.x, p.y, 6).lineStyle(1.4, 0x7c86a4, 0.7).strokeCircle(p.x, p.y, 6); add(label(s, p.x, p.y - 0.5, '?', 10, '#8b96b4')); } continue; }
      const boss = !!AREAS[p.id].boss;
      g.fillStyle(0x0a0e1c).fillCircle(p.x, p.y, boss ? 9 : 8).fillStyle(boss ? 0xc8503c : 0xe6b45a).fillCircle(p.x, p.y, boss ? 7 : 6).fillStyle(boss ? 0xffa890 : 0xffeab0).fillCircle(p.x - 1.4, p.y - 1.6, 2.4);
      if (p.id === this.area) this.first = this.spots.length;
      this.spot({ x: p.x, y: p.y, w: 46, h: 40, round: true, focus: () => this.survey(p.id), act: () => {} });
    }
    this.plan = add(s.add.graphics());
    this.live = (t) => this.survey(this.area, t);
    this.title.setPosition(X + 30, Y + 264);
    this.note.setPosition(X + 34, Y + 440).setFontSize(13).setColor('#c3cbda');
    this.extra.setOrigin(1, 0).setPosition(X + W - 32, Y + 268).setFontSize(14);
    this.drawn = '';
  }
  private plan!: Phaser.GameObjects.Graphics;
  private drawn = '';

  /** 選んだ場所の見取り図 */
  private survey(id: string, t = this.scene.time.now) {
    this.area = id;
    const beat = Math.floor(t / 90), key = `${id}${beat}`;
    if (key === this.drawn) return;
    const fresh = !this.drawn.startsWith(id);
    this.drawn = key;
    const a = AREAS[id], g = this.plan.clear(), grid = gridOf(id), seen = new Set(state.map[id] ?? []), across = Math.ceil(a.cols / CHUNK);
    const BX = X + 24, BY = Y + 296, BW = W - 48, BH = 142, k = Math.min((BW - 16) / a.cols, (BH - 12) / a.rows), ox = BX + (BW - a.cols * k) / 2, oy = BY + (BH - a.rows * k) / 2;
    g.fillStyle(0x0c1326, 0.75).fillRoundedRect(BX, BY, BW, BH, 8).lineStyle(1, GOLD, 0.45).strokeRoundedRect(BX, BY, BW, BH, 8);
    const lit2 = (x: number, y: number) => seen.has(Math.floor(y / CHUNK) * across + Math.floor(x / CHUNK));
    const COL: Record<number, number> = { [EMPTY]: 0x2b4568, [LEDGE]: 0xd9b070, [CRACKED]: 0x86705f, [THORN]: 0xc8553c };
    for (let y = 0; y < a.rows; y++) for (let x = 0; x < a.cols;) {
      if (!lit2(x, y)) { x++; continue; }
      const c = grid.cells[y][x], cave = grid.cave[y][x];
      let n = x + 1;
      while (n < a.cols && grid.cells[y][n] === c && grid.cave[y][n] === cave && lit2(n, y)) n++;
      g.fillStyle(c === EMPTY && cave ? 0x233450 : COL[c] ?? 0x59658a).fillRect(ox + x * k, oy + y * k, (n - x) * k + 0.3, (c === LEDGE ? 0.55 : 1) * k + 0.3);
      x = n;
    }
    // 立てる地面のふち
    g.fillStyle(0xc4d0e6);
    for (let y = 1; y < a.rows; y++) for (let x = 0; x < a.cols; x++) {
      const solid = (r: number) => grid.cells[r][x] === SOLID || grid.cells[r][x] === CRACKED;
      if (solid(y) && !solid(y - 1) && lit2(x, y)) g.fillRect(ox + x * k, oy + y * k, k + 0.3, 1.5);
    }
    const at = (s: { x: number; row: number }) => ({ x: ox + (s.x + 0.5) * k, y: oy + s.row * k - 4 });
    for (const b of a.bells) if (lit2(b.x, b.row - 1)) { const p = at(b), on = has(`bell:${b.id}`); g.fillStyle(0x0a0e1c).fillTriangle(p.x, p.y - 6.5, p.x - 6.5, p.y + 5, p.x + 6.5, p.y + 5).fillStyle(on ? 0xffd46a : 0x7c86a4).fillTriangle(p.x, p.y - 4.5, p.x - 4.6, p.y + 4, p.x + 4.6, p.y + 4); }
    for (const d of a.doors) if (lit2(d.x, d.row - 1) && d.when()) { const p = at(d); g.fillStyle(0x0a0e1c).fillRect(p.x - 4.5, p.y - 5, 9, 10).fillStyle(0x7fd6c8).fillRect(p.x - 3, p.y - 3.5, 6, 8); }
    for (const e of a.exits) {
      const left = e.side === 'left', col = left ? 0 : a.cols - 1;
      if (!Array.from({ length: a.rows }, (_, r) => r).some((r) => lit2(col, r))) continue;
      const x = left ? ox - 2 : ox + a.cols * k + 2, d = left ? -1 : 1;
      let r = 0;
      while (r < a.rows - 1 && !(grid.cells[r][col] === EMPTY && grid.cells[r + 1][col] !== EMPTY)) r++;
      const y = oy + r * k;
      g.fillStyle(0x7fd6c8).fillTriangle(x + d * 6, y, x, y - 5, x, y + 5);
    }
    if (this.here.area === id) {
      const x = ox + (this.here.x / TILE) * k, y = oy + (this.here.y / TILE - 0.8) * k, p = (t / 900) % 1;
      g.lineStyle(1.6, 0xff8a6a, 1 - p).strokeCircle(x, y, 4 + p * 9);
      g.fillStyle(0x2a0f14).fillCircle(x, y, 5).fillStyle(0xff6a4a).fillCircle(x, y, 3.8).fillStyle(0xfff0e0).fillCircle(x - 1, y - 1, 1.4);
    }
    const h = placeOf(this.here.area);
    if (h) { const p = (t / 900) % 1; g.lineStyle(2, 0xff8a6a, 1 - p).strokeCircle(h.x, h.y, 8 + p * 9).fillStyle(0x2a0f14).fillCircle(h.x, h.y - 13, 5).fillTriangle(h.x - 4.4, h.y - 11, h.x + 4.4, h.y - 11, h.x, h.y - 4).fillStyle(0xff6a4a).fillCircle(h.x, h.y - 13, 3.8).fillTriangle(h.x - 3, h.y - 11, h.x + 3, h.y - 11, h.x, h.y - 6); }
    if (!fresh) return;
    const v = a.items.filter((i) => i.id.startsWith('voice:')), count = (l: { id: string }[], pre: string) => `${l.filter((i) => has(pre + i.id)).length} / ${l.length}`;
    const info = [a.bells.length ? `小鐘 ${count(a.bells, 'bell:')}` : '', v.length ? `遺声 ${count(v, '')}` : ''].filter(Boolean).join('    ');
    this.tell(a.name + (this.here.area === id ? '  (いまここ)' : ''), seen.size ? `目的:${objective() || 'なし'}` : '見取り図は、その場所を歩くと記される。', info);
  }
}

/** 持ち物の画面に立つ主人公 */
function pose(r: ReturnType<typeof heroRig>, cape: Phaser.GameObjects.Graphics, t: number, armed: boolean) {
  const b = Math.sin(t / 620) * 0.5, hy = -17.8 - b * 0.4;
  for (const [n, k] of [['', 1], ['B', -1]] as const) {
    const fx = k * 4, fy = -2.6, j = knee(k * 1.6, hy, fx, fy, LEN.thigh, LEN.shin, 1);
    r.bone(`thigh${n}`, k * 1.6, hy, j.x, j.y, LEN.thigh).put(`shin${n}`, j.x, j.y, (Math.atan2(fy - j.y, fx - j.x) * 180) / Math.PI - 90);
  }
  r.put('torso', 0, hy, 0).put('wrap', 0.4, hy - 15.4 - b, 0).put('back', 1.2, hy - 22.6 - b, 0).frame('head', t % 3700 < 120 ? 'shut' : 'head').put('head', 1.2, hy - 22.6 - b, 0);
  const hx = armed ? 10 : 5.4, wy = armed ? hy - 5 - b * 0.5 : hy + 0.6, e = knee(2.2, hy - 12.6, hx, wy, LEN.upper, LEN.fore, -1);
  r.bone('upper', 2.2, hy - 12.6, e.x, e.y, LEN.upper).bone('fore', e.x, e.y, hx, wy, LEN.fore).show('sword', armed).put('sword', hx, wy, -68 + b * 2);
  const o = knee(-3, hy - 12.6, -7.4, hy - 1, LEN.upper, LEN.fore, -1);
  r.bone('upperB', -3, hy - 12.6, o.x, o.y, LEN.upper).bone('foreB', o.x, o.y, -7.4, hy - 1, LEN.fore);
  const c = cape.clear();
  for (const [w, col, dy] of [[1, dim(SCARF, 0.65), 0], [0, SCARF, 0], [-1.6, lit(SCARF, 0.35), -0.9]] as const)
    for (let i = 0; i < 15; i++) c.fillStyle(col).fillCircle(-3.5 - i * 1.15 + i * i * 0.035, hy - 14 + i * 0.35 + i * i * 0.075 + Math.sin(t / 300 - i * 0.45) * i * 0.11 + dy, Math.max(0.3, 3 + Math.sin(i / 4) * 0.8 - i * 0.05 + w));
  if (armed) star(cape, 21, hy - 34, 1.6 + Math.sin(t / 300) * 1.4);
}
