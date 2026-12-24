import { z } from 'zod';
import { safeNext } from '@/lib/next-path';
import { route } from '@/server/route';
import { passTwoFactor } from '@/server/two-factor';

const body = z.object({ code: z.string().max(40), next: z.string().nullish() });

export const POST = route({ who: 'session', limit: 'code', body }, async ({ me, body }) => {
  await passTwoFactor(me, body.code);
  return { next: safeNext(body.next) };
});
