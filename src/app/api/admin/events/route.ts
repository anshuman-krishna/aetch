import { eventFields } from '@/lib/schemas';
import { addEvent } from '@/server/events';
import { record } from '@/server/moderation';
import { route } from '@/server/route';

export const POST = route({ who: 'admin', body: eventFields }, async ({ me, body }) => {
  const { id, slug } = await addEvent(body);
  await record(me, 'announced', { target: body.name, targetId: id });
  return { next: `/events/${slug}` };
});
