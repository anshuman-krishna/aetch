import { DELETE as leave, PUT as join } from '@/app/api/artist/shops/[id]/route';
import { PATCH as editShop, POST as openShop } from '@/app/api/shop/route';
import { DELETE as remove, PATCH as changeRole } from '@/app/api/shop/team/[id]/route';
import { POST as invite } from '@/app/api/shop/team/route';
import { db } from '@/server/db';
import { findShop, findShops, shopCities } from '@/server/shops';
import { aPerson, call, signedIn } from './world';

const fields = { name: 'Low Tide', city: 'New York', country: 'United States' };
let count = 0;

async function anOwner(shop: Partial<typeof fields> = {}) {
  const user = await aPerson();
  const as = await signedIn(user);
  const res = await call(openShop, { as, body: { ...fields, ...shop } });
  expect(res).toMatchObject({ status: 200, body: { next: '/studio/shop' } });
  const saved = await db.shop.findUniqueOrThrow({ where: { ownerId: user.id } });
  return { user, as, shop: saved };
}

async function anArtist(name = `Artist ${++count}`) {
  const user = await aPerson({
    artist: { create: { name, slug: name.toLowerCase().replace(' ', '-') } },
  });
  const artist = await db.artist.findUniqueOrThrow({ where: { userId: user.id } });
  return { user, artist, as: await signedIn(user) };
}

const team = async (slug: string) =>
  (await findShop(slug))!.members.map(({ artist }) => artist.name);

describe('opening a shop', () => {
  test('puts its owner on the team when they tattoo', async () => {
    const { as, user } = await anArtist('June');
    await call(openShop, { as, body: { ...fields, name: 'Pier' } });
    const shop = await db.shop.findUniqueOrThrow({ where: { ownerId: user.id } });
    expect(shop.slug).toBe('pier');
    expect(await team('pier')).toEqual(['June']);
  });

  test('works once per person, also when they press twice', async () => {
    const as = await signedIn(await aPerson());
    const tries = await Promise.all(
      Array.from({ length: 6 }, () => call(openShop, { as, body: { ...fields, name: 'Twice' } })),
    );
    expect(tries.map(({ status }) => status).toSorted()).toEqual([200, 409, 409, 409, 409, 409]);
    expect(await db.shop.count({ where: { name: 'Twice' } })).toBe(1);
  });

  test('takes a place from a map link, and refuses one that is not', async () => {
    const { as, shop } = await anOwner({ name: 'Placed' });
    const edit = (body: object) => call(editShop, { as, method: 'PATCH', body });
    await edit({ spot: 'https://maps.example/@40.677,-74.012,17z' });
    const now = () => db.shop.findUniqueOrThrow({ where: { id: shop.id } });
    expect(await now()).toMatchObject({ latitude: 40.677, longitude: -74.012 });
    expect(await edit({ spot: 'around the corner' })).toMatchObject({ status: 400 });
    await edit({ name: 'Renamed' });
    expect(await now()).toMatchObject({ latitude: 40.677, name: 'Renamed', slug: 'placed' });
    await edit({ spot: null });
    expect(await now()).toMatchObject({ latitude: null, longitude: null });
  });

  test.each([
    { website: 'javascript:alert(1)' },
    { phone: '<b>1</b>' },
    { email: 'nope' },
    { name: 'x' },
  ])('refuses %j', async (wrong) => {
    const as = await signedIn(await aPerson());
    expect((await call(openShop, { as, body: { ...fields, ...wrong } })).status).toBe(400);
  });

  test('ignores fields that are not on the form', async () => {
    const { as, shop, user } = await anOwner({ name: 'Plain' });
    const other = await aPerson();
    await call(editShop, { as, method: 'PATCH', body: { verified: true, ownerId: other.id } });
    expect(await db.shop.findUnique({ where: { id: shop.id } })).toMatchObject({
      verified: false,
      ownerId: user.id,
    });
  });
});

describe('the team', () => {
  test('an artist is on it only after they said yes', async () => {
    const owner = await anOwner({ name: 'Asked' });
    const { user, artist, as } = await anArtist('Mateo');
    const ask = await call(invite, {
      as: owner.as,
      body: { artist: `@${user.username!.toUpperCase()}`, role: 'GUEST' },
    });
    expect(ask.status).toBe(204);
    expect(await team('asked')).toEqual([]);
    expect(await db.notification.findMany({ where: { userId: user.id } })).toMatchObject([
      { kind: 'SHOP', text: 'Asked would like you on their team', href: '/studio/profile' },
    ]);

    const params = { id: owner.shop.id };
    expect((await call(join, { as, method: 'PUT', params })).status).toBe(204);
    expect(await team('asked')).toEqual(['Mateo']);
    expect(await db.notification.count({ where: { userId: owner.user.id } })).toBe(1);
    // saying yes twice does not tell the owner twice
    expect((await call(join, { as, method: 'PUT', params })).status).toBe(404);

    expect((await call(leave, { as, method: 'DELETE', params })).status).toBe(204);
    expect(await team('asked')).toEqual([]);
    expect(artist.id).toBeTruthy();
  });

  test('nobody can say yes for somebody else, or join uninvited', async () => {
    const owner = await anOwner({ name: 'Closed' });
    const asked = await anArtist();
    const stranger = await anArtist();
    await call(invite, {
      as: owner.as,
      body: { artist: asked.user.username, role: 'RESIDENT' },
    });
    const params = { id: owner.shop.id };
    expect((await call(join, { as: stranger.as, method: 'PUT', params })).status).toBe(404);
    expect((await call(join, { as: owner.as, method: 'PUT', params })).status).toBe(403);
    expect(await team('closed')).toEqual([]);
  });

  test('an owner only changes their own', async () => {
    const mine = await anOwner({ name: 'Mine' });
    const theirs = await anOwner({ name: 'Theirs' });
    const { artist, as, user } = await anArtist();
    await call(invite, { as: theirs.as, body: { artist: user.username, role: 'RESIDENT' } });
    await call(join, { as, method: 'PUT', params: { id: theirs.shop.id } });

    const params = { id: artist.id };
    const role = { as: mine.as, method: 'PATCH', params, body: { role: 'APPRENTICE' } };
    expect((await call(changeRole, role)).status).toBe(404);
    expect((await call(remove, { as: mine.as, method: 'DELETE', params })).status).toBe(404);
    expect(await team('theirs')).toHaveLength(1);

    expect((await call(changeRole, { ...role, as: theirs.as })).status).toBe(204);
    expect((await call(remove, { as: theirs.as, method: 'DELETE', params })).status).toBe(204);
    expect(await team('theirs')).toEqual([]);
  });

  test('asking twice, or for nobody, says so', async () => {
    const owner = await anOwner({ name: 'Eager' });
    const { user } = await anArtist();
    const ask = (artist: string) => call(invite, { as: owner.as, body: { artist, role: 'GUEST' } });
    expect((await ask(user.username!)).status).toBe(204);
    expect((await ask(user.username!)).status).toBe(409);
    expect(await ask('nobody-at-all')).toMatchObject({
      status: 404,
      body: { error: 'an artist called that does not exist' },
    });
    expect(await db.notification.count({ where: { userId: user.id } })).toBe(1);
  });
});

test('cities are counted however they were typed, and suspended owners do not show', async () => {
  await db.shop.deleteMany();
  await anOwner({ name: 'One', city: 'Porto', country: 'Portugal' });
  await anOwner({ name: 'Two', city: 'porto', country: 'portugal' });
  await anOwner({ name: 'Three', city: 'Faro', country: 'Portugal' });
  const gone = await anOwner({ name: 'Four', city: 'Faro', country: 'Portugal' });
  await db.user.update({ where: { id: gone.user.id }, data: { suspendedAt: new Date() } });

  expect((await shopCities()).map(({ slug, count }) => [slug, count])).toEqual([
    ['porto', 2],
    ['faro', 1],
  ]);
  const { total } = await findShops({ city: 'PORTO', page: 1 });
  expect(total).toBe(2);
  expect((await findShops({ q: 'thr', page: 1 })).shops.map(({ name }) => name)).toEqual(['Three']);
  expect(await findShop('four')).toBeNull();
});
