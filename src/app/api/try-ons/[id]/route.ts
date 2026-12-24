import { byId } from '@/lib/schemas';
import { db } from '@/server/db';
import { dropPicture } from '@/server/pictures';
import { notFound, route } from '@/server/route';

export const DELETE = route({ who: 'member', params: byId }, async ({ me, params }) => {
  const mine = await db.tryOn.findFirst({
    where: { id: params.id, userId: me.id },
    select: { imageKey: true, booking: { select: { id: true } } },
  });
  if (!mine) throw notFound();
  await db.tryOn.deleteMany({ where: { id: params.id, userId: me.id } });
  await dropPicture(mine.imageKey);
});
