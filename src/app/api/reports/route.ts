import { ReportTarget } from '@prisma/client';
import { z } from 'zod';
import { report } from '@/server/moderation';
import { route } from '@/server/route';

const body = z.object({
  target: z.enum(ReportTarget),
  id: z.cuid(),
  reason: z.string({ error: 'say what is wrong with it' }).trim().min(1).max(1000),
});

export const POST = route({ who: 'member', limit: 'report', body }, ({ me, body }) =>
  report(me, body),
);
