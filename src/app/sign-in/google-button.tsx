'use client';

import { send } from '@/lib/api';
import { Button } from '@/ui/button';
import { useSend } from '@/ui/use-send';

export function GoogleButton({ next }: { next: string }) {
  const { busy, error, run } = useSend();
  const go = async () => {
    const result = await run(() => send<{ url: string }>('/api/sign-in/google', { next }));
    if (result) window.location.assign(result.answer.url);
  };
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button onClick={go} disabled={busy}>
        Continue with Google
      </Button>
      <p role="status" className="text-red">
        {error}
      </p>
    </div>
  );
}
