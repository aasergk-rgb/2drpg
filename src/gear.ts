/** 装備。own:ID の旗を持っていると選べる */
export interface Weapon { id: string; name: string; note: string; power: number; wave?: boolean; air?: number; price?: number }
export interface Armor { id: string; name: string; note: string; hearts: number; regen?: number; price?: number; need?: string }

export const WEAPONS: Weapon[] = [
  { id: 'tongue', name: '鐘舌の剣', note: '師匠が残した剣', power: 1 },
  { id: 'resonant', name: '共鳴の剣', note: '威力 +10%。3撃目で音の刃が飛ぶ', power: 1.1, wave: true, price: 120 },
  { id: 'steel', name: '炉鋼の剣', note: '威力 +35%。飾り気のない重い刃', power: 1.35 },
  { id: 'gale', name: '風切りの剣', note: '威力 +30%。空中では、さらに1.5倍', power: 1.3, air: 1.5 },
];
export const ARMORS: Armor[] = [
  { id: 'cloth', name: '旅の服', note: '着なれた作業着', hearts: 0 },
  { id: 'leather', name: '革の胸当て', note: 'ハート +1', hearts: 1, price: 80 },
  { id: 'miner', name: '鉱夫の胴着', note: 'ハート +2', hearts: 2, price: 220 },
  { id: 'feather', name: '風羽の外套', note: 'ハート +2。魔力の回復が2倍', hearts: 2, regen: 2, price: 320, need: 'ch2' },
];
export const weaponOf = (id: string) => WEAPONS.find((w) => w.id === id) ?? WEAPONS[0];
export const armorOf = (id: string) => ARMORS.find((a) => a.id === id) ?? ARMORS[0];
