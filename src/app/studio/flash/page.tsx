import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { daysAgo } from '@/lib/dates';
import { db } from '@/server/db';
import { isTaken, plateFields } from '@/server/flash';
import { requireArtist } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';

export const metadata: Metadata = { title: 'Your flash' };

export default async function StudioFlash() {
  const me = await requireArtist('/studio/flash');
  const rows = await db.design.findMany({
    where: { artistId: me.artist.id },
    select: {
      ...plateFields,
      days: { where: { day: { gte: daysAgo(30) } }, select: { views: true, tryOns: true } },
      _count: { select: { bookings: true } },
    },
    orderBy: { number: 'desc' },
  });
  const designs = rows.map(({ days, _count, ...design }) => ({
    ...design,
    counts: [
      ['pins', design.pinCount],
      ['looks', days.reduce((sum, { views }) => sum + views, 0)],
      ['tried on', days.reduce((sum, { tryOns }) => sum + tryOns, 0)],
      ['booked', _count.bookings],
    ] as const,
  }));

  return (
    <Page
      title="Your flash"
      note="Drawings people can try on and book, and photos of finished work."
      actions={
        <ButtonLink href="/studio/flash/new" look="solid">
          Hang something up
        </ButtonLink>
      }
    >
      {designs.length === 0 ? (
        <p className="px-4 py-16 text-lg sm:px-6">
          Your wall is empty. A clean scan on white paper works best: the paper disappears when
          somebody tries it on.
        </p>
      ) : (
        <>
          <table className="w-full text-left">
            <thead className="caps border-b border-ink text-soft">
              <tr>
                <th className="py-2 pl-4 sm:pl-6">No.</th>
                <th className="py-2" colSpan={2}>
                  Drawing
                </th>
                {designs[0].counts.map(([what]) => (
                  <th key={what} className="py-2 pr-6 text-right max-sm:hidden">
                    {what}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {designs.map((design) => (
                <tr key={design.id} className="border-b border-hair last:border-0">
                  <td className="pl-4 tabular-nums sm:pl-6">{design.number}</td>
                  <td className="w-20 py-2">
                    <span className="relative block size-16 bg-plate">
                      <Image
                        src={`/files/${design.imageKey}`}
                        alt=""
                        fill
                        sizes="4rem"
                        className="object-contain p-1 mix-blend-multiply"
                      />
                    </span>
                  </td>
                  <td className="py-2 pl-3 wrap-anywhere">
                    <Link
                      href={`/studio/flash/${design.id}`}
                      className="font-semibold hover:text-violet"
                    >
                      {design.title}
                    </Link>
                    <span className="block text-sm text-soft">
                      {design.kind === 'WORK' ? 'finished work' : 'flash'}
                      {design.oneOff && (isTaken(design) ? ', taken' : ', once only')}
                    </span>
                    <span className="block text-sm sm:hidden">
                      {design.counts.map(([what, count]) => `${count} ${what}`).join(', ')}
                    </span>
                  </td>
                  {design.counts.map(([what, count]) => (
                    <td key={what} className="pr-6 text-right tabular-nums max-sm:hidden">
                      {count}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-hair px-4 py-3 text-sm text-soft sm:px-6">
            Looks and try-ons are from the last 30 days.
          </p>
        </>
      )}
    </Page>
  );
}
