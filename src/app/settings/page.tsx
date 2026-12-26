import type { Metadata } from 'next';
import Link from 'next/link';
import { nameOf } from '@/lib/people';
import { db } from '@/server/db';
import { requireViewer } from '@/server/viewer';
import { Avatar } from '@/ui/avatar';
import { LetIn } from '@/ui/block';
import { Field } from '@/ui/field';
import { Page } from '@/ui/page';
import { PictureInput } from '@/ui/picture-input';
import { SendForm } from '@/ui/send-form';
import { StylePicker } from '@/ui/style-picker';

export const metadata: Metadata = { title: 'Settings' };

export default async function Settings() {
  const me = await requireViewer('/settings');
  const [user, others, shut] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: me.id }, select: { bio: true, taste: true } }),
    db.session.count({
      where: { userId: me.id, id: { not: me.sessionId }, expires: { gt: new Date() } },
    }),
    db.block.findMany({
      where: { byId: me.id },
      orderBy: { createdAt: 'desc' },
      select: { on: { select: { name: true, username: true, image: true } } },
    }),
  ]);

  return (
    <Page narrow title="Settings">
      <section aria-labelledby="you" className="border-b border-ink p-4 sm:p-6">
        <h2 id="you" className="mb-4 text-xl font-semibold">
          You
        </h2>
        <SendForm to="/api/me" method="PATCH" submit="Save">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Name">
              {(ids) => (
                <input
                  {...ids}
                  name="name"
                  defaultValue={me.name ?? ''}
                  required
                  maxLength={80}
                  className="field"
                />
              )}
            </Field>
            <Field label="Username">
              {(ids) => (
                <input
                  {...ids}
                  name="username"
                  defaultValue={me.username ?? ''}
                  required
                  minLength={3}
                  maxLength={30}
                  autoCapitalize="none"
                  spellCheck={false}
                  className="field"
                />
              )}
            </Field>
          </div>
          <Field label="About you">
            {(ids) => (
              <textarea
                {...ids}
                name="bio"
                defaultValue={user.bio ?? ''}
                rows={3}
                maxLength={500}
                className="field"
              />
            )}
          </Field>
          <StylePicker name="taste" legend="Styles you like" picked={user.taste} />
        </SendForm>
      </section>
      <section aria-labelledby="picture" className="border-b border-ink p-4 sm:p-6">
        <h2 id="picture" className="mb-4 text-xl font-semibold">
          Your picture
        </h2>
        <div className="flex flex-wrap items-end gap-6">
          {me.image && (
            <>
              <Avatar name={me.name ?? ''} image={me.image} className="size-32" />
              <SendForm
                to="/api/me/picture"
                method="DELETE"
                submit="Remove"
                look="line"
                done="gone"
              />
            </>
          )}
          <SendForm
            to="/api/me/picture"
            method="PUT"
            files
            clear
            submit={me.image ? 'Use this instead' : 'Use this'}
            className="flex flex-wrap items-end gap-4"
          >
            <PictureInput
              square
              label={me.image ? 'Another one' : 'A square works best'}
              required
            />
          </SendForm>
        </div>
      </section>
      <section aria-labelledby="safety" className="grid gap-5 p-4 sm:p-6">
        <h2 id="safety" className="text-xl font-semibold">
          Signing in
        </h2>
        <p>
          You sign in with <strong>{me.email}</strong>. A second step by phone is{' '}
          {me.twoFactor === 'passed' ? 'on' : 'off'}.{' '}
          <Link href="/settings/two-factor" className="link">
            {me.twoFactor === 'passed' ? 'Change that' : 'Turn it on'}
          </Link>
        </p>
        {others > 0 ? (
          <SendForm
            to="/api/me/sessions"
            method="DELETE"
            submit="Sign out everywhere else"
            look="line"
            done="done"
          >
            <p>
              You are also signed in on {others} other {others === 1 ? 'device' : 'devices'}.
            </p>
          </SendForm>
        ) : (
          <p className="text-soft">This is the only place you are signed in.</p>
        )}
      </section>
      {shut.length > 0 && (
        <section aria-labelledby="shut" className="border-t border-ink p-4 sm:p-6">
          <h2 id="shut" className="text-xl font-semibold">
            Who you do not want to hear from
          </h2>
          <ul className="mt-3 divide-y divide-hair">
            {shut.map(({ on }) => (
              <li key={on.username} className="flex flex-wrap items-center gap-3 py-2">
                <Avatar name={nameOf(on)} image={on.image} />
                <Link href={`/people/${on.username}`} className="link mr-auto">
                  {nameOf(on)}
                </Link>
                <LetIn username={on.username!} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="leaving" className="border-t border-ink p-4 sm:p-6">
        <h2 id="leaving" className="text-xl font-semibold">
          Leaving
        </h2>
        <p className="mt-2">
          <Link href="/notes/what-we-keep" className="link">
            What we keep about you
          </Link>
        </p>
        <details className="mt-3">
          <summary className="cursor-pointer text-red underline underline-offset-4">
            Delete your account
          </summary>
          <SendForm
            to="/api/me"
            method="DELETE"
            submit="Delete it for good"
            look="red"
            className="mt-4 grid gap-5"
          >
            <p className="max-w-prose">
              Everything goes: what you put up and said, your pictures, messages and pins
              {me.artist && ', your flash and your artist page'}
              {me.shop && ', the page of your shop'}. Bookings still ahead are called off, and the
              other side hears about it. Artists keep the day and the price of what is over, without
              your name on it, and if a moderator ever had to step in, their log keeps that. Nobody
              can bring any of it back.
            </p>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={`Type ${me.username} to go on`}>
                {(ids) => (
                  <input
                    {...ids}
                    name="username"
                    required
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="field"
                  />
                )}
              </Field>
              {me.twoFactor === 'passed' && (
                <Field label="A code from your phone">
                  {(ids) => (
                    <input
                      {...ids}
                      name="code"
                      required
                      autoComplete="one-time-code"
                      className="field"
                    />
                  )}
                </Field>
              )}
            </div>
          </SendForm>
        </details>
      </section>
    </Page>
  );
}
