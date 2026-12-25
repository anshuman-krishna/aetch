import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { sayDay } from '@/lib/dates';
import { shopRoles, styles } from '@/lib/labels';
import { money } from '@/lib/places';
import { similarArtists, styleShares } from '@/server/artists';
import { db } from '@/server/db';
import { pinnedBy, plateFields } from '@/server/flash';
import { viewer } from '@/server/viewer';
import { ArtistList } from '@/ui/artist-list';
import { Avatar } from '@/ui/avatar';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';
import { PlateWall } from '@/ui/plate';
import { SheetsNav } from '@/ui/sheets-nav';
import { Tabs } from '@/ui/tabs';
import { Toggle } from '@/ui/toggle';
import { Verified } from '@/ui/verified';

interface Props {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ show?: string; page?: string }>;
}

const PER_PAGE = 24;

const find = cache((slug: string) =>
  db.artist.findFirst({
    where: { slug, user: { suspendedAt: null } },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          image: true,
          _count: {
            select: {
              posts: true,
              followers: { where: { follower: { suspendedAt: null } } },
            },
          },
        },
      },
      memberships: {
        where: { acceptedAt: { not: null }, shop: { owner: { suspendedAt: null } } },
        select: { role: true, shop: { select: { name: true, slug: true, city: true } } },
        orderBy: { acceptedAt: 'asc' },
      },
    },
  }),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const artist = await find((await params).slug);
  if (!artist) return { title: 'Nobody here' };
  const does = artist.styles.map((style) => styles[style].toLowerCase()).join(', ');
  return {
    title: artist.name,
    description: artist.bio ?? `${does || 'Tattoos'}${artist.city ? ` in ${artist.city}` : ''}.`,
  };
}

export default async function Artist({ params, searchParams }: Props) {
  const [artist, me, asked] = await Promise.all([
    params.then(({ slug }) => find(slug)),
    viewer(),
    searchParams,
  ]);
  if (!artist) notFound();
  const { id, name, slug, city, country, bio, user, memberships } = artist;

  const counts = new Map(
    (await db.design.groupBy({ by: ['kind'], where: { artistId: id }, _count: true })).map(
      (row) => [row.kind, row._count],
    ),
  );
  const kind = asked.show === 'work' || !counts.has('FLASH') ? 'WORK' : 'FLASH';
  const total = counts.get(kind) ?? 0;
  const page = Math.min(500, Math.max(1, Math.trunc(Number(asked.page)) || 1));
  const [designs, shares, similar, followed, reviews, rating] = await Promise.all([
    db.design.findMany({
      where: { artistId: id, kind },
      select: plateFields,
      orderBy: { number: 'desc' },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
    }),
    styleShares(id),
    similarArtists(artist),
    me && db.follow.count({ where: { followerId: me.id, followingId: user.id } }),
    db.review.findMany({
      where: { artistId: id, author: { suspendedAt: null } },
      select: {
        id: true,
        rating: true,
        body: true,
        createdAt: true,
        booking: { select: { design: { select: { title: true, slug: true } } } },
        author: { select: { name: true, username: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 12,
    }),
    db.review.aggregate({
      where: { artistId: id, author: { suspendedAt: null } },
      _avg: { rating: true },
      _count: true,
    }),
  ]);
  const pins = await pinnedBy(me, designs);

  const tabs = [
    { kind: 'FLASH', label: 'Flash', href: `/artists/${slug}` },
    { kind: 'WORK', label: 'Finished work', href: `/artists/${slug}?show=work` },
  ] as const;

  const facts: [string, React.ReactNode][] = [
    [
      'Works at',
      memberships.length > 0 &&
        memberships.map(({ role, shop }) => (
          <span key={shop.slug} className="block">
            <Link href={`/shops/${shop.slug}`} className="link">
              {shop.name}
            </Link>
            {role !== 'RESIDENT' && `, ${shopRoles[role].toLowerCase()}`}
            {shop.city !== city && ` in ${shop.city}`}
          </span>
        )),
    ],
    ['Rate', artist.hourlyRate && `${money(artist.hourlyRate, artist.currency)} an hour`],
    [
      'Books',
      artist.takingBookings
        ? `open, ${artist.noticeHours < 48 ? `${artist.noticeHours} hours` : `${Math.round(artist.noticeHours / 24)} days`} ahead at least`
        : 'closed for now',
    ],
    [
      'Reviews',
      rating._avg.rating && (
        <a href="#reviews" className="link">
          {rating._avg.rating.toFixed(1)} of 5, from {rating._count}
        </a>
      ),
    ],
    [
      'Posts',
      user._count.posts > 0 && (
        <Link href={`/people/${user.username}`} className="link">
          {user._count.posts} on the wall
        </Link>
      ),
    ],
    [
      'Clock',
      `${new Date().toLocaleTimeString('en-GB', { timeZone: artist.timeZone, hour: '2-digit', minute: '2-digit' })} there now`,
    ],
    [
      'Elsewhere',
      (artist.website || artist.instagram) && (
        <>
          {artist.website && (
            <a href={artist.website} rel="nofollow noopener ugc" className="link block break-words">
              {new URL(artist.website).host}
            </a>
          )}
          {artist.instagram && (
            <a
              href={`https://www.instagram.com/${artist.instagram}/`}
              rel="nofollow noopener ugc"
              className="link block"
            >
              Instagram
            </a>
          )}
        </>
      ),
    ],
  ];

  return (
    <Page
      title={name}
      note={
        <>
          {[city, country].filter(Boolean).join(', ')}
          {artist.verified && <Verified />}
        </>
      }
      actions={
        me?.id === user.id ? (
          <ButtonLink href="/studio/profile">Edit your page</ButtonLink>
        ) : (
          <>
            <Toggle
              to={`/api/people/${user.username}/follow`}
              icon="person"
              says={['Follow', 'Following']}
              what={name}
              count={user._count.followers}
              on={!!followed}
              signedIn={!!me}
              wide
            />
            <ButtonLink href={`/messages/${user.username}`}>Write to them</ButtonLink>
            {artist.takingBookings && (
              <ButtonLink href={`/artists/${slug}/book`} look="solid">
                Book a time
              </ButtonLink>
            )}
          </>
        )
      }
    >
      <div className="grid border-b border-ink md:grid-cols-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,4fr)]">
        <div className="flex gap-4 p-4 sm:p-6">
          <Avatar name={name} image={user.image} className="size-20 shrink-0 text-2xl" />
          <p className="max-w-prose whitespace-pre-line">{bio}</p>
        </div>
        <dl className="border-hair px-4 max-md:border-t sm:px-6 md:border-l">
          {facts.map(
            ([what, value]) =>
              value && (
                <div key={what} className="flex gap-4 border-b border-hair py-2 last:border-0">
                  <dt className="caps w-20 shrink-0 pt-1 text-soft">{what}</dt>
                  <dd className="min-w-0">{value}</dd>
                </div>
              ),
          )}
        </dl>
        {shares.length > 0 && (
          <div className="border-hair px-4 py-3 max-lg:border-t sm:px-6 md:max-lg:col-span-2 lg:border-l">
            <h2 className="caps text-soft">What is on the wall</h2>
            <ul className="mt-2 grid gap-2">
              {shares.slice(0, 5).map(({ style, share }) => (
                <li key={style} className="leading-tight">
                  <span className="flex justify-between gap-4">
                    {styles[style]}
                    <span className="tabular-nums">{Math.round(share * 100)} %</span>
                  </span>
                  <span
                    className="mt-1 block h-1 bg-ink"
                    style={{ width: `${Math.max(1, share * 100)}%` }}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {total > 0 && (
        <Tabs
          label="Their drawings"
          tabs={tabs
            .filter((tab) => counts.has(tab.kind))
            .map(({ kind: its, ...tab }) => ({
              ...tab,
              count: counts.get(its),
              here: its === kind,
            }))}
        />
      )}
      {designs.length ? (
        <PlateWall designs={designs} pins={pins} signedIn={!!me} />
      ) : (
        <p className="px-4 py-12 text-lg sm:px-6">Nothing on this wall yet.</p>
      )}
      <SheetsNav
        page={page}
        pages={Math.ceil(total / PER_PAGE)}
        href={(to) =>
          `/artists/${slug}?${new URLSearchParams({
            ...(kind === 'WORK' && { show: 'work' }),
            page: String(to),
          })}`
        }
      />
      {reviews.length > 0 && (
        <section aria-labelledby="reviews" className="border-t border-ink">
          <h2 id="reviews" className="border-b border-hair px-4 py-3 text-xl font-semibold sm:px-6">
            From people who sat in the chair
          </h2>
          <ul className="grid divide-hair max-md:divide-y md:grid-cols-2 lg:grid-cols-3">
            {reviews.map(({ id: key, rating: given, body, createdAt, booking, author }) => (
              <li key={key} className="border-hair px-4 py-4 sm:px-6 md:border-r md:border-b">
                <p className="font-semibold">
                  {given} of 5
                  {booking.design && (
                    <>
                      {' for '}
                      <Link href={`/flash/${booking.design.slug}`} className="link">
                        {booking.design.title}
                      </Link>
                    </>
                  )}
                </p>
                {body && <p className="mt-1 whitespace-pre-line">{body}</p>}
                <p className="mt-1 text-sm text-soft">
                  {author?.name ?? author?.username}, {sayDay(createdAt, artist.timeZone)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {similar.length > 0 && (
        <section aria-labelledby="similar" className="border-t border-ink">
          <h2 id="similar" className="border-b border-hair px-4 py-3 text-xl font-semibold sm:px-6">
            People with the same hand
          </h2>
          <ArtistList artists={similar} />
        </section>
      )}
    </Page>
  );
}
