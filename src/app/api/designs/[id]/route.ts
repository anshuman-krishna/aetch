import { byId, designFields } from '@/lib/schemas';
import { db } from '@/server/db';
import { dropPicture } from '@/server/pictures';
import { HttpError, notFound, route } from '@/server/route';

export const PATCH = route(
  { who: 'artist', params: byId, body: designFields.partial() },
  async ({ me, params, body }) => {
    const { count } = await db.design.updateMany({
      where: { id: params.id, artistId: me.artist.id },
      data: body,
    });
    if (!count) throw notFound('that drawing');
    return { next: '/studio/flash' };
  },
);

export const DELETE = route({ who: 'artist', params: byId }, async ({ me, params }) => {
  const mine = { id: params.id, artistId: me.artist.id };
  const design = await db.design.findFirst({
    where: mine,
    select: {
      imageKey: true,
      _count: { select: { bookings: { where: { status: { in: ['REQUESTED', 'CONFIRMED'] } } } } },
    },
  });
  if (!design) throw notFound('that drawing');
  if (design._count.bookings) throw new HttpError(409, 'somebody has booked this one');
  await db.design.deleteMany({ where: mine });
  await dropPicture(design.imageKey);
  return { next: '/studio/flash' };
});
