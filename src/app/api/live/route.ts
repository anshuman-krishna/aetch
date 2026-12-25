import { openStream } from '@/server/live';
import { route } from '@/server/route';

export const maxDuration = 300;

/** Tells an open page when to look again. */
export const GET = route({ who: 'member' }, ({ me, req }) => openStream(me.id, req.signal));
