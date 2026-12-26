import { z } from 'zod';
import { find } from '@/server/find';
import { route } from '@/server/route';

const query = z.object({ q: z.string().trim().min(2).max(80) });

export const GET = route({ who: 'anyone', query }, async ({ query }) => ({
  found: await find(query.q),
}));
