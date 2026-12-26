import { daysAgo } from '@/lib/dates';
import { db } from '@/server/db';
import { numbersFor } from '@/server/numbers';
import { anArtist, inHours } from './diary';
import { aPerson } from './world';

const aDesign = (artistId: string, title: string, pinCount = 0) =>
  db.design.create({
    data: {
      artistId,
      title,
      slug: title.toLowerCase(),
      imageKey: `designs/${title}`,
      width: 1,
      height: 1,
      pinCount,
    },
  });

const look = ({ user, artist }: Awaited<ReturnType<typeof anArtist>>) =>
  numbersFor({ id: user.id, artist });

test('an artist sees thirty days of their own wall, and nothing of anybody else’s', async () => {
  const [mine, theirs] = [await anArtist(), await anArtist()];
  const [fox, owl] = [
    await aDesign(mine.artist.id, 'Fox', 4),
    await aDesign(mine.artist.id, 'Owl', 1),
  ];
  const other = await aDesign(theirs.artist.id, 'Theirs', 70);
  await db.designDay.createMany({
    data: [
      { designId: fox.id, day: daysAgo(0), views: 3, tryOns: 1 },
      { designId: owl.id, day: daysAgo(0), views: 1 },
      { designId: fox.id, day: daysAgo(29), views: 5, tryOns: 2 },
      { designId: owl.id, day: daysAgo(30), views: 100 },
      { designId: other.id, day: daysAgo(0), views: 50, tryOns: 50 },
    ],
  });

  const { days, top, ...numbers } = await look(mine);
  expect(days).toHaveLength(30);
  expect(days[0]).toMatchObject({ views: 5, tryOns: 2 });
  expect(days.at(-1)).toMatchObject({ views: 4, tryOns: 1 });
  expect(days.at(-1)!.day.toISOString().slice(0, 10)).toBe(new Date().toISOString().slice(0, 10));
  expect(days.slice(1, -1).every(({ views, tryOns }) => !views && !tryOns)).toBe(true);
  expect(top.map(({ title, views, tryOns }) => [title, views, tryOns])).toEqual([
    ['Fox', 8, 3],
    ['Owl', 1, 0],
  ]);
  expect(numbers).toMatchObject({ drawings: 2, pins: 5, looks: 109 });
});

test('bookings by how they went, and what people think, without suspended ones', async () => {
  const mine = await anArtist();
  const [fan, gone] = [await aPerson(), await aPerson({ suspendedAt: new Date() })];
  for (const { id } of [fan, gone])
    await db.follow.create({ data: { followerId: id, followingId: mine.user.id } });
  const visits = [
    { from: fan, rating: 4, day: 1 },
    { from: gone, rating: 1, day: 2 },
  ];
  for (const { from, rating, day } of visits)
    await db.booking.create({
      data: {
        clientId: from.id,
        clientName: 'Somebody',
        artistId: mine.artist.id,
        status: 'COMPLETED',
        startsAt: inHours(-24 * day),
        endsAt: inHours(-24 * day + 2),
        holdUntil: inHours(-24 * day),
        timeZone: 'UTC',
        currency: 'EUR',
        idea: 'x',
        review: { create: { artistId: mine.artist.id, authorId: from.id, rating } },
      },
    });

  const { bookings, rating, reviews, followers } = await look(mine);
  expect([...bookings]).toEqual([['COMPLETED', 2]]);
  expect({ rating, reviews, followers }).toEqual({ rating: 4, reviews: 1, followers: 1 });
});

test('somebody who has only just opened their page gets zeros, not an error', async () => {
  const { days, top, bookings, ...rest } = await look(await anArtist());
  expect(days.map(({ views, tryOns }) => views + tryOns)).toEqual(Array(30).fill(0));
  expect([top, [...bookings]]).toEqual([[], []]);
  expect(rest).toEqual({ drawings: 0, pins: 0, looks: 0, rating: null, reviews: 0, followers: 0 });
});
