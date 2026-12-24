import { z } from 'zod';
import { db } from '@/server/db';
import { onTheWall } from '@/server/flash';
import { HttpError, notFound, route } from '@/server/route';
import { withSlug } from '@/server/slugs';

const MOST = 60;

const body = z.object({
  title: z.string({ error: 'give the sheet a name' }).trim().min(1).max(60),
  /** the drawing to start it with */
  designId: z.cuid().nullish(),
});

export const POST = route({ who: 'member', body }, async ({ me, body: { title, designId } }) => {
  if ((await db.sheet.count({ where: { ownerId: me.id } })) >= MOST)
    throw new HttpError(409, `${MOST} sheets is the most one person can keep`);
  if (designId && !(await db.design.count({ where: { id: designId, ...onTheWall } })))
    throw notFound('that drawing');
  const sheet = await withSlug(title, 'sheet', (slug) =>
    db.sheet.create({
      data: { ownerId: me.id, title, slug, items: designId ? { create: { designId } } : undefined },
    }),
  );
  return { id: sheet.id };
});
