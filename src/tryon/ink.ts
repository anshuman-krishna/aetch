import { paper, type Pixels } from '@/stencil/lines';
import { toLight } from './light';

/**
 * A drawing the way skin sees it: not a picture but how much red, green and blue light gets
 * through, from 0 to 1. Bare paper lets everything through and so it is simply not there.
 */
export interface Ink {
  width: number;
  height: number;
  through: Float32Array;
}

/** What is this close to bare paper counts as bare paper: grain, shadows, compression. */
const PAPER = 0.86;

export function toInk({ width, height, data }: Pixels): Ink {
  const size = width * height;
  const flat = new Uint8ClampedArray(size * 3);
  const palest = new Uint8ClampedArray(size);
  for (let i = 0; i < size; i++) {
    const a = data[i * 4 + 3] / 255;
    for (let c = 0; c < 3; c++) flat[i * 3 + c] = 255 - (255 - data[i * 4 + c]) * a;
    palest[i] = Math.min(flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]);
  }
  const bare = paper(palest, width, height);

  // a scan is white all over; a photo of a sheet has its own shade, and more light on one side
  const shades: number[] = [];
  const tint = [0, 0, 0];
  let counted = 0;
  for (let i = 0; i < size; i += 7) {
    shades.push(bare[i]);
    if (palest[i] < bare[i] * 0.94) continue;
    counted++;
    for (let c = 0; c < 3; c++) tint[c] += flat[i * 3 + c] / Math.max(1, palest[i]);
  }
  shades.sort((a, b) => a - b);
  const scan = shades[Math.floor(shades.length / 2)] >= 251;

  const through = new Float32Array(size * 3);
  for (let c = 0; c < 3; c++) {
    const shade = scan || !counted ? 1 : tint[c] / counted;
    for (let i = 0; i < size; i++) {
      const white = scan ? 255 : Math.min(255, Math.round(bare[i] * shade));
      through[i * 3 + c] = Math.min(1, toLight[flat[i * 3 + c]] / (PAPER * toLight[white] + 1e-4));
    }
  }
  return { width, height, through };
}

/** The first and last of these sums that is more than a bit of dust. */
function ends(sums: Float32Array): [number, number] {
  const first = sums.findIndex((sum) => sum > 1.5);
  return first < 0 ? [0, sums.length - 1] : [first, sums.findLastIndex((sum) => sum > 1.5)];
}

/**
 * A drawing without the bare paper round it. Its width has to be the width of the tattoo, or every
 * centimetre on the page would be a lie.
 */
export function trim(pixels: Pixels): { pixels: Pixels; ink: Ink } {
  const { width, height, data } = pixels;
  const { through } = toInk(pixels);
  const columns = new Float32Array(width);
  const rows = new Float32Array(height);
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i += 3) {
      const taken = 1 - (through[i] + through[i + 1] + through[i + 2]) / 3;
      columns[x] += taken;
      rows[y] += taken;
    }
  const [left, right] = ends(columns);
  const [top, bottom] = ends(rows);
  const [w, h] = [right - left + 1, bottom - top + 1];
  const cut = new Uint8ClampedArray(w * h * 4);
  const kept = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    const from = (top + y) * width + left;
    cut.set(data.subarray(from * 4, (from + w) * 4), y * w * 4);
    kept.set(through.subarray(from * 3, (from + w) * 3), y * w * 3);
  }
  return {
    pixels: { width: w, height: h, data: cut },
    ink: { width: w, height: h, through: kept },
  };
}

/** Half the size, every pixel the average of four. */
function halve({ width, height, through }: Ink): Ink {
  const [w, h] = [Math.max(1, width >> 1), Math.max(1, height >> 1)];
  const half = new Float32Array(w * h * 3);
  for (let y = 0, o = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 3; c++, o++) {
        const i = (y * 2 * width + x * 2) * 3 + c;
        const right = x * 2 + 1 < width ? 3 : 0;
        const below = y * 2 + 1 < height ? width * 3 : 0;
        half[o] =
          (through[i] + through[i + right] + through[i + below] + through[i + right + below]) / 4;
      }
  return { width: w, height: h, through: half };
}

/** The same drawing at every size worth having, so that a small tattoo does not flicker. */
export function sizes(ink: Ink): Ink[] {
  const list = [ink];
  while (Math.min(list.at(-1)!.width, list.at(-1)!.height) > 48) list.push(halve(list.at(-1)!));
  return list;
}
