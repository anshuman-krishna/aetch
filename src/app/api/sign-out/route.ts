import { db } from '@/server/db';
import { env } from '@/server/env';
import { route } from '@/server/route';
import { sessionCookie } from '@/server/session';

/** Posted by a plain form, so the browser loads a fresh page and keeps nothing of the old one. */
export const POST = route({ who: 'session' }, async ({ me }) => {
  await db.session.delete({ where: { id: me.sessionId } });
  const { name, options } = sessionCookie();
  return new Response(null, {
    status: 303,
    headers: {
      location: env().APP_URL,
      'set-cookie': `${name}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${options.secure ? '; Secure' : ''}`,
      'clear-site-data': '"cache"',
    },
  });
});
