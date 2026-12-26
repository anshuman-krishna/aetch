import type { Metadata } from 'next';
import { z } from 'zod';
import { pageNumber } from '@/lib/schemas';
import { actions, readLog } from '@/server/moderation';
import { requireAdmin } from '@/server/viewer';
import { FilterForm, Pick } from '@/ui/filter-form';
import { SheetsNav } from '@/ui/sheets-nav';
import { Desk, Entries } from '../desk';

export const metadata: Metadata = { title: 'Log' };

const filters = z.object({
  q: z.string().trim().min(1).max(80).optional().catch(undefined),
  action: z.enum(actions).optional().catch(undefined),
  page: pageNumber,
});

export default async function Log({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await requireAdmin('/admin/log');
  const { page, ...asked } = filters.parse(await searchParams);
  const { entries, pages } = await readLog({ ...asked, page });
  const query = new URLSearchParams(
    Object.entries(asked).filter(([, value]) => value) as [string, string][],
  );
  return (
    <Desk here="/admin/log" note="What was decided here, and by whom.">
      <FilterForm
        to="/admin/log"
        now={asked}
        find={{ label: 'Who, or what it was about', example: 'a name, a title' }}
      >
        Whatever somebody{' '}
        <Pick
          name="action"
          label="What was done"
          value={asked.action}
          any="did"
          options={Object.fromEntries(actions.map((action) => [action, action]))}
        />
      </FilterForm>
      {entries.length ? (
        <Entries entries={entries} />
      ) : (
        <p className="px-4 py-12 text-lg sm:px-6">Nothing like that in here.</p>
      )}
      <SheetsNav
        page={page}
        pages={pages}
        href={(to) => `/admin/log?${new URLSearchParams([...query, ['page', String(to)]])}`}
      />
    </Desk>
  );
}
