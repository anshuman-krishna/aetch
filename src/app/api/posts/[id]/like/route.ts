import { nameOf } from '@/lib/people';
import { byId } from '@/lib/schemas';
import { db, type Tx } from '@/server/db';
import { noticeOnce } from '@/server/notices';
import { stillUp } from '@/server/posts';
import { notFound, route } from '@/server/route';

/** The count moves by what really changed, so liking twice or from two tabs counts once. */
const changeBy = async (tx: Tx, id: string, changed: number) => {
  const { likeCount } = await tx.post.update({
    where: { id },
    data: { likeCount: { increment: changed } },
    select: { likeCount: true },
  });
  return { count: likeCount };
};

export const PUT = route({ who: 'member', params: byId }, async ({ me, params: { id } }) => {
  const post = await db.post.findFirst({
    where: { id, ...stillUp },
    select: { authorId: true },
  });
  if (!post) throw notFound('that post');
  return db.$transaction(async (tx) => {
    const { count } = await tx.postLike.createMany({
      data: { userId: me.id, postId: id },
      skipDuplicates: true,
    });
    if (count && post.authorId !== me.id)
      await noticeOnce(
        post.authorId,
        { kind: 'LIKE', text: `${nameOf(me)} likes your post`, href: `/wall/${id}` },
        tx,
      );
    return changeBy(tx, id, count);
  });
});

export const DELETE = route({ who: 'member', params: byId }, async ({ me, params: { id } }) =>
  db.$transaction(async (tx) => {
    const { count } = await tx.postLike.deleteMany({ where: { userId: me.id, postId: id } });
    if (!count && !(await tx.post.count({ where: { id } }))) throw notFound('that post');
    return changeBy(tx, id, -count);
  }),
);
