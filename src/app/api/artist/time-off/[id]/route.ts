import { byId } from '@/lib/schemas';
import { db } from '@/server/db';
import { notFound, route } from '@/server/route';

export const DELETE = route({ who: 'artist', params: byId }, async ({ me, params }) => {
  const { count } = await db.timeOff.deleteMany({
    where: { id: params.id, artistId: me.artist.id },
  });
  if (!count) throw notFound();
});
