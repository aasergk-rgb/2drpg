/** 手触りの調整値。長さはワールド座標のpx、時間はms、速度はpx/秒。 */

export const VIEW_W = 960;
export const VIEW_H = 540;
/** 描画解像度の倍率。ワールド座標は変わらない */
export const RENDER_SCALE = 2;
export const TILE = 32;

export const PLAYER = {
  width: 22,
  height: 44,
  maxHp: 5,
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

export const SLIME = {
  width: 36,
  height: 26,
  hp: 40,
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
