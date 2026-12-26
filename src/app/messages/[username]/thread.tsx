'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Fragment,
  startTransition,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { send } from '@/lib/api';
import { sayDay, sayTime } from '@/lib/dates';
import { Button } from '@/ui/button';
import { useZone } from '@/ui/when';
import { Words } from '@/ui/words';

interface Message {
  id: string;
  body: string;
  createdAt: Date;
  mine: boolean;
}

interface Props {
  username: string;
  name: string;
  messages: Message[];
  unread: boolean;
  /** where the messages before these are */
  earlier?: string;
  /** these are not the latest ones */
  old: boolean;
  /** why nothing can be written here, instead of the field for it */
  closed?: ReactNode;
}

export function Thread({ username, name, messages, unread, earlier, old, closed }: Props) {
  const router = useRouter();
  const zone = useZone() ?? 'UTC';
  const [shown, add] = useOptimistic(messages, (all, body: string) => [
    ...all,
    { id: `sending ${all.length}`, body, createdAt: new Date(), mine: true },
  ]);
  const [error, setError] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const latest = messages.at(-1)?.id;
  const to = `/api/messages/${username}`;

  useEffect(() => {
    if (unread)
      send(`${to}/read`, { upTo: latest }).catch(() => {
        // it stays unread, which is no reason to disturb anybody
      });
  }, [unread, to, latest]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const body = field.current!.value.trim();
    if (!body) return;
    field.current!.value = '';
    setError('');
    startTransition(async () => {
      add(body);
      try {
        await send(to, { body });
        router.refresh();
      } catch (err) {
        setError((err as Error).message);
        // what they wrote comes back, in front of anything typed since
        field.current!.value = [body, field.current!.value].filter(Boolean).join('\n');
      }
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // with a keyboard on glass, return is how you get a new line
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    if (!matchMedia('(pointer: fine)').matches) return;
    event.preventDefault();
    event.currentTarget.form!.requestSubmit();
  }

  return (
    <div className="grid grid-rows-[1fr_auto]">
      {/* upside down, so the browser itself keeps the end in view while the thread grows */}
      <div className="flex max-h-[60vh] min-h-72 flex-col-reverse overflow-y-auto" tabIndex={0}>
        <div role="log" aria-label={`Messages with ${name}`} className="mb-auto w-full p-4 sm:p-6">
          {earlier && (
            <Link href={earlier} className="link mb-4 inline-block">
              Earlier
            </Link>
          )}
          <ol className="grid gap-4">
            {shown.map(({ id, body, createdAt, mine }, i) => {
              const day = sayDay(createdAt, zone);
              return (
                <Fragment key={id}>
                  {(!i || sayDay(shown[i - 1].createdAt, zone) !== day) && (
                    <li className="caps flex items-center gap-3 text-soft before:h-px before:flex-1 before:bg-hair after:h-px after:flex-1 after:bg-hair">
                      {day}
                    </li>
                  )}
                  <li
                    className={clsx(
                      'w-fit max-w-[min(34rem,88%)] border-l-2 pl-3',
                      mine ? 'ml-auto border-violet' : 'border-ink',
                    )}
                  >
                    <Words>{body}</Words>
                    <p className="text-sm text-soft">
                      <span className="sr-only">{mine ? 'You, ' : `${name}, `}</span>
                      {sayTime(createdAt, zone)}
                    </p>
                  </li>
                </Fragment>
              );
            })}
          </ol>
          {!shown.length && <p className="text-soft">Say hello.</p>}
        </div>
      </div>
      {old ? (
        <p className="border-t border-ink p-4 sm:px-6">
          <Link href={`/messages/${username}`} className="link">
            To the latest
          </Link>
        </p>
      ) : closed ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink p-4 text-soft sm:px-6">
          {closed}
        </div>
      ) : (
        <form onSubmit={onSubmit} className="grid gap-2 border-t border-ink p-4 sm:px-6">
          <div className="flex items-end gap-3">
            <textarea
              ref={field}
              name="body"
              aria-label={`Write to ${name}`}
              placeholder={`Write to ${name}`}
              rows={2}
              maxLength={2000}
              onKeyDown={onKeyDown}
              className="field flex-1"
            />
            <Button type="submit" look="solid">
              Send
            </Button>
          </div>
          <p role="alert" className="text-red empty:hidden">
            {error}
          </p>
        </form>
      )}
    </div>
  );
}
