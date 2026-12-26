import { z } from 'zod';
import { keysOf, styles } from '@/lib/labels';
import { safeNext } from '@/lib/next-path';
import { username } from '@/lib/schemas';
import { db, isUniqueClash } from '@/server/db';
import { leave } from '@/server/leave';
import { HttpError, route } from '@/server/route';
import { noCookie } from '@/server/session';
import { askAgain } from '@/server/two-factor';

// names that would let somebody speak for the site
const RESERVED = ['admin', 'aetch', 'moderator', 'staff', 'support', 'help', 'security'];

const body = z.object({
  username: z
    .string({ error: 'pick a username' })
    .toLowerCase()
    .pipe(username)
    .refine((name) => !RESERVED.includes(name), 'that name is kept free'),
  name: z.string({ error: 'what should people call you?' }).max(80),
  bio: z.string().max(500).nullish(),
  taste: z
    .array(z.enum(keysOf(styles)))
    .max(15)
    .optional(),
  next: z.string().nullish(),
});

export const PATCH = route({ who: 'newcomer', body }, async ({ me, body: { next, ...fields } }) => {
  try {
    await db.user.update({ where: { id: me.id }, data: fields });
  } catch (err) {
    if (isUniqueClash(err)) throw new HttpError(409, 'somebody already has that username');
    throw err;
  }
  return next ? { next: safeNext(next) } : undefined;
});

const goodbye = z.object({
  /** typed by hand, so that nobody does this by accident */
  username: z.string({ error: 'type your username' }).trim().toLowerCase().max(40),
  code: z.string().max(40).nullish(),
});

/** Deletes the account and everything in it. */
export const DELETE = route(
  { who: 'member', limit: 'code', body: goodbye },
  async ({ me, body }) => {
    if (body.username !== me.username) throw new HttpError(400, 'that is not your username');
    await askAgain(me, body.code);
    await leave(me);
    return Response.json(
      { next: '/' },
      { headers: { 'set-cookie': noCookie(), 'clear-site-data': '"cache"' } },
    );
  },
);
