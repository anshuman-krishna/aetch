import { z } from 'zod';
import { markSeen } from '@/server/notices';
import { route } from '@/server/route';

/** `href` is the page that was looked at. Without one it is the list of all of them. */
const body = z.object({ href: z.string().max(300).optional() });

export const POST = route({ who: 'member', limit: 'read', body }, ({ me, body }) =>
  markSeen(me.id, body.href),
);
