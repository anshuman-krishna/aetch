import type { Metadata } from 'next';
import Link from 'next/link';
import { findShops, PER_PAGE, shopCities, shopFilters } from '@/server/shops';
import { ButtonLink } from '@/ui/button';
import { FilterForm, Pick } from '@/ui/filter-form';
import { Page } from '@/ui/page';
import { SheetsNav } from '@/ui/sheets-nav';
import { ShopList } from './shop-list';
import { World, type CityPin } from './world';

export const metadata: Metadata = {
  title: 'Shops',
  description: 'Tattoo shops on a map, with everybody who works there.',
};

export default async function Shops({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const asked = await searchParams;
  const filters = shopFilters.parse(asked);
  const [{ shops, total }, cities] = await Promise.all([findShops(filters), shopCities()]);
  const { city, q, page } = filters;
  const pins = cities.filter((c): c is CityPin & typeof c => c.latitude !== null);

  const href = (to: number) => {
    const query = new URLSearchParams(asked);
    query.set('page', String(to));
    if (to === 1) query.delete('page');
    return `/shops?${query}`;
  };

  return (
    <Page
      title="Shops"
      note={`${total === 1 ? 'One shop' : `${total} shops`}, and who works there.`}
      actions={<ButtonLink href="/studio/shop">Add yours</ButtonLink>}
    >
      {pins.length > 0 && !q && !city && page === 1 && (
        <div className="border-b border-ink">
          <World pins={pins} />
          <p className="border-t border-hair px-4 py-2 sm:px-6">
            {cities.slice(0, 40).map(({ name, slug, count, country }, i) => (
              <span key={`${name} ${country}`}>
                {i > 0 && ', '}
                <Link href={`/shops/in/${slug}`} className="link">
                  {name}
                </Link>
                {count > 1 && ` ${count}`}
              </span>
            ))}
          </p>
        </div>
      )}
      <FilterForm
        to="/shops"
        now={{ city, q }}
        find={{ label: 'Search shops, artists and places', example: 'A shop, a street…' }}
      >
        Shops in
        <Pick
          name="city"
          label="City"
          value={cities.find(({ name }) => name.toLowerCase() === city?.toLowerCase())?.name}
          options={Object.fromEntries(cities.map(({ name }) => [name, name]))}
          any="any city"
        />
      </FilterForm>
      {shops.length ? (
        <ShopList shops={shops} />
      ) : (
        <div className="grid justify-items-start gap-4 px-4 py-16 sm:px-6">
          <p className="text-lg">No shop like that here yet.</p>
          <ButtonLink href="/shops">Show all of them</ButtonLink>
        </div>
      )}
      <SheetsNav page={page} pages={Math.ceil(total / PER_PAGE)} href={href} />
    </Page>
  );
}
