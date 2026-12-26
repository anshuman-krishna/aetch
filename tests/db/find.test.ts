import { GET } from '@/app/api/find/route';
import { GET as robots } from '@/app/robots.txt/route';
import { GET as sitemap } from '@/app/sitemap.xml/route';
import { db } from '@/server/db';
import { aPerson, call } from './world';

const look = async (q: string) =>
  (await call(GET, { path: `/api/find?${new URLSearchParams({ q })}` })).body.found;

async function anArtist(name: string, city: string, suspendedAt: Date | null = null) {
  const slug = name.toLowerCase();
  const artist = { create: { name, slug, city, timeZone: 'UTC', currency: 'EUR' } };
  const { artist: made } = await db.user.findUniqueOrThrow({
    where: { id: (await aPerson({ artist, suspendedAt })).id },
    select: { artist: { select: { id: true } } },
  });
  await db.design.create({
    data: {
      artistId: made!.id,
      title: `Moth of ${name}`,
      slug: `moth-${slug}`,
      imageKey: `designs/${slug}`,
      width: 10,
      height: 10,
    },
  });
}

test('drawings, artists and shops, by name or by city', async () => {
  await anArtist('Odile', 'Lyon');
  const owner = { connect: { id: (await aPerson()).id } };
  await db.shop.create({
    data: { name: 'Quai 9', slug: 'quai-9', city: 'Lyon', country: 'France', owner },
  });
  expect(await look('moth')).toEqual([
    {
      href: '/flash/moth-odile',
      label: 'Moth of Odile',
      what: expect.stringMatching(/^No\. \d+, Odile$/),
      picture: 'designs/odile',
    },
  ]);
  expect((await look('lyon')).map((place: { href: string }) => place.href)).toEqual([
    '/artists/odile',
    '/shops/quai-9',
  ]);
  // these two mean something to the database, and nothing to somebody looking for them
  expect(await look('%%')).toEqual([]);
  expect(await look('__')).toEqual([]);
});

test('nobody who was suspended turns up', async () => {
  await anArtist('Ghost', 'Lyon', new Date());
  await anArtist('Ghostly', 'Lyon');
  const found: { label: string }[] = await look('ghost');
  expect(found.map(({ label }) => label).sort()).toEqual(['Ghostly', 'Moth of Ghostly']);
});

test('search engines get what is on the wall, and are asked to leave people alone', async () => {
  await anArtist('Vera', 'Porto');
  await anArtist('Vanished', 'Porto', new Date());
  const { body, headers } = await call(sitemap);
  expect(headers.get('content-type')).toBe('application/xml');
  const listed = [...body.matchAll(/<loc>http:\/\/localhost:3000([^<]*)<\/loc>/g)].map(
    ([, path]: string[]) => path,
  );
  for (const path of ['/', '/flash/moth-vera', '/artists/vera', '/shops', '/notes/aftercare'])
    expect(listed).toContain(path);
  expect(listed.filter((path) => path.includes('vanished'))).toEqual([]);

  const { body: asked } = await call(robots);
  expect(asked).toContain('Disallow: /people/\nDisallow: /wall\n');
  expect(asked).toContain('Sitemap: http://localhost:3000/sitemap.xml');
});

test('one letter is not enough to look for', async () => {
  expect((await call(GET, { path: '/api/find?q=a' })).status).toBe(400);
  expect((await call(GET, {})).status).toBe(400);
});
