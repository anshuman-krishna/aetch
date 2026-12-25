import { z } from 'zod';
import { nameOf } from '@/lib/people';
import { byId } from '@/lib/schemas';
import { db } from '@/server/db';
import { notify } from '@/server/notices';
import { stillUp } from '@/server/posts';
import { notFound, route } from '@/server/route';

const body = z.object({
  body: z
    .string({ error: 'write something first' })
    .trim()
    .min(1, 'write something first')
    .max(1000, 'that is too long for a comment'),
});

export const POST = route(
  { who: 'member', limit: 'message', params: byId, body },
  async ({ me, params: { id }, body: { body } }) => {
    const post = await db.post.findFirst({
      where: { id, ...stillUp },
      select: { authorId: true },
    });
    if (!post) throw notFound('that post');
    await db.$transaction(async (tx) => {
      await tx.comment.create({ data: { postId: id, authorId: me.id, body } });
      await tx.post.update({ where: { id }, data: { commentCount: { increment: 1 } } });
      const start = body.length > 80 ? `${body.slice(0, 80).trimEnd()}…` : body;
      if (post.authorId !== me.id)
        await notify(
          post.authorId,
          { kind: 'COMMENT', text: `${nameOf(me)} on your post: ${start}`, href: `/wall/${id}` },
          tx,
        );
    });
  },
);
