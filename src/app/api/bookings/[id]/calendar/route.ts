import { calendar } from '@/lib/ics';
import { byId } from '@/lib/schemas';
import { db } from '@/server/db';
import { env } from '@/server/env';
import { notFound, route } from '@/server/route';

export const GET = route({ who: 'member', params: byId }, async ({ me, params }) => {
  const booking = await db.booking.findFirst({
    where: {
      id: params.id,
      status: { in: ['REQUESTED', 'CONFIRMED'] },
      OR: [{ clientId: me.id }, { artist: { userId: me.id } }],
    },
    include: {
      artist: { select: { name: true, city: true, userId: true } },
      design: { select: { title: true } },
      shop: { select: { name: true, street: true, postcode: true, city: true } },
    },
  });
  if (!booking) throw notFound('that booking');
  const { id, artist, shop, design, clientName, status, startsAt, endsAt, createdAt } = booking;
  const with_ = artist.userId === me.id ? clientName : artist.name;
  const text = calendar({
    uid: `booking-${id}@${new URL(env().APP_URL).host}`,
    stamp: createdAt,
    startsAt,
    endsAt,
    title: `Tattoo with ${with_}`,
    notes: design?.title ?? booking.idea,
    place: shop
      ? [shop.name, shop.street, shop.postcode, shop.city].filter(Boolean).join(', ')
      : artist.city,
    url: new URL(`/bookings/${id}`, env().APP_URL).href,
    sure: status === 'CONFIRMED',
  });
  return new Response(text, {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'attachment; filename="tattoo.ics"',
    },
  });
});
