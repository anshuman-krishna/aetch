import type { Prisma } from '@prisma/client';
import { DELETE as removeDaysOff } from '@/app/api/artist/time-off/[id]/route';
import { PUT as setHours } from '@/app/api/artist/hours/route';
import { POST as addDaysOff } from '@/app/api/artist/time-off/route';
import { GET as slots } from '@/app/api/artists/[slug]/slots/route';
import { GET as calendarFile } from '@/app/api/bookings/[id]/calendar/route';
import { POST as review } from '@/app/api/bookings/[id]/review/route';
import { GET as tidy } from '@/app/api/cron/tidy/route';
import { DELETE as takeOff } from '@/app/api/shop/team/[id]/route';
import { GET as file } from '@/app/files/[kind]/[id]/[size]/route';
import { addDays, dayIn } from '@/lib/clock';
import { daysOffOf, openMoves } from '@/server/bookings';
import { db, violates } from '@/server/db';
import { keepPicture } from '@/server/pictures';
import {
  aBooking,
  aClient,
  anArtist,
  done,
  freeTimes,
  HOUR,
  inHours,
  onAFreeDay,
  request,
  step,
} from './diary';
import { letters } from './letters';
import { aPicture, ownFolder } from './uploads';
import { aPerson, call, signedIn } from './world';

jest.mock('next/server', () => jest.requireActual('./letters'));
jest.mock('@/server/mail', () => jest.requireActual('./letters'));

beforeEach(letters);
ownFolder();

let count = 0;

const aDrawing = (artistId: string, data: Partial<Prisma.DesignUncheckedCreateInput> = {}) =>
  db.design.create({
    data: {
      artistId,
      title: 'Swallow',
      slug: `swallow-${++count}`,
      imageKey: `designs/${count}`,
      width: 800,
      height: 600,
      ...data,
    },
  });

const nameless = (text: string) => !/person|booking|client/i.test(text);

describe('free times', () => {
  test('are offered on the artist’s clock, with the length and price of what is asked for', async () => {
    const { slug } = await anArtist();
    const res = await call(slots, { path: '/api/x?widthCm=8', params: { slug } });
    // 8 by 8 cm in black is about two hours of work
    expect(res.body).toMatchObject({ minutes: 120, sittings: 1, low: 150, high: 250 });
    expect(res.body.days).toHaveLength(14);
    const [first] = await freeTimes(slug);
    const hour = new Date(first).toLocaleTimeString('en-GB', { timeZone: 'Europe/Lisbon' });
    expect(hour >= '10:00:00' && hour <= '16:00:00').toBe(true);
    expect(new Date(first).getTime()).toBeGreaterThanOrEqual(inHours(24).getTime() - 5000);
  });

  test('end four months from now, on the last page of whole weeks', async () => {
    const { slug } = await anArtist();
    const query = '/api/x?widthCm=8&from=2099-01-01';
    const { body } = await call(slots, { path: query, params: { slug } });
    expect([body.from, body.days.length]).toEqual([body.last, 14]);
    expect([body.first, body.last].map((day) => new Date(day).getUTCDay())).toEqual([1, 1]);
    const starts = (body.days as { starts: string[] }[]).flatMap((day) => day.starts);
    expect(starts.length).toBeGreaterThan(0);
    expect(new Date(starts.at(-1)!) <= inHours(120 * 24)).toBe(true);
  });

  test('say nothing about who or what is in the way', async () => {
    const { artist, startsAt } = await aBooking();
    const res = await call(slots, { path: '/api/x?widthCm=8', params: { slug: artist.slug } });
    expect(JSON.stringify(res.body)).not.toContain(startsAt);
    expect(nameless(JSON.stringify(res.body))).toBe(true);
  });

  test('there are none with closed books, without hours, or on days off', async () => {
    const closed = await anArtist({ takingBookings: false });
    expect(await freeTimes(closed.slug)).toEqual([]);

    const { as, slug } = await anArtist();
    const [before] = await freeTimes(slug);
    const day = dayIn(new Date(before), 'Europe/Lisbon');
    const off = { startsOn: day, endsOn: day };
    expect((await call(addDaysOff, { as, body: off })).status).toBe(204);
    expect(dayIn(new Date((await freeTimes(slug))[0]), 'Europe/Lisbon')).not.toBe(day);

    const { id } = await db.timeOff.findFirstOrThrow({ where: { artist: { slug } } });
    const stranger = await anArtist();
    const remove = (who: string) =>
      call(removeDaysOff, { as: who, method: 'DELETE', params: { id } });
    expect((await remove(stranger.as)).status).toBe(404);
    expect((await remove(as)).status).toBe(204);
    expect((await freeTimes(slug))[0]).toBe(before);

    const week = (body: object) => call(setHours, { as, method: 'PUT', body });
    expect((await week({ week: [] })).status).toBe(204);
    expect(await freeTimes(slug)).toEqual([]);
    const early = { weekday: 1, opens: '10:00', closes: '09:00' };
    expect((await week({ week: [early] })).status).toBe(400);
    const good = { weekday: 1, opens: '10:00', closes: '24:00' };
    expect((await week({ week: [good, good] })).status).toBe(400);
    expect((await week({ week: [good] })).status).toBe(204);
    expect((await freeTimes(slug)).length).toBeGreaterThan(0);
  });

  test('days off say what is still booked on them, by the artist’s own calendar', async () => {
    // when an auckland studio opens it is still the day before in utc
    const zone = 'Pacific/Auckland';
    const { artist, as, slug } = await anArtist({ timeZone: zone });
    const startsAt = (await onAFreeDay(slug))(0);
    expect((await request(await aClient(), slug, startsAt)).status).toBe(200);
    const day = dayIn(new Date(startsAt), zone);
    const days = [addDays(day, -1), day, addDays(day, 1)];
    for (const off of days)
      expect((await call(addDaysOff, { as, body: { startsOn: off, endsOn: off } })).status).toBe(
        204,
      );
    const list = await daysOffOf(artist.id);
    expect(list.map(({ from, booked }) => [from, booked])).toEqual(
      days.map((d) => [d, +(d === day)]),
    );
  });
});

describe('asking for a time', () => {
  test('keeps it, tells the artist, and works out length and price itself', async () => {
    const { artist, booking, startsAt } = await aBooking({
      minutes: 5,
      price: 1,
      status: 'CONFIRMED',
      placement: 'FOREARM',
    });
    const saved = await booking();
    expect(saved).toMatchObject({
      status: 'REQUESTED',
      price: null,
      estimateLow: 150,
      estimateHigh: 250,
      timeZone: 'Europe/Lisbon',
      events: [{ status: 'REQUESTED', by: 'client' }],
    });
    expect(saved.endsAt.getTime() - saved.startsAt.getTime()).toBe(2 * HOUR);
    expect(await freeTimes(artist.slug)).not.toContain(startsAt);
    expect(await db.notification.count({ where: { userId: artist.user.id } })).toBe(1);
    expect(await letters()).toMatchObject([
      { to: artist.user.email, subject: expect.stringContaining('asks for') },
    ]);
  });

  test('of twenty people who want the same time at once, one gets it', async () => {
    const { slug, artist } = await anArtist();
    const [startsAt] = await freeTimes(slug);
    const crowd = await Promise.all(Array.from({ length: 20 }, aClient));
    const answers = await Promise.all(crowd.map((client) => request(client, slug, startsAt)));
    expect(answers.filter(({ status }) => status === 200)).toHaveLength(1);
    expect(answers.filter(({ status }) => status === 409)).toHaveLength(19);
    expect(await db.booking.count({ where: { artistId: artist.id } })).toBe(1);
  });

  test('times that only touch are fine, times that overlap are not', async () => {
    const { slug } = await anArtist();
    const at = await onAFreeDay(slug);
    const answers = [];
    for (const hours of [2, 0.5, 0, 3.5, 4])
      answers.push((await request(await aClient(), slug, at(hours))).status);
    expect(answers).toEqual([200, 409, 200, 409, 200]);
  });

  test('whichever of many overlapping requests win, they do not overlap each other', async () => {
    const { slug } = await anArtist();
    const at = await onAFreeDay(slug);
    const answers = await Promise.all(
      [0, 0.5, 1, 1.5, 2].map(async (hours) => request(await aClient(), slug, at(hours))),
    );
    const kept = await db.booking.findMany({
      where: { artist: { slug } },
      orderBy: { startsAt: 'asc' },
    });
    expect(kept.length).toBeGreaterThan(0);
    expect(answers.filter(({ status }) => status === 200)).toHaveLength(kept.length);
    for (const [i, { startsAt }] of kept.entries())
      if (i) expect(+startsAt).toBeGreaterThanOrEqual(+kept[i - 1].endsAt);
  });

  test('the database refuses an overlap even when nothing else checks', async () => {
    const { artist } = await anArtist();
    const row = {
      artistId: artist.id,
      clientName: 'x',
      timeZone: 'UTC',
      idea: '',
      currency: 'EUR',
      holdUntil: inHours(1),
      endsAt: inHours(50),
    };
    await db.booking.create({ data: { ...row, startsAt: inHours(48) } });
    const clash = db.booking.create({ data: { ...row, startsAt: inHours(49) } });
    await expect(clash.catch((err) => violates(err, 'booking_no_overlap'))).resolves.toBe(true);
  });

  test('only times that are on offer can be had', async () => {
    const { slug } = await anArtist();
    const client = await aClient();
    const [first] = await freeTimes(slug);
    const shifted = (ms: number) => new Date(+new Date(first) + ms).toISOString();
    const [quarterPast, atNight, lastYear] = [15 * 60_000, 12 * HOUR, -365 * 24 * HOUR];
    const nextSummer = 200 * 24 * HOUR;
    for (const time of [quarterPast, atNight, lastYear, nextSummer].map(shifted))
      expect((await request(client, slug, time)).status).toBe(409);
    expect((await request(client, slug, inHours(1).toISOString())).status).toBe(409);
    expect((await request(client, slug, 'tomorrow')).status).toBe(400);
  });

  test('not with yourself, not with closed books, not without an idea', async () => {
    const own = await anArtist();
    const [startsAt] = await freeTimes(own.slug);
    expect((await request(own, own.slug, startsAt)).status).toBe(400);
    const client = await aClient();
    expect((await request(client, own.slug, startsAt, { idea: 'boat' })).status).toBe(400);
    expect((await request(client, 'nobody', startsAt)).status).toBe(404);
    await db.artist.update({ where: { slug: own.slug }, data: { takingBookings: false } });
    expect((await request(client, own.slug, startsAt)).status).toBe(409);
    await db.user.update({ where: { id: own.user.id }, data: { suspendedAt: new Date() } });
    expect((await request(client, own.slug, startsAt)).status).toBe(404);
  });

  test('three open requests per person, also when they press quickly', async () => {
    const client = await aClient();
    const artists = await Promise.all(Array.from({ length: 6 }, () => anArtist()));
    const answers = await Promise.all(
      artists.map(async ({ slug }) => request(client, slug, (await freeTimes(slug))[0])),
    );
    expect(answers.filter(({ status }) => status === 200)).toHaveLength(3);
    expect(await db.booking.count({ where: { clientId: client.user.id } })).toBe(3);
  });

  test('a one-off goes to one person, even at different times', async () => {
    const { slug, artist } = await anArtist();
    const { id: design } = await aDrawing(artist.id, { oneOff: true });
    const query = `widthCm=8&design=${design}`;
    const times = await freeTimes(slug, query);
    const crowd = await Promise.all(Array.from({ length: 5 }, aClient));
    const answers = await Promise.all(
      crowd.map((client, i) => request(client, slug, times[i * 14], { design })),
    );
    expect(answers.filter(({ status }) => status === 200)).toHaveLength(1);
    expect(await db.booking.count({ where: { designId: design } })).toBe(1);
  });

  test('somebody else’s drawing or try-on cannot be brought along', async () => {
    const [{ slug }, other, client] = [await anArtist(), await anArtist(), await aClient()];
    const [startsAt] = await freeTimes(slug);
    const { id: design } = await aDrawing(other.artist.id);
    expect((await request(client, slug, startsAt, { design })).status).toBe(404);
    const theirs = await db.tryOn.create({
      data: { userId: other.user.id, imageKey: 'tryons/a', widthCm: 8 },
    });
    expect((await request(client, slug, startsAt, { tryOn: theirs.id })).status).toBe(404);
  });

  test('a request nobody answers gives the time back', async () => {
    const { artist, client, startsAt, id, booking } = await aBooking();
    await db.booking.update({ where: { id }, data: { holdUntil: inHours(-1) } });
    expect(await freeTimes(artist.slug)).toContain(startsAt);
    expect((await request(await aClient(), artist.slug, startsAt)).status).toBe(200);
    expect(await booking()).toMatchObject({ status: 'EXPIRED' });
    expect((await booking()).events.at(-1)).toMatchObject({ status: 'EXPIRED', by: 'system' });
    expect(await db.notification.count({ where: { userId: client.user.id } })).toBe(1);
  });
});

describe('what happens next', () => {
  test('a late yes counts while nobody else has taken the time', async () => {
    const [free, taken] = [await aBooking(), await aBooking()];
    for (const { id } of [free, taken])
      await db.booking.update({ where: { id }, data: { holdUntil: inHours(-1) } });
    expect((await step(free.artist.as, free.id, 'CONFIRMED')).status).toBe(204);

    expect((await request(await aClient(), taken.artist.slug, taken.startsAt)).status).toBe(200);
    expect((await step(taken.artist.as, taken.id, 'CONFIRMED')).status).toBe(409);
    expect(await taken.booking()).toMatchObject({ status: 'EXPIRED' });
  });

  test('the artist says yes with a price and a note, and the client hears about it', async () => {
    const { artist, client, id, booking } = await aBooking();
    await letters();
    const yes = await step(artist.as, id, 'CONFIRMED', { price: 220, note: 'eat something first' });
    expect(yes.status).toBe(204);
    expect(await booking()).toMatchObject({ status: 'CONFIRMED', price: 220 });
    const [letter] = await letters();
    expect(letter).toMatchObject({ to: client.user.email });
    expect(letter.text).toContain('€220');
    expect(letter.text).toContain('eat something first');
  });

  test('taking longer is fine until it runs into the next one', async () => {
    const { artist, id, at, booking } = await aBooking();
    expect((await request(await aClient(), artist.slug, at(4))).status).toBe(200);
    expect((await step(artist.as, id, 'CONFIRMED', { minutes: 270 })).status).toBe(409);
    // the form sends what a select holds, which is text
    expect((await step(artist.as, id, 'CONFIRMED', { minutes: '240' })).status).toBe(204);
    const saved = await booking();
    expect(+saved.endsAt - +saved.startsAt).toBe(4 * HOUR);
  });

  test('everybody else gets the same answer as for one that does not exist', async () => {
    const { id, booking } = await aBooking();
    const { as } = await anArtist();
    const answers = [
      await step(as, id, 'CONFIRMED'),
      await step(as, id, 'CANCELLED'),
      await call(calendarFile, { as, params: { id } }),
      await call(review, { as, params: { id }, body: { rating: 1 } }),
    ];
    expect(answers.map(({ status }) => status)).toEqual([404, 404, 404, 404]);
    expect(await booking()).toMatchObject({ status: 'REQUESTED' });
  });

  test('a client can take it back, but not answer for the artist', async () => {
    const { client, id, booking } = await aBooking();
    for (const to of ['CONFIRMED', 'DECLINED', 'COMPLETED', 'NO_SHOW'])
      expect((await step(client.as, id, to)).status).toBe(403);
    expect((await step(client.as, id, 'CANCELLED')).status).toBe(204);
    expect((await step(client.as, id, 'CANCELLED')).status).toBe(409);
    expect((await booking()).events.map(({ status }) => status)).toEqual([
      'REQUESTED',
      'CANCELLED',
    ]);
  });

  test('the artist can open the try-on until the day after, through /files as well', async () => {
    const client = await aClient();
    const open = async (as: string, imageKey: string) => {
      const [kind, id] = imageKey.split('/');
      const { status, headers } = await call(file, { as, params: { kind, id, size: 'thumb' } });
      // neither browser may keep a copy of what can be taken back
      if (status === 200) expect(headers.get('cache-control')).toBe('private, no-store');
      return status;
    };
    const withPicture = async () => {
      const { key: imageKey } = await keepPicture('tryons', await aPicture());
      const { id: tryOn } = await db.tryOn.create({
        data: { userId: client.user.id, imageKey, widthCm: 8 },
      });
      const { artist, slug, as } = await anArtist();
      const [startsAt] = await freeTimes(slug);
      expect((await request(client, slug, startsAt, { tryOn, idea: null })).status).toBe(200);
      const { id } = await db.booking.findFirstOrThrow({ where: { artistId: artist.id } });
      const linked = async () => !!(await db.booking.findUniqueOrThrow({ where: { id } })).tryOnId;
      return { as, id, imageKey, linked };
    };

    for (const to of ['DECLINED', 'NO_SHOW', 'COMPLETED']) {
      const { as, id, imageKey, linked } = await withPicture();
      expect(await open(as, imageKey)).toBe(200);
      if (to !== 'DECLINED') {
        await step(as, id, 'CONFIRMED');
        expect(await open(as, imageKey)).toBe(200);
        await done(id);
        expect(await open(as, imageKey)).toBe(200);
      }
      expect((await step(as, id, to)).status).toBe(204);
      expect([await open(as, imageKey), await linked()]).toEqual([404, false]);
      expect(await open(client.as, imageKey)).toBe(200);
    }

    // nobody pressed anything, and the day has passed
    const { as, id, imageKey, linked } = await withPicture();
    await step(as, id, 'CONFIRMED');
    await db.booking.update({
      where: { id },
      data: { startsAt: inHours(-28), endsAt: inHours(-25) },
    });
    expect([await open(as, imageKey), await linked()]).toEqual([404, true]);
    await call(tidy, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
    expect(await linked()).toBe(false);
    expect(await open(client.as, imageKey)).toBe(200);
  });

  test('done or missed only after it started, cancelled only before', async () => {
    const { artist, client, id, booking } = await aBooking();
    await step(artist.as, id, 'CONFIRMED');
    expect((await step(artist.as, id, 'COMPLETED')).status).toBe(409);
    await done(id);
    expect((await step(client.as, id, 'CANCELLED')).status).toBe(409);
    expect((await step(artist.as, id, 'COMPLETED')).status).toBe(204);
    expect((await step(artist.as, id, 'NO_SHOW')).status).toBe(409);
    expect(await booking()).toMatchObject({ status: 'COMPLETED' });
  });

  test('yes and never mind at the same moment: one of them counts, and only once', async () => {
    for (let i = 0; i < 5; i++) {
      const { artist, client, id, booking } = await aBooking();
      const [yes, no] = await Promise.all([
        step(artist.as, id, 'DECLINED'),
        step(client.as, id, 'CANCELLED'),
      ]);
      expect([yes.status, no.status].toSorted()).toEqual([204, 409]);
      const { status, events } = await booking();
      expect(events).toHaveLength(2);
      expect(status).toBe(yes.status === 204 ? 'DECLINED' : 'CANCELLED');
    }
  });

  test('the buttons on the page follow the same rules', () => {
    const at = (startsAt: Date, status: string) => ({ status, startsAt });
    const [ahead, past] = [inHours(5), inHours(-5)];
    expect(openMoves('artist', at(ahead, 'REQUESTED'))).toEqual(['CONFIRMED', 'DECLINED']);
    expect(openMoves('artist', at(ahead, 'CONFIRMED'))).toEqual(['CANCELLED']);
    expect(openMoves('artist', at(past, 'CONFIRMED'))).toEqual(['COMPLETED', 'NO_SHOW']);
    expect(openMoves('client', at(ahead, 'CONFIRMED'))).toEqual(['CANCELLED']);
    expect(openMoves('client', at(past, 'CONFIRMED'))).toEqual([]);
    expect(openMoves('client', at(ahead, 'DECLINED'))).toEqual([]);
  });
});

test('one review, once it is done, by whoever was there', async () => {
  const { artist, client, id } = await aBooking();
  const say = (as: string, body: object = { rating: 5, body: 'healed well' }) =>
    call(review, { as, params: { id }, body });
  expect((await say(client.as)).status).toBe(409);
  await step(artist.as, id, 'CONFIRMED');
  await done(id);
  await step(artist.as, id, 'COMPLETED');
  expect((await say(artist.as)).status).toBe(404);
  expect((await say(client.as, { rating: 6 })).status).toBe(400);
  const twice = await Promise.all([say(client.as), say(client.as)]);
  expect(twice.map(({ status }) => status).toSorted()).toEqual([204, 409]);
  expect(await db.review.findMany({ where: { artistId: artist.artist.id } })).toMatchObject([
    { rating: 5, body: 'healed well', authorId: client.user.id, bookingId: id },
  ]);
});

test('both sides can put it in their calendar', async () => {
  const { artist, client, id, startsAt } = await aBooking();
  const mine = await call(calendarFile, { as: client.as, params: { id } });
  expect(mine.headers.get('content-type')).toContain('text/calendar');
  expect(mine.body).toContain(`DTSTART:${startsAt.replace(/[-:]|\.000/g, '')}`);
  expect(mine.body).toContain('STATUS:TENTATIVE');
  expect((await call(calendarFile, { as: artist.as, params: { id } })).status).toBe(200);
});

test('the clean-up closes what ran out and needs its secret', async () => {
  const { id, booking } = await aBooking();
  await db.booking.update({ where: { id }, data: { holdUntil: inHours(-1) } });
  expect((await call(tidy)).status).toBe(404);
  const authorization = `Bearer ${process.env.CRON_SECRET}`;
  const res = await call(tidy, { headers: { authorization } });
  expect(res).toMatchObject({ status: 200, body: { requests: 1 } });
  expect(await booking()).toMatchObject({ status: 'EXPIRED' });
});

test('old news is thrown out, sooner when it was read', async () => {
  const { id: userId } = await aPerson();
  const day = (days: number) => inHours(-24 * days);
  await db.notification.createMany({
    data: [
      { text: 'read long ago', createdAt: day(90), readAt: day(61) },
      { text: 'read', createdAt: day(90), readAt: day(59) },
      { text: 'waiting', createdAt: day(364) },
      { text: 'never looked at', createdAt: day(366) },
    ].map((notice) => ({ ...notice, userId, kind: 'LIKE', href: '/wall' })),
  });
  await call(tidy, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } });
  const left = await db.notification.findMany({ where: { userId }, orderBy: { text: 'asc' } });
  expect(left.map(({ text }) => text)).toEqual(['read', 'waiting']);
});

describe('where it will be, and who reads along', () => {
  const aShop = async (name: string, city = 'Lisbon') => {
    const owner = await aPerson();
    const slug = name.toLowerCase();
    const shop = await db.shop.create({
      data: { name, slug, city, country: 'Portugal', ownerId: owner.id },
    });
    return { ...shop, owner, as: await signedIn(owner) };
  };
  const join = (shopId: string, artistId: string, more: object = {}) =>
    db.shopMember.create({ data: { shopId, artistId, acceptedAt: new Date(), ...more } });

  test('a request says which shop, and nobody fills it in for them', async () => {
    const { artist, slug } = await anArtist({ city: 'Lisbon' });
    const client = await aClient();
    const times = await freeTimes(slug);
    const [first, second, asked, abroad] = [
      await aShop('First'),
      await aShop('Second'),
      await aShop('Asked'),
      await aShop('Abroad', 'Porto'),
    ];
    // no shop yet: none can be named either
    expect((await request(client, slug, times[0], { shop: 'first' })).status).toBe(409);
    await join(first.id, artist.id);
    // one they were only asked by, and a guest spot in a city they are not in
    await join(asked.id, artist.id, { acceptedAt: null });
    await join(abroad.id, artist.id, { role: 'GUEST' });
    for (const shop of [undefined, 'asked', 'abroad', 'nowhere'])
      expect((await request(client, slug, times[0], { shop })).status).toBe(409);
    expect(await db.booking.count({ where: { artistId: artist.id } })).toBe(0);

    await join(second.id, artist.id);
    expect((await request(client, slug, times[0])).status).toBe(409);
    expect((await request(client, slug, times[0], { shop: 'second' })).status).toBe(200);
    expect(await db.booking.findFirst({ where: { artistId: artist.id } })).toMatchObject({
      shopId: second.id,
    });

    await db.artist.update({ where: { slug }, data: { city: 'porto' } });
    const { status } = await request(await aClient(), slug, times[8], { shop: 'abroad' });
    expect(status).toBe(200);
  });

  test('when artist and shop part, the booking stands, the shop stops reading, the client hears', async () => {
    const { artist, slug, user } = await anArtist();
    const [client, shop] = [await aClient(), await aShop('Parting')];
    await join(shop.id, artist.id);
    const [startsAt] = await freeTimes(slug);
    await request(client, slug, startsAt, { shop: 'parting' });
    const leave = () => call(takeOff, { as: shop.as, method: 'DELETE', params: { id: artist.id } });
    expect((await leave()).status).toBe(204);
    expect((await leave()).status).toBe(404);
    expect(await db.booking.findFirst({ where: { artistId: artist.id } })).toMatchObject({
      status: 'REQUESTED',
      shopId: null,
    });
    const told = (userId: string) =>
      db.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 1 });
    expect((await told(client.user.id))[0].text).toContain('is no longer at Parting');
    expect((await told(user.id))[0].text).toBe('Parting took you off their team');
  });
});
