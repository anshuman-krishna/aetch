import { POST as seen } from '@/app/api/notices/seen/route';
import { POST as read } from '@/app/api/messages/[username]/read/route';
import { POST as write } from '@/app/api/messages/[username]/route';
import { db } from '@/server/db';
import { newsFor } from '@/server/live';
import { threadsOf, threadWith } from '@/server/messages';
import { notify } from '@/server/notices';
import { sessionFrom } from '@/server/session';
import { letters } from './letters';
import { aPerson, call, signedIn } from './world';

jest.mock('next/server', () => jest.requireActual('./letters'));
jest.mock('@/server/mail', () => jest.requireActual('./letters'));

beforeEach(letters);

let count = 0;

async function somebody(artist = false) {
  const username = `writer${++count}`;
  const user = await aPerson({
    username,
    name: `Writer ${count}`,
    ...(artist && {
      artist: { create: { name: username, slug: username, timeZone: 'UTC', currency: 'EUR' } },
    }),
  });
  const as = await signedIn(user);
  const me = (await sessionFrom(as))!;
  const to = (other: { username: string }, body: string) =>
    call(write, { as, params: { username: other.username }, body: { body } });
  return { id: user.id, email: user.email, username, as, me, to };
}

const bodies = async (me: Awaited<ReturnType<typeof somebody>>, username: string) =>
  (await threadWith(me.me, username))?.messages.map(({ body, mine }) => [
    mine ? 'me' : 'them',
    body,
  ]);

test('two people have one thread, also when both write first at the same moment', async () => {
  const [ines, rui] = [await somebody(true), await somebody(true)];
  const answers = await Promise.all([ines.to(rui, 'hello'), rui.to(ines, 'hello you')]);
  expect(answers.map(({ status }) => status)).toEqual([204, 204]);
  expect(await db.conversation.count({ where: { members: { some: { userId: ines.id } } } })).toBe(
    1,
  );

  await ines.to(rui, 'are you in tomorrow?');
  expect((await bodies(rui, ines.username))?.at(-1)).toEqual(['them', 'are you in tomorrow?']);
  expect((await bodies(ines, rui.username))?.at(-1)).toEqual(['me', 'are you in tomorrow?']);
});

test('anybody may ask an artist, and nobody else hears from strangers', async () => {
  const [artist, client, stranger] = [await somebody(true), await somebody(), await somebody()];
  expect((await stranger.to(client, 'hey')).status).toBe(403);
  expect((await artist.to(client, 'can I tattoo you?')).status).toBe(403);
  expect(await threadWith(artist.me, client.username)).toBeNull();

  await client.to(artist, 'how much is the moth?');
  expect((await artist.to(client, 'about 900')).status).toBe(204);
  expect((await stranger.to(client, 'hey')).status).toBe(403);
});

test('an artist can write to somebody who booked them', async () => {
  const [artist, client] = [await somebody(true), await somebody()];
  await db.booking.create({
    data: {
      artistId: artist.me.artist!.id,
      clientId: client.id,
      clientName: 'Client',
      startsAt: new Date(Date.now() + 86_400_000),
      endsAt: new Date(Date.now() + 90_000_000),
      holdUntil: new Date(Date.now() + 86_400_000),
      timeZone: 'UTC',
      currency: 'EUR',
      idea: 'a moth',
    },
  });
  expect((await artist.to(client, 'which arm?')).status).toBe(204);
});

test('not to yourself, not to nobody, not to somebody suspended, and not nothing', async () => {
  const [me, artist] = [await somebody(), await somebody(true)];
  expect((await me.to(me, 'note to self')).status).toBe(400);
  expect((await me.to({ username: 'nobody-at-all' }, 'hello?')).status).toBe(404);
  expect((await me.to(artist, '   ')).status).toBe(400);
  expect((await me.to(artist, 'x'.repeat(2001))).status).toBe(400);
  await db.user.update({ where: { id: artist.id }, data: { suspendedAt: new Date() } });
  expect((await me.to(artist, 'hello')).status).toBe(404);
  expect(await db.message.count({ where: { senderId: me.id } })).toBe(0);
});

test('what two people write stays between them', async () => {
  const [artist, client, third] = [await somebody(true), await somebody(), await somebody()];
  await client.to(artist, 'between us');
  const [{ id }] = await db.message.findMany({ where: { senderId: client.id } });
  expect(await threadWith(third.me, client.username)).toBeNull();
  // asking for the page before somebody else's message shows nothing of theirs
  expect((await threadWith(third.me, artist.username, id))?.messages).toEqual([]);
  await call(read, { as: third.as, params: { username: client.username }, body: { upTo: id } });
  expect((await newsFor(artist.id)).messages).toBe(1);
  expect(await threadsOf(third.me)).toEqual([]);
});

test('unread until it was seen, and seen only as far as it was', async () => {
  const [artist, client] = [await somebody(true), await somebody()];
  for (const body of ['one', 'two', 'three']) await client.to(artist, body);
  expect(await newsFor(artist.id)).toMatchObject({ messages: 3 });
  expect(await threadsOf(artist.me)).toMatchObject([{ body: 'three', unread: true, mine: false }]);

  const { messages } = (await threadWith(artist.me, client.username))!;
  const upTo = (id: string) =>
    call(read, { as: artist.as, params: { username: client.username }, body: { upTo: id } });
  await upTo(messages[1].id);
  expect(await newsFor(artist.id)).toMatchObject({ messages: 1 });
  await upTo(messages[0].id);
  expect(await newsFor(artist.id)).toMatchObject({ messages: 1 });
  await artist.to(client, 'answered');
  expect(await newsFor(artist.id)).toMatchObject({ messages: 0 });
  expect(await newsFor(client.id)).toMatchObject({ messages: 1 });
});

test('long threads come in pages', async () => {
  const [artist, client] = [await somebody(true), await somebody()];
  await client.to(artist, 'message 0');
  const { conversationId } = await db.message.findFirstOrThrow({ where: { senderId: client.id } });
  const start = Date.now() + 1000;
  await db.message.createMany({
    data: Array.from({ length: 69 }, (_, i) => ({
      conversationId,
      senderId: client.id,
      body: `message ${i + 1}`,
      // written in pairs at the same moment, which must not lose or repeat any
      createdAt: new Date(start + Math.floor(i / 2)),
    })),
  });
  const latest = (await threadWith(artist.me, client.username))!;
  expect([latest.messages.length, latest.earlier]).toEqual([50, true]);
  const before = (await threadWith(artist.me, client.username, latest.messages[0].id))!;
  expect([before.messages.length, before.earlier]).toEqual([20, false]);
  const all = [...before.messages, ...latest.messages].map(({ body }) => body);
  expect(new Set(all).size).toBe(70);
});

test('one letter until they have been back, and never two in an hour', async () => {
  const [artist, client] = [await somebody(true), await somebody()];
  await client.to(artist, 'is the moth still free?');
  await client.to(artist, 'I mean the big one');
  const [letter, ...more] = await letters();
  expect(letter).toMatchObject({ to: artist.email });
  expect(letter.text).toContain('is the moth still free?');
  expect(letter.text).toContain(`/messages/${client.username}`);
  expect(more).toEqual([]);

  await artist.to(client, 'it is');
  expect((await letters()).map(({ to }) => to)).toEqual([client.email]);
  await client.to(artist, 'great');
  expect(await letters()).toEqual([]);

  const twoHoursAgo = new Date(Date.now() - 7_200_000);
  await db.conversationMember.updateMany({
    where: { userId: artist.id },
    data: { toldAt: twoHoursAgo },
  });
  await client.to(artist, 'so when?');
  expect(await letters()).toHaveLength(1);
});

test('writing to one new person after another ends at ten an hour', async () => {
  const me = await somebody();
  const artists = [];
  for (let i = 0; i < 11; i++) artists.push(await somebody(true));
  const answers = [];
  for (const artist of artists) answers.push((await me.to(artist, 'hello')).status);
  expect(answers).toEqual([...Array(10).fill(204), 429]);
  // a thread that has begun goes on
  expect((await me.to(artists[0], 'still there?')).status).toBe(204);
});

test('notices are seen by whoever they are for, all of them or those about one page', async () => {
  const [me, other] = [await somebody(), await somebody()];
  for (const { id } of [me, me, other])
    await notify(id, { kind: 'BOOKING', text: 'yes', href: '/bookings/one', from: null });
  await notify(me.id, { kind: 'REVIEW', text: 'five of five', href: '/artists/me', from: null });
  expect(await newsFor(me.id)).toMatchObject({ notices: 3 });
  await call(seen, { as: me.as, body: { href: '/bookings/one' } });
  expect(await newsFor(me.id)).toMatchObject({ notices: 1 });
  await call(seen, { as: me.as, body: {} });
  expect(await newsFor(me.id)).toMatchObject({ notices: 0 });
  expect(await newsFor(other.id)).toMatchObject({ notices: 1 });
});
