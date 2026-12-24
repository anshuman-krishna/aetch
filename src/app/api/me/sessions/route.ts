import { db } from '@/server/db';
import { route } from '@/server/route';

/** Signs out every other device. */
export const DELETE = route({ who: 'newcomer' }, async ({ me }) => {
  await db.session.deleteMany({ where: { userId: me.id, id: { not: me.sessionId } } });
});
