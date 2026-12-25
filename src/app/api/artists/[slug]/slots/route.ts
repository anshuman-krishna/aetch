import { z } from 'zod';
import { bySlug, jobFields } from '@/lib/schemas';
import { findBookable, openTimes, planFor } from '@/server/bookings';
import { notFound, route } from '@/server/route';

const query = jobFields.extend({ from: z.iso.date().optional() });

/** When an artist has time for something this big. Only what is free, never what is in the way. */
export const GET = route({ who: 'anyone', params: bySlug, query }, async ({ params, query }) => {
  const artist = await findBookable(params.slug);
  if (!artist) throw notFound('that artist');
  const { minutes, sittings, hours, low, high } = await planFor(artist, query);
  const times = await openTimes(artist, minutes, query.from);
  return { minutes, sittings, hours, low, high, ...times };
});
