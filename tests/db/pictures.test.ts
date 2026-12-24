import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { GET } from '@/app/files/[kind]/[id]/[size]/route';
import { db } from '@/server/db';
import { dropPicture, keepPicture, sniff, type Kind } from '@/server/pictures';
import { load, store } from '@/server/storage';
import { aPerson, call, signedIn } from './world';

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'aetch-pictures-'));
  process.env.STORAGE_DIR = dir;
});
afterAll(() => rm(dir, { recursive: true, force: true }));

const paper = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#ffffff' } });

const drawing = (width = 900, height = 600) =>
  paper(width, height)
    .composite([
      {
        input: Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path d="M100 100H400V400H100Z" fill="#111"/><path d="M500 80V520" stroke="#111" stroke-width="8"/></svg>`,
        ),
      },
    ])
    .jpeg()
    .toBuffer();

const pictureAt = (path: string, as?: string) => {
  const [kind, id, size] = path.split('/');
  return call(GET, { as, params: { kind, id, size } });
};

test('a file is known by its first bytes, not by its name', async () => {
  const some = paper(8, 8);
  for (const type of ['jpeg', 'png', 'webp', 'avif'] as const)
    expect(sniff(await some.clone().toFormat(type).toBuffer())).toBe(type);
  expect(sniff(await some.clone().gif().toBuffer())).toBeNull();
  expect(sniff(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
  expect(sniff(Buffer.from('%PDF-1.7 and some more bytes'))).toBeNull();
  expect(sniff(Buffer.from('short'))).toBeNull();
});

test('where and with what a photo was taken does not survive the upload', async () => {
  const withPlace = await sharp(await drawing())
    .withExif({
      IFD0: { Make: 'SecretCam', Copyright: 'somebody' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '38/1 42/1 0/1', GPSLongitudeRef: 'W' },
    })
    .toBuffer();
  expect((await sharp(withPlace).metadata()).exif?.toString('latin1')).toContain('SecretCam');

  const { key } = await keepPicture('posts', withPlace);
  for (const size of ['full', 'thumb']) {
    const kept = Buffer.from((await load(`${key}/${size}.webp`))!);
    const meta = await sharp(kept).metadata();
    expect([meta.format, meta.exif, meta.xmp, meta.icc]).toEqual([
      'webp',
      undefined,
      undefined,
      undefined,
    ]);
    expect(kept.includes('SecretCam')).toBe(false);
  }
});

test('a sideways phone photo is stored upright', async () => {
  const sideways = await paper(900, 600).jpeg().withMetadata({ orientation: 6 }).toBuffer();
  expect(await keepPicture('posts', sideways)).toMatchObject({ width: 600, height: 900 });
});

test('big pictures come out in the sizes we serve', async () => {
  const { key, width, height } = await keepPicture('designs', await drawing(3000, 2000));
  expect([width, height]).toEqual([1600, 1067]);
  const thumb = await sharp((await load(`${key}/thumb.webp`))!).metadata();
  expect([thumb.width, thumb.height]).toEqual([480, 320]);
});

test('the stencil keeps lines and hollows out solid black', async () => {
  const { key } = await keepPicture('designs', await drawing());
  const { data, info } = await sharp((await load(`${key}/stencil.webp`))!)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const alphaAt = (x: number, y: number) =>
    data[
      (Math.round((y * info.height) / 600) * info.width + Math.round((x * info.width) / 900)) * 4 +
        3
    ];
  expect(alphaAt(500, 300)).toBeGreaterThan(120);
  expect(alphaAt(250, 250)).toBeLessThan(20);
  expect(alphaAt(700, 300)).toBeLessThan(20);
});

test('things that only claim to be pictures are refused', async () => {
  const refuse = (bytes: Uint8Array) =>
    keepPicture('posts', bytes).then(
      () => 200,
      (e) => e.status,
    );
  const script = Buffer.from('<script>alert(1)</script>'.repeat(4));
  expect(await refuse(script)).toBe(415);
  // the right first bytes and rubbish after them
  expect(await refuse(Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), script]))).toBe(
    422,
  );
  const real = await drawing();
  expect(await refuse(real.subarray(0, real.length / 3))).toBe(422);
  // 90 megapixels of white fit in a few kilobytes
  const bomb = await sharp({
    create: { width: 10_000, height: 9_000, channels: 3, background: '#fff' },
    limitInputPixels: false,
  })
    .png({ compressionLevel: 9 })
    .toBuffer();
  expect(await refuse(bomb)).toBe(422);
}, 30_000);

test('a file with something hidden behind the picture comes out clean', async () => {
  const carrying = Buffer.concat([await drawing(), Buffer.from('<?php system($_GET[0]); ?>')]);
  const { key } = await keepPicture('posts', carrying);
  expect(Buffer.from((await load(`${key}/full.webp`))!).includes('<?php')).toBe(false);
});

test('a key that is not one never reaches the disk', async () => {
  for (const key of ['../../etc/passwd', 'posts/../x/full.webp', 'posts/abc/full.webp', '/etc/x'])
    await expect(load(key)).rejects.toThrow('not a storage key');
  await expect(store('posts/0123456789/full.exe', Buffer.from('x'))).rejects.toThrow();
});

describe('who can open a picture', () => {
  const keep = async (kind: Kind) => (await keepPicture(kind, await drawing())).key;

  test('anybody, for what is on the wall', async () => {
    const key = await keep('designs');
    const res = await pictureAt(`${key}/thumb`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/webp');
    expect(res.headers.get('cache-control')).toContain('public');
  });

  test('only its owner and the artist it was sent to, for a try-on', async () => {
    const [owner, stranger, artist] = await Promise.all([
      aPerson(),
      aPerson(),
      aPerson({ artist: { create: { name: 'Ink', slug: 'ink' } } }),
    ]);
    const imageKey = await keep('tryons');
    const tryOn = await db.tryOn.create({ data: { userId: owner.id, imageKey, widthCm: 8 } });
    const status = async (who?: { id: string }) =>
      (await pictureAt(`${imageKey}/full`, who && (await signedIn(who)))).status;

    expect([await status(), await status(stranger), await status(artist)]).toEqual([404, 404, 404]);
    expect(await status(owner)).toBe(200);

    const { id: artistId } = await db.artist.findUniqueOrThrow({ where: { userId: artist.id } });
    const startsAt = new Date('2027-03-01T10:00:00Z');
    await db.booking.create({
      data: {
        clientId: owner.id,
        clientName: 'A',
        artistId,
        tryOnId: tryOn.id,
        startsAt,
        endsAt: new Date(+startsAt + 3_600_000),
        holdUntil: startsAt,
        timeZone: 'UTC',
        idea: 'a rose',
        currency: 'EUR',
      },
    });
    expect([await status(artist), await status(stranger)]).toEqual([200, 404]);

    const res = await pictureAt(`${imageKey}/full`, await signedIn(owner));
    expect(res.headers.get('cache-control')).toContain('private');
  });

  test('only its owner, for a drawing made from a description', async () => {
    const [owner, stranger] = await Promise.all([aPerson(), aPerson()]);
    const imageKey = await keep('drawings');
    await db.drawing.create({
      data: { userId: owner.id, imageKey, idea: 'a fox', status: 'READY' },
    });
    expect((await pictureAt(`${imageKey}/full`, await signedIn(stranger))).status).toBe(404);
    expect((await pictureAt(`${imageKey}/full`, await signedIn(owner))).status).toBe(200);
  });

  test('nobody, for sizes, kinds and ids that do not exist', async () => {
    const key = await keep('avatars');
    for (const path of [
      `${key}/full`,
      `${key}/original`,
      'secrets/0123456789ab/full',
      'posts/x/full',
    ])
      expect((await pictureAt(path)).status).toBe(404);
  });
});

test('dropping a picture removes every size of it', async () => {
  const { key } = await keepPicture('designs', await drawing());
  await dropPicture(key);
  for (const size of ['full', 'thumb', 'stencil'])
    expect(await load(`${key}/${size}.webp`)).toBeNull();
  await dropPicture(null);
});
