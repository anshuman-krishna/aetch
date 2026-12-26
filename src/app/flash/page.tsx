import type { Metadata } from 'next';
import { lower, palettes, placements, styles } from '@/lib/labels';
import { findDesigns, PER_SHEET, pinnedBy, sorts, wallFilters } from '@/server/flash';
import { viewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { FilterForm, Pick } from '@/ui/filter-form';
import { Page } from '@/ui/page';
import { PlateWall } from '@/ui/plate';
import { SheetsNav } from '@/ui/sheets-nav';

export const metadata: Metadata = {
  title: 'Flash',
  description: 'Drawings by working tattooers, to try on at real size and book.',
};

export default async function Flash({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const asked = await searchParams;
  const filters = wallFilters.parse(asked);
  const [me, { designs, total }] = await Promise.all([viewer(), findDesigns(filters)]);
  const pins = await pinnedBy(me, designs);
  const { kind, style, placement, palette, sort, q, page } = filters;

  const href = (to: number) => {
    const query = new URLSearchParams(asked);
    query.set('page', String(to));
    if (to === 1) query.delete('page');
    return `/flash?${query}`;
  };

  return (
    <Page
      title="Flash"
      note={`${total} ${kind === 'work' ? 'finished' : 'on the wall'}.`}
      actions={
        kind === 'flash' && (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 hover:text-violet">
            <input type="checkbox" name="stencils" className="size-5 accent-violet" />
            Show the stencils
          </label>
        )
      }
    >
      <FilterForm
        to="/flash"
        now={{ kind, style, placement, palette, sort, q }}
        usual={{ kind: 'flash', sort: 'latest' }}
        find={{ label: 'Search titles, notes and artists', example: 'A rose, a name…' }}
      >
        Show me
        <Pick
          name="kind"
          label="Drawings or finished work"
          value={kind}
          options={{ flash: 'drawings', work: 'finished tattoos' }}
        />
        in
        <Pick name="style" label="Style" value={style} options={lower(styles)} any="any style" />
        for
        <Pick
          name="placement"
          label="Where on the body"
          value={placement}
          options={lower(placements)}
          any="any place"
        />
        in
        <span className="whitespace-nowrap">
          <Pick
            name="palette"
            label="Ink"
            value={palette}
            options={lower(palettes)}
            any="any ink"
          />
          ,
        </span>
        <Pick name="sort" label="Order" value={sort} options={sorts} />
      </FilterForm>
      {designs.length ? (
        <PlateWall designs={designs} pins={pins} signedIn={!!me} />
      ) : (
        <div className="grid justify-items-start gap-4 px-4 py-16 sm:px-6">
          <p className="max-w-prose text-lg">
            {sort === 'trending'
              ? 'Nothing here was looked at or pinned in the last two weeks.'
              : 'Nobody has hung anything like that yet.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/flash">Show everything</ButtonLink>
            <ButtonLink href="/draw">Describe it and get a drawing</ButtonLink>
          </div>
        </div>
      )}
      <SheetsNav page={page} pages={Math.ceil(total / PER_SHEET)} href={href} />
    </Page>
  );
}
