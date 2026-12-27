import { vivid } from './paint';
import { TILE } from './config';
import * as story from './story';
import { HINTS, type Lines } from './story';
import type { PhantomDef, VentDef } from './phantom';
import type { PoolDef } from './water';
import type { WindDef } from './wind';
import { has } from './state';

export const EMPTY = 0;
export const SOLID = 1;
/** 下から通り抜けられる足場 */
export const LEDGE = 2;
/** 「震波」で壊せる、ひびの入った岩 */
export const CRACKED = 3;
/** 触れると傷つく床。森では茨、鉱山では溶けた鉄 */
export const THORN = 4;

export class Grid {
  readonly cells: number[][];
  /** 地中の空洞。空ではなく土の壁を背景に描く */
  readonly cave: boolean[][];
  constructor(readonly cols: number, readonly rows: number) {
    this.cells = Array.from({ length: rows }, () => Array<number>(cols).fill(EMPTY));
    this.cave = Array.from({ length: rows }, () => Array<boolean>(cols).fill(false));
  }
  fill(x0: number, x1: number, y0: number, y1: number, tile = SOLID) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.cells[y][x] = tile;
  }
  ground(x0: number, x1: number, top: number) { this.fill(x0, x1, top, this.rows - 1); }
  ledge(x0: number, x1: number, row: number) { this.fill(x0, x1, row, row, LEDGE); }
  dig(x0: number, x1: number, y0: number, y1: number) {
    this.fill(x0, x1, y0, y1, EMPTY);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.cave[y][x] = true;
  }
  at(px: number, py: number) { return this.cells[Math.floor(py / TILE)]?.[Math.floor(px / TILE)] ?? EMPTY; }
}

export type EnemyKind = 'slime' | 'bat' | 'boar' | 'stag' | 'skeleton' | 'bug' | 'golem' | 'forge' | 'harpy' | 'sprite' | 'archer' | 'sylphe' | 'soldier' | 'mirror' | 'serpent' | 'choir' | 'knight' | 'olga' | 'greatbell';
export interface Spot { x: number; row: number }
export interface Exit { side: 'left' | 'right'; to: string; at: Spot }
export interface Trigger { flag: string; from: number; to: number; minRow?: number; maxRow?: number; lines: Lines; when?: () => boolean }
export type DecorKind = 'house' | 'workshop' | 'lamp' | 'trunk' | 'shrine' | 'fence' | 'minedoor' | 'beam' | 'lantern' | 'crystal' | 'furnace' | 'stairs' | 'flag' | 'nest' | 'pillar' | 'arch' | 'boat' | 'wagon';
export interface Rect { x0: number; x1: number; y0: number; y1: number }
export interface BossDef { kind: EnemyKind; title: string; flag: string; intro: Lines; end: Lines; wakeAt: number; gold: number; /** 倒したあとに進む場所。なければ村へ戻る */ next?: { area: string; at: Spot } }

export interface AreaDef {
  id: string;
  name: string;
  theme: () => ThemeName;
  cols: number;
  rows: number;
  build: (g: Grid) => void;
  exits: Exit[];
  bells: (Spot & { id: string; name: string })[];
  enemies: (Spot & { kind: EnemyKind; /** 終章の強い個体 */ elite?: boolean })[];
  /** voice: で始まるものは遺声、heart: は体力の器、xp: は経験値 */
  items: (Spot & { id: string })[];
  gates: { id: string; x: number; top: number; bottom: number; fog?: boolean }[];
  chimes: (Spot & { gate: string })[];
  mushrooms: Spot[];
  signs: (Spot & { key: string; touch: string })[];
  triggers: Trigger[];
  cracks: (Rect & { id: string })[];
  /** 線路。両端に乗り場がある */
  rails: { from: number; to: number; row: number }[];
  /** 下を通ると落ちてくる岩。row は天井の下端 */
  rocks: Spot[];
  notes: (Spot & { label: string; lines: Lines })[];
  doors: (Spot & { to: string; at: Spot; label: string; when: () => boolean })[];
  winds: WindDef[];
  /** 乗ると崩れる足場 */
  crumbles: { x0: number; x1: number; row: number }[];
  /** 共鳴鎖で飛びつく輪 */
  rings: Spot[];
  /** 水位の変わる水。同じ id のものは一緒に動く。水門の鐘は chimes に tide:ID で置く */
  pools: PoolDef[];
  /** 現れては消える足場 */
  phantoms: PhantomDef[];
  /** 「静寂」で止める噴霧。on と off があれば、吹いたりやんだりする */
  vents: VentDef[];
  boss?: BossDef;
  decor: (Spot & { kind: DecorKind; tint?: number })[];
}

export type ThemeName = 'night' | 'dawn' | 'forest' | 'deep' | 'canopy' | 'dusk' | 'mine' | 'foundry' | 'forge' | 'cliff' | 'ridge' | 'storm' | 'sunken' | 'avenue' | 'sanctum' | 'capital' | 'belfry' | 'crown';
export interface Theme {
  sky: [number, number]; sun: number; far: number; mid: number; near: number; fog: number;
  soil: number; deep: number; stone: number; grass: number; tip: number;
  /** 暗さ。0 なら明かりの処理をしない */
  dark?: number;
  /** 溶けた鉄が流れる場所か */
  lava?: boolean;
  /** 背景を森ではなく岩の峰にする */
  peaks?: boolean;
  /** 背景を沈んだ都の家並みにする */
  /** 家並みの傾き */ lean?: number; ruins?: boolean;
  /** 背景を塔の内側にする */
  tower?: boolean;
}
const BASE: Record<ThemeName, Theme> = {
  night: { sky: [0x1c2f4a, 0x5d7f8f], sun: 0xe8eef0, far: 0x3f5c70, mid: 0x33505f, near: 0x263f4d, fog: 0.22, soil: 0x3b4650, deep: 0x2b353f, stone: 0x4c5963, grass: 0x4a7a6b, tip: 0x6b9c82 },
  dawn: { sky: [0x6fa3b8, 0xf6d3a0], sun: 0xfff2cc, far: 0x93a9a6, mid: 0x7c9c8a, near: 0x5c8370, fog: 0.05, soil: 0x6b5a48, deep: 0x4f4338, stone: 0x857258, grass: 0x74a852, tip: 0xa6d06a },
  forest: { sky: [0x365a70, 0xe0bd8c], sun: 0xffecc0, far: 0x6f8b93, mid: 0x4d707a, near: 0x33535d, fog: 0.13, soil: 0x3a4a45, deep: 0x2c3b3a, stone: 0x4b5d55, grass: 0x5f9a5c, tip: 0x8cc56d },
  deep: { sky: [0x1f4346, 0x7fa58a], sun: 0xe9f5cf, far: 0x4c7470, mid: 0x355c58, near: 0x234542, fog: 0.17, soil: 0x3b4238, deep: 0x2a302b, stone: 0x525a48, grass: 0x4f8a4e, tip: 0x86bb58 },
  canopy: { sky: [0x4a86a0, 0xf4cf86], sun: 0xfff0c0, far: 0x8aa9a4, mid: 0x6d9a84, near: 0x4d7d68, fog: 0.1, soil: 0x6d4f38, deep: 0x553c2c, stone: 0x86654a, grass: 0x6ea84f, tip: 0xa5d164 },
  mine: { sky: [0x14181f, 0x2b3138], sun: 0x2b3138, far: 0x222830, mid: 0x1f252d, near: 0x1a1f26, fog: 0.04, soil: 0x565a66, deep: 0x3f434e, stone: 0x6a6f7c, grass: 0x7a7468, tip: 0x9a927f, dark: 0.74, lava: true },
  foundry: { sky: [0x1c1414, 0x3a2420], sun: 0x3a2420, far: 0x2b1d1b, mid: 0x261a19, near: 0x201615, fog: 0.04, soil: 0x63504a, deep: 0x483a37, stone: 0x7a635a, grass: 0x8a6a52, tip: 0xb08a66, dark: 0.6, lava: true },
  forge: { sky: [0x1c1212, 0x5a2a1e], sun: 0xffa050, far: 0x3a221e, mid: 0x301c1a, near: 0x261615, fog: 0.06, soil: 0x5c4a48, deep: 0x433635, stone: 0x745c56, grass: 0x8a6450, tip: 0xc08a60, dark: 0.18, lava: true },
  cliff: { sky: [0x5a9cb8, 0xe6ecd8], sun: 0xfff6d8, far: 0xa5bfc4, mid: 0x86a8ae, near: 0x688c94, fog: 0.13, soil: 0x7d7264, deep: 0x5f574e, stone: 0x958975, grass: 0x86a860, tip: 0xbccf82, peaks: true },
  ridge: { sky: [0x4c7ea8, 0xf3d9a8], sun: 0xfff0c4, far: 0xa3aebd, mid: 0x8394a8, near: 0x637890, fog: 0.13, soil: 0x74686a, deep: 0x574e54, stone: 0x8d7f7c, grass: 0x98a45c, tip: 0xcfc67c, peaks: true },
  storm: { sky: [0x2c3456, 0x9a8fa8], sun: 0xe4dcec, far: 0x6d6f8c, mid: 0x545a7a, near: 0x414868, fog: 0.11, soil: 0x565468, deep: 0x403f52, stone: 0x6c6a7e, grass: 0x6f8f86, tip: 0xa3bda6, peaks: true },
  sunken: { lean: 0.07, sky: [0x1f5468, 0x9fd0c4], sun: 0xe9fbf0, far: 0x5f9aa2, mid: 0x46808c, near: 0x336773, fog: 0.16, soil: 0x5b7078, deep: 0x44565f, stone: 0x748b93, grass: 0x4f9a88, tip: 0x8ccdb0, ruins: true },
  avenue: { lean: 0.07, sky: [0x263a63, 0xa9b4d6], sun: 0xf0f0ff, far: 0x7286ae, mid: 0x586c96, near: 0x42547c, fog: 0.17, soil: 0x5f6680, deep: 0x474d64, stone: 0x7a829e, grass: 0x6a8aa0, tip: 0xa9c8d2, ruins: true },
  sanctum: { sky: [0x2a2446, 0x9c86a4], sun: 0xffe9c8, far: 0x6c5f86, mid: 0x54496e, near: 0x3f3658, fog: 0.13, soil: 0x5c556e, deep: 0x453f55, stone: 0x776f8c, grass: 0x7d7a96, tip: 0xc2b0b8, ruins: true },
  capital: { sky: [0x2f2748, 0xe08a62], sun: 0xffe0b0, far: 0x86617a, mid: 0x664a68, near: 0x483654, fog: 0.14, soil: 0x6b5a68, deep: 0x4c404e, stone: 0x87748a, grass: 0x9a7d62, tip: 0xdcb888, ruins: true },
  belfry: { sky: [0x4a3a66, 0xf0a878], sun: 0xffe6b8, far: 0x7a5a7c, mid: 0x5c4664, near: 0x423450, fog: 0, soil: 0x6a5d6e, deep: 0x4a4152, stone: 0x857690, grass: 0xa8844e, tip: 0xe8c77c, tower: true },
  crown: { sky: [0x241f44, 0xc77a8e], sun: 0xfff0d8, far: 0x5f4c78, mid: 0x4a3c64, near: 0x382f50, fog: 0.2, soil: 0x5c5268, deep: 0x40394c, stone: 0x776b88, grass: 0xa8844e, tip: 0xe8c77c, ruins: true },
  dusk: { sky: [0x3a2f55, 0xd9826b], sun: 0xffd9a8, far: 0x6d5570, mid: 0x553f5c, near: 0x3a2d48, fog: 0.16, soil: 0x45394a, deep: 0x322a38, stone: 0x5a4b5e, grass: 0x6d8a52, tip: 0xa0b463 },
};
/** 絵柄に合わせて、どの場所の色も澄んだ明るい色にそろえる */
const brighten = (t: Theme): Theme => {
  const cave = !!t.dark, v = (c: number, sat: number, up: number) => vivid(c, sat, cave ? up * 0.8 : up);
  return {
    ...t, sky: [v(t.sky[0], 1.45, 0.1), v(t.sky[1], 1.3, 0.16)], far: v(t.far, 1.4, 0.2), mid: v(t.mid, 1.45, 0.16), near: v(t.near, 1.5, 0.12),
    soil: v(t.soil, 1.45, 0.24), deep: v(t.deep, 1.45, 0.17), stone: v(t.stone, 1.3, 0.28), grass: v(t.grass, 1.5, 0.12), tip: v(t.tip, 1.45, 0.14),
    fog: t.fog * 0.7, ...(t.dark ? { dark: t.dark * 0.72 } : {}),
  };
};
export const THEMES = Object.fromEntries(Object.entries(BASE).map(([k, t]) => [k, brighten(t)])) as Record<ThemeName, Theme>;

const none = { bells: [], enemies: [], items: [], gates: [], chimes: [], mushrooms: [], signs: [], triggers: [], decor: [], cracks: [], rails: [], rocks: [], notes: [], doors: [], winds: [], crumbles: [], rings: [], pools: [], phantoms: [], vents: [] };

const village: AreaDef = {
  ...none,
  id: 'village', name: 'カンパネ村', cols: 92, rows: 20,
  theme: () => (has('boss') ? 'dawn' : 'night'),
  build(g) {
    g.ground(0, 91, 15);
    g.fill(0, 2, 0, 14);
  },
  exits: [{ side: 'right', to: 'forest1', at: { x: 2, row: 17 } }],
  doors: [
    { x: 4, row: 15, to: 'mine1', at: { x: 2, row: 18 }, label: '鉱山へ入る', when: () => has('ch1') },
    { x: 78, row: 15, to: 'cliff1', at: { x: 3, row: 24 }, label: '断崖への石段を登る', when: () => has('ch2') },
    { x: 62, row: 15, to: 'tower1', at: { x: 4, row: 22 }, label: '馬車で王都へ向かう', when: () => has('ch4') }],
  bells: [{ id: 'village', name: 'カンパネ村', x: 44, row: 15 }],
  enemies: [{ kind: 'slime', x: 54, row: 15 }, { kind: 'slime', x: 63, row: 15 }, { kind: 'slime', x: 69, row: 15 }],
  gates: [{ id: 'fog:sword', x: 40, top: 0, bottom: 14, fog: true }, { id: 'fog:olga', x: 86, top: 0, bottom: 14, fog: true }],
  signs: [
    { x: 22, row: 15, key: '← → で移動\nE で調べる・話す', touch: '◀ ▶ で移動\n「調」で調べる・話す' },
    { x: 48, row: 15, key: 'J で剣を振る\n続けて押すと3連撃', touch: '剣のボタンで攻撃\n続けて押すと3連撃' },
    { x: 16, row: 15, key: '西:沈んだ鉱山', touch: '西:沈んだ鉱山' },
    { x: 84, row: 15, key: '東:ざわめきの森', touch: '東:ざわめきの森' },
  ],
  decor: [
    { kind: 'minedoor', x: 4, row: 15 }, { kind: 'stairs', x: 78, row: 15 }, { kind: 'workshop', x: 11, row: 15 }, { kind: 'lamp', x: 18, row: 15 }, { kind: 'house', x: 30, row: 15, tint: 0xb5614c },
    { kind: 'wagon', x: 62, row: 15 }, { kind: 'fence', x: 37, row: 15 }, { kind: 'house', x: 58, row: 15, tint: 0x5c8fb0 }, { kind: 'lamp', x: 51, row: 15 },
    { kind: 'house', x: 72, row: 15, tint: 0x7d8f58 }, { kind: 'fence', x: 81, row: 15 },
  ],
};

const forest1: AreaDef = {
  ...none,
  id: 'forest1', name: 'ざわめきの森', theme: () => 'forest', cols: 150, rows: 22,
  build(g) {
    g.ground(0, 18, 17);
    g.ground(22, 60, 17);
    g.fill(30, 40, 15, 16);
    g.ledge(49, 53, 10);
    g.fill(55, 57, 16, 16, THORN);
    g.ledge(63, 65, 15);
    g.ledge(68, 70, 14);
    g.ground(73, 95, 13);
    g.ledge(80, 83, 10);
    g.ledge(86, 88, 7);
    g.ground(96, 112, 17);
    g.ledge(97, 99, 15);
    g.ledge(115, 117, 16);
    g.ledge(120, 122, 15);
    g.ground(125, 149, 14);
    g.ledge(132, 134, 8);
    g.fill(146, 149, 12, 13);
  },
  exits: [{ side: 'left', to: 'village', at: { x: 89, row: 15 } }, { side: 'right', to: 'forest2', at: { x: 2, row: 18 } }],
  bells: [{ id: 'f1a', name: 'ざわめきの森・入口', x: 9, row: 17 }, { id: 'f1b', name: 'ざわめきの森・中ほど', x: 103, row: 17 }],
  enemies: [
    { kind: 'slime', x: 27, row: 17 }, { kind: 'slime', x: 36, row: 15 }, { kind: 'bat', x: 45, row: 13 },
    { kind: 'bat', x: 78, row: 9 }, { kind: 'slime', x: 84, row: 13 }, { kind: 'bat', x: 90, row: 9 },
    { kind: 'bat', x: 118, row: 11 }, { kind: 'boar', x: 138, row: 14 },
  ],
  items: [{ id: 'heart:f1', x: 51, row: 10 }, { id: 'voice:f1a', x: 87, row: 7 }, { id: 'voice:f1b', x: 133, row: 8 }],
  mushrooms: [{ x: 46, row: 17 }],
  signs: [
    { x: 15, row: 17, key: 'Space でジャンプ\n長く押すと高く跳ぶ', touch: '上向きのボタンでジャンプ\n長く押すと高く跳ぶ' },
    { x: 43, row: 17, key: 'きのこに乗ると\n大きく跳ねる', touch: 'きのこに乗ると\n大きく跳ねる' },
  ],
  triggers: [
    { flag: 'hint:bell', from: 4, to: 14, lines: HINTS.bell },
    { flag: 'hint:boar', from: 125, to: 130, lines: HINTS.boar },
    { flag: 'hint:high', from: 134, to: 145, lines: HINTS.high },
  ],
};

const forest2: AreaDef = {
  ...none,
  id: 'forest2', name: '森の深み', theme: () => 'deep', cols: 130, rows: 34,
  build(g) {
    g.ground(0, 129, 18);
    // 祠へ降りる縦穴と空洞
    g.dig(28, 31, 18, 23);
    g.dig(5, 42, 24, 29);
    g.dig(32, 36, 21, 23);
    g.fill(38, 38, 24, 26);
    g.fill(17, 19, 29, 29, THORN);
    g.ledge(28, 29, 27);
    g.ledge(30, 31, 24);
    g.ledge(28, 29, 21);
    // 隠し足場
    g.ledge(24, 26, 11);
    g.ledge(18, 20, 9);
    // 最初の扉
    g.fill(44, 46, 0, 13);
    g.fill(58, 60, 17, 17, THORN);
    g.fill(64, 75, 18, 33, EMPTY);
    g.ledge(66, 67, 17);
    g.ledge(70, 71, 15);
    g.fill(76, 84, 15, 17);
    g.ledge(80, 82, 12);
    // 2つ目の扉
    g.fill(92, 94, 0, 13);
    // ひびの下の空洞
    g.dig(117, 125, 21, 24);
    g.dig(121, 122, 18, 20);
  },
  exits: [{ side: 'left', to: 'forest1', at: { x: 147, row: 12 } }, { side: 'right', to: 'forest3', at: { x: 2, row: 52 } }],
  bells: [{ id: 'f2a', name: '森の深み・縦穴のそば', x: 12, row: 18 }, { id: 'f2b', name: '森の深み・出口', x: 100, row: 18 }],
  enemies: [
    { kind: 'slime', x: 24, row: 18 }, { kind: 'bat', x: 36, row: 13 },
    { kind: 'slime', x: 23, row: 30 }, { kind: 'boar', x: 13, row: 30 },
    { kind: 'boar', x: 53, row: 18 }, { kind: 'bat', x: 68, row: 12 }, { kind: 'bat', x: 74, row: 11 },
    { kind: 'slime', x: 80, row: 15 }, { kind: 'slime', x: 88, row: 18 },
    { kind: 'boar', x: 110, row: 18 }, { kind: 'bat', x: 114, row: 13 }, { kind: 'slime', x: 118, row: 18 },
  ],
  items: [
    { id: 'resonance', x: 7, row: 30 }, { id: 'heart:f2', x: 41, row: 30 },
    { id: 'voice:f2a', x: 19, row: 9 }, { id: 'voice:f2b', x: 119, row: 25 },
  ],
  gates: [{ id: 'gate:a', x: 44, top: 14, bottom: 17 }, { id: 'gate:c', x: 38, top: 27, bottom: 29 }, { id: 'gate:d', x: 92, top: 14, bottom: 17 }],
  cracks: [{ id: 'crack:f2', x0: 121, x1: 122, y0: 18, y1: 20 }],
  doors: [{ x: 124, row: 25, to: 'mine1', at: { x: 58, row: 28 }, label: '鉱山への抜け道', when: () => true }],
  chimes: [{ x: 41, row: 10, gate: 'gate:a' }, { x: 34, row: 22, gate: 'gate:c' }, { x: 89, row: 9, gate: 'gate:d' }],
  mushrooms: [{ x: 22, row: 18 }],
  signs: [{ x: 41, row: 18, key: 'K で響弾を放つ\n近くの的をねらう', touch: '「響」で響弾を放つ\n近くの的をねらう' }],
  triggers: [
    { flag: 'hint:gate', from: 35, to: 43, lines: HINTS.gate, when: () => !has('resonance') },
    { flag: 'hint:crack', from: 119, to: 124, lines: HINTS.crack, when: () => !has('quake') },
  ],
  decor: [{ kind: 'minedoor', x: 124, row: 25 }, { kind: 'shrine', x: 7, row: 30 }],
};

const forest3: AreaDef = {
  ...none,
  id: 'forest3', name: 'ささやきの大樹', theme: () => 'canopy', cols: 56, rows: 56,
  build(g) {
    g.ground(0, 55, 52);
    g.fill(0, 0, 0, 47);
    g.fill(55, 55, 11, 51);
    g.fill(55, 55, 0, 5);
    g.ledge(10, 14, 49);
    g.ledge(16, 20, 46);
    g.ledge(23, 27, 43);
    g.fill(30, 44, 41, 42);
    g.ledge(46, 49, 38);
    g.ledge(50, 53, 35);
    g.fill(34, 47, 32, 33);
    g.fill(12, 31, 26, 27);
    g.ledge(5, 9, 23);
    g.ledge(10, 14, 20);
    g.ledge(17, 21, 17);
    g.fill(24, 42, 15, 16);
    g.fill(34, 35, 0, 10);
    g.fill(27, 28, 14, 14, THORN);
    g.ledge(44, 47, 12);
    g.fill(49, 55, 10, 11);
  },
  exits: [{ side: 'left', to: 'forest2', at: { x: 127, row: 18 } }, { side: 'right', to: 'arena', at: { x: 3, row: 16 } }],
  bells: [
    { id: 'f3a', name: 'ささやきの大樹・根元', x: 6, row: 52 }, { id: 'f3b', name: 'ささやきの大樹・中ほど', x: 25, row: 26 },
    { id: 'f3c', name: 'ささやきの大樹・頂', x: 51, row: 10 },
  ],
  enemies: [
    { kind: 'slime', x: 24, row: 52 }, { kind: 'boar', x: 42, row: 52 }, { kind: 'bat', x: 18, row: 42 },
    { kind: 'boar', x: 38, row: 41 }, { kind: 'bat', x: 47, row: 34 }, { kind: 'slime', x: 40, row: 32 },
    { kind: 'slime', x: 18, row: 26 }, { kind: 'bat', x: 12, row: 17 }, { kind: 'slime', x: 31, row: 15 },
    { kind: 'boar', x: 39, row: 15 },
  ],
  items: [{ id: 'xp:f3a', x: 52, row: 52 }, { id: 'xp:f3b', x: 45, row: 32 }],
  gates: [{ id: 'gate:e', x: 34, top: 11, bottom: 14 }],
  chimes: [{ x: 31, row: 7, gate: 'gate:e' }],
  mushrooms: [{ x: 35, row: 32 }],
  triggers: [
    { flag: 'hint:tree', from: 8, to: 14, minRow: 47, lines: HINTS.tree },
    { flag: 'hint:summit', from: 49, to: 54, lines: HINTS.summit, when: () => !has('boss') },
  ],
  decor: [{ kind: 'trunk', x: 28, row: 52 }],
};

const arena: AreaDef = {
  ...none,
  id: 'arena', name: '大鹿の広場', theme: () => 'dusk', cols: 36, rows: 20,
  build(g) {
    g.ground(0, 35, 16);
    g.fill(0, 0, 0, 11);
    g.fill(35, 35, 0, 15);
  },
  exits: [{ side: 'left', to: 'forest3', at: { x: 53, row: 10 } }],
  enemies: [{ kind: 'stag', x: 26, row: 16 }],
  boss: { kind: 'stag', title: '大鹿ヴォルン', flag: 'boss', intro: story.BOSS_INTRO, end: story.BOSS_END, wakeAt: 9, gold: 60 },
};

// --- 第2章 沈んだ鉱山 ---

const mine1: AreaDef = {
  ...none,
  id: 'mine1', name: '沈んだ鉱山', theme: () => 'mine', cols: 130, rows: 30,
  build(g) {
    g.fill(0, 129, 0, 29);
    g.dig(0, 20, 10, 17);
    g.dig(21, 45, 12, 17);
    g.dig(46, 60, 12, 21);
    g.ledge(47, 49, 20);
    // 底の抜けた縦穴と、途中の隠し穴
    g.dig(61, 72, 8, 29);
    g.dig(50, 60, 24, 27);
    g.ledge(61, 62, 27);
    g.ledge(65, 66, 24);
    g.ledge(66, 67, 21);
    g.ledge(62, 64, 20);
    g.ledge(67, 69, 18);
    g.dig(73, 95, 8, 17);
    g.ledge(84, 86, 15);
    g.ledge(89, 91, 12);
    g.fill(92, 95, 10, 11);
    g.dig(96, 103, 12, 17);
    g.fill(100, 100, 12, 13);
    g.dig(104, 129, 8, 17);
    g.ledge(106, 108, 15);
    g.ledge(111, 113, 12);
  },
  exits: [{ side: 'left', to: 'village', at: { x: 4, row: 15 } }, { side: 'right', to: 'mine2', at: { x: 2, row: 20 } }],
  bells: [{ id: 'm1a', name: '沈んだ鉱山・入口', x: 8, row: 18 }, { id: 'm1b', name: '沈んだ鉱山・奥', x: 124, row: 18 }],
  enemies: [
    { kind: 'bat', x: 28, row: 14 }, { kind: 'skeleton', x: 40, row: 18 }, { kind: 'bug', x: 52, row: 22 }, { kind: 'bug', x: 57, row: 22 },
    { kind: 'bat', x: 68, row: 13 }, { kind: 'skeleton', x: 80, row: 18 }, { kind: 'bug', x: 92, row: 18 },
    { kind: 'skeleton', x: 110, row: 18 }, { kind: 'bug', x: 116, row: 18 }, { kind: 'bat', x: 119, row: 12 },
  ],
  items: [{ id: 'heart:m1', x: 51, row: 28 }, { id: 'voice:m1a', x: 95, row: 10 }, { id: 'gold:m1', x: 112, row: 12 }],
  gates: [{ id: 'gate:m1', x: 100, top: 14, bottom: 17 }],
  doors: [{ x: 58, row: 28, to: 'forest2', at: { x: 124, row: 25 }, label: '森への抜け道', when: () => has('quake') }],
  chimes: [{ x: 91, row: 9, gate: 'gate:m1' }],
  rocks: [{ x: 24, row: 12 }, { x: 33, row: 12 }, { x: 36, row: 12 }, { x: 77, row: 8 }, { x: 106, row: 8 }],
  signs: [{ x: 21, row: 18, key: '落石注意\n天井のひびを見よ', touch: '落石注意\n天井のひびを見よ' }],
  notes: [{ x: 105, row: 18, label: '採掘記録を読む', lines: story.NOTES.m1 }],
  triggers: [
    { flag: 'hint:skeleton', from: 33, to: 38, lines: HINTS.skeleton },
    { flag: 'hint:bug', from: 45, to: 48, lines: HINTS.bug },
  ],
  decor: [
    { kind: 'lantern', x: 4, row: 18 }, { kind: 'beam', x: 12, row: 18 }, { kind: 'lantern', x: 17, row: 18 }, { kind: 'beam', x: 30, row: 18 },
    { kind: 'lantern', x: 43, row: 18 }, { kind: 'crystal', x: 55, row: 22 }, { kind: 'crystal', x: 54, row: 28 }, { kind: 'minedoor', x: 58, row: 28 }, { kind: 'lantern', x: 74, row: 18 },
    { kind: 'beam', x: 82, row: 18 }, { kind: 'crystal', x: 93, row: 10 }, { kind: 'lantern', x: 98, row: 18 }, { kind: 'beam', x: 108, row: 18 },
    { kind: 'crystal', x: 115, row: 18 }, { kind: 'lantern', x: 127, row: 18 },
  ],
};

const mine2: AreaDef = {
  ...none,
  id: 'mine2', name: 'トロッコ坑道', theme: () => 'mine', cols: 190, rows: 30,
  build(g) {
    g.fill(0, 189, 0, 29);
    g.dig(0, 18, 12, 19);
    g.dig(19, 121, 10, 19);
    for (const [a, b] of [[30, 35], [56, 61], [90, 95]]) g.dig(a, b, 20, 29);
    g.fill(45, 47, 19, 19, THORN);
    g.fill(72, 79, 19, 19);
    g.fill(105, 107, 19, 19, THORN);
    g.dig(122, 150, 8, 19);
    // ひびの下の旧坑道
    g.dig(138, 140, 20, 21);
    g.dig(126, 189, 22, 27);
    g.ledge(140, 140, 22);
    g.ledge(141, 143, 25);
    g.dig(108, 122, 22, 27);
    g.dig(123, 125, 22, 27);
  },
  exits: [{ side: 'left', to: 'mine1', at: { x: 127, row: 18 } }, { side: 'right', to: 'mine3', at: { x: 2, row: 16 } }],
  bells: [
    { id: 'm2a', name: 'トロッコ坑道・乗り場', x: 6, row: 20 }, { id: 'm2b', name: 'トロッコ坑道・終点', x: 126, row: 20 },
    { id: 'm2c', name: '旧坑道の出口', x: 183, row: 28 },
  ],
  enemies: [
    { kind: 'bat', x: 52, row: 15 }, { kind: 'bat', x: 100, row: 15 }, { kind: 'golem', x: 137, row: 20 },
    { kind: 'skeleton', x: 150, row: 28 }, { kind: 'skeleton', x: 158, row: 28 }, { kind: 'bug', x: 154, row: 28 },
    { kind: 'golem', x: 170, row: 28 }, { kind: 'bug', x: 176, row: 28 },
  ],
  items: [
    { id: 'quake', x: 147, row: 20 }, { id: 'voice:m2a', x: 59, row: 18 }, { id: 'heart:m2', x: 110, row: 28 }, { id: 'gold:m2', x: 164, row: 28 },
  ],
  cracks: [{ id: 'crack:m2a', x0: 138, x1: 140, y0: 20, y1: 21 }, { id: 'crack:m2b', x0: 123, x1: 125, y0: 22, y1: 27 }],
  rails: [{ from: 13, to: 118, row: 20 }],
  rocks: [{ x: 148, row: 22 }, { x: 161, row: 22 }, { x: 166, row: 22 }],
  signs: [{ x: 10, row: 20, key: 'トロッコは止まらない\n穴は Space で跳べ', touch: 'トロッコは止まらない\n穴は上向きのボタンで跳べ' }],
  notes: [{ x: 130, row: 20, label: '採掘記録を読む', lines: story.NOTES.m2 }],
  triggers: [
    { flag: 'hint:golem', from: 128, to: 132, lines: HINTS.golem },
    { flag: 'hint:quake', from: 134, to: 142, lines: HINTS.quake, when: () => has('quake') && !has('crack:m2a') },
  ],
  decor: [
    { kind: 'lantern', x: 3, row: 20 }, { kind: 'beam', x: 15, row: 20 }, { kind: 'lantern', x: 28, row: 20 }, { kind: 'lantern', x: 37, row: 20 }, { kind: 'crystal', x: 43, row: 20 },
    { kind: 'lantern', x: 54, row: 20 }, { kind: 'lantern', x: 63, row: 20 }, { kind: 'beam', x: 68, row: 20 }, { kind: 'lantern', x: 76, row: 19 }, { kind: 'lantern', x: 88, row: 20 },
    { kind: 'lantern', x: 97, row: 20 }, { kind: 'crystal', x: 103, row: 20 }, { kind: 'lantern', x: 112, row: 20 }, { kind: 'lantern', x: 122, row: 20 }, { kind: 'crystal', x: 134, row: 20 },
    { kind: 'shrine', x: 147, row: 20 }, { kind: 'crystal', x: 116, row: 28 }, { kind: 'crystal', x: 131, row: 28 }, { kind: 'lantern', x: 146, row: 28 }, { kind: 'beam', x: 156, row: 28 },
    { kind: 'crystal', x: 168, row: 28 }, { kind: 'lantern', x: 180, row: 28 }, { kind: 'lantern', x: 187, row: 28 },
  ],
};

const mine3: AreaDef = {
  ...none,
  id: 'mine3', name: '古い鋳造所', theme: () => 'foundry', cols: 100, rows: 38,
  build(g) {
    g.fill(0, 99, 0, 37);
    g.dig(0, 30, 8, 15);
    g.dig(26, 28, 16, 17);
    g.dig(8, 55, 18, 25);
    g.ledge(28, 28, 18);
    g.ledge(28, 30, 21);
    g.ledge(31, 33, 23);
    g.fill(43, 45, 25, 25, THORN);
    g.dig(56, 56, 22, 25);
    g.dig(57, 90, 8, 25);
    // ひびの下の遺声
    g.dig(60, 62, 26, 27);
    g.dig(57, 72, 28, 33);
    g.ledge(62, 62, 28);
    g.ledge(63, 64, 31);
    g.fill(67, 69, 25, 25, THORN);
    g.fill(76, 81, 25, 25, THORN);
    g.ledge(71, 74, 23);
    g.ledge(77, 80, 20);
    g.fill(84, 90, 17, 25);
    g.ledge(70, 73, 17);
    // 二段ジャンプを覚えてから届く遺声
    g.ledge(64, 66, 11);
    g.dig(91, 99, 9, 16);
  },
  exits: [{ side: 'left', to: 'mine2', at: { x: 187, row: 28 } }, { side: 'right', to: 'arena2', at: { x: 3, row: 16 } }],
  bells: [{ id: 'm3a', name: '古い鋳造所・入口', x: 6, row: 16 }, { id: 'm3b', name: '古い鋳造所・大炉の前', x: 94, row: 17 }],
  enemies: [
    { kind: 'bug', x: 14, row: 16 }, { kind: 'golem', x: 21, row: 16 }, { kind: 'skeleton', x: 15, row: 26 }, { kind: 'bug', x: 34, row: 26 },
    { kind: 'skeleton', x: 39, row: 26 }, { kind: 'skeleton', x: 50, row: 26 }, { kind: 'golem', x: 73, row: 26 },
    { kind: 'bat', x: 69, row: 18 }, { kind: 'bat', x: 82, row: 14 }, { kind: 'skeleton', x: 88, row: 17 },
  ],
  items: [{ id: 'own:steel', x: 10, row: 26 }, { id: 'voice:m3b', x: 70, row: 34 }, { id: 'voice:m3a', x: 65, row: 11 }, { id: 'xp:m3', x: 58, row: 34 }],
  gates: [{ id: 'gate:m3', x: 56, top: 22, bottom: 25 }],
  chimes: [{ x: 48, row: 20, gate: 'gate:m3' }],
  cracks: [{ id: 'crack:m3a', x0: 26, x1: 28, y0: 16, y1: 17 }, { id: 'crack:m3b', x0: 60, x1: 62, y0: 26, y1: 27 }],
  rocks: [{ x: 12, row: 8 }, { x: 32, row: 18 }, { x: 53, row: 18 }],
  notes: [{ x: 18, row: 26, label: '鋳造記録を読む', lines: story.NOTES.m3 }],
  triggers: [{ flag: 'hint:forge', from: 91, to: 97, lines: HINTS.forge, when: () => !has('boss2') }],
  decor: [
    { kind: 'lantern', x: 3, row: 16 }, { kind: 'beam', x: 17, row: 16 }, { kind: 'lantern', x: 29, row: 16 }, { kind: 'lantern', x: 12, row: 26 }, { kind: 'furnace', x: 36, row: 26 },
    { kind: 'lantern', x: 47, row: 26 }, { kind: 'lantern', x: 63, row: 26 }, { kind: 'crystal', x: 66, row: 34 }, { kind: 'lantern', x: 86, row: 17 }, { kind: 'lantern', x: 97, row: 17 },
  ],
};

const arena2: AreaDef = {
  ...none,
  id: 'arena2', name: '大炉の間', theme: () => 'forge', cols: 36, rows: 20,
  build(g) {
    g.fill(0, 35, 0, 19);
    g.dig(1, 34, 2, 15);
    g.dig(0, 0, 12, 15);
  },
  exits: [{ side: 'left', to: 'mine3', at: { x: 97, row: 17 } }],
  enemies: [{ kind: 'forge', x: 26, row: 16 }],
  decor: [{ kind: 'furnace', x: 9, row: 16 }, { kind: 'furnace', x: 27, row: 16 }, { kind: 'lantern', x: 4, row: 16 }, { kind: 'lantern', x: 18, row: 16 }, { kind: 'lantern', x: 32, row: 16 }],
  boss: { kind: 'forge', title: '炉の巨人バルガ', flag: 'boss2', intro: story.BOSS2_INTRO, end: story.BOSS2_END, wakeAt: 9, gold: 120 },
};

// --- 第3章 風哭きの断崖 ---

const cliff1: AreaDef = {
  ...none,
  doors: [{ x: 4, row: 24, to: 'city1', at: { x: 2, row: 19 }, label: '小舟で水底の旧都へ', when: () => has('ch3') }],
  id: 'cliff1', name: '風哭きの断崖', theme: () => 'cliff', cols: 142, rows: 34,
  build(g) {
    g.ground(0, 20, 24);
    g.ground(24, 39, 23);
    g.fill(27, 33, 11, 12);
    g.ground(56, 72, 20);
    g.ledge(64, 66, 14);
    g.ground(77, 92, 19);
    g.ledge(88, 91, 16);
    g.ground(93, 113, 14);
    g.ground(114, 141, 8);
    g.fill(132, 141, 7, 7);
  },
  exits: [{ side: 'left', to: 'village', at: { x: 76, row: 15 } }, { side: 'right', to: 'cliff2', at: { x: 2, row: 22 } }],
  bells: [{ id: 'c1a', name: '風哭きの断崖・登り口', x: 7, row: 24 }, { id: 'c1b', name: '風哭きの断崖・風の祠', x: 97, row: 14 }],
  enemies: [
    { kind: 'archer', x: 36, row: 23 }, { kind: 'harpy', x: 63, row: 15 }, { kind: 'skeleton', x: 69, row: 20 },
    { kind: 'sprite', x: 85, row: 18 }, { kind: 'archer', x: 90, row: 19 }, { kind: 'harpy', x: 103, row: 8 },
    { kind: 'harpy', x: 121, row: 3 }, { kind: 'archer', x: 128, row: 8 },
  ],
  items: [{ id: 'boots', x: 107, row: 14 }, { id: 'voice:c1a', x: 65, row: 14 }, { id: 'heart:c1', x: 30, row: 11 }],
  winds: [{ x0: 24, x1: 39, y0: 9, y1: 22, x: -115, gust: true }, { x0: 73, x1: 92, y0: 9, y1: 25, x: -105, gust: true }, { x0: 114, x1: 131, y0: 0, y1: 7, x: 95, gust: true }],
  crumbles: [{ x0: 42, x1: 43, row: 22 }, { x0: 47, x1: 48, row: 21 }, { x0: 52, x1: 53, row: 20 }],
  rings: [{ x: 37, row: 14 }],
  signs: [{ x: 18, row: 24, key: '突風に注意\n風がやむのを待て', touch: '突風に注意\n風がやむのを待て' }],
  notes: [{ x: 110, row: 14, label: '手記を読む', lines: story.NOTES.c1 }],
  triggers: [
    { flag: 'hint:archer', from: 24, to: 28, lines: HINTS.archer },
    { flag: 'hint:crumble', from: 38, to: 39, lines: HINTS.crumble },
    { flag: 'hint:sprite', from: 77, to: 80, lines: HINTS.sprite },
    { flag: 'hint:boots', from: 111, to: 113, lines: HINTS.boots, when: () => has('boots') },
  ],
  decor: [
    { kind: 'boat', x: 4, row: 24 }, { kind: 'flag', x: 22 - 3, row: 24 }, { kind: 'flag', x: 26, row: 23 }, { kind: 'house', x: 13, row: 24, tint: 0x5f8f88 }, { kind: 'flag', x: 58, row: 20, tint: 0x3fa09a },
    { kind: 'lamp', x: 80, row: 19 }, { kind: 'shrine', x: 107, row: 14 }, { kind: 'flag', x: 95, row: 14 }, { kind: 'flag', x: 117, row: 8, tint: 0x3fa09a }, { kind: 'lamp', x: 136, row: 7 },
  ],
};

const cliff2: AreaDef = {
  ...none,
  id: 'cliff2', name: '渡り鳥の尾根', theme: () => 'ridge', cols: 162, rows: 38,
  build(g) {
    g.ground(0, 16, 22);
    g.ground(23, 34, 22);
    g.ground(52, 64, 13);
    // 吹き上げる風で登る縦の裂け目
    g.ledge(56, 60, 5);
    g.ground(70, 85, 6);
    g.ground(93, 111, 18);
    g.ledge(98, 100, 12);
    // ひびの奥の祠と、輪で登る縦穴
    g.ground(112, 137, 8);
    g.dig(112, 131, 14, 17);
    g.dig(127, 131, 8, 13);
    g.fill(127, 131, 8, 8, EMPTY);
    g.ground(150, 161, 8);
  },
  exits: [{ side: 'left', to: 'cliff1', at: { x: 139, row: 7 } }, { side: 'right', to: 'cliff3', at: { x: 3, row: 58 } }],
  bells: [
    { id: 'c2a', name: '渡り鳥の尾根・入口', x: 6, row: 22 }, { id: 'c2b', name: '渡り鳥の尾根・見晴らし', x: 73, row: 6 },
    { id: 'c2c', name: '渡り鳥の尾根・端', x: 121, row: 8 },
  ],
  enemies: [
    { kind: 'archer', x: 31, row: 22 }, { kind: 'harpy', x: 44, row: 10 }, { kind: 'archer', x: 61, row: 13 }, { kind: 'sprite', x: 80, row: 5 },
    { kind: 'harpy', x: 84, row: 1 }, { kind: 'harpy', x: 97, row: 12 }, { kind: 'golem', x: 105, row: 18 }, { kind: 'archer', x: 108, row: 18 },
    { kind: 'harpy', x: 143, row: 7 }, { kind: 'sprite', x: 155, row: 7 },
  ],
  items: [{ id: 'chain', x: 121, row: 18 }, { id: 'voice:c2a', x: 99, row: 12 }, { id: 'own:gale', x: 58, row: 5 }, { id: 'gold:c2', x: 135, row: 8 }],
  winds: [{ x0: 65, x1: 69, y0: 3, y1: 37, y: -330 }, { x0: 86, x1: 92, y0: 0, y1: 20, x: 100, gust: true }],
  crumbles: [{ x0: 37, x1: 39, row: 19 }, { x0: 42, x1: 44, row: 16 }, { x0: 47, x1: 49, row: 14 }],
  rings: [{ x: 129, row: 11 }, { x: 141, row: 4 }, { x: 147, row: 3 }],
  cracks: [{ id: 'crack:c2', x0: 112, x1: 113, y0: 14, y1: 17 }],
  notes: [{ x: 77, row: 6, label: '手記を読む', lines: story.NOTES.c2 }],
  triggers: [
    { flag: 'hint:updraft', from: 60, to: 64, lines: HINTS.updraft },
    { flag: 'hint:crackwall', from: 107, to: 111, minRow: 17, lines: HINTS.crackwall, when: () => !has('crack:c2') },
    { flag: 'hint:ring', from: 124, to: 130, minRow: 17, lines: HINTS.ring, when: () => has('chain') },
  ],
  decor: [
    { kind: 'flag', x: 13, row: 22, tint: 0x3fa09a }, { kind: 'flag', x: 25, row: 22 }, { kind: 'flag', x: 54, row: 13 }, { kind: 'lamp', x: 71, row: 6 }, { kind: 'fence', x: 83, row: 6 },
    { kind: 'flag', x: 95, row: 18, tint: 0x3fa09a }, { kind: 'crystal', x: 116, row: 18 }, { kind: 'shrine', x: 121, row: 18 }, { kind: 'lantern', x: 125, row: 18 },
    { kind: 'flag', x: 115, row: 8 }, { kind: 'flag', x: 152, row: 8, tint: 0x3fa09a }, { kind: 'lamp', x: 159, row: 8 },
  ],
};

const cliff3: AreaDef = {
  ...none,
  id: 'cliff3', name: '嵐の峰', theme: () => 'storm', cols: 56, rows: 62,
  build(g) {
    g.ground(0, 55, 58);
    g.fill(0, 0, 0, 53);
    g.fill(55, 55, 0, 57);
    g.fill(55, 55, 8, 11, EMPTY);
    // 右下の小部屋
    g.fill(43, 55, 50, 57);
    g.dig(43, 54, 54, 57);
    g.ledge(8, 12, 55);
    g.fill(15, 26, 52, 53);
    g.fill(36, 42, 46, 47);
    g.fill(28, 42, 33, 34);
    g.fill(5, 18, 22, 23);
    g.ledge(2, 4, 16);
    g.fill(39, 55, 12, 13);
    g.fill(28, 33, 5, 6);
  },
  exits: [{ side: 'left', to: 'cliff2', at: { x: 159, row: 8 } }, { side: 'right', to: 'arena3', at: { x: 3, row: 16 } }],
  bells: [
    { id: 'c3a', name: '嵐の峰・ふもと', x: 5, row: 58 }, { id: 'c3b', name: '嵐の峰・中ほど', x: 33, row: 33 }, { id: 'c3c', name: '嵐の峰・巣の前', x: 43, row: 12 },
  ],
  enemies: [
    { kind: 'boar', x: 28, row: 58 }, { kind: 'archer', x: 23, row: 52 }, { kind: 'harpy', x: 32, row: 41 }, { kind: 'archer', x: 41, row: 46 },
    { kind: 'sprite', x: 39, row: 32 }, { kind: 'golem', x: 12, row: 22 }, { kind: 'harpy', x: 14, row: 15 }, { kind: 'harpy', x: 33, row: 12 }, { kind: 'archer', x: 47, row: 12 },
  ],
  items: [{ id: 'voice:c3a', x: 51, row: 58 }, { id: 'voice:c3b', x: 3, row: 16 }, { id: 'heart:c3', x: 30, row: 5 }],
  winds: [{ x0: 20, x1: 25, y0: 17, y1: 40, y: -330 }, { x0: 44, x1: 54, y0: 34, y1: 47, x: -95, gust: true }],
  crumbles: [{ x0: 49, x1: 51, row: 43 }, { x0: 45, x1: 47, row: 40 }, { x0: 49, x1: 51, row: 37 }, { x0: 45, x1: 46, row: 34 }],
  rings: [{ x: 31, row: 47 }, { x: 25, row: 15 }, { x: 33, row: 12 }, { x: 37, row: 7 }],
  cracks: [{ id: 'crack:c3', x0: 43, x1: 44, y0: 54, y1: 57 }],
  notes: [{ x: 50, row: 12, label: '最後の手記を読む', lines: story.NOTES.c3 }],
  triggers: [{ flag: 'hint:nest', from: 51, to: 54, lines: HINTS.nest, when: () => !has('boss3') }],
  decor: [
    { kind: 'flag', x: 9, row: 58 }, { kind: 'flag', x: 18, row: 52, tint: 0x3fa09a }, { kind: 'lamp', x: 30, row: 33 }, { kind: 'flag', x: 8, row: 22 },
    { kind: 'crystal', x: 47, row: 58 }, { kind: 'lamp', x: 46, row: 12 }, { kind: 'flag', x: 53, row: 12 },
  ],
};

const arena3: AreaDef = {
  ...none,
  id: 'arena3', name: '嵐鳥の巣', theme: () => 'storm', cols: 36, rows: 20,
  build(g) {
    g.ground(0, 35, 16);
    g.fill(0, 0, 0, 11);
    g.fill(35, 35, 0, 15);
  },
  exits: [{ side: 'left', to: 'cliff3', at: { x: 52, row: 12 } }],
  enemies: [{ kind: 'sylphe', x: 25, row: 16 }],
  decor: [{ kind: 'nest', x: 25, row: 16 }, { kind: 'flag', x: 5, row: 16, tint: 0x3fa09a }],
  boss: { kind: 'sylphe', title: '嵐鳥シルフェ', flag: 'boss3', intro: story.BOSS3_INTRO, end: story.BOSS3_END, wakeAt: 9, gold: 200 },
};

// --- 第4章 水底の旧都 ---

const city1: AreaDef = {
  ...none,
  id: 'city1', name: '旧都の水門', theme: () => 'sunken', cols: 150, rows: 36,
  build(g) {
    g.ground(0, 21, 19);
    g.ground(22, 24, 15);
    g.ground(25, 60, 32);
    g.fill(33, 35, 28, 31);
    g.ledge(40, 43, 11);
    g.ground(61, 84, 14);
    g.ground(85, 118, 32);
    g.ledge(90, 92, 11);
    g.ledge(88, 90, 18);
    g.ledge(94, 96, 22);
    g.ledge(88, 90, 26);
    g.ground(119, 149, 10);
    g.fill(147, 149, 0, 9);
    g.dig(119, 149, 26, 28);
  },
  exits: [{ side: 'left', to: 'cliff1', at: { x: 6, row: 24 } }, { side: 'right', to: 'city2', at: { x: 2, row: 22 } }],
  bells: [{ id: 's1a', name: '旧都の水門・船着き場', x: 6, row: 19 }, { id: 's1b', name: '旧都の水門・水路の上', x: 65, row: 14 }],
  enemies: [
    { kind: 'soldier', x: 17, row: 19 }, { kind: 'serpent', x: 42, row: 30 }, { kind: 'soldier', x: 73, row: 14 }, { kind: 'soldier', x: 81, row: 14 },
    { kind: 'serpent', x: 99, row: 20 }, { kind: 'serpent', x: 111, row: 25 }, { kind: 'soldier', x: 128, row: 29 }, { kind: 'soldier', x: 140, row: 29 },
  ],
  items: [{ id: 'heart:s1', x: 42, row: 11 }, { id: 'voice:s1a', x: 131, row: 10 }, { id: 'gold:s1', x: 142, row: 10 }],
  pools: [
    { id: 's1', x0: 25, x1: 60, bottom: 32, high: 16, low: 27, full: false },
    { id: 's2', x0: 85, x1: 118, bottom: 32, high: 15, low: 29, full: true },
    { id: 's2', x0: 119, x1: 149, bottom: 29, high: 26, low: 29, full: true },
  ],
  gates: [{ id: 'gate:s1', x: 119, top: 26, bottom: 28 }],
  chimes: [{ x: 53, row: 29, gate: 'tide:s1' }, { x: 91, row: 9, gate: 'tide:s2' }, { x: 104, row: 25, gate: 'gate:s1' }],
  triggers: [
    { flag: 'hint:soldier', from: 9, to: 14, lines: HINTS.soldier },
    { flag: 'hint:water', from: 22, to: 25, lines: HINTS.water },
    { flag: 'hint:tide', from: 61, to: 64, lines: HINTS.tide },
    { flag: 'hint:drain', from: 82, to: 84, lines: HINTS.drain, when: () => !has('gate:s1') },
  ],
  decor: [
    { kind: 'boat', x: 2, row: 19 }, { kind: 'arch', x: 12, row: 19 }, { kind: 'pillar', x: 20, row: 19 }, { kind: 'pillar', x: 30, row: 32 }, { kind: 'pillar', x: 46, row: 32 }, { kind: 'pillar', x: 58, row: 32 },
    { kind: 'lamp', x: 62, row: 14 }, { kind: 'arch', x: 70, row: 14 }, { kind: 'pillar', x: 77, row: 14 }, { kind: 'lamp', x: 83, row: 14 },
    { kind: 'pillar', x: 98, row: 32 }, { kind: 'pillar', x: 112, row: 32 }, { kind: 'pillar', x: 124, row: 10 }, { kind: 'arch', x: 136, row: 10 },
    { kind: 'lantern', x: 122, row: 29 }, { kind: 'lantern', x: 134, row: 29 }, { kind: 'lantern', x: 146, row: 29 },
  ],
};

const city2: AreaDef = {
  ...none,
  id: 'city2', name: '沈んだ大通り', theme: () => 'avenue', cols: 160, rows: 34,
  build(g) {
    g.ground(0, 20, 22);
    g.ground(46, 70, 20);
    // 噴霧の回廊。屋根の先は壁でふさがっている
    g.ground(71, 100, 20);
    g.fill(71, 100, 8, 15);
    g.fill(99, 100, 0, 15);
    g.ground(119, 159, 18);
    g.ledge(146, 149, 9);
  },
  exits: [{ side: 'left', to: 'city1', at: { x: 147, row: 29 } }, { side: 'right', to: 'city3', at: { x: 2, row: 24 } }],
  bells: [{ id: 's2a', name: '沈んだ大通り・西門', x: 6, row: 22 }, { id: 's2b', name: '沈んだ大通り・祠の前', x: 50, row: 20 }, { id: 's2c', name: '沈んだ大通り・東門', x: 123, row: 18 }],
  enemies: [
    { kind: 'soldier', x: 15, row: 22 }, { kind: 'mirror', x: 59, row: 20 }, { kind: 'soldier', x: 83, row: 20 }, { kind: 'soldier', x: 96, row: 20 },
    { kind: 'mirror', x: 133, row: 18 }, { kind: 'archer', x: 141, row: 18 }, { kind: 'soldier', x: 153, row: 18 },
  ],
  items: [{ id: 'silence', x: 66, row: 20 }, { id: 'gold:s2', x: 95, row: 8 }, { id: 'voice:s2a', x: 148, row: 9 }],
  // 手前の橋は、消える順に追いかけて渡れる。奥の橋は一斉に消えるので、静寂で止める
  phantoms: [
    { x0: 23, x1: 26, row: 21, on: 2300, off: 1300 }, { x0: 30, x1: 32, row: 20, on: 2300, off: 1300, phase: 2900 },
    { x0: 36, x1: 38, row: 19, on: 2300, off: 1300, phase: 2200 }, { x0: 42, x1: 43, row: 19, on: 2300, off: 1300, phase: 1500 },
    { x0: 103, x1: 105, row: 19, on: 1050, off: 1350 }, { x0: 109, x1: 111, row: 18, on: 1050, off: 1350 }, { x0: 115, x1: 116, row: 17, on: 1050, off: 1350 },
  ],
  vents: [{ x0: 74, x1: 79, y0: 16, y1: 19 }, { x0: 87, x1: 93, y0: 16, y1: 19 }],
  rings: [{ x: 66, row: 10 }, { x: 143, row: 11 }],
  notes: [{ x: 127, row: 18, label: '石碑を読む', lines: story.NOTES.s2 }],
  triggers: [
    { flag: 'hint:phantom', from: 17, to: 20, lines: HINTS.phantom },
    { flag: 'hint:mirror', from: 52, to: 55, lines: HINTS.mirror },
    { flag: 'hint:vent', from: 70, to: 72, lines: HINTS.vent, when: () => has('silence') },
    { flag: 'hint:still', from: 98, to: 100, lines: HINTS.still },
  ],
  decor: [
    { kind: 'arch', x: 11, row: 22 }, { kind: 'pillar', x: 19, row: 22 }, { kind: 'lamp', x: 47, row: 20 }, { kind: 'pillar', x: 54, row: 20 }, { kind: 'shrine', x: 66, row: 20 },
    { kind: 'lantern', x: 82, row: 20 }, { kind: 'lantern', x: 98, row: 20 }, { kind: 'pillar', x: 120, row: 18 }, { kind: 'arch', x: 130, row: 18 },
    { kind: 'pillar', x: 138, row: 18 }, { kind: 'lamp', x: 151, row: 18 }, { kind: 'arch', x: 156, row: 18 },
  ],
};

const city3: AreaDef = {
  ...none,
  id: 'city3', name: '鋳鐘の聖堂', theme: () => 'sanctum', cols: 100, rows: 46,
  build(g) {
    g.ground(0, 30, 24);
    g.ledge(8, 11, 14);
    g.ground(31, 60, 42);
    g.ground(61, 99, 16);
    g.dig(61, 71, 38, 41);
    g.dig(69, 71, 34, 37);
    g.dig(19, 30, 38, 41);
    g.ledge(89, 92, 5);
  },
  exits: [{ side: 'left', to: 'city2', at: { x: 157, row: 18 } }, { side: 'right', to: 'arena4', at: { x: 3, row: 16 } }],
  bells: [{ id: 's3a', name: '鋳鐘の聖堂・入口', x: 5, row: 24 }, { id: 's3b', name: '鋳鐘の聖堂・始まりの炉', x: 65, row: 16 }, { id: 's3c', name: '鋳鐘の聖堂・合唱の間の前', x: 95, row: 16 }],
  enemies: [
    { kind: 'soldier', x: 15, row: 24 }, { kind: 'mirror', x: 25, row: 24 }, { kind: 'serpent', x: 40, row: 40 }, { kind: 'serpent', x: 52, row: 40 }, { kind: 'mirror', x: 86, row: 16 },
  ],
  items: [{ id: 'heart:s3', x: 21, row: 42 }, { id: 'voice:s3b', x: 9, row: 14 }, { id: 'voice:s3a', x: 90, row: 5 }],
  cracks: [{ id: 'crack:s3', x0: 29, x1: 30, y0: 38, y1: 41 }],
  pools: [
    { id: 's3', x0: 31, x1: 60, bottom: 42, high: 24, low: 37, full: false },
    { id: 's3x', x0: 61, x1: 68, bottom: 42, high: 38, low: 38, full: true }, { id: 's3x', x0: 69, x1: 71, bottom: 42, high: 34, low: 34, full: true }, { id: 's3x', x0: 19, x1: 30, bottom: 42, high: 38, low: 38, full: true },
  ],
  chimes: [{ x: 70, row: 35, gate: 'tide:s3' }],
  phantoms: [{ x0: 54, x1: 57, row: 20, on: 1900, off: 1300 }],
  vents: [{ x0: 63, x1: 67, y0: 38, y1: 41 }],
  rings: [{ x: 15, row: 17 }, { x: 85, row: 9 }],
  triggers: [
    { flag: 'hint:deep', from: 27, to: 30, lines: HINTS.deep, when: () => !has('tide:s3') },
    { flag: 'truth', from: 69, to: 82, maxRow: 16, lines: story.TRUTH },
    { flag: 'hint:choir', from: 92, to: 98, lines: HINTS.choir, when: () => !has('boss4') },
  ],
  decor: [
    { kind: 'arch', x: 11, row: 24 }, { kind: 'pillar', x: 21, row: 24 }, { kind: 'pillar', x: 34, row: 42 }, { kind: 'pillar', x: 46, row: 42 }, { kind: 'pillar', x: 58, row: 42 },
    { kind: 'lamp', x: 62, row: 16 }, { kind: 'furnace', x: 72, row: 16 }, { kind: 'pillar', x: 80, row: 16 }, { kind: 'lamp', x: 88, row: 16 }, { kind: 'arch', x: 97, row: 16 },
  ],
};

const arena4: AreaDef = {
  ...none,
  id: 'arena4', name: '合唱の間', theme: () => 'sanctum', cols: 36, rows: 20,
  build(g) {
    g.ground(0, 35, 16);
    g.fill(0, 0, 0, 11);
    g.fill(35, 35, 0, 15);
  },
  exits: [{ side: 'left', to: 'city3', at: { x: 97, row: 16 } }],
  enemies: [{ kind: 'choir', x: 18, row: 16 }],
  decor: [{ kind: 'pillar', x: 5, row: 16 }, { kind: 'pillar', x: 12, row: 16 }, { kind: 'pillar', x: 23, row: 16 }, { kind: 'pillar', x: 31, row: 16 }],
  boss: { kind: 'choir', title: '声なき聖歌隊', flag: 'boss4', intro: story.BOSS4_INTRO, end: story.BOSS4_END, wakeAt: 9, gold: 300 },
};

// --- 終章 大鐘楼 ---

const tower1: AreaDef = {
  ...none,
  id: 'tower1', name: '王都カンパナ', theme: () => 'capital', cols: 130, rows: 30,
  build(g) {
    g.ground(0, 30, 22);
    g.ground(54, 99, 18);
    g.ledge(63, 66, 9);
    // 城門。上の鐘を鳴らすと開く
    g.fill(83, 87, 0, 13);
    g.ground(107, 129, 18);
  },
  exits: [{ side: 'right', to: 'tower2', at: { x: 3, row: 58 } }],
  doors: [{ x: 2, row: 22, to: 'village', at: { x: 62, row: 15 }, label: '馬車で村へ戻る', when: () => true }],
  bells: [{ id: 't1a', name: '王都・馬車道', x: 7, row: 22 }, { id: 't1b', name: '王都・城門の前', x: 58, row: 18 }, { id: 't1c', name: '王都・大鐘楼のふもと', x: 122, row: 18 }],
  enemies: [
    { kind: 'knight', x: 23, row: 22 }, { kind: 'archer', x: 70, row: 18, elite: true }, { kind: 'knight', x: 76, row: 18 },
    { kind: 'sprite', x: 95, row: 16, elite: true }, { kind: 'knight', x: 113, row: 18 },
  ],
  items: [{ id: 'gold:t1', x: 65, row: 9 }],
  gates: [{ id: 'gate:t1', x: 85, top: 14, bottom: 17 }],
  chimes: [{ x: 78, row: 10, gate: 'gate:t1' }],
  crumbles: [{ x0: 34, x1: 36, row: 21 }, { x0: 40, x1: 42, row: 20 }],
  rings: [{ x: 48, row: 14 }, { x: 60, row: 13 }],
  winds: [{ x0: 92, x1: 112, y0: 6, y1: 17, x: -105, gust: true }],
  triggers: [
    { flag: 'hint:capital', from: 9, to: 13, lines: HINTS.capital },
    { flag: 'hint:knight', from: 14, to: 18, lines: HINTS.knight },
    { flag: 'hint:elite', from: 60, to: 64, minRow: 18, lines: HINTS.elite },
    { flag: 'hint:tower', from: 118, to: 128, lines: HINTS.tower },
  ],
  decor: [
    { kind: 'wagon', x: 2, row: 22 }, { kind: 'lamp', x: 11, row: 22 }, { kind: 'arch', x: 18, row: 22 }, { kind: 'pillar', x: 28, row: 22 }, { kind: 'lamp', x: 56, row: 18 }, { kind: 'pillar', x: 68, row: 18 },
    { kind: 'lamp', x: 81, row: 18 }, { kind: 'pillar', x: 90, row: 18 }, { kind: 'pillar', x: 109, row: 18 }, { kind: 'arch', x: 125, row: 18 },
  ],
};

/** 塔の外壁。左下から入り、右上へ抜ける */
const towerShell = (g: Grid) => {
  g.ground(0, 43, 58);
  g.fill(0, 2, 0, 53);
  g.fill(41, 43, 0, 5);
  g.fill(41, 43, 10, 57);
  g.fill(13, 43, 10, 11);
};

const tower2: AreaDef = {
  ...none,
  id: 'tower2', name: '大鐘楼・下層', theme: () => 'belfry', cols: 44, rows: 62,
  build(g) {
    towerShell(g);
    g.fill(3, 30, 46, 47);
    g.ledge(4, 7, 42);
    g.ledge(8, 11, 38);
    g.fill(13, 40, 34, 35);
    g.fill(27, 28, 24, 30);
    g.fill(3, 30, 22, 23);
  },
  exits: [{ side: 'left', to: 'tower1', at: { x: 127, row: 18 } }, { side: 'right', to: 'tower3', at: { x: 3, row: 58 } }],
  bells: [{ id: 't2a', name: '大鐘楼・水車の間', x: 27, row: 46 }, { id: 't2b', name: '大鐘楼・中ほど', x: 23, row: 10 }],
  enemies: [
    { kind: 'knight', x: 22, row: 58 }, { kind: 'soldier', x: 9, row: 46, elite: true }, { kind: 'golem', x: 34, row: 34, elite: true }, { kind: 'harpy', x: 20, row: 29, elite: true },
    { kind: 'knight', x: 22, row: 22 }, { kind: 'skeleton', x: 13, row: 22, elite: true }, { kind: 'mirror', x: 33, row: 10, elite: true },
  ],
  items: [{ id: 'gold:t2', x: 15, row: 34 }],
  pools: [{ id: 't2', x0: 3, x1: 40, bottom: 58, high: 47, low: 57, full: false }, { id: 't2', x0: 0, x1: 2, bottom: 58, high: 54, low: 57, full: false }],
  chimes: [{ x: 36, row: 54, gate: 'tide:t2' }],
  vents: [{ x0: 14, x1: 19, y0: 36, y1: 45 }],
  cracks: [{ id: 'crack:t2', x0: 27, x1: 28, y0: 31, y1: 33 }],
  winds: [{ x0: 32, x1: 39, y0: 18, y1: 33, y: -330 }],
  rings: [{ x: 8, row: 17 }, { x: 6, row: 12 }],
  notes: [{ x: 38, row: 10, label: '鐘守の記録を読む', lines: story.NOTES.t2 }],
  triggers: [{ flag: 'hint:climb', from: 4, to: 9, minRow: 58, lines: HINTS.climb }],
  decor: [
    { kind: 'lamp', x: 12, row: 58 }, { kind: 'pillar', x: 30, row: 58 }, { kind: 'lamp', x: 23, row: 46 }, { kind: 'pillar', x: 5, row: 46 }, { kind: 'lamp', x: 22, row: 34 }, { kind: 'pillar', x: 31, row: 34 },
    { kind: 'lamp', x: 18, row: 22 }, { kind: 'pillar', x: 27, row: 22 }, { kind: 'lamp', x: 19, row: 10 }, { kind: 'arch', x: 29, row: 10 },
  ],
};

const tower3: AreaDef = {
  ...none,
  id: 'tower3', name: '大鐘楼・上層', theme: () => 'belfry', cols: 44, rows: 62,
  build(g) {
    towerShell(g);
    g.fill(14, 32, 58, 58, THORN);
    g.fill(3, 30, 46, 47);
    g.ledge(4, 7, 42);
    g.ledge(9, 11, 38);
    g.fill(14, 18, 34, 35);
    g.fill(36, 40, 34, 35);
    g.ledge(37, 40, 30);
    g.ledge(32, 35, 26);
    g.fill(3, 30, 22, 23);
    g.ledge(3, 6, 18);
    g.ledge(9, 11, 14);
  },
  exits: [{ side: 'left', to: 'tower2', at: { x: 40, row: 10 } }, { side: 'right', to: 'arena5', at: { x: 3, row: 16 } }],
  bells: [{ id: 't3a', name: '大鐘楼・歯車の間', x: 26, row: 46 }, { id: 't3b', name: '大鐘楼・鐘の間の前', x: 24, row: 10 }],
  enemies: [
    { kind: 'knight', x: 38, row: 58 }, { kind: 'mirror', x: 20, row: 46, elite: true }, { kind: 'soldier', x: 8, row: 46, elite: true }, { kind: 'harpy', x: 27, row: 27, elite: true },
    { kind: 'knight', x: 23, row: 22 }, { kind: 'archer', x: 10, row: 22, elite: true }, { kind: 'knight', x: 33, row: 10 },
  ],
  items: [{ id: 'gold:t3', x: 39, row: 30 }],
  phantoms: [{ x0: 17, x1: 19, row: 56, on: 1050, off: 1350 }, { x0: 23, x1: 25, row: 55, on: 1050, off: 1350 }, { x0: 29, x1: 31, row: 55, on: 1050, off: 1350 }],
  crumbles: [{ x0: 37, x1: 40, row: 54 }, { x0: 33, x1: 35, row: 50 }],
  gates: [{ id: 'gate:t3', x: 13, top: 36, bottom: 45 }],
  chimes: [{ x: 38, row: 41, gate: 'gate:t3' }],
  rings: [{ x: 23, row: 26 }, { x: 31, row: 26 }],
  winds: [{ x0: 19, x1: 35, y0: 24, y1: 33, x: -85, gust: true }],
  triggers: [
    { flag: 'hint:summit', from: 26, to: 40, maxRow: 10, lines: HINTS.crown, when: () => !has('boss5') },
  ],
  decor: [
    { kind: 'lamp', x: 9, row: 58 }, { kind: 'pillar', x: 5, row: 58 }, { kind: 'lamp', x: 23, row: 46 }, { kind: 'pillar', x: 17, row: 46 }, { kind: 'lamp', x: 16, row: 34 },
    { kind: 'lamp', x: 20, row: 22 }, { kind: 'pillar', x: 14, row: 22 }, { kind: 'lamp', x: 21, row: 10 }, { kind: 'arch', x: 37, row: 10 },
  ],
};

const arena5: AreaDef = {
  ...none,
  id: 'arena5', name: '大鐘の間', theme: () => 'belfry', cols: 36, rows: 20,
  build(g) {
    g.ground(0, 35, 16);
    g.fill(0, 0, 0, 11);
    g.fill(35, 35, 0, has('boss5') ? 11 : 15);
  },
  exits: [{ side: 'left', to: 'tower3', at: { x: 40, row: 10 } }, { side: 'right', to: 'arena6', at: { x: 3, row: 16 } }],
  enemies: [{ kind: 'olga', x: 24, row: 16 }],
  decor: [{ kind: 'pillar', x: 4, row: 16 }, { kind: 'lamp', x: 8, row: 16 }, { kind: 'furnace', x: 30, row: 16 }, { kind: 'pillar', x: 33, row: 16 }],
  boss: { kind: 'olga', title: '鐘守の長 オルガ', flag: 'boss5', intro: story.BOSS5_INTRO, end: story.BOSS5_END, wakeAt: 11, gold: 300, next: { area: 'arena6', at: { x: 3, row: 16 } } },
};

const arena6: AreaDef = {
  ...none,
  id: 'arena6', name: '鐘楼の頂', theme: () => 'crown', cols: 36, rows: 20,
  build(g) {
    g.ground(0, 35, 16);
    g.fill(0, 0, 0, 11);
    g.fill(35, 35, 0, 15);
    g.ledge(4, 7, 12);
    g.ledge(28, 31, 12);
  },
  exits: [{ side: 'left', to: 'arena5', at: { x: 32, row: 16 } }],
  enemies: [{ kind: 'greatbell', x: 18, row: 16 }],
  rings: [{ x: 13, row: 10 }, { x: 22, row: 10 }],
  decor: [{ kind: 'pillar', x: 2, row: 16 }, { kind: 'pillar', x: 33, row: 16 }],
  boss: { kind: 'greatbell', title: '砕けた大鐘', flag: 'boss6', intro: story.BOSS6_INTRO, end: story.BOSS6_END, wakeAt: 8, gold: 300 },
};

/** 結末の朝。操作はできず、会話だけが進む */
const epilogue: AreaDef = { ...village, id: 'epilogue', name: '', theme: () => 'dawn', exits: [], doors: [], gates: [], enemies: [], signs: [] };

export const AREAS: Record<string, AreaDef> = { village, forest1, forest2, forest3, arena, mine1, mine2, mine3, arena2, cliff1, cliff2, cliff3, arena3, city1, city2, city3, arena4, tower1, tower2, tower3, arena5, arena6, epilogue };
/** ボスの霧を払う、広場に吊られた鐘 */
export const ARENA_BELLS: Spot[] = [{ x: 9, row: 7 }, { x: 26, row: 7 }];

export const toPx = (s: Spot) => ({ x: (s.x + 0.5) * TILE, y: s.row * TILE });

export const bellPlace = (id: string) => {
  for (const area of Object.values(AREAS)) {
    const b = area.bells.find((k) => k.id === id);
    if (b) return { area: area.id, name: b.name, ...toPx(b) };
  }
  return undefined;
};
