import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { keysOf, palettes, placements, styles } from '@/lib/labels';
import { db } from './db';
import { take } from './limits';
import type { Me } from './session';

/** What a drawing needs to be hung on a wall. */
export const plateFields = {
  id: true,
  number: true,
  title: true,
  slug: true,
  kind: true,
  imageKey: true,
  width: true,
  height: true,
  oneOff: true,
  pinCount: true,
  artist: { select: { name: true, slug: true } },
  bookings: {
    where: { claimsDesign: true, status: { in: ['REQUESTED', 'CONFIRMED', 'COMPLETED'] } },
    select: { id: true },
    take: 1,
  },
} satisfies Prisma.DesignSelect;

export type PlateDesign = Prisma.DesignGetPayload<{ select: typeof plateFields }>;

/** A one-off somebody already holds. */
export const isTaken = (design: Pick<PlateDesign, 'oneOff' | 'bookings'>) =>
  design.oneOff && design.bookings.length > 0;

/** What is on the wall: work of suspended people is not. */
export const onTheWall = {
  artist: { user: { suspendedAt: null } },
} satisfies Prisma.DesignWhereInput;

export const sorts = { latest: 'newest first', popular: 'most pinned', trending: 'on the rise' };
const kindNames = { flash: 'FLASH', work: 'WORK' } as const;

/** Reads the filters from an address; anything it does not know is ignored, not an error. */
export const wallFilters = z.object({
  kind: z.enum(keysOf(kindNames)).catch('flash'),
  style: z.enum(keysOf(styles)).optional().catch(undefined),
  placement: z.enum(keysOf(placements)).optional().catch(undefined),
  palette: z.enum(keysOf(palettes)).optional().catch(undefined),
  q: z.string().trim().max(80).optional().catch(undefined),
  sort: z.enum(keysOf(sorts)).catch('latest'),
  page: z.coerce.number().int().min(1).max(500).catch(1),
});

export type WallFilters = z.output<typeof wallFilters>;

export const PER_SHEET = 24;

/** Everything pinned, looked at or tried on in the last two weeks, newest interest counting most. */
async function rising(): Promise<string[]> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT "designId" AS id FROM (
      SELECT "designId", ("views" + 5 * "tryOns") * exp((day - current_date) / 5.0) AS heat
        FROM "DesignDay" WHERE day > current_date - 14
      UNION ALL
      SELECT "designId", 12 * exp(-extract(epoch FROM now() - "createdAt") / 432000)
        FROM "Pin" WHERE "createdAt" > now() - interval '14 days'
    ) AS recent
    GROUP BY "designId" ORDER BY sum(heat) DESC, "designId" LIMIT 600`;
  return rows.map(({ id }) => id);
}

export async function findDesigns(filters: WallFilters) {
  const { kind, style, placement, palette, q, sort, page } = filters;
  // % and _ mean something to LIKE, and nothing to somebody looking for them
  const contains = q && { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
  const where: Prisma.DesignWhereInput = {
    ...onTheWall,
    kind: kindNames[kind],
    ...(style && { styles: { has: style } }),
    placement,
    palette,
    ...(contains && {
      OR: [{ title: contains }, { notes: contains }, { artist: { name: contains } }],
    }),
  };
  const skip = (page - 1) * PER_SHEET;

  if (sort === 'trending') {
    const order = new Map((await rising()).map((id, i) => [id, i]));
    const all = await db.design.findMany({
      where: { AND: [where, { id: { in: [...order.keys()] } }] },
      select: { id: true },
    });
    const ids = all
      .map(({ id }) => id)
      .sort((a, b) => order.get(a)! - order.get(b)!)
      .slice(skip, skip + PER_SHEET);
    return { designs: await inOrder(ids), total: all.length };
  }

  const [designs, total] = await Promise.all([
    db.design.findMany({
      where,
      select: plateFields,
      orderBy: sort === 'popular' ? [{ pinCount: 'desc' }, { number: 'desc' }] : { number: 'desc' },
      skip,
      take: PER_SHEET,
    }),
    db.design.count({ where }),
  ]);
  return { designs, total };
}

export async function inOrder(ids: string[]): Promise<PlateDesign[]> {
  const found = await db.design.findMany({ where: { id: { in: ids } }, select: plateFields });
  const byId = new Map(found.map((design) => [design.id, design]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** Drawings that share the most styles, then the ones people like best. */
export async function alike(
  design: { id: string; styles: PlateDesign['kind'][] | string[]; artistId: string },
  count = 8,
) {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT d."id" FROM "Design" d
    JOIN "Artist" a ON a."id" = d."artistId"
    JOIN "User" u ON u."id" = a."userId" AND u."suspendedAt" IS NULL
    WHERE d."id" <> ${design.id} AND d."artistId" <> ${design.artistId} AND d."kind" = 'FLASH'
      AND d."styles" && ${design.styles}::"Style"[]
    ORDER BY cardinality(ARRAY(SELECT unnest(d."styles") INTERSECT SELECT unnest(${design.styles}::"Style"[]))) DESC,
      d."pinCount" DESC, d."number" DESC
    LIMIT ${count}`;
  return inOrder(rows.map(({ id }) => id));
}

export async function pinnedBy(me: Me | null, designs: { id: string }[]): Promise<Set<string>> {
  if (!me || !designs.length) return new Set();
  const pins = await db.pin.findMany({
    where: { userId: me.id, designId: { in: designs.map(({ id }) => id) } },
    select: { designId: true },
  });
  return new Set(pins.map(({ designId }) => designId));
}

/** Counts a look or a try-on once an hour per person. The artist's own visits do not count. */
export async function countVisit(design: { id: string }, who: string, what: 'views' | 'tryOns') {
  const { ok } = await take('view', `${what}:${design.id}:${who}`);
  if (!ok) return;
  const day = new Date(new Date().toISOString().slice(0, 10));
  await db.designDay.upsert({
    where: { designId_day: { designId: design.id, day } },
    create: { designId: design.id, day, [what]: 1 },
    update: { [what]: { increment: 1 } },
  });
}
