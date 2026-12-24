import type { Pixels } from '@/stencil/lines';
import { blur } from './blur';
import { fromLight, toLight } from './light';
import { Skin, type Limb } from './limb';

/**
 * Something to try on before anybody has a photo ready: the silicone limbs tattooers learn on,
 * worked out from the same shape the drawing is wrapped round.
 */

export const shapes = {
  arm: { label: 'Arm', length: 262, radii: [47, 41, 27], roundness: 0.86, lean: 24, tilt: 17 },
  leg: { label: 'Leg', length: 372, radii: [52, 61, 36], roundness: 0.94, lean: 12, tilt: 13 },
  back: { label: 'Back', length: 430, radii: [168, 176, 160], roundness: 0.16, lean: 0, tilt: 0 },
} as const;

export type Shape = keyof typeof shapes;

export const tones = ['#f0cfb9', '#dfae8c', '#c48a63', '#9c623d', '#6f432a', '#45291c'] as const;

const WIDTH = 960;
const HEIGHT = 1200;

export function practiceLimb(shape: Shape, width = WIDTH, height = HEIGHT): Limb {
  const { length, radii, roundness, lean, tilt } = shapes[shape];
  const span = height * 1.16;
  const mmPerPx = (length / span) * Math.cos((tilt * Math.PI) / 180);
  const angle = (lean * Math.PI) / 180;
  const [mx, my] = [width / 2, height / 2];
  const [dx, dy] = [(Math.sin(angle) * span) / 2, (Math.cos(angle) * span) / 2];
  const belly = shape === 'back' ? 0 : width * 0.022;
  return {
    from: { x: mx + dx, y: my - dy },
    bend: { x: mx + belly, y: my + belly * 0.4 },
    to: { x: mx - dx, y: my + dy },
    radii: [radii[0] / mmPerPx, radii[1] / mmPerPx, radii[2] / mmPerPx],
    roundness,
    tilt,
    mmPerPx,
  };
}

const dice = (() => {
  let seed = 7;
  return Float32Array.from({ length: 256 * 256 }, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 2147483648 - 1;
  });
})();

/** Smooth random numbers between -1 and 1, the same every time. */
function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const left = ix & 255;
  const right = (ix + 1) & 255;
  const top = (iy & 255) << 8;
  const bottom = ((iy + 1) & 255) << 8;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const upper = dice[top | left] * (1 - u) + dice[top | right] * u;
  const lower = dice[bottom | left] * (1 - u) + dice[bottom | right] * u;
  return upper * (1 - v) + lower * v;
}

/** The limb, lying on a sheet of paper under a lamp at the upper left. */
export function practice(shape: Shape, tone: string, width = WIDTH, height = HEIGHT): Pixels {
  const limb = practiceLimb(shape, width, height);
  const skin = new Skin(limb);
  const size = width * height;
  const data = new Uint8ClampedArray(size * 4);
  const [red, green, blue] = [1, 3, 5].map((i) => toLight[parseInt(tone.slice(i, i + 2), 16)]);
  const perWidth = skin.limb.radii[1] * limb.mmPerPx;

  // for each pixel on the limb: how far to the side of its middle, where along it, and how many
  // pixels from its edge. rings are drawn close enough together to leave no gaps
  const across = new Float32Array(size);
  const along = new Float32Array(size);
  const edge = new Float32Array(size).fill(-1);
  const rings = Math.ceil((skin.length / limb.mmPerPx) * 1.7);
  for (let k = Math.ceil(rings * -0.25); k <= rings * 1.25; k++) {
    const p = skin.spine(k / rings);
    const mm = (k / rings) * skin.length;
    for (let j = -p.radius - 1; j <= p.radius + 1; j += 0.6) {
      const x = Math.round(p.x + p.dy * j);
      const y = Math.round(p.y - p.dx * j);
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const i = y * width + x;
      across[i] = Math.max(-1, Math.min(1, j / p.radius));
      along[i] = mm;
      edge[i] = Math.max(0, p.radius - Math.abs(j) + 0.5);
    }
  }

  const shadow = new Float32Array(size);
  const drop = Math.round(width * 0.03);
  for (let y = drop; y < height; y++)
    for (let x = drop; x < width; x++)
      if (edge[(y - drop) * width + x - drop] > 0) shadow[y * width + x] = 1;
  blur(shadow, width, height, width * 0.028);

  // a flat back is lit evenly, a round arm turns away from the lamp
  const turn = Math.min(1, limb.roundness * 1.4);
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i++) {
      const paper = 0.8 * (1 - 0.62 * shadow[i]) * (1 + noise(x * 0.9, y * 0.9) * 0.012);
      let r = paper;
      let g = paper * 0.995;
      let b = paper * 0.965;
      if (edge[i] > 0) {
        const side = across[i];
        const front = Math.sqrt(1 - side * side);
        const mm = along[i];
        const girth = Math.asin(side) * perWidth;
        const lamp = Math.max(0, 1 - turn * (1 - (0.55 * front - 0.5 * side + 0.42) / 1.17));
        const muscle = noise(mm / 46, girth / 30) * 0.055 + noise(mm / 17, girth / 14) * 0.03;
        const pores = noise(x * 0.62, y * 0.62) * 0.022 + noise(x * 0.23, y * 0.23) * 0.016;
        const light = 0.13 + lamp * (0.92 * (1 + muscle) + pores);
        let vein = 0;
        if (turn === 1) {
          const one = girth - (8 + 9 * Math.sin(mm / 38) + noise(mm / 20, 3) * 5);
          const two = girth - (-15 + 6 * Math.sin(mm / 30 + 2) + noise(mm / 18, 9) * 4);
          vein = Math.max(0, 1 - Math.abs(one) / 2.6) + 0.8 * Math.max(0, 1 - Math.abs(two) / 2);
        }
        const patch = 1 + noise(mm / 9 + 40, girth / 9) * 0.03;
        const glint = turn * Math.max(0, 0.55 * front - 0.72 * side - 0.12) ** 9 * 0.22;
        // light that went in and came out again is red, most of all where it gets dark
        const skinR = red * light * (1.16 - 0.16 * lamp) * (1 - 0.055 * vein) + glint;
        const skinG = green * light * patch * (1 - 0.03 * vein) + glint;
        const skinB = blue * light * patch * (1 + 0.02 * vein) + glint;
        const cover = Math.min(1, edge[i]);
        r += (skinR - r) * cover;
        g += (skinG - g) * cover;
        b += (skinB - b) * cover;
      }
      const o = i * 4;
      data[o] = fromLight(r);
      data[o + 1] = fromLight(g);
      data[o + 2] = fromLight(b);
      data[o + 3] = 255;
    }
  return { width, height, data };
}
