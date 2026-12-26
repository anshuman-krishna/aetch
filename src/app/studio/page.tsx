import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { states } from '@/lib/booking-words';
import { sayDayShort } from '@/lib/dates';
import { db } from '@/server/db';
import { numbersFor } from '@/server/numbers';
import { requireArtist } from '@/server/viewer';
import { BookingList, bookingLine } from '@/ui/booking-list';
import { ButtonLink } from '@/ui/button';
import { DayChart } from '@/ui/day-chart';
import { Page } from '@/ui/page';

export const metadata: Metadata = { title: 'Your numbers' };

export default async function Studio() {
  const me = await requireArtist('/studio');
  const [numbers, next] = await Promise.all([
    numbersFor(me),
    db.booking.findMany({
      where: { artistId: me.artist.id, status: 'CONFIRMED', startsAt: { gt: new Date() } },
      select: bookingLine,
      orderBy: { startsAt: 'asc' },
      take: 5,
    }),
  ]);
  const { days, top, bookings, rating, reviews } = numbers;
  const most = Math.max(1, ...top.map(({ views }) => views));
  const facts = [
    ['on your wall', numbers.drawings],
    ['pins', numbers.pins],
    ['looks in all', numbers.looks],
    ['followers', numbers.followers],
    [reviews === 1 ? 'review' : 'reviews', reviews],
    ['of 5', rating?.toFixed(1)],
  ] as const;
  const series = (what: 'views' | 'tryOns') =>
    days.map((row) => ({ day: sayDayShort(row.day), count: row[what] }));

  return (
    <Page
      title="Your numbers"
      note="Your own visits are not counted, and nobody else counts more than once an hour."
      actions={
        <>
          <ButtonLink href="/studio/flash">Your flash</ButtonLink>
          <ButtonLink href="/studio/bookings">Your book</ButtonLink>
        </>
      }
    >
      <dl className="flex flex-wrap gap-x-10 gap-y-3 border-b border-ink px-4 py-4 sm:px-6">
        {facts.map(
          ([what, value]) =>
            value !== undefined && (
              <div key={what} className="flex flex-col-reverse">
                <dt className="caps text-soft">{what}</dt>
                <dd className="text-3xl leading-tight font-semibold">{value}</dd>
              </div>
            ),
        )}
      </dl>
      <div className="grid border-b border-ink lg:grid-cols-2 lg:divide-x lg:divide-ink max-lg:divide-y max-lg:divide-ink">
        <DayChart title="Looked at" what="looks" days={series('views')} color="var(--ink)" />
        <DayChart title="Tried on" what="try-ons" days={series('tryOns')} color="var(--violet)" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="stop" className="p-4 sm:p-6">
          <h2 id="stop" className="text-xl font-semibold">
            Where people stop
          </h2>
          {top.length ? (
            <ol className="mt-3 grid grid-cols-1 gap-3">
              {top.map(({ id, title, imageKey, views, tryOns }) => (
                <li key={id} className="flex items-center gap-3">
                  <span className="relative block size-12 shrink-0 bg-plate">
                    <Image
                      src={`/files/${imageKey}`}
                      alt=""
                      fill
                      sizes="3rem"
                      className="object-contain p-0.5 mix-blend-multiply"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex justify-between gap-4">
                      <Link
                        href={`/studio/flash/${id}`}
                        className="truncate font-semibold hover:text-violet"
                      >
                        {title}
                      </Link>
                      <span className="shrink-0 text-soft tabular-nums">
                        {views} looks, {tryOns} tried on
                      </span>
                    </p>
                    <span
                      className="mt-1 block h-1.5 bg-ink"
                      style={{ width: `${Math.max(0.5, (views / most) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3">Nobody has looked at your drawings in the last 30 days.</p>
          )}
        </section>
        <div className="border-ink max-lg:border-t lg:border-l">
          <section aria-labelledby="next" className="border-b border-ink">
            <h2 id="next" className="border-b border-hair px-4 py-3 text-xl font-semibold sm:px-6">
              Next in the chair
            </h2>
            {next.length ? (
              <BookingList bookings={next} who="client" />
            ) : (
              <p className="px-4 py-6 sm:px-6">Nobody yet.</p>
            )}
          </section>
          <section aria-labelledby="booked" className="p-4 sm:p-6">
            <h2 id="booked" className="text-xl font-semibold">
              All your bookings
            </h2>
            <dl className="mt-2">
              {Object.entries(states).map(
                ([status, label]) =>
                  bookings.has(status as keyof typeof states) && (
                    <div
                      key={status}
                      className="flex justify-between border-b border-hair py-1.5 last:border-0"
                    >
                      <dt>{label}</dt>
                      <dd className="tabular-nums">
                        {bookings.get(status as keyof typeof states)}
                      </dd>
                    </div>
                  ),
              )}
            </dl>
          </section>
        </div>
      </div>
    </Page>
  );
}
