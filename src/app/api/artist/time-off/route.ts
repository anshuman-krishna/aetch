import { daysOffFields } from '@/lib/schemas';
import { db } from '@/server/db';
import { HttpError, route } from '@/server/route';

const MOST = 60;

export const POST = route({ who: 'artist', body: daysOffFields }, async ({ me, body }) => {
  const artistId = me.artist.id;
  if ((await db.timeOff.count({ where: { artistId, endsOn: { gte: new Date() } } })) >= MOST)
    throw new HttpError(409, 'that is a lot of holidays, remove one first');
  await db.timeOff.create({
    data: {
      artistId,
      note: body.note,
      startsOn: new Date(body.startsOn),
      endsOn: new Date(body.endsOn),
    },
  });
});
