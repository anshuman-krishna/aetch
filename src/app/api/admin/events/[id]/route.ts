import { byId, eventFields } from '@/lib/schemas';
import { db } from '@/server/db';
import { record } from '@/server/moderation';
import { notFound, route } from '@/server/route';

export const PUT = route(
  { who: 'admin', params: byId, body: eventFields },
  async ({ me, params, body }) => {
    const [event] = await db.event.updateManyAndReturn({
      where: { id: params.id },
      data: body,
      select: { slug: true },
    });
    if (!event) throw notFound('that event');
    await record(me, 'changed', { target: body.name, targetId: params.id });
    return { next: `/events/${event.slug}` };
  },
);

export const DELETE = route({ who: 'admin', params: byId }, async ({ me, params }) => {
  const event = await db.event.findUnique({ where: { id: params.id }, select: { name: true } });
  if (!event || !(await db.event.deleteMany({ where: { id: params.id } })).count)
    throw notFound('that event');
  await record(me, 'took down', { target: event.name, targetId: params.id });
  return { next: '/events' };
});
