import { z } from 'zod';
import { byId } from '@/lib/schemas';
import { changePerson } from '@/server/moderation';
import { route } from '@/server/route';

const body = z.object({
  suspended: z.boolean().optional(),
  /** checked by us: their artist page, their shop */
  artist: z.boolean().optional(),
  shop: z.boolean().optional(),
  note: z.string().trim().max(500).nullish(),
});

export const PATCH = route({ who: 'admin', params: byId, body }, ({ me, params, body }) =>
  changePerson(me, params.id, body),
);
