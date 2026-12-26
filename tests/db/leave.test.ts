import { DELETE } from '@/app/api/me/route';
import { db } from '@/server/db';
import { keepPicture } from '@/server/pictures';
import { sessionFrom } from '@/server/session';
import { load } from '@/server/storage';
import { codeAt, newSecret, stepAt } from '@/server/totp';
import { seal } from '@/server/two-factor';
import { letters } from './letters';
import { aPicture, ownFolder } from './uploads';
import { aPerson, call, signedIn } from './world';

jest.mock('next/server', () => jest.requireActual('./letters'));
jest.mock('@/server/mail', () => jest.requireActual('./letters'));

ownFolder();
beforeEach(letters);

const inHours = (hours: number) => new Date(Date.now() + hours * 3_600_000);
const goodbye = (as: string, username: string, code?: string) =>
  call(DELETE, { as, method: 'DELETE', body: { username, code } });

/** Every table that says this anywhere in a row. */
async function whereIs(text: string) {
  const tables = await db.$queryRaw<{ name: string }[]>`
    SELECT table_name::text AS name FROM information_schema.tables
    WHERE table_schema = 'public' AND left(table_name, 1) <> '_' ORDER BY 1`;
  const found: string[] = [];
  for (const { name } of tables) {
    const [{ count }] = await db.$queryRawUnsafe<{ count: number }[]>(
      `SELECT count(*)::int AS count FROM "${name}" t WHERE strpos(row_to_json(t)::text, $1) > 0`,
      text,
    );
    if (count) found.push(name);
  }
  return found;
}

const picture = async (kind: 'designs' | 'posts' | 'avatars' | 'tryons') =>
  (await keepPicture(kind, await aPicture())).key;

async function anArtist(name: string) {
  const slug = name.toLowerCase();
  const artist = { create: { name, slug, timeZone: 'UTC', currency: 'EUR' } };
  const user = await aPerson({ username: slug, name, artist });
  return { user, artistId: (await db.artist.findUniqueOrThrow({ where: { slug } })).id };
}

const aBooking = (
  artistId: string,
  { id, name }: { id: string; name: string | null },
  status: 'CONFIRMED' | 'COMPLETED',
  hours: number,
) =>
  db.booking.create({
    data: {
      artistId,
      clientId: id,
      clientName: name!,
      status,
      startsAt: inHours(hours),
      endsAt: inHours(hours + 2),
      holdUntil: inHours(hours),
      timeZone: 'UTC',
      currency: 'EUR',
      idea: 'a moth for Zebulon',
      placement: 'RIBS',
      widthCm: 9,
      price: 200,
      events: {
        create: { status: 'REQUESTED', by: 'client', note: 'Zebulon will bring a friend' },
      },
    },
  });

test('nothing that says who it was stays anywhere, and nobody is left waiting', async () => {
  const [inka, other] = [await anArtist('Inka'), await aPerson({ name: 'Other' })];
  const avatar = await picture('avatars');
  const me = await aPerson({
    username: 'zebulon',
    name: 'Zebulon',
    email: 'zebulon@example.test',
    image: avatar,
  });
  const as = await signedIn(me);

  const [posted, tried] = [await picture('posts'), await picture('tryons')];
  await db.post.create({
    data: { authorId: me.id, caption: 'Zebulon was here', imageKey: posted },
  });
  await db.tryOn.create({ data: { userId: me.id, imageKey: tried, widthCm: 9 } });
  const design = await db.design.create({
    data: {
      artistId: inka.artistId,
      title: 'Moth',
      slug: 'moth',
      imageKey: 'designs/moth',
      width: 1,
      height: 1,
      pinCount: 2,
      pins: { create: [{ userId: me.id }, { userId: other.id }] },
    },
  });
  const post = await db.post.create({
    data: {
      authorId: other.id,
      caption: 'mine',
      likeCount: 1,
      commentCount: 3,
      likes: { create: { userId: me.id } },
      comments: {
        create: [me, me, other].map(({ id }, i) => ({ authorId: id, body: `number ${i}` })),
      },
    },
  });
  await db.conversation.create({
    data: {
      pair: [me.id, inka.user.id].sort().join(' '),
      members: { create: [{ userId: me.id }, { userId: inka.user.id }] },
      messages: { create: { senderId: inka.user.id, body: 'See you, Zebulon' } },
    },
  });
  await db.notification.create({
    data: {
      userId: other.id,
      kind: 'FOLLOW',
      text: 'Zebulon follows you',
      href: '/people/zebulon',
    },
  });
  const ahead = await aBooking(inka.artistId, me, 'CONFIRMED', 48);
  const done = await aBooking(inka.artistId, me, 'COMPLETED', -48);
  await db.review.create({
    data: { bookingId: done.id, artistId: inka.artistId, authorId: me.id, rating: 5 },
  });

  const { status, headers, body } = await goodbye(as, 'Zebulon');
  expect([status, body]).toEqual([200, { next: '/' }]);
  expect(headers.get('set-cookie')).toContain('Max-Age=0');
  expect(await sessionFrom(as)).toBeNull();

  expect(await whereIs(me.id)).toEqual([]);
  expect(await whereIs('zebulon@')).toEqual([]);
  // the name is left in one place: where the artist reads whose appointment is off
  expect(await whereIs('Zebulon')).toEqual(['Notification']);
  expect(await db.notification.findMany({ where: { userId: inka.user.id } })).toMatchObject([
    { kind: 'BOOKING', text: expect.stringContaining('Zebulon is not here any more') },
  ]);

  expect(await db.booking.findUnique({ where: { id: ahead.id } })).toMatchObject({
    status: 'CANCELLED',
    clientId: null,
  });
  expect(await db.booking.findUnique({ where: { id: done.id } })).toMatchObject({
    status: 'COMPLETED',
    clientName: 'Somebody who left',
    price: 200,
  });
  expect(await db.review.findFirst()).toMatchObject({ rating: 5, authorId: null });
  expect(await db.design.findUnique({ where: { id: design.id } })).toMatchObject({ pinCount: 1 });
  expect(await db.post.findUnique({ where: { id: post.id } })).toMatchObject({
    likeCount: 0,
    commentCount: 1,
  });

  const sent = await letters();
  expect(sent.map(({ to }) => to).sort()).toEqual([inka.user.email, 'zebulon@example.test'].sort());
  for (const key of [avatar, posted, tried]) expect(await load(`${key}/thumb.webp`)).toBeNull();
});

test('an artist and their shop go too, and whoever had something there is told', async () => {
  const [boss, guest] = [await anArtist('Boss'), await anArtist('Guest')];
  const client = await aPerson({ name: 'Client' });
  await db.shop.create({
    data: {
      name: 'Corner Shop',
      slug: 'corner-shop',
      city: 'Porto',
      country: 'Portugal',
      ownerId: boss.user.id,
      members: { create: { artistId: guest.artistId, acceptedAt: new Date() } },
    },
  });
  const drawing = await picture('designs');
  await db.design.create({
    data: {
      artistId: boss.artistId,
      title: 'Fox',
      slug: 'fox',
      imageKey: drawing,
      width: 1,
      height: 1,
    },
  });
  await aBooking(boss.artistId, client, 'CONFIRMED', 24);

  expect((await goodbye(await signedIn(boss.user), 'boss')).status).toBe(200);
  expect(await db.shop.count({ where: { slug: 'corner-shop' } })).toBe(0);
  expect(await db.artist.count({ where: { slug: 'boss' } })).toBe(0);
  expect(await db.notification.findMany({ where: { userId: client.id } })).toMatchObject([
    // the booking went with the artist, so there is no page of its own to go to
    { href: '/bookings', text: expect.stringContaining('Boss is not here any more') },
  ]);
  expect(await db.notification.findMany({ where: { userId: guest.user.id } })).toMatchObject([
    { kind: 'SHOP', text: expect.stringContaining('Corner Shop') },
  ]);
  const told = (await letters()).find(({ to }) => to === client.email);
  expect(told?.subject).toContain('Boss');
  expect(told?.text).not.toContain('/bookings/');
  expect(await load(`${drawing}/stencil.webp`)).toBeNull();
});

test('it takes the right name, and a code from whoever uses two steps', async () => {
  const me = await aPerson({ username: 'careful' });
  const as = await signedIn(me, { twoFactorAt: new Date() });
  const stillThere = () => db.user.count({ where: { id: me.id } });
  expect((await goodbye(as, 'somebody')).status).toBe(400);
  expect(await stillThere()).toBe(1);

  const secret = newSecret();
  await db.user.update({
    where: { id: me.id },
    data: { totpSecret: seal(secret), totpEnabledAt: new Date() },
  });
  expect((await goodbye(as, 'careful')).status).toBe(400);
  expect((await goodbye(as, 'careful', '000000')).status).toBe(400);
  expect(await stillThere()).toBe(1);
  expect((await goodbye(as, 'careful', codeAt(secret, stepAt(Date.now())))).status).toBe(200);
  expect(await stillThere()).toBe(0);
});

test('the only admin has to hand over first', async () => {
  const boss = await aPerson({ username: 'only', isAdmin: true });
  const as = await signedIn(boss);
  expect((await goodbye(as, 'only')).status).toBe(409);
  await aPerson({ isAdmin: true });
  expect((await goodbye(as, 'only')).status).toBe(200);
});
