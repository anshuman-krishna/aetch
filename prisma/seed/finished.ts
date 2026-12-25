import sharp from 'sharp';
import { drawings, type DrawingName } from '../../src/flash-art';
import { toSvg } from '../../src/flash-art/kit';
import { after } from '../../src/tryon/age';
import { compose } from '../../src/tryon/compose';
import { sizes, trim } from '../../src/tryon/ink';
import { Skin } from '../../src/tryon/limb';
import { readSurface } from '../../src/tryon/paint';
import { start } from '../../src/tryon/placing';
import { practice, practiceLimb, tones, type Shape } from '../../src/tryon/practice';
import { designs } from './designs';

export interface Finished {
  /** the drawing on the wall it was tattooed from */
  of: string;
  title: string;
  shape: Shape;
  /** which of the practice skins */
  tone: number;
  widthCm: number;
  /** how long ago, so some of it has healed and settled */
  years?: number;
  /** a little to the side and a little askew, as in life */
  angle?: number;
  turn?: number;
  notes?: string;
}

/** Work that came off the walls and onto somebody: the try-on's own maths, on practice skin. */
export const finished: Record<string, Finished[]> = {
  ines: [
    {
      of: 'Big red rose',
      title: 'Big red rose, first week',
      shape: 'arm',
      tone: 1,
      widthCm: 8,
      angle: -0.15,
      notes: 'Two and a half hours, one break for cake.',
    },
    {
      of: 'Swallow heading home',
      title: 'Swallow, four summers later',
      shape: 'arm',
      tone: 3,
      widthCm: 7.5,
      years: 4,
      turn: -14,
      notes: 'Bold will hold. She works outside, too.',
    },
  ],
  rui: [
    {
      of: 'Koi, going up',
      title: 'Koi on a calf',
      shape: 'leg',
      tone: 2,
      widthCm: 11,
      notes: 'Outline in one sitting, scales in the next.',
    },
  ],
  tomas: [
    {
      of: 'Emperor moth',
      title: 'Emperor moth between the shoulders',
      shape: 'back',
      tone: 0,
      widthCm: 24,
      notes: 'Six hours. He slept for two of them.',
    },
    {
      of: 'Specimen: stag beetle',
      title: 'Stag beetle, healed',
      shape: 'leg',
      tone: 4,
      widthCm: 8,
      years: 1,
      turn: 6,
    },
  ],
  alma: [
    {
      of: 'Mandala for patient people',
      title: 'Mandala, both of us patient',
      shape: 'back',
      tone: 3,
      widthCm: 21,
    },
  ],
  june: [
    {
      of: 'Anchor and rope',
      title: 'Anchor for a retired cook',
      shape: 'arm',
      tone: 5,
      widthCm: 8,
      notes: 'Went a touch bolder than the flash, dark skin asks for it.',
    },
  ],
  mateo: [
    {
      of: 'Whale, not to scale',
      title: 'Whale, still not to scale',
      shape: 'back',
      tone: 1,
      widthCm: 26,
      turn: -8,
    },
  ],
  wren: [
    {
      of: 'Poppy with two buds',
      title: 'Poppy, two years in',
      shape: 'arm',
      tone: 0,
      widthCm: 6,
      years: 2,
      angle: 0.2,
    },
  ],
  pema: [
    {
      of: 'Thorn band',
      title: 'Thorn band, closed at the back',
      shape: 'arm',
      tone: 3,
      widthCm: 26,
      notes: 'Measured twice, met itself within a millimetre.',
    },
  ],
};

export async function photograph(username: string, piece: Finished) {
  const flash = designs[username].find(({ title }) => title === piece.of)!;
  const svg = toSvg(drawings[flash.drawing as DrawingName](), '#ffffff');
  const { data, info } = await sharp(Buffer.from(svg))
    .resize({ width: 1200, height: 1200, fit: 'inside' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const list = sizes(trim({ width: info.width, height: info.height, data }).ink);

  const [width, height] = [1000, 1250];
  const limb = practiceLimb(piece.shape, width, height);
  const placed = {
    ...start(new Skin(limb), list[0].width / list[0].height),
    width: piece.widthCm * 10,
    angle: piece.angle ?? 0,
    turn: piece.turn ?? 0,
  };
  const skin = readSurface(practice(piece.shape, tones[piece.tone], width, height));
  const done = compose(skin, list, limb, placed, after(piece.years ?? 0, flash));
  const picture = await sharp(done.data, { raw: { width, height, channels: 4 } })
    .removeAlpha()
    .png()
    .toBuffer();
  return { picture, flash };
}
