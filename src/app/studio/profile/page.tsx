import type { Metadata } from 'next';
import Link from 'next/link';
import { shopRoles } from '@/lib/labels';
import { db } from '@/server/db';
import { requireArtist } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Field } from '@/ui/field';
import { Page } from '@/ui/page';
import { SendForm } from '@/ui/send-form';
import { ArtistFields } from '../artist-fields';

export const metadata: Metadata = { title: 'Your artist page' };

export default async function Profile() {
  const me = await requireArtist('/studio/profile');
  const artist = await db.artist.findUniqueOrThrow({
    where: { id: me.artist.id },
    include: {
      memberships: {
        select: {
          role: true,
          acceptedAt: true,
          shop: { select: { id: true, name: true, slug: true, city: true } },
        },
        orderBy: { acceptedAt: { sort: 'asc', nulls: 'first' } },
      },
    },
  });

  return (
    <Page
      title="Your page"
      note="What people read before they write to you."
      actions={<ButtonLink href={`/artists/${artist.slug}`}>See it</ButtonLink>}
    >
      <div className="grid lg:grid-cols-[minmax(0,1fr)_24rem]">
        <SendForm
          to="/api/artist"
          method="PATCH"
          submit="Save"
          className="grid content-start gap-6 p-4 sm:p-6"
        >
          <ArtistFields artist={artist} />
          <Field
            label="Notice you need, in hours"
            hint="Nobody can ask for a time that is closer than this."
          >
            {(ids) => (
              <input
                {...ids}
                type="number"
                name="noticeHours"
                defaultValue={artist.noticeHours}
                min={0}
                max={720}
                required
                className="field sm:max-w-40"
              />
            )}
          </Field>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              name="takingBookings"
              defaultChecked={artist.takingBookings}
              className="size-5 accent-violet"
            />
            My books are open
          </label>
        </SendForm>
        <section
          aria-labelledby="shops"
          className="grid content-start gap-3 border-ink p-4 max-lg:border-t sm:p-6 lg:border-l"
        >
          <h2 id="shops" className="text-xl font-semibold">
            Where you work
          </h2>
          {artist.memberships.length === 0 && (
            <p>No shop yet. A shop can ask you to join by your username, @{me.username}.</p>
          )}
          <ul className="grid gap-3">
            {artist.memberships.map(({ role, acceptedAt, shop }) => (
              <li key={shop.id} className="border-t border-hair pt-3">
                <p>
                  <Link href={`/shops/${shop.slug}`} className="link">
                    {shop.name}
                  </Link>{' '}
                  in {shop.city}
                  {acceptedAt
                    ? `, ${shopRoles[role].toLowerCase()}`
                    : ` would like you on their team as ${shopRoles[role].toLowerCase()}.`}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {!acceptedAt && (
                    <SendForm
                      to={`/api/artist/shops/${shop.id}`}
                      method="PUT"
                      submit="Join them"
                      className=""
                    />
                  )}
                  <SendForm
                    to={`/api/artist/shops/${shop.id}`}
                    method="DELETE"
                    submit={acceptedAt ? 'Leave' : 'No thanks'}
                    look="line"
                    className=""
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Page>
  );
}
