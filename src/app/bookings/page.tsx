import type { Metadata } from 'next';
import { db } from '@/server/db';
import { requireViewer } from '@/server/viewer';
import { BookingList, bookingLine } from '@/ui/booking-list';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';

export const metadata: Metadata = { title: 'Your bookings' };

export default async function Bookings() {
  const me = await requireViewer('/bookings');
  const now = new Date();
  const mine = { clientId: me.id };
  const [ahead, before] = await Promise.all([
    db.booking.findMany({
      where: { ...mine, status: { in: ['REQUESTED', 'CONFIRMED'] }, endsAt: { gt: now } },
      select: bookingLine,
      orderBy: { startsAt: 'asc' },
    }),
    db.booking.findMany({
      where: {
        ...mine,
        OR: [{ status: { notIn: ['REQUESTED', 'CONFIRMED'] } }, { endsAt: { lte: now } }],
      },
      select: bookingLine,
      orderBy: { startsAt: 'desc' },
      take: 50,
    }),
  ]);

  return (
    <Page
      title="Your bookings"
      note="When you asked for a chair, and what came of it."
      actions={<ButtonLink href="/artists?open=yes">Find somebody</ButtonLink>}
    >
      {ahead.length === 0 ? (
        <p className="px-4 py-12 text-lg sm:px-6">Nothing coming up.</p>
      ) : (
        <BookingList bookings={ahead} who="artist" />
      )}
      {before.length > 0 && (
        <section aria-labelledby="before" className="border-t border-ink">
          <h2 id="before" className="border-b border-hair px-4 py-3 text-xl font-semibold sm:px-6">
            Before
          </h2>
          <BookingList bookings={before} who="artist" />
        </section>
      )}
    </Page>
  );
}
