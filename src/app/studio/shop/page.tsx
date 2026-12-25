import type { Metadata } from 'next';
import { shopRoles } from '@/lib/labels';
import { db } from '@/server/db';
import { requireShop } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Field } from '@/ui/field';
import { Page } from '@/ui/page';
import { Select } from '@/ui/select';
import { SendForm } from '@/ui/send-form';
import { ShopFields } from '../shop-fields';
import { Team } from './team';

export const metadata: Metadata = { title: 'Your shop' };

export default async function StudioShop() {
  const me = await requireShop('/studio/shop');
  const { members, ...shop } = await db.shop.findUniqueOrThrow({
    where: { id: me.shop.id },
    include: {
      members: {
        select: {
          role: true,
          acceptedAt: true,
          artist: { select: { id: true, name: true, slug: true } },
        },
        orderBy: { acceptedAt: { sort: 'asc', nulls: 'last' } },
      },
    },
  });

  return (
    <Page
      title={shop.name}
      note="The page for your shop and the people in it."
      actions={<ButtonLink href={`/shops/${shop.slug}`}>See it</ButtonLink>}
    >
      <div className="grid lg:grid-cols-[minmax(0,1fr)_28rem]">
        <SendForm
          to="/api/shop"
          method="PATCH"
          submit="Save"
          className="grid content-start gap-6 p-4 sm:p-6"
        >
          <ShopFields shop={shop} />
        </SendForm>
        <section
          aria-labelledby="team"
          className="grid content-start gap-5 border-ink p-4 max-lg:border-t sm:p-6 lg:border-l"
        >
          <h2 id="team" className="text-xl font-semibold">
            Who works here
          </h2>
          <Team
            members={members.map(({ artist, role, acceptedAt }) => ({
              ...artist,
              role,
              waiting: !acceptedAt,
            }))}
          />
          <SendForm
            to="/api/shop/team"
            submit="Ask them"
            done="Asked. They show up once they say yes."
            clear
            className="grid gap-4 border-t border-hair pt-5"
          >
            <div className="grid grid-cols-2 gap-3">
              <Field label="Username of an artist">
                {(ids) => (
                  <input
                    {...ids}
                    name="artist"
                    required
                    maxLength={80}
                    autoCapitalize="none"
                    spellCheck={false}
                    className="field"
                  />
                )}
              </Field>
              <Field label="They are a">
                {(ids) => <Select {...ids} name="role" options={shopRoles} />}
              </Field>
            </div>
          </SendForm>
        </section>
      </div>
    </Page>
  );
}
