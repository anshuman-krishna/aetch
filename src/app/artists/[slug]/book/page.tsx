import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { placeOf } from '@/lib/dates';
import { blockBetween } from '@/server/blocks';
import { findBookable, openTimes, placesOf, planFor } from '@/server/bookings';
import { db } from '@/server/db';
import { isTaken, plateFields } from '@/server/flash';
import { requireViewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';
import { BookForm } from './book-form';

export const metadata: Metadata = { title: 'Book a time', robots: { index: false } };

const query = z.object({
  design: z.string().max(100).optional().catch(undefined),
  tryOn: z.cuid().optional().catch(undefined),
  shop: z.string().max(100).optional().catch(undefined),
});

export default async function Book({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const { slug } = await params;
  const raw = await searchParams;
  const asked = query.parse(raw);
  const back = new URLSearchParams(raw).toString();
  const me = await requireViewer(`/artists/${slug}/book${back && `?${back}`}`);
  const artist = await findBookable(slug);
  if (!artist) notFound();

  const [blocked, design, kept] = await Promise.all([
    blockBetween(me.id, artist.userId),
    asked.design
      ? db.design.findFirst({
          where: { slug: asked.design, artistId: artist.id },
          select: { ...plateFields, placement: true, minWidthCm: true },
        })
      : null,
    db.tryOn.findMany({
      where: { userId: me.id, booking: null },
      select: {
        id: true,
        imageKey: true,
        widthCm: true,
        placement: true,
        design: { select: { title: true, slug: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 40,
    }),
  ]);

  // first the one they came with, then the ones of this drawing, then the newest
  const rank = (one: (typeof kept)[number]) =>
    one.id === asked.tryOn ? 0 : one.design && one.design.slug === design?.slug ? 1 : 2;
  const tryOns = kept.toSorted((a, b) => rank(a) - rank(b)).slice(0, 6);
  const with_ = kept.find(({ id }) => id === asked.tryOn);
  const start = {
    widthCm: Math.round(2 * Math.max(with_?.widthCm ?? 8, design?.minWidthCm ?? 0.5)) / 2,
    placement: with_?.placement ?? design?.placement ?? null,
    palette: 'BLACK' as const,
  };
  const { minutes, sittings, hours, low, high } = await planFor(artist, {
    ...start,
    design: design?.id,
  });
  const offer = {
    minutes,
    sittings,
    hours,
    low,
    high,
    ...(await openTimes(artist, minutes)),
  };
  const taken = design && isTaken(design);

  return (
    <Page
      title={`Book ${artist.name}`}
      note="Asking costs nothing. They have three days to answer, and you pay in the shop."
      actions={<ButtonLink href={`/artists/${slug}`}>Back to their page</ButtonLink>}
    >
      {design && (
        <div className="flex items-center gap-4 border-b border-hair bg-plate p-4 text-black sm:px-6">
          <span className="relative size-24 shrink-0">
            <Image
              src={`/files/${design.imageKey}`}
              alt=""
              fill
              sizes="6rem"
              className="object-contain mix-blend-multiply"
            />
          </span>
          <p>
            <span className="caps block">No. {design.number}</span>
            <strong className="text-xl font-semibold">{design.title}</strong>
            <Link href={`/artists/${slug}/book`} className="block underline underline-offset-4">
              Something else instead
            </Link>
          </p>
        </div>
      )}
      {artist.userId === me.id ? (
        <p className="px-4 py-16 text-lg sm:px-6">
          This is what others see. Your own hours are{' '}
          <Link href="/studio/hours" className="link">
            in the studio
          </Link>
          .
        </p>
      ) : blocked.mine ? (
        <p className="px-4 py-16 text-lg sm:px-6">
          You do not want to hear from {artist.name}, so you cannot ask them for a time either.{' '}
          <Link href="/settings" className="link">
            Let them in again
          </Link>{' '}
          if that has changed.
        </p>
      ) : !artist.takingBookings || blocked.theirs ? (
        <p className="px-4 py-16 text-lg sm:px-6">
          {artist.name} is not taking bookings right now.
        </p>
      ) : taken ? (
        <p className="px-4 py-16 text-lg sm:px-6">
          This one is only done once, and somebody already has it.
        </p>
      ) : (
        <BookForm
          artist={{
            name: artist.name,
            slug,
            timeZone: artist.timeZone,
            currency: artist.currency,
          }}
          place={artist.city ?? placeOf(artist.timeZone)}
          shops={placesOf(artist).map(({ slug, name, city, ownerId }) => ({
            slug,
            name,
            city,
            readBy: ownerId !== artist.userId,
          }))}
          shop={asked.shop}
          design={design && { id: design.id, title: design.title }}
          tryOns={tryOns.map(({ id, imageKey, design: its }) => ({
            id,
            imageKey,
            title: `${its?.title ?? 'Your drawing'}, tried on`,
          }))}
          tryOn={with_?.id}
          start={start}
          offer={JSON.parse(JSON.stringify(offer))}
        />
      )}
    </Page>
  );
}
