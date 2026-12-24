import { distanceInside } from './distance';

export interface Pixels {
  width: number;
  height: number;
  /** red, green, blue, alpha */
  data: Uint8Array | Uint8ClampedArray;
}

export interface Mask {
  width: number;
  height: number;
  on: Uint8Array;
}

export interface Options {
  /** how dark something has to be to count as a line, 0 to 1 */
  level?: number;
  /** the thickness of an outline drawn round solid black or colour, in pixels */
  pen: number;
  /** strokes up to this many pixels across are lines; anything wider is a patch */
  widest: number;
  /** marks smaller than this many pixels are left out */
  specks?: number;
}

const CELLS = 12;

/** For each pixel along one side: the two cells it lies between and how far along it is. */
function between(length: number) {
  const below = new Uint8Array(length);
  const above = new Uint8Array(length);
  const mix = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const at = Math.max(0, Math.min(CELLS - 1, ((i + 0.5) * CELLS) / length - 0.5));
    below[i] = Math.floor(at);
    above[i] = Math.min(CELLS - 1, below[i] + 1);
    mix[i] = at - below[i];
  }
  return { below, above, mix };
}

/**
 * How bright the bare paper is around each pixel. A drawing photographed on a table is brighter on
 * one side; what counts as paper has to follow that.
 */
export function paper(values: Uint8ClampedArray, width: number, height: number): Float32Array {
  const seen: number[][] = Array.from({ length: CELLS * CELLS }, () => []);
  const step = Math.max(1, Math.floor(Math.min(width, height) / 240));
  for (let y = 0; y < height; y += step) {
    const row = Math.floor((y * CELLS) / height) * CELLS;
    for (let x = 0; x < width; x += step)
      seen[row + Math.floor((x * CELLS) / width)].push(values[y * width + x]);
  }
  const grid = Float32Array.from(seen, (cell) => {
    cell.sort((a, b) => a - b);
    return cell[Math.floor(cell.length * 0.92)] ?? 255;
  });
  // a cell that is nearly all ink says nothing about the paper, so it takes the sheet's own level
  const level = grid.toSorted()[Math.floor(grid.length * 0.7)];
  for (let i = 0; i < grid.length; i++) if (grid[i] < level * 0.55) grid[i] = level;

  const cols = between(width);
  const rows = between(height);
  const out = new Float32Array(width * height);
  for (let y = 0, i = 0; y < height; y++) {
    const top = rows.below[y] * CELLS;
    const bottom = rows.above[y] * CELLS;
    const v = rows.mix[y];
    for (let x = 0; x < width; x++, i++) {
      const [l, r, u] = [cols.below[x], cols.above[x], cols.mix[x]];
      out[i] =
        (grid[top + l] * (1 - u) + grid[top + r] * u) * (1 - v) +
        (grid[bottom + l] * (1 - u) + grid[bottom + r] * u) * v;
    }
  }
  return out;
}

/** Clears every connected group of pixels smaller than `least`. */
export function dropSpecks({ width, height, on }: Mask, least: number) {
  const seen = new Uint8Array(on.length);
  const group = new Int32Array(on.length);
  for (let start = 0; start < on.length; start++) {
    if (!on[start] || seen[start]) continue;
    let size = 1;
    group[0] = start;
    seen[start] = 1;
    for (let k = 0; k < size; k++) {
      const i = group[k];
      const x = i % width;
      for (let dy = -width; dy <= width; dy += width)
        for (let dx = -1; dx <= 1; dx++) {
          const j = i + dy + dx;
          if (x + dx < 0 || x + dx >= width || j < 0 || j >= width * height) continue;
          if (!on[j] || seen[j]) continue;
          seen[j] = 1;
          group[size++] = j;
        }
    }
    if (size < least) for (let k = 0; k < size; k++) on[group[k]] = 0;
  }
}

/**
 * Turns a drawing into what a tattooer traces: lines stay as they are, solid black becomes its
 * outline, and a patch of colour without a line around it gets one.
 */
export function lineWork(pixels: Pixels, { level = 0.5, pen, widest, specks = 0 }: Options): Mask {
  const { width, height, data } = pixels;
  const size = width * height;
  const light = new Uint8ClampedArray(size);
  const palest = new Uint8ClampedArray(size);
  for (let i = 0; i < size; i++) {
    const [r, g, b, a] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3] / 255];
    const low = r < g ? (r < b ? r : b) : g < b ? g : b;
    const high = r > g ? (r > b ? r : b) : g > b ? g : b;
    // deep red is as dark as grey pencil, but it is colour: the stronger the hue, the lighter it counts
    light[i] = 255 - (255 - (2 * high - low)) * a;
    // what is transparent shows white paper
    palest[i] = 255 - (255 - low) * a;
  }
  const paperLight = paper(light, width, height);
  const paperPalest = paper(palest, width, height);

  const dark = new Uint8Array(size);
  const inked = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    if (light[i] < level * paperLight[i]) dark[i] = 1;
    // colour takes light out of at least one channel, however bright it looks
    if (dark[i] || palest[i] < 0.62 * paperPalest[i]) inked[i] = 1;
  }

  // a patch is wherever a disc as wide as the widest stroke still fits in the black
  const intoDark = distanceInside(dark, width, height);
  const notMiddle = intoDark.map((far) => (far > widest / 2 ? 0 : 1));
  const toMiddle = distanceInside(Uint8Array.from(notMiddle), width, height, true);
  const intoInk = distanceInside(inked, width, height);
  const on = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    if (dark[i]) on[i] = toMiddle[i] > widest / 2 || intoDark[i] <= pen ? 1 : 0;
    // where a colour ends gets a thinner line than one that was drawn, but one that prints
    else on[i] = inked[i] && intoInk[i] <= Math.max(1.6, pen / 2) ? 1 : 0;
  }

  const mask = { width, height, on };
  if (specks > 1) dropSpecks(mask, specks);
  return mask;
}
