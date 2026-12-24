/** Tools for drawing flash in code. Everything works in a sheet about 1000 units wide. */

export type P = readonly [x: number, y: number];

export const INK = '#16161a';
export const RED = '#b8232e';
export const GOLD = '#dd9f2f';
export const GREEN = '#33705a';
export const BLUE = '#33588a';
export const PAPER = '#ffffff';

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Same seed, same drawing: the art must not change between two runs. */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const polar = (cx: number, cy: number, radius: number, degrees: number): P => [
  cx + radius * Math.cos((degrees * Math.PI) / 180),
  cy + radius * Math.sin((degrees * Math.PI) / 180),
];

export const poly = (points: P[], closed = true) =>
  `M${points.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}${closed ? 'Z' : ''}`;

/** A smooth line through every point. */
export function curve(points: P[], closed = false): string {
  const n = points.length;
  const at = (i: number) =>
    closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))];
  let d = `M${r1(points[0][0])} ${r1(points[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${r1(b[0] + (c[0] - a[0]) / 6)} ${r1(b[1] + (c[1] - a[1]) / 6)} ${r1(c[0] - (e[0] - b[0]) / 6)} ${r1(c[1] - (e[1] - b[1]) / 6)} ${r1(c[0])} ${r1(c[1])}`;
  }
  return closed ? `${d}Z` : d;
}

export const circle = (cx: number, cy: number, r: number) =>
  `M${r1(cx - r)} ${r1(cy)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;

export const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${r1(cx - rx)} ${r1(cy)}a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(2 * rx)} 0a${r1(rx)} ${r1(ry)} 0 1 0 ${r1(-2 * rx)} 0Z`;

/** A point of a smooth spine at t between 0 and 1, with the direction it is heading. */
export function along(spine: P[], t: number) {
  const f = Math.max(0, Math.min(0.99999, t)) * (spine.length - 1);
  const i = Math.floor(f);
  const u = f - i;
  const at = (k: number) => spine[Math.max(0, Math.min(spine.length - 1, k))];
  const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const spot = (k: 0 | 1) =>
    0.5 *
    (2 * b[k] +
      (c[k] - a[k]) * u +
      (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * u * u +
      (3 * b[k] - a[k] - 3 * c[k] + e[k]) * u ** 3);
  const slope = (k: 0 | 1) =>
    0.5 *
    (c[k] -
      a[k] +
      2 * (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * u +
      3 * (3 * b[k] - a[k] - 3 * c[k] + e[k]) * u * u);
  const length = Math.hypot(slope(0), slope(1)) || 1;
  return { x: spot(0), y: spot(1), dx: slope(0) / length, dy: slope(1) / length };
}

/** A point beside the spine: `side` is measured to its left, in units. */
export function beside(spine: P[], t: number, side: number): P {
  const { x, y, dx, dy } = along(spine, t);
  return [x + dy * side, y - dx * side];
}

/** The outline of something that is thicker in places: a snake, a stem, a brush stroke. */
export function body(
  spine: P[],
  radius: (t: number) => number,
  from = 0,
  to = 1,
  steps = 48,
): string {
  const ts = Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);
  const left = curve(ts.map((t) => beside(spine, t, radius(t))));
  const right = curve(ts.toReversed().map((t) => beside(spine, t, -radius(t))));
  return `${left}L${right.slice(1)}Z`;
}

/** Moves, turns and scales a drawing. */
export const put = (markup: string, x: number, y: number, turn = 0, scale = 1, flip = false) =>
  `<g transform="translate(${r1(x)} ${r1(y)})${turn ? ` rotate(${r1(turn)})` : ''} scale(${flip ? -scale : scale} ${scale})">${markup}</g>`;

/** A drawing and its reflection, for everything that has a left and a right. */
export const both = (markup: string, cx = 0) =>
  `${markup}<g transform="matrix(-1 0 0 1 ${2 * cx} 0)">${markup}</g>`;

export const around = (
  count: number,
  cx: number,
  cy: number,
  draw: (i: number) => string,
  start = 0,
) =>
  Array.from(
    { length: count },
    (_, i) => `<g transform="rotate(${r1(start + (360 / count) * i)} ${cx} ${cy})">${draw(i)}</g>`,
  ).join('');

export const repeat = (count: number, draw: (i: number) => string) =>
  Array.from({ length: count }, (_, i) => draw(i)).join('');

export const line = (d: string, width = 12, colour = INK) =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

export const fill = (d: string, colour = INK) => `<path d="${d}" fill="${colour}"/>`;

/** An outlined shape. */
export const shape = (d: string, colour = PAPER, width = 12) =>
  `<path d="${d}" fill="${colour}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;

interface Pepper {
  /** x, y, width, height */
  box: readonly [number, number, number, number];
  /** how dark it is there, 0 to 1 */
  tone: (x: number, y: number) => number;
  size?: number;
  colour?: string;
  seed?: number;
}

/**
 * Shading by dots, the way a needle does it: closer together where it is darker, never touching in
 * a pattern the eye can follow.
 */
export function pepper({
  box: [x0, y0, w, h],
  tone,
  size = 5,
  colour = INK,
  seed = 7,
}: Pepper): string {
  const next = random(seed);
  const cell = size * 1.1;
  const cols = Math.ceil(w / cell) + 1;
  const taken = new Map<number, P>();
  let d = '';
  const tries = Math.round(((w * h) / (size * size)) * 1.6);
  for (let i = 0; i < tries; i++) {
    const x = x0 + next() * w;
    const y = y0 + next() * h;
    const dark = Math.max(0, Math.min(1, tone(x, y)));
    if (dark < 0.03 || next() > dark ** 0.75) continue;
    const reach = size * (0.95 + 1.9 * (1 - dark) ** 1.5);
    const cx = Math.floor((x - x0) / cell);
    const cy = Math.floor((y - y0) / cell);
    const span = Math.ceil(reach / cell);
    let free = true;
    for (let gy = cy - span; free && gy <= cy + span; gy++)
      for (let gx = cx - span; gx <= cx + span; gx++) {
        const other = taken.get(gy * cols + gx);
        if (other && Math.hypot(other[0] - x, other[1] - y) < reach) {
          free = false;
          break;
        }
      }
    if (!free) continue;
    taken.set(cy * cols + cx, [x, y]);
    d += `M${r1(x)} ${r1(y)}h0`;
  }
  return `<path d="${d}" stroke="${colour}" stroke-width="${size}" stroke-linecap="round"/>`;
}

export interface Flash {
  width: number;
  height: number;
  /** the marks, without paper behind them */
  marks: string;
}

/** Hands out clip ids, so shading can be kept inside a shape. */
export function flash(
  width: number,
  height: number,
  draw: (clip: (d: string, inside: string) => string) => string,
): Flash {
  let ids = 0;
  const clip = (d: string, inside: string) => {
    const id = `c${++ids}`;
    return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inside}</g>`;
  };
  return { width, height, marks: draw(clip) };
}

export const toSvg = ({ width, height, marks }: Flash, paper?: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${paper ? `<path d="M0 0h${width}v${height}H0Z" fill="${paper}"/>` : ''}${marks}</svg>`;
