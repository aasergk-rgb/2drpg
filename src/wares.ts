import { type Ctx, css, dim, glow, line, oval, rand, rrect, shape } from './paint';
import { chibiSword } from './chibi';
import { BLADE } from './hero';

/** 立て札。原点は板の中心 */
export function signboard(c: Ctx, w: number, h: number) {
  const wood = 0xc79a62, post = 0x74502f;
  shape(c, rrect(-4, 0, 8, 82, 1.5), post, { rim: 1.5 });
  line(c, 'M-1.4,20 V74 M1.6,34 V66', dim(post, 0.45), 0.6, 0.7);
  c.save(); c.shadowColor = 'rgba(8,8,20,.55)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.fillStyle = css(dim(wood, 0.6)); c.fill(rrect(-w / 2, -h / 2, w, h, 4)); c.restore();
  const n = h > 40 ? 2 : 1, ph = h / n;
  for (let i = 0; i < n; i++) {
    const y = -h / 2 + i * ph, a = rand(w + i) * 4, b = rand(w + i + 5) * 4;
    shape(c, `M${-w / 2 - a},${y + 1} L${w / 2 + b},${y + 0.5} L${w / 2 + b - 3},${y + ph * 0.5} L${w / 2 + b},${y + ph - 0.6} L${-w / 2 - a},${y + ph - 0.6} L${-w / 2 - a + 3},${y + ph * 0.5}Z`, wood, { rim: 1.7, ink: 1.1, light: 0.6, dark: 0.34, grad: [y - ph * 0.3, y + ph * 1.6] });
    for (let k = 0; k < 3; k++) line(c, `M${-w / 2 + 8 + rand(k + i * 3) * 16},${y + ph * (0.24 + k * 0.26)} q${w * 0.3},${(rand(k + i) - 0.5) * 4} ${w * (0.5 + rand(k + w) * 0.3)},0`, dim(wood, 0.35), 0.7, 0.35);
  }
  for (const x of [-w / 2 + 6, w / 2 - 6]) for (let i = 0; i < n; i++) { c.fillStyle = css(0x4a3a3c); c.fill(oval(x, -h / 2 + ph * (i + 0.5), 1.8)); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill(oval(x - 0.5, -h / 2 + ph * (i + 0.5) - 0.6, 0.6)); }
}

/** 記録を読む書見台。左上から描く */
export function lectern(c: Ctx) {
  c.translate(24, 49);
  shape(c, rrect(-14, -4, 28, 5, 2), 0x6d4a30, { rim: 1.2 });
  shape(c, 'M-4,-26 L4,-26 L6,-3 L-6,-3Z', 0x855c3a, { rim: 1.4 });
  shape(c, 'M-18,-30 L18,-34 L20,-27 L-16,-23Z', 0x855c3a, { rim: 1.3 });
  shape(c, 'M1,-33.6 C-5,-38 -12,-36 -17,-33 L-15.4,-27.4 C-10,-30 -4,-31 1.6,-28Z', 0xf6e9cc, { rim: 1, ink: 0.7 });
  shape(c, 'M1,-33.6 C6,-39 13,-39 18.4,-36.6 L19.6,-31 C14,-32.6 7,-32 1.6,-28Z', 0xf6e9cc, { rim: 1, ink: 0.7 });
  line(c, 'M-13,-32 q5,-2 11,0 M-12.4,-30 q5,-2 11,0 M4.6,-33.6 q5,-2.6 11,-1.4 M5,-31.6 q5,-2.4 11,-1.4', 0x8a7458, 0.7, 0.8);
}

/** 炉のそばの石に立てかけられた、最初の剣 */
export function altar(c: Ctx) {
  c.translate(30, 80);
  shape(c, rrect(-22, -7, 44, 8, 2), 0x807a78, { rim: 1.8 });
  c.save(); c.translate(0, -56); c.rotate(Math.PI / 2); c.scale(1.06, 1.06); chibiSword(c, BLADE.tongue); c.restore();
  shape(c, 'M-17,-16 C-10,-19 -5,-14 0,-16 C6,-19 11,-14 17,-16 L18,-6 L-18,-6Z', 0x928b88, { rim: 2 });
  glow(c, 0, -16, 13, 0xffd070, 0.7, 5);
}
