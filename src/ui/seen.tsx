'use client';

import { useEffect } from 'react';
import { send } from '@/lib/api';

/** Put on a page when there are notices about it that nobody has looked at yet. */
export function Seen({ href }: { href?: string }) {
  useEffect(() => {
    send('/api/notices/seen', { href }).catch(() => {
      // they stay on the bell, and go the next time
    });
  }, [href]);
  return null;
}
