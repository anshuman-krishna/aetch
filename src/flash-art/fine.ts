import {
  along,
  around,
  body,
  both,
  circle,
  curve,
  ellipse,
  fill,
  flash,
  GOLD,
  INK,
  line,
  PAPER,
  pepper,
  polar,
  put,
  random,
  RED,
  repeat,
  shape,
  type P,
} from './kit';

const degrees = (dx: number, dy: number) => (Math.atan2(dy, dx) * 180) / Math.PI;

export const oliveBranch = () =>
  flash(700, 1300, () => {
    const stem: P[] = [
      [250, 1240],
      [300, 1000],
      [390, 760],
      [380, 480],
      [440, 240],
      [520, 90],
    ];
    const leaves = repeat(17, (i) => {
      const t = 0.14 + i * 0.051;
      const { x, y, dx, dy } = along(stem, t);
      const long = 210 - Math.abs(i - 6) * 9;
      const d = `M0 0C${long * 0.25} ${-long * 0.2} ${long * 0.75} ${-long * 0.17} ${long} 0C${long * 0.7} ${long * 0.13} ${long * 0.25} ${long * 0.12} 0 0Z`;
      const hatch = repeat(9, (k) =>
        line(
          `M${long * (0.16 + k * 0.08)} ${-long * 0.02}l${long * 0.05} ${-long * (0.075 - Math.abs(k - 3) * 0.008)}`,
          3,
        ),
      );
      return put(
        shape(d, PAPER, 5) + line(`M0 0Q${long * 0.5} ${-long * 0.05} ${long * 0.92} 0`, 4) + hatch,
        x,
        y,
        degrees(dx, dy) + (i % 2 ? -42 : 40),
      );
    });
    const olive = (t: number, side: number) => {
      const { x, y, dx, dy } = along(stem, t);
      return put(
        line('M0 0Q30 10 44 34', 5) +
          shape(ellipse(52, 66, 26, 36), PAPER, 5) +
          line('M40 50Q36 70 46 88', 4),
        x,
        y,
        degrees(dx, dy) + side,
      );
    };
    return [line(curve(stem), 7), olive(0.3, 40), olive(0.52, -130), olive(0.7, 30), leaves].join(
      '',
    );
  });

export const poppy = () =>
  flash(800, 1350, () => {
    const petal = (w: number, h: number) =>
      curve(
        [
          [0, 0],
          [-w, -h * 0.4],
          [-w * 0.96, -h * 0.92],
          [-w * 0.3, -h * 1.06],
          [w * 0.34, -h],
          [w, -h * 0.86],
          [w * 0.98, -h * 0.36],
        ],
        true,
      );
    const folds = (w: number, h: number) =>
      repeat(9, (i) => {
        const a = (i - 4) / 4.6;
        return line(
          `M${a * w * 0.28} ${-h * 0.2}Q${a * w * 0.72} ${-h * 0.5} ${a * w * 0.9} ${-h * (0.74 - Math.abs(a) * 0.1)}`,
          3,
        );
      });
    const bloom = [
      put(shape(petal(170, 250), PAPER, 6) + folds(170, 250), 0, 0, -12),
      put(shape(petal(190, 220), PAPER, 6) + folds(190, 220), 0, 0, 78),
      put(shape(petal(190, 220), PAPER, 6) + folds(190, 220), 0, 0, -96),
      put(shape(petal(180, 190), PAPER, 6) + folds(180, 190), 0, 10, 176),
      around(
        30,
        0,
        0,
        (i) => line(`M0 -36V${-74 - (i % 3) * 12}`, 3.5) + fill(circle(0, -80 - (i % 3) * 12, 6)),
      ),
      shape(circle(0, 0, 36), PAPER, 6),
      around(8, 0, 0, () => line('M0 -8V-32', 4)),
    ].join('');
    const bud =
      shape('M0 0C-52 -30 -56 -110 0 -150C56 -110 52 -30 0 0Z', PAPER, 6) +
      line(
        'M0 -8C-14 -60 -10 -110 0 -148M-24 -18C-36 -60 -30 -100 -10 -138M24 -18C36 -60 30 -100 10 -138',
        3,
      );
    const frond = (long: number) =>
      repeat(6, (i) => {
        const y = -long * (0.14 + i * 0.14);
        const reach = 74 - i * 8;
        return line(
          `M0 ${y}q${reach * 0.5} -8 ${reach} -40M0 ${y}q${-reach * 0.5} -8 ${-reach} -40`,
          5,
        );
      }) + line(`M0 0V${-long}`, 5);
    return [
      line(
        'M392 430C400 700 350 960 404 1310M388 760C430 640 560 600 602 470M380 1000C330 900 250 880 190 760',
        6,
      ),
      put(bloom, 390, 330, 6),
      put(bud, 604, 478, 16),
      put(bud, 188, 766, -24, 0.86),
      put(frond(290), 392, 1230, 40),
      put(frond(250), 372, 1120, -48),
    ].join('');
  });

export const bee = () =>
  flash(1000, 850, (clip) => {
    const wing =
      'M16 -70C120 -230 300 -300 410 -250C450 -200 380 -110 250 -70C160 -46 70 -40 16 -56Z';
    const hind = 'M18 -44C120 -40 230 -40 300 10C310 60 230 80 150 50C90 30 40 0 18 -20Z';
    const tail =
      'M0 -30C92 -30 112 60 92 150C74 240 34 300 0 330C-34 300 -74 240 -92 150C-112 60 -92 -30 0 -30Z';
    const next = random(12);
    const fluff = (cx: number, cy: number, r: number, n: number) =>
      repeat(n, () => {
        const a = next() * 360;
        const [x, y] = polar(cx, cy, r * (0.35 + next() * 0.65), a);
        const [x2, y2] = polar(cx, cy, r * (0.35 + next() * 0.65) + 26, a + 6);
        return line(`M${x} ${y}L${x2} ${y2}`, 4);
      });
    return put(
      [
        both(
          shape(wing, PAPER, 6) +
            shape(hind, PAPER, 6) +
            line(
              'M20 -62C140 -150 260 -210 396 -236M110 -116C180 -120 260 -110 330 -120M210 -176C240 -150 262 -120 270 -84M40 -34C130 -20 210 0 280 34',
              4,
            ),
        ),
        both(line('M40 20L130 70L150 130M44 60L120 130L120 190M54 -100L110 -150', 7)),
        shape(tail, PAPER, 7),
        clip(
          tail,
          repeat(4, (i) =>
            fill(
              `M-120 ${20 + i * 74}Q0 ${56 + i * 74} 120 ${20 + i * 74}V${56 + i * 74}Q0 ${96 + i * 74} -120 ${56 + i * 74}Z`,
            ),
          ) + pepper({ box: [-110, -30, 220, 360], size: 5, tone: (x) => (Math.abs(x) - 30) / 80 }),
        ),
        shape(circle(0, -72, 74), PAPER, 6),
        fluff(0, -72, 62, 150),
        shape(ellipse(0, -166, 50, 40), INK, 6),
        both(line('M18 -200Q40 -250 84 -262', 6) + shape(ellipse(36, -170, 15, 22), PAPER, 4)),
      ].join(''),
      500,
      420,
    );
  });

export const whale = () =>
  flash(1400, 900, (clip) => {
    const skin =
      'M120 470C150 330 330 250 560 260C800 270 960 380 1090 420C1130 380 1150 300 1220 240C1220 300 1240 330 1300 340C1240 380 1200 420 1190 470C1170 520 1120 530 1070 510C960 560 860 640 700 660C480 690 300 650 190 590C140 560 116 520 120 470Z';
    const belly =
      'M120 470C150 330 330 250 560 260C800 270 960 380 1090 420L1070 510C880 470 700 500 560 540C420 580 250 540 120 470Z';
    return [
      shape(skin, PAPER, 6),
      clip(
        skin,
        clip(
          belly,
          pepper({ box: [100, 240, 1200, 340], size: 5, tone: (x, y) => 1.25 - (y - 250) / 260 }),
        ) +
          repeat(12, (i) =>
            line(
              `M${150 + i * 4} ${520 + i * 12}C${300 + i * 8} ${590 + i * 9} ${430 + i * 14} ${610 + i * 7} ${560 + i * 18} ${556 + i * 9}`,
              3.5,
            ),
          ) +
          pepper({ box: [1060, 230, 250, 300], size: 5, seed: 4, tone: () => 0.8 }),
      ),
      line(skin, 6),
      line('M120 470C250 540 420 580 560 540', 6),
      fill(ellipse(330, 486, 13, 10)),
      line('M300 462Q334 446 366 470', 4),
      shape('M520 560C560 640 620 730 740 770C740 690 700 610 640 556Z', PAPER, 6),
      line('M560 590Q620 680 700 730M600 580Q650 640 710 700', 3.5),
      shape('M850 336C890 290 930 280 960 296C940 320 940 350 950 374Z', PAPER, 6),
      repeat(5, (i) =>
        line(
          `M${430 + i * 12} 236C${420 + i * 14} ${170 - i * 8} ${360 + i * 40} ${120 + Math.abs(i - 2) * 20} ${330 + i * 55} ${160 + Math.abs(i - 2) * 18}`,
          4,
        ),
      ),
      repeat(3, (i) => line(`M${170 + i * 180} ${760 + i * 36}q60 -26 120 0t120 0t120 0t120 0`, 4)),
    ].join('');
  });

export const mushrooms = () =>
  flash(950, 1150, (clip) => {
    const cap = (w: number, h: number) =>
      `M${-w} 0C${-w} ${-h * 0.9} ${-w * 0.45} ${-h * 1.2} 0 ${-h * 1.2}C${w * 0.45} ${-h * 1.2} ${w} ${-h * 0.9} ${w} 0C${w * 0.6} ${h * 0.22} ${-w * 0.6} ${h * 0.22} ${-w} 0Z`;
    const one = (w: number, h: number, stalk: number, seed: number) => {
      const stem = `M${-w * 0.2} 0C${-w * 0.16} ${stalk * 0.5} ${-w * 0.3} ${stalk * 0.8} ${-w * 0.34} ${stalk}H${w * 0.34}C${w * 0.3} ${stalk * 0.8} ${w * 0.16} ${stalk * 0.5} ${w * 0.2} 0Z`;
      const spot = (x: number, y: number, r: number) =>
        shape(ellipse(x * w, y * h, r * w, r * w * 0.7), PAPER, 5);
      return [
        shape(stem, PAPER, 7),
        clip(
          stem,
          pepper({
            box: [-w * 0.4, 0, w * 0.8, stalk],
            size: 5,
            seed,
            tone: (x, y) => 0.9 - y / (stalk * 0.45) + (x / w) * 1.2,
          }),
        ),
        shape(
          `M${-w * 0.36} ${stalk * 0.3}Q0 ${stalk * 0.46} ${w * 0.36} ${stalk * 0.3}L${w * 0.2} ${stalk * 0.16}H${-w * 0.2}Z`,
          PAPER,
          6,
        ),
        shape(cap(w, h), RED, 8),
        clip(
          cap(w, h),
          pepper({
            box: [-w, -h * 1.2, 2 * w, h * 1.4],
            size: 6,
            seed: seed + 1,
            tone: (x, y) => (Math.hypot(x + w * 0.25, y * 1.1 + h * 0.7) - w * 0.62) / (w * 0.75),
          }),
        ),
        spot(-0.45, -0.5, 0.13) +
          spot(0.06, -0.82, 0.15) +
          spot(0.5, -0.42, 0.12) +
          spot(-0.1, -0.24, 0.09) +
          spot(-0.74, -0.18, 0.07) +
          spot(0.8, -0.1, 0.06),
      ].join('');
    };
    const blade = (x: number, lean: number, h: number) =>
      fill(
        `M${x - 9} 1040Q${x + lean * 0.3} ${1040 - h * 0.6} ${x + lean} ${1040 - h}Q${x + lean * 0.5} ${1040 - h * 0.4} ${x + 9} 1040Z`,
      );
    return [
      put(one(150, 130, 330, 3), 710, 700, 10),
      put(one(250, 230, 520, 5), 420, 520, -3),
      put(one(100, 86, 200, 8), 180, 850, -12),
      [
        [90, -50, 120],
        [130, 20, 150],
        [300, -30, 130],
        [330, 26, 170],
        [560, 40, 150],
        [600, -34, 190],
        [820, 40, 160],
        [860, 10, 110],
      ]
        .map(([x, lean, h]) => blade(x, lean, h))
        .join(''),
      line('M60 1044Q470 1010 890 1044', 8),
    ].join('');
  });

/** A loose brush ring: many dry strokes that lift off towards the end. */
export const ring = () =>
  flash(1000, 1000, () => {
    const next = random(21);
    const start = -64;
    const hairs = repeat(64, (i) => {
      const at = (i - 31.5) / 31.5;
      const radius = 350 + at * 62;
      const sweep = 338 - Math.abs(at) ** 2 * 60 - next() * 70;
      const spine = Array.from({ length: 28 }, (_, k): P => {
        const a = start + (sweep * k) / 27;
        return polar(500, 500, radius + Math.sin((a * Math.PI) / 90) * 14 + (next() - 0.5) * 3, a);
      });
      return fill(
        body(
          spine,
          (t) => 5.4 * Math.min(1, t * 14 + 0.3) * Math.min(1, (1 - t) * 3.2 + 0.06),
          0,
          1,
          54,
        ),
      );
    });
    const drops = repeat(16, () => {
      const [x, y] = polar(500, 500, 400 + next() * 80, start - 24 + next() * 50);
      return fill(circle(x, y, 2 + next() * 9));
    });
    return hairs + drops;
  });

export const looseBlooms = () =>
  flash(900, 1200, () => {
    const next = random(33);
    const blot = (x: number, y: number, r: number, colour: string) => {
      const edge = Array.from({ length: 16 }, (_, i) =>
        polar(x, y, r * (0.78 + next() * 0.4), i * 22.5),
      );
      return `<path d="${curve(edge, true)}" fill="${colour}" opacity="0.5"/><path d="${curve(
        edge.map(([a, b]): P => [x + (a - x) * 0.7 + 14, y + (b - y) * 0.7 - 10]),
        true,
      )}" fill="${colour}" opacity="0.45"/>`;
    };
    const daisy = (r: number) =>
      around(9, 0, 0, (i) =>
        line(
          `M0 ${-r * 0.24}C${-r * 0.24} ${-r * 0.6} ${-r * 0.16} ${-r * (0.96 + (i % 3) * 0.05)} 0 ${-r}C${r * 0.2} ${-r * 0.9} ${r * 0.22} ${-r * 0.55} 0 ${-r * 0.24}`,
          5,
        ),
      ) +
      line(circle(0, 0, r * 0.2), 5) +
      around(7, 0, 0, () => fill(circle(0, -r * 0.09, 4)));
    return [
      blot(350, 330, 220, '#d9475d'),
      blot(600, 470, 180, '#e79a3a'),
      blot(430, 600, 150, '#4a7fb5'),
      blot(560, 880, 110, '#5f9d74'),
      blot(300, 860, 90, '#5f9d74'),
      line(
        'M370 380C400 640 440 860 430 1150M590 520C570 760 480 900 436 1080M440 640C450 760 440 900 432 1000',
        5,
      ),
      put(daisy(190), 370, 330, 8),
      put(daisy(140), 600, 480, -14),
      put(daisy(96), 436, 610, 20),
      line(
        'M436 960C520 930 580 890 620 800C540 810 460 870 436 960M430 1020C360 990 290 930 250 830C330 850 410 920 430 1020',
        5,
      ),
      repeat(14, () =>
        fill(
          circle(150 + next() * 620, 120 + next() * 600, 3 + next() * 5),
          ['#d9475d', GOLD, '#4a7fb5'][Math.floor(next() * 3)],
        ),
      ),
    ].join('');
  });
