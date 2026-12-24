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
  INK,
  line,
  PAPER,
  pepper,
  polar,
  poly,
  put,
  random,
  repeat,
  shape,
  type P,
} from './kit';

const degrees = (dx: number, dy: number) => (Math.atan2(dy, dx) * 180) / Math.PI;

export const moth = () =>
  flash(1300, 1100, (clip) => {
    const fore =
      'M22 -150C120 -330 330 -440 590 -400C560 -330 560 -250 520 -170C480 -60 380 0 250 30C150 50 60 30 24 -10Z';
    const hind =
      'M24 -20C120 40 260 30 360 20C420 90 410 190 350 260C320 330 270 360 220 330C180 400 130 380 110 320C70 280 30 180 20 90Z';
    const eye = (x: number, y: number, r: number) =>
      [
        shape(circle(x, y, r), PAPER, 9),
        fill(circle(x, y, r * 0.62)),
        fill(circle(x + r * 0.18, y - r * 0.2, r * 0.17), PAPER),
      ].join('');
    const trunk =
      'M0 -190C44 -190 60 -150 54 -100C66 -40 58 120 34 230Q0 330 -34 230C-58 120 -66 -40 -54 -100C-60 -150 -44 -190 0 -190Z';
    const feeler: P[] = [
      [14, -180],
      [60, -300],
      [130, -390],
      [220, -430],
    ];
    const half = [
      shape(hind, PAPER, 10),
      clip(
        hind,
        pepper({
          box: [0, -40, 430, 440],
          size: 6,
          tone: (x, y) => 1.2 - Math.hypot(x - 30, y - 90) / 250,
        }) +
          pepper({
            box: [0, -40, 430, 440],
            size: 6,
            seed: 9,
            tone: (x, y) => (Math.hypot(x - 60, y - 60) - 240) / 130,
          }),
      ),
      line('M40 20C160 90 280 90 372 74M60 60C140 160 250 210 330 236', 5),
      eye(236, 176, 44),
      shape(fore, PAPER, 10),
      clip(
        fore,
        [
          pepper({
            box: [0, -450, 620, 500],
            size: 6,
            tone: (x, y) => 1.3 - Math.hypot(x - 20, (y + 90) * 1.1) / 270,
          }),
          fill(
            'M600 -410C500 -390 470 -300 440 -210C410 -110 330 -40 230 40L330 60C470 20 560 -80 600 -200Z',
          ),
          line('M560 -392C500 -340 476 -260 450 -190C420 -100 340 -30 250 14', 12, PAPER),
          line(
            'M30 -130C180 -250 340 -330 500 -372M30 -100C180 -170 320 -210 452 -236M34 -60C160 -90 280 -90 396 -106',
            5,
          ),
        ].join(''),
      ),
      line(fore, 10),
      eye(330, -236, 56),
      line(curve(feeler), 8),
      repeat(11, (i) => {
        const { x, y, dx, dy } = along(feeler, 0.16 + i * 0.08);
        return put(
          line(`M0 0L-10 ${-44 + i * 2.4}M0 0L-10 ${44 - i * 2.4}`, 5),
          x,
          y,
          degrees(dx, dy),
        );
      }),
    ].join('');
    const next = random(4);
    return put(
      [
        both(half),
        shape(trunk, PAPER, 10),
        clip(
          trunk,
          repeat(230, () => {
            const [x, y] = [(next() - 0.5) * 120, -190 + next() * 480];
            return line(`M${x} ${y}q${x * 0.08} 16 ${x * 0.16} 30`, 5);
          }) +
            repeat(5, (i) =>
              fill(
                `M-70 ${20 + i * 48}Q0 ${52 + i * 48} 70 ${20 + i * 48}V${36 + i * 48}Q0 ${74 + i * 48} -70 ${36 + i * 48}Z`,
              ),
            ),
        ),
        line(trunk, 10),
        both(fill(circle(30, -174, 15))),
      ].join(''),
      650,
      600,
    );
  });

/** Draws a long animal over itself in pieces, so its loops cross properly. */
function coils(
  spine: P[],
  radius: (t: number) => number,
  pieces: number,
  inside: (from: number, to: number, edge: string) => string,
  skin = PAPER,
) {
  return repeat(pieces, (i) => {
    const [from, to] = [i / pieces, (i + 1) / pieces];
    const back = Math.max(0, from - 0.004);
    return (
      fill(body(spine, (t) => radius(t) + 6, from, to, 14)) +
      fill(
        body(spine, (t) => Math.max(0.1, radius(t) - 5), back, to, 14),
        skin,
      ) +
      inside(
        from,
        to,
        body(spine, (t) => Math.max(0.1, radius(t) - 5), back, to, 14),
      )
    );
  });
}

export const snake = () =>
  flash(1000, 1300, (clip) => {
    const spine: P[] = [
      [690, 1230],
      [560, 1190],
      [330, 1130],
      [180, 960],
      [300, 780],
      [560, 760],
      [800, 700],
      [840, 500],
      [660, 400],
      [420, 440],
      [260, 350],
      [280, 190],
      [430, 140],
    ];
    const radius = (t: number) =>
      62 * Math.min(1, (t + 0.02) * 4.2) * (1 - 0.32 * Math.max(0, t - 0.8) * 5);
    const skin = coils(spine, radius, 24, (from, to, edge) =>
      clip(
        edge,
        repeat(4, (k) => {
          const t = from + ((to - from) * (k + 0.5)) / 4;
          const r = radius(t);
          const [a, b, c] = [
            beside(spine, t - 0.004, r),
            beside(spine, t + 0.004, r * 0.12),
            beside(spine, t + 0.012, r),
          ];
          const [e, f] = [beside(spine, t, -r), beside(spine, t + 0.003, -r * 0.45)];
          return fill(poly([a, b, c])) + line(poly([e, f], false), 6);
        }),
      ),
    );
    const head =
      'M-20 -50C60 -86 130 -70 190 -24Q206 0 190 24C130 70 60 86 -20 50C-34 20 -34 -20 -20 -50Z';
    const next = random(3);
    return [
      skin,
      put(
        [
          line('M190 0H250L290 -26M250 0L290 26', 8, '#b8232e'),
          shape(head, PAPER, 12),
          clip(
            head,
            fill('M-40 -60H70L40 -20L80 0L40 20L70 60H-40Z') +
              repeat(26, () => fill(circle(80 + next() * 90, (next() - 0.5) * 90, 5))),
          ),
          line(head, 12),
          fill(ellipse(104, -34, 17, 11)),
          fill(ellipse(104, 34, 17, 11)),
          fill(circle(178, -10, 4)) + fill(circle(178, 10, 4)),
        ].join(''),
        430,
        140,
        -22,
      ),
    ].join('');
  });

export const skull = () =>
  flash(900, 1150, (clip) => {
    const bone =
      'M0 -430C210 -430 330 -290 330 -110C330 -10 300 50 276 96C270 150 250 170 206 180C196 250 190 300 170 350C120 392 60 400 0 400C-60 400 -120 392 -170 350C-190 300 -196 250 -206 180C-250 170 -270 150 -276 96C-300 50 -330 -10 -330 -110C-330 -290 -210 -430 0 -430Z';
    const socket = 'M56 -10C70 -84 160 -104 222 -66C256 -30 250 50 204 84C150 112 84 96 62 58Z';
    const tooth = (i: number, y: number, h: number) => {
      const x = 4 + i * 48;
      return shape(`M${x} ${y}C${x} ${y + h} ${x + 44} ${y + h} ${x + 44} ${y}Z`, PAPER, 8);
    };
    return put(
      [
        shape(bone, PAPER, 14),
        clip(
          bone,
          pepper({
            box: [-340, -440, 680, 860],
            size: 8,
            tone: (x, y) => (Math.hypot(x, (y + 90) * 0.86) - 215) / 175,
          }) +
            both(fill('M300 -40C270 20 262 90 276 180L340 120V-60Z')) +
            both(
              pepper({
                box: [30, -140, 230, 270],
                size: 8,
                seed: 5,
                tone: (x, y) => 1.25 - Math.hypot(x - 146, y - 6) / 118,
              }),
            ),
        ),
        both(fill(socket)),
        fill(
          'M0 76C26 90 52 150 46 176C30 196 14 176 0 170C-14 176 -30 196 -46 176C-52 150 -26 90 0 76Z',
        ),
        line('M-150 236Q0 262 150 236', 8),
        both(repeat(3, (i) => tooth(i, 230, 74 - i * 9) + tooth(i, 332, i * 8 - 60))),
        line('M-60 -420L-30 -340L-70 -290L-34 -230M-50 -318L-104 -300', 7),
        both(line('M196 180C220 150 240 130 270 110', 8)),
      ].join(''),
      450,
      580,
    );
  });

export const moonSprig = () =>
  flash(1000, 1150, () => {
    const crescent = 'M610 150A380 380 0 1 0 850 720A310 310 0 1 1 610 150Z';
    const stem: P[] = [
      [250, 1010],
      [420, 890],
      [560, 740],
      [640, 560],
      [680, 380],
    ];
    const sprig = repeat(13, (i) => {
      const t = 0.1 + i * 0.066;
      const { x, y, dx, dy } = along(stem, t);
      const long = 120 - Math.abs(i - 5) * 7;
      const blade = `M0 0C${long * 0.3} ${-long * 0.26} ${long * 0.8} ${-long * 0.2} ${long} 0C${long * 0.7} ${long * 0.16} ${long * 0.3} ${long * 0.14} 0 0Z`;
      return put(
        shape(blade, PAPER, 8) + line(`M0 0L${long * 0.72} ${-long * 0.03}`, 4),
        x,
        y,
        degrees(dx, dy) + (i % 2 ? -46 : 46),
      );
    });
    const star = (x: number, y: number, r: number) =>
      fill(
        poly(Array.from({ length: 8 }, (_, i) => polar(x, y, i % 2 ? r * 0.24 : r, i * 45 - 90))),
      );
    return [
      fill(crescent),
      line(curve(stem), 18, PAPER),
      line(curve(stem), 9),
      sprig,
      star(720, 230, 60),
      star(850, 400, 36),
      star(800, 560, 24),
      star(600, 330, 26),
      star(900, 250, 20),
    ].join('');
  });

export const stagBeetle = () =>
  flash(900, 1250, (clip) => {
    const jaw =
      'M40 -330C70 -400 130 -420 150 -500C158 -560 120 -600 70 -620C130 -626 200 -580 210 -500C214 -430 170 -380 130 -330C120 -310 100 -300 80 -296Z';
    const wing = 'M4 -90H190C214 60 200 250 130 380C90 440 40 460 4 464Z';
    const leg = (y: number, turn: number, long: number) =>
      put(
        line(`M0 0L${long * 0.5} -20L${long} 60L${long + 44} 50M${long} 60L${long + 34} 86`, 20) +
          line(`M${long * 0.2} -8l12 -26M${long * 0.36} -14l14 -26`, 7),
        170,
        y,
        turn,
      );
    const half = [
      leg(-190, -38, 180),
      leg(-20, 6, 200),
      leg(130, 38, 220),
      shape(jaw, INK, 10),
      line('M116 -400C160 -440 176 -480 166 -540', 7, PAPER),
      shape(wing, INK, 12),
      line(
        'M40 -60C52 120 50 280 34 400M80 -60C96 110 92 260 66 390M120 -60C140 90 134 230 100 360M158 -60C176 60 170 180 136 310',
        6,
        PAPER,
      ),
    ].join('');
    const chest =
      'M-196 -110C-226 -170 -200 -250 -130 -262H130C200 -250 226 -170 196 -110C120 -86 -120 -86 -196 -110Z';
    const head = 'M-120 -262C-146 -320 -90 -350 -40 -346H40C90 -350 146 -320 120 -262Z';
    return put(
      [
        both(half),
        shape(chest, PAPER, 13),
        clip(
          chest,
          pepper({
            box: [-230, -270, 460, 190],
            size: 7,
            tone: (x, y) => Math.abs(x) / 190 + (y + 200) / 260,
          }) + fill('M-14 -262H14V-90H-14Z'),
        ),
        shape(head, INK, 13),
        both(shape(circle(104, -296, 17), PAPER, 6) + fill(circle(106, -296, 7))),
        line('M0 -90V464', 8, PAPER),
      ].join(''),
      450,
      690,
    );
  });

export const range = () =>
  flash(1000, 1000, (clip) => {
    const ring = circle(500, 500, 420);
    const peaks: P[][] = [
      [
        [60, 760],
        [220, 520],
        [300, 600],
        [470, 300],
        [600, 520],
        [690, 430],
        [950, 800],
      ],
      [
        [40, 860],
        [190, 700],
        [330, 800],
        [520, 600],
        [700, 780],
        [820, 680],
        [980, 880],
      ],
    ];
    const pine = (x: number, y: number, s: number) =>
      put(
        fill('M0 -150L34 -84H16L52 -30H24L66 30H8V60H-8V30H-66L-24 -30H-52L-16 -84H-34Z'),
        x,
        y,
        0,
        s,
      );
    const [far, near] = peaks.map((points) => `${poly(points, false)}V1000H40Z`);
    return [
      clip(
        ring,
        [
          shape(circle(640, 330, 96), PAPER, 9),
          repeat(9, (i) =>
            line(
              `M80 ${170 + i * 34}H${i > 1 && i < 8 ? 530 - Math.abs(i - 4.6) * 8 : 920}`,
              i % 2 ? 4 : 7,
            ),
          ),
          shape(far, PAPER, 11),
          clip(
            far,
            fill('M470 300L520 520L450 620L540 760L430 900H980V800L690 430L640 560L600 520Z') +
              pepper({ box: [60, 300, 460, 620], size: 7, tone: (x, y) => 0.2 + (y - 480) / 420 }),
          ),
          shape(near, PAPER, 11),
          clip(
            near,
            fill('M520 600L560 740L500 800L570 1000H990L980 880L820 680L780 760L700 780Z') +
              pepper({
                box: [40, 600, 540, 400],
                size: 7,
                seed: 3,
                tone: (x, y) => 0.1 + (y - 740) / 260,
              }),
          ),
          pine(180, 850, 0.9),
          pine(262, 880, 1.15),
          pine(110, 890, 1.1),
          pine(350, 912, 0.8),
        ].join(''),
      ),
      line(ring, 14),
      line(circle(500, 500, 450), 5),
    ].join('');
  });
