import type Phaser from 'phaser';
import { type Ctx, css, dim, glow, line, lit, mix, outline, oval, rrect, shape as form } from './paint';
import type { Face } from './people';

/**
 * 人の絵。大きな頭と小さな体。主人公の革と銀の防具、赤いマントもここで描く。
 * 頭は下絵の画素、体は 1/10 の単位で形を書き、縮めて描く。
 */
export const PALE = 0xfddcc2;
export const LEATHER = 0x7d4f33, SILVER = 0xc3ccd6, GOLD = 0xe3b252, LINEN = 0xe9dcc4;

/** 温かい茶色の、細い線で縁どる */
export const shape = (c: Ctx, d: string | Path2D, color: number, o: Parameters<typeof form>[3] = {}) => form(c, d, color, { ...o, ink: (o.ink ?? 9) * 0.8, edge: outline(color) });
/** 形の内側だけに描く */
export function inside(c: Ctx, d: string | Path2D, draw: () => void) {
  c.save();
  c.clip(typeof d === 'string' ? new Path2D(d) : d);
  draw();
  c.restore();
}
export const fill = (c: Ctx, d: string | Path2D, color: number, a = 1) => { c.fillStyle = css(color, a); c.fill(typeof d === 'string' ? new Path2D(d) : d); };
export const tenth = (c: Ctx, draw: () => void) => { c.save(); c.scale(0.1, 0.1); draw(); c.restore(); };

// --- 頭 ---

/** 下絵は左向きなので、裏返して右向きにする。原点は顔の中ほど、あごは y=10 */
function sketch(c: Ctx, draw: () => void) {
  c.save();
  c.translate(0.6, 10.2);
  c.scale(-1 / 21.5, 1 / 21.5);
  c.translate(-335, -690);
  draw();
  c.restore();
}
const HAIR = 'M98,574 C114,540 108,516 103,490 L58,492 C90,462 92,420 84,372 L12,381 C48,362 66,330 82,300 C90,272 102,250 120,236 L50,209 C92,216 130,202 160,180 C200,150 240,140 285,126 C330,98 390,98 435,108 C486,118 520,138 545,158 C575,160 600,150 616,134 C614,166 598,188 574,198 C612,222 640,260 655,294 C680,304 700,300 718,292 C702,318 686,332 664,338 C680,370 690,398 700,416 L730,430 C708,442 690,442 676,438 C686,470 694,498 700,516 C680,514 662,504 650,492 C656,522 656,560 652,584 C630,572 616,550 606,528 C590,500 566,504 552,520 L517,602 C500,562 502,516 506,470 C486,440 440,400 388,338 C394,400 384,460 353,512 C330,482 314,450 302,418 C302,444 298,464 290,482 C262,452 238,420 226,378 C214,410 190,444 160,468 C152,510 130,548 98,574Z';

const BACK: Partial<Record<Face['style'], string>> = {
  hero: 'M300,240 C450,180 640,300 640,470 C634,540 600,590 572,622 L548,676 C534,664 524,654 516,642 L508,668 L474,640 L300,600Z',
  long: 'M260,200 C480,120 690,250 690,470 C692,620 716,770 690,900 C660,884 640,890 616,912 C590,880 560,890 530,896 C500,860 440,800 420,700 L300,600Z',
};
export function chibiBack(c: Ctx, f: Face) {
  sketch(c, () => {
    if (f.style === 'bun') { shape(c, oval(668, 214, 88, 82), f.hair, { rim: 11, ink: 9.5, grad: [130, 320] }); line(c, 'M612,190 C640,160 690,160 716,196 M610,230 C640,260 690,266 726,236', dim(f.hair, 0.5), 6, 0.7); }
    shape(c, BACK[f.style] ?? 'M300,240 C450,180 640,300 640,470 C634,560 596,620 540,652 L300,600Z', dim(f.hair, f.style === 'long' ? 0.24 : 0.42), { rim: 12, ink: 10, grad: [200, 940] });
    if (f.style === 'long') line(c, 'M640,480 C650,620 660,760 652,880 M590,560 C590,680 600,800 588,880', dim(f.hair, 0.5), 6, 0.5);
  });
}

/** 宝石のような目。side は目じりの向き */
function eye(c: Ctx, x: number, y: number, rx: number, ry: number, col: number, lash: number, side = x < 330 ? -1 : 1) {
  const white = oval(x, y, rx * 1.16, ry * 0.98);
  fill(c, white, 0xffffff);
  inside(c, white, () => {
    const ball = oval(x, y + 3, rx, ry * 0.98), g = c.createLinearGradient(0, y - ry, 0, y + ry);
    g.addColorStop(0, css(dim(col, 0.62)));
    g.addColorStop(0.42, css(col));
    g.addColorStop(1, css(mix(lit(col, 0.2), 0x9fe8ff, 0.6)));
    c.fillStyle = g;
    c.fill(ball);
    c.strokeStyle = css(dim(col, 0.72)); c.lineWidth = 7; c.stroke(ball);
    fill(c, oval(x, y + 2, rx * 0.42, ry * 0.48), dim(col, 0.78));
    fill(c, oval(x, y + ry * 0.64, rx * 0.62, ry * 0.2), 0xd6f7ff, 0.75);
    fill(c, `M${x - rx * 1.3},${y - ry * 1.1} h${rx * 2.6} v${ry * 0.34} q${-rx * 1.3},${-ry * 0.24} ${-rx * 2.6},0Z`, dim(col, 0.8), 0.45);
  });
  fill(c, oval(x - rx * 0.4, y - ry * 0.4, rx * 0.34, ry * 0.27), 0xffffff);
  fill(c, oval(x + rx * 0.36, y + ry * 0.36, rx * 0.16, ry * 0.12), 0xffffff, 0.9);
  // まつげは目じりで太くはねる
  const s = side, o = x + s * rx * 1.36, n = x - s * rx * 1.18;
  fill(c, `M${n},${y - ry * 0.5} Q${x - s * rx * 0.2},${y - ry * 1.5} ${o - s * 8},${y - ry * 0.62} L${o + s * 6},${y - ry * 0.12} Q${x + s * rx * 0.96},${y - ry * 0.62} ${x + s * rx * 0.72},${y - ry * 0.72} Q${x - s * rx * 0.2},${y - ry * 1.16} ${n},${y - ry * 0.5}Z`, lash);
  line(c, `M${x - rx * 0.6},${y + ry * 1.03} Q${x},${y + ry * 1.14} ${x + rx * 0.6},${y + ry * 1.03}`, lash, 4, 0.55);
}

/** 動物や精霊につける、主人公と同じ描き方の目。r は横の半径 */
export function gemEye(c: Ctx, x: number, y: number, r: number, col: number, o: { side?: 1 | -1; lash?: number; tall?: number; brow?: number } = {}) {
  const { side = 1, lash = 0x2a1512, tall = 1.28, brow } = o;
  c.save();
  c.translate(x, y);
  c.scale(r / 44, r / 44);
  if (brow) { glow(c, 0, 0, 110, brow, 0.75); }
  eye(c, 0, 0, 42, 44 * tall, col, lash, side);
  if (brow) fill(c, `M${side * -66},${-26 * tall} L${side * 62},${-66 * tall} L${side * 70},${-48 * tall} L${side * -58},${-4 * tall}Z`, lash);
  c.restore();
}

const FRINGE: Partial<Record<Face['style'], string>> = {
  long: 'M120,470 C96,330 150,190 300,148 C450,120 610,200 650,350 C668,440 664,560 694,690 C650,694 610,660 596,610 C584,560 590,520 572,470 C556,420 520,380 470,350 C420,372 340,380 290,326 C270,390 220,420 180,430 C172,460 168,490 150,532 C132,510 124,490 120,470Z',
  bun: 'M122,470 C100,320 170,180 320,148 C470,128 610,210 640,370 C650,440 640,500 610,532 C600,480 580,450 556,440 C500,430 420,400 360,326 C330,390 250,440 176,440 C160,460 156,500 142,522 C130,505 124,490 122,470Z',
  old: 'M146,404 C126,280 200,168 340,146 C500,132 634,230 646,390 C650,460 634,520 604,542 C598,490 572,470 556,500 C540,450 530,400 500,340 C460,356 420,330 392,300 C350,356 290,330 250,316 C240,350 200,380 146,404Z',
  child: 'M120,500 C90,400 96,300 150,230 L92,206 C150,200 180,180 210,160 C300,110 420,100 500,140 L566,104 L562,170 C640,220 670,320 656,410 L706,442 L648,462 C640,500 626,530 606,542 C600,500 580,470 560,460 C552,490 540,510 524,542 C508,500 500,460 480,420 C450,460 420,470 400,500 C384,460 370,430 340,396 C320,440 290,470 250,490 C246,460 236,440 220,420 C200,460 170,490 150,542 C132,530 124,515 120,500Z',
  short: 'M118,480 C90,330 160,180 310,145 C470,115 620,200 650,360 C660,430 650,500 612,537 C604,490 584,465 560,455 C520,440 480,410 450,364 C440,410 410,440 380,457 C370,420 350,395 320,370 C290,420 230,450 170,460 C160,480 156,510 144,537 C128,520 120,500 118,480Z',
  hood: 'M140,470 C150,370 240,300 350,310 C470,320 570,400 580,540 C540,510 520,470 510,440 C490,470 470,480 450,502 C440,460 420,430 390,396 C360,450 310,470 250,482 C254,450 250,430 240,416 C220,450 190,480 160,524 C146,505 140,490 140,470Z',
};
/** 主人公のほかの人の髪、ひげ、頭巾 */
function locks(c: Ctx, f: Face) {
  const h = f.hair, o = { grad: [90, 620] as [number, number], rim: 11, ink: 9.5, dark: 0.34, light: 0.4 }, d = FRINGE[f.style]!;
  if (f.beard) {
    const beard = 'M158,556 C146,650 190,770 330,806 C470,784 566,690 560,540 C540,590 504,604 470,604 C430,584 370,578 330,596 C290,578 240,584 204,604 C182,604 166,586 158,556Z';
    shape(c, beard, h, { ...o, grad: [560, 830] });
    line(c, 'M220,650 Q250,710 300,750 M330,640 V770 M440,650 Q420,710 370,756 M500,620 Q490,670 450,710', dim(h, 0.42), 6, 0.55);
    shape(c, 'M212,616 C250,572 310,576 330,604 C352,576 420,570 462,612 C430,640 360,646 330,624 C300,648 244,644 212,616Z', lit(h, 0.24), { rim: 6, ink: 6 });
  }
  shape(c, d, h, o);
  inside(c, d, () => {
    const s = lit(h, 0.62), k = dim(h, 0.62);
    if (f.style !== 'hood') {
      fill(c, 'M168,296 C200,240 250,212 306,204 L290,236 L320,222 L312,256 L340,232 C330,264 326,276 330,292 C306,264 288,260 274,266 L262,296 L256,266 C232,280 216,298 208,322 L204,290 C188,302 176,316 170,330Z M416,226 C466,230 512,256 548,300 L526,296 L540,328 L510,300 L512,330 L482,292 L476,314 L456,280 L446,292 L434,260 L420,266Z', s, 0.7);
      line(c, 'M312,150 C250,200 200,290 176,430 M330,148 C300,220 300,290 330,360 M360,146 C430,200 500,300 560,450 M420,140 C510,180 590,260 620,420', k, 6, 0.42);
    } else line(c, 'M330,310 C290,350 260,400 250,470 M400,320 C420,370 440,430 450,490 M460,340 C500,390 530,450 560,520', k, 6, 0.45);
  });
  if (f.style !== 'hood') return;
  const k = f.cloth ?? h, hood = 'M92,530 C50,300 160,104 350,84 C400,70 440,40 500,52 C480,74 480,90 500,108 C650,150 730,290 712,480 C704,600 650,700 556,742 C604,640 604,520 566,432 C500,336 300,300 196,380 C154,420 142,480 142,552 C120,556 102,548 92,530Z';
  shape(c, hood, k, { ...o, rim: 13, grad: [60, 760] });
  line(c, 'M112,520 C100,340 210,240 370,250 C520,262 620,370 630,520 C632,590 620,650 596,700', dim(k, 0.45), 7, 0.5);
  line(c, 'M154,540 C154,470 176,410 220,384 C320,320 490,344 552,440 C584,510 588,620 556,722', 0xe6cf95, 8, 0.95);
}

export function chibiHead(c: Ctx, f: Face, shut = false, hurt = false) {
  const h = f.hair, deep = dim(h, 0.5), lash = mix(dim(h, 0.75), 0x1c0f10, 0.5);
  sketch(c, () => {
    // 耳と顔
    shape(c, 'M534,532 C556,500 612,498 614,548 C614,590 580,624 540,616Z', PALE, { rim: 9, dark: 0.22, ink: 9 });
    line(c, 'M556,556 C572,536 592,538 594,556 M572,560 C580,574 572,588 560,592', 0xc98264, 6, 0.8);
    const face = 'M146,420 C142,520 152,578 184,626 C216,668 268,692 322,693 C392,692 450,676 496,640 C530,612 548,560 548,500 L540,380 L180,360Z';
    shape(c, face, PALE, { rim: 10, dark: 0.16, ink: 9, light: 0.3 });
    inside(c, face, () => {
      // 前髪の落とす影
      c.save(); c.translate(4, 26); fill(c, HAIR, 0xe39a78, 0.5); c.restore();
      for (const [x, y] of [[196, 602], [458, 604]]) {
        const g = c.createRadialGradient(x, y, 0, x, y, 52);
        g.addColorStop(0, 'rgba(250,120,100,.5)'); g.addColorStop(1, 'rgba(250,120,100,0)');
        c.fillStyle = g; c.fillRect(x - 60, y - 40, 120, 80);
        line(c, `M${x - 18},${y + 7} l9,-15 M${x - 3},${y + 7} l9,-15 M${x + 12},${y + 7} l9,-15`, 0xe5705c, 3.4, 0.6);
      }
    });
    // 目鼻
    if (hurt) {
      line(c, 'M186,496 L250,530 L188,562 M478,494 L408,530 L476,562', lash, 17);
      fill(c, oval(326, 640, 26, 18), 0x9c3f3a);
    } else {
      if (shut) line(c, 'M180,532 Q222,566 262,534 M396,534 Q440,568 486,530', lash, 15);
      else { const t = f.calm ? 0.84 : 1; eye(c, 224, 526, 41, 56 * t, f.eye, lash); eye(c, 440, 528, 45, 57 * t, f.eye, lash); }
      if (!f.beard) line(c, 'M276,628 Q326,652 376,622', 0x8a4436, 7.5);
    }
    line(c, 'M296,580 l-4,8', 0xc27a5c, 7, 0.9);
    const brow = f.brow ?? deep;
    if (f.old) line(c, 'M176,592 Q206,606 240,594 M424,594 Q458,608 490,594 M250,606 Q240,626 252,644 M400,604 Q412,624 400,644', 0xb87a5c, 5, 0.6);
    if (f.calm && !hurt) line(c, 'M170,440 Q214,416 258,440 M390,440 Q436,414 488,440', brow, f.beard ? 24 : 12);
    else fill(c, hurt ? 'M170,452 L252,420 L256,430 L172,464Z M400,418 L490,446 L488,458 L396,430Z' : 'M166,416 Q218,416 262,450 L258,460 Q214,430 166,426Z M382,452 Q430,412 494,414 L494,424 Q436,428 386,462Z', brow);

    if (f.style !== 'hero') { locks(c, f); return; }
    // 頭のてっぺんのはねた毛
    const o = { grad: [20, 560] as [number, number], rim: 11, ink: 9.5, dark: 0.34, light: 0.4 };
    shape(c, 'M300,170 C316,112 350,76 408,71 L454,77 C412,90 378,108 356,150Z', h, o);
    shape(c, 'M256,190 C230,128 230,72 270,44 C292,28 314,20 340,15 C302,46 286,76 292,110 C296,140 306,160 312,186Z', h, { ...o, grad: [0, 420] });
    shape(c, HAIR, h, o);
    inside(c, HAIR, () => {
      // 房ごとの影
      fill(c, 'M388,338 C440,400 490,440 506,470 C520,440 500,400 470,370 C440,340 410,330 388,338Z M226,378 C238,420 262,452 290,482 C278,440 262,400 262,350 C250,350 236,360 226,378Z M353,512 C372,470 386,420 386,360 C372,400 356,440 340,470Z M98,574 C130,548 152,510 160,468 C150,440 150,400 160,360 C140,390 124,430 118,470Z', deep, 0.42);
      fill(c, 'M560,330 C600,380 610,440 604,520 L660,600 L740,430 C690,400 640,350 620,300Z', deep, 0.38);
      fill(c, 'M506,470 C530,440 548,470 552,520 L517,602Z', deep, 0.3);
      // 輪になった光
      fill(c, 'M150,300 C180,250 230,215 285,205 L268,240 L292,222 L282,262 L310,232 C300,262 296,280 298,300 C280,270 262,262 250,266 L236,300 L232,268 C210,280 196,300 188,326 L186,292 C170,304 160,318 152,336Z', lit(h, 0.62), 0.72);
      fill(c, 'M392,236 C440,236 490,262 530,304 L508,300 L526,336 L494,306 L498,338 L466,300 L462,322 L438,286 L430,300 L416,268 L402,274Z', lit(h, 0.62), 0.72);
    });
    // 毛の流れ
    line(c, 'M300,168 C250,210 224,290 226,378 M306,172 C268,240 268,340 302,418 M312,172 C300,250 330,310 388,338 M330,166 C380,240 440,300 506,350 M350,160 C440,190 520,260 560,350 C580,400 590,440 588,496 M250,180 C180,220 130,280 122,372 M420,150 C500,170 570,220 610,290', dim(h, 0.62), 6, 0.62);
    line(c, 'M268,190 C222,240 196,310 192,380 M340,176 C400,240 470,290 540,330 M236,200 C196,226 160,260 146,300', dim(h, 0.4), 4, 0.5);
  });
}

// --- 体 ---

const TUNIC = 'M-56,-140 C-72,-104 -62,-56 -57,-22 C-64,8 -76,40 -88,70 L-22,86 L4,34 L30,88 L88,68 C78,38 66,8 58,-22 C66,-60 70,-104 54,-140 C28,-152 -30,-152 -56,-140Z';

/** 腰を原点にした胴。後ろ腰にさや、前に小物入れ */
export function chibiTorso(c: Ctx, tunic: number) {
  tenth(c, () => {
    const trim = 0xe6cf95;
    shape(c, 'M-30,20 L44,20 L38,62 L-24,62Z', 0x2f2d38, { rim: 6, ink: 6 });
    shape(c, TUNIC, tunic, { grad: [-150, 110], rim: 13, ink: 8 });
    inside(c, TUNIC, () => {
      fill(c, 'M-90,-150 C-52,-100 -46,-40 -40,0 C-46,40 -54,70 -60,90 L-110,90Z', dim(tunic, 0.6), 0.34);
      fill(c, 'M-60,-6 L60,-6 L64,12 C30,20 -30,20 -66,12Z', dim(tunic, 0.7), 0.42);
      line(c, 'M-88,64 L-24,79 L4,24 L31,81 L88,61', trim, 9);
      line(c, 'M-74,50 q8,-20 18,-6 q6,12 -6,12 M-48,58 q8,-20 18,-4 q4,10 -6,12 M44,64 q2,-22 14,-10 q4,12 -6,12 M64,56 q2,-20 14,-10', trim, 3.6, 0.9);
      line(c, 'M20,-140 L20,-36', trim, 7);
      line(c, 'M-30,-60 L-28,-34 M48,-70 L46,-34', dim(tunic, 0.6), 4, 0.6);
      line(c, 'M4,-74 L36,-74 M4,-52 L36,-52', GOLD, 7);
    });
    // 十字の革帯
    for (const d of ['M-58,-128 C-20,-100 20,-70 60,-42', 'M56,-122 C20,-96 -20,-74 -60,-52']) { line(c, d, dim(LEATHER, 0.75), 20); line(c, d, LEATHER, 13); line(c, d, lit(LEATHER, 0.4), 3, 0.7); }
    shape(c, rrect(-10, -98, 20, 18, 4), SILVER, { rim: 4, ink: 5 });
    fill(c, rrect(-4, -93, 8, 8, 2), dim(LEATHER, 0.4));
    // 翼のついた胸の紋章
    shape(c, 'M34,-112 C48,-124 62,-126 74,-124 C70,-108 58,-98 44,-96Z M30,-112 C18,-124 6,-126 -4,-124 C0,-108 10,-98 22,-96Z', GOLD, { rim: 4, ink: 5 });
    shape(c, 'M16,-122 L32,-128 L48,-122 C48,-104 42,-94 32,-86 C22,-94 16,-104 16,-122Z', GOLD, { rim: 4, ink: 5 });
    shape(c, 'M23,-117 L32,-120 L41,-117 C41,-106 38,-100 32,-95 C26,-100 23,-106 23,-117Z', 0x3aa4d8, { rim: 3, ink: 2 });
    // 腰の帯
    shape(c, 'M-62,-32 C-20,-22 24,-22 61,-32 L64,-10 C24,1 -20,1 -65,-10Z', LEATHER, { rim: 6, ink: 6 });
    line(c, 'M-60,-4 C-30,16 10,22 62,2', dim(LEATHER, 0.7), 12); line(c, 'M-60,-4 C-30,16 10,22 62,2', lit(LEATHER, 0.08), 7);
    shape(c, rrect(8, -31, 26, 25, 5), SILVER, { rim: 5, ink: 5 });
    fill(c, rrect(15, -24, 12, 11, 2), dim(LEATHER, 0.45));
    shape(c, rrect(44, -14, 34, 38, 8), LEATHER, { rim: 7, ink: 6 });
    shape(c, 'M42,-16 L80,-16 L78,4 C66,12 54,12 44,4Z', lit(LEATHER, 0.12), { rim: 5, ink: 5 });
    fill(c, oval(61, 4, 4.5), GOLD);
    // さや
    c.save();
    c.translate(-46, -16);
    c.rotate(2.2);
    shape(c, 'M0,-13 L104,-11 L126,0 L104,11 L0,13Z', 0x5d3a29, { rim: 6, ink: 6 });
    shape(c, 'M100,-13 L112,-11 L132,0 L112,11 L100,13Z', GOLD, { rim: 4, ink: 5 });
    shape(c, 'M-6,-16 L26,-14 L36,0 L26,14 L-6,16Z', GOLD, { rim: 5, ink: 5 });
    line(c, 'M48,0 L60,-7 L72,0 L60,7Z M76,0 L84,-5 L92,0 L84,5Z', GOLD, 3.4);
    c.restore();
  });
}

export function chibiWrap(c: Ctx, scarf: number) {
  tenth(c, () => {
    // 立てたえり、首元の布、金の留め具
    shape(c, 'M-86,-18 C-60,-46 58,-48 82,-16 C94,8 74,36 30,46 C-20,50 -78,40 -90,14Z', scarf, { rim: 12, ink: 8 });
    line(c, 'M-76,0 C-34,26 30,24 74,-6 M-68,20 C-30,38 18,38 50,24 M-64,-22 C-20,-6 30,-8 66,-24', dim(scarf, 0.55), 6, 0.6);
    line(c, 'M-60,-8 C-20,10 30,8 62,-14', lit(scarf, 0.45), 4, 0.7);
    shape(c, oval(58, 20, 12), GOLD, { rim: 4, ink: 5 });
    line(c, 'M52,17 a7,7 0 0 1 11,-2', 0xfff3c4, 3);
  });
}

export function chibiThigh(c: Ctx, col: number) {
  tenth(c, () => {
    shape(c, 'M-36,-22 C-42,26 -36,60 -30,94 L32,94 C38,60 42,26 36,-20 C20,-34 -20,-34 -36,-22Z', col, { rim: 10, ink: 7 });
    line(c, 'M-14,10 Q-6,30 -12,52 M14,0 Q20,24 14,44', dim(col, 0.6), 5, 0.6);
    line(c, 'M-37,58 L36,58', LEATHER, 9);
  });
}

/** 折り返しのある長靴と、銀のひざ当て。風鳴りの靴には羽がつく */
export function chibiShin(c: Ctx, col: number, wind: boolean, shade: number) {
  const steel = dim(SILVER, shade);
  tenth(c, () => {
    shape(c, 'M-31,-4 L33,-4 C32,20 32,40 33,58 C58,62 80,78 82,106 C82,114 78,116 70,116 L-32,116 C-38,92 -34,40 -31,-4Z', col, { grad: [-20, 130], rim: 11, ink: 7 });
    line(c, 'M-34,111 L78,111', dim(col, 0.7), 10);
    shape(c, 'M-34,56 L35,54 L38,72 L-35,76Z', steel, { rim: 5, ink: 5 });
    line(c, 'M40,84 Q56,84 66,96', lit(col, 0.4), 5, 0.7);
    shape(c, 'M-40,6 C-16,16 18,16 42,4 L38,32 L18,28 L8,44 L-6,28 L-37,34Z', lit(col, 0.12), { rim: 7, ink: 6 });
    shape(c, 'M-24,-30 L10,-38 L42,-24 L40,4 L12,20 L-20,6Z', steel, { rim: 8, ink: 6 });
    line(c, 'M10,-34 L12,16 M-20,-12 L11,-8 L38,-12', dim(steel, 0.42), 4, 0.6);
    line(c, 'M-16,-24 L8,-30', 0xffffff, 5, 0.9);
    if (wind) shape(c, 'M-24,40 C-60,16 -90,16 -116,-8 C-112,30 -94,44 -80,50 C-90,54 -94,56 -100,54 C-80,80 -50,84 -24,74Z', 0xffe39a, { rim: 7, ink: 5 });
  });
}

/** 上着のそでと、下に着た麻のそで。手前の肩には銀の肩当て */
export function chibiUpper(c: Ctx, tunic: number, plate: boolean, shade: number) {
  const steel = dim(SILVER, shade);
  tenth(c, () => {
    shape(c, 'M-25,24 C-32,50 -30,72 -24,90 L25,90 C31,70 32,50 26,24Z', dim(LINEN, shade), { rim: 8, ink: 7 });
    line(c, 'M-10,60 q8,8 4,22', dim(LINEN, 0.45), 4, 0.7);
    shape(c, 'M-32,-10 C-42,14 -40,34 -34,50 L35,50 C40,34 42,14 32,-10 C20,-34 -20,-34 -32,-10Z', tunic, { rim: 9, ink: 7 });
    line(c, 'M-33,43 L34,43', 0xe6cf95, 7);
    if (!plate) return;
    c.translate(-3, 2); c.scale(0.86, 0.84);
    shape(c, 'M-40,8 C-42,26 -40,36 -36,42 C-12,50 14,50 38,40 C42,30 42,20 40,6Z', steel, { rim: 7, ink: 6 });
    shape(c, 'M-46,-6 C-48,10 -46,20 -42,26 C-14,36 16,36 44,24 C48,14 48,4 44,-8Z', steel, { rim: 7, ink: 6 });
    shape(c, 'M-48,4 C-56,-26 -34,-54 0,-54 C34,-54 54,-26 46,4 C18,16 -20,16 -48,4Z', steel, { rim: 11, ink: 7 });
    line(c, 'M-40,-4 C-16,6 16,6 40,-4 M-6,-46 C-20,-34 -22,-18 -14,-6 M12,-46 C26,-34 26,-18 18,-6', dim(steel, 0.42), 4, 0.6);
    fill(c, oval(-20, -34, 12, 6, -0.6), 0xffffff, 0.9);
    for (const x of [-34, 0, 33]) fill(c, oval(x, x ? -5 : 1, 3.6), GOLD);
  });
}

/** 小手と、指の出る手袋 */
export function chibiFore(c: Ctx, glove: number, shade: number) {
  const steel = dim(SILVER, shade), skin = dim(PALE, shade * 0.7);
  tenth(c, () => {
    shape(c, 'M-23,-16 L23,-16 L25,12 L-25,12Z', dim(LINEN, shade), { rim: 7, ink: 6 });
    shape(c, 'M-25,56 C-40,72 -36,108 -2,114 C32,112 38,78 25,56Z', skin, { rim: 8, ink: 7, dark: 0.3 });
    line(c, 'M-8,112 L-7,96 M6,112 L7,96 M19,104 L19,92', 0xb87256, 4, 0.8);
    shape(c, 'M-28,2 C-10,10 10,10 28,2 L27,58 C36,70 36,82 32,90 C10,82 -14,84 -34,92 C-37,80 -34,68 -27,58Z', glove, { rim: 8, ink: 7 });
    shape(c, 'M-22,8 C-8,14 8,14 22,8 L19,48 C8,58 -8,58 -19,48Z', steel, { rim: 7, ink: 5 });
    line(c, 'M-26,28 L-20,28 M20,28 L26,28', lit(glove, 0.3), 6);
    line(c, 'M-13,18 L-11,42', 0xffffff, 4.5, 0.85);
  });
}

// --- 剣 ---

/** 幅広の刃に、金の象眼と青い宝石。握りを原点に、右へ伸びる */
export function chibiSword(c: Ctx, col: number) {
  tenth(c, () => {
    c.scale(1, 0.84);
    // 握りと柄頭
    shape(c, rrect(-78, -16, 100, 32, 12), 0x2d4a78, { rim: 7, ink: 7 });
    line(c, 'M-58,-14 L-46,14 M-38,-14 L-26,14 M-18,-14 L-6,14', 0x86a8d8, 5);
    shape(c, 'M-112,0 L-92,-22 L-70,-15 L-70,15 L-92,22Z', GOLD, { rim: 6, ink: 7 });
    shape(c, 'M-100,0 L-91,-9 L-82,0 L-91,9Z', 0x49b8ec, { rim: 2, ink: 3 });
    // 刃。根元でくびれ、先へ少し広がる
    const blade = 'M40,-26 L62,-42 L86,-34 C180,-36 280,-42 370,-46 L456,0 L370,46 C280,42 180,36 86,34 L62,42 L40,26Z';
    shape(c, blade, lit(col, 0.18), { rim: 0, ink: 8 });
    inside(c, blade, () => {
      fill(c, 'M40,0 L460,0 L370,60 L40,60Z', dim(col, 0.3));
      fill(c, 'M80,-15 L350,-19 L404,0 L350,19 L80,15Z', mix(col, 0xffffff, 0.35));
      fill(c, 'M80,0 L404,0 L350,19 L80,15Z', mix(col, 0xffffff, 0.02));
      line(c, 'M66,-37 L88,-29 C180,-31 280,-37 368,-41 L450,1', 0xffffff, 8, 0.95);
      fill(c, 'M250,-50 L282,-50 L246,50 L214,50Z M296,-50 L306,-50 L270,50 L260,50Z', 0xffffff, 0.32);
    });
    shape(c, 'M56,-15 L190,-9 L222,0 L190,9 L56,15Z', GOLD, { rim: 4, ink: 5 });
    line(c, 'M84,0 q8,-9 16,0 t16,0 t16,0 t16,0 t16,0', dim(GOLD, 0.5), 3.4);
    // 鍔
    shape(c, 'M16,-20 C10,-44 14,-62 2,-82 L20,-98 L42,-84 C36,-62 48,-40 74,0 C48,40 36,62 42,84 L20,98 L2,82 C14,62 10,44 16,20Z', GOLD, { rim: 9, ink: 7 });
    line(c, 'M22,-84 C28,-60 26,-40 36,-24 M22,84 C28,60 26,40 36,24', 0xfff0b8, 4, 0.8);
    shape(c, 'M20,0 L38,-20 L58,0 L38,20Z', 0x3fb0ea, { rim: 5, ink: 5 });
    fill(c, 'M28,-3 L38,-14 L42,-6Z', 0xffffff, 0.9);
  });
}

// --- マント ---

type P = { x: number; y: number };
/** 肩から流れるマント。pts は布の中心の線で、先へいくほど広がる */
export function drawCape(g: Phaser.GameObjects.Graphics, pts: P[], color: number, clock: number) {
  const N = 20, last = pts.length - 1;
  const spot = (t: number): P => {
    const f = Math.min(last - 1e-4, t * last), i = Math.floor(f), u = f - i, at = (k: number) => pts[Math.max(0, Math.min(last, k))];
    const [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const s = (p: number, q: number, r: number, v: number) => 0.5 * (2 * q + (r - p) * u + (2 * p - 5 * q + 4 * r - v) * u * u + (3 * q - p - 3 * r + v) * u * u * u);
    return { x: s(a.x, b.x, d.x, e.x), y: s(a.y, b.y, d.y, e.y) };
  };
  const mid = Array.from({ length: N + 1 }, (_, i) => spot(i / N));
  const edge = (k: number, grow = 0) => mid.map((p, i) => {
    const q = mid[Math.min(N, i + 1)], o = mid[Math.max(0, i - 1)], dx = q.x - o.x, dy = q.y - o.y, d = Math.hypot(dx, dy) || 1, u = i / N;
    const w = 3.4 + u * 6.4 + Math.sin(u * 7 - clock / 190) * u * 1.1 + grow, end = i === N ? grow : 0;
    return { x: p.x - (dy / d) * w * k + (dx / d) * end, y: p.y + (dx / d) * w * k + (dy / d) * end };
  });
  const cloth = (from: number, to: number, col: number, alpha = 1, grow = 0) => {
    const a = edge(from, grow), b = edge(to, grow), e = mid[N], s = mid[N - 2], d = Math.hypot(e.x - s.x, e.y - s.y) || 1;
    // すそは波打たせる
    const hem = Array.from({ length: 7 }, (_, i) => {
      const t = (i + 1) / 8, k = from + (to - from) * t, w = Math.sin((k + 1) * 4.2 + clock / 240) * 1.5 + (1 - k) * 0.9;
      return { x: a[N].x + (b[N].x - a[N].x) * t + ((e.x - s.x) / d) * w, y: a[N].y + (b[N].y - a[N].y) * t + ((e.y - s.y) / d) * w };
    });
    g.fillStyle(col, alpha).fillPoints([...a, ...hem, ...b.reverse()], true);
  };
  cloth(-1, 1, dim(color, 0.76), 1, 0.9);
  cloth(-1, 1, color);
  cloth(-1, -0.62, dim(color, 0.42));
  cloth(-0.2, 0.12, dim(color, 0.3));
  cloth(0.12, 0.2, dim(color, 0.12));
  cloth(0.55, 0.74, dim(color, 0.2));
  cloth(0.84, 0.96, lit(color, 0.4), 0.85);
  cloth(-0.52, -0.42, lit(color, 0.28), 0.6);
}
