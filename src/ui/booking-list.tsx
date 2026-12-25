import type { Prisma } from '@prisma/client';
import clsx from 'clsx';
import Image from 'next/image';
import Link from 'next/link';
import { states } from '@/lib/booking-words';
import { placeOf, sayTime, yearIn } from '@/lib/dates';
import { placements } from '@/lib/labels';

export const bookingLine = {
  id: true,
  status: true,
  startsAt: true,
  endsAt: true,
  timeZone: true,
  clientName: true,
  idea: true,
  placement: true,
  widthCm: true,
  artist: { select: { name: true } },
  design: { select: { title: true, imageKey: true } },
} satisfies Prisma.BookingSelect;

type Line = Prisma.BookingGetPayload<{ select: typeof bookingLine }>;

const part = (at: Date, timeZone: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, ...options }).format(at);

/** Lines from an appointment book: the day in the margin, then who and what. */
export function BookingList({
  bookings,
  who,
}: {
  bookings: Line[];
  /** whose name to show: the other side's, or both for a shop */
  who: 'artist' | 'client' | 'both';
}) {
  return (
    <ul className="divide-y divide-hair">
      {bookings.map((booking) => {
        const { id, status, startsAt, endsAt, timeZone, design, artist, clientName } = booking;
        const over = !['REQUESTED', 'CONFIRMED'].includes(status);
        const name =
          who === 'both'
            ? `${clientName} with ${artist.name}`
            : who === 'artist'
              ? artist.name
              : clientName;
        return (
          <li key={id} className={clsx('relative flex hover:bg-plate/50', over && 'text-soft')}>
            <p className="grid w-20 shrink-0 content-center justify-items-center border-r border-hair py-3 sm:w-28">
              <span className="caps">{part(startsAt, timeZone, { weekday: 'short' })}</span>
              <span className="text-3xl leading-none font-semibold tabular-nums">
                {part(startsAt, timeZone, { day: 'numeric' })}
              </span>
              <span className="caps">
                {part(startsAt, timeZone, { month: 'short', year: yearIn(startsAt, timeZone) })}
              </span>
            </p>
            <div className="min-w-0 flex-1 px-4 py-3">
              <p className="flex flex-wrap items-baseline gap-x-3">
                <Link
                  href={`/bookings/${id}`}
                  className="text-xl font-semibold after:absolute after:inset-0 hover:text-violet"
                >
                  {name}
                </Link>
                <span className="tabular-nums">
                  {sayTime(startsAt, timeZone)} to {sayTime(endsAt, timeZone)}
                  {who === 'artist' && `, ${placeOf(timeZone)} time`}
                </span>
              </p>
              <p>
                {[
                  design?.title ?? 'Something new',
                  booking.widthCm && `${booking.widthCm}\u00a0cm`,
                  booking.placement && placements[booking.placement].toLowerCase(),
                ]
                  .filter(Boolean)
                  .join(', ')}
              </p>
              {!design && <p className="line-clamp-1 max-w-prose text-soft">{booking.idea}</p>}
            </div>
            {design && (
              <span className="relative hidden w-24 shrink-0 border-l border-hair bg-plate sm:block">
                <Image
                  src={`/files/${design.imageKey}`}
                  alt=""
                  fill
                  sizes="6rem"
                  className="object-contain p-2 mix-blend-multiply"
                />
              </span>
            )}
            <p
              className={clsx(
                'caps grid w-22 shrink-0 place-content-center border-l border-hair text-center sm:w-28',
                status === 'REQUESTED' && 'text-violet',
              )}
            >
              {states[status]}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
