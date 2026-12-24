import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { db } from '@/server/db';
import { onTheWall, pinnedBy, plateFields } from '@/server/flash';
import { viewer } from '@/server/viewer';
import { Field } from '@/ui/field';
import { Page } from '@/ui/page';
import { PlateWall } from '@/ui/plate';
import { SendForm } from '@/ui/send-form';

interface Props {
  params: Promise<{ id: string }>;
}

const find = cache(async (id: string) => {
  const me = await viewer();
  return db.sheet.findFirst({
    // somebody else's private sheet does not exist as far as you can tell
    where: {
      id,
      OR: [{ isPublic: true, owner: { suspendedAt: null } }, { ownerId: me?.id ?? '' }],
    },
    include: {
      owner: { select: { id: true, name: true, username: true } },
      items: {
        where: { design: onTheWall },
        select: { design: { select: plateFields } },
        orderBy: { createdAt: 'desc' },
      },
    },
  });
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await find((await params).id))?.title ?? 'Nothing here' };
}

export default async function SheetPage({ params }: Props) {
  const [sheet, me] = await Promise.all([params.then(({ id }) => find(id)), viewer()]);
  if (!sheet) notFound();
  const designs = sheet.items.map(({ design }) => design);
  const own = sheet.owner.id === me?.id;

  return (
    <Page title={sheet.title} note={sheet.note || (!own && `Put together by ${sheet.owner.name}`)}>
      {designs.length ? (
        <PlateWall designs={designs} pins={await pinnedBy(me, designs)} signedIn={!!me} />
      ) : (
        <p className="px-4 py-16 text-lg sm:px-6">Nothing on this sheet yet.</p>
      )}
      {own && (
        <section
          aria-labelledby="edit"
          className="grid gap-8 border-t border-ink p-4 sm:p-6 md:grid-cols-[1fr_auto]"
        >
          <div className="max-w-xl">
            <h2 id="edit" className="mb-4 text-xl font-semibold">
              This sheet
            </h2>
            <SendForm to={`/api/sheets/${sheet.id}`} method="PATCH" submit="Save">
              <Field label="Name">
                {(ids) => (
                  <input
                    {...ids}
                    name="title"
                    defaultValue={sheet.title}
                    required
                    maxLength={60}
                    className="field"
                  />
                )}
              </Field>
              <Field label="Note">
                {(ids) => (
                  <input
                    {...ids}
                    name="note"
                    defaultValue={sheet.note ?? ''}
                    maxLength={300}
                    className="field"
                  />
                )}
              </Field>
              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  name="isPublic"
                  defaultChecked={sheet.isPublic}
                  className="size-4 accent-violet"
                />
                Anybody with the link can see it
              </label>
            </SendForm>
          </div>
          <SendForm
            to={`/api/sheets/${sheet.id}`}
            method="DELETE"
            submit="Throw the sheet away"
            look="red"
          />
        </section>
      )}
    </Page>
  );
}
