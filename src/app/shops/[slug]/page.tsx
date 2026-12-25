import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { artistLine } from '@/server/artists';
import { db } from '@/server/db';
import { env } from '@/server/env';
import { pinnedBy, plateFields } from '@/server/flash';
import { findShop, onTeam } from '@/server/shops';
import { viewer } from '@/server/viewer';
import { shopRoles } from '@/lib/labels';
import { ArtistList } from '@/ui/artist-list';
import { ButtonLink } from '@/ui/button';
import { Facts } from '@/ui/facts';
import { Page } from '@/ui/page';
import { PlateWall } from '@/ui/plate';
import { SheetsNav } from '@/ui/sheets-nav';
import { Verified } from '@/ui/verified';

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}

const PER_PAGE = 24;

const find = cache(findShop);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const shop = await find((await params).slug);
  if (!shop) return { title: 'Nothing here' };
  return {
    title: `${shop.name}, ${shop.city}`,
    description: shop.description ?? `A tattoo shop in ${shop.city}, ${shop.country}.`,
  };
}

export default async function Shop({ params, searchParams }: Props) {
  const [shop, me, asked] = await Promise.all([
    params.then(({ slug }) => find(slug)),
    viewer(),
    searchParams,
  ]);
  if (!shop) notFound();

  const page = Math.min(500, Math.max(1, Math.trunc(Number(asked.page)) || 1));
  const theirs = { artist: { memberships: { some: { shopId: shop.id, ...onTeam } } } };
  const [team, designs, total] = await Promise.all([
    db.shopMember.findMany({
      where: { shopId: shop.id, ...onTeam },
      select: { role: true, artist: { select: artistLine } },
      orderBy: { acceptedAt: 'asc' },
    }),
    db.design.findMany({
      where: theirs,
      select: plateFields,
      orderBy: { number: 'desc' },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    db.design.count({ where: theirs }),
  ]);
  const pins = await pinnedBy(me, designs);
  const { name, street, postcode, city, region, country, latitude, longitude } = shop;
  const address = [street, [postcode, city].filter(Boolean).join(' '), region, country].filter(
    Boolean,
  );
  const map =
    latitude !== null && longitude !== null
      ? `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`
      : street &&
        `https://www.openstreetmap.org/search?query=${encodeURIComponent([street, city, country].join(', '))}`;

  return (
    <Page
      title={name}
      note={
        <>
          {city}, {country}
          {shop.verified && <Verified />}
        </>
      }
      actions={me?.id === shop.ownerId && <ButtonLink href="/studio/shop">Edit</ButtonLink>}
    >
      <Facts
        data={{
          '@type': 'TattooParlor',
          name,
          url: `${env().APP_URL}/shops/${shop.slug}`,
          telephone: shop.phone ?? undefined,
          address: {
            '@type': 'PostalAddress',
            streetAddress: street ?? undefined,
            postalCode: postcode ?? undefined,
            addressLocality: city,
            addressRegion: region ?? undefined,
            addressCountry: country,
          },
          ...(latitude !== null && {
            geo: { '@type': 'GeoCoordinates', latitude, longitude },
          }),
        }}
      />
      <div className="grid gap-x-10 gap-y-4 border-b border-ink p-4 sm:p-6 md:grid-cols-[minmax(0,1fr)_auto]">
        <p className="max-w-prose whitespace-pre-line">{shop.description}</p>
        <address className="grid content-start gap-1 not-italic md:min-w-64">
          {address.map((line) => (
            <span key={line}>{line}</span>
          ))}
          <span className="mt-1 flex flex-wrap gap-x-4">
            {map && (
              <a href={map} rel="noopener" className="link">
                Map
              </a>
            )}
            {shop.phone && (
              <a href={`tel:${shop.phone.replace(/[^+\d]/g, '')}`} className="link">
                {shop.phone}
              </a>
            )}
            {shop.email && (
              <a href={`mailto:${shop.email}`} className="link">
                {shop.email}
              </a>
            )}
            {shop.website && (
              <a href={shop.website} rel="nofollow noopener ugc" className="link">
                {new URL(shop.website).host}
              </a>
            )}
          </span>
        </address>
      </div>
      {team.length > 0 && (
        <section aria-labelledby="team">
          <h2 id="team" className="sr-only">
            Who works here
          </h2>
          <ArtistList
            shop={shop.slug}
            artists={team.map(({ artist }) => artist)}
            asides={Object.fromEntries(
              team.map(({ role, artist }) => [artist.id, shopRoles[role].toLowerCase()]),
            )}
          />
        </section>
      )}
      <section aria-labelledby="wall" className="border-t border-ink">
        <h2 id="wall" className="border-b border-hair px-4 py-3 text-xl font-semibold sm:px-6">
          On the walls
        </h2>
        {designs.length ? (
          <PlateWall designs={designs} pins={pins} signedIn={!!me} />
        ) : (
          <p className="px-4 py-12 text-lg sm:px-6">Nothing yet.</p>
        )}
      </section>
      <SheetsNav
        page={page}
        pages={Math.ceil(total / PER_PAGE)}
        href={(to) => `/shops/${shop.slug}?page=${to}`}
      />
    </Page>
  );
}
