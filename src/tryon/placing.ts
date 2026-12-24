import { Skin, type Limb, type Point, type Spot } from './limb';

/** Where a drawing sits on the skin. */
export interface Placed extends Spot {
  /** millimetres */
  width: number;
  /** clockwise, in degrees, against the line of the limb */
  turn: number;
  mirrored: boolean;
}

export interface Mesh {
  /** x, y on the photo */
  positions: Float32Array;
  /** u, v in the drawing */
  uvs: Float32Array;
  /** cosine of the angle round the limb: below zero is the far side */
  facing: Float32Array;
  triangles: Uint16Array;
}

const CELLS = 48;

const triangles = (() => {
  const row = CELLS + 1;
  const list = new Uint16Array(CELLS * CELLS * 6);
  for (let y = 0, i = 0; y < CELLS; y++)
    for (let x = 0; x < CELLS; x++) {
      const a = y * row + x;
      for (const corner of [a, a + 1, a + row, a + 1, a + row + 1, a + row]) list[i++] = corner;
    }
  return list;
})();

/** Lays a drawing of the given proportions (width over height) on the skin. */
export function wrap(skin: Skin, placed: Placed, ratio: number): Mesh {
  const row = CELLS + 1;
  const positions = new Float32Array(row * row * 2);
  const uvs = new Float32Array(row * row * 2);
  const facing = new Float32Array(row * row);
  const [cos, sin] = turned(placed.turn);
  const height = placed.width / ratio;
  const start = skin.arc(placed.angle);

  for (let j = 0, i = 0; j < row; j++)
    for (let k = 0; k < row; k++, i++) {
      const [u, v] = [k / CELLS, j / CELLS];
      const x = (placed.mirrored ? 0.5 - u : u - 0.5) * placed.width;
      const y = (v - 0.5) * height;
      const along = placed.along + x * sin + y * cos;
      const angle = skin.angleAt(start + (x * cos - y * sin) / skin.radiusMm(along));
      const at = skin.toPhoto({ along, angle });
      positions.set([at.x, at.y], i * 2);
      uvs.set([u, v], i * 2);
      facing[i] = Math.cos(angle);
    }
  return { positions, uvs, facing, triangles };
}

const turned = (degrees: number) => {
  const angle = (degrees * Math.PI) / 180;
  return [Math.cos(angle), Math.sin(angle)];
};

/** Moves the drawing so the skin that was under one point of the photo ends up under another. */
export function drag(skin: Skin, placed: Placed, from: Point, to: Point): Placed {
  const [a, b] = [skin.toSkin(from), skin.toSkin(to)];
  const angle = skin.angleAt(skin.arc(placed.angle) + skin.arc(b.angle) - skin.arc(a.angle));
  return keepInReach(skin, { ...placed, along: placed.along + b.along - a.along, angle });
}

/** Its middle stays on the limb, or it could get lost behind it. */
export function keepInReach(skin: Skin, placed: Placed): Placed {
  return {
    ...placed,
    along: Math.max(0, Math.min(skin.length, placed.along)),
    angle: Math.max(-1.45, Math.min(1.45, placed.angle)),
    width: Math.max(5, Math.min(600, placed.width)),
    turn: ((((placed.turn + 180) % 360) + 360) % 360) - 180,
  };
}

/** In the middle of the limb, at the given width or as much as fits comfortably. */
export function start(skin: Skin, ratio: number, width?: number): Placed {
  const along = skin.length / 2;
  const room = Math.min(skin.radiusMm(along) * 1.5, skin.length * 0.62 * ratio);
  return keepInReach(skin, { along, angle: 0, width: width ?? room, turn: 0, mirrored: false });
}

/** The same limb at another scale, with everything on it staying where it is on the photo. */
export function rescale(
  limb: Limb,
  placed: Placed,
  mmPerPx: number,
): { limb: Limb; placed: Placed } {
  const factor = mmPerPx / limb.mmPerPx;
  return { limb: { ...limb, mmPerPx }, placed: { ...placed, along: placed.along * factor } };
}
