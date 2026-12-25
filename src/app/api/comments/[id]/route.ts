import { byId } from '@/lib/schemas';
import { db } from '@/server/db';
import { removeComment } from '@/server/posts';
import { notFound, route } from '@/server/route';

/** Whoever wrote it can take it back, and whoever put up the post can take it down. */
export const DELETE = route({ who: 'member', params: byId }, async ({ me, params: { id } }) =>
  db.$transaction(async (tx) => {
    const where = { id, OR: [{ authorId: me.id }, { post: { authorId: me.id } }] };
    const comment = await tx.comment.findFirst({ where, select: { postId: true } });
    if (!comment || !(await removeComment(tx, id, comment.postId))) throw notFound('that comment');
  }),
);
