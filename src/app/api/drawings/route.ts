import { drawingFields } from '@/lib/schemas';
import { draw } from '@/server/drawings';
import { route } from '@/server/route';

// the answer goes out at once, the drawing is fetched after it
export const maxDuration = 180;

export const POST = route(
  { who: 'member', limit: 'drawing', body: drawingFields },
  ({ me, body }) => draw(me, body),
);
