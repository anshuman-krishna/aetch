import type { z } from 'zod';
import { shopFields } from '@/lib/schemas';
import { db } from '@/server/db';
import { HttpError, route } from '@/server/route';
import { withSlug } from '@/server/slugs';

const placed = ({ spot, ...fields }: Partial<z.output<typeof shopFields>>) => ({
  ...fields,
  ...(spot === null ? { latitude: null, longitude: null } : spot),
});

export const POST = route({ who: 'member', body: shopFields }, async ({ me, body }) => {
  const taken = new HttpError(409, 'you already have a shop');
  if (me.shop) throw taken;
  await withSlug(body.name, 'shop', async (slug) => {
    // asked again on a clash: it can be the name, or this same person a moment ago
    if (await db.shop.findUnique({ where: { ownerId: me.id }, select: { id: true } })) throw taken;
    return db.shop.create({
      data: {
        name: body.name,
        city: body.city,
        country: body.country,
        ...placed(body),
        slug,
        ownerId: me.id,
        ...(me.artist && {
          members: { create: { artistId: me.artist.id, acceptedAt: new Date() } },
        }),
      },
    });
  });
  return { next: '/studio/shop' };
});

export const PATCH = route({ who: 'shop', body: shopFields.partial() }, async ({ me, body }) => {
  await db.shop.update({ where: { id: me.shop.id }, data: placed(body) });
});
