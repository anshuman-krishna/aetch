import { byId } from '@/lib/schemas';
import { db } from '@/server/db';
import { dropPicture } from '@/server/pictures';
import { notFound, route } from '@/server/route';

export const DELETE = route({ who: 'member', params: byId }, async ({ me, params }) => {
  const [mine] = await db.$transaction([
    db.drawing.findFirst({ where: { id: params.id, userId: me.id }, select: { imageKey: true } }),
    db.drawing.deleteMany({ where: { id: params.id, userId: me.id } }),
  ]);
  if (!mine) throw notFound('that drawing');
  await dropPicture(mine.imageKey);
});
