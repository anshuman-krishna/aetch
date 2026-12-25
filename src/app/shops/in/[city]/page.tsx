import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { env } from '@/server/env';
import { findShops, PER_PAGE, shopCities } from '@/server/shops';
import { ButtonLink } from '@/ui/button';
import { Facts } from '@/ui/facts';
import { Page } from '@/ui/page';
import { SheetsNav } from '@/ui/sheets-nav';
import { ShopList } from '../../shop-list';

interface Props {
  params: Promise<{ city: string }>;
  searchParams: Promise<{ page?: string }>;
}

const cities = cache(shopCities);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city: slug } = await params;
  const city = (await cities()).find((c) => c.slug === slug);
  if (!city) return { title: 'Nothing here' };
  return {
    title: `Tattoo shops in ${city.name}`,
    description: `Who tattoos where in ${city.name}, ${city.country}, with their flash.`,
    alternates: { canonical: `/shops/in/${slug}` },
  };
}

export default async function City({ params, searchParams }: Props) {
  const [{ city: slug }, asked] = await Promise.all([params, searchParams]);
  const city = (await cities()).find((c) => c.slug === slug);
  if (!city) notFound();

  const page = Math.min(500, Math.max(1, Math.trunc(Number(asked.page)) || 1));
  const { shops, total } = await findShops({ city: city.name, page });
  const { APP_URL } = env();

  return (
    <Page
      title={`Shops in ${city.name}`}
      note={city.country}
      actions={<ButtonLink href="/shops">Everywhere</ButtonLink>}
    >
      <Facts
        data={{
          '@type': 'ItemList',
          name: `Tattoo shops in ${city.name}`,
          numberOfItems: total,
          itemListElement: shops.map((shop, i) => ({
            '@type': 'ListItem',
            position: (page - 1) * PER_PAGE + i + 1,
            url: `${APP_URL}/shops/${shop.slug}`,
            name: shop.name,
          })),
        }}
      />
      <ShopList shops={shops} />
      <SheetsNav
        page={page}
        pages={Math.ceil(total / PER_PAGE)}
        href={(to) => `/shops/in/${slug}?page=${to}`}
      />
    </Page>
  );
}
