import { z } from 'zod';
import { safeNext } from '@/lib/next-path';
import { startSignIn } from '@/server/auth';
import { env } from '@/server/env';
import { HttpError, notFound, route } from '@/server/route';

export const POST = route(
  { who: 'anyone', limit: 'signIn', body: z.object({ next: z.string().nullish() }) },
  async ({ body }) => {
    if (!env().GOOGLE_CLIENT_ID) throw notFound();
    const { url, cookies, refused } = await startSignIn('google', {
      callbackUrl: safeNext(body.next),
    });
    if (refused) throw new HttpError(502, 'google is not answering, use the mail link instead');
    const res = Response.json({ url });
    for (const cookie of cookies) res.headers.append('set-cookie', cookie);
    return res;
  },
);
