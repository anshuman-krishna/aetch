import { z } from 'zod';
import { keysOf, shopRoles } from '@/lib/labels';
import { db } from '@/server/db';
import { notify } from '@/server/notices';
import { HttpError, notFound, route } from '@/server/route';

const body = z.object({
  artist: z.string({ error: 'who?' }).trim().toLowerCase().min(1).max(80),
  role: z.enum(keysOf(shopRoles)),
});

/** Asks an artist to join. They are not shown as part of the shop until they say yes. */
export const POST = route({ who: 'shop', limit: 'invite', body }, async ({ me, body }) => {
  const name = body.artist.replace(/^@/, '');
  const artist = await db.artist.findFirst({
    where: { OR: [{ user: { username: name } }, { slug: name }], user: { suspendedAt: null } },
    select: { id: true, userId: true },
  });
  if (!artist) throw notFound('an artist called that');

  const key = { shopId: me.shop.id, artistId: artist.id };
  const own = artist.userId === me.id;
  await db.$transaction(async (tx) => {
    const { count } = await tx.shopMember.createMany({
      data: { ...key, role: body.role, acceptedAt: own ? new Date() : null },
      skipDuplicates: true,
    });
    if (!count) throw new HttpError(409, 'they are on the list already');
    if (own) return;
    const { name } = await tx.shop.findUniqueOrThrow({ where: { id: me.shop.id } });
    await notify(
      artist.userId,
      { kind: 'SHOP', text: `${name} would like you on their team`, href: '/studio/profile' },
      tx,
    );
  });
});
