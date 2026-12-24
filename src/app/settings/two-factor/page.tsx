import type { Metadata } from 'next';
import { requireViewer } from '@/server/viewer';
import { Page } from '@/ui/page';
import { RecoveryCodes, SetUp, TurnOff } from './steps';

export const metadata: Metadata = { title: 'Second step' };

export default async function TwoFactor() {
  const me = await requireViewer('/settings/two-factor');
  return (
    <Page
      narrow
      title="Second step"
      note="With this on, a mail link alone is not enough: signing in also takes a code from your phone."
    >
      <div className="grid gap-8 p-4 sm:p-6">
        {me.twoFactor === 'passed' ? (
          <>
            <p>It is on.</p>
            <RecoveryCodes />
            {me.isAdmin ? (
              <p className="text-soft">It has to stay on while you look after the site.</p>
            ) : (
              <TurnOff />
            )}
          </>
        ) : (
          <>
            {me.isAdmin && <p>Looking after the site takes a second step. Set it up to go on.</p>}
            <SetUp />
          </>
        )}
      </div>
    </Page>
  );
}
