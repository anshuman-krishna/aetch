import { byId } from '@/lib/schemas';
import { partWays } from '@/server/bookings';
import { db } from '@/server/db';
import { notify } from '@/server/notices';
import { notFound, route } from '@/server/route';

/** Says yes to a shop that asked. `id` is the shop's. */
export const PUT = route({ who: 'artist', params: byId }, async ({ me, params }) => {
  const key = { shopId: params.id, artistId: me.artist.id };
  await db.$transaction(async (tx) => {
    const { count } = await tx.shopMember.updateMany({
      where: { ...key, acceptedAt: null },
      data: { acceptedAt: new Date() },
    });
    if (!count) throw notFound('that invitation');
    const { shop, artist } = await tx.shopMember.findUniqueOrThrow({
      where: { shopId_artistId: key },
      select: { shop: { select: { ownerId: true } }, artist: { select: { name: true } } },
    });
    await notify(
      shop.ownerId,
      {
        kind: 'SHOP',
        text: `${artist.name} joined your team`,
        href: '/studio/shop',
        from: me.id,
      },
      tx,
    );
  });
});

/** Says no, or leaves. */
export const DELETE = route({ who: 'artist', params: byId }, ({ me, params }) =>
  partWays(params.id, me.artist.id, 'artist'),
);
