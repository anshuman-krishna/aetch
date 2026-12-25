import { Prisma } from '@prisma/client';
import type { Style } from '@prisma/client';
import { z } from 'zod';
import { keysOf, styles } from '@/lib/labels';
import { db } from './db';
import type { Me } from './session';

/** What one line in the list of artists shows. */
export const artistLine = {
  id: true,
  name: true,
  slug: true,
  city: true,
  country: true,
  styles: true,
  hourlyRate: true,
  currency: true,
  takingBookings: true,
  verified: true,
  user: { select: { image: true } },
  designs: {
    where: { kind: 'FLASH' },
    select: { id: true, title: true, slug: true, imageKey: true, width: true, height: true },
    orderBy: { number: 'desc' },
    take: 6,
  },
} satisfies Prisma.ArtistSelect;

export type ArtistLine = Prisma.ArtistGetPayload<{ select: typeof artistLine }>;

export const artistSorts = { popular: 'most pinned', suited: 'your kind of thing', new: 'newest' };

export const artistFilters = z.object({
  style: z.enum(keysOf(styles)).optional().catch(undefined),
  city: z.string().trim().max(80).optional().catch(undefined),
  open: z.literal('yes').optional().catch(undefined),
  q: z.string().trim().max(80).optional().catch(undefined),
  sort: z.enum(keysOf(artistSorts)).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(500).catch(1),
});

export type ArtistFilters = z.output<typeof artistFilters>;

export const PER_PAGE = 12;

const pins = Prisma.sql`(SELECT coalesce(sum(d."pinCount"), 0) FROM "Design" d WHERE d."artistId" = a."id")`;

/**
 * How well an artist fits what somebody pinned and said they like. Divided by how many styles the
 * artist lists, or whoever ticks every box would suit everybody.
 */
const suits = (userId: string) => Prisma.sql`(
  SELECT coalesce(sum(t."weight"), 0) / sqrt(greatest(cardinality(a."styles"), 1)) FROM (
    SELECT "style", sum("weight") AS "weight" FROM (
      SELECT unnest(d."styles") AS "style", 1 AS "weight"
        FROM "Pin" p JOIN "Design" d ON d."id" = p."designId" WHERE p."userId" = ${userId}
      UNION ALL
      SELECT unnest("taste"), 3 FROM "User" WHERE "id" = ${userId}
    ) AS liked GROUP BY "style"
  ) AS t WHERE t."style" = ANY(a."styles"))`;

export async function findArtists(filters: ArtistFilters, me: Me | null) {
  const { style, city, open, q, page, sort = me ? 'suited' : 'popular' } = filters;
  // % and _ mean something to LIKE, and nothing to somebody looking for them
  const like = q && `%${q.replace(/[\\%_]/g, '\\$&')}%`;
  const where = [
    Prisma.sql`u."suspendedAt" IS NULL`,
    style && Prisma.sql`${style}::"Style" = ANY(a."styles")`,
    city && Prisma.sql`lower(a."city") = lower(${city})`,
    open && Prisma.sql`a."takingBookings"`,
    like &&
      Prisma.sql`(a."name" ILIKE ${like} OR u."username" ILIKE ${like} OR a."bio" ILIKE ${like})`,
  ].filter((part) => !!part);
  const order = [
    ...(sort === 'suited' && me ? [Prisma.sql`${suits(me.id)} DESC`] : []),
    ...(sort === 'new' ? [] : [Prisma.sql`${pins} DESC`]),
    Prisma.sql`a."createdAt" DESC, a."id"`,
  ];
  const rows = await db.$queryRaw<{ id: string; total: number }[]>`
    SELECT a."id", count(*) OVER ()::int AS total
    FROM "Artist" a JOIN "User" u ON u."id" = a."userId"
    WHERE ${Prisma.join(where, ' AND ')}
    ORDER BY ${Prisma.join(order)}
    LIMIT ${PER_PAGE} OFFSET ${(page - 1) * PER_PAGE}`;
  return { artists: await inOrder(rows.map(({ id }) => id)), total: rows[0]?.total ?? 0 };
}

async function inOrder(ids: string[]): Promise<ArtistLine[]> {
  const found = await db.artist.findMany({ where: { id: { in: ids } }, select: artistLine });
  const byId = new Map(found.map((artist) => [artist.id, artist]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** Who else does what this artist does, people in the same city first among equals. */
export async function similarArtists(
  { id, styles, city }: { id: string; styles: Style[]; city: string | null },
  count = 4,
) {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT a."id" FROM "Artist" a
    JOIN "User" u ON u."id" = a."userId" AND u."suspendedAt" IS NULL
    WHERE a."id" <> ${id} AND a."styles" && ${styles}::"Style"[]
    ORDER BY cardinality(ARRAY(SELECT unnest(a."styles") INTERSECT SELECT unnest(${styles}::"Style"[]))) DESC,
      (lower(a."city") = lower(${city})) IS TRUE DESC, ${pins} DESC, a."id"
    LIMIT ${count}`;
  return inOrder(rows.map(({ id }) => id));
}

/** What an artist really draws, from their wall: shares that add up to one, biggest first. */
export async function styleShares(artistId: string) {
  const rows = await db.$queryRaw<{ style: Style; share: number }[]>`
    SELECT "style", (sum("part") / sum(sum("part")) OVER ())::float8 AS "share" FROM (
      SELECT unnest("styles") AS "style", 1.0 / cardinality("styles") AS "part"
      FROM "Design" WHERE "artistId" = ${artistId}
    ) AS parts GROUP BY "style" ORDER BY "share" DESC, "style"`;
  return rows;
}

/** Every city with an artist in it, busiest first. */
export async function artistCities() {
  const rows = await db.artist.groupBy({
    by: ['city'],
    where: { city: { not: null }, user: { suspendedAt: null } },
    _count: true,
    orderBy: [{ _count: { city: 'desc' } }, { city: 'asc' }],
    take: 200,
  });
  return rows.map(({ city }) => city!);
}
