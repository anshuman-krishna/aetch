import { ReportTarget } from '@prisma/client';
import { z } from 'zod';
import { decide, verdicts } from '@/server/moderation';
import { route } from '@/server/route';

const body = z.object({
  target: z.enum(ReportTarget),
  id: z.cuid(),
  verdict: z.enum(verdicts, { error: 'pick what happens' }),
  note: z.string().trim().max(500).nullish(),
});

export const POST = route({ who: 'admin', body }, ({ me, body }) => decide(me, body));
