'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { send } from '@/lib/api';
import { Button } from '@/ui/button';
import { Icon } from '@/ui/icons';
import { Popover } from '@/ui/popover';
import { useSend } from '@/ui/use-send';

interface Props {
  designId: string;
  sheets: { id: string; title: string; on: boolean }[];
}

/** Puts a drawing on one of your own sheets, or on a new one. */
export function SheetMenu({ designId, sheets }: Props) {
  const router = useRouter();
  const { busy, error, run } = useSend();
  const [title, setTitle] = useState('');

  const put = (id: string, on: boolean) =>
    run(() => send(`/api/sheets/${id}/items`, { designId }, on ? 'PUT' : 'DELETE')).then(() =>
      router.refresh(),
    );

  async function start(event: React.FormEvent) {
    event.preventDefault();
    if (!(await run(() => send('/api/sheets', { title, designId })))) return;
    setTitle('');
    router.refresh();
  }

  return (
    <Popover
      button={
        <span className="inline-flex min-h-11 items-center gap-2 border border-ink px-4 font-semibold hover:border-violet hover:text-violet">
          <Icon name="flash" /> Sheets
        </span>
      }
    >
      {sheets.length > 0 && (
        <ul className="max-h-60 overflow-y-auto border-b border-hair py-2">
          {sheets.map((sheet) => (
            <li key={sheet.id}>
              <label className="flex cursor-pointer items-center gap-3 px-4 py-1.5 hover:text-violet">
                <input
                  type="checkbox"
                  checked={sheet.on}
                  disabled={busy}
                  onChange={(event) => put(sheet.id, event.target.checked)}
                  className="size-4 accent-violet"
                />
                <span className="truncate">{sheet.title}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={start} className="grid gap-2 p-4">
        <label className="grid gap-1.5">
          <span className="caps">New sheet</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={60}
            placeholder="Left arm"
            className="field"
          />
        </label>
        <Button type="submit" small disabled={busy}>
          Start it with this one
        </Button>
        <p role="status" className="text-sm text-red empty:hidden">
          {error}
        </p>
      </form>
    </Popover>
  );
}
