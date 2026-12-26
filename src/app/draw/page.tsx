import type { Metadata } from 'next';
import Image from 'next/image';
import { ago } from '@/lib/dates';
import { nameOfDrawing } from '@/lib/drawing-words';
import { details, palettes, placements, styles } from '@/lib/labels';
import { pageNumber } from '@/lib/schemas';
import { canDraw, drawingsOf } from '@/server/drawings';
import { hasNews } from '@/server/notices';
import { requireViewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Field } from '@/ui/field';
import { Page } from '@/ui/page';
import { Seen } from '@/ui/seen';
import { Select } from '@/ui/select';
import { SendForm } from '@/ui/send-form';
import { SheetsNav } from '@/ui/sheets-nav';
import { Tabs } from '@/ui/tabs';

export const metadata: Metadata = {
  title: 'Describe it',
  description: 'Say what you have in mind and get a first drawing of it to try on.',
};

const instead = {
  PENDING: 'Being drawn. This takes a minute or two, and it shows up here by itself.',
  FAILED: 'This one did not work out. Try it again.',
  REFUSED: 'This was turned down. Say it in other words.',
};

interface Props {
  searchParams: Promise<{ cover?: string; page?: string }>;
}

export default async function Draw({ searchParams }: Props) {
  const asked = await searchParams;
  const cover = asked.cover !== undefined;
  const page = pageNumber.parse(asked.page);
  const me = await requireViewer(cover ? '/draw?cover' : '/draw');
  const { drawings, pages } = await drawingsOf(me.id, page);
  const works = canDraw();

  return (
    <Page
      title="Describe it"
      note="Say what you have in mind and get a first drawing of it. Try it on, then take it to an artist: it is something to talk about, and they will draw the real one."
      actions={<ButtonLink href="/try-on">Try something on</ButtonLink>}
    >
      {(await hasNews(me.id, '/draw')) && <Seen href="/draw" />}
      {works ? (
        <>
          <Tabs
            label="What for"
            tabs={[
              { label: 'On bare skin', href: '/draw', here: !cover },
              { label: 'Over an old one', href: '/draw?cover', here: cover },
            ]}
          />
          <SendForm
            key={String(cover)}
            to="/api/drawings"
            submit="Have it drawn"
            done="It is being drawn, have a look below."
            clear
            className="grid gap-5 border-b border-ink p-4 sm:p-6"
          >
            <div className="grid gap-5 md:grid-cols-2">
              {cover && (
                <Field
                  label="What is there now"
                  hint="How big, how dark, and which parts bother you most."
                >
                  {(ids) => (
                    <textarea
                      {...ids}
                      name="covers"
                      rows={4}
                      minLength={5}
                      maxLength={500}
                      required
                      className="field"
                    />
                  )}
                </Field>
              )}
              <Field
                label={cover ? 'What you want instead' : 'What it shows'}
                hint={cover ? 'Leave it empty to be surprised.' : undefined}
                className={cover ? undefined : 'md:col-span-2'}
              >
                {(ids) => (
                  <textarea
                    {...ids}
                    name="idea"
                    rows={4}
                    minLength={5}
                    maxLength={500}
                    required={!cover}
                    className="field"
                  />
                )}
              </Field>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Style">
                {(ids) => <Select {...ids} name="style" options={styles} none="Any" />}
              </Field>
              <Field label="Where on you">
                {(ids) => (
                  <Select {...ids} name="placement" options={placements} none="Not sure yet" />
                )}
              </Field>
              <Field label="Ink">
                {(ids) => <Select {...ids} name="palette" options={palettes} />}
              </Field>
              <Field label="How much detail">
                {(ids) => (
                  <Select {...ids} name="detail" options={details} defaultValue="MODERATE" />
                )}
              </Field>
            </div>
            <p className="text-sm text-soft">
              What you write goes to an image service, without your name. The drawings are yours
              alone until you show them to somebody.
            </p>
          </SendForm>
        </>
      ) : (
        <p className="border-b border-ink px-4 py-8 text-lg sm:px-6">
          Nobody draws here right now: this site has no image service set up.
        </p>
      )}
      {drawings.length === 0 && works && (
        <p className="px-4 py-16 text-lg sm:px-6">What you have drawn ends up here.</p>
      )}
      <div className="overflow-hidden">
        <ul
          aria-label="Your drawings"
          className="-mr-px -mb-px grid grid-cols-2 empty:hidden md:grid-cols-3 xl:grid-cols-4"
        >
          {drawings.map((drawing) => {
            const { id, status, imageKey, style, placement, palette, createdAt } = drawing;
            const name = nameOfDrawing(drawing);
            return (
              <li key={id} className="grid grid-rows-[auto_1fr] border-r border-b border-hair">
                {imageKey ? (
                  <a
                    href={`/files/${imageKey}/full`}
                    className="relative block aspect-square bg-plate outline-offset-[-3px]"
                  >
                    <Image
                      src={`/files/${imageKey}`}
                      alt={name}
                      fill
                      sizes="(min-width: 80rem) 21rem, (min-width: 48rem) 33vw, 50vw"
                      className="object-contain p-3 mix-blend-multiply"
                    />
                  </a>
                ) : (
                  <p
                    role={status === 'PENDING' ? 'status' : undefined}
                    className="grid aspect-square place-items-center bg-wall p-4 text-center text-soft"
                  >
                    {instead[status === 'READY' ? 'FAILED' : status]}
                  </p>
                )}
                <div className="grid content-between gap-2 border-t border-hair px-3 py-2">
                  <div>
                    <p className="line-clamp-3 leading-tight font-semibold">{name}</p>
                    <p className="text-sm text-soft">
                      {[
                        style && styles[style],
                        placement && placements[placement].toLowerCase(),
                        palettes[palette].toLowerCase(),
                      ]
                        .filter(Boolean)
                        .join(', ')}
                      , {ago(createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {imageKey && <ButtonLink href={`/try-on?drawing=${id}`}>Try it on</ButtonLink>}
                    <SendForm
                      to={`/api/drawings/${id}`}
                      method="DELETE"
                      submit="Throw it away"
                      look="line"
                      className=""
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <SheetsNav page={page} pages={pages} href={(n) => `/draw?page=${n}`} />
    </Page>
  );
}
