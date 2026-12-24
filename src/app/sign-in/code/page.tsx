import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { safeNext, withNext } from '@/lib/next-path';
import { session } from '@/server/viewer';
import { Field } from '@/ui/field';
import { Page } from '@/ui/page';
import { SendForm } from '@/ui/send-form';

export const metadata: Metadata = { title: 'Your code' };

export default async function Code({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const me = await session();
  if (!me) redirect(withNext('/sign-in', next));
  if (me.twoFactor !== 'needed') redirect(next);
  return (
    <Page narrow title="Your code" note={`Signing in as ${me.email}`}>
      <SendForm to="/api/sign-in/code" submit="Go on" className="grid max-w-md gap-4 p-4 sm:p-6">
        <input type="hidden" name="next" value={next} />
        <Field
          label="Code from your authenticator app"
          hint="Phone gone? One of your recovery codes works here too."
        >
          {(ids) => (
            <input
              {...ids}
              name="code"
              required
              autoFocus
              autoComplete="one-time-code"
              spellCheck={false}
              className="field text-xl tracking-widest"
            />
          )}
        </Field>
      </SendForm>
    </Page>
  );
}
