import { byId } from '@/lib/schemas';
import { db } from '@/server/db';
import { dropPicture } from '@/server/pictures';
import { notFound, route } from '@/server/route';

export const DELETE = route({ who: 'member', params: byId }, async ({ me, params: { id } }) => {
  const mine = { id, authorId: me.id };
  const post = await db.post.findFirst({ where: mine, select: { imageKey: true } });
  if (!post || !(await db.post.deleteMany({ where: mine })).count) throw notFound('that post');
  await dropPicture(post.imageKey);
  return { next: '/wall' };
});
