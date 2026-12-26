import type Phaser from 'phaser';
import { type Ctx, type Parts, Rig, dim, line, lit, mix, oval, rrect, shape } from './paint';
import { type Face, SKIN, hairBack, head } from './people';

export const HERO: Face = { hair: 0x8e4a2a, style: 'hero', eye: 0x2f9a94, brow: 0x5a2d1c };
export const SCARF = 0xd8432f;
/** 服と剣ごとの色 */
export const HERO_TUNIC: Record<string, number> = { cloth: 0x2f8f8c, leather: 0x9c6238, miner: 0x5b6b8c, feather: 0x3f7fb5 };
export const BLADE: Record<string, number> = { tongue: 0xf3d484, resonant: 0xffd27a, steel: 0xc9d4de, gale: 0xa9e6d8 };

/** 腰を原点にした胴。上に首、下に上着のすそ */
export function heroTorso(c: Ctx, tunic: number) {
  shape(c, 'M-6.4,-14.6 C-8,-9 -7.4,-4 -7,0 C-8,3 -9.6,6 -10.6,8.6 L-6.4,7.4 L-4.4,9.8 L-0.6,7.8 L3.4,9.8 L5.6,7.4 L9.4,8.4 C8.6,5 7.6,2.6 7,0 C7.6,-5 8,-10 6.6,-14.4 C3,-16.6 -3,-16.6 -6.4,-14.6Z', tunic, { grad: [-16, 10], rim: 1.6 });
  line(c, 'M-10,7.8 L-6.4,6.4 L-4.4,8.7 L-0.6,6.8 L3.4,8.8 L5.6,6.4 L8.8,7.4', 0xf0c766, 0.9, 0.9);
  // 鋳物師見習いの革の前掛け
  shape(c, 'M0.4,-13 L5.8,-13.4 L7,-1 C7.4,2 7.4,4 7.2,6.6 C4.6,7.6 1.6,7.6 -0.8,6.8 C-0.6,2 0,-6 0.4,-13Z', 0xb9793f, { grad: [-13, 8], rim: 1.1, ink: 0.6 });
  line(c, 'M1.6,-11.6 L0.9,5.4 M5,-11.8 L6.1,5.2', lit(0xb9793f, 0.45), 0.5, 0.7);
  // 帯と、腰の小さな鐘
  shape(c, 'M-7.5,-1.6 C-3,-0.4 3,-0.4 7.6,-1.8 L7.8,1.4 C3,2.8 -3,2.8 -7.8,1.6Z', 0x5b3524, { rim: 0.7, ink: 0.5 });
  shape(c, rrect(1.6, -1.6, 3.4, 3.8, 0.8), 0xf0c052, { rim: 0.6, ink: 0.4 });
  shape(c, 'M-5.6,1.6 L-4,1.6 C-3.6,3.6 -3.2,4.6 -2.4,5.8 L-7.2,5.8 C-6.4,4.6 -6,3.6 -5.6,1.6Z', 0xf0c052, { rim: 0.6, ink: 0.4 });
  // 肩の革帯
  line(c, 'M-6.4,-12.6 Q-1,-7 5.8,-2.4', 0x6e4128, 1.9);
  line(c, 'M-6.2,-13 Q-0.8,-7.6 5.8,-3', 0xb27a48, 0.5, 0.9);
}

/** 手足の部品の長さ */
export const LEN = { thigh: 8.2, shin: 8, upper: 7.4, fore: 7.6 };

function thigh(c: Ctx, col: number) { shape(c, 'M-3.4,-1.6 C-3.8,3 -3,6 -2.6,9.4 L2.7,9.4 C3.2,6 3.8,3 3.5,-1.4 C2,-3.2 -2,-3.2 -3.4,-1.6Z', col, { rim: 1.1 }); }
function shin(c: Ctx, col: number, wind: boolean) {
  // 折り返しのついた長靴。風鳴りの靴には羽がつく
  shape(c, 'M-2.7,-1.4 L2.7,-1.4 L2.6,6 C5.4,6.6 8,8 8.2,10.6 C8.2,11.2 7.8,11.4 7.2,11.4 L-3.2,11.4 C-3.8,9 -3,4 -2.7,-1.4Z', col, { grad: [-2, 13], rim: 1.2 });
  shape(c, 'M-3.6,-1.8 C-1,-0.8 1,-0.8 3.6,-1.8 L3.4,1.6 C1,2.6 -1,2.6 -3.4,1.6Z', lit(col, 0.3), { rim: 0.7, ink: 0.5 });
  line(c, 'M-3,10.8 L7.6,10.8', dim(col, 0.6), 1.2);
  if (wind) shape(c, 'M-2.4,4 C-6,1.6 -9,1.6 -11.6,-0.8 C-11.2,3 -9.4,4.4 -8,5 C-9,5.4 -9.4,5.6 -10,5.4 C-8,8 -5,8.4 -2.4,7.4Z', 0xffe39a, { rim: 0.8, ink: 0.5 });
}
function upper(c: Ctx, col: number) {
  shape(c, 'M-3.2,-1 C-4,2.6 -3,5.6 -2.4,8.6 L2.4,8.6 C3,5.6 4,2.6 3.2,-1 C2,-3.6 -2,-3.6 -3.2,-1Z', col, { rim: 1.2 });
  line(c, 'M-2.7,6.6 L2.7,6.6', 0xf0c766, 0.9, 0.9);
}
function fore(c: Ctx, col: number) {
  shape(c, 'M-2.1,-1.4 L2.1,-1.4 L2,4 L-2,4Z', SKIN, { rim: 0.8 });
  shape(c, 'M-2.7,1.6 C-1,2.4 1,2.4 2.7,1.6 L2.5,6 C3.8,7.6 3.4,10.6 0.4,11 C-2.6,11 -3.4,8.4 -2.5,6Z', col, { rim: 0.9 });
}

/** 大鐘の舌を打ち直した剣。握りを原点に、右へ伸びる */
export function sword(c: Ctx, col: number) {
  shape(c, rrect(-7.6, -1.5, 11, 3, 1.4), 0x6a3a2a, { rim: 0.6 });
  line(c, 'M-5.6,-1.4 L-4.6,1.4 M-3,-1.4 L-2,1.4 M-0.4,-1.4 L0.6,1.4', 0xc98d55, 0.6);
  shape(c, oval(-8.6, 0, 2.2), 0xf0bd52, { rim: 0.6, ink: 0.6 });
  const steel = mix(col, 0xffffff, 0.12);
  shape(c, 'M6,-3.1 C16,-4.2 28,-4 36,-3.3 L45,0 L36,3.3 C28,4 16,4.2 6,3.1Z', steel, { rim: 0, ink: 0.8 });
  shape(c, 'M6,0 L45,0 L36,3.3 C28,4 16,4.2 6,3.1Z', dim(col, 0.24), { rim: 0, ink: 0 });
  line(c, 'M8,-2.7 C18,-3.6 28,-3.3 35.6,-2.7 L43.6,0', 0xffffff, 0.8, 0.95);
  line(c, 'M10,0 L33,0', dim(col, 0.42), 0.9, 0.75);
  line(c, 'M12,0.7 L32,0.7', 0xfff6dc, 0.45, 0.7);
  // 鐘の形の鍔
  shape(c, 'M1.4,-2.6 C1,-5 1.8,-7.4 0.4,-9.2 L4.4,-7.8 C6.6,-5.6 7.8,-3.4 8,0 C7.8,3.4 6.6,5.6 4.4,7.8 L0.4,9.2 C1.8,7.4 1,5 1.4,2.6Z', 0xe9ab3a, { rim: 1.1, ink: 0.8 });
  shape(c, oval(4.4, 0, 1.6), 0x4fd0c4, { rim: 0.5, ink: 0.5 });
}

function wrap(c: Ctx, SCARF: number) {
  shape(c, 'M-8.4,-1.6 C-6,-5 5,-5.2 8.2,-2 C9.6,0.6 7.4,3.8 3,4.6 C-2,5.2 -7.6,4 -8.8,1.6Z', SCARF, { rim: 1.3 });
  line(c, 'M-7,0.4 C-3,2.6 3,2.4 7.2,-0.4 M-6,-2.4 C-2,-0.8 3,-1 6.6,-2.6', dim(SCARF, 0.5), 0.8, 0.6);
}

interface Palette { face: Face; tunic: number; boot: number; blade: number; pants: number; glove: number; scarf: number; wind: boolean }
function dress(scene: Phaser.Scene, key: string, p: Palette, scale = 3.2) {
  const { tunic, boot, pants, glove, wind, face } = p;
  const parts: Parts = {
    back: { box: [-20, -18, 8, 15], draw: (c) => hairBack(c, face) },
    head: { box: [-16, -19, 13, 13], draw: (c) => head(c, face) },
    shut: { box: [-16, -19, 13, 13], draw: (c) => head(c, face, true) },
    hurt: { box: [-16, -19, 13, 13], draw: (c) => head(c, face, false, true) },
    torso: { box: [-13, -19, 13, 12], draw: (c) => heroTorso(c, tunic) },
    wrap: { box: [-11, -7, 11, 7], draw: (c) => wrap(c, p.scarf) },
    thigh: { box: [-6, -5, 6, 12], draw: (c) => thigh(c, lit(pants, 0.1)) },
    thighB: { box: [-6, -5, 6, 12], draw: (c) => thigh(c, dim(pants, 0.35)) },
    shin: { box: [-13, -4, 10, 13], draw: (c) => shin(c, boot, wind) },
    shinB: { box: [-13, -4, 10, 13], draw: (c) => shin(c, dim(boot, 0.32), wind) },
    upper: { box: [-6, -5, 6, 11], draw: (c) => upper(c, lit(tunic, 0.08)) },
    upperB: { box: [-6, -5, 6, 11], draw: (c) => upper(c, dim(tunic, 0.35)) },
    fore: { box: [-5, -4, 5, 13], draw: (c) => fore(c, glove) },
    foreB: { box: [-5, -4, 5, 13], draw: (c) => fore(c, dim(glove, 0.35)) },
    sword: { box: [-13, -12, 48, 12], draw: (c) => sword(c, p.blade) },
  };
  return new Rig(scene, key, parts,
    ['upperB', 'foreB', 'thighB', 'shinB', 'back', 'thigh', 'shin', 'torso', 'wrap', 'head', 'sword', 'fore', 'upper'], scale);
}

export const heroRig = (scene: Phaser.Scene, weapon: string, armor: string, boots: boolean, scale = 3.2) => dress(scene, `hero-${weapon}-${armor}-${boots}-${scale}`, {
  face: HERO, tunic: HERO_TUNIC[armor] ?? HERO_TUNIC.cloth, boot: boots ? 0x3f9f9a : 0x8a5232, blade: BLADE[weapon] ?? 0xf3d484, pants: 0x4a3a3e, glove: 0x7a4830, scarf: SCARF, wind: boots,
}, scale);
/** 鏡の影のマフラーの色 */
export const SHADE_SCARF = 0x4fb4d8;
/** 主人公の色を裏返した、鏡の影 */
export const shadeRig = (scene: Phaser.Scene) => dress(scene, 'mirror', {
  face: { hair: 0x8fa8d8, style: 'hero', eye: 0xe0483c, brow: 0x4a5c94 }, tunic: 0x8a3f68, boot: 0x4a5a86, blade: 0xb4ccf4, pants: 0x3a4468, glove: 0x5a6c9c, scarf: SHADE_SCARF, wind: false,
});
