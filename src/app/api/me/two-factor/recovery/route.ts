import { z } from 'zod';
import { route } from '@/server/route';
import { renewRecoveryCodes } from '@/server/two-factor';

const body = z.object({ code: z.string({ error: 'type a code first' }).max(40) });

export const POST = route({ who: 'member', limit: 'code', body }, async ({ me, body }) => ({
  recovery: await renewRecoveryCodes(me, body.code),
}));
