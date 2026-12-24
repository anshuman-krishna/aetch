import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { slugify } from '@/lib/slug';
import { safeNext, withNext } from '@/lib/next-path';
import { session } from '@/server/viewer';
import { Field } from '@/ui/field';
import { Page } from '@/ui/page';
import { SendForm } from '@/ui/send-form';
import { StylePicker } from '@/ui/style-picker';

export const metadata: Metadata = { title: 'Welcome' };

export default async function Welcome({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  const me = await session();
  if (!me) redirect(withNext('/sign-in', next));
  if (me.twoFactor === 'needed') redirect(withNext('/sign-in/code', next));
  if (me.username) redirect(next);

  return (
    <Page narrow title="Welcome" note="Two names and a bit of taste, then you are in.">
      <SendForm to="/api/me" method="PATCH" submit="Come in" className="grid gap-6 p-4 sm:p-6">
        <input type="hidden" name="next" value={next === '/' ? '/?new' : next} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Your name" hint="What an artist will call you.">
            {(ids) => (
              <input
                {...ids}
                name="name"
                defaultValue={me.name ?? ''}
                required
                maxLength={80}
                autoComplete="name"
                className="field"
              />
            )}
          </Field>
          <Field label="Username" hint="Letters, numbers, - and _. You can change it later.">
            {(ids) => (
              <input
                {...ids}
                name="username"
                defaultValue={slugify(me.name ?? '').slice(0, 30)}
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
        <StylePicker name="taste" legend="Which styles do you like?" />
      </SendForm>
    </Page>
  );
}
