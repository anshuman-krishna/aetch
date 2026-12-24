import Link from 'next/link';
import { db } from '@/server/db';
import { onTheWall, pinnedBy, plateFields } from '@/server/flash';
import { viewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';
import { PlateWall } from '@/ui/plate';

export default async function Home() {
  const [me, newest] = await Promise.all([
    viewer(),
    db.design.findMany({
      where: { ...onTheWall, kind: 'FLASH' },
      select: plateFields,
      orderBy: { number: 'desc' },
      take: 12,
    }),
  ]);
  const pins = await pinnedBy(me, newest);
  return (
    <Page
      title="Try it on before it is for good"
      note="Pick a drawing, put it on a photo of your own arm at its real size, and take the stencil with you."
      actions={
        <ButtonLink href="/try-on" look="solid">
          Try one on
        </ButtonLink>
      }
    >
      <h2 className="flex items-baseline justify-between gap-4 border-b border-hair px-4 py-3 sm:px-6">
        <span className="text-xl font-semibold">New on the wall</span>
        <Link href="/flash" className="link text-sm">
          All of it
        </Link>
      </h2>
      <PlateWall designs={newest} pins={pins} signedIn={!!me} />
    </Page>
  );
}
