import { readdirSync, readFileSync } from 'node:fs';
import { PUT as join } from '@/app/api/artist/shops/[id]/route';
import { POST as review } from '@/app/api/bookings/[id]/review/route';
import { DELETE as remove } from '@/app/api/comments/[id]/route';
import { DELETE as goodbye } from '@/app/api/me/route';
import { POST as write } from '@/app/api/messages/[username]/route';
import { DELETE as letIn, PUT as shut } from '@/app/api/people/[username]/block/route';
import { DELETE as unfollow, PUT as follow } from '@/app/api/people/[username]/follow/route';
import { POST as comment } from '@/app/api/posts/[id]/comments/route';
import { DELETE as unlike, PUT as like } from '@/app/api/posts/[id]/like/route';
import { DELETE as takeOff } from '@/app/api/shop/team/[id]/route';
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
  // nobody answered that one, so it falls away
  await noMore(owner, artist);
  expect(await team()).toBe(1);
  await again(owner, artist);
  await ask();
  const joined = await call(join, { as: artist.as, method: 'PUT', params: { id: shop.id } });
  expect(joined.status).toBeLessThan(300);
  await noMore(owner, artist);
  expect(await team()).toBe(2);
});

interface Try {
  act: () => ReturnType<typeof call>;
  /** what they are told, when it does not go through */
  no?: RegExp;
  /** what is heard on the other side of the door */
  news?: RegExp;
}

test('whatever they try in front of a closed door, only what is off gets through', async () => {
  // two artists with a shop each, who have had to do with each other in every way there is
  const [me, them] = [await anArtist({ name: 'Inside' }), await anArtist({ name: 'Outside' })];
  const [mine, theirs] = await Promise.all(
    [me, them].map(({ user, slug }) =>
      db.shop.create({
        data: { name: `At ${slug}`, slug, city: 'Porto', country: 'Portugal', ownerId: user.id },
      }),
    ),
  );
  const agreed = async (client: Somebody, artist: typeof me) => {
    const [soonest] = await freeTimes(artist.slug);
    const { body } = await request(client, artist.slug, soonest);
    const id = (body.next as string).split('/').at(-1)!;
    expect((await step(artist.as, id, 'CONFIRMED')).status).toBe(204);
    return id;
  };
  const invited = ({ as }: Somebody, { slug }: typeof me) =>
    call(invite, { as, body: { artist: slug, role: 'GUEST' } });
  const joins = ({ as }: Somebody, { id }: typeof mine) =>
    call(join, { as, method: 'PUT', params: { id } });

  const [sat, ahead] = [await agreed(them, me), await agreed(them, me)];
  const [due, later] = [await agreed(me, them), await agreed(me, them)];
  await agreed(them, me);
  await done(sat);
  await done(due);
  await step(me.as, sat, 'COMPLETED');
  await invited(them, me);
  expect((await joins(me, theirs)).status).toBe(204);
  expect((await invited(me, them)).status).toBe(204);
  const post = await postBy(me);
  const [free] = await freeTimes(me.slug);

  await noMore(me, them);
  await letters();
  const { as } = them;
  const note = 'answer me';
  const { follow: follows, like: likes, comment: comments } = inPassing(them, me, post.id);
  const tries: Record<string, Try> = {
    writes: { act: () => say(them, me), no: / is not taking messages$/ },
    follows: { act: follows, no: / is not taking followers$/ },
    likes: { act: likes, no: / is not taking likes$/ },
    comments: { act: comments, no: / is not taking comments$/ },
    invites: { act: () => invited(them, me), no: / is not taking invitations$/ },
    'joins, asked before': { act: () => joins(them, mine), no: /^that invitation does not exist$/ },
    'asks for a time': {
      act: () => request(them, me.slug, free, { shop: theirs.slug }),
      no: / is not taking bookings right now$/,
    },
    'says how it was': {
      act: () => call(review, { as, params: { id: sat }, body: { rating: 1, body: note } }),
    },
    'ticks one off': { act: () => step(as, due, 'COMPLETED', { note }) },
    'cancels as the client': {
      act: () => step(as, ahead, 'CANCELLED', { note }),
      news: / cancelled /,
    },
    'cancels as the artist': {
      act: () => step(as, later, 'CANCELLED', { note }),
      news: /^Outside cancelled /,
    },
    'takes them off the team': {
      act: () => call(takeOff, { as, method: 'DELETE', params: { id: me.artist.id } }),
      news: / took you off their team$/,
    },
    'leaves for good': {
      act: () => call(goodbye, { as, method: 'DELETE', body: to(them) }),
      news: / is not here any more, so .* is off$/,
    },
  };
  const news = () => db.notification.findMany({ where: { userId: me.user.id } });
  for (const [what, { act, no, news: word }] of Object.entries(tries)) {
    const before = (await news()).map(({ id }) => id);
    const { status, body } = await act();
    expect([what, status < 300, body.error]).toEqual([what, !no, no && expect.stringMatching(no)]);
    const heard = (await news()).filter(({ id }) => !before.includes(id)).map(({ text }) => text);
    expect([what, heard]).toEqual([what, word ? [expect.stringMatching(word)] : []]);
    const mail = (await letters()).filter((letter) => letter.to === me.user.email);
    expect([what, word ? 0 : mail.length]).toEqual([what, 0]);
    expect(JSON.stringify(mail)).not.toContain(note);
  }
});

test('a note is left nowhere but where a closed door was thought of', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => /\.tsx?$/.test(file) && file !== 'server/notices.ts');
  const notes = files.flatMap((file) => {
    const calls = readFileSync(`src/${file}`, 'utf8').match(/\b(notify|noticeOnce)\(/g);
    return calls ? [`${file}: ${calls.length}`] : [];
  });
  // a new one belongs into the test above, unless it is the house that speaks
  expect(notes.sort()).toEqual([
    'app/api/artist/shops/[id]/route.ts: 1',
    'app/api/bookings/[id]/review/route.ts: 1',
    'app/api/people/[username]/follow/route.ts: 1',
    'app/api/posts/[id]/comments/route.ts: 1',
    'app/api/posts/[id]/like/route.ts: 1',
    'app/api/shop/team/route.ts: 1',
    'server/bookings.ts: 6',
    'server/drawings.ts: 1',
    'server/leave.ts: 1',
    'server/moderation.ts: 1',
  ]);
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
