import { z } from 'zod';
import { bySlug } from '@/lib/schemas';
import { readTags } from '@/lib/tags';
import { db } from '@/server/db';
import { onTheWall } from '@/server/flash';
import { later } from '@/server/later';
import { dropPicture, keepPicture, UPLOAD_LIMIT } from '@/server/pictures';
import { addCard } from '@/server/posts';
import { HttpError, notFound, readUpload, route } from '@/server/route';

const fields = z.object({
  caption: z.string().trim().max(2000, 'that is too long for one post').nullish(),
  alt: z.string().trim().max(200).nullish(),
  tags: z
    .string()
    .max(300)
    .nullish()
    .transform((text) => readTags(text ?? '')),
  /** the drawing this is about */
  design: bySlug.shape.slug.nullish(),
});

export const POST = route({ who: 'member', limit: 'upload' }, async ({ req, me }) => {
  const { file, fields: post } = await readUpload(req, UPLOAD_LIMIT, fields);
  const { caption, alt, tags } = post;
  if (!file && !caption) throw new HttpError(400, 'write something, or add a picture');
  const design =
    post.design &&
    (await db.design.findFirst({
      where: { slug: post.design, ...onTheWall },
      select: { id: true },
    }));
  if (design === null) throw notFound('that drawing');

  const picture = file && (await keepPicture('posts', file));
  let id: string;
  try {
    ({ id } = await db.post.create({
      data: {
        authorId: me.id,
        caption,
        tags,
        designId: design ? design.id : null,
        imageKey: picture?.key,
        imageWidth: picture?.width,
        imageHeight: picture?.height,
        imageAlt: picture && alt,
      },
      select: { id: true },
    }));
  } catch (err) {
    await dropPicture(picture?.key);
    throw err;
  }
  if (caption) later('looking up a link', () => addCard(id, caption));
  return { next: `/wall/${id}` };
});
