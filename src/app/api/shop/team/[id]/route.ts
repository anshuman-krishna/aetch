import { z } from 'zod';
import { keysOf, shopRoles } from '@/lib/labels';
import { byId } from '@/lib/schemas';
import { db } from '@/server/db';
import { notFound, route } from '@/server/route';

const body = z.object({ role: z.enum(keysOf(shopRoles)) });

/** `id` is the artist's. Only ever looks at the caller's own shop. */
export const PATCH = route({ who: 'shop', params: byId, body }, async ({ me, params, body }) => {
  const { count } = await db.shopMember.updateMany({
    where: { shopId: me.shop.id, artistId: params.id },
    data: body,
  });
  if (!count) throw notFound();
});

export const DELETE = route({ who: 'shop', params: byId }, async ({ me, params }) => {
  const { count } = await db.shopMember.deleteMany({
    where: { shopId: me.shop.id, artistId: params.id },
  });
  if (!count) throw notFound();
});
