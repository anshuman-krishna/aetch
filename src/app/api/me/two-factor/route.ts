import { renderSVG } from 'uqr';
import { z } from 'zod';
import { route } from '@/server/route';
import { beginTwoFactor, confirmTwoFactor, endTwoFactor } from '@/server/two-factor';

const body = z.object({ code: z.string({ error: 'type the code first' }).max(40) });

export const POST = route({ who: 'member' }, async ({ me }) => {
  const { secret, uri } = await beginTwoFactor(me);
  return { secret, qr: renderSVG(uri, { border: 2 }) };
});

export const PUT = route({ who: 'member', limit: 'code', body }, async ({ me, body }) => ({
  recovery: await confirmTwoFactor(me, body.code),
}));

export const DELETE = route({ who: 'member', limit: 'code', body }, async ({ me, body }) => {
  await endTwoFactor(me, body.code);
});
