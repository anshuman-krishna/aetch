import { artistFields } from '@/lib/schemas';
import { db } from '@/server/db';
import { HttpError, route } from '@/server/route';
import { withSlug } from '@/server/slugs';

/** Tuesday to saturday, ten to six: a place to start from, changed under "hours". */
const usualWeek = [2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens: 600, closes: 1080 }));

export const POST = route({ who: 'member', body: artistFields }, async ({ me, body }) => {
  if (me.artist) throw new HttpError(409, 'you already have an artist page');
  await withSlug(body.name, 'artist', (slug) =>
    db.artist.create({ data: { ...body, slug, userId: me.id, hours: { create: usualWeek } } }),
  );
  return { next: '/studio/flash/new' };
});

export const PATCH = route(
  { who: 'artist', body: artistFields.partial() },
  async ({ me, body }) => {
    await db.artist.update({ where: { id: me.artist.id }, data: body });
  },
);
