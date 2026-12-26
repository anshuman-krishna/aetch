import type { Metadata } from 'next';
import Link from 'next/link';
import { z } from 'zod';
import { sayDay } from '@/lib/dates';
import { nameOf } from '@/lib/people';
import { findPeople } from '@/server/moderation';
import { requireAdmin } from '@/server/viewer';
import { Avatar } from '@/ui/avatar';
import { FilterForm } from '@/ui/filter-form';
import { Desk } from '../desk';

export const metadata: Metadata = { title: 'People' };

const asked = z.string().trim().min(1).max(80).optional().catch(undefined);

export default async function People({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin('/admin/people');
  const q = asked.parse((await searchParams).q);
  const people = await findPeople(q);
  return (
    <Desk here="/admin/people">
      <FilterForm
        to="/admin/people"
        now={{ q }}
        find={{ label: 'Name, username or mail address', example: 'a name or an address' }}
      >
        {q ? `${people.length || 'Nobody'} found` : 'The latest to arrive'}
      </FilterForm>
      <ul className="divide-y divide-hair">
        {people.map(({ id, name, username, email, image, createdAt, ...rest }) => (
          <li
            key={id}
            className="relative flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-wall sm:px-6"
          >
            <Avatar name={nameOf({ name, username })} image={image} />
            <p className="min-w-0 flex-1 basis-60">
              <Link
                href={`/admin/people/${id}`}
                className="font-semibold after:absolute after:inset-0"
              >
                {nameOf({ name, username })}
              </Link>
              <span className="block truncate text-sm text-soft">
                {username && `@${username}, `}
                {email}
              </span>
            </p>
            <p className="flex-1 basis-40">
              {[
                rest.isAdmin && 'admin',
                rest.artist && (rest.artist.verified ? 'artist, checked' : 'artist'),
                rest.shop && (rest.shop.verified ? 'shop, checked' : 'shop'),
              ]
                .filter(Boolean)
                .join(', ')}
              {rest.suspendedAt && <strong className="text-red"> suspended</strong>}
            </p>
            <p className="text-sm text-soft">since {sayDay(createdAt, 'UTC')}</p>
          </li>
        ))}
      </ul>
    </Desk>
  );
}
