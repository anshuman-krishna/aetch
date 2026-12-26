import { POST as review } from '@/app/api/bookings/[id]/review/route';
import { DELETE as remove } from '@/app/api/comments/[id]/route';
import { POST as write } from '@/app/api/messages/[username]/route';
import { DELETE as letIn, PUT as shut } from '@/app/api/people/[username]/block/route';
import { DELETE as unfollow, PUT as follow } from '@/app/api/people/[username]/follow/route';
import { POST as comment } from '@/app/api/posts/[id]/comments/route';
import { DELETE as unlike, PUT as like } from '@/app/api/posts/[id]/like/route';
import { POST as invite } from '@/app/api/shop/team/route';
import { pairOf } from '@/server/blocks';
import { db, oneAtATime } from '@/server/db';
import { newsFor } from '@/server/live';
import { threadWith } from '@/server/messages';
import { sessionFrom } from '@/server/session';
import { aBooking, aClient, anArtist, done, freeTimes, request, step } from './diary';
import { letters } from './letters';
import { call } from './world';

jest.mock('next/server', () => jest.requireActual('./letters'));
jest.mock('@/server/mail', () => jest.requireActual('./letters'));

beforeEach(letters);

type Somebody = Pick<Awaited<ReturnType<typeof aClient>>, 'as' | 'user'>;

const to = ({ user }: Somebody) => ({ username: user.username! });
const say = ({ as }: Somebody, them: Somebody, body = 'hello') =>
  call(write, { as, params: to(them), body: { body } });
const noMore = ({ as }: Somebody, them: Somebody) =>
  call(shut, { as, method: 'PUT', params: to(them) });
const again = ({ as }: Somebody, them: Somebody) =>
  call(letIn, { as, method: 'DELETE', params: to(them) });
const threadOf = async ({ as }: Somebody, them: Somebody) =>
  threadWith((await sessionFrom(as))!, to(them).username);
const sentBy = ({ user }: Somebody) => db.message.count({ where: { senderId: user.id } });

test.each(['artist', 'client'] as const)('the %s closes the door on a thread', async (side) => {
  const pair = { artist: await anArtist(), client: await aClient() };
  const [me, them] = side === 'artist' ? [pair.artist, pair.client] : [pair.client, pair.artist];
  expect((await say(pair.client, pair.artist)).status).toBe(204);
  expect((await say(pair.artist, pair.client)).status).toBe(204);
  await letters();
  const before = [await sentBy(me), await sentBy(them), await newsFor(me.user.id)];

  expect((await noMore(me, them)).status).toBe(204);
  expect((await noMore(me, them)).status).toBe(204);
  const refused = await say(them, me, 'why?');
  expect(refused.status).toBe(403);
  expect(refused.body.error).toMatch(/ is not taking messages$/);
  // writing to somebody who cannot answer is no conversation either
  expect((await say(me, them)).status).toBe(409);
  expect([await sentBy(me), await sentBy(them), await newsFor(me.user.id)]).toEqual(before);
  expect(await letters()).toEqual([]);

  // both still see what was written, and which side the door is on
  expect(await threadOf(me, them)).toMatchObject({ blocked: { mine: true, theirs: false } });
  expect(await threadOf(them, me)).toMatchObject({ blocked: { mine: false, theirs: true } });
  expect((await threadOf(them, me))!.messages).toHaveLength(2);

  // only whoever closed it opens it
  await again(them, me);
  expect((await say(them, me)).status).toBe(403);
  expect((await again(me, them)).status).toBe(204);
  expect((await say(them, me)).status).toBe(204);
});

test('no times for them, and what they had not been promised falls away', async () => {
  const { artist, client, id, startsAt, booking } = await aBooking();
  await letters();
  await noMore(artist, client);
  expect(await booking()).toMatchObject({ status: 'DECLINED' });
  expect((await booking()).events.at(-1)).toMatchObject({ status: 'DECLINED', by: 'artist' });
  // the time is free again, for everybody but them
  expect(await freeTimes(artist.slug)).toContain(startsAt);
  expect((await letters()).map((letter) => letter.to)).toEqual([client.user.email]);
  const refused = await request(client, artist.slug, startsAt);
  expect(refused.status).toBe(409);
  expect(refused.body.error).toMatch(/ is not taking bookings right now$/);
  expect(await letters()).toEqual([]);
  expect((await request(await aClient(), artist.slug, startsAt)).status).toBe(200);
  expect(await db.booking.count({ where: { id: { not: id }, clientId: client.user.id } })).toBe(0);
});

test('a client takes back what they asked for, and has to open the door to ask again', async () => {
  const { artist, client, startsAt, booking } = await aBooking();
  await letters();
  await noMore(client, artist);
  expect(await booking()).toMatchObject({ status: 'CANCELLED' });
  expect((await letters()).map((letter) => letter.to)).toEqual([artist.user.email]);
  expect((await request(client, artist.slug, startsAt)).status).toBe(409);
  await again(client, artist);
  expect((await request(client, artist.slug, startsAt)).status).toBe(200);
});

test.each(['artist', 'client'] as const)(
  'a booking that stands stays, and the %s can still call it off without a word',
  async (side) => {
    const { artist, client, id, booking } = await aBooking();
    await step(artist.as, id, 'CONFIRMED');
    const [me, them] = side === 'artist' ? [artist, client] : [client, artist];
    await noMore(them, me);
    expect(await booking()).toMatchObject({ status: 'CONFIRMED' });
    await letters();
    expect((await step(me.as, id, 'CANCELLED', { note: 'answer me' })).status).toBe(204);
    expect(await booking()).toMatchObject({ status: 'CANCELLED' });
    expect(JSON.stringify((await booking()).events)).not.toContain('answer me');
    // that it is off they do hear
    const [letter, ...more] = await letters();
    expect(letter).toMatchObject({ to: them.user.email });
    expect(letter.text).not.toContain('answer me');
    expect(more).toEqual([]);
  },
);

const postBy = ({ user }: Somebody) =>
  db.post.create({ data: { authorId: user.id, caption: 'healed' } });

/** What people do to each other in passing. */
const inPassing = ({ as }: Somebody, them: Somebody, post: string) => ({
  follow: () => call(follow, { as, method: 'PUT', params: to(them) }),
  like: () => call(like, { as, method: 'PUT', params: { id: post } }),
  comment: () => call(comment, { as, params: { id: post }, body: { body: 'answer me' } }),
});

test.each(['artist', 'client'] as const)(
  'when the %s closes the door, nothing new goes either way on the wall',
  async (side) => {
    const pair = { artist: await anArtist(), client: await aClient() };
    const [me, them] = side === 'artist' ? [pair.artist, pair.client] : [pair.client, pair.artist];
    const [mine, theirs] = [await postBy(me), await postBy(them)];
    const said = Object.values(inPassing(them, me, mine.id));
    for (const act of [...said, said[2]]) expect((await act()).status).toBeLessThan(300);
    await noMore(me, them);
    await letters();
    const now = async () => ({
      follows: await db.follow.count({
        where: { followingId: { in: [me.user.id, them.user.id] } },
      }),
      likes: await db.postLike.count({ where: { postId: { in: [mine.id, theirs.id] } } }),
      comments: await db.comment.count({ where: { postId: { in: [mine.id, theirs.id] } } }),
      posts: await db.post.findMany({
        where: { id: { in: [mine.id, theirs.id] } },
        orderBy: { id: 'asc' },
        select: { likeCount: true, commentCount: true },
      }),
      news: [await newsFor(me.user.id), await newsFor(them.user.id)],
    });
    const before = await now();
    expect(before).toMatchObject({ follows: 0, likes: 1, comments: 2 });

    for (const [what, act] of Object.entries(inPassing(them, me, mine.id))) {
      const { status, body } = await act();
      expect([what, status]).toEqual([what, 403]);
      expect(body.error).toMatch(/ is not taking (followers|likes|comments)$/);
    }
    for (const [what, act] of Object.entries(inPassing(me, them, theirs.id)))
      expect([what, (await act()).status]).toEqual([what, 409]);
    expect(await now()).toEqual(before);
    expect(await letters()).toEqual([]);

    // what they did before they can take back, and whoever put up the post can clear the rest
    const [first, second] = await db.comment.findMany({ where: { postId: mine.id } });
    const gone = [
      await call(unlike, { as: them.as, method: 'DELETE', params: { id: mine.id } }),
      await call(unfollow, { as: them.as, method: 'DELETE', params: to(me) }),
      await call(remove, { as: them.as, method: 'DELETE', params: { id: first.id } }),
      await call(remove, { as: me.as, method: 'DELETE', params: { id: second.id } }),
    ];
    for (const { status } of gone) expect(status).toBeLessThan(300);
    expect(await now()).toMatchObject({ likes: 0, comments: 0 });

    await again(me, them);
    for (const act of said) expect((await act()).status).toBeLessThan(300);
  },
);

test('a review stays possible, or closing the door would be a way around bad ones', async () => {
  const { artist, client, id } = await aBooking();
  await step(artist.as, id, 'CONFIRMED');
  await done(id);
  await step(artist.as, id, 'COMPLETED');
  await noMore(artist, client);
  await letters();
  const before = await newsFor(artist.user.id);
  const params = { id };
  const said = await call(review, { as: client.as, params, body: { rating: 1, body: 'cold' } });
  expect(said.status).toBeLessThan(300);
  expect(await db.review.count({ where: { bookingId: id } })).toBe(1);
  // but it is not brought to them
  expect(await newsFor(artist.user.id)).toEqual(before);
  expect(await letters()).toEqual([]);
});

test('no invitations to a team, and whoever is on it stays', async () => {
  const [owner, artist] = [await anArtist(), await anArtist()];
  const shop = await db.shop.create({
    data: {
      name: 'Shut',
      slug: 'shut',
      city: 'Lisbon',
      country: 'Portugal',
      ownerId: owner.user.id,
      members: { create: { artistId: owner.artist.id, role: 'RESIDENT', acceptedAt: new Date() } },
    },
  });
  const ask = () => call(invite, { as: owner.as, body: { artist: artist.slug, role: 'GUEST' } });
  await noMore(artist, owner);
  const refused = await ask();
  expect(refused.status).toBe(403);
  expect(refused.body.error).toMatch(/ is not taking invitations$/);
  const team = () => db.shopMember.count({ where: { shopId: shop.id } });
  expect(await team()).toBe(1);
  await again(artist, owner);
  expect((await ask()).status).toBeLessThan(300);
  await noMore(owner, artist);
  expect(await team()).toBe(2);
});

/** Holds what the two are sent through, does something meanwhile, and lets go. */
async function meanwhile<T>(lock: string, start: () => Promise<T>, act: () => Promise<unknown>) {
  const held = { inside: () => {}, go: () => {} };
  const inside = new Promise<void>((resolve) => (held.inside = resolve));
  const go = new Promise<void>((resolve) => (held.go = resolve));
  const holding = db.$transaction(
    async (tx) => {
      await oneAtATime(tx, lock);
      held.inside();
      await go;
    },
    { timeout: 15_000 },
  );
  await inside;
  const waiting = start();
  for (;;) {
    const [{ n }] = await db.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM pg_locks
      WHERE locktype = 'advisory' AND NOT granted
        AND database = (SELECT oid FROM pg_database WHERE datname = current_database())`;
    if (n) break;
  }
  await act();
  held.go();
  await holding;
  return waiting;
}

test('what is on its way when the door closes does not get in', async () => {
  const [artist, client] = [await anArtist(), await aClient()];
  await say(client, artist);
  const [startsAt] = await freeTimes(artist.slug);
  const post = await postBy(artist);
  const close = () => db.block.create({ data: { byId: artist.user.id, onId: client.user.id } });

  const pair = `pair:${pairOf(artist.user.id, client.user.id)}`;
  const written = await meanwhile(pair, () => say(client, artist, 'wait'), close);
  expect(written.status).toBe(403);
  expect(await sentBy(client)).toBe(1);

  for (const act of Object.values(inPassing(client, artist, post.id))) {
    await again(artist, client);
    expect((await meanwhile(pair, act, close)).status).toBe(403);
  }
  expect(await db.follow.count({ where: { followingId: artist.user.id } })).toBe(0);
  expect(await db.post.findUnique({ where: { id: post.id } })).toMatchObject({
    likeCount: 0,
    commentCount: 0,
  });

  await again(artist, client);
  const asked = await meanwhile(
    `artist:${artist.slug}`,
    () => request(client, artist.slug, startsAt),
    close,
  );
  expect(asked.status).toBe(409);
  expect(await db.booking.count({ where: { clientId: client.user.id } })).toBe(0);
});

test('at the same moment: whatever got in first is gone afterwards', async () => {
  for (let i = 0; i < 6; i++) {
    const [artist, client] = [await anArtist(), await aClient()];
    const [startsAt] = await freeTimes(artist.slug);
    const [asked] = await Promise.all([
      request(client, artist.slug, startsAt),
      noMore(artist, client),
    ]);
    expect([200, 409]).toContain(asked.status);
    const made = await db.booking.findMany({ where: { clientId: client.user.id } });
    expect(made.map(({ status }) => status)).toEqual(asked.status === 200 ? ['DECLINED'] : []);
  }
});

test('not on yourself, and not on nobody', async () => {
  const me = await aClient();
  expect((await noMore(me, me)).status).toBe(400);
  const nobody = { ...me, user: { ...me.user, username: 'nobody-at-all' } };
  expect((await noMore(me, nobody)).status).toBe(404);
});
