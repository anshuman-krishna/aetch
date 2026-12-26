import { readdirSync } from 'node:fs';
import { expect, hasNoOverflow, readsWell, signIn, sql, test } from './world';

interface Row {
  path: string;
  as?: string;
  status?: number;
  /** finds what `:id` stands for */
  id?: string;
}

const BOOKING = `SELECT b."id" FROM "Booking" b JOIN "User" u ON u."id" = b."clientId"
  JOIN "Artist" a ON a."id" = b."artistId"`;

/** Every page once, for whoever it is meant for. */
const pages: Row[] = [
  { path: '/' },
  { path: '/sign-in' },
  { path: '/flash' },
  { path: '/flash?kind=work' },
  { path: '/flash/emperor-moth' },
  { path: '/try-on' },
  { path: '/try-on?stencil' },
  { path: '/artists' },
  { path: '/artists/tomas-reuter' },
  { path: '/artists/tomas-reuter?show=work' },
  { path: '/shops' },
  { path: '/shops/studio-nachtfalter' },
  { path: '/shops/in/berlin' },
  { path: '/wall' },
  { path: '/wall?show=liked' },
  { path: '/wall/:id', id: `SELECT "id" FROM "Post" ORDER BY "commentCount" DESC LIMIT 1` },
  { path: '/wall/tagged/healed' },
  { path: '/people/noor' },
  { path: '/people/noor?show=liked' },
  { path: '/events' },
  { path: '/events?over' },
  { path: '/events/:id', id: `SELECT "slug" AS "id" FROM "Event" WHERE "name" = 'Hafennadel'` },
  { path: '/notes' },
  { path: '/notes/before-your-first-tattoo' },
  { path: '/notes/aftercare' },
  { path: '/notes/choosing-a-style' },
  { path: '/notes/what-we-keep' },
  { path: '/notes/anything-else', status: 404 },
  { path: '/no-such-page', status: 404 },
  { path: '/pinned', as: 'noor' },
  { path: '/sheets/:id', as: 'noor', id: `SELECT "id" FROM "Sheet" LIMIT 1` },
  { path: '/try-on/kept', as: 'noor' },
  { path: '/draw', as: 'noor' },
  { path: '/draw?cover', as: 'noor' },
  { path: '/artists/wren-halloran/book', as: 'noor' },
  { path: '/bookings', as: 'noor' },
  {
    path: '/bookings/:id',
    as: 'noor',
    id: `${BOOKING} WHERE u."username" = 'noor' AND a."slug" = 'wren-halloran'`,
  },
  {
    path: '/bookings/:id',
    as: 'mateo',
    id: `${BOOKING} WHERE u."username" = 'noor' AND a."slug" = 'mateo-quiroz'`,
  },
  { path: '/messages', as: 'noor' },
  { path: '/messages', as: 'ida' },
  { path: '/messages/rui', as: 'otis' },
  { path: '/messages/rui?before=nonsense', as: 'otis' },
  { path: '/notices', as: 'noor' },
  { path: '/wall?show=following', as: 'noor' },
  { path: '/wall/new', as: 'noor' },
  { path: '/admin', as: 'ida' },
  { path: '/admin/people', as: 'ida' },
  { path: '/admin/people?q=tomas', as: 'ida' },
  {
    path: '/admin/people/:id',
    as: 'ida',
    id: `SELECT "id" FROM "User" WHERE "username" = 'tomas'`,
  },
  { path: '/admin/log', as: 'ida' },
  { path: '/admin/events/new', as: 'ida' },
  {
    path: '/admin/events/:id',
    as: 'ida',
    id: `SELECT "id" FROM "Event" WHERE "name" = 'Tinta Norte'`,
  },
  { path: '/admin', as: 'noor', status: 404 },
  { path: '/settings', as: 'noor' },
  { path: '/settings/two-factor', as: 'noor' },
  { path: '/welcome/artist', as: 'noor' },
  { path: '/welcome/shop', as: 'noor' },
  { path: '/studio', as: 'tomas' },
  { path: '/studio/bookings', as: 'tomas' },
  { path: '/studio/hours', as: 'tomas' },
  { path: '/studio/flash', as: 'tomas' },
  { path: '/studio/flash/new', as: 'tomas' },
  {
    path: '/studio/flash/:id',
    as: 'tomas',
    id: `SELECT "id" FROM "Design" WHERE "slug" = 'emperor-moth'`,
  },
  { path: '/studio/profile', as: 'wren' },
  { path: '/studio/shop', as: 'tomas' },
  { path: '/studio/shop-bookings', as: 'tomas' },
];

/** On the way in, which is walked in sign-in.spec.ts. */
const onTheWayIn = ['/sign-in/open', '/sign-in/code', '/welcome'];

for (const colorScheme of ['light', 'dark'] as const)
  for (const { path: pattern, as, status = 200, id } of pages)
    test(`${pattern}${as ? ` as ${as}` : ''} reads well by ${colorScheme === 'light' ? 'day' : 'night'}`, async ({
      page,
      be,
    }) => {
      const path = id ? pattern.replace(':id', (await sql<{ id: string }>(id))[0].id) : pattern;
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      if (as) await be(as);
      const answer = await page.goto(path);
      // the error pages and the sign-in read well too, so make sure this is the page itself
      expect(answer?.status()).toBe(status);
      await readsWell(page);
      await expect(page).toHaveURL(path);
    });

test('a word that is longer than the screen breaks, and pushes nothing aside', async ({
  page,
  context,
}, { project }) => {
  // 79 letters, and a real one. a pasted address gets there sooner
  const word = 'Donaudampfschiffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft';
  const address = `https://example.test/${word}/${word}`;
  const who = `long-${project.name}`;
  await sql(
    `INSERT INTO "User" ("id", "email", "username", "name", "bio")
     VALUES ('c' || substr(md5(random()::text), 1, 24), $1 || '@example.test', $1, $2, $3)`,
    [who, word, address],
  );
  await signIn(context, who);
  const put = async (path: string, what: object) => {
    const headers = { 'sec-fetch-site': 'same-origin' };
    const answer = await page.request.post(`/api/${path}`, { ...what, headers });
    expect([path, answer.ok()]).toEqual([path, true]);
  };
  const place = { name: word, city: word, country: word, website: address };
  const more = { bio: address, styles: [], timeZone: 'Europe/Vienna', currency: 'EUR' };
  await put('artist', { data: { ...place, ...more } });
  await put('shop', { data: { ...place, description: address } });
  await put('messages/ines', { data: { body: address } });
  await put('posts', { multipart: { fields: JSON.stringify({ caption: address }) } });
  const [{ artist, shop, post }] = await sql<Record<string, string>>(
    `SELECT a."slug" AS "artist", s."slug" AS "shop", p."id" AS "post" FROM "User" u
     JOIN "Artist" a ON a."userId" = u."id" JOIN "Shop" s ON s."ownerId" = u."id"
     JOIN "Post" p ON p."authorId" = u."id" WHERE u."username" = $1`,
    [who],
  );
  await put(`posts/${post}/comments`, { data: { body: word } });

  for (const path of [
    `/people/${who}`,
    '/artists?q=donau',
    `/artists/${artist}`,
    '/shops?q=donau',
    `/shops/${shop}`,
    `/wall/${post}`,
    '/messages',
    '/messages/ines',
    '/studio/shop',
  ])
    await test.step(path, async () => {
      await page.goto(path);
      await expect(page.getByRole('main')).toContainText('Donaudampf');
      await hasNoOverflow(page);
    });
});

test('no page is left out of the list', () => {
  const all = readdirSync('src/app', { recursive: true, encoding: 'utf8' })
    .map((file) => `/${file.replaceAll('\\', '/')}`)
    .filter((file) => file.endsWith('/page.tsx'))
    .map((file) => file.slice(0, -'/page.tsx'.length) || '/');
  expect(all).toContain('/flash/[slug]');
  // the page called /flash/new is not one more /flash/[slug], so the plainest one that fits counts
  const plainest = [...all].sort((a, b) => a.split('[').length - b.split('[').length);
  const pageOf = (path: string) =>
    plainest.find((page) => new RegExp(`^${page.replace(/\[\w+\]/g, '[^/]+')}$`).test(path));
  const listed = new Set(pages.map(({ path }) => pageOf(path.split('?')[0])));
  expect(all.filter((page) => !listed.has(page) && !onTheWayIn.includes(page))).toEqual([]);
});

test('day or night, as somebody likes it, also without an account', async ({ page, context }) => {
  const wall = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  // one after the other: what was picked before the page listens is not a change any more
  const pick = async (...names: string[]) => {
    for (const name of names) await page.getByText(name, { exact: true }).click();
  };
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/notes');
  const day = await wall();
  await expect(async () => {
    await pick('Day', 'Night');
    expect(await wall()).not.toBe(day);
  }).toPass();
  // from now on the server draws it that way, so nothing flashes
  const next = await page.request.get('/flash');
  expect(await next.text()).toMatch(/<html[^>]* data-theme="dark"/);

  await page.reload();
  await expect(page.getByRole('radio', { name: 'Night' })).toBeChecked();
  await expect(async () => {
    await pick('Day', 'Like the device');
    expect((await context.cookies()).map(({ name }) => name)).not.toContain('theme');
  }).toPass();
  expect(await wall()).toBe(day);
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(await wall()).not.toBe(day);
});
