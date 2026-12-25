import { z } from 'zod';
import { byUsername } from '@/lib/schemas';
import { sendMessage } from '@/server/messages';
import { route } from '@/server/route';

const body = z.object({
  body: z.string().trim().min(1, 'write something first').max(2000, 'that is too long for one'),
});

/** Writes to somebody. The first message begins the thread. */
export const POST = route(
  { who: 'member', limit: 'message', params: byUsername, body },
  ({ me, params, body }) => sendMessage(me, params.username, body.body),
);
