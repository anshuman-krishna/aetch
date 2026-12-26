import { nameOf } from '@/lib/people';
import { byId } from '@/lib/schemas';
import { mustBeOpen } from '@/server/blocks';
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
    select: { author: { select: { id: true, name: true, username: true } } },
  });
  if (!post) throw notFound('that post');
  const { author } = post;
  return db.$transaction(async (tx) => {
    if (author.id !== me.id) await mustBeOpen(tx, me.id, author, 'likes');
    const { count } = await tx.postLike.createMany({
      data: { userId: me.id, postId: id },
      skipDuplicates: true,
    });
    if (count && author.id !== me.id)
      await noticeOnce(
        author.id,
        { kind: 'LIKE', text: `${nameOf(me)} likes your post`, href: `/wall/${id}`, from: me.id },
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
