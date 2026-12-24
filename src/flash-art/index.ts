import { barbedWire, koi, lotus, paperCrane, thornBand, waveBand } from './bands';
import { moonSprig, moth, range, skull, snake, stagBeetle } from './blackwork';
import {
  compass,
  fox,
  gears,
  impossible,
  jellyfish,
  mandala,
  planet,
  watchfulEye,
} from './dotwork';
import { bee, looseBlooms, mushrooms, oliveBranch, poppy, ring, whale } from './fine';
import {
  anchor,
  candle,
  dagger,
  heartLock,
  horseshoe,
  lighthouse,
  rose,
  swallow,
} from './traditional';

/** The house flash: ours to use, drawn in code, in no particular order. */
export const drawings = {
  anchor,
  'barbed-wire': barbedWire,
  bee,
  candle,
  compass,
  dagger,
  fox,
  gears,
  'heart-lock': heartLock,
  horseshoe,
  impossible,
  jellyfish,
  koi,
  lighthouse,
  'loose-blooms': looseBlooms,
  lotus,
  mandala,
  'moon-sprig': moonSprig,
  moth,
  mushrooms,
  'olive-branch': oliveBranch,
  'paper-crane': paperCrane,
  planet,
  poppy,
  range,
  ring,
  rose,
  skull,
  snake,
  'stag-beetle': stagBeetle,
  swallow,
  'thorn-band': thornBand,
  'watchful-eye': watchfulEye,
  'wave-band': waveBand,
  whale,
};

export type DrawingName = keyof typeof drawings;
