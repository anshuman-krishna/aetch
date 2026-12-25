import { GET as live } from '@/app/api/live/route';
import { POST as write } from '@/app/api/messages/[username]/route';
import { db } from '@/server/db';
import { nudge } from '@/server/live';
import { notify } from '@/server/notices';
import { aPerson, call, signedIn } from './world';

jest.mock('next/server', () => jest.requireActual('./letters'));
jest.mock('@/server/mail', () => jest.requireActual('./letters'));

jest.setTimeout(30_000);

const pages: { leave: () => void }[] = [];
afterEach(() => pages.splice(0).forEach(({ leave }) => leave()));

/** An open page. It hears once at the start how things are. */
async function aPage(as: string, gone = new AbortController()) {
  const res = await live(
    new Request('http://localhost:3000/api/live', {
      headers: { cookie: as, 'x-forwarded-for': '198.51.100.7' },
      signal: gone.signal,
    }),
  );
  expect(res.status).toBe(200);
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  const page = {
    res,
    leave: () => gone.abort(),
    hears: async () => (await reader.read()).value?.match(/^data: (.+)\n\n$/)?.[1],
  };
  pages.push(page);
  return page;
}

const nothingYet = '0.0.0';
const lines = () =>
  db.$queryRaw<{ pid: number }[]>`
    SELECT pid FROM pg_stat_activity
    WHERE datname = current_database() AND query LIKE 'LISTEN %'`;

/** On a busy computer the database can take seconds to see that somebody has hung up. */
async function until(done: () => Promise<boolean>) {
  const patience = Date.now() + 20_000;
  while (!(await done()) && Date.now() < patience) await new Promise((r) => setTimeout(r, 50));
  expect(await done()).toBe(true);
}

test('needs somebody signed in', async () => {
  expect((await call(live)).status).toBe(401);
});

test('a page hears about its own news and nothing of anybody else’s', async () => {
  const artist = await aPerson({
    artist: { create: { name: 'Artist', slug: 'artist', timeZone: 'UTC', currency: 'EUR' } },
  });
  const [client, third] = [await aPerson(), await aPerson()];
  const as = await signedIn(client);
  const [theirs, mine, other] = [
    await aPage(await signedIn(artist)),
    await aPage(as),
    await aPage(await signedIn(third)),
  ];
  expect(theirs.res.headers.get('content-type')).toBe('text/event-stream');
  for (const page of [theirs, mine, other]) expect(await page.hears()).toBe(nothingYet);

  await call(write, { as, params: { username: artist.username! }, body: { body: 'secret words' } });
  expect(await theirs.hears()).toMatch(/^1\.0\.\d+$/);
  // whoever wrote it may have a second page open
  expect(await mine.hears()).toMatch(/^0\.0\.\d+$/);
  // had the third page been told about the message, that would come before this
  await notify(third.id, { kind: 'SHOP', text: 'hello', href: '/' });
  expect(await other.hears()).toBe('0.1.0');
});

test('what is taken back was never said', async () => {
  const person = await aPerson();
  const page = await aPage(await signedIn(person));
  await page.hears();
  await db
    .$transaction(async (tx) => {
      await nudge([person.id], tx);
      throw new Error('no');
    })
    .catch(() => {});
  await notify(person.id, { kind: 'SHOP', text: 'hello', href: '/' });
  expect(await page.hears()).toBe('0.1.0');
});

test('one line to the database for all pages, and none when the last has gone', async () => {
  const person = await aPerson();
  const as = await signedIn(person);
  const [first, second] = [await aPage(as), await aPage(as)];
  expect(await lines()).toHaveLength(1);
  first.leave();
  await second.hears();
  await nudge([person.id]);
  expect(await second.hears()).toBe(nothingYet);
  second.leave();
  await until(async () => !(await lines()).length);
});

test('nobody can hold more than a dozen open, the oldest goes', async () => {
  const as = await signedIn(await aPerson());
  const first = await aPage(as);
  await first.hears();
  const rest = [];
  for (let i = 0; i < 12; i++) rest.push(await aPage(as));
  expect(await first.hears()).toBeUndefined();
  expect(await rest[0].hears()).toBe(nothingYet);
  expect(await rest[11].hears()).toBe(nothingYet);
});

test('a page that has gone before it was let in holds nothing open', async () => {
  const gone = new AbortController();
  gone.abort();
  const page = await aPage(await signedIn(await aPerson()), gone);
  expect(await page.hears()).toBeUndefined();
  await until(async () => !(await lines()).length);
});

test('when the line breaks the pages are let go, so that they connect again', async () => {
  const as = await signedIn(await aPerson());
  const page = await aPage(as);
  await page.hears();
  const [{ pid }] = await lines();
  await db.$queryRaw`SELECT pg_terminate_backend(${pid}::int)`;
  expect(await page.hears()).toBeUndefined();
  const again = await aPage(as);
  expect(await again.hears()).toBe(nothingYet);
});
