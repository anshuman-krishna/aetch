import { containing, db } from './db';
import { onTheWall } from './flash';
import { live as openShops } from './shops';

export interface Place {
  href: string;
  label: string;
  /** what kind of place it is, in a few words */
  what: string;
  /** storage key of a small picture */
  picture?: string;
}

const EACH = 4;

/** The best few drawings, artists and shops for what somebody has typed so far. */
export async function find(q: string): Promise<Place[]> {
  const like = containing(q);
  const [designs, artists, shops] = await Promise.all([
    db.design.findMany({
      where: { ...onTheWall, title: like },
      orderBy: [{ pinCount: 'desc' }, { number: 'desc' }],
      take: EACH,
      select: {
        slug: true,
        number: true,
        title: true,
        imageKey: true,
        artist: { select: { name: true } },
      },
    }),
    db.artist.findMany({
      where: { user: { suspendedAt: null }, OR: [{ name: like }, { city: like }] },
      orderBy: [{ verified: 'desc' }, { name: 'asc' }],
      take: EACH,
      select: { slug: true, name: true, city: true },
    }),
    db.shop.findMany({
      where: { ...openShops, OR: [{ name: like }, { city: like }] },
      orderBy: [{ verified: 'desc' }, { name: 'asc' }],
      take: EACH,
      select: { slug: true, name: true, city: true },
    }),
  ]);
  return [
    ...designs.map(({ slug, number, title, imageKey, artist }) => ({
      href: `/flash/${slug}`,
      label: title,
      what: `No. ${number}, ${artist.name}`,
      picture: imageKey,
    })),
    ...artists.map(({ slug, name, city }) => ({
      href: `/artists/${slug}`,
      label: name,
      what: city ? `Artist, ${city}` : 'Artist',
    })),
    ...shops.map(({ slug, name, city }) => ({
      href: `/shops/${slug}`,
      label: name,
      what: `Shop, ${city}`,
    })),
  ];
}
