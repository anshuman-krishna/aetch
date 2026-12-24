'use client';

import { Button } from '@/ui/button';
import { Page } from '@/ui/page';

export default function Broken({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Page narrow title="That broke" note="The fault is on our side.">
      <div className="grid justify-items-start gap-4 p-4 sm:p-6">
        <Button look="solid" onClick={reset}>
          Try again
        </Button>
        {error.digest && (
          <p className="text-soft">If it keeps happening, quote number {error.digest}.</p>
        )}
      </div>
    </Page>
  );
}
