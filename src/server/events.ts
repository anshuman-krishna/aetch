import type { Attendance, Prisma } from '@prisma/client';
import type { z } from 'zod';
import type { eventFields } from '@/lib/schemas';
import { db } from './db';
import { withSlug } from './slugs';

export const PER_PAGE = 20;

const here = { user: { suspendedAt: null } } satisfies Prisma.EventGuestWhereInput;

const countsOf = async (eventIds: string[]) => {
  const rows = await db.eventGuest.groupBy({
    by: ['eventId', 'answer'],
    where: { eventId: { in: eventIds }, ...here },
    _count: true,
  });
  return (eventId: string, answer: Attendance) =>
    rows.find((row) => row.eventId === eventId && row.answer === answer)?._count ?? 0;
};

/** What is still to come, the next one first, or what is over, the last one first. */
export async function eventsList(over: boolean, page: number) {
  const now = new Date();
  const where = { endsAt: over ? { lt: now } : { gte: now } } satisfies Prisma.EventWhereInput;
  const [events, total] = await db.$transaction([
    db.event.findMany({
      where,
      orderBy: [{ startsAt: over ? 'desc' : 'asc' }, { id: 'asc' }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.event.count({ where }),
  ]);
  const count = await countsOf(events.map(({ id }) => id));
  return {
    pages: Math.ceil(total / PER_PAGE),
    events: events.map((event) => ({ ...event, going: count(event.id, 'GOING') })),
  };
}

/** One of them, with the artists who will be there. Everybody else is only a number. */
export async function eventAt(slug: string, userId?: string) {
  const event = await db.event.findUnique({
    where: { slug },
    include: {
      guests: {
        where: { answer: 'GOING', user: { suspendedAt: null, artist: { isNot: null } } },
        select: {
          user: {
            select: {
              image: true,
              artist: { select: { slug: true, name: true, city: true, verified: true } },
            },
          },
        },
      },
    },
  });
  if (!event) return null;
  const [count, mine] = await Promise.all([
    countsOf([event.id]),
    userId
      ? db.eventGuest.findUnique({ where: { eventId_userId: { eventId: event.id, userId } } })
      : null,
  ]);
  const { guests, ...rest } = event;
  return {
    ...rest,
    artists: guests.flatMap(({ user: { image, artist } }) =>
      artist ? [{ image, ...artist }] : [],
    ),
    going: count(event.id, 'GOING'),
    interested: count(event.id, 'INTERESTED'),
    mine: mine?.answer ?? null,
  };
}

export const addEvent = (data: z.output<typeof eventFields>) =>
  withSlug(`${data.name} ${data.startsAt.getUTCFullYear()}`, 'event', (slug) =>
    db.event.create({ data: { ...data, slug }, select: { id: true, slug: true } }),
  );
