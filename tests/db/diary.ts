import type { Prisma } from '@prisma/client';
import { GET as slots } from '@/app/api/artists/[slug]/slots/route';
import { PATCH as move } from '@/app/api/bookings/[id]/route';
import { POST as ask } from '@/app/api/bookings/route';
import { db } from '@/server/db';
import { aPerson, call, signedIn } from './world';

export const HOUR = 3_600_000;
export const inHours = (hours: number) => new Date(Date.now() + hours * HOUR);
const everyDay = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens: 600, closes: 1080 }));

let count = 0;

/** Somebody with an open book, every day from ten to six in Lisbon. */
export async function anArtist(data: Partial<Prisma.ArtistCreateWithoutUserInput> = {}) {
  const slug = `inker-${++count}`;
  const user = await aPerson({
    artist: {
      create: {
        name: `Inker ${count}`,
        slug,
        timeZone: 'Europe/Lisbon',
        hourlyRate: 100,
        currency: 'EUR',
        hours: { create: everyDay },
        ...data,
      },
    },
  });
  const artist = await db.artist.findUniqueOrThrow({ where: { slug } });
  return { user, artist, slug, as: await signedIn(user) };
}

export const aClient = async () => {
  const user = await aPerson();
  return { user, as: await signedIn(user) };
};

type Client = Awaited<ReturnType<typeof aClient>>;

export async function freeDays(slug: string, query = 'widthCm=8') {
  const res = await call(slots, { path: `/api/x?${query}`, params: { slug } });
  expect(res.status).toBe(200);
  return (res.body.days as { starts: string[] }[]).map(({ starts }) => starts);
}

export const freeTimes = async (slug: string, query?: string) =>
  (await freeDays(slug, query)).flat();

/** Counts hours from opening time on the first day with nothing in it. */
export async function onAFreeDay(slug: string) {
  const [opens] = (await freeDays(slug)).find((starts) => starts.length === 13)!;
  return (hours: number) => new Date(+new Date(opens) + hours * HOUR).toISOString();
}

export const request = (client: Client, artist: string, startsAt: string, more: object = {}) =>
  call(ask, {
    as: client.as,
    body: { artist, startsAt, widthCm: 8, idea: 'a small boat with one sail', ...more },
  });

export async function aBooking(more: object = {}) {
  const [artist, client] = [await anArtist(), await aClient()];
  const at = await onAFreeDay(artist.slug);
  const startsAt = at(0);
  const res = await request(client, artist.slug, startsAt, more);
  expect(res.status).toBe(200);
  const id = (res.body.next as string).split('/').at(-1)!;
  const booking = () => db.booking.findUniqueOrThrow({ where: { id }, include: { events: true } });
  return { artist, client, id, at, startsAt, booking };
}

export const step = (as: string, id: string, to: string, more: object = {}) =>
  call(move, { as, method: 'PATCH', params: { id }, body: { to, ...more } });

/** Moves a booking into the past, as if the day had come. */
export const done = (id: string) =>
  db.booking.update({ where: { id }, data: { startsAt: inHours(-3), endsAt: inHours(-1) } });
