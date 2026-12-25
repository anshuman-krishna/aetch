import { z } from 'zod';
import { weekFields } from '@/lib/schemas';
import { db } from '@/server/db';
import { route } from '@/server/route';

/** The whole week at once. Days that are left out are days off. */
export const PUT = route(
  { who: 'artist', body: z.object({ week: weekFields }) },
  async ({ me, body }) => {
    const artistId = me.artist.id;
    await db.$transaction([
      db.workingHours.deleteMany({ where: { artistId } }),
      db.workingHours.createMany({ data: body.week.map((day) => ({ ...day, artistId })) }),
    ]);
  },
);
