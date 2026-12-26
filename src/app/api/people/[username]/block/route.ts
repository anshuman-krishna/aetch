import { byUsername } from '@/lib/schemas';
import { pairOf } from '@/server/blocks';
import { withdraw } from '@/server/bookings';
import { db, oneAtATime } from '@/server/db';
import { post } from '@/server/letters';
import { HttpError, notFound, route } from '@/server/route';

/**
 * No more from them. What was not agreed yet falls away, and what stands stays. It waits for
 * whatever the two are sending each other at this moment, so nothing slips in behind it.
 */
export const PUT = route({ who: 'member', params: byUsername }, async ({ me, params }) => {
  const them = await db.user.findUnique({
    where: { username: params.username },
    select: { id: true, artist: { select: { slug: true } } },
  });
  if (!them) throw notFound('that person');
  if (them.id === me.id) throw new HttpError(400, 'that is you');

  const books = [me.artist?.slug, them.artist?.slug].filter((slug) => slug !== undefined);
  const letters = await db.$transaction(async (tx) => {
    for (const slug of books.sort()) await oneAtATime(tx, `artist:${slug}`);
    await oneAtATime(tx, `pair:${pairOf(me.id, them.id)}`);
    await tx.block.createMany({ data: { byId: me.id, onId: them.id }, skipDuplicates: true });
    await tx.follow.deleteMany({
      where: {
        OR: [
          { followerId: me.id, followingId: them.id },
          { followerId: them.id, followingId: me.id },
        ],
      },
    });
    // being asked onto a team is a request as well
    const asked = (ownerId: string, userId: string) => ({ shop: { ownerId }, artist: { userId } });
    await tx.shopMember.deleteMany({
      where: { acceptedAt: null, OR: [asked(me.id, them.id), asked(them.id, me.id)] },
    });
    return withdraw(tx, me.id, them.id);
  });
  post(letters);
});

export const DELETE = route({ who: 'member', params: byUsername }, async ({ me, params }) => {
  await db.block.deleteMany({ where: { byId: me.id, on: params } });
});
