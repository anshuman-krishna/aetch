import { z } from 'zod';
import { byUsername } from '@/lib/schemas';
import { readUpTo } from '@/server/messages';
import { route } from '@/server/route';

/** Everything up to this message has been seen. */
export const POST = route(
  { who: 'member', limit: 'read', params: byUsername, body: z.object({ upTo: z.cuid() }) },
  ({ me, params, body }) => readUpTo(me, params.username, body.upTo),
);
