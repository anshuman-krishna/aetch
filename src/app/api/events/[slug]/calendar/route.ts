import { calendar } from '@/lib/ics';
import { bySlug } from '@/lib/schemas';
import { db } from '@/server/db';
import { env } from '@/server/env';
import { notFound, route } from '@/server/route';

export const GET = route({ who: 'anyone', params: bySlug }, async ({ params: { slug } }) => {
  const event = await db.event.findUnique({ where: { slug } });
  if (!event) throw notFound('that event');
  const { id, name, description, venue, city, country, startsAt, endsAt, createdAt } = event;
  const file = calendar({
    uid: `${id}@aetch`,
    stamp: createdAt,
    startsAt,
    endsAt,
    title: name,
    notes: description,
    place: [venue, city, country].filter(Boolean).join(', '),
    url: new URL(`/events/${slug}`, env().APP_URL).href,
    sure: true,
  });
  return new Response(file, {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': `attachment; filename="${slug}.ics"`,
    },
  });
});
