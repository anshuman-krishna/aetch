import type { BookingStatus, Prisma } from '@prisma/client';
import type { z } from 'zod';
import { addDays, dayIn, MINUTE, weekdayOf, type Day } from '@/lib/clock';
import { daysAgo, sayWhen } from '@/lib/dates';
import { estimate, sitting } from '@/lib/estimate';
import { nameOf } from '@/lib/people';
import type { bookingFields, bookingStep, jobFields } from '@/lib/schemas';
import { freeSlots, isFree } from '@/lib/slots';
import { blockBetween, mineFirst } from './blocks';
import { db, oneAtATime, violates, type Tx } from './db';
import { later } from './later';
import { letterMoved, post, sayRequested } from './letters';
import type { Mail } from './mail';
import { notify } from './notices';
import { HttpError, notFound } from './route';
import type { Me } from './session';

/** How long a request keeps a time from everybody else while the artist thinks about it. */
const HOLD_HOURS = 72;
/** Unanswered requests one person may have, so nobody can fill up a diary they will not turn up to. */
const MOST_WAITING = 3;
/** How far ahead anybody can ask. */
const DAYS_AHEAD = 120;

const bookable = {
  id: true,
  userId: true,
  name: true,
  slug: true,
  city: true,
  timeZone: true,
  hourlyRate: true,
  currency: true,
  noticeHours: true,
  takingBookings: true,
  hours: { select: { weekday: true, opens: true, closes: true } },
  memberships: {
    where: { acceptedAt: { not: null } },
    orderBy: { acceptedAt: 'asc' },
    select: {
      role: true,
      shop: { select: { id: true, slug: true, name: true, city: true, ownerId: true } },
    },
  },
} satisfies Prisma.ArtistSelect;

type Bookable = Prisma.ArtistGetPayload<{ select: typeof bookable }>;

export async function findBookable(slug: string, tx: Pick<Tx, 'artist'> = db) {
  return tx.artist.findFirst({ where: { slug, user: { suspendedAt: null } }, select: bookable });
}

/** Where somebody works right now: a guest spot only counts while they are in that city. */
export const placesOf = ({ city, memberships }: Pick<Bookable, 'city' | 'memberships'>) =>
  memberships
    .filter(({ role, shop }) => role !== 'GUEST' || shop.city.toLowerCase() === city?.toLowerCase())
    .map(({ shop }) => shop);

/** An artist's own drawing. Nobody books one artist to copy another. */
async function drawingBy(artist: { id: string }, id: string | null | undefined) {
  if (!id) return null;
  const design = await db.design.findFirst({ where: { id, artistId: artist.id } });
  if (!design) throw notFound('that drawing');
  return design;
}

/** How long the chair is needed and what it will probably cost, worked out here and never by the caller. */
export async function planFor(
  artist: Pick<Bookable, 'id' | 'hours' | 'hourlyRate'>,
  job: z.output<typeof jobFields>,
) {
  const design = await drawingBy(artist, job.design);
  const { widthCm, placement } = job;
  const palette = design?.palette ?? job.palette ?? 'BLACK';
  const hours = estimate({
    widthCm,
    heightCm: design ? (widthCm * design.height) / design.width : widthCm,
    palette,
    detail: design?.detail,
    placement,
    styles: design?.styles,
  });
  const longestDay = Math.max(...artist.hours.map(({ opens, closes }) => closes - opens), 60) / 60;
  const chair = sitting(hours.hours, longestDay);
  const cost = (n: number) => (artist.hourlyRate ? Math.round(n * artist.hourlyRate) : null);
  return {
    design,
    palette,
    hours,
    sittings: chair.sittings,
    minutes: chair.hours * 60,
    low: cost(hours.from),
    high: cost(hours.to),
  };
}

const dayOf = (date: Date): Day => date.toISOString().slice(0, 10);

/** What stands in the way in an artist's diary from now on. */
async function diary(artist: Bookable, tx: Tx = db) {
  const now = new Date();
  const timeOff = await tx.timeOff.findMany({
    where: { artistId: artist.id, endsOn: { gte: new Date(now.getTime() - 2 * 1440 * MINUTE) } },
  });
  const busy = await tx.booking.findMany({
    where: {
      artistId: artist.id,
      endsAt: { gt: now },
      // a request nobody answered in time no longer blocks anything
      OR: [{ status: 'CONFIRMED' }, { status: 'REQUESTED', holdUntil: { gt: now } }],
    },
    select: { startsAt: true, endsAt: true },
  });
  return {
    hours: artist.hours,
    zone: artist.timeZone,
    daysOff: timeOff.map(({ startsOn, endsOn }) => ({ from: dayOf(startsOn), to: dayOf(endsOn) })),
    busy,
    earliest: new Date(now.getTime() + artist.noticeHours * 60 * MINUTE),
    latest: new Date(now.getTime() + DAYS_AHEAD * 1440 * MINUTE),
  };
}

/** Days off that are not over yet, and how many bookings still stand on each of them. */
export async function daysOffOf(artistId: string) {
  const { timeZone, timeOff, bookings } = await db.artist.findUniqueOrThrow({
    where: { id: artistId },
    select: {
      timeZone: true,
      timeOff: { orderBy: { startsOn: 'asc' } },
      bookings: {
        where: { status: { in: ['REQUESTED', 'CONFIRMED'] }, startsAt: { gt: new Date() } },
        select: { startsAt: true },
      },
    },
  });
  const today = dayIn(new Date(), timeZone);
  const booked = bookings.map(({ startsAt }) => dayIn(startsAt, timeZone));
  return timeOff
    .map((off) => ({ ...off, from: dayOf(off.startsOn), to: dayOf(off.endsOn) }))
    .filter(({ to }) => to >= today)
    .map((off) => ({
      ...off,
      booked: booked.filter((day) => off.from <= day && day <= off.to).length,
    }));
}

const monday = (day: Day) => addDays(day, -((weekdayOf(day) + 6) % 7));

/** Two weeks of free times, starting with the first week that has any when nobody asks for a day. */
export async function openTimes(artist: Bookable, minutes: number, asked?: Day) {
  const today = dayIn(new Date(), artist.timeZone);
  const first = monday(today);
  const last = addDays(monday(addDays(today, DAYS_AHEAD)), -7);
  const all = artist.takingBookings
    ? freeSlots({ ...(await diary(artist)), minutes, from: first, days: DAYS_AHEAD + 14 })
    : [];
  const wanted = asked ?? all.find(({ starts }) => starts.length)?.day ?? today;
  const from = [first, monday(wanted), last].sort()[1];
  return { from, first, last, days: all.filter(({ day }) => day >= from).slice(0, 14) };
}

/** Gives back the times of requests that were never answered, and says so to whoever asked. */
export async function expireHolds(tx: Tx, artistId?: string) {
  const gone = await tx.booking.updateManyAndReturn({
    where: { artistId, status: 'REQUESTED', holdUntil: { lte: new Date() } },
    data: { status: 'EXPIRED', tryOnId: null },
    select: { id: true, clientId: true, artist: { select: { name: true, userId: true } } },
  });
  for (const { id, clientId, artist } of gone) {
    await tx.bookingEvent.create({ data: { bookingId: id, status: 'EXPIRED', by: 'system' } });
    if (clientId)
      await notify(
        clientId,
        {
          kind: 'BOOKING',
          text: `${artist.name} did not answer in time. The booking request has run out.`,
          href: `/bookings/${id}`,
          from: artist.userId,
        },
        tx,
      );
  }
  return gone.length;
}

const gone = () => new HttpError(409, 'somebody just took that time, pick another');

export async function book(me: Me, ask: z.output<typeof bookingFields>) {
  const artist = await findBookable(ask.artist);
  if (!artist) throw notFound('that artist');
  if (artist.userId === me.id) throw new HttpError(400, 'you cannot book yourself');
  const plan = await planFor(artist, ask);
  const tryOn = ask.tryOn
    ? await db.tryOn.findFirst({ where: { id: ask.tryOn, userId: me.id }, select: { id: true } })
    : null;
  if (ask.tryOn && !tryOn) throw notFound('that try-on');
  const { startsAt } = ask;
  const endsAt = new Date(startsAt.getTime() + plan.minutes * MINUTE);
  try {
    const { id } = await db.$transaction(async (tx) => {
      // always the person before the artist, so two requests can never wait for each other
      await oneAtATime(tx, `client:${me.id}`);
      const waiting = await tx.booking.count({
        where: { clientId: me.id, status: 'REQUESTED', holdUntil: { gt: new Date() } },
      });
      if (waiting >= MOST_WAITING)
        throw new HttpError(
          409,
          `you have ${MOST_WAITING} requests waiting, let one be answered first`,
        );

      await oneAtATime(tx, `artist:${artist.slug}`);
      const now = await findBookable(artist.slug, tx);
      const { mine, theirs } = await blockBetween(me.id, artist.userId, tx);
      if (mine) throw mineFirst();
      if (!now?.takingBookings || theirs)
        throw new HttpError(409, `${artist.name} is not taking bookings right now`);
      // the owner of the shop reads the request too, so which one it is has to have been on the page
      const places = placesOf(now);
      const shop = places.find(({ slug }) => slug === ask.shop);
      if (ask.shop ? !shop : places.length)
        throw new HttpError(409, 'say where, the places they work at may have changed');
      await expireHolds(tx, artist.id);
      if (!isFree(startsAt, { ...(await diary(now, tx)), minutes: plan.minutes })) throw gone();

      const hold = new Date(Date.now() + HOLD_HOURS * 60 * MINUTE);
      const booking = await tx.booking.create({
        data: {
          clientId: me.id,
          clientName: nameOf(me),
          artistId: artist.id,
          shopId: shop?.id,
          designId: plan.design?.id,
          tryOnId: tryOn?.id,
          claimsDesign: plan.design?.oneOff ?? false,
          startsAt,
          endsAt,
          timeZone: artist.timeZone,
          holdUntil: hold < startsAt ? hold : startsAt,
          idea: ask.idea ?? '',
          placement: ask.placement,
          widthCm: ask.widthCm,
          palette: plan.palette,
          sittings: plan.sittings,
          estimateLow: plan.low,
          estimateHigh: plan.high,
          currency: artist.currency,
          events: { create: { status: 'REQUESTED', by: 'client' } },
        },
        select: { id: true },
      });
      await notify(
        artist.userId,
        {
          kind: 'BOOKING',
          text: `${nameOf(me)} asks for ${sayWhen(startsAt, artist.timeZone)}`,
          href: `/bookings/${booking.id}`,
          from: me.id,
        },
        tx,
      );
      return booking;
    });
    later('a letter about a new request', () => sayRequested(id));
    return id;
  } catch (err) {
    if (violates(err, 'booking_no_overlap')) throw gone();
    if (violates(err, 'booking_one_off_once'))
      throw new HttpError(409, 'that drawing is only done once, and somebody already has it');
    if (violates(err, 'tryOnId'))
      throw new HttpError(409, 'that picture already belongs to another booking');
    throw err;
  }
}

export type Side = 'client' | 'artist';
type Step = z.output<typeof bookingStep>;

/** Who may move a booking where, from what, and whether that is before or after it starts. */
const moves: Record<
  Step['to'],
  { from: Partial<Record<Side, BookingStatus[]>>; when?: 'before' | 'after' }
> = {
  CONFIRMED: { from: { artist: ['REQUESTED'] }, when: 'before' },
  DECLINED: { from: { artist: ['REQUESTED'] } },
  CANCELLED: {
    from: { client: ['REQUESTED', 'CONFIRMED'], artist: ['CONFIRMED'] },
    when: 'before',
  },
  COMPLETED: { from: { artist: ['CONFIRMED'] }, when: 'after' },
  NO_SHOW: { from: { artist: ['CONFIRMED'] }, when: 'after' },
};

/** What somebody can do with a booking right now. The page asks this too, so buttons and rules agree. */
export function openMoves(side: Side, { status, startsAt }: { status: string; startsAt: Date }) {
  const when = startsAt > new Date() ? 'before' : 'after';
  return (Object.keys(moves) as Step['to'][]).filter((to) => {
    const { from, when: only } = moves[to];
    return from[side]?.some((state) => state === status) && (!only || only === when);
  });
}

/**
 * The artist sees the picture of somebody's skin while there is something to do on it, and it is
 * gone the day after, whether or not anybody has pressed a button.
 */
export const mayLook = () =>
  ({
    status: { in: ['REQUESTED', 'CONFIRMED'] },
    endsAt: { gt: daysAgo(1) },
  }) satisfies Prisma.BookingWhereInput;

/** Lets go of the pictures that came along with bookings that are over. */
export const dropPictures = () =>
  db.booking.updateMany({
    where: { tryOnId: { not: null }, NOT: mayLook() },
    data: { tryOnId: null },
  });

const words: Record<Step['to'], string> = {
  CONFIRMED: 'said yes to',
  DECLINED: 'said no to',
  CANCELLED: 'cancelled',
  COMPLETED: 'finished',
  NO_SHOW: 'marked as missed',
};

export async function moveBooking(me: Me, id: string, { to, note, price, minutes }: Step) {
  const booking = await db.booking.findFirst({
    where: { id, OR: [{ clientId: me.id }, { artist: { userId: me.id } }] },
    include: { artist: { select: { slug: true, name: true, userId: true } } },
  });
  if (!booking) throw notFound('that booking');
  const side: Side = booking.clientId === me.id ? 'client' : 'artist';
  const { from, when } = moves[to];
  const states = from[side];
  if (!states) throw new HttpError(403, 'only the artist can do that');

  const { startsAt, timeZone } = booking;
  const now = new Date();
  const yes = to === 'CONFIRMED';
  const [who, other] =
    side === 'client'
      ? [booking.clientName, booking.artist.userId]
      : [booking.artist.name, booking.clientId];
  try {
    const mail = await db.$transaction(async (tx) => {
      await oneAtATime(tx, `artist:${booking.artist.slug}`);
      // the state is part of the question: of two people pressing at once, one gets nothing
      const { count } = await tx.booking.updateMany({
        where: {
          id,
          status: { in: states },
          startsAt: when && (when === 'before' ? { gt: now } : { lte: now }),
        },
        data: {
          status: to,
          ...(yes && price != null && { price }),
          ...(yes && minutes && { endsAt: new Date(startsAt.getTime() + minutes * MINUTE) }),
          ...(!yes && { tryOnId: null }),
        },
      });
      if (!count) throw new HttpError(409, 'this booking has moved on, have another look at it');
      // when they have closed the door they still have to know that it is off, and nothing else
      const shut = !!other && (await blockBetween(me.id, other, tx)).theirs;
      const word = shut ? null : note;
      await tx.bookingEvent.create({ data: { bookingId: id, status: to, by: side, note: word } });
      if (!other || (shut && to !== 'CANCELLED')) return null;
      await notify(
        other,
        {
          kind: 'BOOKING',
          text: `${who} ${words[to]} ${sayWhen(startsAt, timeZone)}`,
          href: `/bookings/${id}`,
          from: me.id,
        },
        tx,
      );
      return letterMoved(id, to, side, tx, { note: word });
    });
    post([mail]);
  } catch (err) {
    if (violates(err, 'booking_no_overlap'))
      throw new HttpError(409, 'that would run into the next booking');
    throw err;
  }
}

interface End {
  to: 'DECLINED' | 'CANCELLED';
  side: Side;
  /** when it was not them who did it */
  by?: 'system';
  says?: (who: string, when: string) => string;
  /** the artist and their book are about to go, so there will be no page to look at */
  gone?: boolean;
}

/** Ends whatever is still ahead and fits, for one side. Returns the letters to the other. */
async function endAll(
  tx: Tx,
  where: Prisma.BookingWhereInput,
  { to, side, by, says = (who, when) => `${who} ${words[to]} ${when}`, gone }: End,
): Promise<(Mail | null)[]> {
  const ended = await tx.booking.updateManyAndReturn({
    where: { ...where, startsAt: { gt: new Date() } },
    data: { status: to, tryOnId: null },
    include: { artist: { select: { name: true, userId: true } } },
  });
  const letters = [];
  for (const { id, clientId, clientName, startsAt, timeZone, artist } of ended) {
    await tx.bookingEvent.create({ data: { bookingId: id, status: to, by: by ?? side } });
    const [who, whose, other] =
      side === 'client'
        ? [clientName, clientId, artist.userId]
        : [artist.name, artist.userId, clientId];
    if (!other) continue;
    const text = says(who, sayWhen(startsAt, timeZone));
    const href = gone ? '/bookings' : `/bookings/${id}`;
    // that somebody is not here any more has to be there when they are gone
    const from = by === 'system' ? null : whose;
    await notify(other, { kind: 'BOOKING', text, href, from }, tx);
    letters.push(await letterMoved(id, to, side, tx, { href }));
  }
  return letters;
}

/** Takes back every request between two people that nobody has answered yet. */
export async function withdraw(tx: Tx, me: string, them: string) {
  const status = 'REQUESTED';
  const asked = { status, clientId: them, artist: { userId: me } } as const;
  const asking = { status, clientId: me, artist: { userId: them } } as const;
  return [
    ...(await endAll(tx, asked, { to: 'DECLINED', side: 'artist' })),
    ...(await endAll(tx, asking, { to: 'CANCELLED', side: 'client' })),
  ];
}

/** Calls off everything still ahead of somebody who leaves or is shut out. */
export async function callOff(tx: Tx, userId: string, { gone = false } = {}) {
  const ahead = { status: { in: ['REQUESTED', 'CONFIRMED'] } } satisfies Prisma.BookingWhereInput;
  const off = {
    to: 'CANCELLED',
    by: 'system',
    says: (who: string, when: string) => `${who} is not here any more, so ${when} is off`,
  } as const;
  return [
    ...(await endAll(tx, { ...ahead, clientId: userId }, { ...off, side: 'client' })),
    ...(await endAll(tx, { ...ahead, artist: { userId } }, { ...off, side: 'artist', gone })),
  ];
}

/**
 * Takes an artist off a shop's team. What was booked there still stands, only not there any more:
 * the shop no longer reads it, and the client hears that they have to ask for another address.
 */
export async function partWays(shopId: string, artistId: string, by: 'shop' | 'artist') {
  const member = await db.shopMember.findUnique({
    where: { shopId_artistId: { shopId, artistId } },
    select: {
      acceptedAt: true,
      shop: { select: { name: true, ownerId: true } },
      artist: { select: { name: true, slug: true, userId: true } },
    },
  });
  if (!member) throw notFound();
  const { shop, artist } = member;
  await db.$transaction(async (tx) => {
    await oneAtATime(tx, `artist:${artist.slug}`);
    const { count } = await tx.shopMember.deleteMany({ where: { shopId, artistId } });
    if (!count) throw notFound();
    const moved = await tx.booking.updateManyAndReturn({
      where: {
        shopId,
        artistId,
        status: { in: ['REQUESTED', 'CONFIRMED'] },
        startsAt: { gt: new Date() },
      },
      data: { shopId: null },
      select: { id: true, clientId: true },
    });
    for (const { id, clientId } of moved)
      if (clientId)
        await notify(
          clientId,
          {
            kind: 'BOOKING',
            text: `${artist.name} is no longer at ${shop.name}. Ask them where your appointment will be.`,
            href: `/bookings/${id}`,
            from: artist.userId,
          },
          tx,
        );
    if (by === 'shop' && member.acceptedAt)
      await notify(
        artist.userId,
        {
          kind: 'SHOP',
          text: `${shop.name} took you off their team`,
          href: '/studio/profile',
          from: shop.ownerId,
        },
        tx,
      );
  });
}
