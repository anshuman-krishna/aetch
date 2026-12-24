import { z } from 'zod';
import { keysOf, placements } from '@/lib/labels';
import { db } from '@/server/db';
import { onTheWall } from '@/server/flash';
import { dropPicture, keepPicture, UPLOAD_LIMIT } from '@/server/pictures';
import { HttpError, readUpload, route } from '@/server/route';

/** Enough for anybody, and a ceiling on what one account can fill up. */
const MOST = 100;

const fields = z.object({
  designId: z.cuid().nullish(),
  widthCm: z.number().min(0.5).max(60),
  placement: z.enum(keysOf(placements)).nullish(),
});

export const POST = route({ who: 'member', limit: 'upload' }, async ({ req, me }) => {
  const { fields: facts, file } = await readUpload(req, UPLOAD_LIMIT, fields);
  if (!file) throw new HttpError(400, 'the picture is missing');
  if ((await db.tryOn.count({ where: { userId: me.id } })) >= MOST)
    throw new HttpError(409, `you have ${MOST} already, let a few go first`);
  const design = facts.designId
    ? await db.design.findFirst({
        where: { ...onTheWall, id: facts.designId },
        select: { id: true },
      })
    : null;

  const { key } = await keepPicture('tryons', file);
  try {
    // a drawing that was taken down in the meantime does not stop anybody from keeping theirs
    const { id } = await db.tryOn.create({
      data: { ...facts, designId: design?.id, userId: me.id, imageKey: key },
    });
    return { id };
  } catch (err) {
    await dropPicture(key);
    throw err;
  }
});
