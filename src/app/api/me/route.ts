import { z } from 'zod';
import { keysOf, styles } from '@/lib/labels';
import { safeNext } from '@/lib/next-path';
import { db, isUniqueClash } from '@/server/db';
import { HttpError, route } from '@/server/route';

// names that would let somebody speak for the site
const RESERVED = ['admin', 'aetch', 'moderator', 'staff', 'support', 'help', 'security'];

const body = z.object({
  username: z
    .string({ error: 'pick a username' })
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9_-]{2,29}$/, 'use 3 to 30 letters, numbers, - or _')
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
