import { TILE } from './config';
import { HINTS, type Lines } from './story';
import { has } from './state';

export const EMPTY = 0;
export const SOLID = 1;
/** 下から通り抜けられる足場 */
export const LEDGE = 2;
/** 第2章の「震波」で壊せるようになる床 */
export const CRACKED = 3;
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

export type EnemyKind = 'slime' | 'bat' | 'boar' | 'stag';
export interface Spot { x: number; row: number }
export interface Exit { side: 'left' | 'right'; to: string; at: Spot }
export interface Trigger { flag: string; from: number; to: number; minRow?: number; lines: Lines; when?: () => boolean }
export type DecorKind = 'house' | 'workshop' | 'lamp' | 'trunk' | 'shrine' | 'fence';

export interface AreaDef {
  id: string;
  name: string;
  theme: () => ThemeName;
  cols: number;
  rows: number;
  build: (g: Grid) => void;
  exits: Exit[];
  bells: (Spot & { id: string; name: string })[];
  enemies: (Spot & { kind: EnemyKind })[];
  /** voice: で始まるものは遺声、heart: は体力の器、xp: は経験値 */
  items: (Spot & { id: string })[];
  gates: { id: string; x: number; top: number; bottom: number; fog?: boolean }[];
  chimes: (Spot & { gate: string })[];
  mushrooms: Spot[];
  signs: (Spot & { key: string; touch: string })[];
  triggers: Trigger[];
  decor: (Spot & { kind: DecorKind; tint?: number })[];
}

export type ThemeName = 'night' | 'dawn' | 'forest' | 'deep' | 'canopy' | 'dusk';
export interface Theme {
  sky: [number, number]; sun: number; far: number; mid: number; near: number; fog: number;
  soil: number; deep: number; stone: number; grass: number; tip: number;
}
export const THEMES: Record<ThemeName, Theme> = {
  night: { sky: [0x1c2f4a, 0x5d7f8f], sun: 0xe8eef0, far: 0x3f5c70, mid: 0x33505f, near: 0x263f4d, fog: 0.22, soil: 0x3b4650, deep: 0x2b353f, stone: 0x4c5963, grass: 0x4a7a6b, tip: 0x6b9c82 },
  dawn: { sky: [0x6fa3b8, 0xf6d3a0], sun: 0xfff2cc, far: 0x93a9a6, mid: 0x7c9c8a, near: 0x5c8370, fog: 0.05, soil: 0x6b5a48, deep: 0x4f4338, stone: 0x857258, grass: 0x74a852, tip: 0xa6d06a },
  forest: { sky: [0x365a70, 0xe0bd8c], sun: 0xffecc0, far: 0x6f8b93, mid: 0x4d707a, near: 0x33535d, fog: 0.13, soil: 0x3a4a45, deep: 0x2c3b3a, stone: 0x4b5d55, grass: 0x5f9a5c, tip: 0x8cc56d },
  deep: { sky: [0x1f4346, 0x7fa58a], sun: 0xe9f5cf, far: 0x4c7470, mid: 0x355c58, near: 0x234542, fog: 0.17, soil: 0x3b4238, deep: 0x2a302b, stone: 0x525a48, grass: 0x4f8a4e, tip: 0x86bb58 },
  canopy: { sky: [0x4a86a0, 0xf4cf86], sun: 0xfff0c0, far: 0x8aa9a4, mid: 0x6d9a84, near: 0x4d7d68, fog: 0.1, soil: 0x6d4f38, deep: 0x553c2c, stone: 0x86654a, grass: 0x6ea84f, tip: 0xa5d164 },
  dusk: { sky: [0x3a2f55, 0xd9826b], sun: 0xffd9a8, far: 0x6d5570, mid: 0x553f5c, near: 0x3a2d48, fog: 0.16, soil: 0x45394a, deep: 0x322a38, stone: 0x5a4b5e, grass: 0x6d8a52, tip: 0xa0b463 },
};

const none = { bells: [], enemies: [], items: [], gates: [], chimes: [], mushrooms: [], signs: [], triggers: [], decor: [] };

const village: AreaDef = {
  ...none,
  id: 'village', name: 'カンパネ村', cols: 92, rows: 20,
  theme: () => (has('boss') ? 'dawn' : 'night'),
  build(g) {
    g.ground(0, 91, 15);
    g.fill(0, 2, 0, 14);
  },
  exits: [{ side: 'right', to: 'forest1', at: { x: 2, row: 17 } }],
  bells: [{ id: 'village', name: 'カンパネ村', x: 44, row: 15 }],
  enemies: [{ kind: 'slime', x: 54, row: 15 }, { kind: 'slime', x: 63, row: 15 }, { kind: 'slime', x: 69, row: 15 }],
  gates: [{ id: 'fog:sword', x: 40, top: 0, bottom: 14, fog: true }, { id: 'fog:olga', x: 86, top: 0, bottom: 14, fog: true }],
  signs: [
    { x: 22, row: 15, key: '← → で移動\nE で調べる・話す', touch: '◀ ▶ で移動\n「調」で調べる・話す' },
    { x: 48, row: 15, key: 'J で剣を振る\n続けて押すと3連撃', touch: '「剣」で攻撃\n続けて押すと3連撃' },
    { x: 84, row: 15, key: '東:ざわめきの森', touch: '東:ざわめきの森' },
  ],
  decor: [
    { kind: 'workshop', x: 10, row: 15 }, { kind: 'lamp', x: 18, row: 15 }, { kind: 'house', x: 30, row: 15, tint: 0xb5614c },
    { kind: 'fence', x: 37, row: 15 }, { kind: 'house', x: 58, row: 15, tint: 0x5c8fb0 }, { kind: 'lamp', x: 51, row: 15 },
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
    { x: 15, row: 17, key: 'Space でジャンプ\n長く押すと高く跳ぶ', touch: '「跳」でジャンプ\n長く押すと高く跳ぶ' },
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
    g.fill(121, 122, 18, 20, CRACKED);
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
  chimes: [{ x: 41, row: 10, gate: 'gate:a' }, { x: 34, row: 22, gate: 'gate:c' }, { x: 89, row: 9, gate: 'gate:d' }],
  mushrooms: [{ x: 22, row: 18 }],
  signs: [{ x: 41, row: 18, key: 'K で響弾を放つ\n近くの的をねらう', touch: '「響」で響弾を放つ\n近くの的をねらう' }],
  triggers: [
    { flag: 'hint:gate', from: 35, to: 43, lines: HINTS.gate, when: () => !has('resonance') },
    { flag: 'hint:crack', from: 119, to: 124, lines: HINTS.crack },
  ],
  decor: [{ kind: 'shrine', x: 7, row: 30 }],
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
};

export const AREAS: Record<string, AreaDef> = { village, forest1, forest2, forest3, arena };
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
