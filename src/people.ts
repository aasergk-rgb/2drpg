import type Phaser from 'phaser';
import { PALE, chibiBack, chibiHead, fill, inside, shape, tenth } from './chibi';
import { type Ctx, type Parts, Rig, dim, line, lit, oval, rrect } from './paint';
import type { Look } from './story';

type Hair = 'hero' | 'long' | 'bun' | 'old' | 'hood' | 'child' | 'short';
export interface Face { hair: number; style: Hair; eye: number; brow?: number; beard?: boolean; calm?: boolean; old?: boolean; cloth?: number }

const faceOf = (l: Look): Face => ({
  hair: l.hair, cloth: l.cloth, beard: l.beard, old: l.beard || l.keeper, calm: l.robe || l.beard,
  eye: l.keeper ? 0x5f8fd0 : l.hood ? 0x4fa868 : l.small ? 0x3f94c8 : 0xa8682f,
  style: l.hood ? 'hood' : l.keeper ? 'long' : l.small ? 'child' : l.beard ? 'old' : l.robe ? 'bun' : 'short',
});

/** 腰から下と胴。原点は足もと。1/10 の単位で書く */
function bodyArt(c: Ctx, l: Look) {
  const k = l.cloth, a = l.accent, brown = 0x7d4f33, dark = dim(k, 0.55);
  tenth(c, () => {
    const boots = (col: number) => { for (const x of [-52, 14]) shape(c, `M${x},-46 L${x + 44},-46 L${x + 46},-30 C${x + 70},-26 ${x + 80},-12 ${x + 78},2 L${x - 4},2 C${x - 6},-16 ${x - 4},-32 ${x},-46Z`, x < 0 ? dim(col, 0.25) : col, { rim: 8, ink: 7 }); };
    if (l.robe || l.hood) {
      if (l.hood) {
        // 大きな荷と、丸めた毛布
        shape(c, rrect(-236, -350, 176, 270, 60), 0xb5824c, { rim: 15, ink: 8, grad: [-350, -60] });
        shape(c, rrect(-226, -190, 104, 92, 24), 0x9a6a3e, { rim: 9, ink: 7 }); shape(c, 'M-230,-196 L-118,-196 L-122,-156 C-150,-140 -200,-140 -226,-156Z', 0xb5824c, { rim: 7, ink: 6 });
        shape(c, rrect(-246, -412, 196, 84, 42), 0x7f9a68, { rim: 13, ink: 8 }); line(c, 'M-226,-370 a18,18 0 1 0 30,-14', dim(0x7f9a68, 0.5), 6);
        line(c, 'M-200,-410 V-330 M-96,-410 V-330 M-236,-262 H-64', 0x5a3524, 13);
        shape(c, 'M-226,-80 C-240,-46 -210,-20 -184,-26 C-160,-32 -164,-70 -186,-84Z', 0xe3b252, { rim: 7, ink: 6 });
      }
      boots(brown);
      const skirt = l.keeper ? 'M-70,-200 C-104,-130 -128,-60 -140,-12 C-60,14 70,14 142,-12 C130,-60 104,-130 70,-200Z' : 'M-66,-190 C-104,-140 -126,-76 -132,-30 C-60,-8 70,-8 134,-30 C126,-76 104,-140 66,-190Z';
      const top = 'M-54,-312 C-80,-270 -78,-210 -70,-176 C-30,-164 30,-164 70,-176 C78,-210 80,-270 54,-312 C26,-324 -26,-324 -54,-312Z';
      shape(c, skirt, k, { rim: 14, ink: 8, grad: [-220, 20] });
      inside(c, skirt, () => {
        fill(c, 'M-150,10 L-80,-200 L-40,-200 C-60,-120 -80,-60 -84,10Z', dark, 0.36);
        line(c, 'M-34,-170 Q-50,-90 -52,-10 M38,-170 Q60,-90 66,-10 M70,-150 Q96,-80 104,-20', dark, 7, 0.55);
        line(c, l.keeper ? 'M-150,-30 C-60,-4 70,-4 150,-30' : 'M-150,-46 C-60,-24 70,-24 150,-46', a, l.keeper ? 13 : 9);
        if (l.keeper) line(c, 'M-110,-40 l10,-14 l10,16 l10,-14 l10,15 l10,-14 l10,15 M96,-44 l10,-13 l10,10', a, 5, 0.9);
      });
      shape(c, top, l.keeper ? k : l.hood ? lit(k, 0.06) : 0xf1e4cc, { rim: 12, ink: 8 });
      if (l.keeper) {
        // 鐘守の長。金の縁の帯と、肩掛け、胸の小さな鐘
        shape(c, 'M-10,-300 L56,-300 L72,-22 C50,-14 30,-14 8,-18Z', lit(k, 0.16), { rim: 7, ink: 6 });
        line(c, 'M2,-290 L18,-26 M46,-290 L60,-30', a, 8);
        line(c, 'M-72,-186 C-30,-172 30,-172 72,-186', brown, 20); shape(c, oval(28, -178, 17), a, { rim: 5, ink: 5 });
        shape(c, 'M-84,-306 C-40,-340 40,-340 84,-306 C104,-270 98,-236 84,-214 C50,-244 -40,-244 -92,-206 C-106,-240 -104,-276 -84,-306Z', lit(k, 0.1), { rim: 11, ink: 7 });
        line(c, 'M-90,-220 C-40,-256 50,-256 86,-226', a, 9);
        shape(c, 'M20,-272 C20,-286 36,-286 36,-272 C54,-262 52,-240 58,-226 L70,-212 L-14,-212 L-2,-226 C4,-240 2,-262 20,-272Z', 0xf0bd52, { rim: 6, ink: 5 }); fill(c, oval(28, -206, 8), 0xb98432);
      } else if (l.hood) {
        line(c, 'M-60,-300 C-20,-260 20,-220 72,-190', 0x5a3524, 17); line(c, 'M-60,-300 C-20,-260 20,-220 72,-190', brown, 10);
        line(c, 'M-72,-186 C-30,-172 30,-172 74,-186', 0x5a3524, 24); line(c, 'M-72,-186 C-30,-172 30,-172 74,-186', brown, 15); shape(c, rrect(-2, -194, 32, 28, 5), a, { rim: 5, ink: 5 });
        shape(c, rrect(50, -180, 60, 62, 12), 0xa8703f, { rim: 8, ink: 6 }); shape(c, 'M46,-184 H114 L110,-150 C90,-138 70,-138 50,-150Z', 0xc08a50, { rim: 6, ink: 5 }); fill(c, oval(80, -150, 6), a);
        for (const [x, col] of [[-34, 0x58b8d8], [-12, 0xe0604c]]) { shape(c, `M${x - 7},-166 h14 v10 l7,12 v18 h-28 v-18 l7,-12Z`, col, { rim: 4, ink: 5 }); }
      } else {
        // 刺しゅうのある前掛けと、肩掛け
        shape(c, 'M-60,-262 C-30,-250 30,-250 60,-262 L72,-176 C30,-164 -30,-164 -72,-176Z', k, { rim: 9, ink: 7 });
        line(c, 'M-4,-246 L36,-192 M36,-246 L-4,-192', a, 6);
        shape(c, 'M-26,-184 L76,-184 C92,-130 98,-90 100,-56 C60,-40 0,-40 -40,-54Z', 0xfaf0dc, { rim: 9, ink: 7, dark: 0.24 });
        line(c, 'M-34,-72 C0,-58 60,-58 94,-72', 0x58a6a0, 6); for (const x of [-6, 28, 62]) { fill(c, oval(x, -84, 7), 0xe0604c); fill(c, oval(x + 11, -80, 5), 0x7fb560); }
        line(c, 'M-72,-182 C-30,-170 30,-170 72,-182', 0x5a3524, 19); line(c, 'M-72,-182 C-30,-170 30,-170 72,-182', 0xe3b252, 11);
      }
      return;
    }
    boots(brown);
    const w = l.beard ? 96 : 66, pants = l.beard ? 0x5c4a44 : 0x4a4656;
    shape(c, `M${-w + 14},-150 L${w - 12},-150 L${w - 6},-40 L10,-40 L2,-90 L-8,-40 L${-w + 10},-40Z`, pants, { rim: 9, ink: 7 });
    const coat = `M-52,-312 C${-w - 14},-270 ${-w - 10},-200 ${-w},-150 L${-w - 12},-94 C-40,-76 40,-76 ${w + 14},-94 L${w},-150 C${w + 10},-200 ${w + 12},-270 52,-312 C26,-324 -26,-324 -52,-312Z`;
    shape(c, coat, l.beard ? 0xe0cfae : k, { rim: 13, ink: 8, grad: [-330, -70] });
    inside(c, coat, () => { fill(c, `M${-w - 20},-330 L-46,-330 C-40,-240 -50,-160 -60,-70 L${-w - 30},-70Z`, dark, 0.32); line(c, `M${-w - 20},-102 C-40,-86 40,-86 ${w + 20},-102`, a, 9); });
    if (l.beard) {
      // 鋳物師の革の前掛け。金槌を差している
      shape(c, 'M-46,-270 L70,-270 L92,-190 C100,-140 98,-90 92,-60 C40,-40 -30,-42 -70,-58 C-80,-120 -76,-170 -64,-200Z', k, { rim: 13, ink: 8, grad: [-280, -40] });
      line(c, 'M-44,-268 L-56,-312 M68,-268 L56,-312', 0x4a2c1e, 13);
      shape(c, 'M-20,-140 H60 V-84 C30,-74 0,-74 -20,-84Z', lit(k, 0.12), { rim: 7, ink: 6 });
      line(c, 'M-76,-176 C-30,-160 40,-160 96,-176', 0x4a2c1e, 25); line(c, 'M-76,-176 C-30,-160 40,-160 96,-176', brown, 15); shape(c, rrect(12, -186, 36, 32, 6), a, { rim: 5, ink: 5 });
      line(c, 'M-78,-226 L-96,-90', 0x4a2c1e, 18); line(c, 'M-78,-226 L-96,-90', 0x9a6a3e, 10); shape(c, rrect(-116, -262, 78, 46, 10), 0xb4bcc6, { rim: 8, ink: 6 });
    } else {
      line(c, 'M14,-300 V-180', a, 7); line(c, 'M0,-250 H28 M0,-216 H28', 0xe3b252, 7);
      line(c, `M${-w},-160 C-20,-146 20,-146 ${w},-160`, 0x5a3524, 25); line(c, `M${-w},-160 C-20,-146 20,-146 ${w},-160`, brown, 16); shape(c, rrect(2, -166, 28, 26, 5), 0xe3b252, { rim: 5, ink: 5 });
      shape(c, 'M-66,-314 C-30,-336 40,-336 70,-310 C76,-284 50,-266 24,-262 C-20,-258 -62,-272 -66,-314Z', a, { rim: 9, ink: 7 });
      shape(c, 'M26,-272 L62,-276 L56,-206 L38,-216 L20,-204Z', a, { rim: 7, ink: 6 });
    }
  });
}

const partsOf = (l: Look): Parts => {
  const f = faceOf(l), sleeve = l.beard ? 0xe0cfae : l.keeper ? lit(l.cloth, 0.08) : l.hood ? l.cloth : l.robe ? 0xf1e4cc : l.cloth;
  return {
    body: { box: [-26, -43, 16, 2], draw: (c) => bodyArt(c, l) },
    back: { box: [-21, -22, 20, 23], draw: (c) => chibiBack(c, f) },
    head: { box: [-20, -24, 18, 18], draw: (c) => chibiHead(c, f) },
    shut: { box: [-20, -24, 18, 18], draw: (c) => chibiHead(c, f, true) },
    arm: { box: [-7, -5, 9, 19], draw: (c) => tenth(c, () => {
      shape(c, 'M-22,108 C-34,130 -26,160 6,162 C38,160 40,128 26,106Z', PALE, { rim: 8, ink: 7, dark: 0.3 });
      line(c, 'M0,160 L0,144 M14,158 L15,142', 0xb87256, 4, 0.8);
      shape(c, l.robe ? 'M-30,-16 C-42,40 -54,90 -52,122 C-16,140 30,138 60,116 C52,70 42,20 30,-16 C14,-36 -14,-36 -30,-16Z' : 'M-30,-14 C-38,30 -36,80 -28,122 C-10,132 14,130 32,120 C38,80 40,30 30,-14 C14,-34 -14,-34 -30,-14Z', sleeve, { rim: 10, ink: 7 });
      line(c, l.robe ? 'M-51,110 C-16,128 30,126 58,104' : 'M-30,108 C-10,118 14,116 33,107', l.robe && !l.keeper && !l.hood ? 0xe0604c : l.accent, 9);
    }) },
    staff: { box: [-6, -52, 15, 23], draw: (c) => tenth(c, () => {
      // 鐘のついた長い杖
      shape(c, rrect(-15, -380, 30, 600, 12), 0x9a6a3e, { rim: 7, ink: 7 });
      line(c, 'M-10,-200 l20,14 M-10,-60 l20,14 M-10,80 l20,14', 0xe3b252, 7);
      line(c, 'M0,-376 C-14,-490 100,-500 92,-420', 0x4a2c1e, 34); line(c, 'M0,-376 C-14,-490 100,-500 92,-420', 0xe3b252, 21);
      shape(c, 'M78,-430 L106,-430 C124,-400 120,-376 136,-350 L48,-350 C64,-376 60,-400 78,-430Z', 0xf0bd52, { rim: 8, ink: 7 }); shape(c, oval(92, -342, 12), 0xb98432, { rim: 3, ink: 5 });
    }) },
  };
};

/** 村や旅先で出会う人。息づかい・まばたき・髪の揺れをつける */
export class Figure {
  readonly rig: Rig;
  constructor(scene: Phaser.Scene, private look: Look, readonly x: number, readonly y: number, depth: number) {
    const key = 'person' + Object.values(look).join('-');
    this.rig = new Rig(scene, key, partsOf(look), ['back', 'body', 'staff', 'arm', 'head'], 4);
    this.rig.show('staff', !!look.keeper).root.setPosition(x, y).setDepth(depth);
  }
  draw(x: number, clock: number, facing: number) {
    const { look: l, rig } = this, s = l.small ? 0.84 : l.beard ? 1.12 : 1.04;
    const b = Math.sin(clock / 620), sway = Math.sin(clock / 900);
    rig.root.setPosition(x, this.y).setScale(s * facing, s);
    rig.put('body', 0, 0, 0, 1 - b * 0.006, 1 + b * 0.012);
    rig.put('arm', l.keeper ? 3 : -3.6, -26.4 - b * 0.4, l.keeper ? -46 + b : 8 + b * 3);
    rig.put('staff', 14, -19 - b * 0.4);
    const hy = -40.6 - b * 0.6, tilt = sway * 1.6;
    rig.put('back', 1, hy, tilt + sway * 1.4).put('head', 1, hy, tilt);
    rig.frame('head', clock % 3700 < 120 ? 'shut' : 'head');
  }
  destroy() { this.rig.destroy(); }
}

/** 会話の窓に出す顔。中心が頭 */
export function portrait(c: Ctx, l: Look) {
  const f = faceOf(l);
  chibiBack(c, f);
  c.save();
  c.translate(-1, 40.6);
  bodyArt(c, l);
  c.restore();
  chibiHead(c, f);
}
