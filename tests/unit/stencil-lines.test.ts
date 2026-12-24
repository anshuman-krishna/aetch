import { random } from '@/flash-art/kit';
import { distanceInside } from '@/stencil/distance';
import { dropSpecks, lineWork, type Pixels } from '@/stencil/lines';

function picture(
  width: number,
  height: number,
  colour: (x: number, y: number) => number[],
): Pixels {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [r, g, b, a = 255] = colour(x, y);
      data.set([r, g, b, a], (y * width + x) * 4);
    }
  return { width, height, data };
}

const white = [255, 255, 255];
const black = [20, 20, 24];
const inside = (x: number, y: number, [x0, y0, x1, y1]: number[]) =>
  x >= x0 && x < x1 && y >= y0 && y < y1;

test('distances match counting them out by hand', () => {
  const [w, h] = [23, 17];
  const next = random(2);
  const on = Uint8Array.from({ length: w * h }, () => (next() < 0.85 ? 1 : 0));
  const fast = distanceInside(on, w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let best = Infinity;
      for (let b = -1; b <= h; b++)
        for (let a = -1; a <= w; a++)
          if (a < 0 || b < 0 || a >= w || b >= h || !on[b * w + a])
            best = Math.min(best, Math.hypot(a - x, b - y));
      expect(fast[y * w + x]).toBeCloseTo(best, 4);
    }
});

describe('line work', () => {
  const at = (mask: { width: number; on: Uint8Array }, x: number, y: number) =>
    mask.on[y * mask.width + x];

  test('keeps a thin line and hollows out solid black', () => {
    const mask = lineWork(
      picture(120, 120, (x, y) =>
        inside(x, y, [10, 10, 14, 110]) || inside(x, y, [40, 40, 100, 100]) ? black : white,
      ),
      { pen: 3, widest: 10 },
    );
    expect(at(mask, 12, 60)).toBe(1);
    expect(at(mask, 41, 70)).toBe(1);
    expect(at(mask, 70, 70)).toBe(0);
    expect(at(mask, 30, 30)).toBe(0);
  });

  test('leaves a bold line whole instead of tracing both its sides', () => {
    const bold = picture(120, 120, (x) => (x >= 50 && x < 60 ? black : white));
    expect(at(lineWork(bold, { pen: 2, widest: 12 }), 55, 60)).toBe(1);
    expect(at(lineWork(bold, { pen: 2, widest: 6 }), 55, 60)).toBe(0);
    // also where it runs off the edge of the picture
    expect(at(lineWork(bold, { pen: 2, widest: 12 }), 55, 1)).toBe(1);
  });

  test('puts a line round colour that has none, and none where colour meets black', () => {
    const mask = lineWork(
      picture(120, 120, (x, y) => {
        if (inside(x, y, [20, 20, 60, 100])) return [221, 159, 47];
        if (inside(x, y, [60, 20, 64, 100])) return black;
        return white;
      }),
      { pen: 3, widest: 10 },
    );
    expect(at(mask, 20, 60)).toBe(1);
    expect(at(mask, 40, 60)).toBe(0);
    expect(at(mask, 57, 60)).toBe(0);
    expect(at(mask, 62, 60)).toBe(1);
  });

  test.each([
    ['red', [184, 35, 46]],
    ['green', [51, 112, 90]],
    ['blue', [51, 88, 138]],
  ])('finds black lines inside deep %s', (_, colour) => {
    const mask = lineWork(
      picture(120, 120, (x, y) => {
        if (!inside(x, y, [10, 10, 110, 110])) return white;
        return x >= 58 && x < 62 ? black : colour;
      }),
      { pen: 3, widest: 10 },
    );
    expect(at(mask, 60, 60)).toBe(1);
    expect(at(mask, 40, 60)).toBe(0);
  });

  test('does not mistake a shadow over the paper for ink', () => {
    // paper that falls from bright to a third as bright across the sheet
    const mask = lineWork(
      picture(240, 160, (x, y) => {
        const glow = 1 - (x / 240) * 0.62;
        const base = x % 40 > 18 && x % 40 < 22 && y > 20 ? 30 : 245;
        return [base * glow, base * glow, base * glow];
      }),
      { pen: 3, widest: 10 },
    );
    expect(at(mask, 20, 80)).toBe(1);
    expect(at(mask, 220, 80)).toBe(1);
    expect(at(mask, 200, 80)).toBe(0);
    expect(at(mask, 235, 10)).toBe(0);
  });

  test('sees nothing where the picture is transparent', () => {
    const mask = lineWork(
      picture(60, 60, (x) => (x > 28 && x < 32 ? black : [0, 0, 0, 0])),
      { pen: 3, widest: 10 },
    );
    expect(at(mask, 30, 30)).toBe(1);
    expect(at(mask, 10, 30)).toBe(0);
  });

  test('leaves out specks and keeps what is connected', () => {
    const on = new Uint8Array(100);
    for (const i of [0, 1, 55, 56, 57, 58, 67, 99]) on[i] = 1;
    dropSpecks({ width: 10, height: 10, on }, 4);
    expect([...on.keys()].filter((i) => on[i])).toEqual([55, 56, 57, 58, 67]);
  });
});
