import { z } from 'zod';
import { db } from '@/server/db';
import { dropPicture, keepPicture, UPLOAD_LIMIT } from '@/server/pictures';
import { HttpError, readUpload, route } from '@/server/route';

export const PUT = route({ who: 'member', limit: 'upload' }, async ({ req, me }) => {
  const { file } = await readUpload(req, UPLOAD_LIMIT, z.object({}));
  if (!file) throw new HttpError(400, 'pick a picture first');
  const { key } = await keepPicture('avatars', file);
  await db.user.update({ where: { id: me.id }, data: { image: key } });
  await dropPicture(me.image);
});

export const DELETE = route({ who: 'member' }, async ({ me }) => {
  await db.user.update({ where: { id: me.id }, data: { image: null } });
  await dropPicture(me.image);
});
