import type { Pixels } from '@/stencil/lines';
import type { Look } from './age';
import type { Ink } from './ink';
import { Skin, type Limb } from './limb';
import { paint, rightSize, worn, type Surface } from './paint';
import { wrap, type Placed } from './placing';

/** The ink at the size it will have on the photo, `width` in millimetres, with the years on it. */
export function readyInk(list: Ink[], width: number, mmPerPx: number, look: Look): Ink {
  const ink = rightSize(list, width / mmPerPx);
  return worn(ink, (look.spread / width) * ink.width, look.dull);
}

/** The whole photo with the drawing in the skin. */
export function compose(
  surface: Surface,
  list: Ink[],
  limb: Limb,
  placed: Placed,
  look: Look,
): Pixels {
  const { width, height, data } = surface.photo;
  const out = new Uint8ClampedArray(data);
  const mesh = wrap(new Skin(limb), placed, list[0].width / list[0].height);
  paint(surface, readyInk(list, placed.width, limb.mmPerPx, look), mesh, look, out);
  return { width, height, data: out };
}

/** The same limb on a bigger or smaller copy of the photo. */
export function resize(limb: Limb, factor: number): Limb {
  const scaled = ({ x, y }: { x: number; y: number }) => ({ x: x * factor, y: y * factor });
  return {
    ...limb,
    from: scaled(limb.from),
    bend: scaled(limb.bend),
    to: scaled(limb.to),
    radii: [limb.radii[0] * factor, limb.radii[1] * factor, limb.radii[2] * factor],
    mmPerPx: limb.mmPerPx / factor,
  };
}
