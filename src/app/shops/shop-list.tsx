import Link from 'next/link';
import type { findShops } from '@/server/shops';
import { Strip } from '@/ui/strip';
import { Verified } from '@/ui/verified';

/** Shops one below the other, with the newest drawings of everybody who works there. */
export function ShopList({ shops }: { shops: Awaited<ReturnType<typeof findShops>>['shops'] }) {
  return (
    <ul className="divide-y divide-hair">
      {shops.map(({ id, name, slug, city, description, verified, members, designs }) => (
        <li key={id} className="grid md:grid-cols-[21rem_minmax(0,1fr)]">
          <div className="px-4 py-3 leading-snug sm:pl-6">
            <h2 className="text-xl font-semibold">
              <Link href={`/shops/${slug}`} className="hover:text-violet">
                {name}
              </Link>
              {verified && <Verified />}
            </h2>
            <p className="text-soft">{city}</p>
            {description && <p className="mt-1 line-clamp-3 text-sm">{description}</p>}
            {members.length > 0 && (
              <p className="mt-1 text-sm">
                With{' '}
                {members.map(({ artist }, i) => (
                  <span key={artist.id}>
                    {i > 0 && ', '}
                    <Link href={`/artists/${artist.slug}`} className="link">
                      {artist.name}
                    </Link>
                  </span>
                ))}
              </p>
            )}
          </div>
          {designs.length > 0 && (
            <Strip
              designs={designs}
              className="max-md:h-28 md:h-full md:min-h-36 md:max-h-44 md:border-l md:border-hair"
            />
          )}
        </li>
      ))}
    </ul>
  );
}
