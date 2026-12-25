import type { Metadata } from 'next';
import { lower, styles } from '@/lib/labels';
import { artistCities, artistFilters, artistSorts, findArtists, PER_PAGE } from '@/server/artists';
import { viewer } from '@/server/viewer';
import { ArtistList } from '@/ui/artist-list';
import { ButtonLink } from '@/ui/button';
import { FilterForm, Pick } from '@/ui/filter-form';
import { Page } from '@/ui/page';
import { SheetsNav } from '@/ui/sheets-nav';

export const metadata: Metadata = {
  title: 'Artists',
  description: 'Tattooers by style and by city, with their flash next to their name.',
};

export default async function Artists({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const asked = await searchParams;
  const me = await viewer();
  const filters = artistFilters.parse(asked);
  const [{ artists, total }, cities] = await Promise.all([
    findArtists(filters, me),
    artistCities(),
  ]);
  const { style, city, open, q, page } = filters;
  const usual = me ? 'suited' : 'popular';
  const sort = filters.sort ?? usual;
  const { suited, ...sorts } = artistSorts;

  const href = (to: number) => {
    const query = new URLSearchParams(asked);
    query.set('page', String(to));
    if (to === 1) query.delete('page');
    return `/artists?${query}`;
  };

  return (
    <Page title="Artists" note={`${total} of them, with the newest from their walls.`}>
      <FilterForm
        to="/artists"
        now={{ style, city, open, sort, q }}
        usual={{ sort: usual }}
        find={{ label: 'Search names and what they say about their work', example: 'A name…' }}
      >
        People who do
        <Pick name="style" label="Style" value={style} options={lower(styles)} any="anything" />
        in
        <Pick
          name="city"
          label="City"
          value={cities.find((name) => name.toLowerCase() === city?.toLowerCase())}
          options={Object.fromEntries(cities.map((name) => [name, name]))}
          any="any city"
        />
        with
        <span className="whitespace-nowrap">
          <Pick
            name="open"
            label="Taking bookings"
            value={open}
            options={{ yes: 'open books' }}
            any="open or closed books"
          />
          ,
        </span>
        <Pick name="sort" label="Order" value={sort} options={me ? { suited, ...sorts } : sorts} />
        first
      </FilterForm>
      {artists.length ? (
        <ArtistList artists={artists} />
      ) : (
        <div className="grid justify-items-start gap-4 px-4 py-16 sm:px-6">
          <p className="text-lg">Nobody like that here yet.</p>
          <ButtonLink href="/artists">Show everybody</ButtonLink>
        </div>
      )}
      <SheetsNav page={page} pages={Math.ceil(total / PER_PAGE)} href={href} />
    </Page>
  );
}
