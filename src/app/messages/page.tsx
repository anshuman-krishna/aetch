import type { Metadata } from 'next';
import { db } from '@/server/db';
import { requireViewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';

export const metadata: Metadata = { title: 'Messages' };

export default async function NoThread() {
  const me = await requireViewer('/messages');
  const any = await db.message.findFirst({
    where: { conversation: { members: { some: { userId: me.id } } } },
    select: { id: true },
  });
  if (any) return <p className="p-6 text-soft max-md:hidden">Pick somebody on the left.</p>;
  return (
    <div className="grid justify-items-start gap-4 px-4 py-16 sm:px-6">
      <p className="max-w-prose text-lg">
        Nothing here yet. Every artist has a “Write to them” button on their page, and asking costs
        nothing.
      </p>
      <ButtonLink href="/artists">Find an artist</ButtonLink>
    </div>
  );
}
