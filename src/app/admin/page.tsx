import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ago } from '@/lib/dates';
import { nameOf } from '@/lib/people';
import { db } from '@/server/db';
import { waitingReports } from '@/server/moderation';
import { requireAdmin } from '@/server/viewer';
import { Field } from '@/ui/field';
import { SendForm } from '@/ui/send-form';
import { Words } from '@/ui/words';
import { Desk } from './desk';

export const metadata: Metadata = { title: 'The desk' };

export default async function Reported() {
  await requireAdmin('/admin');
  const [reports, people, artists, shops, drawings, posts, bookings] = await Promise.all([
    waitingReports(),
    db.user.count(),
    db.artist.count(),
    db.shop.count(),
    db.design.count(),
    db.post.count(),
    db.booking.count(),
  ]);

  return (
    <Desk
      here="/admin"
      note={
        reports.length
          ? `${reports.length === 1 ? 'One thing' : `${reports.length} things`} to look at.`
          : 'Nothing has been reported.'
      }
    >
      <dl className="flex flex-wrap gap-x-8 gap-y-2 border-b border-ink px-4 py-3 sm:px-6">
        {Object.entries({ people, artists, shops, drawings, posts, bookings }).map(
          ([what, count]) => (
            <div key={what} className="flex flex-row-reverse items-baseline gap-2">
              <dt className="text-soft">{what}</dt>
              <dd className="text-xl font-semibold tabular-nums">{count}</dd>
            </div>
          ),
        )}
      </dl>
      <ul className="divide-y divide-ink">
        {reports.map(({ target, id, said, thing }) => (
          <li
            key={`${target} ${id}`}
            className="grid gap-6 p-4 sm:p-6 md:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_20rem]"
          >
            <div className="flex items-start gap-4">
              {thing?.imageKey && (
                <Image
                  src={`/files/${thing.imageKey}`}
                  alt=""
                  width={128}
                  height={128}
                  className="size-32 shrink-0 bg-plate object-contain"
                />
              )}
              <div className="min-w-0">
                {thing ? (
                  <p>
                    <Link href={thing.href} className="link font-semibold">
                      {thing.what}
                    </Link>
                    {target !== 'PERSON' && ' by '}
                    {target !== 'PERSON' && nameOf(thing.owner)}
                    {', '}
                    <Link href={`/admin/people/${thing.owner.id}`} className="link">
                      their account
                    </Link>
                  </p>
                ) : (
                  <p>Something that is gone already.</p>
                )}
                {thing?.text && <Words className="mt-2 line-clamp-6">{thing.text}</Words>}
              </div>
            </div>
            <ul aria-label="What people say about it" className="grid content-start gap-3">
              {said.map(({ id: key, reason, reporter, createdAt }) => (
                <li key={key} className="border-l-2 border-ink pl-3">
                  <Words>{reason}</Words>
                  <p className="text-sm text-soft">
                    {nameOf(reporter)}, {ago(createdAt)}
                  </p>
                </li>
              ))}
            </ul>
            <SendForm
              to="/api/admin/verdicts"
              submit="Decide"
              className="grid content-start gap-4 max-lg:md:col-span-2"
            >
              <input type="hidden" name="target" value={target} />
              <input type="hidden" name="id" value={id} />
              <fieldset className="grid gap-1.5">
                <legend className="caps mb-1.5">What happens</legend>
                {[
                  ['LEAVE', thing ? 'It stays' : 'Put it away'],
                  thing?.remove && ['REMOVE', 'It comes down'],
                  thing &&
                    !thing.owner.isAdmin && [
                      'SUSPEND',
                      thing.remove ? 'It comes down and they are out' : 'They are out',
                    ],
                ].map(
                  (option) =>
                    option && (
                      <label key={option[0]} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="verdict"
                          value={option[0]}
                          required
                          className="size-5 accent-violet"
                        />
                        {option[1]}
                      </label>
                    ),
                )}
              </fieldset>
              <Field
                label="Why"
                hint="Kept in the log, and told to them when something comes down."
              >
                {(ids) => (
                  <textarea {...ids} name="note" rows={2} maxLength={500} className="field" />
                )}
              </Field>
            </SendForm>
          </li>
        ))}
      </ul>
    </Desk>
  );
}
