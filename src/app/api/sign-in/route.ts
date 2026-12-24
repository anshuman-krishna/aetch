import { z } from 'zod';
import { safeNext } from '@/lib/next-path';
import { startSignIn } from '@/server/auth';
import { env } from '@/server/env';
import { assertWithin, HttpError, route } from '@/server/route';

const body = z.object({
  email: z.email('that does not look like an address').max(200),
  next: z.string().nullish(),
});

export const POST = route({ who: 'anyone', limit: 'mail', body }, async ({ body }) => {
  const { SMTP_URL, NODE_ENV } = env();
  if (!SMTP_URL && NODE_ENV === 'production')
    throw new HttpError(404, 'mail sign-in is not set up here');
  // the route already limits by address of the caller; this protects the mailbox
  await assertWithin('mail', body.email.toLowerCase());
  await startSignIn('email', { email: body.email, callbackUrl: safeNext(body.next) });
  // the same answer for new, known and suspended addresses
  return { next: '/sign-in?sent=1' };
});
