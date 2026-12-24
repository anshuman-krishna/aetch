import {
  along,
  beside,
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
  poly,
  put,
  random,
  RED,
  repeat,
  shape,
  type P,
} from './kit';

const degrees = (dx: number, dy: number) => (Math.atan2(dy, dx) * 180) / Math.PI;

/** The bands are 2400 long, so they go all the way round and meet themselves. */
export const barbedWire = () =>
  flash(2400, 420, () => {
    const strand = (phase: number) =>
      curve(
        Array.from({ length: 49 }, (_, i): P => [
          i * 50,
          210 + Math.sin((i * 50 * Math.PI) / 200 + phase) * 30,
        ]),
      );
    const barb = (x: number) =>
      [
        line(
          `M${x - 34} 210C${x - 34} 150 ${x - 8} 150 ${x - 8} 210C${x - 8} 270 ${x + 18} 270 ${x + 18} 210C${x + 18} 160 ${x + 40} 160 ${x + 40} 210`,
          17,
        ),
        fill(
          poly([
            [x - 40, 196],
            [x - 84, 48],
            [x - 16, 172],
          ]),
        ),
        fill(
          poly([
            [x + 44, 224],
            [x + 88, 372],
            [x + 20, 248],
          ]),
        ),
        fill(
          poly([
            [x + 32, 184],
            [x + 92, 66],
            [x + 50, 206],
          ]),
        ),
        fill(
          poly([
            [x - 28, 236],
            [x - 90, 354],
            [x - 46, 214],
          ]),
        ),
      ].join('');
    return [
      line(strand(0), 17),
      line(strand(Math.PI), 34, PAPER),
      line(strand(Math.PI), 17),
      repeat(6, (i) => barb(200 + i * 400)),
    ].join('');
  });

export const waveBand = () =>
  flash(2400, 700, (clip) => {
    const scale = (x: number, y: number, dark: boolean) =>
      dark
        ? shape(circle(x, y, 100), INK, 7) +
          [76, 52, 28].map((r) => line(circle(x, y, r), 6, PAPER)).join('')
        : shape(circle(x, y, 100), PAPER, 7) +
          [76, 52].map((r) => line(circle(x, y, r), 7)).join('') +
          fill(circle(x, y, 28));
    const next = random(8);
    const rows = repeat(9, (row) =>
      repeat(14, (col) =>
        scale(col * 200 + (row % 2 ? 100 : 0) - 100, 100 + row * 74, next() < 0.24),
      ),
    );
    const edge = 'M0 60H2400V640H0Z';
    return (
      clip(edge, rows) +
      fill('M0 26H2400V60H0ZM0 640H2400V674H0Z') +
      line('M0 8H2400M0 692H2400', 9)
    );
  });

/** Blades that overtake each other, with a sliver of skin left where they cross. */
export const thornBand = () =>
  flash(2400, 620, () => {
    const spine: P[] = [
      [-60, 420],
      [90, 250],
      [260, 170],
      [430, 230],
      [560, 360],
      [720, 450],
      [900, 400],
      [1000, 250],
    ];
    const blade = body(spine, (t) => 4 + 58 * Math.sin(Math.PI * t) ** 1.3, 0, 1, 40);
    const thorn = (t: number, side: number, long: number) => {
      const at = (u: number, k: number) => beside(spine, u, k * side);
      const [a, tip, c] = [at(t - 0.055, 20), at(t + 0.07, long), at(t + 0.05, 20)];
      const [b1, b2] = [at(t - 0.01, long * 0.5), at(t + 0.05, long * 0.5)];
      return `M${a}Q${b1} ${tip}Q${b2} ${c}Z`;
    };
    const marks = [
      blade,
      thorn(0.24, 1, 168),
      thorn(0.42, 1, 150),
      thorn(0.56, -1, 158),
      thorn(0.76, -1, 150),
      thorn(0.36, -1, 128),
      thorn(0.66, 1, 124),
    ];
    const one = marks.map((d) => line(d, 22, PAPER)).join('') + marks.map((d) => fill(d)).join('');
    // the first and last pieces run over the edge, so the ends meet when it is wrapped
    return repeat(
      8,
      (i) =>
        `<g transform="matrix(1 0 0 ${i % 2 ? -1 : 1} ${(i - 1) * 400} ${i % 2 ? 620 : 0})">${one}</g>`,
    );
  });

export const koi = () =>
  flash(900, 1420, (clip) => {
    const spine: P[] = [
      [600, 1130],
      [520, 980],
      [400, 830],
      [370, 640],
      [450, 460],
      [520, 300],
      [480, 170],
    ];
    const radius = (t: number) => {
      const snout = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2));
      return (122 * Math.sin((t * 0.8 + 0.06) * Math.PI) ** 0.72 + 8) * snout;
    };
    const skin = body(spine, radius, 0, 1, 90);
    const fan = (long: number, wide: number, rays: number) => {
      const d = `M0 0C${-wide * 0.4} ${-long * 0.3} ${-wide} ${-long * 0.7} ${-wide * 0.9} ${-long}Q${-wide * 0.3} ${-long * 0.86} 0 ${-long * 1.02}Q${wide * 0.4} ${-long * 0.84} ${wide * 0.8} ${-long * 0.9}C${wide} ${-long * 0.5} ${wide * 0.4} ${-long * 0.2} 0 0Z`;
      return (
        shape(d, PAPER, 9) +
        clip(
          d,
          repeat(rays, (i) =>
            line(
              `M0 0Q${(i / (rays - 1) - 0.5) * wide * 1.2} ${-long * 0.5} ${(i / (rays - 1) - 0.5) * wide * 2} ${-long * 1.04}`,
              5,
            ),
          ) +
            pepper({
              box: [-wide, -long, 2 * wide, long],
              size: 6,
              tone: (_, y) => 1 + y / (long * 0.42),
            }),
        )
      );
    };
    const at = (t: number, side: number, turn: number, d: string) => {
      const { x, y, dx, dy } = along(spine, t);
      return put(d, x + dy * side, y - dx * side, degrees(dx, dy) + turn);
    };
    const scales = repeat(22, (row) => {
      const t = 0.05 + row * 0.034;
      const { x, y, dx, dy } = along(spine, t);
      const r = radius(t);
      const count = Math.max(2, Math.round(r / 17));
      return put(
        repeat(count * 2 + 1, (k) =>
          line(`M-20 ${(k - count) * 36 + (row % 2 ? 18 : 0) - 18}q34 18 0 36`, 5),
        ),
        x,
        y,
        degrees(dx, dy),
      );
    });
    const patch = (t: number, side: number, r: number) => {
      const { x, y, dx, dy } = along(spine, t);
      const next = random(Math.round(r));
      return fill(
        curve(
          Array.from({ length: 11 }, (_, i): P => {
            const a = (i / 11) * Math.PI * 2;
            const k = r * (0.76 + next() * 0.42);
            return [x + dy * side + Math.cos(a) * k, y - dx * side + Math.sin(a) * k];
          }),
          true,
        ),
        RED,
      );
    };
    const ripple = (x: number, y: number, r: number) =>
      line(
        `M${x - r} ${y}A${r} ${r * 0.34} 0 0 1 ${x + r * 0.5} ${y - r * 0.3}M${x - r * 0.66} ${y + 4}A${r * 0.66} ${r * 0.22} 0 0 1 ${x + r * 0.3} ${y - r * 0.18}`,
        6,
      );
    return [
      ripple(190, 330, 130),
      ripple(730, 700, 120),
      ripple(260, 1120, 130),
      at(0.02, 0, -128, fan(230, 74, 7)),
      at(0.02, 0, -52, fan(230, 74, 7)),
      at(0.72, 100, -10, fan(190, 78, 7)),
      at(0.72, -100, 190, fan(190, 78, 7)),
      at(0.4, 96, -38, fan(110, 44, 5)),
      at(0.4, -96, 218, fan(110, 44, 5)),
      shape(skin, PAPER, 12),
      clip(
        skin,
        [
          patch(0.2, 40, 84),
          patch(0.44, -44, 104),
          patch(0.62, 60, 74),
          patch(0.93, 0, 80),
          scales,
          pepper({
            box: [240, 160, 480, 1000],
            size: 6,
            tone: (x, y) => {
              const t = Math.max(0, Math.min(1, (1130 - y) / 960));
              const { x: sx, dy } = along(spine, t);
              return (Math.abs((x - sx) * dy) - radius(t) * 0.56) / (radius(t) * 0.55);
            },
          }),
        ].join(''),
      ),
      line(skin, 12),
      at(
        0.55,
        0,
        -90,
        shape('M-16 90C-46 0 -40 -90 0 -150C40 -90 46 0 16 90Z', PAPER, 9) +
          line('M0 80V-130M-14 60Q-26 -30 -8 -110M14 60Q26 -30 8 -110', 5),
      ),
      at(
        0.86,
        0,
        0,
        fill(circle(24, -66, 13)) +
          fill(circle(24, 66, 13)) +
          line('M-48 -92Q0 0 -48 92', 8) +
          line('M96 -44Q150 -84 186 -50M96 44Q150 84 186 50', 7),
      ),
    ].join('');
  });

export const lotus = () =>
  flash(1200, 950, (clip) => {
    const petal = (w: number, h: number) =>
      `M0 0C${-w} ${-h * 0.2} ${-w * 0.92} ${-h * 0.72} 0 ${-h}C${w * 0.92} ${-h * 0.72} ${w} ${-h * 0.2} 0 0Z`;
    const one = (w: number, h: number, seed: number, colour = PAPER) => {
      const d = petal(w, h);
      return [
        shape(d, colour, 10),
        clip(
          d,
          pepper({ box: [-w, -h, 2 * w, h], size: 6, seed, tone: (x, y) => 1.1 + y / (h * 0.5) }) +
            pepper({
              box: [-w, -h, 2 * w, h],
              size: 6,
              seed: seed + 9,
              tone: (_, y) => (-y - h * 0.74) / (h * 0.26),
            }) +
            line(
              `M0 -10V${-h * 0.8}M0 -20Q${-w * 0.4} ${-h * 0.4} ${-w * 0.2} ${-h * 0.76}M0 -20Q${w * 0.4} ${-h * 0.4} ${w * 0.2} ${-h * 0.76}`,
              4,
            ),
        ),
        line(d, 10),
      ].join('');
    };
    const pair = (turn: number, x: number, y: number, w: number, h: number, seed: number) =>
      both(put(one(w, h, seed), 600 + x, 690 + y, turn), 600);
    return [
      line(
        'M120 780Q360 720 600 760T1080 780M200 850Q420 800 640 830T1000 850M340 910Q560 880 860 910',
        8,
      ),
      pair(46, 20, -20, 104, 460, 2),
      pair(24, 10, -20, 112, 520, 3),
      put(one(120, 560, 4), 600, 680),
      pair(70, 40, 0, 100, 440, 5),
      pair(36, 34, 20, 104, 380, 6),
      put(one(116, 380, 7), 600, 710),
      pair(94, 60, 40, 84, 380, 8),
      pair(62, 40, 40, 90, 290, 9),
      both(put(one(80, 210, 10), 610, 740, 26), 600),
      fill(ellipse(600, 742, 50, 14)),
      repeat(5, (i) => fill(circle(560 + i * 20, 90 - Math.abs(i - 2) * -16, 7), GOLD)),
    ].join('');
  });

export const paperCrane = () =>
  flash(1200, 950, (clip) => {
    const facets: [P[], string | number][] = [
      [
        [
          [470, 80],
          [530, 570],
          [640, 520],
        ],
        0.6,
      ],
      [
        [
          [470, 80],
          [640, 520],
          [720, 570],
        ],
        0.25,
      ],
      [
        [
          [250, 250],
          [410, 612],
          [462, 602],
        ],
        0.75,
      ],
      [
        [
          [250, 250],
          [462, 602],
          [530, 562],
        ],
        PAPER,
      ],
      [
        [
          [250, 250],
          [100, 352],
          [290, 334],
        ],
        RED,
      ],
      [
        [
          [1080, 220],
          [690, 560],
          [752, 604],
        ],
        PAPER,
      ],
      [
        [
          [1080, 220],
          [752, 604],
          [806, 616],
        ],
        0.75,
      ],
      [
        [
          [410, 612],
          [500, 578],
          [620, 640],
          [604, 850],
        ],
        0.12,
      ],
      [
        [
          [620, 640],
          [740, 588],
          [806, 616],
          [604, 850],
        ],
        0.5,
      ],
      [
        [
          [760, 50],
          [500, 578],
          [620, 640],
        ],
        PAPER,
      ],
      [
        [
          [760, 50],
          [620, 640],
          [740, 588],
        ],
        0.3,
      ],
    ];
    return facets
      .map(([points, tone], i) => {
        const d = poly(points);
        return typeof tone === 'string'
          ? shape(d, tone, 8)
          : shape(d, PAPER, 8) +
              clip(
                d,
                pepper({ box: [90, 40, 1000, 820], size: 6, seed: i + 3, tone: () => tone }),
              ) +
              line(d, 8);
      })
      .join('');
  });
