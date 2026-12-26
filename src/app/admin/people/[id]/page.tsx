import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sayDay } from '@/lib/dates';
import { nameOf } from '@/lib/people';
import { byId } from '@/lib/schemas';
import { db } from '@/server/db';
import { requireAdmin } from '@/server/viewer';
import { Field } from '@/ui/field';
import { SendForm } from '@/ui/send-form';
import { Desk, Entries } from '../../desk';

export const metadata: Metadata = { title: 'Somebody' };

export default async function Somebody({ params }: { params: Promise<{ id: string }> }) {
  const { id } = byId.safeParse(await params).data ?? notFound();
  await requireAdmin(`/admin/people/${id}`);
  const person = await db.user.findUnique({
    where: { id },
    include: {
      artist: true,
      shop: true,
      _count: { select: { posts: true, comments: true, bookings: true, reports: true } },
    },
  });
  if (!person) notFound();
  const { artist, shop, _count: counts } = person;
  const entries = await db.auditEntry.findMany({
    where: { targetId: { in: [id, artist?.id, shop?.id].filter((one) => one !== undefined) } },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });

  const facts: [string, React.ReactNode][] = [
    [
      'Username',
      person.username && (
        <Link href={`/people/${person.username}`} className="link">
          @{person.username}
        </Link>
      ),
    ],
    ['Mail', person.email],
    ['Since', sayDay(person.createdAt, 'UTC')],
    [
      'Artist',
      artist && (
        <Link href={`/artists/${artist.slug}`} className="link">
          {artist.name}
        </Link>
      ),
    ],
    [
      'Shop',
      shop && (
        <Link href={`/shops/${shop.slug}`} className="link">
          {shop.name}
        </Link>
      ),
    ],
    [
      'So far',
      `${counts.posts} posts, ${counts.comments} comments, ${counts.bookings} bookings, ${counts.reports} reports made`,
    ],
    ['Two-factor', person.totpEnabledAt ? 'on' : 'off'],
  ];
  const checks: [string, string, boolean][] = [
    [
      'suspended',
      'Suspended: signed out, off every page, bookings ahead called off',
      !!person.suspendedAt,
    ],
    ...(artist
      ? [
          ['artist', 'We have checked the artist page', artist.verified] as [
            string,
            string,
            boolean,
          ],
        ]
      : []),
    ...(shop
      ? [['shop', 'We have checked the shop', shop.verified] as [string, string, boolean]]
      : []),
  ];

  return (
    <Desk
      here="/admin/people"
      title={nameOf(person)}
      note={person.suspendedAt && `Suspended since ${sayDay(person.suspendedAt, 'UTC')}.`}
    >
      <div className="grid lg:grid-cols-2">
        <dl className="px-4 py-2 sm:px-6">
          {facts.map(
            ([what, value]) =>
              value && (
                <div key={what} className="flex gap-4 border-b border-hair py-2.5 last:border-0">
                  <dt className="caps w-24 shrink-0 pt-1 text-soft">{what}</dt>
                  <dd className="min-w-0 break-words">{value}</dd>
                </div>
              ),
          )}
        </dl>
        <div className="border-ink p-4 max-lg:border-t sm:p-6 lg:border-l">
          {person.isAdmin ? (
            <p>Admins look after each other. Nothing can be changed about them from here.</p>
          ) : (
            <SendForm to={`/api/admin/people/${id}`} method="PATCH" submit="Save">
              {checks.map(([name, label, on]) => (
                <label key={name} className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    name={name}
                    defaultChecked={on}
                    className="mt-0.5 size-5 shrink-0 accent-violet"
                  />
                  {label}
                </label>
              ))}
              <Field label="Why" hint="Only the log keeps this.">
                {(ids) => <input {...ids} name="note" maxLength={500} className="field" />}
              </Field>
            </SendForm>
          )}
        </div>
      </div>
      {entries.length > 0 && (
        <section aria-labelledby="log" className="border-t border-ink">
          <h2 id="log" className="border-b border-hair px-4 py-3 text-xl font-semibold sm:px-6">
            In the log
          </h2>
          <Entries entries={entries} />
        </section>
      )}
    </Desk>
  );
}
