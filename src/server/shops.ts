import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { slugify } from '@/lib/slug';
import { db } from './db';

const live = { owner: { suspendedAt: null } } satisfies Prisma.ShopWhereInput;

/** Somebody who said yes to the shop and is not suspended. */
export const onTeam = {
  acceptedAt: { not: null },
  artist: { user: { suspendedAt: null } },
} satisfies Prisma.ShopMemberWhereInput;

const shopLine = {
  id: true,
  name: true,
  slug: true,
  description: true,
  city: true,
  region: true,
  country: true,
  verified: true,
  members: {
    where: onTeam,
    select: { artist: { select: { id: true, name: true, slug: true } } },
    orderBy: { acceptedAt: 'asc' },
  },
} satisfies Prisma.ShopSelect;

export type ShopLine = Prisma.ShopGetPayload<{ select: typeof shopLine }>;

export const shopFilters = z.object({
  city: z.string().trim().max(80).optional().catch(undefined),
  q: z.string().trim().max(80).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(500).catch(1),
});

export const PER_PAGE = 12;

export interface City {
  name: string;
  slug: string;
  country: string;
  count: number;
  latitude: number | null;
  longitude: number | null;
}

/** Every city with a shop in it, busiest first, and roughly where it is. */
export async function shopCities(): Promise<City[]> {
  const rows = await db.$queryRaw<Omit<City, 'slug'>[]>`
    SELECT mode() WITHIN GROUP (ORDER BY s."city") AS "name",
      mode() WITHIN GROUP (ORDER BY s."country") AS "country",
      count(*)::int AS "count", avg(s."latitude") AS "latitude", avg(s."longitude") AS "longitude"
    FROM "Shop" s JOIN "User" u ON u."id" = s."ownerId" AND u."suspendedAt" IS NULL
    GROUP BY lower(s."city"), lower(s."country")
    ORDER BY "count" DESC, "name"`;
  return rows.map((row) => ({ ...row, slug: slugify(row.name) }));
}

export async function findShops({ city, q, page }: z.output<typeof shopFilters>) {
  const contains = q && { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
  const where: Prisma.ShopWhereInput = {
    ...live,
    ...(city && { city: { equals: city, mode: 'insensitive' } }),
    ...(contains && {
      OR: [
        { name: contains },
        { description: contains },
        { city: contains },
        { country: contains },
        { members: { some: { ...onTeam, artist: { name: contains } } } },
      ],
    }),
  };
  const [shops, total] = await Promise.all([
    db.shop.findMany({
      where,
      select: shopLine,
      orderBy: [{ verified: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.shop.count({ where }),
  ]);
  return { shops: await withWork(shops), total };
}

const small = {
  id: true,
  title: true,
  slug: true,
  imageKey: true,
  width: true,
  height: true,
} as const;

/** The newest drawings from the whole team, for the strip next to a shop. */
async function withWork(shops: ShopLine[]) {
  return Promise.all(
    shops.map(async (shop) => ({
      ...shop,
      designs: await db.design.findMany({
        where: {
          kind: 'FLASH',
          artistId: { in: shop.members.map(({ artist }) => artist.id) },
        },
        select: small,
        orderBy: { number: 'desc' },
        take: 6,
      }),
    })),
  );
}

export const findShop = (slug: string) =>
  db.shop.findFirst({
    where: { ...live, slug },
    select: {
      ...shopLine,
      ownerId: true,
      street: true,
      postcode: true,
      latitude: true,
      longitude: true,
      phone: true,
      email: true,
      website: true,
    },
  });
