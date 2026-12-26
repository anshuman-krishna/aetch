import { callOff } from './bookings';
import { db } from './db';
import { later } from './later';
import { post } from './letters';
import { sendMail } from './mail';
import { notify } from './notices';
import { dropPicture } from './pictures';
import { HttpError } from './route';
import type { Me } from './session';

/** What stays in an artist's book, who needs the day and the price, but not the person. */
const NOBODY = { clientName: 'Somebody who left', idea: '', placement: null, widthCm: null };

/**
 * Takes somebody out of everything. Whoever waits for them hears that it is off, and what they
 * leave behind in other people's books no longer says whose it was.
 */
export async function leave(me: Me) {
  const { id } = me;
  const { letters, pictures } = await db.$transaction(async (tx) => {
    if (me.isAdmin && !(await tx.user.count({ where: { isAdmin: true, id: { not: id } } })))
      throw new HttpError(409, 'you are the only admin, make somebody else one first');

    const letters = await callOff(tx, id, { gone: true });
    const pictures = await tx.$queryRaw<{ key: string }[]>`
      SELECT "image" AS "key" FROM "User" WHERE "id" = ${id} AND "image" IS NOT NULL
      UNION ALL
      SELECT "imageKey" FROM "Design" WHERE "artistId" = ${me.artist?.id ?? ''}
      UNION ALL
      SELECT "imageKey" FROM "Post" WHERE "authorId" = ${id} AND "imageKey" IS NOT NULL
      UNION ALL
      SELECT "imageKey" FROM "TryOn" WHERE "userId" = ${id}
      UNION ALL
      SELECT "imageKey" FROM "Drawing" WHERE "userId" = ${id} AND "imageKey" IS NOT NULL`;

    // the numbers next to a drawing or a post were counted when it happened
    await tx.$executeRaw`
      UPDATE "Design" SET "pinCount" = "pinCount" - 1
      FROM "Pin" WHERE "Pin"."designId" = "Design"."id" AND "Pin"."userId" = ${id}`;
    await tx.$executeRaw`
      UPDATE "Post" SET "likeCount" = "likeCount" - 1
      FROM "PostLike" l WHERE l."postId" = "Post"."id" AND l."userId" = ${id}`;
    await tx.$executeRaw`
      UPDATE "Post" SET "commentCount" = "commentCount" - said."count"
      FROM (SELECT "postId", count(*)::int AS "count" FROM "Comment" WHERE "authorId" = ${id} GROUP BY 1) said
      WHERE said."postId" = "Post"."id"`;

    await tx.bookingEvent.updateMany({
      where: { by: 'client', booking: { clientId: id } },
      data: { note: null },
    });
    await tx.booking.updateMany({ where: { clientId: id }, data: NOBODY });
    await tx.conversation.deleteMany({ where: { members: { some: { userId: id } } } });
    // there is nothing left to look into, and what people wrote in a report may well name them
    await tx.$executeRaw`
      DELETE FROM "Report" WHERE "targetId" = ${id} OR "targetId" IN (
        SELECT "id" FROM "Design" WHERE "artistId" = ${me.artist?.id ?? ''}
        UNION ALL
        SELECT "id" FROM "Post" WHERE "authorId" = ${id}
        UNION ALL
        SELECT c."id" FROM "Comment" c JOIN "Post" p ON p."id" = c."postId"
        WHERE c."authorId" = ${id} OR p."authorId" = ${id})`;

    const team = await tx.shopMember.findMany({
      where: {
        shopId: me.shop?.id ?? '',
        acceptedAt: { not: null },
        artist: { userId: { not: id } },
      },
      select: { shop: { select: { name: true } }, artist: { select: { userId: true } } },
    });
    for (const { shop, artist } of team)
      await notify(
        artist.userId,
        {
          kind: 'SHOP',
          text: `${shop.name} has closed its page. Bookings you had there no longer say where.`,
          href: '/studio/bookings',
          from: null,
        },
        tx,
      );

    await tx.user.delete({ where: { id } });
    return { letters, pictures };
  });

  post(letters);
  for (const { key } of pictures) later('removing a picture', () => dropPicture(key));
  later('the last letter', () =>
    sendMail({
      to: me.email,
      subject: 'Your account is gone',
      text: 'You have deleted your account, and everything in it. If that was not you, answer this mail.',
    }),
  );
}
