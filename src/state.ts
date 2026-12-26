import { armorOf, weaponOf } from './gear';

/** 進行状況。変わるたびに保存するので、いつ閉じても続きから遊べる */

export type Stat = 'life' | 'sword' | 'magic';

export type Spell = 'echo' | 'quake' | 'silence';
export const SPELL_NAMES: Record<Spell, [string, string]> = { echo: ['響弾', '響'], quake: ['震波', '震'], silence: ['静寂', '静'] };

export interface Place { area: string; x: number; y: number }

export interface GameState {
  version: 1;
  hp: number;
  mp: number;
  level: number;
  xp: number;
  stats: Record<Stat, number>;
  /** 開けた宝箱、起きた出来事、鳴らした鐘など */
  flags: string[];
  respawn: Place;
  time: number;
  defeated: number;
  gold: number;
  /** 鈴のお守りの数 */
  charms: number;
  /** ボスごとの、続けて負けた回数 */
  losses: Record<string, number>;
  spell: Spell;
  weapon: string;
  armor: string;
  /** 場所ごとの、見たことのある区画の番号 */
  map: Record<string, number[]>;
}

const KEY = 'zankyo-save';
export const MAX_LEVEL = 20;
export const VOICE_TOTAL = 16;

const fresh = (): GameState => ({
  version: 1,
  hp: 5,
  mp: 60,
  level: 1,
  xp: 0,
  stats: { life: 0, sword: 0, magic: 0 },
  flags: [],
  respawn: { area: 'village', x: 26.5 * 32, y: 15 * 32 },
  time: 0,
  defeated: 0,
  gold: 0,
  charms: 0,
  losses: {},
  spell: 'echo',
  weapon: 'tongue',
  armor: 'cloth',
  map: {},
});

export let state = fresh();

function read(): GameState | undefined {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (s?.version === 1 && Array.isArray(s.flags) && s.respawn?.area) {
      const base = fresh();
      // 第1章だけを終えた古いデータには、お金の代わりを渡す
      if (s.gold === undefined && s.flags.includes('ch1')) base.gold = 100;
      return { ...base, ...s, stats: { ...base.stats, ...s.stats }, losses: { ...s.losses }, map: { ...s.map } };
    }
  } catch { /* 壊れた保存データや、保存できない環境では新しく始める */ }
  return undefined;
}

export const hasSave = () => !!read();
/** 読みこむ前に、保存データの旗を確かめる */
export const savedFlag = (flag: string) => !!read()?.flags.includes(flag);
export function newGame() { state = fresh(); }
export function loadGame() { state = read() ?? fresh(); }
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 保存できなくても遊べる */ }
}

export const has = (flag: string) => state.flags.includes(flag);
export function setFlag(flag: string) {
  if (!has(flag)) state.flags.push(flag);
  save();
}
/** 水位のように、行ったり来たりする状態を切り替える */
export function flipFlag(flag: string) {
  if (has(flag)) state.flags = state.flags.filter((f) => f !== flag);
  else state.flags.push(flag);
  save();
}
export const cleared = () => (has('end:echo') ? 2 : has('end:quiet') ? 1 : 0);
const countFlags = (prefix: string) => state.flags.filter((f) => f.startsWith(prefix)).length;

export const voices = () => countFlags('voice:');
export const maxHp = () => 5 + state.stats.life + countFlags('heart:') + armorOf(state.armor).hearts;
export const maxMp = () => 60 + state.stats.magic * 15;
export const swordPower = () => (1 + state.stats.sword * 0.15) * weaponOf(state.weapon).power;
export const magicPower = () => 1 + state.stats.magic * 0.3;
export const xpToNext = () => Math.round(20 * state.level ** 1.5);

/** 経験値を足し、上がったレベルの数を返す */
export function gainXp(amount: number) {
  state.xp += amount;
  let ups = 0;
  while (state.level < MAX_LEVEL && state.xp >= xpToNext()) {
    state.xp -= xpToNext();
    state.level++;
    ups++;
  }
  save();
  return ups;
}

/** まだ割り振っていないレベルアップの回数 */
export const freePoints = () =>
  state.level - 1 - state.stats.life - state.stats.sword - state.stats.magic;

export function refill() {
  state.hp = maxHp();
  state.mp = maxMp();
}

export function playTime() {
  const sec = Math.floor(state.time / 1000);
  return `${Math.floor(sec / 60)}分${String(sec % 60).padStart(2, '0')}秒`;
}
