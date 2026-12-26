import { nameOf } from '@/lib/people';
import { byId, reviewFields } from '@/lib/schemas';
import { blockBetween } from '@/server/blocks';
import { db, isUniqueClash } from '@/server/db';
import { notify } from '@/server/notices';
import { HttpError, notFound, route } from '@/server/route';

/** One review per finished booking, by whoever sat in the chair. */
export const POST = route(
  { who: 'member', params: byId, body: reviewFields },
  async ({ me, params, body }) => {
    const booking = await db.booking.findFirst({
      where: { id: params.id, clientId: me.id },
      select: { status: true, artist: { select: { id: true, userId: true, slug: true } } },
    });
    if (!booking) throw notFound('that booking');
    if (booking.status !== 'COMPLETED')
      throw new HttpError(409, 'you can say how it was once it is done');
    const { artist } = booking;
    try {
      await db.$transaction(async (tx) => {
        await tx.review.create({
          data: { ...body, bookingId: params.id, artistId: artist.id, authorId: me.id },
        });
        // who closed the door does not hear about it, but it is on their page
        if ((await blockBetween(me.id, artist.userId, tx)).theirs) return;
        await notify(
          artist.userId,
          {
            kind: 'REVIEW',
            text: `${nameOf(me)} left you ${body.rating} of 5`,
            href: `/artists/${artist.slug}#reviews`,
            from: me.id,
          },
          tx,
        );
      });
    } catch (err) {
      if (isUniqueClash(err)) throw new HttpError(409, 'you already said how it was');
      throw err;
    }
  },
);
