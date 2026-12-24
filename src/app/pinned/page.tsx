import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { db } from '@/server/db';
import { onTheWall, PER_SHEET, plateFields } from '@/server/flash';
import { requireViewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';
import { PlateWall } from '@/ui/plate';
import { SheetsNav } from '@/ui/sheets-nav';

export const metadata: Metadata = { title: 'Pinned' };

export default async function Pinned({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const me = await requireViewer('/pinned');
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const mine = { userId: me.id, design: onTheWall };
  const [pins, total, sheets] = await Promise.all([
    db.pin.findMany({
      where: mine,
      select: { design: { select: plateFields } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PER_SHEET,
      take: PER_SHEET,
    }),
    db.pin.count({ where: mine }),
    db.sheet.findMany({
      where: { ownerId: me.id },
      select: {
        id: true,
        title: true,
        isPublic: true,
        _count: { select: { items: true } },
        items: { select: { design: { select: { imageKey: true } } }, take: 4 },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  const designs = pins.map(({ design }) => design);

  return (
    <Page title="Pinned" note="Only you see what you pinned. A sheet can be shared.">
      {sheets.length > 0 && (
        <section aria-labelledby="sheets" className="border-b border-ink p-4 sm:p-6">
          <h2 id="sheets" className="mb-3 text-xl font-semibold">
            Your sheets
          </h2>
          <ul className="flex flex-wrap gap-4">
            {sheets.map(({ id, title, isPublic, _count, items }) => (
              <li key={id}>
                <Link href={`/sheets/${id}`} className="group block w-44">
                  <span className="grid h-44 grid-cols-2 grid-rows-2 border border-ink bg-plate p-2 group-hover:border-violet">
                    {items.map(({ design }) => (
                      <span key={design.imageKey} className="relative m-1">
                        <Image
                          src={`/files/${design.imageKey}`}
                          alt=""
                          fill
                          sizes="5rem"
                          className="object-contain mix-blend-multiply"
                        />
                      </span>
                    ))}
                  </span>
                  <span className="mt-1.5 block font-semibold group-hover:text-violet">
                    {title}
                  </span>
                  <span className="text-sm text-soft">
                    {_count.items} {_count.items === 1 ? 'drawing' : 'drawings'}
                    {isPublic && ', shared'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {designs.length ? (
        <PlateWall designs={designs} pins={new Set(designs.map(({ id }) => id))} signedIn />
      ) : (
        <div className="grid justify-items-start gap-4 px-4 py-16 sm:px-6">
          <p className="text-lg">Nothing pinned yet.</p>
          <ButtonLink href="/flash">Look at the flash</ButtonLink>
        </div>
      )}
      <SheetsNav
        page={page}
        pages={Math.ceil(total / PER_SHEET)}
        href={(to) => `/pinned?page=${to}`}
      />
    </Page>
  );
}
