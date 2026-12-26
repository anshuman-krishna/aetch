import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sayWhen } from '@/lib/dates';
import { nameOf } from '@/lib/people';
import { byId, byUsername } from '@/lib/schemas';
import { db } from '@/server/db';
import { threadWith } from '@/server/messages';
import { requireViewer } from '@/server/viewer';
import { Block, LetIn } from '@/ui/block';
import { Icon } from '@/ui/icons';
import { Report } from '@/ui/report';
import { Thread } from './thread';

export const metadata: Metadata = { title: 'Messages' };

interface Props {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ before?: string }>;
}

export default async function ThreadPage({ params, searchParams }: Props) {
  const { username } = byUsername.safeParse(await params).data ?? notFound();
  const before = byId.safeParse({ id: (await searchParams).before }).data?.id;
  const me = await requireViewer(`/messages/${username}`);
  const thread = await threadWith(me, username, before);
  if (!thread) notFound();
  const { them, messages, earlier, unread, blocked } = thread;
  const name = nameOf(them);
  // what they are most likely writing about
  const booking = await db.booking.findFirst({
    where: {
      status: { in: ['REQUESTED', 'CONFIRMED'] },
      endsAt: { gt: new Date() },
      OR: [
        { clientId: me.id, artist: { userId: them.id } },
        { clientId: them.id, artist: { userId: me.id } },
      ],
    },
    orderBy: { startsAt: 'asc' },
    select: { id: true, startsAt: true, timeZone: true },
  });

  return (
    <section data-thread aria-labelledby="with" className="grid min-w-0 grid-rows-[auto_1fr]">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-ink px-4 py-3 sm:px-6">
        <Link
          href="/messages"
          aria-label="Everybody you write with"
          className="-ml-2 p-2 hover:text-violet md:hidden"
        >
          <Icon name="arrow" className="size-5 rotate-180" />
        </Link>
        <h2 id="with" className="text-xl font-semibold">
          {them.artist ? (
            <Link href={`/artists/${them.artist.slug}`} className="hover:text-violet">
              {name}
            </Link>
          ) : (
            name
          )}
        </h2>
        {booking && (
          <Link href={`/bookings/${booking.id}`} className="link">
            {sayWhen(booking.startsAt, booking.timeZone)}
          </Link>
        )}
        {messages.length > 0 && !blocked.mine && (
          <div className="ml-auto flex items-center gap-3">
            <Block username={username} name={name} />
            <Report target="PERSON" id={them.id} what={name} />
          </div>
        )}
      </header>
      <Thread
        // another person or another page of it is another thread to stand at the end of
        key={`${username} ${before}`}
        username={username}
        name={name}
        messages={messages}
        unread={unread && !before}
        earlier={earlier ? `/messages/${username}?before=${messages[0].id}` : undefined}
        old={!!before}
        closed={
          blocked.mine ? (
            <>
              <p>You do not want to hear from {name}.</p>
              <LetIn username={username} />
            </>
          ) : them.suspendedAt ? (
            <p>{name} is not here any more.</p>
          ) : (
            blocked.theirs && <p>{name} is not taking messages.</p>
          )
        }
      />
    </section>
  );
}
