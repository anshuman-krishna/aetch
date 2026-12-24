'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** The link in the mail opens another tab. Whoever comes back to this one is let through. */
export function CarryOn() {
  const router = useRouter();
  useEffect(() => {
    const look = () => document.visibilityState === 'visible' && router.refresh();
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, [router]);
  return null;
}
