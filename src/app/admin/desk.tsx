import type { AuditEntry } from '@prisma/client';
import type { ReactNode } from 'react';
import { ago } from '@/lib/dates';
import { Page } from '@/ui/page';
import { Tabs } from '@/ui/tabs';

const sides = { '/admin': 'Reported', '/admin/people': 'People', '/admin/log': 'Log' };

export function Desk({
  here,
  title = 'The desk',
  note,
  children,
}: {
  here: keyof typeof sides;
  title?: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Page title={title} note={note}>
      <Tabs
        label="The desk"
        tabs={Object.entries(sides).map(([href, label]) => ({ href, label, here: href === here }))}
      />
      {children}
    </Page>
  );
}

export function Entries({ entries }: { entries: AuditEntry[] }) {
  return (
    <ul className="divide-y divide-hair">
      {entries.map(({ id, actorName, action, target, note, createdAt }) => (
        <li key={id} className="flex flex-wrap gap-x-6 gap-y-1 px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1 basis-80">
            <p>
              {actorName} <strong className="font-semibold">{action}</strong> {target}
            </p>
            {note && <p className="text-soft">{note}</p>}
          </div>
          <time dateTime={createdAt.toISOString()} className="text-sm text-soft">
            {ago(createdAt)}
          </time>
        </li>
      ))}
    </ul>
  );
}
