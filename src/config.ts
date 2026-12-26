/** 手触りの調整値。長さはワールド座標のpx、時間はms、速度はpx/秒。 */

export const VIEW_W = 960;
export const VIEW_H = 540;
/** 描画解像度の倍率。ワールド座標は変わらない */
export const RENDER_SCALE = 2;
export const TILE = 32;

export const PLAYER = {
  width: 22,
  height: 44,
  runSpeed: 235,
  groundAccel: 2200,
  groundDecel: 2600,
  airAccel: 1500,
  jumpSpeed: 650,
  gravity: 1750,
  /** 落下中の重力倍率。ふわつきを抑える */
  fallGravity: 1.3,
  maxFall: 720,
  /** ジャンプボタンを早く離したときに残る上昇速度の割合 */
  jumpCut: 0.45,
  /** 足場を離れてもジャンプできる猶予 */
  coyoteMs: 90,
  /** 着地前の入力を覚えておく時間 */
  jumpBufferMs: 120,
  attackBufferMs: 220,
  hurtMs: 280,
  invulnerableMs: 1100,
  mpRegen: 5,
  /** 剣を当てたときに戻る魔力 */
  mpPerHit: 7,
  mushroomSpeed: 980,
};

export interface Swing {
  windup: number;
  active: number;
  recover: number;
  damage: number;
  reach: number;
  /** 攻撃判定の縦の範囲(足元が0、上がマイナス) */
  top: number;
  bottom: number;
  /** 踏み込み速度 */
  lunge: number;
  knockX: number;
  knockY: number;
  hitStop: number;
  shake: number;
  /** 剣の角度(度)。0が前方、マイナスが上 */
  from: number;
  to: number;
}

export const COMBO: Swing[] = [
  { windup: 45, active: 95, recover: 150, damage: 10, reach: 62, top: -58, bottom: 4, lunge: 150, knockX: 150, knockY: -60, hitStop: 55, shake: 0.0015, from: -125, to: 50 },
  { windup: 45, active: 95, recover: 160, damage: 10, reach: 64, top: -62, bottom: 4, lunge: 160, knockX: 150, knockY: -60, hitStop: 55, shake: 0.0015, from: 65, to: -115 },
  { windup: 110, active: 110, recover: 250, damage: 20, reach: 78, top: -78, bottom: 6, lunge: 270, knockX: 330, knockY: -260, hitStop: 110, shake: 0.005, from: -165, to: 65 },
];

export const AIR_SWING: Swing = {
  windup: 35, active: 120, recover: 130, damage: 12, reach: 66, top: -62, bottom: 22, lunge: 0,
  knockX: 160, knockY: -120, hitStop: 60, shake: 0.002, from: -140, to: 105,
};

/** 魔法「響弾」 */
export const ECHO = {
  cost: 20,
  damage: 16,
  speed: 560,
  range: 480,
  /** 自動でねらう角度の幅(度)。正面からの上下 */
  aim: 68,
  /** 鐘だけは、ほぼ真上でもねらえる */
  aimBell: 110,
  castMs: 240,
  cooldownMs: 330,
};

/** 魔法「震波」。空中で使うと真下へ急降下する */
export const QUAKE = {
  cost: 25,
  damage: 24,
  radius: 135,
  height: 90,
  windMs: 190,
  recoverMs: 170,
  dive: 860,
};

/** トロッコ。止まれないが、普段より遠くへ跳べる */
export const CART = { speed: 345 };

export const SLIME = {
  width: 36,
  height: 26,
  hp: 40,
  xp: 6,
  sight: 230,
  /** 飛びかかる前の予備動作 */
  telegraphMs: 480,
  restMs: 650,
  hopX: 70,
  hopY: 210,
  leapX: 250,
  leapY: 340,
  gravity: 1300,
  stunMs: 320,
};

export const BAT = { width: 28, height: 22, hp: 20, xp: 5, sight: 250, telegraphMs: 420, diveMs: 620, restMs: 1300 };

export const BOAR = {
  width: 50, height: 32, hp: 70, xp: 12, sight: 300, walk: 45, charge: 390,
  telegraphMs: 620, chargeMs: 1300, stunMs: 1500, gravity: 1300,
};

export const STAG = {
  width: 84, height: 72, hp: 560, xp: 130, gravity: 1500,
  charge: 470, leapY: 640, stunMs: 2500,
  /** 壁にぶつかって動けない間に受けるダメージの倍率 */
  stunBonus: 1.5,
  /** 霧をまとっている間に受けるダメージの倍率 */
  fogGuard: 0.12,
  fogReturnMs: 13000,
};

export const SKELETON = {
  width: 28, height: 46, hp: 60, xp: 16, gold: 9, sight: 260, walk: 58,
  telegraphMs: 480, thrustMs: 220, restMs: 850, reach: 58, gravity: 1300,
};
export const BUG = { width: 30, height: 24, hp: 26, xp: 10, gold: 6, sight: 280, walk: 105, fuseMs: 950, blast: 82, gravity: 1300 };
export const GOLEM = {
  width: 58, height: 64, hp: 130, xp: 34, gold: 20, sight: 260, walk: 34,
  telegraphMs: 780, restMs: 1300, gravity: 1300,
  /** 岩の殻があるあいだに剣と響弾から受ける割合。震波で殻が割れる */
  shell: 0.4,
};

export const FORGE = {
  width: 112, height: 140, hp: 1300, xp: 260, gravity: 1500, walk: 62,
  /** 胸が閉じている間に受ける割合 */
  closed: 0.08,
  /** 胸を開かせるのに必要な響弾の数 */
  echoes: 2,
  openMs: 4600,
  /** 開いている間にこの割合まで削られると、早めに閉じる */
  openLoss: 0.2,
  /** 閉じたあと、響弾で開かない時間 */
  sealMs: 5200,
  reach: 300,
};
