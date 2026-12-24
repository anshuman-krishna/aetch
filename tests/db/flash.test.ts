import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Prisma } from '@prisma/client';
import sharp from 'sharp';
import { POST as openPage, PATCH as editPage } from '@/app/api/artist/route';
import { DELETE as takeDown, PATCH as edit } from '@/app/api/designs/[id]/route';
import { DELETE as unpin, PUT as pin } from '@/app/api/designs/[id]/pin/route';
import { POST as hang } from '@/app/api/designs/route';
import { DELETE as noPicture, PUT as setPicture } from '@/app/api/me/picture/route';
import { daysAgo } from '@/lib/dates';
import { db } from '@/server/db';
import { alike, countVisit, findDesigns, isTaken, plateFields, wallFilters } from '@/server/flash';
import { load } from '@/server/storage';
import { aPerson, call, signedIn } from './world';

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'aetch-flash-'));
  process.env.STORAGE_DIR = dir;
});
afterAll(() => rm(dir, { recursive: true, force: true }));

let n = 0;
async function anArtist(data: Partial<Prisma.UserCreateInput> = {}) {
  const slug = `artist-${++n}`;
  const user = await aPerson({ artist: { create: { name: `Artist ${n}`, slug } }, ...data });
  const artist = await db.artist.findUniqueOrThrow({ where: { userId: user.id } });
  return { user, artist, as: await signedIn(user) };
}

const aDesign = (artistId: string, data: Partial<Prisma.DesignUncheckedCreateInput> = {}) =>
  db.design.create({
    data: {
      title: 'A drawing',
      slug: `drawing-${++n}`,
      imageKey: 'designs/0123456789',
      width: 100,
      height: 100,
      styles: ['BLACKWORK'],
      artistId,
      ...data,
    },
  });

const upload = (fields: object, file?: Uint8Array) => {
  const form = new FormData();
  form.set('fields', JSON.stringify(fields));
  if (file) form.set('file', new Blob([file as BlobPart]));
  return form;
};
const aPicture = () =>
  sharp({ create: { width: 300, height: 200, channels: 3, background: '#fff' } })
    .png()
    .toBuffer();

describe('the wall', () => {
  const titles = async (asked: Record<string, string>) =>
    (await findDesigns(wallFilters.parse(asked))).designs.map(({ title }) => title);

  beforeAll(async () => {
    const { artist } = await anArtist();
    const add = (title: string, data: Partial<Prisma.DesignUncheckedCreateInput>) =>
      aDesign(artist.id, { title, ...data });
    await add('Rose', {
      styles: ['TRADITIONAL'],
      palette: 'COLOUR',
      placement: 'FOREARM',
      pinCount: 2,
    });
    const fox = await add('Fox', { styles: ['GEOMETRIC', 'DOTWORK'], pinCount: 9 });
    const old = await add('Old favourite', { styles: ['TRADITIONAL'], pinCount: 50 });
    await add('On an arm', { kind: 'WORK', styles: ['TRADITIONAL'] });
    const { artist: gone } = await anArtist({ suspendedAt: new Date() });
    await aDesign(gone.id, { title: 'By somebody suspended', pinCount: 99 });

    await db.designDay.createMany({
      data: [
        { designId: fox.id, day: daysAgo(1), views: 10 },
        { designId: old.id, day: daysAgo(40), views: 900 },
      ],
    });
  });

  test('shows the newest first, without finished work or suspended people', async () => {
    expect(await titles({})).toEqual(['Old favourite', 'Fox', 'Rose']);
    expect(await titles({ kind: 'work' })).toEqual(['On an arm']);
  });

  test('filters and sorts', async () => {
    expect(await titles({ style: 'TRADITIONAL' })).toEqual(['Old favourite', 'Rose']);
    expect(await titles({ style: 'TRADITIONAL', palette: 'COLOUR' })).toEqual(['Rose']);
    expect(await titles({ placement: 'FOREARM' })).toEqual(['Rose']);
    expect(await titles({ q: 'fo' })).toEqual(['Fox']);
    expect(await titles({ q: '%' })).toEqual([]);
    expect(await titles({ sort: 'popular' })).toEqual(['Old favourite', 'Fox', 'Rose']);
  });

  test('calls trending what people look at now, not what was big once', async () => {
    expect(await titles({ sort: 'trending' })).toEqual(['Fox']);
    expect(await titles({ sort: 'trending', style: 'TRADITIONAL' })).toEqual([]);
  });

  test('ignores filters it does not know instead of failing', async () => {
    expect(await titles({ style: 'CROCHET', sort: 'random', page: '-3' })).toHaveLength(3);
  });

  test('finds drawings in the same vein by other people', async () => {
    const { artist } = await anArtist();
    const mine = await aDesign(artist.id, { styles: ['DOTWORK', 'GEOMETRIC'] });
    await aDesign(artist.id, { title: 'Also mine', styles: ['DOTWORK'] });
    expect((await alike(mine)).map(({ title }) => title)).toEqual(['Fox']);
  });
});

test('one person looking again and again within the hour counts once', async () => {
  const { artist } = await anArtist();
  const design = await aDesign(artist.id);
  await Promise.all(Array.from({ length: 5 }, () => countVisit(design, 'person-a', 'views')));
  await countVisit(design, 'person-b', 'views');
  await countVisit(design, 'person-a', 'tryOns');
  expect(await db.designDay.findMany({ where: { designId: design.id } })).toMatchObject([
    { views: 2, tryOns: 1 },
  ]);
});

describe('pins', () => {
  test('count each person once, however often they press', async () => {
    const { artist } = await anArtist();
    const { id } = await aDesign(artist.id);
    const [a, b] = await Promise.all([signedIn(await aPerson()), signedIn(await aPerson())]);
    const press = (handler: typeof pin, as?: string) =>
      call(handler, { as, method: handler === pin ? 'PUT' : 'DELETE', params: { id } });

    await Promise.all([press(pin, a), press(pin, a), press(pin, a), press(pin, b)]);
    expect((await db.design.findUniqueOrThrow({ where: { id } })).pinCount).toBe(2);
    expect((await press(unpin, a)).body).toEqual({ pinCount: 1 });
    expect((await press(unpin, a)).body).toEqual({ pinCount: 1 });
    expect((await press(pin)).status).toBe(401);
  });

  test('cannot be put on what is not on the wall', async () => {
    const { artist } = await anArtist({ suspendedAt: new Date() });
    const { id } = await aDesign(artist.id);
    const as = await signedIn(await aPerson());
    expect((await call(pin, { as, method: 'PUT', params: { id } })).status).toBe(404);
  });
});

describe('hanging something up', () => {
  const fields = {
    kind: 'FLASH',
    title: 'Small fox',
    styles: ['DOTWORK'],
    palette: 'BLACK',
    detail: 'SIMPLE',
  };

  test('is for artists, with a real picture and sound fields', async () => {
    const { as, artist } = await anArtist();
    const send = (form: FormData, who = as) => call(hang, { as: who, form });

    const res = await send(
      upload({ ...fields, artistId: 'someone-else', pinCount: 900 }, await aPicture()),
    );
    expect(res).toMatchObject({ status: 200, body: { next: '/studio/flash' } });
    const [design] = await db.design.findMany({ where: { artistId: artist.id } });
    expect(design).toMatchObject({ slug: 'small-fox', pinCount: 0, width: 300, height: 200 });
    expect(await load(`${design.imageKey}/stencil.webp`)).not.toBeNull();

    expect((await send(upload(fields))).status).toBe(400);
    expect((await send(upload({ ...fields, styles: [] }, await aPicture()))).status).toBe(400);
    expect(
      (await send(upload(fields, Buffer.from('<svg onload=alert(1)>'.repeat(3))))).status,
    ).toBe(415);
    expect(
      (await send(upload(fields, await aPicture()), await signedIn(await aPerson()))).status,
    ).toBe(403);
  });

  test('gives a second drawing of the same name an address of its own', async () => {
    const { as, artist } = await anArtist();
    for (let i = 0; i < 2; i++) await call(hang, { as, form: upload(fields, await aPicture()) });
    const slugs = (await db.design.findMany({ where: { artistId: artist.id } })).map((d) => d.slug);
    expect(new Set(slugs).size).toBe(2);
    for (const slug of slugs) expect(slug).toMatch(/^small-fox(-[0-9a-f]{6})?$/);
  });

  test('can only be changed or taken down by the artist who did it', async () => {
    const [owner, other] = await Promise.all([anArtist(), anArtist()]);
    await call(hang, { as: owner.as, form: upload(fields, await aPicture()) });
    const { id, imageKey } = await db.design.findFirstOrThrow({
      where: { artistId: owner.artist.id },
    });
    const change = (as: string, body: object) =>
      call(edit, { as, method: 'PATCH', params: { id }, body });
    const remove = (as: string) => call(takeDown, { as, method: 'DELETE', params: { id } });

    expect((await change(other.as, { title: 'Mine now' })).status).toBe(404);
    expect((await remove(other.as)).status).toBe(404);
    expect((await change(owner.as, { title: 'Big fox', artistId: other.artist.id })).status).toBe(
      200,
    );
    expect(await db.design.findUniqueOrThrow({ where: { id } })).toMatchObject({
      title: 'Big fox',
      artistId: owner.artist.id,
    });
    expect((await remove(owner.as)).status).toBe(200);
    expect(await load(`${imageKey}/full.webp`)).toBeNull();
  });

  test('a one-off that is booked is taken, and cannot be taken down', async () => {
    const { as, artist } = await anArtist();
    const { id } = await aDesign(artist.id, { oneOff: true });
    const look = () => db.design.findUniqueOrThrow({ where: { id }, select: plateFields });
    expect(isTaken(await look())).toBe(false);
    const startsAt = new Date('2027-05-01T10:00:00Z');
    await db.booking.create({
      data: {
        clientName: 'A',
        artistId: artist.id,
        designId: id,
        claimsDesign: true,
        startsAt,
        endsAt: new Date(+startsAt + 3_600_000),
        holdUntil: startsAt,
        timeZone: 'UTC',
        idea: 'this one',
        currency: 'EUR',
      },
    });
    expect(isTaken(await look())).toBe(true);
    expect((await call(takeDown, { as, method: 'DELETE', params: { id } })).status).toBe(409);
  });
});

describe('an artist page', () => {
  const fields = {
    name: 'Ana Ink',
    styles: ['BLACKWORK'],
    timeZone: 'Europe/Lisbon',
    currency: 'EUR',
  };

  test('is opened once, and starts with a usual week', async () => {
    const user = await aPerson();
    const as = await signedIn(user);
    expect((await call(openPage, { as, body: { ...fields, verified: true } })).status).toBe(200);
    const artist = await db.artist.findUniqueOrThrow({
      where: { userId: user.id },
      include: { hours: true },
    });
    expect(artist).toMatchObject({ slug: 'ana-ink', verified: false, timeZone: 'Europe/Lisbon' });
    expect(artist.hours).toHaveLength(5);
    expect((await call(openPage, { as, body: fields })).status).toBe(409);
  });

  test.each([
    ['a time zone nobody lives in', { timeZone: 'Mars/Olympus' }],
    ['a link that runs code', { website: 'javascript:alert(1)' }],
    ['a currency that is not one', { currency: 'XQX' }],
    ['a rate below nothing', { hourlyRate: -5 }],
  ])('refuses %s', async (_, wrong) => {
    const { as } = await anArtist();
    expect((await call(editPage, { as, method: 'PATCH', body: wrong })).status).toBe(400);
  });
});

test('a new avatar replaces the old one, file and all', async () => {
  const user = await aPerson();
  const as = await signedIn(user);
  const put = async () => {
    const res = await call(setPicture, { as, method: 'PUT', form: upload({}, await aPicture()) });
    expect(res.status).toBe(204);
    return (await db.user.findUniqueOrThrow({ where: { id: user.id } })).image!;
  };
  const [first, second] = [await put(), await put()];
  expect(await load(`${first}/thumb.webp`)).toBeNull();
  expect(await load(`${second}/thumb.webp`)).not.toBeNull();
  await call(noPicture, { as, method: 'DELETE' });
  expect(await load(`${second}/thumb.webp`)).toBeNull();
});
