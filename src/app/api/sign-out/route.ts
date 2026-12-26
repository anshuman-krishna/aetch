import { db } from '@/server/db';
import { env } from '@/server/env';
import { route } from '@/server/route';
import { noCookie } from '@/server/session';

/** Posted by a plain form, so the browser loads a fresh page and keeps nothing of the old one. */
export const POST = route({ who: 'session' }, async ({ me }) => {
  await db.session.delete({ where: { id: me.sessionId } });
  return new Response(null, {
    status: 303,
    headers: {
      location: env().APP_URL,
      'set-cookie': noCookie(),
      'clear-site-data': '"cache"',
    },
  });
});
