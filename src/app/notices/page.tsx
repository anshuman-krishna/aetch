import type { Metadata } from 'next';
import Link from 'next/link';
import { ago } from '@/lib/dates';
import { noticesOf } from '@/server/notices';
import { requireViewer } from '@/server/viewer';
import { Icon, type IconName } from '@/ui/icons';
import { Page } from '@/ui/page';
import { Seen } from '@/ui/seen';

export const metadata: Metadata = { title: 'News' };

const icons = {
  BOOKING: 'calendar',
  REVIEW: 'star',
  MESSAGE: 'mail',
  FOLLOW: 'person',
  LIKE: 'heart',
  COMMENT: 'comment',
  SHOP: 'pin',
  DRAWING: 'pen',
  HOUSE: 'flag',
} as const satisfies Record<string, IconName>;

export default async function Notices() {
  const me = await requireViewer('/notices');
  const notices = await noticesOf(me.id);
  return (
    <Page narrow title="News" note="What others did that has to do with you.">
      {notices.some(({ readAt }) => !readAt) && <Seen />}
      {notices.length ? (
        <ul className="divide-y divide-hair">
          {notices.map(({ id, kind, text, href, isNew, createdAt }) => (
            <li key={id} className="relative flex items-start gap-4 px-4 py-4 sm:px-6">
              <Icon name={icons[kind]} className={isNew ? 'size-6 text-violet' : 'size-6'} />
              <p className="min-w-0 flex-1">
                <Link
                  href={href}
                  className={`after:absolute after:inset-0 hover:text-violet ${isNew ? 'font-semibold' : ''}`}
                >
                  {text}
                </Link>
                {isNew && <span className="sr-only"> (new)</span>}
              </p>
              <time dateTime={createdAt.toISOString()} className="shrink-0 text-sm text-soft">
                {ago(createdAt)}
              </time>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-16 text-lg sm:px-6">Nothing yet.</p>
      )}
    </Page>
  );
}
