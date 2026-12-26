import { Attendance } from '@prisma/client';
import { z } from 'zod';
import { bySlug } from '@/lib/schemas';
import { db } from '@/server/db';
import { HttpError, notFound, route } from '@/server/route';

const body = z.object({ answer: z.enum(Attendance).nullable() });

/** Going, perhaps, or neither. */
export const PUT = route({ who: 'member', params: bySlug, body }, async ({ me, params, body }) => {
  const event = await db.event.findUnique({
    where: { slug: params.slug },
    select: { id: true, endsAt: true },
  });
  if (!event) throw notFound('that event');
  if (event.endsAt < new Date()) throw new HttpError(409, 'that one is over');
  const key = { eventId: event.id, userId: me.id };
  const { answer } = body;
  if (!answer) await db.eventGuest.deleteMany({ where: key });
  else
    await db.eventGuest.upsert({
      where: { eventId_userId: key },
      create: { ...key, answer },
      update: { answer },
    });
});
