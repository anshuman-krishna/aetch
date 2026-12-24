import { z } from 'zod';
import { finishSignIn } from '@/server/auth';
import { route } from '@/server/route';

export const GET = route(
  { who: 'anyone', limit: 'signIn', params: z.object({ provider: z.enum(['google', 'email']) }) },
  ({ req }) => finishSignIn(req),
);
