import { z } from 'zod';
import { designFields } from '@/lib/schemas';
import { db } from '@/server/db';
import { dropPicture, keepPicture, UPLOAD_LIMIT } from '@/server/pictures';
import { HttpError, readUpload, route } from '@/server/route';
import { withSlug } from '@/server/slugs';

const fields = designFields.extend({ kind: z.enum(['FLASH', 'WORK']) });

export const POST = route({ who: 'artist', limit: 'upload' }, async ({ req, me }) => {
  const upload = await readUpload(req, UPLOAD_LIMIT, fields);
  if (!upload.file) throw new HttpError(400, 'add the picture');
  const { key, width, height } = await keepPicture('designs', upload.file);
  try {
    await withSlug(upload.fields.title, 'drawing', (slug) =>
      db.design.create({
        data: { ...upload.fields, slug, imageKey: key, width, height, artistId: me.artist.id },
      }),
    );
  } catch (err) {
    await dropPicture(key);
    throw err;
  }
  return { next: '/studio/flash' };
});
