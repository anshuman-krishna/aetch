import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { after } from 'next/server';
import { cache } from 'react';
import { details, palettes, placements, styles } from '@/lib/labels';
import { db } from '@/server/db';
import { alike, countVisit, isTaken, onTheWall, pinnedBy, plateFields } from '@/server/flash';
import { clientAddress } from '@/server/limits';
import { myLikes, showing } from '@/server/posts';
import { viewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Icon } from '@/ui/icons';
import { Page } from '@/ui/page';
import { Report } from '@/ui/report';
import { PinButton, PlateWall } from '@/ui/plate';
import { PostWall } from '@/ui/post';
import { PlateView } from './plate-view';
import { SheetMenu } from './sheet-menu';

interface Props {
  params: Promise<{ slug: string }>;
}

const find = cache((slug: string) =>
  db.design.findFirst({
    where: { slug, ...onTheWall },
    select: {
      ...plateFields,
      artistId: true,
      notes: true,
      styles: true,
      placement: true,
      palette: true,
      detail: true,
      minWidthCm: true,
      artist: {
        select: { name: true, slug: true, city: true, userId: true, takingBookings: true },
      },
    },
  }),
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const design = await find((await params).slug);
  if (!design) return { title: 'Nothing here' };
  return {
    title: design.title,
    description: design.notes ?? `Drawn by ${design.artist.name}. Try it on at real size.`,
    openGraph: { images: [`/files/${design.imageKey}/full`] },
  };
}

export default async function Design({ params }: Props) {
  const [design, me, asked] = await Promise.all([
    params.then((p) => find(p.slug)),
    viewer(),
    headers(),
  ]);
  if (!design) notFound();

  const { id, number, title, artist, kind, styles: its } = design;
  const own = me?.id === artist.userId;
  // a link that is only being warmed up is not somebody looking
  if (!own && !asked.has('next-router-prefetch')) {
    const who = me?.id ?? clientAddress(asked);
    after(() => countVisit({ id }, who, 'views'));
  }

  const [byThem, others, seen, sheets] = await Promise.all([
    db.design.findMany({
      where: { artistId: design.artistId, id: { not: id }, kind },
      select: plateFields,
      orderBy: { number: 'desc' },
      take: 6,
    }),
    alike(design),
    showing(id),
    me
      ? db.sheet.findMany({
          where: { ownerId: me.id },
          select: {
            id: true,
            title: true,
            items: { where: { designId: id }, select: { sheetId: true } },
          },
          orderBy: { createdAt: 'desc' },
        })
      : [],
  ]);
  const pins = await pinnedBy(me, [design, ...byThem, ...others]);
  const taken = isTaken(design);

  const facts: [string, React.ReactNode][] = [
    ['Style', its.map((style) => styles[style]).join(', ')],
    ['Made for', design.placement && placements[design.placement]],
    ['Ink', palettes[design.palette]],
    ['Work', details[design.detail]],
    ['Smallest', design.minWidthCm && `${design.minWidthCm} cm wide`],
    ['Once only', design.oneOff && (taken ? 'yes, and somebody has it' : 'yes, still free')],
  ];

  return (
    <Page
      title={title}
      note={
        <>
          <span className="caps">No. {number}</span> by{' '}
          <Link href={`/artists/${artist.slug}`} className="link">
            {artist.name}
          </Link>
          {artist.city && `, ${artist.city}`}
        </>
      }
      actions={own && <ButtonLink href={`/studio/flash/${id}`}>Edit</ButtonLink>}
    >
      <div className="grid lg:grid-cols-[minmax(0,1fr)_22rem]">
        <PlateView design={design} taken={taken} />
        <div className="grid content-start gap-6 p-4 max-lg:border-t max-lg:border-ink sm:p-6 lg:border-l lg:border-ink">
          <div className="grid gap-2">
            {kind === 'FLASH' && (
              <>
                <ButtonLink href={`/try-on?design=${design.slug}`} look="solid">
                  Try it on
                </ButtonLink>
                <ButtonLink href={`/try-on?design=${design.slug}&stencil`}>
                  <Icon name="print" />
                  Print the stencil
                </ButtonLink>
              </>
            )}
            {kind === 'FLASH' && !own && !taken && artist.takingBookings && (
              <ButtonLink
                href={`/artists/${artist.slug}/book?design=${design.slug}`}
                className="whitespace-normal!"
              >
                <Icon name="calendar" />
                Book it with {artist.name.split(' ')[0]}
              </ButtonLink>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <PinButton wide design={design} on={pins.has(id)} signedIn={!!me} />
              {me && (
                <SheetMenu
                  designId={id}
                  sheets={sheets.map(({ items, ...sheet }) => ({ ...sheet, on: items.length > 0 }))}
                />
              )}
              {me && !own && <Report target="DESIGN" id={id} what="the drawing" />}
            </div>
          </div>
          {design.notes && <p className="max-w-prose">{design.notes}</p>}
          <dl className="grid border-t border-hair">
            {facts.map(
              ([name, value]) =>
                value && (
                  <div key={name} className="flex gap-4 border-b border-hair py-2">
                    <dt className="caps w-24 shrink-0 pt-1 text-soft">{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ),
            )}
          </dl>
        </div>
      </div>
      {seen.posts.length > 0 && (
        <section aria-labelledby="seen" className="border-t border-ink">
          <h2 id="seen" className="border-b border-hair px-4 py-3 text-xl font-semibold sm:px-6">
            On the wall
          </h2>
          <PostWall posts={seen.posts} likes={await myLikes(me, seen.posts)} signedIn={!!me} />
        </section>
      )}
      {byThem.length > 0 && (
        <section aria-labelledby="by-them" className="border-t border-ink">
          <h2 id="by-them" className="border-b border-hair px-4 py-3 text-xl font-semibold sm:px-6">
            More by {artist.name}
          </h2>
          <PlateWall designs={byThem} pins={pins} signedIn={!!me} />
        </section>
      )}
      {others.length > 0 && (
        <section aria-labelledby="alike" className="border-t border-ink">
          <h2 id="alike" className="border-b border-hair px-4 py-3 text-xl font-semibold sm:px-6">
            In the same vein
          </h2>
          <PlateWall designs={others} pins={pins} signedIn={!!me} />
        </section>
      )}
    </Page>
  );
}
