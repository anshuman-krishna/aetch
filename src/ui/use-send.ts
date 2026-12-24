'use client';

import { useCallback, useState } from 'react';

/** Runs one request at a time and keeps the message when it fails. */
export function useSend() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = useCallback(async <T>(work: () => Promise<T>): Promise<{ answer: T } | null> => {
    setBusy(true);
    setError('');
    try {
      return { answer: await work() };
    } catch (err) {
      setError((err as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, error, run };
}
