import { viewer } from '@/server/viewer';
import { ButtonLink } from '@/ui/button';
import { Page } from '@/ui/page';

export default async function Home() {
  const me = await viewer();
  return (
    <Page title="Try it on before it is for good">
      <div className="p-4 sm:p-6">
        {me ? <p>Signed in as {me.username}.</p> : <ButtonLink href="/sign-in">Sign in</ButtonLink>}
      </div>
    </Page>
  );
}
