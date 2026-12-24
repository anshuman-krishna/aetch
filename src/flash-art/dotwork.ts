import {
  around,
  both,
  circle,
  curve,
  ellipse,
  fill,
  flash,
  INK,
  line,
  PAPER,
  pepper,
  polar,
  poly,
  random,
  repeat,
  shape,
  type P,
} from './kit';

export const mandala = () =>
  flash(1100, 1100, (clip) => {
    const c = 550;
    const petal = (r0: number, r1: number, w: number) => {
      const m = (r0 + r1) / 2;
      return `M${c} ${c - r0}C${c - w} ${c - m * 0.94} ${c - w * 0.8} ${c - r1 * 0.94} ${c} ${c - r1}C${c + w * 0.8} ${c - r1 * 0.94} ${c + w} ${c - m * 0.94} ${c} ${c - r0}Z`;
    };
    const dotted = (r0: number, r1: number, w: number, seed: number) => {
      const d = petal(r0, r1, w);
      return (
        shape(d, PAPER, 6) +
        clip(
          d,
          pepper({
            box: [c - w, c - r1, 2 * w, r1 - r0],
            size: 5,
            seed,
            tone: (x, y) => 1.2 - (c - r0 - y) / ((r1 - r0) * 0.62),
          }),
        )
      );
    };
    return [
      line(circle(c, c, 512), 5),
      around(72, c, c, () => fill(circle(c, c - 496, 5))),
      around(24, c, c, () => dotted(382, 480, 44, 2)),
      line(circle(c, c, 386), 8),
      around(12, c, c, () => dotted(210, 380, 88, 5) + shape(petal(230, 312, 34), PAPER, 5), 15),
      around(12, c, c, () => dotted(190, 340, 60, 8)),
      around(12, c, c, () => fill(petal(200, 268, 20))),
      shape(circle(c, c, 200), PAPER, 8),
      around(36, c, c, () => line(`M${c} ${c - 178}V${c - 194}`, 5)),
      around(8, c, c, () => dotted(60, 172, 58, 11)),
      around(8, c, c, () => fill(petal(66, 118, 18)), 22.5),
      shape(circle(c, c, 60), INK, 6),
      around(8, c, c, () => fill(petal(12, 50, 14), PAPER)),
    ].join('');
  });

export const planet = () =>
  flash(1100, 950, (clip) => {
    const [cx, cy, r] = [550, 470, 250];
    const ball = circle(cx, cy, r);
    const tilt = (inside: string) => `<g transform="rotate(-18 ${cx} ${cy})">${inside}</g>`;
    const arc = (rx: number, ry: number, front: boolean) =>
      `M${cx - rx} ${cy}A${rx} ${ry} 0 0 ${front ? 0 : 1} ${cx + rx} ${cy}`;
    const rings = (front: boolean) =>
      tilt(
        `<path d="${arc(470, 96, front)}L${cx + 330} ${cy}A330 62 0 0 ${front ? 1 : 0} ${cx - 330} ${cy}Z" fill="${PAPER}" stroke="${INK}" stroke-width="8"/>` +
          line(arc(430, 84, front), 5) +
          line(arc(400, 78, front), 14) +
          line(arc(366, 70, front), 5),
      );
    const next = random(5);
    return [
      rings(false),
      shape(ball, PAPER, 9),
      clip(
        ball,
        [
          pepper({
            box: [cx - r, cy - r, 2 * r, 2 * r],
            size: 6,
            tone: (x, y) => (Math.hypot(x - cx + 90, y - cy + 100) - 130) / 250,
          }),
          tilt(
            [-150, -70, 40, 130]
              .map((y, i) =>
                line(`M${cx - r} ${cy + y}q${r} ${46 + i * 8} ${2 * r} 0`, i % 2 ? 5 : 9),
              )
              .join(''),
          ),
          shape(ellipse(cx + 70, cy + 96, 58, 34), PAPER, 6),
        ].join(''),
      ),
      line(ball, 9),
      rings(true),
      repeat(46, () => fill(circle(40 + next() * 1020, 30 + next() * 890, 2 + next() * 4))),
      ...[
        [150, 190, 44],
        [930, 770, 38],
        [880, 130, 26],
        [210, 760, 24],
      ].map(([x, y, s]) =>
        fill(
          poly(Array.from({ length: 8 }, (_, i) => polar(x, y, i % 2 ? s * 0.22 : s, i * 45 - 90))),
        ),
      ),
    ].join('');
  });

export const jellyfish = () =>
  flash(850, 1400, (clip) => {
    const bell =
      'M140 440C120 220 270 90 425 90C580 90 730 220 710 440C690 480 660 420 630 450C600 490 570 424 540 452C510 492 480 430 425 460C370 430 340 492 310 452C280 424 250 490 220 450C190 420 160 480 140 440Z';
    const arm = (x: number, lean: number, long: number, wide: number) => {
      const spine: P[] = Array.from({ length: 9 }, (_, i) => [
        x + lean * (i / 8) + Math.sin(i * 1.5 + x) * 26,
        440 + (long * i) / 8,
      ]);
      const left = spine.map(([a, b], i): P => [a - wide * (1 - i / 9) - (i % 2) * 16, b]);
      const right = spine
        .map(([a, b], i): P => [a + wide * (1 - i / 9) + (i % 2) * 16, b])
        .toReversed();
      return shape(curve([...left, ...right], true), PAPER, 6) + line(curve(spine), 4);
    };
    const thread = (x: number, lean: number, long: number, w: number) =>
      line(
        curve(
          Array.from({ length: 9 }, (_, i): P => [
            x + lean * (i / 8) ** 1.4 + Math.sin(i * 1.15 + x / 30) * (10 + i * 5),
            440 + (long * i) / 8,
          ]),
        ),
        w,
      );
    return [
      ...[
        [190, -120, 760, 5],
        [250, -60, 860, 4],
        [320, -70, 700, 4],
        [540, 60, 820, 4],
        [610, 90, 740, 5],
        [670, 130, 640, 4],
      ].map(([x, l, h, w]) => thread(x, l, h, w)),
      arm(350, -50, 700, 26),
      arm(500, 60, 640, 26),
      arm(425, 10, 820, 32),
      shape(bell, PAPER, 9),
      clip(
        bell,
        [
          pepper({
            box: [120, 80, 610, 400],
            size: 6,
            tone: (x, y) => (Math.hypot(x - 360, (y - 230) * 1.1) - 90) / 260,
          }),
          ...[-150, -84, 0, 84, 150].map((x) =>
            line(`M425 110Q${425 + x * 1.2} 220 ${425 + x * 1.55} 440`, 5),
          ),
          repeat(4, (i) =>
            shape(ellipse(425 + (i - 1.5) * 92, 300 + Math.abs(i - 1.5) * 16, 32, 44), PAPER, 6),
          ),
        ].join(''),
      ),
      line(bell, 9),
    ].join('');
  });

export const watchfulEye = () =>
  flash(1100, 1050, (clip) => {
    const lid =
      'M190 560C330 390 460 330 550 330C640 330 770 390 910 560C770 690 650 740 550 740C450 740 330 690 190 560Z';
    const [x, y] = [550, 536];
    return [
      around(48, x, y, (i) =>
        line(
          `M${x} ${y - (i % 2 ? 420 : 400)}V${y - (i % 4 === 0 ? 510 : i % 2 ? 450 : 476)}`,
          i % 2 ? 5 : 8,
        ),
      ),
      shape('M550 60L1040 900H60Z', PAPER, 11),
      line('M550 122L984 868H116Z', 5),
      clip(
        'M550 122L984 868H116Z',
        pepper({
          box: [110, 110, 880, 770],
          size: 6,
          tone: (a, b) => (Math.hypot((a - x) * 0.8, (b - y) * 1.3) - 260) / 230,
        }),
      ),
      shape(lid, PAPER, 11),
      clip(
        lid,
        [
          pepper({ box: [190, 320, 720, 430], size: 5, tone: (_, b) => 0.9 - (b - 330) / 130 }),
          shape(circle(x, y, 168), PAPER, 9),
          around(60, x, y, (i) => line(`M${x} ${y - 160}V${y - (i % 3 ? 112 : 92)}`, 5)),
          around(40, x, y, (i) => line(`M${x} ${y - 74}V${y - (i % 2 ? 92 : 104)}`, 4)),
          fill(circle(x, y, 74)),
          fill(circle(x + 34, y - 36, 20), PAPER),
        ].join(''),
      ),
      line(lid, 11),
      line('M190 500C330 350 450 286 550 286C650 286 770 350 910 500', 7),
      both(line('M240 440L196 380M318 370L280 304M410 316L386 244M504 290L496 214', 8), 550),
    ].join('');
  });

/** Penrose's triangle: one bent bar, turned twice more. Corners are given as weights, so a turn is a shift. */
export const impossible = () =>
  flash(1000, 920, (clip) => {
    const n = 9;
    const corners = [
      polar(500, 590, 560, -90),
      polar(500, 590, 560, 30),
      polar(500, 590, 560, 150),
    ];
    const bent = [
      [n - 1, 1, 0],
      [1, n - 1, 0],
      [0, n - 1, 1],
      [n - 3, 2, 1],
      [2, 2, n - 4],
      [2, 1, n - 3],
    ];
    const bar = (turn: number) =>
      poly(
        bent.map((weights): P => {
          const at = (k: 0 | 1) =>
            weights.reduce((sum, w, i) => sum + (w * corners[(i + turn) % 3][k]) / n, 0);
          return [at(0), at(1)];
        }),
      );
    const dots = pepper({
      box: [0, 0, 1000, 920],
      size: 7,
      tone: (x, y) => 0.95 - (y - 60) / 900 - (x - 500) / 1400,
    });
    const hatch = repeat(70, (i) => line(`M0 ${i * 17}H1000`, 5));
    return [dots, hatch, fill('M0 0H1000V920H0Z')]
      .map(
        (inside, turn) =>
          shape(bar(turn), PAPER, 12) + clip(bar(turn), inside) + line(bar(turn), 12),
      )
      .join('');
  });

export const compass = () =>
  flash(1000, 1000, (clip) => {
    const c = 500;
    const point = (long: number, wide: number) =>
      shape(`M${c} ${c - long}L${c - wide} ${c - wide}L${c} ${c}Z`, PAPER, 7) +
      shape(`M${c} ${c - long}L${c + wide} ${c - wide}L${c} ${c}Z`, INK, 7);
    const band = `${circle(c, c, 330)}${circle(c, c, 250)}`;
    return [
      line(circle(c, c, 340), 10),
      around(72, c, c, (i) => line(`M${c} ${c - 326}V${c - (i % 6 ? 304 : 286)}`, i % 6 ? 4 : 8)),
      line(circle(c, c, 252), 7),
      clip(
        band,
        pepper({
          box: [160, 160, 680, 680],
          size: 5,
          tone: (x, y) =>
            (Math.hypot(x - c, y - c) - 250) / 60 > 1.45
              ? 0
              : 0.9 - (Math.hypot(x - c, y - c) - 252) / 40,
        }),
      ),
      around(8, c, c, () => point(226, 34), 22.5),
      around(4, c, c, () => point(330, 54), 45),
      around(4, c, c, () => point(470, 74)),
      shape(circle(c, c, 40), PAPER, 9),
      fill(circle(c, c, 15)),
    ].join('');
  });

export const gears = () =>
  flash(1000, 1150, (clip) => {
    const cog = (x: number, y: number, r: number, teeth: number, seed: number, turn = 0) => {
      const pitch = 360 / teeth;
      const rim = Array.from({ length: teeth }, (_, i) =>
        [
          [-0.27, 0.84],
          [-0.14, 1],
          [0.14, 1],
          [0.27, 0.84],
        ].map(([at, k]) => polar(x, y, r * k, turn + (i + at) * pitch)),
      ).flat();
      const d = poly(rim);
      return [
        shape(d, PAPER, 10),
        clip(
          d,
          pepper({
            box: [x - r, y - r, 2 * r, 2 * r],
            size: 7,
            seed,
            tone: (a, b) => (a - x + b - y) / (r * 1.5) + 0.12,
          }),
        ),
        shape(circle(x, y, r * 0.62), PAPER, 8),
        clip(
          circle(x, y, r * 0.62),
          around(
            5,
            x,
            y,
            () => shape(`M${x - r * 0.075} ${y}V${y - r * 0.7}H${x + r * 0.075}V${y}Z`, INK, 4),
            turn,
          ),
        ),
        shape(circle(x, y, r * 0.2), PAPER, 8),
        fill(circle(x, y, r * 0.08)),
      ].join('');
    };
    const rod = (x: number, y0: number, y1: number) => {
      const d = `M${x - 34} ${y0}H${x + 34}V${y1}H${x - 34}Z`;
      return (
        shape(d, PAPER, 10) +
        clip(d, fill(`M${x + 4} ${y0}H${x + 20}V${y1}H${x + 4}Z`)) +
        repeat(3, (i) =>
          shape(
            `M${x - 48} ${y0 + 60 + i * 150}H${x + 48}V${y0 + 92 + i * 150}H${x - 48}Z`,
            PAPER,
            9,
          ),
        )
      );
    };
    return [
      rod(210, 60, 640),
      rod(800, 560, 1100),
      cog(620, 330, 262, 16, 2),
      cog(330, 730, 208, 13, 4, 9),
      cog(664, 760, 130, 9, 6, 4),
      cog(420, 1010, 92, 8, 8, 12),
    ].join('');
  });

export const fox = () =>
  flash(1000, 1000, (clip) => {
    const half: [P[], string | number][] = [
      [
        [
          [500, 330],
          [330, 250],
          [250, 40],
          [410, 170],
        ],
        INK,
      ],
      [
        [
          [250, 40],
          [330, 250],
          [150, 420],
          [170, 180],
        ],
        0.75,
      ],
      [
        [
          [330, 250],
          [500, 330],
          [420, 520],
          [150, 420],
        ],
        0.35,
      ],
      [
        [
          [500, 330],
          [500, 640],
          [420, 520],
        ],
        PAPER,
      ],
      [
        [
          [150, 420],
          [420, 520],
          [300, 640],
        ],
        INK,
      ],
      [
        [
          [150, 420],
          [300, 640],
          [330, 800],
          [90, 610],
        ],
        PAPER,
      ],
      [
        [
          [300, 640],
          [420, 520],
          [500, 640],
          [440, 860],
        ],
        0.18,
      ],
      [
        [
          [300, 640],
          [440, 860],
          [330, 800],
        ],
        0.6,
      ],
      [
        [
          [440, 860],
          [500, 640],
          [500, 930],
        ],
        0.4,
      ],
    ];
    const facets = half
      .map(([points, tone], i) => {
        const d = poly(points);
        return typeof tone === 'string'
          ? shape(d, tone, 8)
          : shape(d, PAPER, 8) +
              clip(d, pepper({ box: [80, 30, 430, 910], size: 6, seed: i + 2, tone: () => tone })) +
              line(d, 8);
      })
      .join('');
    return [
      both(facets, 500),
      both(
        shape(
          poly([
            [300, 560],
            [400, 548],
            [360, 596],
          ]),
          PAPER,
          6,
        ) + fill(circle(354, 566, 13)),
        500,
      ),
      shape(
        poly([
          [446, 850],
          [554, 850],
          [500, 930],
        ]),
        INK,
        8,
      ),
    ].join('');
  });
