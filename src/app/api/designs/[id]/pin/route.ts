import { byId } from '@/lib/schemas';
import { db, type Tx } from '@/server/db';
import { onTheWall } from '@/server/flash';
import { notFound, route } from '@/server/route';

/** The count moves by what really changed, so pinning twice or from two tabs counts once. */
const changeBy = async (tx: Tx, id: string, changed: number) => {
  const { pinCount } = await tx.design.update({
    where: { id },
    data: { pinCount: { increment: changed } },
    select: { pinCount: true },
  });
  return { count: pinCount };
};

export const PUT = route({ who: 'member', params: byId }, async ({ me, params: { id } }) => {
  if (!(await db.design.count({ where: { id, ...onTheWall } }))) throw notFound('that drawing');
  return db.$transaction(async (tx) => {
    const { count } = await tx.pin.createMany({
      data: { userId: me.id, designId: id },
      skipDuplicates: true,
    });
    return changeBy(tx, id, count);
  });
});

export const DELETE = route({ who: 'member', params: byId }, async ({ me, params: { id } }) =>
  db.$transaction(async (tx) => {
    const { count } = await tx.pin.deleteMany({ where: { userId: me.id, designId: id } });
    if (!count && !(await tx.design.count({ where: { id } }))) throw notFound('that drawing');
    return changeBy(tx, id, -count);
  }),
);
