import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Button } from '@/ui/button';
import { Page } from '@/ui/page';

export const metadata: Metadata = { title: 'Sign in', referrer: 'no-referrer' };

type Search = { email?: string; token?: string; callbackUrl?: string };

/** The mailed link lands here, so that only a person pressing the button uses it up. */
export default async function Open({ searchParams }: { searchParams: Promise<Search> }) {
  const { email, token, callbackUrl = '/' } = await searchParams;
  if (!email || !token) redirect('/sign-in');
  return (
    <Page narrow title="Come in">
      <form action="/api/auth/callback/email" className="grid justify-items-start gap-4 p-4 sm:p-6">
        <p>
          You are about to sign in as <strong className="break-all">{email}</strong>. If that is not
          your address, close this page.
        </p>
        <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="email" value={email} />
        <Button type="submit" look="solid">
          Sign in
        </Button>
      </form>
    </Page>
  );
}
