import type { Prisma } from '@prisma/client';
import { PATCH as editArtist } from '@/app/api/artist/route';
import {
  artistCities,
  artistFilters,
  findArtists,
  similarArtists,
  styleShares,
} from '@/server/artists';
import { db } from '@/server/db';
import type { Me } from '@/server/session';
import { aPerson, call, signedIn } from './world';

let count = 0;
async function anArtist(
  name: string,
  data: Partial<Prisma.ArtistCreateWithoutUserInput> = {},
  user: Partial<Prisma.UserCreateInput> = {},
) {
  const person = await aPerson({
    ...user,
    artist: { create: { name, slug: `artist-${++count}`, styles: ['BLACKWORK'], ...data } },
  });
  return db.artist.findUniqueOrThrow({ where: { userId: person.id } });
}

const draw = (artistId: string, data: Partial<Prisma.DesignUncheckedCreateInput> = {}) =>
  db.design.create({
    data: {
      title: 'Rose',
      slug: `rose-${++count}`,
      styles: ['BLACKWORK'],
      imageKey: `designs/${count}`,
      width: 100,
      height: 100,
      palette: 'BLACK',
      detail: 'SIMPLE',
      artistId,
      ...data,
    },
  });

const names = async (asked: Record<string, string>, me: { id: string } | null = null) =>
  (await findArtists(artistFilters.parse(asked), me as Me | null)).artists.map(({ name }) => name);

describe('the list of artists', () => {
  let ada: Awaited<ReturnType<typeof anArtist>>;
  let bo: typeof ada;
  beforeAll(async () => {
    ada = await anArtist('Ada Ink', { city: 'Lisbon', styles: ['BLACKWORK', 'DOTWORK'] });
    bo = await anArtist('Bo Needle', { city: 'lisbon', styles: ['JAPANESE'] });
    await anArtist('Cy Moth', {
      city: 'Berlin',
      styles: ['JAPANESE', 'DOTWORK'],
      takingBookings: false,
    });
    await anArtist('Gone', { city: 'Berlin' }, { suspendedAt: new Date() });
    await draw(bo.id, { pinCount: 9 });
    await draw(ada.id, { pinCount: 3 });
  });

  test('shows the most pinned first, and nobody who is suspended', async () => {
    expect(await names({})).toEqual(['Bo Needle', 'Ada Ink', 'Cy Moth']);
  });

  test.each([
    [{ style: 'DOTWORK' }, ['Ada Ink', 'Cy Moth']],
    [{ city: 'LISBON' }, ['Bo Needle', 'Ada Ink']],
    [{ open: 'yes', style: 'JAPANESE' }, ['Bo Needle']],
    [{ q: 'moth' }, ['Cy Moth']],
    [{ q: '%' }, []],
    [{ sort: 'new' }, ['Cy Moth', 'Bo Needle', 'Ada Ink']],
    [{ style: 'NONSENSE', sort: 'nonsense', page: '-4' }, ['Bo Needle', 'Ada Ink', 'Cy Moth']],
  ])('filters by %j', async (asked, found) => {
    expect(await names(asked)).toEqual(found);
  });

  test('puts what somebody likes first when they are signed in', async () => {
    const fan = await aPerson({ taste: ['DOTWORK'] });
    // cy lists dotwork among two styles just like ada, so what was pinned decides
    const design = await draw(ada.id, { styles: ['BLACKWORK'] });
    await db.pin.create({ data: { userId: fan.id, designId: design.id } });
    expect(await names({}, fan)).toEqual(['Ada Ink', 'Cy Moth', 'Bo Needle']);
    expect(await names({ sort: 'popular' }, fan)).toEqual(['Bo Needle', 'Ada Ink', 'Cy Moth']);
  });

  test('knows the cities, however they were typed', async () => {
    expect((await artistCities()).toSorted()).toEqual(['Berlin', 'Lisbon', 'lisbon']);
  });

  test('finds others with the same hand, never the artist themselves', async () => {
    const found = await similarArtists(ada);
    expect(found.map(({ name }) => name)).toEqual(['Cy Moth']);
  });
});

test('style shares come from the drawings and add up to one', async () => {
  const artist = await anArtist('Dot');
  expect(await styleShares(artist.id)).toEqual([]);
  await draw(artist.id, { styles: ['DOTWORK'] });
  await draw(artist.id, { styles: ['DOTWORK', 'GEOMETRIC'] });
  const shares = await styleShares(artist.id);
  expect(shares.map(({ style }) => style)).toEqual(['DOTWORK', 'GEOMETRIC']);
  expect(shares[0].share).toBeCloseTo(0.75, 9);
  expect(shares[1].share).toBeCloseTo(0.25, 9);
});

test('an artist edits their own page and nothing that is not on the form', async () => {
  const artist = await anArtist('Eve');
  const as = await signedIn({ id: artist.userId });
  const done = await call(editArtist, {
    as,
    method: 'PATCH',
    body: { city: 'Porto', takingBookings: false, verified: true, userId: 'x', slug: 'mine' },
  });
  expect(done.status).toBe(204);
  expect(await db.artist.findUnique({ where: { id: artist.id } })).toMatchObject({
    city: 'Porto',
    takingBookings: false,
    verified: false,
    userId: artist.userId,
    slug: artist.slug,
  });
});
