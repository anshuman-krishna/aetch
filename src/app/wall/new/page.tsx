import type { Metadata } from 'next';
import { db } from '@/server/db';
import { onTheWall } from '@/server/flash';
import { requireViewer } from '@/server/viewer';
import { Field } from '@/ui/field';
import { Page } from '@/ui/page';
import { PictureInput } from '@/ui/picture-input';
import { Select } from '@/ui/select';
import { SendForm } from '@/ui/send-form';

export const metadata: Metadata = { title: 'Put something up' };

const fields = { slug: true, number: true, title: true, artist: { select: { name: true } } };

export default async function NewPost({
  searchParams,
}: {
  searchParams: Promise<{ design?: string }>;
}) {
  const { design: slug } = await searchParams;
  const me = await requireViewer(slug ? `/wall/new?design=${slug}` : '/wall/new');
  const [asked, own] = await Promise.all([
    slug ? db.design.findFirst({ where: { slug, ...onTheWall }, select: fields }) : null,
    me.artist
      ? db.design.findMany({
          where: { artistId: me.artist.id },
          select: fields,
          orderBy: { number: 'desc' },
          take: 200,
        })
      : [],
  ]);
  const drawings = [
    ...(asked && !own.some((one) => one.slug === asked.slug) ? [asked] : []),
    ...own,
  ];

  return (
    <Page narrow title="Put something up" note="Everybody can see what hangs on the wall.">
      <SendForm to="/api/posts" files submit="Put it up" className="grid gap-6 p-4 sm:p-6">
        <PictureInput
          label="Picture"
          hint="A jpeg, png, webp or avif of up to 15 MB. Where and when it was taken is removed."
        />
        <Field
          label="What the picture shows"
          hint="Read out to people who cannot see it. “A black moth on a forearm, two weeks old.”"
        >
          {(ids) => <input {...ids} name="alt" maxLength={200} className="field" />}
        </Field>
        <Field label="A few words">
          {(ids) => (
            <textarea {...ids} name="caption" rows={5} maxLength={2000} className="field" />
          )}
        </Field>
        {drawings.length > 0 && (
          <Field label="Which drawing it is">
            {(ids) => (
              <Select
                {...ids}
                name="design"
                defaultValue={asked?.slug}
                none="None of these"
                options={Object.fromEntries(
                  drawings.map(({ slug: value, number, title, artist }) => [
                    value,
                    `No. ${number}, ${title}, by ${artist.name}`,
                  ]),
                )}
              />
            )}
          </Field>
        )}
        <Field label="Tags" hint="With spaces between them, ten at most.">
          {(ids) => (
            <input
              {...ids}
              name="tags"
              maxLength={300}
              placeholder="#healed #forearm"
              className="field"
            />
          )}
        </Field>
      </SendForm>
    </Page>
  );
}
