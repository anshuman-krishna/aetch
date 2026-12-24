import type { Mask } from './lines';

/** Closed outlines as x, y, x, y… Filled with the even-odd rule, holes come out as holes. */
export type Outline = Float32Array;

/** Which sides of a square of four pixels an outline passes through: top, right, bottom, left. */
const CROSSINGS: number[][] = [
  [],
  [3, 0],
  [0, 1],
  [3, 1],
  [1, 2],
  [3, 0, 1, 2],
  [0, 2],
  [3, 2],
  [2, 3],
  [2, 0],
  [0, 1, 2, 3],
  [2, 1],
  [1, 3],
  [1, 0],
  [0, 3],
  [],
];

/**
 * Follows the edge between on and off all the way round (marching squares), after rounding the
 * steps of the pixels off. `loose` is how far, in pixels, a simplified outline may stray.
 */
export function trace({ width, height, on }: Mask, loose = 0.22): Outline[] {
  // room all round, so that every outline closes
  const w = width + 4;
  const h = height + 4;
  const raw = new Uint8Array(w * h);
  for (let y = 0; y < height; y++)
    raw.set(on.subarray(y * width, (y + 1) * width), (y + 2) * w + 2);
  // each pixel mixed with its neighbours, 1 2 1 both ways: enough to turn stairs into slopes, and
  // a line one pixel wide survives it
  const field = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      field[i] =
        (raw[i - w - 1] + raw[i - w + 1] + raw[i + w - 1] + raw[i + w + 1]) / 16 +
        (raw[i - w] + raw[i - 1] + raw[i + 1] + raw[i + w]) / 8 +
        raw[i] / 4;
    }

  // a little under a half, or lines of a pixel or two would thin out and break
  const LEVEL = 0.42;
  const inside = (i: number) => (field[i] >= LEVEL ? 1 : 0);

  // each crossing is named after the pixel pair it lies between: to the right, or below
  const nextOf = new Map<number, number>();
  const name = (x: number, y: number, side: number) =>
    side === 0
      ? (y * w + x) * 2
      : side === 1
        ? (y * w + x + 1) * 2 + 1
        : side === 2
          ? ((y + 1) * w + x) * 2
          : (y * w + x) * 2 + 1;
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++) {
      const i = y * w + x;
      const kind =
        inside(i) | (inside(i + 1) << 1) | (inside(i + w + 1) << 2) | (inside(i + w) << 3);
      if (kind === 0 || kind === 15) continue;
      const sides = CROSSINGS[kind];
      for (let k = 0; k < sides.length; k += 2)
        nextOf.set(name(x, y, sides[k]), name(x, y, sides[k + 1]));
    }

  const outlines: Outline[] = [];
  for (const start of nextOf.keys()) {
    const points: number[] = [];
    for (let at: number | undefined = start; at !== undefined;) {
      const next = nextOf.get(at);
      if (next === undefined) break;
      nextOf.delete(at);
      const i = at >> 1;
      const down = at & 1;
      const j = i + (down ? w : 1);
      const share = (LEVEL - field[i]) / (field[j] - field[i]);
      points.push((i % w) + (down ? 0 : share) - 1.5, Math.floor(i / w) + (down ? share : 0) - 1.5);
      at = next;
    }
    if (points.length >= 6) outlines.push(simplify(points, loose));
  }
  return outlines;
}

/** Douglas and Peucker: leaves out every point that is closer than `loose` to a straight line. */
function simplify(points: number[], loose: number): Outline {
  const count = points.length / 2;
  const keep = new Uint8Array(count);
  // an outline has no ends, so it is cut in two where it is furthest from its first point
  let far = 0;
  let most = -1;
  for (let i = 1; i < count; i++) {
    const d = (points[i * 2] - points[0]) ** 2 + (points[i * 2 + 1] - points[1]) ** 2;
    if (d > most) [most, far] = [d, i];
  }
  keep[0] = keep[far] = 1;
  const stack = [0, far, far, count];
  while (stack.length) {
    const end = stack.pop()!;
    const start = stack.pop()!;
    const [ax, ay] = [points[start * 2], points[start * 2 + 1]];
    const last = end % count;
    const [bx, by] = [points[last * 2] - ax, points[last * 2 + 1] - ay];
    const long = Math.hypot(bx, by) || 1;
    let worst = loose;
    let where = -1;
    for (let i = start + 1; i < end; i++) {
      const off = Math.abs((points[i * 2] - ax) * by - (points[i * 2 + 1] - ay) * bx) / long;
      if (off > worst) [worst, where] = [off, i];
    }
    if (where < 0) continue;
    keep[where] = 1;
    stack.push(start, where, where, end);
  }
  const kept: number[] = [];
  for (let i = 0; i < count; i++) if (keep[i]) kept.push(points[i * 2], points[i * 2 + 1]);
  return Float32Array.from(kept);
}

/** Outlines at their real size: millimetres from the top left, mirrored or not. */
export function scaled(outlines: Outline[], factor: number, mirrorAt?: number): Outline[] {
  return outlines.map((outline) =>
    outline.map((v, i) =>
      i % 2 === 0 && mirrorAt !== undefined ? mirrorAt - v * factor : v * factor,
    ),
  );
}

const short = (v: number) => String(Math.round(v * 1000) / 1000);

export function toPath(outlines: Outline[]): string {
  return outlines
    .map((outline) => {
      let d = '';
      for (let i = 0; i < outline.length; i += 2)
        d += `${i ? 'L' : 'M'}${short(outline[i])} ${short(outline[i + 1])}`;
      return `${d}Z`;
    })
    .join('');
}

/** A drawing file that opens at its real size in anything that knows millimetres. */
export function toSvgFile(outlines: Outline[], width: number, height: number): string {
  const [w, h] = [short(width), short(height)];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}"><path fill="#000" fill-rule="evenodd" d="${toPath(outlines)}"/></svg>`;
}
