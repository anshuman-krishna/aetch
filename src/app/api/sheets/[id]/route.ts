import { z } from 'zod';
import { byId } from '@/lib/schemas';
import { db } from '@/server/db';
import { notFound, route } from '@/server/route';

const body = z.object({
  title: z.string().trim().min(1).max(60).optional(),
  note: z.string().trim().max(300).nullish(),
  isPublic: z.boolean().optional(),
});

export const PATCH = route({ who: 'member', params: byId, body }, async ({ me, params, body }) => {
  const mine = { id: params.id, ownerId: me.id };
  const { count } = await db.sheet.updateMany({ where: mine, data: body });
  if (!count) throw notFound('that sheet');
});

export const DELETE = route({ who: 'member', params: byId }, async ({ me, params }) => {
  const { count } = await db.sheet.deleteMany({ where: { id: params.id, ownerId: me.id } });
  if (!count) throw notFound('that sheet');
  return { next: '/pinned' };
});
