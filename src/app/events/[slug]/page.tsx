import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { placeOf, sayDays, sayWhen } from '@/lib/dates';
import { bySlug } from '@/lib/schemas';
import { eventAt } from '@/server/events';
import { viewer } from '@/server/viewer';
import { Avatar } from '@/ui/avatar';
import { ButtonLink } from '@/ui/button';
import { Facts } from '@/ui/facts';
import { Icon } from '@/ui/icons';
import { Page } from '@/ui/page';
import { Verified } from '@/ui/verified';
import { Words } from '@/ui/words';
import { Answer } from './answer';

interface Props {
  params: Promise<{ slug: string }>;
}

const find = cache(async (params: Props['params']) => {
  const slug = bySlug.safeParse(await params).data?.slug;
  return slug ? eventAt(slug, (await viewer())?.id) : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await find(params);
  if (!event) return {};
  const { name, city, description, startsAt, endsAt, timeZone } = event;
  return {
    title: name,
    description: description ?? `${city}, ${sayDays(startsAt, endsAt, timeZone)}`,
  };
}

export default async function Event({ params }: Props) {
  const event = (await find(params)) ?? notFound();
  const me = await viewer();
  const { id, slug, name, description, venue, city, country, website, timeZone } = event;
  const { startsAt, endsAt, artists, going, interested, mine } = event;
  const over = endsAt < new Date();
  const place = [venue, city, country].filter(Boolean).join(', ');

  const facts: [string, React.ReactNode][] = [
    ['Opens', sayWhen(startsAt, timeZone)],
    ['Closes', `${sayWhen(endsAt, timeZone)}, ${placeOf(timeZone)} time`],
    ['Where', place],
    [
      'Site',
      website && (
        <a href={website} rel="nofollow noopener" className="link break-all">
          {website.replace(/^https?:\/\/|\/$/g, '')}
        </a>
      ),
    ],
    [
      'People',
      going + interested > 0 &&
        [going && `${going} going`, interested && `${interested} thinking about it`]
          .filter(Boolean)
          .join(', '),
    ],
  ];

  return (
    <Page
      title={name}
      note={sayDays(startsAt, endsAt, timeZone)}
      actions={
        <>
          {!over && (
            <ButtonLink href={`/api/events/${slug}/calendar`} prefetch={false}>
              <Icon name="calendar" />
              Calendar
            </ButtonLink>
          )}
          {me?.isAdmin && <ButtonLink href={`/admin/events/${id}`}>Edit</ButtonLink>}
        </>
      }
    >
      <Facts
        data={{
          '@type': 'Event',
          name,
          startDate: startsAt.toISOString(),
          endDate: endsAt.toISOString(),
          location: { '@type': 'Place', name: venue ?? city, address: place },
        }}
      />
      <div className="grid lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid content-start">
          {description && (
            <Words className="max-w-prose border-b border-hair px-4 py-5 text-lg sm:px-6">
              {description}
            </Words>
          )}
          <dl className="px-4 sm:px-6">
            {facts.map(
              ([what, value]) =>
                value && (
                  <div key={what} className="flex gap-4 border-b border-hair py-2.5 last:border-0">
                    <dt className="caps w-20 shrink-0 pt-1 text-soft">{what}</dt>
                    <dd className="min-w-0">{value}</dd>
                  </div>
                ),
            )}
          </dl>
        </div>
        <div className="grid content-start border-ink max-lg:border-t lg:border-l">
          <section aria-labelledby="you" className="border-b border-ink p-4 sm:p-6">
            <h2 id="you" className="mb-3 text-xl font-semibold">
              {over ? 'It is over' : 'Are you going?'}
            </h2>
            {over ? (
              <p>{going > 0 ? `${going} people from here went.` : 'Nobody from here went.'}</p>
            ) : me ? (
              <Answer slug={slug} mine={mine} />
            ) : (
              <ButtonLink href={`/sign-in?next=/events/${slug}`}>Sign in to say so</ButtonLink>
            )}
          </section>
          {artists.length > 0 && (
            <section aria-labelledby="artists" className="p-4 sm:p-6">
              <h2 id="artists" className="mb-3 text-xl font-semibold">
                From our wall
              </h2>
              <ul className="grid gap-3">
                {artists.map((artist) => (
                  <li key={artist.slug} className="flex items-center gap-3">
                    <Avatar name={artist.name} image={artist.image} />
                    <p className="leading-tight">
                      <Link
                        href={`/artists/${artist.slug}`}
                        className="font-semibold hover:text-violet"
                      >
                        {artist.name}
                      </Link>
                      {artist.verified && <Verified />}
                      <span className="block text-sm text-soft">{artist.city}</span>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </Page>
  );
}
