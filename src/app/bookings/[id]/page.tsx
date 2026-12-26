import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { happened, states } from '@/lib/booking-words';
import { placeOf, sayWhen } from '@/lib/dates';
import { palettes, placements } from '@/lib/labels';
import { money } from '@/lib/places';
import { blockBetween } from '@/server/blocks';
import { mayLook, openMoves, type Side } from '@/server/bookings';
import { db } from '@/server/db';
import { hasNews } from '@/server/notices';
import { requireViewer } from '@/server/viewer';
import { Block, LetIn } from '@/ui/block';
import { ButtonLink } from '@/ui/button';
import { Icon } from '@/ui/icons';
import { Page } from '@/ui/page';
import { Seen } from '@/ui/seen';
import { When } from '@/ui/when';
import { Moves } from './moves';
import { ReviewForm } from './review-form';

export const metadata: Metadata = { title: 'A booking' };

export default async function Booking({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireViewer(`/bookings/${id}`);
  const booking = await db.booking.findFirst({
    where: {
      id,
      OR: [
        { clientId: me.id },
        { artist: { userId: me.id } },
        ...(me.shop ? [{ shopId: me.shop.id }] : []),
      ],
    },
    include: {
      artist: {
        select: {
          name: true,
          slug: true,
          city: true,
          userId: true,
          user: { select: { id: true, username: true, suspendedAt: true } },
        },
      },
      client: { select: { id: true, username: true, suspendedAt: true } },
      shop: true,
      design: { select: { title: true, slug: true, number: true, imageKey: true } },
      tryOn: { select: { imageKey: true } },
      events: { orderBy: { createdAt: 'asc' } },
      review: true,
    },
  });
  if (!booking) notFound();

  const { artist, clientName, client, shop, design, tryOn, status, startsAt, endsAt } = booking;
  const { timeZone, holdUntil, currency, estimateLow, estimateHigh, price, review } = booking;
  // the owner of the shop may look, but what the two write to each other is theirs
  const side: Side | null =
    booking.clientId === me.id ? 'client' : artist.userId === me.id ? 'artist' : null;
  const names = { client: clientName, artist: artist.name, system: '' };
  const place = artist.city ?? placeOf(timeZone);
  const moves = side ? openMoves(side, booking) : [];
  const picture =
    side === 'client' ||
    (side === 'artist' && (await db.booking.count({ where: { id, ...mayLook() } })))
      ? tryOn
      : null;
  const other = side === 'client' ? artist.user : side && client;
  const blocked = other && (await blockBetween(me.id, other.id));
  const name = side === 'client' ? artist.name : clientName;

  const facts: [string, React.ReactNode][] = [
    ['When', <When key="when" from={startsAt} to={endsAt} zone={timeZone} place={place} />],
    [
      'Where',
      shop ? (
        <>
          <Link href={`/shops/${shop.slug}`} className="link">
            {shop.name}
          </Link>
          <span className="block">
            {[shop.street, [shop.postcode, shop.city].filter(Boolean).join(' ')]
              .filter(Boolean)
              .join(', ')}
          </span>
        </>
      ) : (
        artist.city
      ),
    ],
    [
      'Artist',
      side !== 'artist' && (
        <Link href={`/artists/${artist.slug}`} className="link">
          {artist.name}
        </Link>
      ),
    ],
    ['Client', side !== 'client' && clientName + (client ? ` (@${client.username})` : '')],
    [
      'Size',
      [
        booking.widthCm && `${booking.widthCm}\u00a0cm wide`,
        booking.placement && placements[booking.placement].toLowerCase(),
        booking.palette && palettes[booking.palette].toLowerCase(),
      ]
        .filter(Boolean)
        .join(', '),
    ],
    ['Sittings', booking.sittings > 1 && `about ${booking.sittings}, this is the first`],
    [
      'Price',
      price !== null
        ? money(price, currency)
        : estimateLow !== null &&
          estimateHigh !== null &&
          `probably ${money(estimateLow, currency)} to ${money(estimateHigh, currency)}`,
    ],
    [
      'To read',
      side === 'client' && status === 'CONFIRMED' ? (
        <Link href="/notes/before-your-first-tattoo" className="link">
          What to do on the day
        </Link>
      ) : (
        side === 'client' &&
        status === 'COMPLETED' && (
          <Link href="/notes/aftercare" className="link">
            How to look after it
          </Link>
        )
      ),
    ],
  ];

  const until = holdUntil > new Date() && sayWhen(holdUntil, timeZone);
  const waiting = {
    artist: until
      ? `The time is kept free until ${until}. After that others can have it.`
      : 'The time is not kept free any more. You can still say yes while nobody else has it.',
    client: until
      ? `${artist.name} has until ${until} to answer.`
      : `${artist.name} has not answered in time. Others can have this time now.`,
  };

  return (
    <Page
      title={name}
      note={
        <>
          <strong className="caps mr-2 border border-current px-1.5 py-0.5 text-ink">
            {states[status]}
          </strong>
          {status === 'REQUESTED' && waiting[side ?? 'client']}
        </>
      }
      actions={
        <>
          {other && !other.suspendedAt && (
            <ButtonLink href={`/messages/${other.username}`}>
              <Icon name="mail" />
              Write to them
            </ButtonLink>
          )}
          {side && ['REQUESTED', 'CONFIRMED'].includes(status) && startsAt > new Date() && (
            <ButtonLink href={`/api/bookings/${id}/calendar`} prefetch={false}>
              <Icon name="calendar" />
              Calendar
            </ButtonLink>
          )}
          {side && status === 'COMPLETED' && (
            <ButtonLink href={design ? `/wall/new?design=${design.slug}` : '/wall/new'}>
              Put it on the wall
            </ButtonLink>
          )}
        </>
      }
    >
      {(await hasNews(me.id, `/bookings/${id}`)) && <Seen href={`/bookings/${id}`} />}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid content-start">
          {(design || picture) && (
            <div className="flex flex-wrap border-b border-hair bg-plate">
              {design && (
                <Link
                  href={`/flash/${design.slug}`}
                  className="relative block h-72 min-w-60 flex-1 outline-offset-[-3px]"
                >
                  <Image
                    src={`/files/${design.imageKey}`}
                    alt={`No. ${design.number}, ${design.title}`}
                    fill
                    priority
                    sizes="(min-width: 64rem) 30rem, 100vw"
                    className="object-contain p-4 mix-blend-multiply"
                  />
                </Link>
              )}
              {picture && (
                <a
                  href={`/files/${picture.imageKey}/full`}
                  className="relative block h-72 min-w-60 flex-1 border-hair outline-offset-[-3px] not-first:border-l"
                >
                  <Image
                    src={`/files/${picture.imageKey}`}
                    alt="How it looks on them"
                    fill
                    sizes="(min-width: 64rem) 30rem, 100vw"
                    className="object-contain"
                  />
                </a>
              )}
            </div>
          )}
          {booking.idea && (
            <div className="border-b border-hair px-4 py-5 sm:px-6">
              <blockquote className="max-w-prose text-lg whitespace-pre-line">
                {booking.idea}
              </blockquote>
            </div>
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
          {moves.length > 0 && (
            <section aria-label="Your answer" className="border-b border-ink p-4 sm:p-6">
              <Moves
                id={id}
                moves={moves}
                name={name}
                silent={!!blocked?.theirs}
                minutes={(endsAt.getTime() - startsAt.getTime()) / 60_000}
                price={estimateHigh}
                currency={currency}
              />
            </section>
          )}
          {side === 'client' && status === 'COMPLETED' && !review && (
            <section aria-labelledby="how" className="border-b border-ink p-4 sm:p-6">
              <h2 id="how" className="mb-4 text-xl font-semibold">
                How was it?
              </h2>
              <ReviewForm id={id} />
            </section>
          )}
          {review && (
            <section aria-labelledby="review" className="border-b border-ink p-4 sm:p-6">
              <h2 id="review" className="text-xl font-semibold">
                {review.rating} of 5
              </h2>
              <p className="whitespace-pre-line">{review.body}</p>
            </section>
          )}
          <section aria-labelledby="so-far" className="p-4 sm:p-6">
            <h2 id="so-far" className="text-xl font-semibold">
              So far
            </h2>
            <ol className="mt-3 grid gap-3">
              {booking.events.map((event) => (
                <li key={event.id}>
                  <p>{happened[event.status](names[event.by as keyof typeof names])}</p>
                  <p className="text-sm text-soft">{sayWhen(event.createdAt, timeZone)}</p>
                  {event.note && side && (
                    <p className="mt-1 border-l-2 border-ink pl-3 whitespace-pre-line">
                      {event.note}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>
          {other && blocked && (
            <div className="px-4 pb-6 sm:px-6">
              {blocked.mine ? (
                <LetIn username={other.username!} />
              ) : (
                <Block username={other.username!} name={name} className="bottom-full left-0 mb-2" />
              )}
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}
