'use client';

import clsx from 'clsx';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '@/lib/api';
import { Icon } from './icons';

interface Props {
  designId: string;
  title: string;
  count: number;
  pinned: boolean;
  signedIn: boolean;
  wide?: boolean;
}

export function PinButton({ designId, title, count, pinned, signedIn, wide }: Props) {
  const router = useRouter();
  const path = usePathname();
  const [now, setNow] = useState({ pinned, count });
  const [error, setError] = useState('');

  async function toggle() {
    if (!signedIn) return router.push(`/sign-in?next=${encodeURIComponent(path)}`);
    const before = now;
    setError('');
    setNow({ pinned: !before.pinned, count: before.count + (before.pinned ? -1 : 1) });
    try {
      const { pinCount } = await send<{ pinCount: number }>(
        `/api/designs/${designId}/pin`,
        undefined,
        before.pinned ? 'DELETE' : 'PUT',
      );
      setNow({ pinned: !before.pinned, count: pinCount });
    } catch (err) {
      setNow(before);
      setError((err as Error).message);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={now.pinned}
      title={error || undefined}
      className={clsx(
        'inline-flex shrink-0 items-center gap-1 tabular-nums hover:text-violet',
        wide ? 'min-h-11 border border-ink px-4 font-semibold hover:border-violet' : 'p-1 text-sm',
        now.pinned && 'text-violet',
        error && 'text-red',
      )}
    >
      <Icon name="pin" className={clsx('size-5', now.pinned && 'fill-current')} />
      {wide ? now.pinned ? 'Pinned' : 'Pin it' : <span className="sr-only">Pin {title},</span>}
      <span className={clsx(wide && 'text-soft')}>{now.count}</span>
    </button>
  );
}
