import type { Metadata } from 'next';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { db } from '@/server/db';
import { requireArtist } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';
import { SendForm } from '@/ui/send-form';
import { DesignFields } from '../design-fields';

export const metadata: Metadata = { title: 'Edit a drawing' };

export default async function EditDesign({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireArtist(`/studio/flash/${id}`);
  const design = await db.design.findFirst({ where: { id, artistId: me.artist.id } });
  if (!design) notFound();

  return (
    <Page
      narrow
      title={design.title}
      note={<span className="caps">No. {design.number}</span>}
      actions={<ButtonLink href={`/flash/${design.slug}`}>See it on the wall</ButtonLink>}
    >
      <div className="border-b border-ink bg-plate p-6">
        <Image
          src={`/files/${design.imageKey}`}
          alt={design.title}
          width={design.width}
          height={design.height}
          sizes="24rem"
          className="mx-auto max-h-72 w-auto object-contain mix-blend-multiply"
        />
      </div>
      <SendForm
        to={`/api/designs/${id}`}
        method="PATCH"
        submit="Save"
        className="grid gap-6 p-4 sm:p-6"
      >
        <DesignFields design={design} />
      </SendForm>
      <div className="border-t border-ink p-4 sm:p-6">
        <SendForm to={`/api/designs/${id}`} method="DELETE" submit="Take it down" look="red">
          <p>Taking it down removes it from the wall and from everybody&apos;s pins and sheets.</p>
        </SendForm>
      </div>
    </Page>
  );
}
