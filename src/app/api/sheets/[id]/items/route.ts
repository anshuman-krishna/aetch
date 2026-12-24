import { z } from 'zod';
import { byId } from '@/lib/schemas';
import { db } from '@/server/db';
import { onTheWall } from '@/server/flash';
import { HttpError, notFound, route } from '@/server/route';

const MOST = 200;
const body = z.object({ designId: z.cuid() });

export const PUT = route({ who: 'member', params: byId, body }, async ({ me, params, body }) => {
  const [sheet, design] = await Promise.all([
    db.sheet.findFirst({
      where: { id: params.id, ownerId: me.id },
      select: { _count: { select: { items: true } } },
    }),
    db.design.count({ where: { id: body.designId, ...onTheWall } }),
  ]);
  if (!sheet) throw notFound('that sheet');
  if (!design) throw notFound('that drawing');
  if (sheet._count.items >= MOST) throw new HttpError(409, 'that sheet is full, start another');
  await db.sheetItem.createMany({
    data: { sheetId: params.id, designId: body.designId },
    skipDuplicates: true,
  });
});

export const DELETE = route({ who: 'member', params: byId, body }, async ({ me, params, body }) => {
  await db.sheetItem.deleteMany({
    where: { sheetId: params.id, designId: body.designId, sheet: { ownerId: me.id } },
  });
});
