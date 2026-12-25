import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { lineWork } from '@/stencil/lines';
import { log } from './log';
import { HttpError } from './route';
import { discard, store } from './storage';

/** What is kept, and which sizes of it. The first three can be seen by anybody with the address. */
export const kinds = {
  designs: ['full', 'thumb', 'stencil'],
  posts: ['full', 'thumb'],
  avatars: ['thumb'],
  tryons: ['full', 'thumb'],
  drawings: ['full', 'thumb'],
} as const;

export type Kind = keyof typeof kinds;

export const UPLOAD_LIMIT = 15 * 1024 * 1024;

const sizes = { full: 1600, thumb: 480 };
const VIOLET = [0x4a, 0x33, 0xb0];

const starts = (bytes: Uint8Array, text: string, at = 0) =>
  Buffer.from(bytes.buffer, bytes.byteOffset + at, text.length).toString('latin1') === text;

/** Goes by the first bytes, because a file name or a content type can say anything. */
export function sniff(bytes: Uint8Array): 'jpeg' | 'png' | 'webp' | 'avif' | null {
  if (bytes.length < 16) return null;
  if (starts(bytes, '\xff\xd8\xff')) return 'jpeg';
  if (starts(bytes, '\x89PNG\r\n\x1a\n')) return 'png';
  if (starts(bytes, 'RIFF') && starts(bytes, 'WEBP', 8)) return 'webp';
  if (starts(bytes, 'ftypavif', 4) || starts(bytes, 'ftypavis', 4)) return 'avif';
  return null;
}

const open = (bytes: Uint8Array) => sharp(bytes, { limitInputPixels: 50_000_000, failOn: 'error' });

/**
 * Decodes an upload and writes our own copies of it. Only pixels survive: no location, no camera,
 * no trailing data, nothing the uploader put in the file beside the picture.
 */
export async function keepPicture(kind: Kind, bytes: Uint8Array) {
  if (!sniff(bytes)) throw new HttpError(415, 'use a jpeg, png, webp or avif picture');
  const id = randomBytes(16).toString('hex');
  const key = `${kind}/${id}`;

  let made;
  try {
    // turned upright first, since the note that says which way is up is about to be dropped
    const upright = open(bytes).autoOrient().toColourspace('srgb');
    made = await Promise.all(
      kinds[kind].map(async (size) => {
        if (size === 'stencil') return { size, data: await stencilOf(bytes), info: null };
        const box = sizes[size];
        const small = upright.clone().resize({
          width: box,
          height: box,
          fit: kind === 'avatars' ? 'cover' : 'inside',
          withoutEnlargement: true,
        });
        const { data, info } = await small
          .webp({ quality: size === 'full' ? 88 : 80, smartSubsample: true })
          .toBuffer({ resolveWithObject: true });
        return { size, data, info };
      }),
    );
  } catch (err) {
    log.info({ err, kind }, 'a picture could not be read');
    throw new HttpError(422, 'that picture could not be read');
  }

  await Promise.all(made.map(({ size, data }) => store(`${key}/${size}.webp`, data)));
  const { width, height } = made[0].info!;
  return { key, width, height };
}

/** The violet line work shown under a drawing on the wall. */
async function stencilOf(bytes: Uint8Array): Promise<Buffer> {
  const { data, info } = await open(bytes)
    .autoOrient()
    .toColourspace('srgb')
    .resize({ width: 960, height: 960, fit: 'inside' })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const { on } = lineWork({ width, height, data }, { pen: 4, widest: 16, specks: 60 });
  for (let i = 0; i < on.length; i++) {
    [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]] = VIOLET;
    data[i * 4 + 3] = on[i] ? 255 : 0;
  }
  return sharp(data, { raw: { width, height, channels: 4 } })
    .resize({ width: sizes.thumb, height: sizes.thumb, fit: 'inside' })
    .webp({ quality: 80, alphaQuality: 80 })
    .toBuffer();
}

/** Removes every size of a picture. The row that pointed at it is already gone. */
export async function dropPicture(key: string | null | undefined): Promise<void> {
  const kind = key?.split('/')[0] as Kind | undefined;
  if (!key || !kind || !Object.hasOwn(kinds, kind)) return;
  const results = await Promise.allSettled(
    kinds[kind].map((size) => discard(`${key}/${size}.webp`)),
  );
  for (const result of results)
    if (result.status === 'rejected') log.error({ err: result.reason, key }, 'picture left behind');
}
