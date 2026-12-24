import type { Pixels } from '@/stencil/lines';
import type { Look } from './age';
import { blur } from './blur';
import type { Ink } from './ink';
import { fromLight, toLight } from './light';
import type { Mesh } from './placing';

/** What a photo says about the surface: where it folds and where it shines. */
export interface Surface {
  photo: Pixels;
  /** x and y, in pixels: how far a fold pulls the ink */
  pull: Float32Array;
  /** light bouncing off the top of the skin, which ink under it does not take away */
  shine: Float32Array;
}

export function readSurface(photo: Pixels): Surface {
  const { width, height, data } = photo;
  const size = width * height;
  const grey = new Float32Array(size);
  for (let i = 0; i < size; i++)
    grey[i] =
      0.2126 * toLight[data[i * 4]] +
      0.7152 * toLight[data[i * 4 + 1]] +
      0.0722 * toLight[data[i * 4 + 2]];

  const around = blur(grey.slice(), width, height, width / 45);
  const shine = new Float32Array(size);
  for (let i = 0; i < size; i++) shine[i] = Math.max(0, grey[i] - around[i] * 1.06);

  // folds only: hair and pores are smoothed away first
  const soft = blur(grey, width, height, Math.max(1, width / 320));
  const pull = new Float32Array(size * 2);
  const reach = width / 220;
  const strength = width / 9;
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const level = around[i] + 0.02;
      const dx = ((soft[i + 1] - soft[i - 1]) / level) * strength * 0.1;
      const dy = ((soft[i + width] - soft[i - width]) / level) * strength * 0.1;
      pull[i * 2] = Math.max(-reach, Math.min(reach, dx));
      pull[i * 2 + 1] = Math.max(-reach, Math.min(reach, dy));
    }
  return { photo, pull, shine };
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The copy of the drawing whose pixels are about as big as the photo's. */
export function rightSize(list: Ink[], widthInPixels: number): Ink {
  return list.findLast((ink) => ink.width >= widthInPixels * 0.9) ?? list[0];
}

/** The ink after some years: crept outwards by so many of its own pixels, and duller. */
export function worn(ink: Ink, spread: number, dull: number): Ink {
  if (spread < 0.5 && dull < 0.01) return ink;
  const through = ink.through.slice();
  // under a pixel the average has to come in gradually, or it would jump in
  if (spread >= 0.5) blur(through, ink.width, ink.height, Math.max(1, spread * 0.75), 3);
  if (dull >= 0.01)
    for (let i = 0; i < through.length; i += 3) {
      const mean = (through[i] + through[i + 1] + through[i + 2]) / 3;
      for (let c = 0; c < 3; c++) through[i + c] += (mean - through[i + c]) * dull;
    }
  return { ...ink, through };
}

/**
 * Puts ink into the skin. `out` already holds the photo; only what the drawing covers is changed.
 * Ink takes light away from the skin above and below it, so shade, freckles and tone stay visible.
 */
export function paint(
  surface: Surface,
  ink: Ink,
  mesh: Mesh,
  look: Look,
  out: Uint8ClampedArray,
): Box {
  const { photo, pull, shine } = surface;
  const { width, height, data } = photo;
  const { positions, uvs, facing, triangles } = mesh;
  const { through } = ink;
  const [blackR, blackG, blackB] = look.black;
  const box = { left: width, top: height, right: 0, bottom: 0 };

  for (let t = 0; t < triangles.length; t += 3) {
    const [a, b, c] = [triangles[t], triangles[t + 1], triangles[t + 2]];
    if (facing[a] <= 0 && facing[b] <= 0 && facing[c] <= 0) continue;
    const [ax, ay] = [positions[a * 2], positions[a * 2 + 1]];
    const [bx, by] = [positions[b * 2], positions[b * 2 + 1]];
    const [cx, cy] = [positions[c * 2], positions[c * 2 + 1]];
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area) < 1e-6) continue;

    const left = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
    const right = Math.min(width - 1, Math.ceil(Math.max(ax, bx, cx)));
    const top = Math.max(0, Math.floor(Math.min(ay, by, cy)));
    const bottom = Math.min(height - 1, Math.ceil(Math.max(ay, by, cy)));
    if (left > right || top > bottom) continue;
    if (left < box.left) box.left = left;
    if (right > box.right) box.right = right;
    if (top < box.top) box.top = top;
    if (bottom > box.bottom) box.bottom = bottom;

    // how b's and c's share change from one pixel to the next
    const bdx = (cy - ay) / area;
    const bdy = (ax - cx) / area;
    const cdx = (ay - by) / area;
    const cdy = (bx - ax) / area;
    const [ua, va] = [uvs[a * 2], uvs[a * 2 + 1]];
    const [ub, vb] = [uvs[b * 2] - ua, uvs[b * 2 + 1] - va];
    const [uc, vc] = [uvs[c * 2] - ua, uvs[c * 2 + 1] - va];
    const [ux, uy] = [(ub * bdx + uc * cdx) * ink.width, (ub * bdy + uc * cdy) * ink.width];
    const [vx, vy] = [(vb * bdx + vc * cdx) * ink.height, (vb * bdy + vc * cdy) * ink.height];

    for (let y = top; y <= bottom; y++) {
      let shareB = (left + 0.5 - ax) * bdx + (y + 0.5 - ay) * bdy;
      let shareC = (left + 0.5 - ax) * cdx + (y + 0.5 - ay) * cdy;
      for (let x = left; x <= right; x++, shareB += bdx, shareC += cdx) {
        if (shareB < -1e-4 || shareC < -1e-4 || shareB + shareC > 1.0001) continue;
        const front =
          facing[a] + (facing[b] - facing[a]) * shareB + (facing[c] - facing[a]) * shareC;
        if (front <= 0) continue;

        const i = y * width + x;
        const px = pull[i * 2];
        const py = pull[i * 2 + 1];
        const u = (ua + ub * shareB + uc * shareC) * ink.width - 0.5 + ux * px + uy * py;
        const v = (va + vb * shareB + vc * shareC) * ink.height - 0.5 + vx * px + vy * py;
        const col = Math.floor(u);
        const row = Math.floor(v);
        const fu = u - col;
        const fv = v - row;

        // the four pixels around, with bare paper past the edge
        let red = 0;
        let green = 0;
        let blue = 0;
        for (let corner = 0; corner < 4; corner++) {
          const cu = col + (corner & 1);
          const cv = row + (corner >> 1);
          const share = (corner & 1 ? fu : 1 - fu) * (corner >> 1 ? fv : 1 - fv);
          if (cu < 0 || cv < 0 || cu >= ink.width || cv >= ink.height) {
            red += share;
            green += share;
            blue += share;
          } else {
            const at = (cv * ink.width + cu) * 3;
            red += through[at] * share;
            green += through[at + 1] * share;
            blue += through[at + 2] * share;
          }
        }
        if (red > 0.998 && green > 0.998 && blue > 0.998) continue;

        red = blackR + (1 - blackR) * red;
        green = blackG + (1 - blackG) * green;
        blue = blackB + (1 - blackB) * blue;
        const glint = shine[i] * (1 - (red + green + blue) / 3) * 0.8;
        const o = i * 4;
        out[o] = fromLight(toLight[data[o]] * red + glint);
        out[o + 1] = fromLight(toLight[data[o + 1]] * green + glint);
        out[o + 2] = fromLight(toLight[data[o + 2]] * blue + glint);
      }
    }
  }
  return box;
}
