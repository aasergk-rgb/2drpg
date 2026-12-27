import type Phaser from 'phaser';
import { chibiBack, chibiFore, chibiHead, chibiShin, chibiSword, chibiThigh, chibiTorso, chibiUpper, chibiWrap } from './chibi';
import { type Parts, Rig, dim, lit } from './paint';
import type { Face } from './people';

export const HERO: Face = { hair: 0x99653f, style: 'hero', eye: 0x2f86d0, brow: 0x5a3322 };
export const SCARF = 0xc93a34;
/** 服と剣ごとの色 */
export const HERO_TUNIC: Record<string, number> = { cloth: 0x2b7f8c, leather: 0x9c6238, miner: 0x5b6b8c, feather: 0x3f7fb5 };
export const BLADE: Record<string, number> = { tongue: 0xd8e0ea, resonant: 0xffd27a, steel: 0xaebccb, gale: 0xa9e6d8 };

/** 手足の部品の長さ */
export const LEN = { thigh: 8.2, shin: 8, upper: 7.4, fore: 7.6 };

interface Palette { face: Face; tunic: number; boot: number; blade: number; pants: number; glove: number; scarf: number; wind: boolean }
function dress(scene: Phaser.Scene, key: string, p: Palette, scale = 4) {
  const { tunic, boot, pants, glove, wind, face } = p;
  const parts: Parts = {
    back: { box: [-20, -21, 20, 14], draw: (c) => chibiBack(c, face) },
    head: { box: [-20, -24, 18, 13], draw: (c) => chibiHead(c, face) },
    shut: { box: [-20, -24, 18, 13], draw: (c) => chibiHead(c, face, true) },
    hurt: { box: [-20, -24, 18, 13], draw: (c) => chibiHead(c, face, false, true) },
    torso: { box: [-16, -17, 12, 12], draw: (c) => chibiTorso(c, tunic) },
    wrap: { box: [-11, -7, 11, 7], draw: (c) => chibiWrap(c, p.scarf) },
    thigh: { box: [-6, -5, 6, 12], draw: (c) => chibiThigh(c, lit(pants, 0.06)) },
    thighB: { box: [-6, -5, 6, 12], draw: (c) => chibiThigh(c, dim(pants, 0.35)) },
    shin: { box: [-13, -6, 10, 13], draw: (c) => chibiShin(c, boot, wind, 0) },
    shinB: { box: [-13, -6, 10, 13], draw: (c) => chibiShin(c, dim(boot, 0.32), wind, 0.32) },
    upper: { box: [-7, -7, 7, 11], draw: (c) => chibiUpper(c, lit(tunic, 0.05), true, 0) },
    upperB: { box: [-7, -7, 7, 11], draw: (c) => chibiUpper(c, dim(tunic, 0.3), false, 0.3) },
    fore: { box: [-5, -4, 5, 13], draw: (c) => chibiFore(c, glove, 0) },
    foreB: { box: [-5, -4, 5, 13], draw: (c) => chibiFore(c, dim(glove, 0.3), 0.3) },
    sword: { box: [-13, -12, 48, 12], draw: (c) => chibiSword(c, p.blade) },
  };
  return new Rig(scene, key, parts,
    ['upperB', 'foreB', 'thighB', 'shinB', 'back', 'thigh', 'shin', 'torso', 'wrap', 'head', 'sword', 'fore', 'upper'], scale);
}

export const heroRig = (scene: Phaser.Scene, weapon: string, armor: string, boots: boolean, scale = 4) => dress(scene, `hero-${weapon}-${armor}-${boots}-${scale}`, {
  face: HERO, tunic: HERO_TUNIC[armor] ?? HERO_TUNIC.cloth, boot: boots ? 0x3f9f9a : 0x7d4a30, blade: BLADE[weapon] ?? BLADE.tongue, pants: 0x35333f, glove: 0x6e432c, scarf: SCARF, wind: boots,
}, scale);
/** 鏡の影のマフラーの色 */
export const SHADE_SCARF = 0x4fb4d8;
/** 主人公の色を裏返した、鏡の影 */
export const shadeRig = (scene: Phaser.Scene) => dress(scene, 'mirror', {
  face: { hair: 0x8fa8d8, style: 'hero', eye: 0xe0483c, brow: 0x4a5c94 }, tunic: 0x8a3f68, boot: 0x4a5a86, blade: 0xb4ccf4, pants: 0x3a4468, glove: 0x5a6c9c, scarf: SHADE_SCARF, wind: false,
});
