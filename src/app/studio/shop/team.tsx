'use client';

import type { ShopRole } from '@prisma/client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { send } from '@/lib/api';
import { shopRoles } from '@/lib/labels';
import { Button } from '@/ui/button';
import { Select } from '@/ui/select';
import { useSend } from '@/ui/use-send';

interface Member {
  id: string;
  name: string;
  slug: string;
  role: ShopRole;
  waiting: boolean;
}

export function Team({ members }: { members: Member[] }) {
  const router = useRouter();
  const { busy, error, run } = useSend();

  const change = async (id: string, method: 'PATCH' | 'DELETE', body?: { role: string }) => {
    await run(() => send(`/api/shop/team/${id}`, body, method));
    router.refresh();
  };

  if (!members.length) return <p>Nobody yet.</p>;
  return (
    <>
      <ul className="divide-y divide-hair border-y border-hair">
        {members.map(({ id, name, slug, role, waiting }) => (
          <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <p className="min-w-32 flex-1 leading-tight">
              <Link href={`/artists/${slug}`} className="font-semibold hover:text-violet">
                {name}
              </Link>
              {waiting && <span className="block text-sm text-soft">has not answered yet</span>}
            </p>
            <Select
              aria-label={`What ${name} is here`}
              options={shopRoles}
              defaultValue={role}
              disabled={busy}
              onChange={({ target }) => change(id, 'PATCH', { role: target.value })}
              className="field max-w-36"
            />
            <Button
              disabled={busy}
              onClick={() => change(id, 'DELETE')}
              aria-label={waiting ? `Take back the question to ${name}` : `Remove ${name}`}
            >
              {waiting ? 'Take back' : 'Remove'}
            </Button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="text-red">
          {error}
        </p>
      )}
    </>
  );
}
