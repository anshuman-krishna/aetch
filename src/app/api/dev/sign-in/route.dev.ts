import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { safeNext } from '@/lib/next-path';
import { db } from '@/server/db';
import { notFound, route } from '@/server/route';
import { hashToken, SESSION_DAYS, sessionCookie } from '@/server/session';

const body = z.object({ userId: z.cuid(), next: z.string().nullish() });

/** Signs in as anybody. Only `next dev` compiles this file: see pageExtensions in next.config.ts. */
export const POST = route({ who: 'anyone', limit: false, body }, async ({ body }) => {
  if (process.env.NODE_ENV !== 'development') throw notFound();
  const token = randomBytes(24).toString('base64url');
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db.session.create({
    data: { sessionToken: hashToken(token), userId: body.userId, expires, twoFactorAt: new Date() },
  });
  const res = Response.json({ next: safeNext(body.next) });
  res.headers.append(
    'set-cookie',
    `${sessionCookie().name}=${token}; Path=/; HttpOnly; SameSite=Lax; Expires=${expires.toUTCString()}`,
  );
  return res;
});
