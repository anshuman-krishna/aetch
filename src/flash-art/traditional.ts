import {
  along,
  around,
  beside,
  BLUE,
  body,
  both,
  circle,
  curve,
  ellipse,
  fill,
  flash,
  GOLD,
  GREEN,
  line,
  PAPER,
  pepper,
  polar,
  put,
  RED,
  repeat,
  shape,
  type P,
} from './kit';

/** A leaf growing upwards from 0,0, black down one side. */
export function leaf(
  clip: (d: string, inside: string) => string,
  long = 260,
  wide = 85,
  colour = GREEN,
  width = 10,
) {
  const d = `M0 0C${-wide} ${-long * 0.25} ${-wide} ${-long * 0.7} 0 ${-long}C${wide} ${-long * 0.7} ${wide} ${-long * 0.25} 0 0Z`;
  const veins = repeat(4, (i) => {
    const y = -long * (0.2 + i * 0.17);
    return line(
      `M0 ${y}L${-wide * 0.55} ${y - wide * 0.45}M0 ${y}L${wide * 0.55} ${y - wide * 0.45}`,
      width * 0.45,
    );
  });
  return (
    shape(d, colour, width) +
    clip(
      d,
      pepper({
        box: [0, -long, wide, long],
        size: 6,
        tone: (x, y) => 1.15 - x / (wide * 0.8) + (y + long * 0.5) / (long * 3),
      }),
    ) +
    clip(d, line(`M0 0Q${wide * 0.12} ${-long / 2} 0 ${-long * 0.86}`, width * 0.7) + veins) +
    line(d, width)
  );
}

/** Three rings of petals and a curl in the middle, origin at the centre. */
export function roseHead(clip: (d: string, inside: string) => string, colour = RED) {
  const petal = (r: number, w: number, seed: number) => {
    const d = curve(
      [
        [0, 0],
        [-w * 0.75, -r * 0.35],
        [-w, -r * 0.78],
        [-w * 0.5, -r * 1.02],
        [0, -r * 0.95],
        [w * 0.5, -r * 1.03],
        [w, -r * 0.78],
        [w * 0.75, -r * 0.35],
      ],
      true,
    );
    const lip = curve([
      [-w * 0.97, -r * 0.76],
      [-w * 0.45, -r * 0.86],
      [0, -r * 0.8],
      [w * 0.45, -r * 0.87],
      [w * 0.97, -r * 0.76],
    ]);
    return (
      shape(d, colour, 11) +
      clip(
        d,
        pepper({
          box: [-w, -r, 2 * w, r],
          size: 6.5,
          seed,
          tone: (x, y) => 1.5 + y / (r * 0.52) + (Math.abs(x) / w) * 0.25,
        }),
      ) +
      line(lip, 7)
    );
  };
  const curl: P[] = Array.from({ length: 26 }, (_, i) => polar(0, 0, 6 + i * 2.3, i * 37));
  return (
    around(5, 0, 0, (i) => petal(285, 175, i + 1), 12) +
    around(5, 0, 0, (i) => petal(205, 128, i + 11), 48) +
    around(4, 0, 0, (i) => petal(132, 92, i + 21), 20) +
    shape(circle(0, 0, 66), colour, 10) +
    line(curve(curl), 9)
  );
}

export const rose = () =>
  flash(1000, 1150, (clip) =>
    [
      line('M500 560C520 760 470 900 520 1110', 26),
      line('M500 560C520 760 470 900 520 1110', 8, GREEN),
      put(leaf(clip, 330, 105), 496, 860, -62),
      put(leaf(clip, 300, 98), 500, 950, 58),
      put(leaf(clip, 230, 85), 330, 640, -118),
      put(leaf(clip, 230, 85), 690, 620, 112),
      put(roseHead(clip), 500, 400),
    ].join(''),
  );

export const dagger = () =>
  flash(760, 1450, (clip) => {
    const blade = 'M308 500L316 1130L380 1370L444 1130L452 500Z';
    const guard =
      'M380 440C300 440 250 470 190 430C150 404 104 430 116 476C126 512 170 512 200 506C260 494 320 540 380 540C440 540 500 494 560 506C590 512 634 512 644 476C656 430 610 404 570 430C510 470 460 440 380 440Z';
    const drop = 'M0 0C-26 46 -34 62 -34 82A34 34 0 0 0 34 82C34 62 26 46 0 0Z';
    return [
      shape(blade, PAPER, 13),
      clip(
        blade,
        pepper({
          box: [380, 500, 80, 880],
          size: 7,
          tone: (x, y) => 1.05 - (x - 380) / 85 - (y - 500) / 1500,
        }) + fill('M380 500H452V640L380 760Z'),
      ),
      line('M380 540V1290', 8),
      shape(guard, GOLD, 13),
      clip(guard, pepper({ box: [100, 470, 560, 80], size: 7, tone: (_, y) => (y - 478) / 60 })),
      shape('M330 236H430L418 446H342Z', RED, 13),
      clip(
        'M330 236H430L418 446H342Z',
        pepper({ box: [380, 236, 50, 210], size: 7, tone: (x) => (x - 372) / 44 }),
      ),
      repeat(5, (i) => line(`M${333 + i * 2} ${276 + i * 36}L${427 - i * 2} ${256 + i * 36}`, 8)),
      shape(circle(380, 186, 58), GOLD, 13),
      shape(circle(380, 186, 26), RED, 9),
      put(shape(drop, RED, 9), 380, 1376, 0, 0.42),
      put(shape(drop, RED, 9), 300, 1210, 0, 0.5),
      put(shape(drop, RED, 9), 470, 1262, 0, 0.36),
    ].join('');
  });

export const swallow = () =>
  flash(1200, 1130, (clip) => {
    const wing =
      'M36 -150C120 -250 260 -300 392 -236C470 -198 540 -120 596 24C540 -10 512 -8 494 10C472 -26 440 -34 416 -10C388 -44 352 -46 330 -14C298 -44 262 -38 246 0C206 -26 172 -18 156 26C120 10 70 30 40 90Z';
    const tail = 'M4 170C30 260 60 360 176 520C120 470 70 420 40 380C24 340 10 300 0 262Z';
    const trunk =
      'M0 -330C46 -330 74 -290 72 -240C100 -140 78 60 30 200Q0 250 -30 200C-78 60 -100 -140 -72 -240C-74 -290 -46 -330 0 -330Z';
    const half = [
      shape(tail, BLUE, 12),
      shape(wing, BLUE, 12),
      clip(
        wing,
        pepper({
          box: [30, -310, 580, 420],
          size: 7,
          tone: (x, y) => 1.1 - Math.hypot(x - 40, (y + 60) * 1.25) / 330,
        }) + fill('M36 -150C120 -250 260 -300 392 -236C300 -236 160 -200 60 -60Z'),
      ),
      line(
        'M150 20C170 -40 210 -84 268 -112M244 -4C262 -56 300 -92 350 -110M330 -18C346 -60 376 -88 420 -100M416 -14C426 -46 450 -66 484 -72',
        8,
      ),
    ].join('');
    const bird = [
      both(half),
      shape(trunk, BLUE, 12),
      clip(
        trunk,
        pepper({
          box: [-90, -330, 180, 560],
          size: 7,
          tone: (x, y) => Math.abs(x) / 90 - 0.12 + (y + 60) / 700,
        }),
      ),
      shape(
        'M-46 -262C-30 -212 30 -212 46 -262C40 -312 24 -326 0 -326C-24 -326 -40 -312 -46 -262Z',
        RED,
        9,
      ),
      fill('M-20 -324L0 -392L20 -324Z'),
      both(fill(circle(34, -282, 9))),
    ].join('');
    return put(bird, 610, 520, 24);
  });

export const anchor = () =>
  flash(1000, 1300, (clip) => {
    const rope: P[] = [
      [640, 150],
      [430, 250],
      [370, 380],
      [600, 500],
      [660, 640],
      [420, 760],
      [350, 900],
      [560, 1010],
      [700, 1180],
    ];
    const strand = (from: number, to: number) => {
      const twist = repeat(Math.round((to - from) * 62), (i) => {
        const t = from + i / 62;
        const [a, b] = [beside(rope, t, 24), beside(rope, t + 0.012, -24)];
        return line(`M${a[0]} ${a[1]}L${b[0]} ${b[1]}`, 6);
      });
      const d = body(rope, () => 27, from, to, 30);
      return shape(d, GOLD, 11) + clip(d, twist);
    };
    const arm =
      'M500 1130C620 1130 744 1060 790 910L712 936L850 760L904 976L850 930C800 1110 650 1230 500 1230Z';
    const iron = `M462 330H538V1140H462Z`;
    return [
      strand(0.02, 0.2),
      strand(0.44, 0.58),
      strand(0.8, 0.95),
      both(
        shape(arm, PAPER, 14) +
          clip(
            arm,
            pepper({
              box: [490, 760, 420, 480],
              size: 7,
              tone: (x, y) => (y - 1150) / 80 + (x - 700) / 420,
            }),
          ),
        500,
      ),
      shape(iron, PAPER, 14),
      clip(
        iron,
        fill('M508 330H540V1140H508Z') +
          pepper({ box: [462, 330, 50, 810], size: 7, tone: (x) => (x - 474) / 40 }),
      ),
      line('M462 1184Q500 1194 538 1184', 1),
      shape(
        'M280 380C280 340 330 346 350 352H650C670 346 720 340 720 380C720 424 670 414 650 408H350C330 414 280 424 280 380Z',
        RED,
        14,
      ),
      line(circle(500, 236, 74), 62),
      line(circle(500, 236, 74), 34, PAPER),
      strand(0.19, 0.45),
      strand(0.57, 0.81),
    ].join('');
  });

export const heartLock = () =>
  flash(1000, 1380, (clip) => {
    const heart =
      'M500 1050C250 860 130 730 130 560C130 430 220 350 330 350C410 350 470 396 500 460C530 396 590 350 670 350C780 350 870 430 870 560C870 730 750 860 500 1050Z';
    const key = [
      line(circle(0, -80, 54), 34),
      line(circle(0, -80, 54), 12, GOLD),
      shape('M-13 -30H13V230H-13Z', GOLD, 9),
      shape('M13 130H66V166H42V186H66V222H13Z', GOLD, 9),
    ].join('');
    return [
      line('M290 420V270C290 60 710 60 710 270V420', 78),
      line('M290 420V270C290 60 710 60 710 270V420', 50, PAPER),
      line('M306 420V270C306 90 694 90 694 270V420', 9),
      shape(heart, RED, 16),
      clip(
        heart,
        pepper({
          box: [130, 340, 740, 720],
          size: 8,
          tone: (x, y) => (Math.hypot(x - 440, y - 560) - 230) / 260,
        }) + line('M212 560C212 480 250 430 316 422', 20, PAPER),
      ),
      shape(ellipse(500, 640, 92, 108), GOLD, 12),
      fill('M500 580a34 34 0 0 1 18 63l20 74h-76l20 -74a34 34 0 0 1 18 -63Z'),
      line('M500 1050C500 1120 640 1100 660 1040', 7),
      put(key, 706, 1090, -24),
    ].join('');
  });

export const lighthouse = () =>
  flash(900, 1400, (clip) => {
    const tower = 'M340 470H560L620 1130H280Z';
    const ray = (turn: number, long: number) =>
      put(fill(`M96 -10L${long} -44V44L96 10Z`, GOLD), 450, 340, turn);
    const rock =
      'M110 1190C170 1090 250 1120 290 1080C360 1100 520 1096 610 1080C660 1120 740 1090 800 1190Z';
    const wave = (y: number, shift: number) =>
      line(`M${40 + shift} ${y}${repeat(4, () => 'q48 -62 100 0t100 0')}`, 12, BLUE);
    return [
      ...[-150, -178, -206].map((turn, i) => ray(turn, i === 1 ? 420 : 380)),
      ...[-30, -2, 26].map((turn, i) => ray(turn, i === 1 ? 420 : 380)),
      shape(tower, PAPER, 14),
      clip(
        tower,
        [0, 2, 4]
          .map((i) =>
            fill(
              `M250 ${490 + i * 140}L650 ${560 + i * 140}V${700 + i * 140}L250 ${630 + i * 140}Z`,
              RED,
            ),
          )
          .join('') +
          pepper({
            box: [440, 470, 190, 670],
            size: 8,
            tone: (x, y) => (x - 470 - (y - 470) * 0.05) / 120,
          }),
      ),
      line('M340 470L280 1130M560 470L620 1130', 14),
      shape('M300 420H600V474H300Z', PAPER, 13),
      repeat(6, (i) => line(`M${330 + i * 48} 392V420`, 8)),
      line('M310 390H590', 10),
      shape('M366 262H534V416H366Z', GOLD, 13),
      line('M422 262V416M478 262V416', 8),
      shape('M330 262C370 180 420 150 450 150C480 150 530 180 570 262Z', RED, 13),
      clip(
        'M330 262C370 180 420 150 450 150C480 150 530 180 570 262Z',
        pepper({ box: [450, 150, 120, 112], size: 7, tone: (x) => (x - 450) / 90 }),
      ),
      fill(circle(450, 128, 20)),
      line('M450 128V80', 9),
      fill('M424 1010H476V1110H424ZM424 1012A26 30 0 0 1 476 1012Z'),
      fill('M438 780H462V834H438ZM432 610H456V660H432Z'),
      shape(rock, PAPER, 13),
      clip(
        rock,
        pepper({
          box: [110, 1080, 700, 115],
          size: 8,
          tone: (x, y) => 0.35 + (y - 1120) / 90 + Math.sin(x / 37) * 0.35,
        }),
      ),
      wave(1238, 0),
      wave(1294, 34),
      wave(1350, -6),
    ].join('');
  });

export const candle = () =>
  flash(700, 1250, (clip) => {
    const wax =
      'M230 520C230 486 270 500 280 470C292 440 340 460 350 470C372 440 420 450 430 480C444 506 470 490 470 530V640C470 690 452 690 450 640C446 600 430 610 428 660L430 960H270L268 740C266 700 248 700 248 740C246 790 226 780 228 740Z';
    const flame =
      'M350 80C300 190 254 236 254 318C254 390 300 428 350 428C400 428 446 390 446 318C446 236 400 190 350 80Z';
    const dish = 'M120 960H580C590 1040 520 1090 350 1090C180 1090 110 1040 120 960Z';
    return [
      around(14, 350, 300, (i) => line(`M350 ${i % 2 ? 40 : 62}V${i % 2 ? 100 : 92}`, 10, GOLD), 0),
      shape(flame, GOLD, 13),
      shape(
        'M350 210C322 270 306 296 306 340C306 378 326 396 350 396C374 396 394 378 394 340C394 296 378 270 350 210Z',
        RED,
        9,
      ),
      line('M350 372V470', 13),
      shape(wax, PAPER, 14),
      clip(
        wax,
        pepper({
          box: [340, 460, 140, 510],
          size: 8,
          tone: (x, y) => (x - 356) / 90 + (y - 700) / 900,
        }),
      ),
      line('M284 560V620M300 690V840', 8),
      shape(dish, GOLD, 14),
      clip(
        dish,
        pepper({
          box: [110, 960, 480, 140],
          size: 8,
          tone: (x, y) => (y - 1000) / 70 + (x - 420) / 260,
        }),
      ),
      line('M150 1000H540', 8),
      line('M574 990C680 960 690 1080 560 1050', 30),
      line('M574 990C680 960 690 1080 560 1050', 9, GOLD),
      shape('M210 1090H490L520 1150H180Z', GOLD, 13),
    ].join('');
  });

export const horseshoe = () =>
  flash(1000, 1150, (clip) => {
    const spine: P[] = [
      [262, 1010],
      [180, 760],
      [190, 470],
      [320, 240],
      [500, 170],
      [680, 240],
      [810, 470],
      [820, 760],
      [738, 1010],
    ];
    const iron = body(spine, (t) => 84 - 26 * Math.abs(t - 0.5));
    const nail = (t: number) => {
      const { x, y, dx, dy } = along(spine, t);
      return put(fill('M-26 -11H26V11H-26Z'), x, y, (Math.atan2(dy, dx) * 180) / Math.PI);
    };
    const flower = (x: number, y: number, scale: number) => put(roseHead(clip), x, y, 0, scale);
    return [
      shape(iron, PAPER, 14),
      clip(
        iron,
        pepper({
          box: [90, 80, 820, 960],
          size: 8,
          tone: (x, y) => (Math.hypot(x - 500, (y - 600) * 0.92) - 300) / 130,
        }),
      ),
      line(curve(spine.map((_, i) => beside(spine, i / 8, 0))), 9),
      ...[0.12, 0.22, 0.32, 0.42, 0.58, 0.68, 0.78, 0.88].map(nail),
      put(leaf(clip, 260, 84), 420, 930, -70),
      put(leaf(clip, 260, 84), 580, 930, 70),
      put(leaf(clip, 220, 78), 500, 780, 0),
      flower(500, 890, 0.62),
    ].join('');
  });
