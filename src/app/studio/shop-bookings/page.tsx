import type { Metadata } from 'next';
import { db } from '@/server/db';
import { requireShop } from '@/server/viewer';
import { BookingList, bookingLine } from '@/ui/booking-list';
import { Page } from '@/ui/page';

export const metadata: Metadata = { title: 'Bookings in the shop' };

/** Who comes in and when. Saying yes or no stays with the artist. */
export default async function ShopBookings() {
  const me = await requireShop('/studio/shop-bookings');
  const now = new Date();
  const here = { shopId: me.shop.id };
  const [ahead, before] = await Promise.all([
    db.booking.findMany({
      where: { ...here, status: { in: ['REQUESTED', 'CONFIRMED'] }, endsAt: { gt: now } },
      select: bookingLine,
      orderBy: { startsAt: 'asc' },
    }),
    db.booking.findMany({
      where: { ...here, OR: [{ endsAt: { lte: now } }, { status: 'COMPLETED' }] },
      select: bookingLine,
      orderBy: { startsAt: 'desc' },
      take: 50,
    }),
  ]);
  return (
    <Page title="In the shop" note="Everybody’s bookings here. The artists answer for themselves.">
      {ahead.length ? (
        <BookingList bookings={ahead} who="both" />
      ) : (
        <p className="px-4 py-12 text-lg sm:px-6">Nothing coming up.</p>
      )}
      {before.length > 0 && (
        <section aria-labelledby="before" className="border-t border-ink">
          <h2 id="before" className="border-b border-hair px-4 py-3 text-xl font-semibold sm:px-6">
            Before
          </h2>
          <BookingList bookings={before} who="both" />
        </section>
      )}
    </Page>
  );
}
