import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { after } from 'next/server';
import { db } from '@/server/db';
import { countVisit, isTaken, onTheWall, plateFields } from '@/server/flash';
import { clientAddress } from '@/server/limits';
import { viewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';
import type { Drawing, Thumb } from './shared';
import { TryOn } from './try-on';

export const metadata: Metadata = {
  title: 'Try it on',
  description:
    'Put a drawing on your own arm at its real size, bent round it and in its light. The photo never leaves your device.',
};

type Search = { design?: string; stencil?: string };

const wanted = {
  ...plateFields,
  styles: true,
  placement: true,
  palette: true,
  detail: true,
  minWidthCm: true,
  artist: { select: { name: true, slug: true, userId: true } },
} as const;

export default async function TryOnPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [{ design: slug, stencil }, me, asked] = await Promise.all([
    searchParams,
    viewer(),
    headers(),
  ]);
  const flash = { ...onTheWall, kind: 'FLASH' } as const;

  const [pins, liked, picked] = await Promise.all([
    me
      ? db.pin.findMany({
          where: { userId: me.id, design: flash },
          select: { design: { select: wanted } },
          orderBy: { createdAt: 'desc' },
          take: 12,
        })
      : [],
    db.design.findMany({
      where: flash,
      select: wanted,
      orderBy: [{ pinCount: 'desc' }, { number: 'desc' }],
      take: 24,
    }),
    slug ? db.design.findFirst({ where: { ...flash, slug }, select: wanted }) : null,
  ]);
  const near = new Map(
    [...(picked ? [picked] : []), ...pins.map(({ design }) => design), ...liked].map((d) => [
      d.id,
      d,
    ]),
  );
  const design = picked ?? near.values().next().value;

  if (picked && me?.id !== picked.artist.userId && !asked.has('next-router-prefetch')) {
    const who = me?.id ?? clientAddress(asked);
    after(() => countVisit(picked, who, 'tryOns'));
  }

  const drawing: Drawing = design
    ? {
        title: design.title,
        src: `/files/${design.imageKey}/full`,
        designId: design.id,
        slug: design.slug,
        artist: { name: design.artist.name, slug: design.artist.slug },
        styles: design.styles,
        placement: design.placement,
        palette: design.palette,
        detail: design.detail,
        minWidthCm: design.minWidthCm,
        taken: isTaken(design),
      }
    : { title: 'Swallow', src: '/art/swallow' };
  const thumbs: Thumb[] = [...near.values()]
    .slice(0, 24)
    .map(({ slug, title, imageKey }) => ({ slug, title, src: `/files/${imageKey}` }));

  return (
    <Page
      title="Try it on"
      note="Drag it, turn it with two fingers, and see it at its real size. Your photo stays on your device."
      actions={me && <ButtonLink href="/try-on/kept">What you kept</ButtonLink>}
    >
      <TryOn drawing={drawing} thumbs={thumbs} signedIn={!!me} stencil={stencil !== undefined} />
    </Page>
  );
}
