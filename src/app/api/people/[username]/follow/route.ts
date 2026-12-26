import { nameOf } from '@/lib/people';
import { byUsername } from '@/lib/schemas';
import { mustBeOpen } from '@/server/blocks';
import { db } from '@/server/db';
import { noticeOnce } from '@/server/notices';
import { HttpError, notFound, route } from '@/server/route';

const followersOf = async (followingId: string) => ({
  count: await db.follow.count({ where: { followingId, follower: { suspendedAt: null } } }),
});

export const PUT = route({ who: 'member', params: byUsername }, async ({ me, params }) => {
  const them = await db.user.findFirst({
    where: { ...params, suspendedAt: null },
    select: { id: true, name: true, username: true },
  });
  if (!them) throw notFound('that person');
  if (them.id === me.id) throw new HttpError(400, 'that is you');
  await db.$transaction(async (tx) => {
    await mustBeOpen(tx, me.id, them, 'followers');
    const { count } = await tx.follow.createMany({
      data: { followerId: me.id, followingId: them.id },
      skipDuplicates: true,
    });
    if (count)
      await noticeOnce(
        them.id,
        {
          kind: 'FOLLOW',
          text: `${nameOf(me)} follows you`,
          href: `/people/${me.username}`,
          from: me.id,
        },
        tx,
      );
  });
  return followersOf(them.id);
});

export const DELETE = route({ who: 'member', params: byUsername }, async ({ me, params }) => {
  const them = await db.user.findUnique({ where: params, select: { id: true } });
  if (!them) throw notFound('that person');
  await db.follow.deleteMany({ where: { followerId: me.id, followingId: them.id } });
  return followersOf(them.id);
});
