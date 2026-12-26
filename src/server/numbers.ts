import { db } from './db';

/** What an artist sees about their own wall. Days are utc ones, the way looks are counted. */
export async function numbersFor(me: { id: string; artist: { id: string } }) {
  const artistId = me.artist.id;
  const [days, top, wall, looks, states, rating, followers] = await Promise.all([
    db.$queryRaw<{ day: Date; views: number; tryOns: number }[]>`
      SELECT each::date AS day, coalesce(sum("views"), 0)::int AS views, coalesce(sum("tryOns"), 0)::int AS "tryOns"
      FROM generate_series((now() AT TIME ZONE 'utc')::date - 29, (now() AT TIME ZONE 'utc')::date, interval '1 day') AS each
      LEFT JOIN "DesignDay" seen ON seen."day" = each::date
        AND seen."designId" IN (SELECT "id" FROM "Design" WHERE "artistId" = ${artistId})
      GROUP BY 1 ORDER BY 1`,
    db.$queryRaw<{ id: string; title: string; imageKey: string; views: number; tryOns: number }[]>`
      SELECT d."id", d."title", d."imageKey", sum("views")::int AS views, sum("tryOns")::int AS "tryOns"
      FROM "DesignDay" seen JOIN "Design" d ON d."id" = seen."designId"
      WHERE d."artistId" = ${artistId} AND seen."day" > (now() AT TIME ZONE 'utc')::date - 30
      GROUP BY d."id" ORDER BY views DESC, "tryOns" DESC, d."number" DESC LIMIT 8`,
    db.design.aggregate({ where: { artistId }, _count: true, _sum: { pinCount: true } }),
    db.designDay.aggregate({ where: { design: { artistId } }, _sum: { views: true } }),
    db.booking.groupBy({ by: ['status'], where: { artistId }, _count: true }),
    db.review.aggregate({
      where: { artistId, author: { suspendedAt: null } },
      _avg: { rating: true },
      _count: true,
    }),
    db.follow.count({ where: { followingId: me.id, follower: { suspendedAt: null } } }),
  ]);
  return {
    days,
    top,
    drawings: wall._count,
    pins: wall._sum.pinCount ?? 0,
    looks: looks._sum.views ?? 0,
    bookings: new Map(states.map(({ status, _count }) => [status, _count])),
    rating: rating._avg.rating,
    reviews: rating._count,
    followers,
  };
}
