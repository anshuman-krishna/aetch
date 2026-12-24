import type { Pixels } from '@/stencil/lines';
import { after, pace, remarks } from '@/tryon/age';
import { blur } from '@/tryon/blur';
import { compose, resize } from '@/tryon/compose';
import { sizes, toInk, trim } from '@/tryon/ink';
import { fromLight, toLight } from '@/tryon/light';
import { Skin, type Limb } from '@/tryon/limb';
import { readSurface } from '@/tryon/paint';
import { practice, practiceLimb, tones } from '@/tryon/practice';
import { byLine, byTape, guess, known, tape } from '@/tryon/ruler';

type Colour = [number, number, number, number?];

function picture(width: number, height: number, at: (x: number, y: number) => Colour): Pixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [r, g, b, a = 255] = at(x, y);
      data[i++] = r;
      data[i++] = g;
      data[i++] = b;
      data[i++] = a;
    }
  return { width, height, data };
}

const WHITE: Colour = [255, 255, 255];
const BLACK: Colour = [0, 0, 0];
const SKIN: Colour = [200, 150, 120];
const fresh = after(0, {});

/** Flat skin, half a millimetre to the pixel. */
const flat: Limb = {
  from: { x: 100, y: 0 },
  bend: { x: 100, y: 100 },
  to: { x: 100, y: 200 },
  radii: [90, 90, 90],
  roundness: 0,
  tilt: 0,
  mmPerPx: 0.5,
};
const middle = { along: 50, angle: 0, width: 40, turn: 0, mirrored: false };
const pixel = ({ width, data }: Pixels, x: number, y: number) => [
  ...data.slice((y * width + x) * 4, (y * width + x) * 4 + 3),
];
const same = (a: Pixels, b: Pixels) => Buffer.from(a.data).equals(Buffer.from(b.data));
const put = (drawing: Pixels, skin: Pixels, limb = flat, placed = middle, look = fresh) =>
  compose(readSurface(skin), sizes(toInk(drawing)), limb, placed, look);

const plainSkin = picture(200, 200, () => SKIN);
const blackSquare = picture(120, 120, () => BLACK);

describe('paper', () => {
  test('white paper leaves the photo exactly as it was', () => {
    const paper = picture(120, 120, () => WHITE);
    expect(same(put(paper, plainSkin), plainSkin)).toBe(true);
  });

  test('so does see-through', () => {
    const nothing = picture(120, 120, () => [0, 0, 0, 0]);
    expect(same(put(nothing, plainSkin), plainSkin)).toBe(true);
  });

  test('and a sheet photographed in warm, uneven light with grain', () => {
    const sheet = picture(240, 240, (x, y) => {
      const lamp = 0.68 + 0.27 * (x / 240) + ((x * 7 + y * 13) % 5) * 0.006;
      const line = Math.abs(x - y) < 6;
      return line ? [30, 28, 26] : [250 * lamp, 241 * lamp, 222 * lamp];
    });
    const { through } = toInk(sheet);
    const at = (x: number, y: number) => through[(y * 240 + x) * 3];
    for (const [x, y] of [
      [20, 200],
      [120, 20],
      [230, 120],
      [60, 130],
    ])
      expect(at(x, y)).toBe(1);
    expect(at(120, 120)).toBeLessThan(0.05);
  });
});

describe('the width of a drawing', () => {
  test('is the width of its ink, whatever paper there is round it', () => {
    const inFrame = (x: number, y: number) => x >= 40 && x < 100 && y >= 10 && y < 150;
    const { pixels, ink } = trim(picture(200, 180, (x, y) => (inFrame(x, y) ? BLACK : WHITE)));
    expect([pixels.width, pixels.height]).toEqual([60, 140]);
    expect([ink.width, ink.height]).toEqual([60, 140]);
    expect(pixel(pixels, 0, 0)).toEqual(BLACK);
    expect(pixel(pixels, 59, 139)).toEqual(BLACK);
    expect(Math.max(...ink.through)).toBeLessThan(0.05);
  });

  test('does not grow with a speck of dust in the corner', () => {
    const { pixels } = trim(
      picture(200, 180, (x, y) =>
        (x === 3 && y === 3) || (x >= 50 && x < 90 && y >= 50 && y < 90) ? BLACK : WHITE,
      ),
    );
    expect([pixels.width, pixels.height]).toEqual([40, 40]);
  });

  test('an empty sheet stays a sheet', () => {
    expect(trim(picture(30, 20, () => WHITE)).pixels).toMatchObject({ width: 30, height: 20 });
  });
});

describe('ink in skin', () => {
  test('black is dark, but never blacker than skin over it allows', () => {
    const [r, g, b] = pixel(put(blackSquare, plainSkin), 100, 100);
    expect(r).toBeLessThan(60);
    expect(Math.min(r, g, b)).toBeGreaterThan(8);
  });

  test('light and shade of the skin stay visible through it', () => {
    const shaded = picture(200, 200, (_, y) => (y < 100 ? SKIN : [100, 75, 60]));
    const done = put(blackSquare, shaded);
    const [lit, dim] = [pixel(done, 100, 80), pixel(done, 100, 120)];
    const ratio = (of: number[], to: number[]) => toLight[of[0]] / toLight[to[0]];
    expect(ratio(lit, dim)).toBeGreaterThan(3);
  });

  test('a colour takes on the skin it is in', () => {
    const red = picture(120, 120, () => [200, 20, 30]);
    const dark = picture(200, 200, () => [90, 58, 40]);
    const [onLight, onDark] = [
      pixel(put(red, plainSkin), 100, 100),
      pixel(put(red, dark), 100, 100),
    ];
    expect(onDark[0]).toBeLessThan(onLight[0]);
    expect(onDark[0]).toBeGreaterThan(onDark[1] * 1.5);
  });

  test('a square of 40 mm is 80 pixels wide where a pixel is half a millimetre, without gaps', () => {
    const done = put(blackSquare, plainSkin);
    const inked = (x: number, y: number) => pixel(done, x, y)[0] < 100;
    let across = 0;
    let down = 0;
    for (let i = 0; i < 200; i++) {
      across += inked(i, 100) ? 1 : 0;
      down += inked(100, i) ? 1 : 0;
    }
    expect(across).toBeGreaterThanOrEqual(79);
    expect(across).toBeLessThanOrEqual(81);
    expect(down).toBeGreaterThanOrEqual(79);
    expect(down).toBeLessThanOrEqual(81);
    let gaps = 0;
    for (let y = 65; y < 135; y++) for (let x = 65; x < 135; x++) gaps += inked(x, y) ? 0 : 1;
    expect(gaps).toBe(0);
  });

  test('it is not mirrored', () => {
    const leftHalf = picture(120, 120, (x) => (x < 60 ? BLACK : WHITE));
    const done = put(leftHalf, plainSkin);
    expect(pixel(done, 75, 100)[0]).toBeLessThan(60);
    expect(pixel(done, 125, 100)).toEqual(SKIN);
  });

  test('what goes round the back does not show up in front', () => {
    const arm = { ...flat, roundness: 1, radii: [40, 40, 40] as [number, number, number] };
    const band = picture(300, 60, (x) => (x > 140 && x < 160 ? WHITE : BLACK));
    // all the way round: 2 pi times 20 mm. the white gap in the middle faces us
    const done = put(band, plainSkin, arm, { ...middle, width: 125 });
    expect(pixel(done, 100, 100)).toEqual(SKIN);
    expect(pixel(done, 75, 100)[0]).toBeLessThan(60);
    // beside the arm nothing changes
    expect(pixel(done, 50, 100)).toEqual(SKIN);
  });

  test('a bigger copy of the photo gives the same picture, only sharper', () => {
    const small = pixel(put(blackSquare, plainSkin), 100, 100);
    const twice = picture(400, 400, () => SKIN);
    const big = put(blackSquare, twice, resize(flat, 2), middle);
    expect(pixel(big, 200, 200)).toEqual(small);
    expect(pixel(big, 200 - 85, 200)).toEqual(SKIN);
    expect(pixel(big, 200 - 75, 200)[0]).toBeLessThan(60);
  });
});

describe('years', () => {
  const lines = picture(240, 240, (x) => (x % 24 < 4 ? BLACK : WHITE));
  const contrast = (years: number) => {
    const done = put(lines, plainSkin, flat, middle, after(years, { styles: ['FINE_LINE'] }));
    const row = Array.from({ length: 60 }, (_, i) => pixel(done, 70 + i, 100)[0]);
    return Math.max(...row) - Math.min(...row);
  };

  test('lines get softer and paler every year', () => {
    const [now, soon, later] = [contrast(0), contrast(3), contrast(20)];
    expect(now).toBeGreaterThan(soon);
    expect(soon).toBeGreaterThan(later);
    expect(later).toBeGreaterThan(20);
  });

  test('a fine line on a finger goes sooner than bold work on a back', () => {
    const finger = pace({ placement: 'FINGER', styles: ['FINE_LINE'], palette: 'COLOUR' });
    const back = pace({ placement: 'BACK', styles: ['TRADITIONAL'] });
    expect(finger).toBeGreaterThan(back * 3);
    expect(remarks({ placement: 'FINGER', styles: ['FINE_LINE'], palette: 'COLOUR' })).toHaveLength(
      4,
    );
    expect(remarks({ placement: 'BACK', styles: ['TRADITIONAL'] })).toEqual([]);
  });

  test('today it is as it was drawn', () => {
    expect(after(0, { styles: ['WATERCOLOR'] })).toMatchObject({ spread: 0, dull: 0 });
  });
});

describe('measuring', () => {
  test('a card on the photo gives the scale', () => {
    const scale = byLine({ x: 10, y: 10 }, { x: 10 + 171.2, y: 10 }, known.card.mm);
    expect(scale).toBeCloseTo(0.5, 6);
  });

  test('a tape measure round the arm does too, and agrees with itself', () => {
    const arm = { ...flat, roundness: 0.8, radii: [50, 45, 40] as [number, number, number] };
    const scaled = { ...arm, mmPerPx: byTape(arm, 260) };
    expect(tape(scaled)).toBeCloseTo(260, 6);
    expect(tape({ ...arm, roundness: 1, mmPerPx: 0.5 })).toBeCloseTo(2 * Math.PI * 45 * 0.5, 6);
  });

  test('without measuring it assumes a usual width', () => {
    expect(guess(flat, 90) * 180).toBeCloseTo(90, 6);
  });
});

describe('the practice limbs', () => {
  test('are where their shape says they are, in every tone', () => {
    for (const shape of ['arm', 'leg'] as const) {
      const limb = practiceLimb(shape, 80, 100);
      const { x, y } = new Skin(limb).spine(0.5);
      for (const tone of tones) {
        const drawn = practice(shape, tone, 80, 100);
        const [r, g, b] = pixel(drawn, Math.round(x), Math.round(y));
        expect(r).toBeGreaterThan(g);
        expect(g).toBeGreaterThan(b);
        const corner = pixel(drawn, 4, 4);
        expect(Math.max(...corner) - Math.min(...corner)).toBeLessThan(12);
      }
    }
  });

  test('have a real size: an arm is about 26 cm round', () => {
    expect(tape(practiceLimb('arm'))).toBeGreaterThan(220);
    expect(tape(practiceLimb('arm'))).toBeLessThan(270);
    expect(new Skin(practiceLimb('leg')).length).toBeCloseTo(372, 0);
  });

  test('come out the same every time', () => {
    const [once, again] = [0, 0].map(() => practice('arm', tones[1], 80, 100));
    expect(same(once, again)).toBe(true);
  });
});

test('blurring moves nothing and loses nothing', () => {
  const dot = new Float32Array(31 * 31);
  dot[15 * 31 + 15] = 1;
  blur(dot, 31, 31, 3);
  const sum = dot.reduce((a, b) => a + b);
  expect(sum).toBeCloseTo(1, 4);
  expect(Math.max(...dot)).toBe(dot[15 * 31 + 15]);
  expect(dot[15 * 31 + 12]).toBeCloseTo(dot[15 * 31 + 18], 6);
  const even = new Float32Array(20 * 20).fill(0.7);
  blur(even, 20, 20, 5);
  for (const v of even) expect(v).toBeCloseTo(0.7, 5);
});

test('light and back is the same number', () => {
  for (let i = 0; i < 256; i++) expect(Math.abs(fromLight(toLight[i]) - i)).toBeLessThanOrEqual(1);
});
