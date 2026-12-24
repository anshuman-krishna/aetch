import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { safeNext, withNext } from '@/lib/next-path';
import { env } from '@/server/env';
import { session } from '@/server/viewer';
import { Field } from '@/ui/field';
import { Page } from '@/ui/page';
import { SendForm } from '@/ui/send-form';
import { CarryOn } from './carry-on';
import { GoogleButton } from './google-button';

export const metadata: Metadata = { title: 'Sign in' };

const problems: Record<string, string> = {
  Verification: 'That link was already used or is too old. Ask for a new one.',
  AccessDenied: 'That account cannot sign in.',
};

type Search = { next?: string; sent?: string; error?: string };

export default async function SignIn({ searchParams }: { searchParams: Promise<Search> }) {
  const { next: asked, sent, error } = await searchParams;
  const next = safeNext(asked);
  const me = await session();
  if (me?.twoFactor === 'needed') redirect(withNext('/sign-in/code', next));
  if (me) redirect(me.username ? next : withNext('/welcome', next));

  const { SMTP_URL, GOOGLE_CLIENT_ID, NODE_ENV } = env();
  const dev = NODE_ENV === 'development';

  return (
    <Page narrow title="Sign in" note="No password. A new address makes a new account.">
      <div className="grid gap-6 p-4 sm:p-6">
        {error && (
          <p role="alert" className="border-l-4 border-red pl-3">
            {problems[error] ?? 'Signing in did not work. Try again.'}
          </p>
        )}
        {sent ? (
          <div role="status" className="max-w-prose">
            <CarryOn />
            <h2 className="text-xl font-semibold">Look in your mail</h2>
            <p className="mt-1">
              If the address is right, a link is on its way. It works once, for fifteen minutes.
              {dev && !SMTP_URL && ' No mail server is set up, so it was printed in the terminal.'}
            </p>
            <p className="mt-3">
              <Link href={withNext('/sign-in', next)} className="link">
                Use another address
              </Link>
            </p>
          </div>
        ) : (
          <>
            {(SMTP_URL || dev) && (
              <SendForm to="/api/sign-in" submit="Mail me a link" className="grid max-w-md gap-4">
                <input type="hidden" name="next" value={next} />
                <Field label="Mail address">
                  {(ids) => (
                    <input
                      {...ids}
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      className="field"
                    />
                  )}
                </Field>
              </SendForm>
            )}
            {GOOGLE_CLIENT_ID && <GoogleButton next={next} />}
          </>
        )}
        {dev && (
          <p className="border-t border-hair pt-4">
            Developing?{' '}
            <Link href={withNext('/sign-in/dev', next)} className="link">
              Walk in as somebody from the seed
            </Link>
          </p>
        )}
      </div>
    </Page>
  );
}
