import type { Metadata } from 'next';
import Link from 'next/link';
import { sayDays } from '@/lib/dates';
import { pageNumber } from '@/lib/schemas';
import { eventsList } from '@/server/events';
import { viewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';
import { SheetsNav } from '@/ui/sheets-nav';
import { Tabs } from '@/ui/tabs';

export const metadata: Metadata = {
  title: 'Conventions',
  description: 'Tattoo conventions and open studios, and which of the artists here will be there.',
};

interface Props {
  searchParams: Promise<{ over?: string; page?: string }>;
}

export default async function Events({ searchParams }: Props) {
  const asked = await searchParams;
  const over = asked.over !== undefined;
  const page = pageNumber.parse(asked.page);
  const [me, { events, pages }] = await Promise.all([viewer(), eventsList(over, page)]);

  return (
    <Page
      title="Conventions"
      note="Where to see people work, and which of the artists here will be there."
      actions={me?.isAdmin && <ButtonLink href="/admin/events/new">Add one</ButtonLink>}
    >
      <Tabs
        label="When"
        tabs={[
          { href: '/events', label: 'Coming up', here: !over },
          { href: '/events?over', label: 'Over', here: over },
        ]}
      />
      {events.length ? (
        <ul className="divide-y divide-hair">
          {events.map(
            ({ id, slug, name, venue, city, country, startsAt, endsAt, timeZone, going }) => (
              <li
                key={id}
                className="relative grid gap-x-6 gap-y-1 px-4 py-4 hover:bg-wall sm:grid-cols-[14rem_minmax(0,1fr)_auto] sm:px-6"
              >
                <p className="caps pt-1 text-soft">{sayDays(startsAt, endsAt, timeZone)}</p>
                <div>
                  <h2 className="text-xl leading-tight font-semibold">
                    <Link
                      href={`/events/${slug}`}
                      className="hover:text-violet after:absolute after:inset-0"
                    >
                      {name}
                    </Link>
                  </h2>
                  <p>{[venue, city, country].filter(Boolean).join(', ')}</p>
                </div>
                {going > 0 && <p className="text-soft tabular-nums">{going} going</p>}
              </li>
            ),
          )}
        </ul>
      ) : (
        <p className="px-4 py-16 text-lg sm:px-6">
          {over ? 'Nothing is over yet.' : 'Nothing is announced right now.'}
        </p>
      )}
      <SheetsNav
        page={page}
        pages={pages}
        href={(n) => `/events?${over ? 'over&' : ''}page=${n}`}
      />
    </Page>
  );
}
