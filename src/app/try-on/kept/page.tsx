import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { placements } from '@/lib/labels';
import { db } from '@/server/db';
import { requireViewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';
import { SendForm } from '@/ui/send-form';

export const metadata: Metadata = { title: 'What you tried on' };

export default async function Kept() {
  const me = await requireViewer('/try-on/kept');
  const kept = await db.tryOn.findMany({
    where: { userId: me.id },
    select: {
      id: true,
      imageKey: true,
      widthCm: true,
      placement: true,
      createdAt: true,
      design: { select: { title: true, slug: true, artist: { select: { slug: true } } } },
      booking: { select: { id: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <Page
      title="What you tried on"
      note="Only you can see these, and an artist you send one to with a booking."
      actions={<ButtonLink href="/try-on">Try something on</ButtonLink>}
    >
      {kept.length === 0 ? (
        <p className="px-4 py-16 text-lg sm:px-6">
          Nothing yet. Press <strong className="font-semibold">Keep it</strong> while trying a
          drawing on and it ends up here.
        </p>
      ) : (
        <div className="overflow-hidden">
          <ul className="-mr-px -mb-px grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {kept.map(({ id, imageKey, widthCm, placement, createdAt, design, booking }) => (
              <li key={id} className="grid grid-rows-[1fr_auto] border-r border-b border-hair">
                <a
                  href={`/files/${imageKey}/full`}
                  className="relative block aspect-[4/5] bg-plate outline-offset-[-3px]"
                >
                  <Image
                    src={`/files/${imageKey}`}
                    alt={`${design?.title ?? 'Your drawing'}, tried on`}
                    fill
                    sizes="(min-width: 80rem) 21rem, (min-width: 48rem) 33vw, 50vw"
                    className="object-cover"
                  />
                </a>
                <div className="grid gap-1 border-t border-hair px-3 py-2">
                  <p className="leading-tight">
                    {design ? (
                      <Link
                        href={`/try-on?design=${design.slug}`}
                        className="font-semibold hover:text-violet"
                      >
                        {design.title}
                      </Link>
                    ) : (
                      <span className="font-semibold">Your drawing</span>
                    )}
                    <span className="block text-sm text-soft">
                      {widthCm.toFixed(1)} cm wide
                      {placement && `, ${placements[placement].toLowerCase()}`},{' '}
                      <time dateTime={createdAt.toISOString()}>
                        {createdAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                      </time>
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {booking ? (
                      <ButtonLink href={`/bookings/${booking.id}`}>The booking</ButtonLink>
                    ) : (
                      design && (
                        <ButtonLink
                          href={`/artists/${design.artist.slug}/book?design=${design.slug}&tryOn=${id}`}
                        >
                          Book it
                        </ButtonLink>
                      )
                    )}
                    <SendForm
                      to={`/api/try-ons/${id}`}
                      method="DELETE"
                      submit="Let it go"
                      look="line"
                      className=""
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Page>
  );
}
