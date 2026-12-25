import type { Metadata } from 'next';
import { db } from '@/server/db';
import { requireArtist } from '@/server/viewer';
import { BookingList, bookingLine } from '@/ui/booking-list';
import { Page } from '@/ui/page';

export const metadata: Metadata = { title: 'Your book' };

export default async function Book() {
  const me = await requireArtist('/studio/bookings');
  const now = new Date();
  const mine = { artistId: me.artist.id };
  const [waiting, ahead, open, before] = await Promise.all([
    db.booking.findMany({
      where: { ...mine, status: 'REQUESTED', startsAt: { gt: now } },
      select: bookingLine,
      orderBy: { holdUntil: 'asc' },
    }),
    db.booking.findMany({
      where: { ...mine, status: 'CONFIRMED', startsAt: { gt: now } },
      select: bookingLine,
      orderBy: { startsAt: 'asc' },
    }),
    db.booking.findMany({
      where: { ...mine, status: 'CONFIRMED', startsAt: { lte: now } },
      select: bookingLine,
      orderBy: { startsAt: 'desc' },
    }),
    db.booking.findMany({
      where: { ...mine, status: { notIn: ['REQUESTED', 'CONFIRMED'] } },
      select: bookingLine,
      orderBy: { startsAt: 'desc' },
      take: 50,
    }),
  ]);
  const parts = [
    ['Waiting for your answer', waiting],
    ['Did they come?', open],
    ['In the book', ahead],
    ['Before', before],
  ] as const;

  return (
    <Page
      title="Your book"
      note={
        waiting.length
          ? `${waiting.length === 1 ? 'Somebody is' : `${waiting.length} people are`} waiting for an answer.`
          : 'Nobody is waiting for an answer.'
      }
    >
      {parts.every(([, list]) => !list.length) && (
        <p className="px-4 py-16 text-lg sm:px-6">
          Nobody has asked for a time yet. People can once your hours are set and your books are
          open.
        </p>
      )}
      {parts.map(
        ([title, list]) =>
          list.length > 0 && (
            <section key={title} aria-label={title} className="border-ink not-first:border-t">
              <h2 className="border-b border-hair px-4 py-3 text-xl font-semibold sm:px-6">
                {title}
              </h2>
              <BookingList bookings={list} who="client" />
            </section>
          ),
      )}
    </Page>
  );
}
