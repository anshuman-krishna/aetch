'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';

/**
 * Keeps the page up to date: when the server says there is something this page was not made with,
 * it is made again. A tab in the background holds no connection and catches up when it comes back.
 */
export function Live({ mark }: { mark: string }) {
  const router = useRouter();
  const shown = useRef(mark);
  useEffect(() => {
    shown.current = mark;
  }, [mark]);

  useEffect(() => {
    let source: EventSource | undefined;
    let retry: ReturnType<typeof setTimeout>;
    const stop = () => {
      clearTimeout(retry);
      source?.close();
    };
    const start = () => {
      stop();
      if (document.hidden) return;
      const opened = (source = new EventSource('/api/live'));
      opened.onmessage = ({ data }) => {
        if (data !== shown.current) router.refresh();
      };
      // a dropped line it picks up again by itself, but not after an answer that was an error
      opened.onerror = () => {
        if (opened.readyState === EventSource.CLOSED) retry = setTimeout(start, 30_000);
      };
    };
    start();
    document.addEventListener('visibilitychange', start);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', start);
    };
  }, [router]);

  return null;
}
